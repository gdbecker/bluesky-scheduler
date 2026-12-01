# Bluesky Scheduler

![Bluesky Scheduler](https://github.com/YOUR_USERNAME/bluesky-scheduler/actions/workflows/bluesky-scheduler.yml/badge.svg)

A lightweight, multi-account Bluesky content scheduler built with Node.js, GitHub Actions, and the AT Protocol.

Bluesky Scheduler automates the publication of scheduled social media content using structured JSON files, repository-hosted images, automatic text segmentation, and serverless GitHub Actions workflows.

The project was originally developed as an internal content distribution utility for Garrett's Dev Desk and Edge Studio, with an emphasis on simplicity, maintainability, cross-platform content compatibility, and minimal infrastructure costs.

## Overview

Managing content across multiple social media platforms can introduce repetitive preparation, formatting, and publishing tasks.

Bluesky Scheduler provides a file-based approach to content scheduling that eliminates the need for a dedicated scheduling application, database, or continuously running server.

Content is prepared in JSON files, committed to the repository, and automatically published when its scheduled time arrives.

The scheduler also adapts longer content into Bluesky-compatible text segments, allowing content prepared for other platforms, including Threads, to be reused without manually rewriting every post.

The project is designed to remain lightweight while providing safeguards against delayed execution, accidental duplicate publications, incomplete reply chains, and individual posting failures.

## Features

### Content Publishing

- Automated scheduled Bluesky publishing
- Multi-account support
- Text-only posts
- Image-only posts
- Single-image posts
- Multiple-image posts
- Up to four images per post
- Image accessibility descriptions and alt text
- Direct image uploads through the AT Protocol API
- Automatic text segmentation
- Connected reply chains
- Rich-text facet detection
- Clickable links and supported mentions
- Recursive JSON file discovery
- Account aliases
- Compatibility with legacy media formats
- Compatibility with Threads-style JSON content

### Text Adaptation

- Automatic splitting of longer text
- Unicode grapheme-aware character counting
- UTF-8 byte validation
- Paragraph-aware segmentation
- Sentence-aware segmentation
- Whitespace-aware segmentation
- URL-aware splitting safeguards
- Automatic root and reply relationships

### Scheduling

- GitHub Actions scheduled workflows
- Manual workflow execution
- Manual dry-run workflow option
- Eastern time publishing windows
- Automatic daylight saving time handling
- Configurable maximum posting delay
- Missed-post detection
- Concurrent publishing safeguards
- Execution time logging

### Authentication

- Bluesky app-password authentication
- Separate credentials for each account
- Authenticated session caching during execution
- GitHub Actions Secrets integration
- No recurring OAuth token renewal workflow required

### Reliability

- Individual post validation
- Per-post error isolation
- JSON file error isolation
- Atomic local JSON file updates
- Publication progress tracking
- Partial publication detection
- Uncertain publication detection
- Conservative duplicate prevention
- Future content validation during dry runs
- JavaScript syntax validation
- Detailed execution summaries

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js 24 | JavaScript runtime |
| JavaScript ES Modules | Application logic |
| GitHub Actions | Workflow execution and automation |
| AT Protocol | Social publishing protocol |
| @atproto/api | Authentication, media uploads and publishing |
| GitHub Actions Secrets | Credential storage |
| JSON | Content scheduling and publication records |
| Intl.Segmenter | Unicode grapheme segmentation |
| Intl.DateTimeFormat | Eastern timezone calculations |
| Git | Version control and publication history |

The project intentionally minimizes external dependencies.

The AT Protocol API package is the only direct external npm dependency.

Most supporting functionality is implemented using native Node.js APIs, including filesystem operations, path management, Unicode segmentation, date formatting, and environment variable configuration.

## Architecture

The project consists of one automated GitHub Actions workflow and one primary JavaScript publishing engine.

### Content Publishing Flow

```mermaid
flowchart TD
    A[Prepare scheduled content] --> B[JSON content files]
    C[Prepare images] --> D[Repository media folder]
    B --> E[GitHub Actions scheduler]
    D --> E
    E --> F[Validate Eastern publishing window]
    F --> G[Discover eligible queued posts]
    G --> H[Validate content and account]
    H --> I[Split text into Bluesky segments]
    I --> J[Authenticate selected account]
    J --> K[Upload images]
    K --> L[Publish root post]
    L --> M[Publish connected replies]
    M --> N[Update JSON publication metadata]
    N --> O[Commit status changes]
```

### Cross-Platform Content Flow

```mermaid
flowchart TD
    A[Prepare original content] --> B[Shared JSON content format]
    B --> C[Threads Scheduler]
    B --> D[Bluesky Scheduler]
    C --> E[Threads-compatible text]
    D --> F[Automatic grapheme-aware segmentation]
    E --> G[Threads API]
    F --> H[AT Protocol API]
    G --> I[Independent Threads publication history]
    H --> J[Independent Bluesky publication history]
```

### Authentication Flow

```mermaid
flowchart TD
    A[Create Bluesky app password] --> B[Store credentials in GitHub Secrets]
    B --> C[GitHub Actions workflow]
    C --> D[Resolve scheduled post account]
    D --> E[Authenticate with AT Protocol API]
    E --> F[Cache session during execution]
    F --> G[Upload media and publish content]
```

## Repository Structure

```text
bluesky-scheduler/
│
├── .github/
│   └── workflows/
│       └── bluesky-scheduler.yml
│
├── scripts/
│   └── post_due_bluesky.mjs
│
├── posts/
│   ├── garretts-dev-desk/
│   │   └── YYYY_MM.json
│   └── edge-studio/
│       └── YYYY_MM.json
│
├── media/
│   ├── garretts_dev_desk/
│   └── edge_studio/
│
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

The `posts/` and `media/` directories can contain additional nested folders.

The scheduler recursively discovers JSON files within the `posts/` directory.

Folder names are used for organization only. Account routing is determined by the `account` field within each JSON entry.

## Core Components

### bluesky-scheduler.yml

Responsible for triggering the content publishing process.

The workflow:

- Runs during configured scheduling windows.
- Uses UTC cron expressions.
- Converts execution times to Eastern time.
- Prevents scheduled publishing from starting outside permitted windows.
- Supports manual execution.
- Provides a manual dry-run option.
- Restricts publishing jobs to the main branch.
- Prevents overlapping publishing runs within its concurrency group.
- Checks out the latest main branch.
- Installs Node.js dependencies.
- Executes the publishing script.
- Attempts to commit publication statuses even when publishing fails.
- Logs execution and workflow outcome information.

### post_due_bluesky.mjs

The primary content publishing engine.

Responsibilities include:

- Discovering scheduled content files.
- Validating JSON entries.
- Resolving account credentials.
- Checking scheduled publication times.
- Enforcing publishing windows.
- Detecting overdue content.
- Splitting longer text into Bluesky-compatible segments.
- Validating image paths and media formats.
- Authenticating the selected account.
- Uploading images.
- Preparing rich-text facets.
- Publishing root posts and connected replies.
- Tracking individual publication results.
- Updating JSON statuses.
- Reporting execution summaries.

### package.json

Defines the project configuration, Node.js runtime requirement, npm commands, and AT Protocol API dependency.

### package-lock.json

Records resolved dependency versions to support reproducible installations.

### .gitignore

Prevents local dependencies, temporary files, environment files, credentials, and other development artifacts from being unintentionally committed.

## Requirements

To configure an independent instance of this scheduler, the following are required:

- A GitHub account
- A GitHub repository
- GitHub Actions enabled
- Node.js 24 or newer
- npm
- One or more Bluesky accounts
- A Bluesky app password for each configured account

A Meta developer account is not required.

A dedicated server, database, GitHub personal access token, or recurring token renewal workflow is not required for the current implementation.

## Installation

Clone your repository:

```bash
git clone https://github.com/YOUR_USERNAME/bluesky-scheduler.git
```

Navigate to the project:

```bash
cd bluesky-scheduler
```

Verify the installed Node.js version:

```bash
node --version
```

Install dependencies:

```bash
npm install
```

Validate the JavaScript file:

```bash
npm run check:syntax
```

When a synchronized package-lock.json is available, dependencies can also be installed using:

```bash
npm ci
```

The package is configured as a private npm package to prevent accidental publication to the npm registry.

This setting does not affect the visibility of the GitHub repository.

## Available Commands

| Command | Description |
|---|---|
| `npm install` | Install project dependencies |
| `npm ci` | Install dependencies from the lock file |
| `npm run post-due` | Process eligible scheduled posts |
| `npm run post:dry-run` | Preview and validate scheduled content |
| `npm run check:syntax` | Validate JavaScript syntax |
| `npm audit` | Review dependency security findings |
| `npm outdated` | Check for newer dependency versions |
| `npm ls @atproto/api` | Display the installed AT Protocol API version |

The publishing command is primarily intended for GitHub Actions execution.

Dry-run and syntax validation commands can be executed locally.

The provided dry-run npm command uses Unix-style environment variable assignments and is intended for macOS, Linux, and GitHub-hosted Ubuntu runners.

## Account Configuration

The current implementation supports two account identifiers:

| Account Identifier | Description |
|---|---|
| `garretts_dev_desk` | Garrett's Dev Desk |
| `edge_studio` | Edge Studio |

The following legacy account alias is also supported:

```text
garrett_dev_desk
```

It resolves to:

```text
garretts_dev_desk
```

If the account field is missing or null, the current implementation defaults to:

```text
garretts_dev_desk
```

Explicit account identifiers are recommended for all new content.

These identifiers are internal routing labels rather than authentication credentials.

To adapt this project for other Bluesky accounts, update the account configuration and account aliases in the publishing script.

Also update the corresponding environment variables in the GitHub Actions workflow and configure the required GitHub Secrets.

## Bluesky Authentication

The scheduler uses Bluesky app-password authentication.

App passwords allow an application to authenticate without using the account's primary password.

Each configured account should have its own dedicated app password.

### Generate an App Password

1. Sign into the intended Bluesky account.
2. Open Settings.
3. Locate the App Passwords section.
4. Create a new app password.
5. Assign a descriptive name, such as GitHub Bluesky Scheduler.
6. Copy the generated app password.
7. Store it in the corresponding GitHub repository secret.

Repeat this process for each configured account.

App passwords should be treated as sensitive credentials.

Do not use the primary Bluesky account password for this scheduler.

The publishing script establishes an authenticated session when required and caches that session for the remainder of the workflow execution.

Unlike the companion Threads scheduler, this implementation does not require a recurring 60-day OAuth token renewal workflow.

App passwords may still become invalid or be revoked and should be replaced when necessary.

## GitHub Secrets

Navigate to:

```text
Repository Settings
  → Secrets and variables
    → Actions
      → Repository secrets
```

The current implementation expects four repository secrets.

| Secret Name | Purpose |
|---|---|
| `BLUESKY_GDD_IDENTIFIER` | Primary Bluesky account identifier |
| `BLUESKY_GDD_APP_PASSWORD` | Primary account app password |
| `BLUESKY_EDGE_IDENTIFIER` | Secondary Bluesky account identifier |
| `BLUESKY_EDGE_APP_PASSWORD` | Secondary account app password |

Account identifiers can typically be configured using the corresponding Bluesky handle.

Example placeholder:

```text
your-account.bsky.social
```

Only secret names and example identifiers are documented here.

Actual credential values must never be committed to the repository.

The publishing workflow uses the automatically provided GITHUB_TOKEN to commit JSON publication status changes.

A separate GitHub personal access token is not required for the current implementation.

## Content Scheduling

Scheduled content is stored in JSON files within the `posts/` directory.

Files may be organized by account, month, campaign, content series, or another preferred structure.

Example:

```text
posts/
├── garretts-dev-desk/
│   ├── 2027_01.json
│   └── 2027_02.json
└── edge-studio/
    ├── 2027_01.json
    └── 2027_02.json
```

Each JSON file must contain an array of post objects.

### Basic Text Post

```json
[
  {
    "id": "example-text-001",
    "account": "garretts_dev_desk",
    "theme": "example_theme",
    "series": "example_series",
    "scheduled_at": "2027-01-05T09:15:00-05:00",
    "posts": [
      "This is an example scheduled Bluesky post."
    ],
    "media": [],
    "alt": [],
    "status": "queued"
  }
]
```

### JSON Field Reference

| Field | Required | Description |
|---|---|---|
| `id` | Yes | Unique content identifier |
| `account` | Recommended | Configured account identifier |
| `theme` | No | Content theme or topic |
| `series` | No | Content series identifier |
| `scheduled_at` | Yes | ISO 8601 scheduled timestamp |
| `posts` | Yes | Array of text segments |
| `media` | No | Array of image items |
| `alt` | No | Legacy image accessibility descriptions |
| `status` | Yes | Current publication status |

The theme and series fields are organizational metadata.

They are not published to Bluesky.

Use unique post IDs to simplify content management and troubleshooting.

The scheduler does not currently enforce global ID uniqueness across all JSON files.

## Text Formatting

Line breaks can be included using escaped newline characters.

```json
{
  "posts": [
    "This is the first paragraph.\n\nThis is the second paragraph."
  ]
}
```

The resulting Bluesky post will contain a blank line between paragraphs.

## Automatic Text Segmentation

Bluesky Scheduler automatically adapts longer text into smaller publication segments.

The current implementation enforces:

- A maximum of 300 Unicode graphemes per segment.
- A maximum of 3,000 UTF-8 bytes per segment.

Grapheme-aware counting helps account for emoji, accented characters, and other Unicode text that may contain multiple underlying code points.

### Segmentation Strategy

The scheduler attempts to preserve natural reading boundaries.

The splitting process:

1. Preserves the original text when it fits.
2. Prefers complete paragraph boundaries.
3. Otherwise prefers sentence boundaries.
4. Otherwise splits at whitespace.
5. Falls back to valid grapheme boundaries.
6. Attempts to prevent splitting inside HTTP and HTTPS URLs.
7. Validates the resulting segment length.

If a URL cannot fit within a single Bluesky segment, the scheduler reports an error rather than intentionally breaking the URL.

The current URL detection is heuristic and may not recognize every possible link format.

### Longer Text Example

```json
{
  "posts": [
    "This is a longer piece of content originally prepared for another social media platform. The scheduler automatically adapts longer text into smaller Bluesky-compatible segments while attempting to preserve natural reading boundaries.\n\nThe resulting segments are published as a connected conversation rather than requiring the author to manually prepare each individual post."
  ]
}
```

The scheduler expands the original text into appropriately sized segments.

The original JSON content is retained.

The generated segments are recorded in publication metadata after successful publishing.

## Connected Reply Chains

Multiple text segments are published as a connected Bluesky thread.

```json
{
  "posts": [
    "First text segment.",
    "Second text segment.",
    "Third text segment."
  ],
  "media": [],
  "alt": []
}
```

Publication structure:

```text
Root post
  └── Reply 1
        └── Reply 2
```

Each reply references:

- The original root post.
- The immediately preceding parent post.

Automatically generated text segments and manually supplied text segments use the same reply-chain publishing process.

This differs from the current companion Threads scheduler, which publishes multiple text segments independently.

## Rich Text and Links

The scheduler uses the AT Protocol RichText utility to detect supported rich-text facets.

This enables supported URLs and mentions to be represented as clickable elements.

Example:

```json
{
  "posts": [
    "Explore more practical tools at https://garrettsdevdesk.com"
  ]
}
```

Rich-text facets are prepared during live publishing.

Dry-run mode does not contact Bluesky to resolve or verify rich-text facets.

Automatic external link preview cards are not currently implemented.

## Media Publishing

Images can be stored directly within the repository.

Example:

```text
media/
└── garretts_dev_desk/
    └── example-series/
        ├── cover.png
        ├── slide-02.png
        └── slide-03.png
```

Unlike the companion Threads scheduler, Bluesky Scheduler reads local image files and uploads them directly through the AT Protocol API.

The image files do not need to be publicly accessible through a GitHub raw content URL.

They must be available in the checked-out repository.

### Supported Image Formats

The current implementation recognizes:

- PNG
- JPEG
- JPG
- WebP

Images must also comply with the current Bluesky API media requirements.

The scheduler supports up to four images per content entry.

Image dimensions and upload sizes are not automatically adjusted.

### Single Image

```json
[
  {
    "id": "example-image-001",
    "account": "garretts_dev_desk",
    "theme": "example_theme",
    "series": "example_series",
    "scheduled_at": "2027-01-05T09:15:00-05:00",
    "posts": [
      "An example post containing an image."
    ],
    "media": [
      {
        "type": "image",
        "path": "media/garretts_dev_desk/example-series/cover.png",
        "alt": "Description of the example image."
      }
    ],
    "alt": [],
    "status": "queued"
  }
]
```

### Multiple Images

```json
{
  "media": [
    {
      "type": "image",
      "path": "media/garretts_dev_desk/example-series/cover.png",
      "alt": "First image."
    },
    {
      "type": "image",
      "path": "media/garretts_dev_desk/example-series/slide-02.png",
      "alt": "Second image."
    },
    {
      "type": "image",
      "path": "media/garretts_dev_desk/example-series/slide-03.png",
      "alt": "Third image."
    }
  ],
  "alt": []
}
```

When text is expanded into multiple connected posts, all supplied images are attached to the root post.

Images are not automatically distributed across replies.

### Image-Only Post

```json
[
  {
    "id": "example-image-only-001",
    "account": "edge_studio",
    "scheduled_at": "2027-01-05T15:15:00-05:00",
    "posts": [],
    "media": [
      {
        "type": "image",
        "path": "media/edge_studio/example.png",
        "alt": "Description of the image."
      }
    ],
    "alt": [],
    "status": "queued"
  }
]
```

### Legacy Media Format

The scheduler also supports older image path arrays.

```json
{
  "media": [
    "media/garretts_dev_desk/example-series/cover.png"
  ],
  "alt": [
    "Description of the example image."
  ]
}
```

The object-based media format is recommended for new content.

When using a nonempty legacy alt array, its length must match the media array length.

### Media Path Validation

Media paths must be relative to the repository root.

The scheduler rejects absolute paths, parent-directory traversal, and symbolic links that resolve outside the repository.

Example valid path:

```text
media/garretts_dev_desk/example-series/cover.png
```

File names and capitalization must match the actual repository files.

### Unsupported Media

The current implementation does not support:

- Video uploads
- Mixed image and video carousels
- More than four images per entry
- External-only image URLs
- Automatic image downloading
- Automatic image compression
- Automatic image resizing

Unsupported media is rejected rather than silently omitted.

## Scheduling and Time Zones

All scheduled timestamps should use ISO 8601 formatting with an explicit timezone offset.

The scheduler uses:

```text
America/New_York
```

for its publishing window calculations.

### Eastern Standard Time

During standard time, use:

```text
-05:00
```

Example:

```json
"scheduled_at": "2027-01-05T09:15:00-05:00"
```

### Eastern Daylight Time

During daylight saving time, use:

```text
-04:00
```

Example:

```json
"scheduled_at": "2027-07-05T09:15:00-04:00"
```

The workflow and JavaScript publishing windows account for daylight saving time automatically.

However, the timestamp supplied in the JSON file must still contain the correct offset.

An incorrect offset represents a different scheduled instant and will not be automatically corrected.

UTC timestamps using the Z suffix are also accepted.

## Publishing Schedule

The default publishing schedule is aligned with the companion Threads scheduler.

### Eastern Publishing Windows

| Window | Allowed Publishing Time |
|---|---|
| Morning | 9:17 AM – 9:59 AM |
| Midday backup | 12:07 PM – 12:59 PM |
| Afternoon | 3:02 PM – 3:59 PM |
| Evening backup | 6:07 PM – 6:59 PM |

The GitHub Actions workflow uses UTC cron expressions covering both Eastern Standard Time and Eastern Daylight Time.

Runtime checks determine whether execution falls within an allowed Eastern publishing window.

### Default Cron Configuration

```yaml
schedule:
  - cron: "17-57/5 13,14 * * *"
  - cron: "2-57/5 19,20 * * *"
  - cron: "7 16,17 * * *"
  - cron: "7 22,23 * * *"
```

### Intended Daily Checks

| Window | Scheduled Checks |
|---|---|
| Morning | Every five minutes from 9:17 through 9:57 AM |
| Midday backup | 12:07 PM |
| Afternoon | Every five minutes from 3:02 through 3:57 PM |
| Evening backup | 6:07 PM |

The UTC configuration requests 46 scheduled triggers per day across both seasonal offsets.

Of these, 23 correspond to the intended Eastern schedule for the current season.

The alternate-offset executions will normally be skipped by the runtime publishing window guard.

Delayed executions may behave differently depending on their actual start time.

GitHub Actions does not guarantee exact scheduled execution times.

### Changing Publishing Windows

Publishing windows are enforced in two locations:

```text
.github/workflows/bluesky-scheduler.yml
scripts/post_due_bluesky.mjs
```

When changing the publishing schedule, update both files to maintain consistency.

The workflow checks the publishing window before dependency installation and again before executing the publishing script.

The JavaScript also checks publishing eligibility before media uploads and individual publication requests.

An API request already in progress may complete after a publishing window closes.

## Maximum Posting Delay

The scheduler defaults to a maximum acceptable posting delay of 60 minutes.

For example:

| Scheduled Time | Execution Time | Result |
|---|---|---|
| 9:15 AM | 9:22 AM | Eligible to publish |
| 9:15 AM | 9:47 AM | Eligible to publish |
| 9:15 AM | 12:07 PM | Marked as missed |
| 3:30 PM | 3:42 PM | Eligible to publish |
| 3:30 PM | 6:07 PM | Marked as missed |

Publication also requires an allowed publishing window, valid content, valid credentials, and successful API processing.

This safeguard prevents old content from accumulating and being published unexpectedly during a later workflow execution.

A post can remain queued after exceeding its maximum delay until an eligible workflow processes it.

## Scheduler Configuration

The following environment variables can be configured in the publishing workflow.

| Variable | Default | Description |
|---|---|---|
| `MAX_LATENESS_MINUTES` | `60` | Maximum acceptable publication delay |
| `DRY_RUN` | `false` | Preview without publishing |
| `ALLOW_LATE_POSTS` | `false` | Permit overdue content during manual execution |

Example:

```yaml
env:
  MAX_LATENESS_MINUTES: "60"
  ALLOW_LATE_POSTS: "false"
```

The workflow sets DRY_RUN dynamically using its manual workflow input.

Manual workflow executions bypass normal publishing window restrictions.

The maximum lateness threshold remains active unless ALLOW_LATE_POSTS is explicitly enabled during manual execution.

Enabling late publication may cause multiple overdue queued entries to publish during the same execution.

Review queued content before using this option.

## Publication Statuses

Each JSON entry contains a publication status.

| Status | Description |
|---|---|
| `queued` | Waiting for eligible publication |
| `publishing` | Publication is in progress |
| `posted` | All intended segments published |
| `missed` | Maximum acceptable delay exceeded |
| `error` | Validation, authentication or preparation failure |
| `partial` | Some segments published successfully |
| `uncertain` | Publication outcome requires verification |

Only entries marked queued are automatically selected for new publication attempts.

Interrupted publishing entries are marked as uncertain when encountered by a subsequent eligible execution.

### Successful Publication

A successfully published entry may contain additional metadata.

```json
{
  "status": "posted",
  "posted_at": "2027-01-05T14:22:00.000Z",
  "posted_account": "garretts_dev_desk",
  "bluesky_posts": [
    {
      "index": 0,
      "text": "First published segment.",
      "uri": "at://did:plc:EXAMPLE/app.bsky.feed.post/EXAMPLE1",
      "cid": "EXAMPLE_CID_1",
      "reply_to": null,
      "posted_at": "2027-01-05T14:21:58.000Z"
    },
    {
      "index": 1,
      "text": "Second published segment.",
      "uri": "at://did:plc:EXAMPLE/app.bsky.feed.post/EXAMPLE2",
      "cid": "EXAMPLE_CID_2",
      "reply_to": "at://did:plc:EXAMPLE/app.bsky.feed.post/EXAMPLE1",
      "posted_at": "2027-01-05T14:22:00.000Z"
    }
  ]
}
```

The URI identifies the published AT Protocol record.

The CID identifies the record's content.

The original content remains in the JSON file.

Publication metadata provides an operational record of the generated segments and their publication relationships.

### Publication Progress

During live publishing, the scheduler may temporarily store:

```text
publishing_started_at
pending_publication
bluesky_posts
```

These fields help identify interrupted or incomplete publication attempts.

Publication progress is saved locally before and after individual publishing requests.

The workflow attempts to commit these changes after the publishing step finishes.

Local progress tracking does not guarantee that every change survives a runner interruption or failed Git push.

### Missed Publication

```json
{
  "status": "missed",
  "missed_at": "2027-01-05T17:07:00.000Z",
  "missed_reason": "Exceeded 60-minute posting limit."
}
```

To reschedule a missed post:

1. Confirm that the content was not already published.
2. Assign a new future scheduled_at timestamp.
3. Change the status to queued.
4. Remove outdated missed-post metadata if desired.
5. Commit the updated JSON file.

### Failed Publication

Entries marked error require review before another publication attempt.

Common causes include:

- Invalid JSON content
- Unknown account identifier
- Missing credentials
- Authentication failure
- Invalid media paths
- Unsupported media formats
- Image upload failure
- Text segmentation failure

After resolving the underlying issue, confirm that no content was published.

The safest recovery approach is to create a fresh queued entry containing the intended unpublished content.

If reusing the existing entry, remove stale publication tracking fields only after confirming that no publication occurred.

Changing the status to queued alone may not be sufficient.

### Partial Publication

A partial status indicates that one or more segments were successfully published before the remaining segments could be completed.

Review the saved bluesky_posts records and the actual Bluesky account.

Do not automatically requeue the entire original entry.

The current implementation does not automatically resume a partially published reply chain.

Remaining content can be published manually as replies to the existing thread.

Alternatively, a new queued entry can publish the remaining content as a separate thread.

### Uncertain Publication

An uncertain status indicates that the scheduler cannot safely determine the final publication outcome.

For example, a publication request may have reached Bluesky even though the expected response was not received.

Review:

- The corresponding Bluesky account.
- GitHub Actions logs.
- Saved Bluesky post references.
- Pending publication metadata.
- Previously published segments.

Only retry content after verifying the actual platform state.

The scheduler intentionally avoids automatic retries of ambiguous publication requests.

## Dry-Run Testing

Dry-run mode allows content to be inspected without authenticating, uploading images, publishing posts, or modifying JSON files.

From the local repository:

```bash
npm run post:dry-run
```

The equivalent environment configuration is:

```bash
DRY_RUN=true \
GITHUB_EVENT_NAME=workflow_dispatch \
npm run post-due
```

Dry-run mode can help validate:

- JSON file structure
- Account identifiers
- Scheduled timestamps
- Text segmentation
- Unicode grapheme counts
- UTF-8 byte counts
- Image paths
- Image formats
- Alt text
- Posting eligibility
- Maximum lateness rules

Eligible due posts receive detailed previews.

Future queued posts are validated without being published.

Overdue entries are reported as missed without changing their stored statuses.

Dry-run mode does not verify live Bluesky credentials, actual image upload compatibility, API permissions, rich-text resolution, or publication behavior.

The npm dry-run command simulates manual workflow execution and therefore does not test scheduled publishing window restrictions.

## Manual Workflow Execution

Navigate to:

```text
GitHub repository
  → Actions
    → Bluesky Scheduler
      → Run workflow
```

Select the main branch.

### Dry-Run Execution

The manual workflow provides the following option:

```text
Preview posts without publishing
```

This option is enabled by default.

Use it to:

- Validate upcoming scheduled content.
- Inspect generated Bluesky text segments.
- Verify image paths.
- Review account routing.
- Investigate scheduling eligibility.
- Test workflow configuration.

Dry-run executions do not commit publication status changes.

### Live Manual Execution

Disable the dry-run option to execute a live publishing run.

Review all eligible queued content before proceeding.

Manual execution bypasses normal publishing window restrictions but retains the maximum lateness threshold unless explicitly overridden.

A live manual execution may process more than one eligible queued entry.

## GitHub Actions Configuration

The workflow uses the following operational safeguards.

### Repository Permissions

```yaml
permissions:
  contents: write
```

Repository contents write permission allows the workflow to commit publication status updates.

### Concurrency

```yaml
concurrency:
  group: bluesky-scheduler
  cancel-in-progress: false
```

This configuration prevents multiple publishing jobs within the same concurrency group from running simultaneously.

GitHub may replace pending executions when additional runs enter the concurrency group.

Concurrency does not guarantee that every scheduled execution will eventually run.

### Default Branch

The workflow restricts publishing to the main branch and checks out its latest available content.

This helps delayed executions process current queue statuses instead of relying exclusively on the original trigger commit.

### Workflow Timeout

The workflow has a 30-minute job timeout.

Individual Bluesky API requests do not currently have separate explicit request timeouts.

### Dependency Installation

The workflow can use:

```yaml
run: npm install
```

Once a synchronized package-lock.json is committed, the preferred reproducible installation command is:

```yaml
run: npm ci
```

## Monitoring and Maintenance

### Routine Maintenance

| Frequency | Task |
|---|---|
| Weekly | Prepare and commit scheduled content |
| Weekly | Run content validation |
| Weekly | Review publishing workflow results |
| Monthly | Review missed and failed publications |
| Periodically | Review dependency security findings |
| Periodically | Review AT Protocol API changes |
| Periodically | Review GitHub Actions updates |
| As needed | Replace invalid or revoked app passwords |

### Workflow Logs

GitHub Actions logs include operational information such as:

- Trigger type
- Scheduled cron expression
- Repository branch
- Trigger commit
- Checked-out commit
- UTC execution time
- Eastern execution time
- Node.js version
- npm version
- Publishing window eligibility
- Dry-run configuration
- Account routing
- Text segment counts
- Image upload information
- Published record references
- Missed-post counts
- Error counts
- Publication outcome

Workflow logs must not contain app passwords or other authentication credentials.

### Execution Summary

A scheduler execution may report:

```text
Bluesky Scheduler Summary

JSON files: 4
Threads completed: 2
Published segments: 5
Dry-run previews: 0
Previewed segments: 0
Future posts: 12
Deferred posts: 0
Missed posts: 0
Failed posts: 0
Partial posts: 0
Uncertain posts: 0
File errors: 0
```

The values above are illustrative.

Threads completed refers to completed Bluesky reply chains, not publications on the Threads platform.

### GitHub Actions Notifications

Enable appropriate GitHub Actions failure notifications to receive alerts when publishing workflows fail.

Review failed executions rather than relying solely on automatic retries.

## Troubleshooting

### Scheduled Workflow Runs Late

GitHub Actions scheduled workflows are best-effort.

Execution may be delayed due to platform load, scheduling behavior, or runner availability.

Review:

- Workflow trigger information.
- UTC execution time.
- Eastern execution time.
- Publishing window checks.
- Maximum lateness configuration.

The scheduler intentionally skips publication outside configured windows.

Posts exceeding the maximum lateness threshold are marked as missed when processed.

### Scheduled Workflow Does Not Run

Check:

- GitHub Actions is enabled.
- The workflow exists on the default branch.
- The default branch matches the configured main branch.
- The scheduled workflow has not been disabled.
- The cron expressions are valid.
- The repository remains eligible for scheduled workflow execution.

GitHub may disable scheduled workflows in inactive public repositories.

Manually re-enable the workflow if necessary.

### Authentication Fails

Check:

- The correct account identifier is configured.
- The app password belongs to the intended account.
- The app password has not been revoked.
- The GitHub repository secret names match the workflow.
- The account is accessible.
- The Bluesky API is available.

If necessary, create a new app password and update the corresponding GitHub repository secret.

Do not expose credentials in workflow logs while troubleshooting.

### Unknown Account Identifier

Verify that the JSON account field matches a configured account identifier.

Supported identifiers in the current implementation:

```text
garretts_dev_desk
edge_studio
```

The legacy garrett_dev_desk alias is also accepted.

### Media File Not Found

Check:

- The image exists in the repository.
- The JSON path is relative to the repository root.
- The file name matches exactly.
- Capitalization is correct.
- The image has been committed to the publishing branch.

Example:

```text
media/garretts_dev_desk/example-series/cover.png
```

### Image Upload Fails

Check:

- The image format is supported.
- The image complies with Bluesky API upload requirements.
- The image file is not corrupted.
- The image dimensions and file size are appropriate.
- The account credentials are valid.
- The Bluesky API is available.

The scheduler does not automatically resize or compress images.

Large images may need to be optimized manually before publishing.

### Text Segmentation Fails

Check:

- All posts array entries contain valid text.
- Individual URLs can fit within the Bluesky text limit.
- Unusual Unicode sequences do not exceed the UTF-8 byte limit.

Run:

```bash
npm run post:dry-run
```

Review the generated segment counts and validation messages.

### Invalid Scheduled Timestamp

Ensure the timestamp uses ISO 8601 formatting and includes an explicit timezone offset.

Correct:

```text
2027-01-05T09:15:00-05:00
```

Incorrect:

```text
January 5 at 9:15 AM
```

Also verify that the selected offset corresponds to the intended Eastern time.

### Post Remains Queued

Possible explanations include:

- The scheduled time has not arrived.
- The publishing window has closed.
- The workflow has not executed.
- The workflow was delayed or skipped.
- A manual execution used dry-run mode.
- The post has not yet been processed.

Review the most recent scheduler execution logs.

### Existing Publication History Detected

The scheduler rejects queued entries that already contain certain publication tracking fields.

These may include:

```text
posted_at
publishing_started_at
pending_publication
bluesky_posts
threads_posts
```

This safeguard helps prevent accidental duplicate publication.

For cross-platform scheduling, use the original queued JSON content rather than copying an already-published entry from another scheduler.

Do not remove publication history without verifying the actual platform state.

### Duplicate or Partial Publication

Check the Bluesky account before retrying.

Review:

- bluesky_posts
- pending_publication
- publishing_started_at
- posted_at
- status

The scheduler saves publication progress locally throughout execution.

However, an interrupted runner or failed Git commit may prevent those changes from reaching the repository.

Exactly-once publication is not guaranteed.

### Publication Status Commit Fails

The remote publication may have succeeded even if GitHub could not commit the updated JSON file.

Before running the scheduler again:

1. Review the workflow logs.
2. Check the actual Bluesky account.
3. Identify any successfully published content.
4. Reconcile the JSON publication statuses.
5. Commit corrected statuses to the repository.

Do not assume that a failed workflow means nothing was published.

### Dependency Installation Fails

Verify:

- The configured Node.js version is supported.
- package.json contains valid JSON.
- package-lock.json is synchronized.
- The required dependency is available.

Run:

```bash
npm install
npm run check:syntax
npm audit
```

Review dependency updates before introducing potentially breaking changes.

## Compatibility With Threads Scheduler

This project shares a common JSON content model with a separate Threads scheduler.

Shared fields include:

```text
id
account
theme
series
scheduled_at
posts
media
alt
status
```

The shared structure allows compatible content to be prepared once and distributed to both scheduler repositories.

### Platform Comparison

| Capability | Threads Scheduler | Bluesky Scheduler |
|---|---|---|
| Multi-account publishing | Supported | Supported |
| Shared JSON format | Supported | Supported |
| Text limit per segment | 500 characters | 300 graphemes |
| Automatic text splitting | Not implemented | Supported |
| Connected reply chains | Not implemented | Supported |
| Single-image posts | Supported | Supported |
| Multiple images | Up to 10 media items | Up to 4 images |
| Video publishing | Supported | Not implemented |
| External media URLs | Supported | Not implemented |
| Repository media paths | Supported | Supported |
| Image-only posts | Supported | Supported |
| Eastern publishing windows | Supported | Supported |
| Maximum lateness threshold | Supported | Supported |
| Missed-post handling | Supported | Supported |
| Partial publication tracking | Supported | Supported |
| Uncertain publication handling | Supported | Supported |
| Dry-run validation | Supported | Supported |
| Authentication | OAuth access tokens | App passwords |
| Automatic token renewal | Required for ongoing OAuth maintenance | Not required |

These capabilities describe the companion scheduler implementations rather than the full capabilities of either social media platform.

### Recommended Cross-Platform Workflow

1. Prepare the original content in the shared JSON format.
2. Assign the intended account and scheduled timestamp.
3. Include repository-relative image paths when applicable.
4. Keep shared media entries within the supported Bluesky image limit.
5. Set the initial status to queued.
6. Copy the original JSON content into each repository.
7. Copy the required media files into each repository.
8. Run content validation.
9. Allow each scheduler to publish independently.

Each repository maintains its own publication statuses and platform-specific publication metadata.

Do not synchronize already-processed status fields between repositories.

## Security

This repository is designed to be publicly accessible without exposing authentication credentials.

### Credential Handling

Never commit:

- Bluesky app passwords
- Primary account passwords
- Authentication session tokens
- GitHub personal access tokens
- Private environment files
- Credential-containing logs
- Screenshots containing credentials

Use GitHub Actions Secrets for automated workflows.

If local live publishing is necessary, provide credentials through secure local environment variables.

Do not hardcode credentials in JavaScript or YAML files.

### Public Content Visibility

Because this repository is public, the following information may be visible before publication:

- Scheduled post content
- Images
- Publication timestamps
- Account routing identifiers
- Publication metadata
- GitHub Actions logs
- Historical Git commits

Do not store confidential, embargoed, customer-specific, or otherwise sensitive content in a public scheduler repository.

Removing a file from the current repository does not necessarily remove it from Git history.

Unlike the companion Threads implementation, Bluesky image uploads do not inherently require a public repository.

A private repository could be considered if scheduled content confidentiality becomes important, subject to GitHub Actions usage limits and billing.

### Repository Permissions

Use least-privilege permissions for GitHub Actions.

The publishing workflow requires repository contents write access to commit publication status updates.

Restrict access to workflow modification and the default branch.

Review third-party GitHub Actions before use.

Consider pinning actions to verified commit SHAs for stronger supply-chain protection.

Do not expose publishing credentials to untrusted pull request code.

### Credential Exposure

If a credential is accidentally exposed:

1. Revoke the affected app password immediately.
2. Generate a replacement app password.
3. Update the corresponding GitHub repository secret.
4. Review workflow logs and Git history.
5. Remove exposed material where possible.
6. Investigate unauthorized account activity.

Deleting a credential from the latest commit alone is insufficient.

### Repository Exclusions

The .gitignore file excludes local dependencies, environment files, credential files, logs, temporary files, and development artifacts.

The following should remain tracked:

```text
package-lock.json
posts/
media/
scripts/
.github/workflows/
```

The .gitignore file does not remove credentials that were previously committed.

## Design Principles

### Minimal Infrastructure

The project avoids dedicated servers, databases, and unnecessary third-party scheduling services.

### File-Based Configuration

Scheduled content remains human-readable, portable, and version-controlled.

### Cross-Platform Compatibility

A shared content model reduces repetitive preparation across supported social platforms.

### Platform-Specific Adaptation

Each publishing engine handles the requirements of its own platform.

Bluesky Scheduler automatically adapts longer content into smaller connected posts.

### Conservative Failure Recovery

Ambiguous publication attempts require manual verification rather than automatic retries.

### Secure Authentication

Credentials are stored outside source control and accessed only when required.

### Maintainability

The project uses native Node.js functionality wherever practical and minimizes external dependencies.

### Operational Transparency

Publication statuses, execution logs, and platform-specific metadata provide visibility into scheduler behavior.

## Known Limitations

- GitHub Actions does not guarantee exact execution times.
- Scheduled workflows may be delayed or skipped.
- Pending workflow executions may be replaced by newer runs.
- Missed posts require manual rescheduling.
- Partial reply chains cannot automatically resume.
- Duplicate publication prevention is not absolute.
- Runner interruptions may prevent publication metadata from being committed.
- Individual API requests do not have explicit request timeouts.
- Image upload sizes and dimensions are not automatically validated or adjusted.
- Video publishing is not implemented.
- External-only media URLs are not supported.
- All images are attached to the root post.
- Automatic external link preview cards are not implemented.
- URL-aware text segmentation uses heuristic detection.
- Public repositories expose scheduled content before publication.
- The scheduler does not automatically correct incorrect timezone offsets.
- Post IDs are not globally checked for uniqueness.
- Entries are processed in file and array order rather than globally sorted by scheduled time.
- Dry-run validation does not replace live API integration testing.
- App passwords may become invalid or be revoked.
- Platform API requirements and limits may change.

The project is intended for lightweight personal and small-scale content automation rather than guaranteed real-time or enterprise-scale publishing.

## Potential Future Enhancements

Possible future improvements include:

- Automated unit tests
- Automated integration tests
- Deterministic publication record identifiers
- Publication reconciliation after interrupted executions
- Stronger duplicate detection
- Automatic partial reply-chain recovery
- Explicit API request timeouts
- Image upload size validation
- Automatic image compression
- Automatic image resizing
- Video publishing
- External image URL support
- Automatic external link preview cards
- Configurable publishing windows
- Chronological queue processing
- Account configuration files
- Publication analytics
- Shared cross-platform content repositories
- External scheduling triggers
- Private content queue support

These enhancements are not required for the current core scheduling functionality.

## Version History

### Version 2.0.0

Reliability, scheduling, and maintainability improvements.

- Added Eastern time publishing safeguards.
- Added configurable maximum posting delay.
- Added missed-post handling.
- Added publication progress tracking.
- Added partial and uncertain publication statuses.
- Improved individual post error isolation.
- Added JSON file error isolation.
- Added atomic local JSON updates.
- Improved URL-aware text segmentation.
- Added UTF-8 byte validation.
- Added image-only post support.
- Added media path validation.
- Improved dry-run reporting.
- Added future content validation during dry runs.
- Added manual workflow dry-run input.
- Added JavaScript syntax validation.
- Expanded execution summaries.
- Updated runtime configuration to Node.js 24.
- Added project documentation.

### Version 1.0.0

Initial multi-account Bluesky scheduler.

- GitHub Actions publishing workflow
- JSON-based content scheduling
- Multi-account authentication
- App-password authentication
- Text and image publishing
- Automatic text segmentation
- Connected reply chains
- Rich-text facet detection
- Recursive JSON discovery
- Account aliases
- Threads-compatible media format
- Publication status updates

## Project Background

Bluesky Scheduler was developed as part of Garrett's Dev Desk, an independent development initiative focused on practical software utilities, workflow automation, and thoughtful digital tools.

The project originated from a desire to reduce repetitive content distribution tasks while maintaining direct control over content preparation, scheduling, platform adaptation, infrastructure, and authentication.

Together with the companion Threads scheduler, it demonstrates how a common structured content model can support multiple platform-specific publishing workflows.

It also serves as a practical exploration of:

- API integration
- Workflow automation
- Continuous integration and deployment
- Secure credential management
- Structured data validation
- Unicode-aware text processing
- Cross-platform content transformation
- Serverless execution
- Operational reliability
- Failure recovery
- Developer documentation

The emphasis is on building maintainable solutions to real operational needs without introducing unnecessary infrastructure complexity.

## About Garrett's Dev Desk

Garrett's Dev Desk is an independent collection of practical software tools, experiments, and resources designed to make everyday work a little clearer and easier to manage.

Website:

https://garrettsdevdesk.com

## Resources

- [Bluesky Developer Documentation](https://docs.bsky.app/)
- [AT Protocol Documentation](https://atproto.com/)
- [AT Protocol GitHub Repository](https://github.com/bluesky-social/atproto)
- [AT Protocol API Package](https://www.npmjs.com/package/@atproto/api)
- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [GitHub Actions Secrets](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions)
- [Node.js Documentation](https://nodejs.org/docs/latest/api/)
- [npm Documentation](https://docs.npmjs.com/)

## License

Copyright © Garrett's Dev Desk.

No open-source license is currently specified.

Public visibility of this repository does not constitute permission to redistribute, modify, or commercially reuse the project beyond rights otherwise granted by applicable law or platform terms.

## Disclaimer

This project is an independent utility and is not affiliated with, endorsed by, or sponsored by Bluesky, Meta, Threads, or GitHub.

Users are responsible for complying with applicable platform terms, API requirements, content policies, and credential security practices.

The software is provided without guarantees of availability, publication timing, or successful content delivery.
