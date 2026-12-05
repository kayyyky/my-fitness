import { useEffect, useState } from 'react'
import { AppRouter } from './app/AppRouter.jsx'
import PwaStatus from './app/PwaStatus.jsx'
import Button from './components/ui/Button.jsx'
import { initializeSettings } from './db/seed.js'

export default function App() {
  const [startup, setStartup] = useState('loading')

  useEffect(() => {
    if (startup !== 'loading') return
    let active = true
    initializeSettings().then(
      () => { if (active) setStartup('ready') },
      () => { if (active) setStartup('error') },
    )
    return () => { active = false }
  }, [startup])

  if (startup !== 'ready') {
    return (
      <main className="safe-pt mx-auto w-full max-w-md space-y-4 px-4">
        <h1 className="text-2xl font-semibold">My Fitness</h1>
        {startup === 'error' ? (
          <>
            <p role="alert">Não foi possível abrir os dados locais.</p>
            <Button onClick={() => setStartup('loading')}>Tentar novamente</Button>
          </>
        ) : <p role="status">Abrindo dados locais…</p>}
      </main>
    )
  }
  return (
    <>
      <AppRouter />
      <PwaStatus />
    </>
  )
}
