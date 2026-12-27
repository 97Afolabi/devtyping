import { useEffect, useState } from "react";

export const defaultTimer = { mode: "0", customSeconds: "60" };
const MAX_SECONDS = 86400;

// Zero selects the stopwatch. An invalid custom limit must not start a run.
export function getTimeLimit(settings: typeof defaultTimer) {
  if (settings.mode !== "custom") return Number(settings.mode);
  const seconds = Number(settings.customSeconds);
  return Number.isInteger(seconds) && seconds > 0 && seconds <= MAX_SECONDS
    ? seconds
    : null;
}

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return [hours, minutes, seconds % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

type TimerProps = {
  settings: typeof defaultTimer;
  onChange: (settings: typeof defaultTimer) => void;
  startedAt: number | null;
  stoppedAt: number | null;
  onRestart: () => void;
};

export default function Timer({
  settings,
  onChange,
  startedAt,
  stoppedAt,
  onRestart,
}: TimerProps) {
  const [now, setNow] = useState(0);
  const limit = getTimeLimit(settings);
  const started = startedAt !== null;

  useEffect(() => {
    if (!started || stoppedAt !== null) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [started, stoppedAt]);

  // Read elapsed time from the clock so delayed ticks don't extend the run.
  const elapsed = started
    ? Math.max(0, Math.floor(((stoppedAt ?? now) - startedAt) / 1000))
    : 0;
  const seconds = limit ? Math.max(0, limit - elapsed) : elapsed;

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm font-normal">
      <select
        aria-label="Timer mode"
        className="w-28 rounded border border-slate-400 px-1 py-0.5 disabled:opacity-60"
        value={settings.mode}
        disabled={started}
        onChange={(e) => onChange({ ...settings, mode: e.target.value })}
      >
        <option value="0">Stopwatch</option>
        <optgroup label="Countdown">
          <option value="30">30 seconds</option>
          <option value="60">1 minute</option>
          <option value="300">5 minutes</option>
          <option value="custom">Custom</option>
        </optgroup>
      </select>
      {settings.mode === "custom" && (
        <label className="flex items-center gap-1">
          Seconds
          <input
            type="number"
            className="w-20 rounded border border-slate-400 px-1 py-0.5 disabled:opacity-60"
            min={1}
            max={MAX_SECONDS}
            step={1}
            required
            disabled={started}
            value={settings.customSeconds}
            onChange={(e) =>
              onChange({ ...settings, customSeconds: e.target.value })
            }
          />
        </label>
      )}
      {limit === null ? (
        <span role="alert" className="text-red-700">
          Enter whole seconds from 1 to {MAX_SECONDS}.
        </span>
      ) : (
        <span
          role="timer"
          aria-label={limit ? "Time remaining" : "Elapsed time"}
          className="rounded-full bg-slate-900 px-2 font-mono text-white"
        >
          {formatTime(seconds)}
        </span>
      )}
      <button
        type="button"
        className="rounded border border-slate-400 px-1.5 py-0.5 enabled:hover:bg-slate-100 disabled:opacity-60"
        disabled={!started}
        onClick={onRestart}
      >
        Restart
      </button>
    </div>
  );
}
