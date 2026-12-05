import { useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Input from '../../components/ui/Input.jsx'
import { buildBackup, MAX_BACKUP_SIZE, parseBackup, restoreBackup } from '../../services/backupService.js'
import { localDate } from '../../utils/date.js'

const labels = {
  exercises: 'Exercícios', routines: 'Fichas', workoutSessions: 'Sessões', workoutSets: 'Séries',
  foodEntries: 'Alimentos', weightEntries: 'Pesagens', settings: 'Configurações',
}

async function downloadBackup() {
  const backup = await buildBackup()
  const file = new File([JSON.stringify(backup, null, 2)], `my-fitness-backup-${localDate()}.json`, { type: 'application/json' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Backup My Fitness' })
      return true
    } catch (error) {
      if (error.name === 'AbortError') return false
    }
  }
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  return true
}

export default function BackupPanel() {
  const [backup, setBackup] = useState(null)
  const [exported, setExported] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  async function run(action) {
    setMessage(null)
    setBusy(true)
    try {
      await action()
    } catch (error) {
      setMessage({ error: true, text: error.message })
    } finally {
      setBusy(false)
    }
  }

  function selectFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBackup(null)
    setExported(false)
    void run(async () => {
      if (file.size > MAX_BACKUP_SIZE) throw new Error('O backup ultrapassa 10 MB.')
      setBackup(parseBackup(await file.text()))
    })
  }

  function exportCurrent() {
    void run(async () => {
      if (await downloadBackup()) {
        setExported(true)
        setMessage({ text: 'Exportação iniciada. Guarde o arquivo em um local privado.' })
      }
    })
  }

  function restore() {
    if (!window.confirm('Substituir todos os registros deste aparelho pelos dados do backup?')) return
    void run(async () => {
      await restoreBackup(backup)
      setBackup(null)
      setExported(false)
      setMessage({ text: 'Backup restaurado.' })
    })
  }

  function requestPersistence() {
    void run(async () => {
      const persistent = await navigator.storage.persist()
      setMessage({ text: persistent ? 'O navegador concedeu armazenamento persistente.' : 'O navegador manteve o armazenamento padrão.' })
    })
  }

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">Backup local</h2>
      <p className="text-sm text-muted">O arquivo contém seus registros pessoais. Guarde-o no app Arquivos ou em outro local privado.</p>
      <Button tone="secondary" disabled={busy} onClick={exportCurrent}>Exportar backup atual</Button>
      {typeof navigator !== 'undefined' && navigator.storage?.persist && (
        <Button tone="secondary" disabled={busy} onClick={requestPersistence}>Solicitar armazenamento persistente</Button>
      )}
      <Input type="file" label="Selecionar backup JSON" accept=".json,application/json" disabled={busy} onChange={selectFile} />
      {backup && (
        <div className="space-y-3 border-t border-border pt-3">
          <h3 className="font-semibold">Registros a restaurar</h3>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            {Object.entries(labels).map(([key, label]) => (
              <div key={key} className="flex justify-between gap-2"><dt>{label}</dt><dd>{backup.data[key].length}</dd></div>
            ))}
          </dl>
          <p className="text-sm text-warning">A restauração substitui todos os registros atuais. Exporte uma cópia antes de continuar.</p>
          <Button tone="danger" disabled={busy || !exported} onClick={restore}>Restaurar backup</Button>
        </div>
      )}
      {message && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'text-danger' : 'text-success'}>{message.text}</p>}
    </Card>
  )
}
