# GitHub PR Review Helper

A lightweight Chrome extension for GitHub pull request review pages.

## Version
Current version: **1.3.0**

## What it does now
PR navigation helper with support for both GitHub's classic and new (Preview) UI experiences.

Features:
- **Classic / New UI toggle** — switch between GitHub's classic experience (`/files`) and new experience (`/changes`), or use Auto to detect automatically
- **Refresh page summary** from the popup
- See counts for:
  - changed files
  - unviewed files
  - files with comments
- **Jump to next unviewed file**
- **Jump to next file with comments**
- **Mark all files as viewed**
- **Reset all viewed files**
- Mode preference is persisted across sessions
- Clearer feedback when the current page is unsupported or GitHub is not exposing the needed controls

## Why this feature was chosen
For large pull requests, the biggest pain is often navigation rather than raw toggling. This version helps reviewers answer:
- what is left to look at?
- where are the commented files?
- what should I jump to next?

It keeps the extension lightweight and popup-driven, without adding auth or backend complexity.

## Supported pages
Designed for:
- `https://github.com/*`
- GitHub pull request **Files changed** pages
- sessions where GitHub renders per-file viewed toggles and changed file sections

It may not work when:
- you are not on the **Files changed** tab
- GitHub is not showing reviewer viewed controls
- the PR page has not fully loaded yet
- GitHub changes internal DOM structure for file/comment sections
- some comment markers are hidden inside collapsed or lazy-loaded sections

## Repo structure
- `manifest.json` — extension metadata and permissions
- `popup.html` — popup UI
- `popup.js` — popup behavior and summary/navigation actions
- `githubPage.js` — GitHub page detection, file summary extraction, navigation, and viewed-toggle logic
- `service-worker.js` — minimal MV3 background worker
- `icons/` — extension icons

## Install locally in Chrome
1. Open `chrome://extensions`
2. Turn on **Developer mode**
3. Click **Load unpacked**
4. Select this folder: `/Users/notrixsubagents/Documents/projects/github-chrome-extension`
5. If the extension is already loaded, click **Reload** after pulling these changes
6. Pin the extension if you want quicker access while reviewing PRs

## Manual test flow
1. Load or reload the unpacked extension in Chrome
2. Open a GitHub pull request on the **Files changed** tab
3. Click the extension icon
4. Confirm the popup reports counts for changed files, unviewed files, and files with comments
5. Click **Jump to next unviewed file** and confirm the page scrolls to the next unviewed file section
6. Click **Jump to next file with comments** and confirm the page scrolls to a file section containing comments
7. Click **Mark all files as viewed**
8. Confirm GitHub marks available files as viewed and the unviewed count drops
9. Click **Reset all viewed files**
10. Confirm viewed state is removed again and the unviewed count increases

## Local validation used for this feature
- `node validate.js`
- `python3 -c "import json; json.load(open('manifest.json'))"`
- `node --check popup.js`
- `node --check githubPage.js`
- `node --check service-worker.js`

The validation script bundles the core checks above and also fetches a real public GitHub pull request **Files changed** page to verify the extension's DOM assumptions still match a live page.

## Runtime validation / loadability
This project is a Chrome extension, so there is no dev server to restart. The correct runtime validation is:
- Chrome can reload the unpacked extension successfully
- the popup opens without script errors
- the feature works on a real GitHub PR **Files changed** page

## Current permissions
- `activeTab`
- `scripting`
- host permission for `https://github.com/*`

These stay intentionally small for the current popup-driven workflow.

## Validation notes
The navigation helper uses lightweight DOM heuristics:
- changed files are detected from GitHub file containers
- commented files are detected from common inline/review thread containers
- next-file navigation scrolls to the next matching file relative to the current viewport

That makes the feature useful today, while keeping the code simple enough to adapt if GitHub changes its DOM later.
