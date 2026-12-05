import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import Card from '../../components/ui/Card.jsx'
import Input from '../../components/ui/Input.jsx'
import { db } from '../../db/database.js'
import { SETTINGS_ID } from '../../db/seed.js'
import { localDate, shiftDate } from '../../utils/date.js'
import { sumNutrition } from '../../utils/nutrition.js'
import { formatNumber } from '../../utils/validation.js'
import FoodEntryForm from './FoodEntryForm.jsx'
import NutritionSummary from './NutritionSummary.jsx'
import { copyFoodEntry, deleteFoodEntry, listFoodEntries, meals, units } from './nutritionService.js'

export default function NutritionPage() {
  const [date, setDate] = useState(() => localDate())
  const [editor, setEditor] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const entries = useLiveQuery(() => listFoodEntries(date), [date], [])
  const goals = useLiveQuery(() => db.settings.get(SETTINGS_ID))

  function changeDate(nextDate) {
    if (!nextDate) return
    setDate(nextDate)
    setEditor(null)
    setError('')
    setNotice('')
  }

  async function mutate(action, successMessage) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
      setEditor(null)
      setNotice(successMessage)
    } catch (failure) {
      setError(failure.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">Dieta</h1>
      <div className="grid grid-cols-[auto_1fr_auto] items-end gap-2">
        <Button tone="secondary" aria-label="Dia anterior" onClick={() => changeDate(shiftDate(date, -1))}><ChevronLeft size={18} /></Button>
        <Input type="date" label="Data do diário" value={date} onChange={(event) => changeDate(event.target.value)} />
        <Button tone="secondary" aria-label="Dia seguinte" onClick={() => changeDate(shiftDate(date, 1))}><ChevronRight size={18} /></Button>
      </div>
      <NutritionSummary title="Resumo do dia" totals={sumNutrition(entries)} goals={goals} />
      {error && <p role="alert" className="text-danger">{error}</p>}
      {notice && <p role="status" className="text-sm text-success">{notice}</p>}
      {Object.entries(meals).map(([mealType, label]) => {
        const mealEntries = entries.filter((entry) => entry.mealType === mealType)
        return (
          <Card key={mealType} className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-semibold">{label}</h2>
              <span className="text-sm text-muted">{formatNumber(sumNutrition(mealEntries).calories)} kcal</span>
            </div>
            {mealEntries.length > 0 && (
              <ul className="divide-y divide-border">
                {mealEntries.map((entry) => (
                  <li key={entry.id} className="py-2">
                    <p>{entry.name}</p>
                    <p className="text-sm text-muted">{formatNumber(entry.quantity)} {units[entry.unit]} · {formatNumber(entry.calories)} kcal</p>
                    <div className="flex flex-wrap gap-x-3">
                      <button className="text-primary" onClick={() => setEditor({ mealType, entry })}>Editar</button>
                      <button className="text-primary" onClick={() => setEditor({ mealType, entry, copy: true })}>Copiar</button>
                      <button className="text-danger" disabled={busy} onClick={() => {
                        if (window.confirm(`Excluir ${entry.name}?`)) void mutate(() => deleteFoodEntry(entry.id), 'Alimento excluído.')
                      }}>Excluir</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {editor?.mealType === mealType ? (
              editor.copy ? (
                <form className="grid gap-2" onSubmit={(event) => {
                  event.preventDefault()
                  const destination = new FormData(event.currentTarget).get('destination')
                  void mutate(() => copyFoodEntry(editor.entry.id, destination), 'Alimento copiado.')
                }}>
                  <Input label="Copiar para" name="destination" type="date" defaultValue={localDate()} required />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={busy}>Confirmar cópia</Button>
                    <Button tone="secondary" onClick={() => setEditor(null)} disabled={busy}>Cancelar</Button>
                  </div>
                </form>
              ) : <FoodEntryForm key={editor.entry?.id ?? 'new'} entry={editor.entry} date={date} mealType={mealType} onClose={() => setEditor(null)} />
            ) : <Button tone="secondary" onClick={() => setEditor({ mealType })}>Adicionar alimento</Button>}
          </Card>
        )
      })}
    </div>
  )
}
