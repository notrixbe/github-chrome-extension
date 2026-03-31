# GitHub Code Review Helper

Chrome extension for reducing friction while reviewing GitHub pull requests.

## Current status
This repo currently implements two bulk actions from the popup:
- **Viewed**: attempts to mark all files as viewed on the active GitHub PR page
- **Reset**: attempts to unmark viewed files

The implementation is intentionally tiny, but the current DOM interaction is brittle and needs modernization before bigger review-helper features are added.

## Repo review summary

### Target project
- Project path: `/Users/notrixsubagents/Documents/projects/github-chrome-extension`
- Extension type: Manifest V3 popup-driven extension
- Current files:
  - `manifest.json`
  - `popup.html`
  - `popup.js`
  - `icons/*`

### What the current code does
The popup injects a short function into the active tab with `chrome.scripting.executeScript(...)` and clicks all elements matching:
- `.js-reviewed-checkbox` to mark files viewed
- `.js-reviewed-checkbox` again to undo viewed state

So the current behavior is:
- no persistent content script
- no internal state or page analysis
- no GitHub API usage
- no file navigation, thread awareness, or comment awareness

## Verified current behavior and constraints

### Static code review findings
- The extension only works on `https://github.com/*` pages.
- It requires `activeTab` and `scripting`, which is appropriate for the current injection model.
- All page logic lives inline inside the popup event handlers, which makes selector maintenance harder.
- The popup labels are user-friendly but underspecified for edge cases.

### Live GitHub validation
Manual DOM validation was performed against a public PR files page:
- URL used: `https://github.com/vercel/next.js/pull/81546/files`
- Confirmed modern GitHub still exposes the PR files view and file list normally.
- Confirmed the current selector `.js-reviewed-checkbox` was **not present** on that signed-out public PR files page.
- Observed related UI elements like `.js-viewed-files-toggle`, but not the per-file selector the extension currently depends on.

### What this means
The current implementation is likely only functional when GitHub renders authenticated reviewer controls, and may fail silently on:
- signed-out browsing
- PR pages where viewed state controls are hidden or lazy-rendered
- DOM variations across review states

## Exact GitHub PR pages likely supported today
Based on the current implementation, the extension is only realistically aimed at:
- GitHub pull request **Files changed** pages
- authenticated sessions where per-file viewed checkboxes are rendered in the DOM

It is **not** clearly validated for:
- Conversation tab
- Checks tab
- commit diff pages
- split vs unified diff variations
- collapsed/lazy-loaded diffs
- signed-out public PR viewing

## Brittle selectors and interaction patterns
The main brittle assumptions are:
1. `.js-reviewed-checkbox` always exists
2. all target checkboxes are already mounted in the DOM
3. clicking each checkbox is safe and immediate
4. GitHub keeps stable internal class names for review UI
5. the current page is a PR files page rather than another GitHub page

Other weaknesses:
- no page-type detection
- no user-facing error or “unsupported page” message
- no reporting of how many files were changed
- no resilience around lazy-loaded file sections

## Smallest architecture improvement that helps future work
The smallest worthwhile improvement is to separate **popup UI** from **GitHub page logic**.

Recommended minimal restructuring:
- keep popup as a small command surface
- move GitHub DOM/query logic into a dedicated script such as `githubPage.js`
- centralize selectors/constants in one place
- add a lightweight page analysis function that returns:
  - whether the page is a supported PR files page
  - whether viewed controls are present
  - counts for files/comments/unresolved indicators when available

This preserves the current lightweight model while making future features easier to add and debug.

## Should logic move to a clearer content-script structure?
**Yes, eventually — but not necessarily full-time always-on content logic yet.**

Best next step:
- keep popup-driven actions for now
- inject a dedicated page module instead of inline anonymous functions
- only consider persistent content scripts once the feature set needs background state, keyboard navigation, or live page observation

Why this is the right intermediate step:
- lower complexity than a full architecture rewrite
- easier testing and maintenance than popup-only inline functions
- keeps permissions minimal
- creates a natural place for future PR-analysis helpers

## Which review pain points are realistic without GitHub API auth?
Realistic with DOM-only lightweight extension:
- next/previous file navigation
- changed-file quick jump menu
- summary/count of changed files on the current page
- unresolved thread detection when clearly exposed in DOM
- focus mode based on visible DOM signals
- bulk viewed/unviewed helpers

Less reliable without API/auth:
- cross-tab review history
- deep review metadata across hidden states
- robust repository-wide reviewer analytics
- anything requiring server-side PR state beyond the rendered page

## Product opportunity comparison

### Best first real feature: changed-file quick jump + next/previous navigation
Why this wins first:
- very visible reviewer value
- easier manual validation than thread parsing
- less brittle than trying to infer all unresolved state immediately
- useful on almost every non-trivial PR
- builds reusable page-analysis primitives for later features

### Second-best feature: unresolved thread helper
Potentially very high value, but riskier because:
- GitHub’s DOM for review thread state is more nuanced
- unresolved/resolved indicators may vary by page state and auth state
- validation is more situational

### Lower-priority opportunities
- focus mode for comment-heavy files
- reviewer checklist helper
- smarter bulk actions by file category

## Recommended implementation sequence
1. **Task 02 - Upgrade baseline**
   - bump version
   - move injected page logic into its own file
   - add page detection + graceful unsupported-page messaging
   - improve README and install/test notes
2. **Task 03 - First review-helper feature**
   - implement changed-file quick jump and/or next/previous file navigation
   - expose file counts and current-file awareness in popup
3. **Follow-up**
   - add unresolved-thread detection
   - add focus/filter modes once DOM signals are proven reliable

## Risks and technical constraints
- GitHub DOM selectors are private implementation details and can change.
- Authenticated vs signed-out rendering differs.
- Large PRs may lazy-load or virtualize some content.
- Split/unified views may expose different anchors or structures.
- Silent failure is currently too easy because the extension has no result reporting.

## Definition of a safer upgraded baseline
The extension should next provide:
- supported-page detection
- a result message like “12 files marked viewed” or “no viewed controls found”
- isolated selector/constants module
- clearer manual test steps for authenticated PR review pages

## Installation
1. Clone or download this repository.
2. Open `chrome://extensions`.
3. Enable **Developer mode**.
4. Click **Load unpacked** and choose this folder.

## Current manual test checklist
1. Open an authenticated GitHub pull request on the **Files changed** tab.
2. Open the extension popup.
3. Try **Viewed**.
4. Confirm files become marked viewed if GitHub exposes per-file viewed controls.
5. Try **Reset**.
6. Confirm viewed state is removed.
7. Repeat on a larger PR and note any missing/lazy-loaded files.

## Local validation used for this review
- `python3 -c "import json; json.load(open('manifest.json'))"`
- `node --check popup.js`
- live GitHub DOM inspection on a public PR files page via browser automation

## Recommended next task owner guidance
If picking up Task 02, do **not** add major features yet. First make the extension observable and maintainable.

If picking up Task 03, prefer **file navigation** as the first genuine review-helper feature.
