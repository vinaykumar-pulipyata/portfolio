import { createContext, useContext } from 'react'
import type { AppId } from './apps'

interface DesktopActions {
  open: (id: AppId) => void
}

export const DesktopContext = createContext<DesktopActions>({ open: () => {} })
export const useDesktop = () => useContext(DesktopContext)
