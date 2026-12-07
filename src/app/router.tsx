import { createBrowserRouter } from 'react-router'
import { PAGE_URLS } from './constants/page-urls'
import { PageLayout } from '@base/uiKit/Layout/PageLayout'
import { GiveawayPage } from './pages/giveaway/GiveawayPage'
import { UiKitPage } from './pages/ui-kit/UiKitPage'

export const router = createBrowserRouter([
  {
    path: PAGE_URLS.LAYOUT,
    element: <PageLayout />,
    children: [
      { index: true, element: <GiveawayPage /> },
      { path: PAGE_URLS.UI_KIT, element: <UiKitPage /> },
    ],
  },
])
