import { RotateCcw, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import { calculateRemainingSeconds } from './workoutService.js';

function formatClock(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function readStoredEndTime(storageKey) {
  if (typeof window === 'undefined' || !storageKey) return null;
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > Date.now() ? parsed : null;
  } catch {
    return null;
  }
}

export default function RestTimer({ sessionId, defaultSeconds }) {
  const storageKey = sessionId ? `my-fitness:rest-timer:${sessionId}` : null;
  const [endTimeMs, setEndTimeMs] = useState(() => readStoredEndTime(storageKey));
  const [nowMs, setNowMs] = useState(() => Date.now());

  const remaining = endTimeMs ? calculateRemainingSeconds(endTimeMs, nowMs) : 0;
  const isRunning = endTimeMs !== null && remaining > 0;
  const isFinished = endTimeMs !== null && remaining === 0;

  useEffect(() => {
    if (!endTimeMs) return undefined;
    const interval = setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => clearInterval(interval);
  }, [endTimeMs]);

  function persistEndTime(nextEndTime) {
    setEndTimeMs(nextEndTime);
    setNowMs(Date.now());
    if (typeof window === 'undefined' || !storageKey) return;
    try {
      if (nextEndTime) {
        window.sessionStorage.setItem(storageKey, String(nextEndTime));
      } else {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  function startTimer(seconds) {
    if (!seconds || seconds <= 0) return;
    persistEndTime(Date.now() + seconds * 1000);
  }

  function addSeconds(extraSeconds) {
    const base = endTimeMs && endTimeMs > Date.now() ? endTimeMs : Date.now();
    persistEndTime(base + extraSeconds * 1000);
  }

  function resetTimer() {
    persistEndTime(null);
  }

  const presets = [...new Set([defaultSeconds, 60, 90, 120].filter((s) => Number.isInteger(s) && s > 0))].sort(
    (a, b) => a - b,
  );

  return (
    <Card className="grid gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-primary" aria-hidden="true" />
          <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted">
            Descanso
          </h2>
        </div>
        <span
          className={`font-bold tabular-nums text-lg ${
            isFinished ? 'text-success' : isRunning ? 'text-primary' : 'text-muted'
          }`}
          aria-live="polite"
        >
          {isFinished ? 'Concluído ✓' : formatClock(remaining)}
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {presets.map((seconds) => (
          <Button
            key={seconds}
            tone="secondary"
            className="px-3 text-sm"
            onClick={() => startTimer(seconds)}
          >
            {seconds}s
          </Button>
        ))}

        {endTimeMs !== null && (
          <>
            <Button tone="secondary" className="px-3 text-sm" onClick={() => addSeconds(15)}>
              +15s
            </Button>
            <Button
              tone="secondary"
              className="px-3 text-sm"
              onClick={resetTimer}
              aria-label="Zerar cronômetro"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Zerar
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
