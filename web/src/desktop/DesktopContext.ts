import { createContext, useContext } from 'react'
import type { AppId } from './apps'

interface DesktopActions {
  open: (id: AppId) => void
  close: (id: AppId) => void
}

export const DesktopContext = createContext<DesktopActions>({ open: () => {}, close: () => {} })
export const useDesktop = () => useContext(DesktopContext)
