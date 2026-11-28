import {RouterProvider} from 'react-router';
import {Fragment, type FC} from 'react';
import { router } from './router'

export const App: FC = () => {
  return (
    <Fragment>
      <RouterProvider router={router} />
    </Fragment>
  );
};
