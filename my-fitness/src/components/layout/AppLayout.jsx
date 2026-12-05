import { Outlet } from 'react-router-dom'
import BottomNav from './BottomNav.jsx'

export default function AppLayout() {
  return (
    <>
      <main className="safe-pt safe-pb-nav mx-auto w-full max-w-md px-4">
        <Outlet />
      </main>
      <BottomNav />
    </>
  )
}
