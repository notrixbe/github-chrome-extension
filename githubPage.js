function getUrlPath() {
  return window.location.pathname + window.location.search + window.location.hash;
}

function detectMode() {
  const urlPath = getUrlPath();

  if (CLASSIC_MODE.urlPattern.test(urlPath)) {
    return CLASSIC_MODE;
  }

  if (NEW_MODE.urlPattern.test(urlPath)) {
    return NEW_MODE;
  }

  if (document.querySelector(CLASSIC_MODE.selectors.container)) {
    return CLASSIC_MODE;
  }

  if (document.querySelector(NEW_MODE.selectors.container)) {
    return NEW_MODE;
  }

  return null;
}

function resolveMode(requestedModeName) {
  if (requestedModeName === 'classic') {
    return CLASSIC_MODE;
  }

  if (requestedModeName === 'new') {
    return NEW_MODE;
  }

  return detectMode();
}

function isPullRequestFilesPage(mode) {
  return mode.urlPattern.test(getUrlPath())
    || Boolean(document.querySelector(mode.selectors.container));
}

function getFileLabel(fileEl, index, selectors) {
  const link = fileEl.querySelector(selectors.filePathLink);
  const text = link?.textContent?.trim();

  return text || `File ${index + 1}`;
}

function collectFileMetadata(mode) {
  const { selectors } = mode;
  const fileElements = Array.from(document.querySelectorAll(selectors.file));

  return fileElements.map((fileEl, index) => {
    const viewedControl = fileEl.querySelector(selectors.viewedControl);

    return {
      index,
      label: getFileLabel(fileEl, index, selectors),
      hasComments: Boolean(fileEl.querySelector(selectors.commentIndicators)),
      viewed: viewedControl ? mode.isControlViewed(viewedControl) : null,
      top: fileEl.getBoundingClientRect().top,
      element: fileEl
    };
  });
}

function summarizePage(requestedModeName) {
  const mode = resolveMode(requestedModeName);

  if (!mode || !isPullRequestFilesPage(mode)) {
    return {
      ok: false,
      isPullRequestFilesPage: false,
      detectedMode: mode?.name ?? null,
      message: 'This page is not a supported GitHub pull request Files changed view.'
    };
  }

  const files = collectFileMetadata(mode);
  const filesWithComments = files.filter((file) => file.hasComments).length;
  const unviewedFiles = files.filter((file) => file.viewed === false).length;
  const viewedControlCount = document.querySelectorAll(mode.selectors.viewedControl).length;

  return {
    ok: true,
    isPullRequestFilesPage: true,
    detectedMode: mode.name,
    viewedControlCount,
    fileCount: files.length,
    filesWithComments,
    unviewedFiles,
    message: files.length
      ? `Found ${files.length} changed files • ${unviewedFiles} unviewed • ${filesWithComments} with comments.`
      : 'Files changed page detected, but no changed files are currently visible.'
  };
}

function toggleReviewedState(targetChecked, requestedModeName) {
  const mode = resolveMode(requestedModeName);

  if (!mode || !isPullRequestFilesPage(mode)) {
    return {
      ok: false,
      reason: 'unsupported-page',
      message: 'Open a GitHub pull request on the Files changed tab first.'
    };
  }

  const controls = Array.from(document.querySelectorAll(mode.selectors.viewedControl));

  if (!controls.length) {
    return {
      ok: false,
      reason: 'no-controls',
      message: 'No per-file viewed controls were found on this page. GitHub may require an authenticated review session.'
    };
  }

  let changed = 0;

  for (const control of controls) {
    if (mode.isControlViewed(control) !== targetChecked) {
      control.click();
      changed += 1;
    }
  }

  const actionLabel = targetChecked ? 'viewed' : 'reset';

  return {
    ok: true,
    reason: changed > 0 ? 'updated' : 'unchanged',
    changed,
    total: controls.length,
    unchanged: controls.length - changed,
    message: changed > 0
      ? `Updated ${changed} of ${controls.length} file viewed toggles (${actionLabel}).`
      : `Nothing changed. All ${controls.length} file viewed toggles were already ${actionLabel}.`
  };
}

function findCurrentFileIndex(files) {
  const viewportThreshold = window.innerHeight * 0.25;
  const firstVisibleIndex = files.findIndex((file) => file.top >= 0 && file.top <= viewportThreshold);

  if (firstVisibleIndex >= 0) {
    return firstVisibleIndex;
  }

  const lastAboveFoldIndex = files.reduce((bestIndex, file, index) => {
    if (file.top < 0) {
      return index;
    }

    return bestIndex;
  }, -1);

  return Math.max(lastAboveFoldIndex, 0);
}

function navigateToFile(direction, requestedModeName) {
  const mode = resolveMode(requestedModeName);

  if (!mode || !isPullRequestFilesPage(mode)) {
    return {
      ok: false,
      reason: 'unsupported-page',
      message: 'Open a GitHub pull request on the Files changed tab first.'
    };
  }

  const files = collectFileMetadata(mode);

  if (!files.length) {
    return {
      ok: false,
      reason: 'no-files',
      message: 'No changed files are available to navigate.'
    };
  }

  const matcher = direction === 'next-commented'
    ? (file) => file.hasComments
    : (file) => file.viewed === false;
  const label = direction === 'next-commented' ? 'file with comments' : 'unviewed file';
  const currentIndex = findCurrentFileIndex(files);

  for (let offset = 1; offset <= files.length; offset += 1) {
    const candidate = files[(currentIndex + offset) % files.length];

    if (!matcher(candidate)) {
      continue;
    }

    const header = candidate.element.querySelector(mode.selectors.fileHeader) || candidate.element;
    header.scrollIntoView({ behavior: 'smooth', block: 'start' });

    return {
      ok: true,
      reason: 'navigated',
      index: candidate.index,
      label: candidate.label,
      message: `Jumped to ${label}: ${candidate.label}`
    };
  }

  return {
    ok: false,
    reason: 'no-match',
    message: direction === 'next-commented'
      ? 'No files with comments were found on this page.'
      : 'No unviewed files were found on this page.'
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'github-pr-helper:analyze') {
    sendResponse(summarizePage(message.uiMode));
    return false;
  }

  if (message?.type === 'github-pr-helper:set-viewed-state') {
    sendResponse(toggleReviewedState(Boolean(message.targetChecked), message.uiMode));
    return false;
  }

  if (message?.type === 'github-pr-helper:navigate') {
    sendResponse(navigateToFile(message.direction, message.uiMode));
    return false;
  }

  return false;
});
