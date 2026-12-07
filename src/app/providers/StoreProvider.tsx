import type { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { store } from '@base/core/store'

export function StoreProvider({ children }: { children: ReactNode }) {
  return <Provider store={store}>{children}</Provider>
}
