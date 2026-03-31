const SELECTORS = {
  reviewedCheckboxes: '.js-reviewed-checkbox',
  filesChangedContainer: '#files',
  file: '.file',
  fileHeader: '.file-header',
  filePathLink: '.file-header a[href*="#diff-"]',
  commentIndicators: [
    '.review-thread',
    '.js-resolvable-timeline-thread-container',
    '.inline-comments',
    '.js-inline-comments-container',
    '.comment-holder',
    '.js-comment-container'
  ].join(', ')
};

function isPullRequestFilesPage() {
  return /\/pull\/\d+\/files(?:$|[?#])/.test(window.location.pathname + window.location.search + window.location.hash)
    || Boolean(document.querySelector(SELECTORS.filesChangedContainer));
}

function getReviewedCheckboxes() {
  return Array.from(document.querySelectorAll(SELECTORS.reviewedCheckboxes));
}

function getFileElements() {
  return Array.from(document.querySelectorAll(SELECTORS.file));
}

function getFileLabel(fileEl, index) {
  const link = fileEl.querySelector(SELECTORS.filePathLink);
  const text = link?.textContent?.trim();

  return text || `File ${index + 1}`;
}

function fileHasComments(fileEl) {
  return Boolean(fileEl.querySelector(SELECTORS.commentIndicators));
}

function getFileCheckbox(fileEl) {
  return fileEl.querySelector(SELECTORS.reviewedCheckboxes);
}

function collectFileMetadata() {
  return getFileElements().map((fileEl, index) => {
    const checkbox = getFileCheckbox(fileEl);

    return {
      index,
      label: getFileLabel(fileEl, index),
      hasComments: fileHasComments(fileEl),
      viewed: checkbox ? Boolean(checkbox.checked) : null,
      top: fileEl.getBoundingClientRect().top,
      element: fileEl
    };
  });
}

function summarizePage() {
  if (!isPullRequestFilesPage()) {
    return {
      ok: false,
      isPullRequestFilesPage: false,
      message: 'This page is not a supported GitHub pull request Files changed view.'
    };
  }

  const checkboxes = getReviewedCheckboxes();
  const files = collectFileMetadata();
  const filesWithComments = files.filter((file) => file.hasComments).length;
  const unviewedFiles = files.filter((file) => file.viewed === false).length;

  return {
    ok: true,
    isPullRequestFilesPage: true,
    viewedControlCount: checkboxes.length,
    fileCount: files.length,
    filesWithComments,
    unviewedFiles,
    message: files.length
      ? `Found ${files.length} changed files • ${unviewedFiles} unviewed • ${filesWithComments} with comments.`
      : 'Files changed page detected, but no changed files are currently visible.'
  };
}

function toggleReviewedState(targetChecked) {
  if (!isPullRequestFilesPage()) {
    return {
      ok: false,
      reason: 'unsupported-page',
      message: 'Open a GitHub pull request on the Files changed tab first.'
    };
  }

  const checkboxes = getReviewedCheckboxes();

  if (!checkboxes.length) {
    return {
      ok: false,
      reason: 'no-controls',
      message: 'No per-file viewed controls were found on this page. GitHub may require an authenticated review session.'
    };
  }

  let changed = 0;

  for (const checkbox of checkboxes) {
    if (checkbox.checked !== targetChecked) {
      checkbox.click();
      changed += 1;
    }
  }

  const actionLabel = targetChecked ? 'viewed' : 'reset';

  return {
    ok: true,
    reason: changed > 0 ? 'updated' : 'unchanged',
    changed,
    total: checkboxes.length,
    unchanged: checkboxes.length - changed,
    message: changed > 0
      ? `Updated ${changed} of ${checkboxes.length} file viewed toggles (${actionLabel}).`
      : `Nothing changed. All ${checkboxes.length} file viewed toggles were already ${actionLabel}.`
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

function navigateToFile(mode) {
  if (!isPullRequestFilesPage()) {
    return {
      ok: false,
      reason: 'unsupported-page',
      message: 'Open a GitHub pull request on the Files changed tab first.'
    };
  }

  const files = collectFileMetadata();

  if (!files.length) {
    return {
      ok: false,
      reason: 'no-files',
      message: 'No changed files are available to navigate.'
    };
  }

  const matcher = mode === 'next-commented'
    ? (file) => file.hasComments
    : (file) => file.viewed === false;
  const label = mode === 'next-commented' ? 'file with comments' : 'unviewed file';
  const currentIndex = findCurrentFileIndex(files);

  for (let offset = 1; offset <= files.length; offset += 1) {
    const candidate = files[(currentIndex + offset) % files.length];

    if (!matcher(candidate)) {
      continue;
    }

    const header = candidate.element.querySelector(SELECTORS.fileHeader) || candidate.element;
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
    message: mode === 'next-commented'
      ? 'No files with comments were found on this page.'
      : 'No unviewed files were found on this page.'
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === 'github-pr-helper:analyze') {
    sendResponse(summarizePage());
    return false;
  }

  if (message?.type === 'github-pr-helper:set-viewed-state') {
    sendResponse(toggleReviewedState(Boolean(message.targetChecked)));
    return false;
  }

  if (message?.type === 'github-pr-helper:navigate') {
    sendResponse(navigateToFile(message.mode));
    return false;
  }

  return false;
});
