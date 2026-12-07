export const PAGE_URLS = Object.freeze({
  LAYOUT: '/',
  UI_KIT: '/ui-kit',
});

export type PageUrlType = (typeof PAGE_URLS)[keyof typeof PAGE_URLS];
