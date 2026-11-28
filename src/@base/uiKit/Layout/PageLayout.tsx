import type {FC} from 'react';
import {Fragment} from 'react';
import {Outlet} from 'react-router';

export const PageLayout: FC = () => (
  <Fragment>
    <main>
      <Outlet />
    </main>
  </Fragment>
);
