import { RouterProvider } from 'react-router';
import { router } from './router'
import { StoreProvider } from './providers/StoreProvider'

export const App = () => {
  return (
    <StoreProvider>
      <RouterProvider router={router} />
    </StoreProvider>
  );
};
