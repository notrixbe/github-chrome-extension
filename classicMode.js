const CLASSIC_MODE = {
  name: 'classic',

  urlPattern: /\/pull\/\d+\/files(?:$|[?#])/,

  selectors: {
    container: '#files',
    file: '.file',
    fileHeader: '.file-header',
    filePathLink: '.file-header a[href*="#diff-"]',
    viewedControl: '.js-reviewed-checkbox',
    commentIndicators: [
      '.review-thread',
      '.js-resolvable-timeline-thread-container',
      '.inline-comments',
      '.js-inline-comments-container',
      '.comment-holder',
      '.js-comment-container'
    ].join(', ')
  },

  isControlViewed(control) {
    return Boolean(control.checked);
  }
};
