const NEW_MODE = {
  name: 'new',

  urlPattern: /\/pull\/\d+\/changes(?:$|[?#])/,

  selectors: {
    container: '#diff-comparison-viewer-container',
    file: '[class*="PullRequestDiffsList-module__diffEntry"]',
    fileHeader: '[class*="DiffFileHeader-module__diff-file-header"]',
    filePathLink: '[class*="file-name"] a[href*="#diff-"]',
    viewedControl: 'button[aria-label*="Viewed"]',
    commentIndicators: '.octicon-comment-discussion'
  },

  isControlViewed(control) {
    return control.getAttribute('aria-pressed') === 'true'
      || control.getAttribute('aria-label') === 'Viewed';
  }
};
