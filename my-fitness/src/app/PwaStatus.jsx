import { useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import Button from '../components/ui/Button.jsx'

export default function PwaStatus() {
  const [updating, setUpdating] = useState(false)
  const [error, setError] = useState(false)
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!offlineReady && !needRefresh) {
    return null
  }

  async function handleConfirmUpdate() {
    if (updating) return
    setUpdating(true)
    setError(false)
    try {
      await updateServiceWorker(true)
    } catch {
      setError(true)
      setUpdating(false)
    }
  }

  function handleDismiss() {
    setOfflineReady(false)
    setNeedRefresh(false)
    setError(false)
  }

  return (
    <aside
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-[calc(var(--bottom-nav-height)_+_var(--safe-bottom)_+_1rem)] z-50 mx-auto max-w-md rounded-card border border-border bg-surface-elevated p-4 shadow-lg"
    >
      <p className="text-sm font-medium text-text">
        {needRefresh
          ? 'Nova versão disponível.'
          : 'App pronto para uso offline.'}
      </p>
      {needRefresh && (
        <p className="mt-1 text-xs text-muted">
          Salve alterações pendentes antes de atualizar.
        </p>
      )}
      {error && <p className="text-sm text-danger">A atualização falhou. Tente novamente.</p>}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        {needRefresh && (
          <Button
            tone="primary"
            onClick={handleConfirmUpdate}
            disabled={updating}
          >
            {updating ? 'Atualizando…' : 'Atualizar agora'}
          </Button>
        )}
        <Button tone="secondary" onClick={handleDismiss} disabled={updating}>
          {needRefresh ? 'Depois' : 'Fechar'}
        </Button>
      </div>
    </aside>
  )
}
