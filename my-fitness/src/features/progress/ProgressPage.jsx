import { useLiveQuery } from 'dexie-react-hooks'
import { lazy, Suspense, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Input from '../../components/ui/Input.jsx'
import { formatDate, localDate } from '../../utils/date.js'
import { formatNumber } from '../../utils/validation.js'
import { deleteWeightEntry, listWeightEntries, saveWeightEntry } from './weightService.js'

const WeightChart = lazy(() => import('./WeightChart.jsx'))

export default function ProgressPage() {
  const [params, setParams] = useSearchParams()
  const [entry, setEntry] = useState(() => params.has('registrar') ? {} : null)
  const [message, setMessage] = useState(null)
  const [saving, setSaving] = useState(false)
  const history = useLiveQuery(() => listWeightEntries(), [], [])

  function close() {
    setEntry(null)
    if (params.has('registrar')) setParams({}, { replace: true })
  }

  async function submit(event) {
    event.preventDefault()
    const input = { ...Object.fromEntries(new FormData(event.currentTarget)), id: entry.id }
    setSaving(true)
    setMessage(null)
    try {
      try {
        await saveWeightEntry(input)
      } catch (error) {
        if (error.code !== 'WEIGHT_DATE_EXISTS') throw error
        if (!window.confirm('Substituir o registro de peso desta data?')) return
        await saveWeightEntry({ ...input, replace: true })
      }
      close()
      setMessage({ text: 'Peso salvo no aparelho.' })
    } catch (error) {
      setMessage({ text: error.message, error: true })
    } finally {
      setSaving(false)
    }
  }

  async function remove(item) {
    if (!window.confirm(`Excluir o peso de ${formatDate(item.date)}?`)) return
    try {
      await deleteWeightEntry(item.id)
      if (entry?.id === item.id) close()
      setMessage({ text: 'Registro excluído.' })
    } catch (error) {
      setMessage({ text: error.message, error: true })
    }
  }

  const latest = history.at(-1)
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">Evolução</h1>
      <Card className="space-y-3">
        <h2 className="font-semibold">Último peso</h2>
        <p className="text-2xl tabular-nums">{latest ? `${formatNumber(latest.weightKg)} kg` : 'Sem registros'}</p>
        {entry ? (
          <form key={entry.id ?? 'new'} onSubmit={submit} className="grid gap-3">
            <Input type="date" name="date" label="Data" defaultValue={entry.date ?? localDate()} required />
            <Input name="weightKg" label="Peso (kg)" inputMode="decimal" defaultValue={entry.weightKg ?? ''} required />
            <Input name="notes" label="Observações" defaultValue={entry.notes ?? ''} />
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>Salvar peso</Button>
              <Button tone="secondary" onClick={close} disabled={saving}>Cancelar</Button>
            </div>
          </form>
        ) : <Button onClick={() => setEntry({})}>Registrar peso</Button>}
        {message && <p role={message.error ? 'alert' : 'status'} className={message.error ? 'text-danger' : 'text-success'}>{message.text}</p>}
      </Card>
      {history.length > 1 && (
        <Card>
          <h2 className="mb-3 font-semibold">Variação de peso</h2>
          <Suspense fallback={<p role="status">Carregando gráfico…</p>}>
            <WeightChart history={history} />
          </Suspense>
        </Card>
      )}
      {history.length > 0 && (
        <Card>
          <h2 className="font-semibold">Histórico</h2>
          <ul className="divide-y divide-border">
            {[...history].reverse().map((item) => (
              <li key={item.id} className="py-2">
                <p>{formatDate(item.date)} · {formatNumber(item.weightKg)} kg</p>
                {item.notes && <p className="text-sm text-muted">{item.notes}</p>}
                <div className="flex gap-3">
                  <button className="text-primary" onClick={() => setEntry(item)}>Editar</button>
                  <button className="text-danger" onClick={() => void remove(item)}>Excluir</button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
