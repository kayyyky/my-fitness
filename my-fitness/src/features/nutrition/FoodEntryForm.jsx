import { useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import Input from '../../components/ui/Input.jsx'
import { saveFoodEntry, units } from './nutritionService.js'

const fields = [
  ['name', 'Alimento', undefined, true],
  ['quantity', 'Quantidade', 'decimal', true],
  ['calories', 'Calorias (kcal)', 'decimal', true],
  ['proteinG', 'Proteínas (g)', 'decimal', false],
  ['carbsG', 'Carboidratos (g)', 'decimal', false],
  ['fatG', 'Gorduras (g)', 'decimal', false],
]

export default function FoodEntryForm({ entry, date, mealType, onClose }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setSaving(true)
    setError('')
    try {
      await saveFoodEntry({ ...values, date, mealType, id: entry?.id })
      onClose()
    } catch (failure) {
      setError(failure.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className="grid gap-3 border-t border-border pt-3" onSubmit={submit}>
      <h3 className="font-semibold">{entry ? 'Editar alimento' : 'Adicionar alimento'}</h3>
      <fieldset disabled={saving} className="grid grid-cols-2 gap-3">
        {fields.map(([name, label, inputMode, required]) => (
          <div key={name} className={name === 'name' ? 'col-span-2' : ''}>
            <Input name={name} label={label} inputMode={inputMode} defaultValue={entry?.[name] ?? ''} required={required} />
          </div>
        ))}
        <label className="grid gap-1 text-sm font-medium">
          Unidade
          <select name="unit" defaultValue={entry?.unit ?? 'g'} className="rounded-control border border-border bg-surface-elevated px-3 text-base">
            {Object.entries(units).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </fieldset>
      {entry && <p className="text-sm text-muted">Ao ajustar a porção, revise as calorias e os macros informados para ela.</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar alimento'}</Button>
        <Button tone="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
      </div>
    </form>
  )
}
