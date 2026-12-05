import fs from "node:fs";
import path from "node:path";
import { BskyAgent, RichText } from "@atproto/api";

// ==================================================
// CONFIGURATION
// ==================================================

const POSTS_DIR = "posts";

const DRY_RUN = process.env.DRY_RUN === "true";

const MANUAL_RUN = process.env.GITHUB_EVENT_NAME === "workflow_dispatch";

const ALLOW_LATE_POSTS = MANUAL_RUN && process.env.ALLOW_LATE_POSTS === "true";

const MAX_LATENESS_MINUTES = Number(process.env.MAX_LATENESS_MINUTES ?? "500");

const MAX_GRAPHEMES = 300;
const MAX_TEXT_BYTES = 3000;
const MAX_MEDIA_ITEMS = 4;

const TIME_ZONE = "America/New_York";

// Minutes after midnight, Eastern time.
// Keep these aligned with bluesky-scheduler.yml.

const PUBLISHING_WINDOWS = [
  { start: 557, end: 600 }, // 9:17-9:59 AM
  { start: 727, end: 780 }, // 12:07-12:59 PM
  { start: 902, end: 960 }, // 3:02-3:59 PM
  { start: 1087, end: 1140 }, // 6:07-6:59 PM
];

const ACCOUNTS = {
  garretts_dev_desk: {
    identifier: process.env.BLUESKY_GDD_IDENTIFIER,
    password: process.env.BLUESKY_GDD_APP_PASSWORD,
  },

  edge_studio: {
    identifier: process.env.BLUESKY_EDGE_IDENTIFIER,
    password: process.env.BLUESKY_EDGE_APP_PASSWORD,
  },
};

const ACCOUNT_ALIASES = {
  garrett_dev_desk: "garretts_dev_desk",
};

const agentCache = new Map();

const graphemeSegmenter = new Intl.Segmenter("en", {
  granularity: "grapheme",
});

// ==================================================
// GENERAL UTILITIES
// ==================================================

function nowISO() {
  return new Date().toISOString();
}

function graphemeCount(text) {
  return [...graphemeSegmenter.segment(text)].length;
}

function textFits(text) {
  return (
    graphemeCount(text) <= MAX_GRAPHEMES &&
    Buffer.byteLength(text, "utf8") <= MAX_TEXT_BYTES
  );
}

function canonicalAccount(name) {
  const requested = name ?? "garretts_dev_desk";

  const canonical = ACCOUNT_ALIASES[requested] ?? requested;

  if (!Object.hasOwn(ACCOUNTS, canonical)) {
    throw new Error("Unknown Bluesky account identifier.");
  }

  return canonical;
}

function validateConfiguration() {
  if (!Number.isFinite(MAX_LATENESS_MINUTES) || MAX_LATENESS_MINUTES <= 0) {
    throw new Error("MAX_LATENESS_MINUTES must be a positive number.");
  }
}

function getJsonFiles(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }

  return fs
    .readdirSync(dir, {
      withFileTypes: true,
    })
    .flatMap((entry) => {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        return getJsonFiles(fullPath);
      }

      return entry.isFile() && entry.name.endsWith(".json") ? [fullPath] : [];
    });
}

// ==================================================
// EASTERN TIME AND SCHEDULING
// ==================================================

function easternTime(date = new Date()) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    dateStyle: "medium",
    timeStyle: "long",
  }).format(date);
}

function easternMinutes(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const hour = Number(parts.find((part) => part.type === "hour").value);

  const minute = Number(parts.find((part) => part.type === "minute").value);

  return hour * 60 + minute;
}

function insidePublishingWindow(date = new Date()) {
  if (MANUAL_RUN) {
    return true;
  }

  const current = easternMinutes(date);

  return PUBLISHING_WINDOWS.some(
    (window) => current >= window.start && current < window.end,
  );
}

function parseScheduledAt(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value,
    )
  ) {
    throw new Error(
      "scheduled_at must be an ISO timestamp " +
        "with an explicit timezone offset.",
    );
  }

  const scheduledAt = new Date(value);

  if (Number.isNaN(scheduledAt.getTime())) {
    throw new Error("Invalid scheduled_at timestamp.");
  }

  return scheduledAt;
}

function latenessMinutes(scheduledAt) {
  return (Date.now() - scheduledAt.getTime()) / 60_000;
}

function isTooLate(scheduledAt) {
  return (
    !ALLOW_LATE_POSTS && latenessMinutes(scheduledAt) > MAX_LATENESS_MINUTES
  );
}

class PublishingWindowError extends Error {
  constructor(message) {
    super(message);
    this.name = "PublishingWindowError";
  }
}

function assertPublishingAllowed(scheduledAt) {
  if (!insidePublishingWindow()) {
    throw new PublishingWindowError("Eastern publishing window has closed.");
  }

  if (isTooLate(scheduledAt)) {
    throw new PublishingWindowError("Maximum posting delay has been exceeded.");
  }
}

// ==================================================
// TEXT SEGMENTATION
// ==================================================

// Find the longest prefix that satisfies both
// the grapheme limit and UTF-8 byte limit.

function getSafePrefix(text) {
  let prefix = "";
  let count = 0;
  let bytes = 0;

  for (const part of graphemeSegmenter.segment(text)) {
    const segmentBytes = Buffer.byteLength(part.segment, "utf8");

    if (count + 1 > MAX_GRAPHEMES || bytes + segmentBytes > MAX_TEXT_BYTES) {
      break;
    }

    prefix += part.segment;
    count += 1;
    bytes += segmentBytes;
  }

  return prefix;
}

// Prevent splitting inside a URL whenever possible.

function adjustCutForUrls(text, cut) {
  const urls = [...text.matchAll(/https?:\/\/[^\s]+/gi)];

  for (const match of urls) {
    const start = match.index;
    const end = start + match[0].length;

    if (cut > start && cut < end) {
      if (start === 0) {
        throw new Error(
          "A URL exceeds the available Bluesky " +
            "text limit. Shorten the URL before posting.",
        );
      }

      return start;
    }
  }

  return cut;
}

function splitLongText(text) {
  if (textFits(text)) {
    return [text];
  }

  const pieces = [];
  let remaining = text.trim();

  while (!textFits(remaining)) {
    const prefix = getSafePrefix(remaining);

    if (!prefix) {
      throw new Error("Unable to split text within Bluesky limits.");
    }

    let cut = -1;

    // Prefer complete paragraphs.

    const paragraph = prefix.lastIndexOf("\n\n");

    if (paragraph >= 80) {
      cut = paragraph + 2;
    }

    // Otherwise prefer sentence boundaries.

    if (cut < 0) {
      const matches = [...prefix.matchAll(/[.!?](?:["'”’)]*)\s+/g)];

      const candidate = matches.at(-1);

      if (candidate && candidate.index >= 80) {
        cut = candidate.index + candidate[0].length;
      }
    }

    // Otherwise split at whitespace.

    if (cut < 0) {
      const whitespace = [...prefix.matchAll(/\s+/g)].at(-1);

      if (whitespace && whitespace.index > 0) {
        cut = whitespace.index + whitespace[0].length;
      }
    }

    // Fall back to a valid grapheme boundary.

    if (cut < 0) {
      cut = prefix.length;
    }

    cut = adjustCutForUrls(remaining, cut);

    const piece = remaining.slice(0, cut).trim();

    if (!piece || !textFits(piece)) {
      throw new Error("Unable to split post text safely.");
    }

    pieces.push(piece);

    remaining = remaining.slice(cut).trimStart();
  }

  if (remaining) {
    pieces.push(remaining);
  }

  return pieces;
}

function expandPosts(posts) {
  if (!Array.isArray(posts)) {
    throw new Error("posts must be an array.");
  }

  const expanded = [];

  for (const text of posts) {
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("posts contains an empty or invalid text entry.");
    }

    expanded.push(...splitLongText(text));
  }

  return expanded;
}

// ==================================================
// MEDIA VALIDATION
// ==================================================

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".png") {
    return "image/png";
  }

  if (ext === ".jpg" || ext === ".jpeg") {
    return "image/jpeg";
  }

  if (ext === ".webp") {
    return "image/webp";
  }

  throw new Error(`Unsupported image type: ${filePath}`);
}

function validateMediaPath(filePath) {
  if (typeof filePath !== "string" || !filePath.trim()) {
    throw new Error("Missing or invalid media path.");
  }

  if (
    path.isAbsolute(filePath) ||
    filePath.includes("\\") ||
    filePath.split("/").includes("..")
  ) {
    throw new Error("Media paths must be relative to the repository.");
  }

  const absolutePath = path.resolve(filePath);

  if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile()) {
    throw new Error(`Media file not found: ${filePath}`);
  }

  // Prevent symbolic links from resolving outside
  // the local repository.

  const repositoryRoot = fs.realpathSync(process.cwd());

  const resolvedPath = fs.realpathSync(absolutePath);

  const relativePath = path.relative(repositoryRoot, resolvedPath);

  if (
    relativePath === ".." ||
    relativePath.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relativePath)
  ) {
    throw new Error("Media file resolves outside the repository.");
  }

  return resolvedPath;
}

function normalizeMedia(media = [], alt = []) {
  if (!Array.isArray(media) || !Array.isArray(alt)) {
    throw new Error("Media and alt must be arrays.");
  }

  if (media.length > MAX_MEDIA_ITEMS) {
    throw new Error(
      `Bluesky scheduler supports up to ` +
        `${MAX_MEDIA_ITEMS} images per post.`,
    );
  }

  if (alt.length && alt.length !== media.length) {
    throw new Error("Media and alt arrays must have matching lengths.");
  }

  return media.map((item, index) => {
    let filePath;
    let altText;

    // Original Bluesky media format.

    if (typeof item === "string") {
      filePath = item;
      altText = alt[index] ?? "";
    }

    // Shared Threads-compatible media format.
    else if (item && typeof item === "object" && !Array.isArray(item)) {
      const mediaType = item.type ?? "image";

      if (mediaType !== "image") {
        throw new Error(
          "Unsupported media type. " +
            "This scheduler currently supports images only.",
        );
      }

      if (!item.path && item.url) {
        throw new Error(
          "External-only media URLs are not supported. " +
            "Provide a repository-relative image path.",
        );
      }

      filePath = item.path;
      altText = item.alt ?? alt[index] ?? "";
    } else {
      throw new Error(`Invalid media entry at index ${index}.`);
    }

    if (typeof altText !== "string") {
      throw new Error(`Invalid alt text at index ${index}.`);
    }

    const absolutePath = validateMediaPath(filePath);

    const encoding = getMimeType(filePath);

    return {
      filePath,
      absolutePath,
      altText,
      encoding,
      sizeBytes: fs.statSync(absolutePath).size,
    };
  });
}

// ==================================================
// POST VALIDATION
// ==================================================

function validatePost(item) {
  if (typeof item.id !== "string" || !item.id.trim()) {
    throw new Error("Missing or invalid post ID.");
  }

  const accountName = canonicalAccount(item.account);

  const scheduledAt = parseScheduledAt(item.scheduled_at);

  const segments = expandPosts(item.posts);

  const media = normalizeMedia(item.media ?? [], item.alt ?? []);

  if (!segments.length && !media.length) {
    throw new Error("Post must contain text or media.");
  }

  // Permit image-only posts.

  if (!segments.length && media.length) {
    segments.push("");
  }

  return {
    accountName,
    scheduledAt,
    segments,
    media,
  };
}

// ==================================================
// BLUESKY AUTHENTICATION
// ==================================================

async function getAgent(accountName) {
  if (agentCache.has(accountName)) {
    return agentCache.get(accountName);
  }

  const account = ACCOUNTS[accountName];

  if (!account.identifier || !account.password) {
    throw new Error(`Missing Bluesky credentials for ${accountName}.`);
  }

  const agent = new BskyAgent({
    service: "https://bsky.social",
  });

  try {
    await agent.login({
      identifier: account.identifier,
      password: account.password,
    });
  } catch {
    throw new Error(
      `Bluesky authentication failed for ${accountName}. ` +
        "Check the account identifier and app password.",
    );
  }

  agentCache.set(accountName, agent);

  console.log(`Authenticated Bluesky account: ${accountName}`);

  return agent;
}

// ==================================================
// IMAGE UPLOADS
// ==================================================

async function uploadImages(agent, media, scheduledAt) {
  if (!media.length) {
    return undefined;
  }

  const images = [];

  for (const item of media) {
    assertPublishingAllowed(scheduledAt);

    console.log(`Uploading image: ${item.filePath}`);

    let uploaded;

    try {
      uploaded = await agent.uploadBlob(fs.readFileSync(item.absolutePath), {
        encoding: item.encoding,
      });
    } catch {
      throw new Error(
        `Image upload failed: ${item.filePath}. ` +
          "Check image format, size and API availability.",
      );
    }

    if (!uploaded?.data?.blob) {
      throw new Error("Bluesky did not return an uploaded image blob.");
    }

    images.push({
      image: uploaded.data.blob,
      alt: item.altText,
    });
  }

  return {
    $type: "app.bsky.embed.images",
    images,
  };
}

// ==================================================
// BLUESKY RECORD PREPARATION
// ==================================================

async function preparePostRecord(agent, text, reply, embed) {
  const rt = new RichText({ text });

  if (
    rt.graphemeLength > MAX_GRAPHEMES ||
    Buffer.byteLength(rt.text, "utf8") > MAX_TEXT_BYTES
  ) {
    throw new Error("Expanded segment exceeds Bluesky text limits.");
  }

  if (rt.text) {
    try {
      await rt.detectFacets(agent);
    } catch {
      throw new Error("Unable to prepare rich-text facets.");
    }
  }

  const record = {
    text: rt.text,
    facets: rt.facets,
    createdAt: nowISO(),
  };

  if (reply) {
    record.reply = reply;
  }

  if (embed) {
    record.embed = embed;
  }

  return record;
}

// ==================================================
// JSON STATUS PERSISTENCE
// ==================================================

class PersistenceError extends Error {
  constructor(message) {
    super(message);
    this.name = "PersistenceError";
  }
}

function savePosts(filePath, items) {
  if (DRY_RUN) {
    return;
  }

  const temporaryPath = `${filePath}.${process.pid}.tmp`;

  try {
    fs.writeFileSync(
      temporaryPath,
      `${JSON.stringify(items, null, 2)}\n`,
      "utf8",
    );

    fs.renameSync(temporaryPath, filePath);
  } catch {
    try {
      fs.rmSync(temporaryPath, {
        force: true,
      });
    } catch {
      // Preserve the original persistence failure.
    }

    throw new PersistenceError(
      `Unable to save publication statuses in ${filePath}.`,
    );
  }
}

function clearPreviousErrors(item) {
  delete item.error;
  delete item.error_at;
  delete item.missed_at;
  delete item.missed_reason;
  delete item.partial_at;
  delete item.uncertain_at;
}

function markMissed(item, reason) {
  clearPreviousErrors(item);

  item.status = "missed";
  item.missed_at = nowISO();
  item.missed_reason = reason;
}

function markError(item, error) {
  item.status = "error";
  item.error_at = nowISO();
  item.error = error.message;
}

function hasPublicationHistory(item) {
  return Boolean(
    item.pending_publication ||
    item.posted_at ||
    item.publishing_started_at ||
    (Array.isArray(item.bluesky_posts) && item.bluesky_posts.length > 0) ||
    (Array.isArray(item.threads_posts) && item.threads_posts.length > 0),
  );
}

// ==================================================
// DRY-RUN PREVIEW
// ==================================================

function previewPost(item, validated) {
  const { accountName, scheduledAt, segments, media } = validated;

  console.log("");
  console.log("----------------------------------------");
  console.log(`DRY RUN: ${item.id}`);
  console.log(`Account: ${accountName}`);
  console.log(`Scheduled: ${easternTime(scheduledAt)}`);
  console.log(`Segments: ${segments.length}`);
  console.log(`Images: ${media.length}`);

  for (const [index, text] of segments.entries()) {
    console.log("");
    console.log(`Segment ${index + 1}/${segments.length}`);
    console.log(`Graphemes: ${graphemeCount(text)}/${MAX_GRAPHEMES}`);
    console.log(`UTF-8 bytes: ${Buffer.byteLength(text, "utf8")}`);
    console.log(`Type: ${index === 0 ? "Root post" : "Reply"}`);
    console.log(text || "[Image-only post]");
  }

  for (const item of media) {
    console.log("");
    console.log(`Image: ${item.filePath}`);
    console.log(`Format: ${item.encoding}`);
    console.log(`Bytes: ${item.sizeBytes}`);
    console.log(`Alt text: ${item.altText}`);
  }

  console.log("");
  console.log("DRY RUN: No authentication, uploads or publication.");
}

// ==================================================
// PUBLISH INDIVIDUAL THREAD
// ==================================================

async function processPost(item, filePath, items) {
  const scheduledAt = parseScheduledAt(item.scheduled_at);

  if (scheduledAt.getTime() > Date.now()) {
    // Validate future content during dry runs,
    // but never publish before its scheduled time.

    if (DRY_RUN) {
      validatePost(item);

      console.log(`Future post validated: ${item.id}`);
    }

    return {
      status: "future",
      count: 0,
    };
  }

  if (hasPublicationHistory(item)) {
    throw new Error(
      "Existing publication history detected. " +
        "Review manually before requeuing.",
    );
  }

  if (isTooLate(scheduledAt)) {
    const delay = Math.floor(latenessMinutes(scheduledAt));

    console.log(`Missed ${item.id}: ${delay} minutes late.`);

    if (!DRY_RUN) {
      markMissed(
        item,
        `Exceeded ${MAX_LATENESS_MINUTES}-minute posting limit.`,
      );

      savePosts(filePath, items);
    }

    return {
      status: "missed",
      count: 0,
    };
  }

  if (!insidePublishingWindow()) {
    return {
      status: "deferred",
      count: 0,
    };
  }

  const validated = validatePost(item);

  const { accountName, segments, media } = validated;

  if (DRY_RUN) {
    previewPost(item, validated);

    return {
      status: "previewed",
      count: segments.length,
    };
  }

  console.log("");
  console.log(`Post: ${item.id}`);
  console.log(`Account: ${accountName}`);
  console.log(`Scheduled: ${easternTime(scheduledAt)}`);
  console.log(`Delay: ${latenessMinutes(scheduledAt).toFixed(1)} minutes`);
  console.log(`Segments: ${segments.length}`);
  console.log(`Images: ${media.length}`);

  assertPublishingAllowed(scheduledAt);

  const agent = await getAgent(accountName);

  clearPreviousErrors(item);

  item.status = "publishing";
  item.publishing_started_at = nowISO();
  item.bluesky_posts = [];

  savePosts(filePath, items);

  let publishedCount = 0;
  let publishAttempted = false;

  let root = null;
  let parent = null;

  try {
    const embed = await uploadImages(agent, media, scheduledAt);

    for (const [index, text] of segments.entries()) {
      assertPublishingAllowed(scheduledAt);

      const reply =
        index === 0
          ? undefined
          : {
              root,
              parent,
            };

      const record = await preparePostRecord(
        agent,
        text,
        reply,
        index === 0 ? embed : undefined,
      );

      // Check again after preparing rich-text facets.

      assertPublishingAllowed(scheduledAt);

      // Save evidence of the intended publication
      // before making the remote API request.

      item.pending_publication = {
        index,
        text,
        attempted_at: nowISO(),
        reply_to: parent?.uri ?? null,
      };

      savePosts(filePath, items);

      publishAttempted = true;

      let result;

      try {
        result = await agent.post(record);
      } catch {
        throw new Error(
          "Bluesky publication request failed. " +
            "Verify the account before retrying.",
        );
      }

      if (!result?.uri || !result?.cid) {
        throw new Error(
          "Publication response did not contain " + "the expected URI and CID.",
        );
      }

      const reference = {
        uri: result.uri,
        cid: result.cid,
      };

      if (index === 0) {
        root = reference;
      }

      parent = reference;

      item.bluesky_posts.push({
        index,
        text,
        uri: reference.uri,
        cid: reference.cid,
        reply_to: reply?.parent?.uri ?? null,
        posted_at: nowISO(),
      });

      publishedCount += 1;

      delete item.pending_publication;

      publishAttempted = false;

      savePosts(filePath, items);

      console.log(`Published segment ${index + 1}/${segments.length}.`);

      console.log(`URI: ${reference.uri}`);
    }

    item.status = "posted";
    item.posted_at = nowISO();
    item.posted_account = accountName;

    delete item.publishing_started_at;
    delete item.pending_publication;

    savePosts(filePath, items);

    console.log(`Successfully posted ${item.id}.`);

    return {
      status: "posted",
      count: publishedCount,
    };
  } catch (error) {
    // A filesystem failure is fatal because continuing
    // could create additional untracked publications.

    if (error instanceof PersistenceError) {
      throw error;
    }

    if (publishAttempted) {
      item.status = "uncertain";
      item.uncertain_at = nowISO();
    } else if (publishedCount > 0) {
      item.status = "partial";
      item.partial_at = nowISO();
    } else if (error instanceof PublishingWindowError) {
      if (isTooLate(scheduledAt)) {
        markMissed(item, error.message);
      } else {
        item.status = "queued";
      }

      delete item.pending_publication;
      delete item.publishing_started_at;
      delete item.bluesky_posts;
    } else {
      item.status = "error";
    }

    item.error = error.message;
    item.error_at = nowISO();

    savePosts(filePath, items);

    console.error(`Post ${item.id}: ${item.status}. ${error.message}`);

    return {
      status: item.status === "queued" ? "deferred" : item.status,

      count: publishedCount,
    };
  }
}

// ==================================================
// MAIN SCHEDULER
// ==================================================

async function main() {
  validateConfiguration();

  console.log("========================================");
  console.log("Bluesky Scheduler");
  console.log("========================================");

  console.log(`UTC: ${nowISO()}`);
  console.log(`Eastern: ${easternTime()}`);
  console.log(`Manual run: ${MANUAL_RUN}`);
  console.log(`Dry run: ${DRY_RUN}`);
  console.log(`Allow late posts: ${ALLOW_LATE_POSTS}`);
  console.log(`Maximum delay: ${MAX_LATENESS_MINUTES} minutes`);

  if (!insidePublishingWindow() && !DRY_RUN) {
    console.log("Outside Eastern publishing window. Exiting.");

    return;
  }

  const files = getJsonFiles(POSTS_DIR).sort();

  const summary = {
    files: files.length,
    posted: 0,
    publishedSegments: 0,
    previewed: 0,
    previewedSegments: 0,
    missed: 0,
    future: 0,
    deferred: 0,
    error: 0,
    partial: 0,
    uncertain: 0,
    fileErrors: 0,
  };

  for (const file of files) {
    const filePath = path.resolve(file);

    let items;

    try {
      items = JSON.parse(fs.readFileSync(filePath, "utf8"));

      if (!Array.isArray(items)) {
        throw new Error("JSON file must contain an array.");
      }
    } catch {
      console.error(`Unable to read or parse JSON file: ${file}`);

      summary.fileErrors += 1;
      continue;
    }

    for (const item of items) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        console.error(`Invalid entry in ${file}.`);

        summary.error += 1;
        continue;
      }

      // An interrupted publication is never
      // automatically retried.

      if (item.status === "publishing") {
        console.error(`Interrupted publication: ${item.id}`);

        if (!DRY_RUN) {
          item.status = "uncertain";
          item.uncertain_at = nowISO();
          item.error = "Previous publishing run was interrupted.";

          savePosts(filePath, items);
        }

        summary.uncertain += 1;
        continue;
      }

      // Do not revalidate historical entries.

      if (item.status !== "queued") {
        continue;
      }

      if (!insidePublishingWindow() && !DRY_RUN) {
        console.log(
          "Publishing window closed. " + "Remaining posts will stay queued.",
        );

        break;
      }

      try {
        const result = await processPost(item, filePath, items);

        summary[result.status] += 1;

        if (result.status === "previewed") {
          summary.previewedSegments += result.count;
        } else {
          summary.publishedSegments += result.count;
        }
      } catch (error) {
        if (error instanceof PersistenceError) {
          throw error;
        }

        console.error(`Failed ${item.id ?? "unknown post"}: ` + error.message);

        if (error instanceof PublishingWindowError) {
          if (isTooLate(parseScheduledAt(item.scheduled_at))) {
            if (!DRY_RUN) {
              markMissed(item, error.message);
              savePosts(filePath, items);
            }

            summary.missed += 1;
          } else {
            summary.deferred += 1;
          }

          continue;
        }

        if (!DRY_RUN) {
          if (item.status === "publishing" || item.pending_publication) {
            item.status = "uncertain";
            item.uncertain_at = nowISO();
            item.error = error.message;
            item.error_at = nowISO();
          } else {
            markError(item, error);
          }

          savePosts(filePath, items);
        }

        if (item.status === "uncertain") {
          summary.uncertain += 1;
        } else {
          summary.error += 1;
        }
      }
    }
  }

  console.log("");
  console.log("========================================");
  console.log("Bluesky Scheduler Summary");
  console.log("========================================");

  console.log(`JSON files: ${summary.files}`);
  console.log(`Threads completed: ${summary.posted}`);
  console.log(`Published segments: ${summary.publishedSegments}`);
  console.log(`Dry-run previews: ${summary.previewed}`);
  console.log(`Previewed segments: ${summary.previewedSegments}`);
  console.log(`Future posts: ${summary.future}`);
  console.log(`Deferred posts: ${summary.deferred}`);
  console.log(`Missed posts: ${summary.missed}`);
  console.log(`Failed posts: ${summary.error}`);
  console.log(`Partial posts: ${summary.partial}`);
  console.log(`Uncertain posts: ${summary.uncertain}`);
  console.log(`File errors: ${summary.fileErrors}`);
  console.log(`Finished: ${easternTime()}`);

  if (
    summary.error > 0 ||
    summary.partial > 0 ||
    summary.uncertain > 0 ||
    summary.fileErrors > 0
  ) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Bluesky scheduler encountered a fatal error.");

  if (error instanceof PersistenceError) {
    console.error(error.message);
  }

  console.error(
    "Review publication statuses and the Bluesky " +
      "accounts before retrying.",
  );

  process.exitCode = 1;
});
