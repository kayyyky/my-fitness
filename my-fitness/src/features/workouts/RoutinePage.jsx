import { useLiveQuery } from 'dexie-react-hooks';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Input from '../../components/ui/Input.jsx';
import { db } from '../../db/database.js';
import {
  createExercise,
  createRoutine,
  deleteRoutine,
  parseDecimalInput,
  setRoutineArchived,
  updateRoutine,
  WEEKDAY_OPTIONS,
} from './workoutService.js';

function mapRoutineExercisesToForm(exercises = []) {
  return exercises.map((item) => ({
    id: item.id || crypto.randomUUID(),
    exerciseId: item.exerciseId,
    targetSets: String(item.targetSets ?? 3),
    targetReps: String(item.targetReps ?? '10'),
    referenceWeightKg:
      item.referenceWeightKg === null || item.referenceWeightKg === undefined
        ? ''
        : String(item.referenceWeightKg),
    restSeconds:
      item.restSeconds === null || item.restSeconds === undefined
        ? ''
        : String(item.restSeconds),
  }));
}

function RoutineForm({ isNew, routineId, existingRoutine, allExercises }) {
  const navigate = useNavigate();

  const [name, setName] = useState(() => (isNew ? '' : existingRoutine?.name || ''));
  const [weekdays, setWeekdays] = useState(() =>
    isNew ? [] : existingRoutine?.weekdays || [],
  );
  const [items, setItems] = useState(() =>
    isNew ? [] : mapRoutineExercisesToForm(existingRoutine?.exercises || []),
  );
  const [selectedExerciseId, setSelectedExerciseId] = useState('');
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [quickExName, setQuickExName] = useState('');
  const [quickExMuscle, setQuickExMuscle] = useState('');
  const [quickExEquipment, setQuickExEquipment] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const exerciseMap = new Map();
  for (const ex of allExercises || []) {
    exerciseMap.set(ex.id, ex);
  }
  const activeExercises = (allExercises || [])
    .filter((ex) => !ex.archived)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

  function toggleWeekday(dayValue) {
    setWeekdays((prev) =>
      prev.includes(dayValue)
        ? prev.filter((d) => d !== dayValue)
        : [...prev, dayValue].sort((a, b) => a - b),
    );
  }

  function addExerciseToRoutine(exerciseId) {
    if (!exerciseId) return;
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        exerciseId,
        targetSets: '3',
        targetReps: '10',
        referenceWeightKg: '',
        restSeconds: '90',
      },
    ]);
    setSelectedExerciseId('');
  }

  function updateItem(itemId, field, value) {
    setItems((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, [field]: value } : item)),
    );
  }

  function removeItem(itemId) {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  }

  function moveItem(index, direction) {
    setItems((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIndex, 0, moved);
      return copy;
    });
  }

  async function handleQuickCreateExercise(event) {
    event.preventDefault();
    setErrorMessage('');
    try {
      const created = await createExercise({
        name: quickExName,
        muscleGroup: quickExMuscle,
        equipment: quickExEquipment,
      });
      addExerciseToRoutine(created.id);
      setQuickExName('');
      setQuickExMuscle('');
      setQuickExEquipment('');
      setShowQuickCreate(false);
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível criar o exercício.');
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    setErrorMessage('');
    setSaving(true);
    try {
      const payload = {
        name,
        weekdays,
        exercises: items.map((item) => ({
          id: item.id,
          exerciseId: item.exerciseId,
          targetSets: Number(item.targetSets),
          targetReps: item.targetReps,
          referenceWeightKg: parseDecimalInput(item.referenceWeightKg),
          restSeconds: item.restSeconds === '' ? null : Number(item.restSeconds),
        })),
      };

      if (isNew) {
        await createRoutine(payload);
      } else {
        await updateRoutine(routineId, payload);
      }
      navigate('/treinos');
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível salvar a ficha.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleArchive() {
    if (!existingRoutine) return;
    setErrorMessage('');
    try {
      await setRoutineArchived(existingRoutine.id, !existingRoutine.archived);
      navigate('/treinos');
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível arquivar a ficha.');
    }
  }

  async function handleDelete() {
    if (!existingRoutine) return;
    setErrorMessage('');
    try {
      await deleteRoutine(existingRoutine.id);
      navigate('/treinos');
    } catch (err) {
      setErrorMessage(err?.message || 'Não foi possível excluir a ficha.');
      setConfirmDelete(false);
    }
  }

  return (
    <div className="grid gap-4">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            to="/treinos"
            aria-label="Voltar para Treinos"
            className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-border bg-surface text-text"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            {isNew ? 'Nova ficha' : 'Editar ficha'}
          </h1>
        </div>
        <Button type="submit" form="routine-form" tone="primary" disabled={saving}>
          {saving ? 'Salvando...' : 'Salvar'}
        </Button>
      </header>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-control border border-danger/60 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {errorMessage}
        </div>
      )}

      <form id="routine-form" onSubmit={handleSave} className="grid gap-4">
        <Card className="grid gap-4">
          <Input
            label="Nome da ficha"
            placeholder="Ex.: Push, Pull, Legs..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <div className="grid gap-2">
            <span className="text-sm font-medium text-text">Dias planejados</span>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAY_OPTIONS.map((day) => {
                const active = weekdays.includes(day.value);
                return (
                  <button
                    key={day.value}
                    type="button"
                    aria-pressed={active}
                    aria-label={day.label}
                    onClick={() => toggleWeekday(day.value)}
                    className={`flex min-h-[44px] items-center justify-center rounded-control border text-sm font-semibold transition-colors ${
                      active
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-border bg-surface-elevated text-muted hover:text-text'
                    }`}
                  >
                    {day.short}
                  </button>
                );
              })}
            </div>
          </div>
        </Card>

        <section className="grid gap-3" aria-labelledby="routine-exercises-heading">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="routine-exercises-heading"
              className="text-[13px] font-semibold uppercase tracking-wider text-muted"
            >
              Exercícios ({items.length})
            </h2>
            <Button
              tone="secondary"
              className="px-3 text-xs"
              onClick={() => setShowQuickCreate((prev) => !prev)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Novo exercício
            </Button>
          </div>

          <Card className="grid gap-3">
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="select-exercise">
                Selecionar exercício do catálogo
              </label>
              <select
                id="select-exercise"
                value={selectedExerciseId}
                onChange={(e) => setSelectedExerciseId(e.target.value)}
                className="min-w-0 flex-1 rounded-control border border-border bg-surface-elevated px-3 text-base text-text focus-visible:outline-2 focus-visible:outline-primary"
              >
                <option value="">Selecionar exercício do catálogo...</option>
                {activeExercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                    {ex.muscleGroup ? ` (${ex.muscleGroup})` : ''}
                  </option>
                ))}
              </select>
              <Button
                tone="primary"
                disabled={!selectedExerciseId}
                onClick={() => addExerciseToRoutine(selectedExerciseId)}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Incluir
              </Button>
            </div>

            {showQuickCreate && (
              <div className="grid gap-2 border-t border-border pt-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Cadastrar e incluir exercício
                </p>
                <Input
                  label="Nome do exercício"
                  placeholder="Ex.: Supino reto"
                  value={quickExName}
                  onChange={(e) => setQuickExName(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    label="Grupo muscular"
                    placeholder="Peito"
                    value={quickExMuscle}
                    onChange={(e) => setQuickExMuscle(e.target.value)}
                  />
                  <Input
                    label="Equipamento"
                    placeholder="Barra"
                    value={quickExEquipment}
                    onChange={(e) => setQuickExEquipment(e.target.value)}
                  />
                </div>
                <div className="flex gap-2">
                  <Button
                    tone="primary"
                    className="flex-1 text-sm"
                    onClick={handleQuickCreateExercise}
                  >
                    Criar e adicionar
                  </Button>
                  <Button
                    tone="secondary"
                    className="text-sm"
                    onClick={() => setShowQuickCreate(false)}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            )}
          </Card>

          {items.length === 0 ? (
            <Card>
              <p className="text-sm text-muted">
                Nenhum exercício adicionado à ficha ainda. Selecione um acima ou crie um novo.
              </p>
            </Card>
          ) : (
            <div className="grid gap-3">
              {items.map((item, index) => {
                const catalogEx = exerciseMap.get(item.exerciseId);
                return (
                  <Card key={item.id} className="grid gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-text">
                          {index + 1}. {catalogEx?.name || 'Exercício'}
                        </p>
                        {catalogEx?.archived && (
                          <span className="text-xs text-warning">Arquivado no catálogo</span>
                        )}
                      </div>
                      <div className="flex gap-1">
                        <Button
                          tone="secondary"
                          className="px-2"
                          disabled={index === 0}
                          onClick={() => moveItem(index, -1)}
                          aria-label="Mover para cima"
                        >
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          tone="secondary"
                          className="px-2"
                          disabled={index === items.length - 1}
                          onClick={() => moveItem(index, 1)}
                          aria-label="Mover para baixo"
                        >
                          <ArrowDown className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          tone="danger"
                          className="px-2"
                          onClick={() => removeItem(item.id)}
                          aria-label="Remover exercício da ficha"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Input
                        label="Séries"
                        inputMode="numeric"
                        value={item.targetSets}
                        onChange={(e) => updateItem(item.id, 'targetSets', e.target.value)}
                        required
                      />
                      <Input
                        label="Reps (meta)"
                        placeholder="Ex.: 8-10"
                        value={item.targetReps}
                        onChange={(e) => updateItem(item.id, 'targetReps', e.target.value)}
                        required
                      />
                      <Input
                        label="Carga ref (kg)"
                        inputMode="decimal"
                        placeholder="Opcional (0 = corporal)"
                        value={item.referenceWeightKg}
                        onChange={(e) =>
                          updateItem(item.id, 'referenceWeightKg', e.target.value)
                        }
                      />
                      <Input
                        label="Descanso (s)"
                        inputMode="numeric"
                        placeholder="Ex.: 90"
                        value={item.restSeconds}
                        onChange={(e) => updateItem(item.id, 'restSeconds', e.target.value)}
                      />
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </form>

      {!isNew && existingRoutine && (
        <Card className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            <Button tone="secondary" className="flex-1" onClick={handleToggleArchive}>
              {existingRoutine.archived ? (
                <>
                  <ArchiveRestore className="h-4 w-4" aria-hidden="true" />
                  Restaurar ficha
                </>
              ) : (
                <>
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  Arquivar ficha
                </>
              )}
            </Button>
            <Button tone="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Excluir
            </Button>
          </div>

          {confirmDelete && (
            <div className="flex items-center justify-between gap-2 rounded-control border border-danger/50 bg-danger/10 p-2 text-xs">
              <span className="text-danger">Excluir esta ficha definitivamente?</span>
              <div className="flex gap-2">
                <Button tone="danger" className="px-3 text-xs" onClick={handleDelete}>
                  Confirmar
                </Button>
                <Button
                  tone="secondary"
                  className="px-3 text-xs"
                  onClick={() => setConfirmDelete(false)}
                >
                  Voltar
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export default function RoutinePage() {
  const { id } = useParams();
  const isNew = !id || id === 'novo' || id === 'nova';

  const existingRoutine = useLiveQuery(
    () => (isNew ? null : db.routines.get(id)),
    [id, isNew],
  );
  const allExercises = useLiveQuery(() => db.exercises.toArray(), []);

  if (!isNew && existingRoutine === undefined) {
    return (
      <div className="grid gap-4">
        <Link
          to="/treinos"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para Treinos
        </Link>
        <Card>
          <p className="text-sm text-muted">Carregando ficha...</p>
        </Card>
      </div>
    );
  }

  if (!isNew && existingRoutine === null) {
    return (
      <div className="grid gap-4">
        <Link
          to="/treinos"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar para Treinos
        </Link>
        <Card>
          <p className="text-sm text-muted">Ficha não encontrada.</p>
        </Card>
      </div>
    );
  }

  return (
    <RoutineForm
      key={isNew ? 'novo' : existingRoutine.id}
      isNew={isNew}
      routineId={id}
      existingRoutine={existingRoutine}
      allExercises={allExercises}
    />
  );
}
