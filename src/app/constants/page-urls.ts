export const PAGE_URLS = Object.freeze({
  LAYOUT: '/',
});

export type PageUrlType = (typeof PAGE_URLS)[keyof typeof PAGE_URLS];
