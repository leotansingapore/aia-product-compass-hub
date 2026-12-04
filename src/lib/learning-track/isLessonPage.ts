// Day, recap, reference, assignment and worksheet pages (not the hubs that list them).
export const isLessonPage = (pathname: string) =>
  /^\/learning-track\/(.+\/day\/\d+|first-60-days\/(recap|reference)\/|(pre|post)-rnf\/(assignments|worksheets)\/[^/]+)/.test(pathname);
