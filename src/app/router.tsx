import { createBrowserRouter } from 'react-router'
import { PAGE_URLS } from './constants/page-urls'
import { PageLayout } from '@base/uiKit/Layout/PageLayout'

export const router = createBrowserRouter([
  {
    path: PAGE_URLS.LAYOUT,
    element: <PageLayout />,
  },
]);
