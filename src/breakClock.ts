export type BreakClockState = {
  limit: number;
  elapsed: number; // milliseconds accumulated before the current run
  started: number; // wall-clock origin, or zero when paused
};

const initial: BreakClockState = { limit: 0, elapsed: 0, started: 0 };

function elapsedAt(state: BreakClockState, now: number) {
  const value = state.elapsed + (state.started ? Math.max(0, now - state.started) : 0);
  return Math.min(state.limit ? state.limit * 1000 : Number.MAX_SAFE_INTEGER, value);
}

export function breakSeconds(state: BreakClockState, now: number) {
  const elapsed = elapsedAt(state, now);
  return state.limit
    ? Math.ceil((state.limit * 1000 - elapsed) / 1000)
    : Math.floor(elapsed / 1000);
}

export function settleBreakClock(state: BreakClockState, now: number): BreakClockState {
  if (state.started && state.limit && elapsedAt(state, now) >= state.limit * 1000)
    return { ...state, elapsed: state.limit * 1000, started: 0 };
  return state;
}

export function recoverBreakClock(raw: string | null, now: number): BreakClockState {
  try {
    const value = JSON.parse(raw ?? "null");
    if (
      !value ||
      ![0, 300, 900].includes(value.limit) ||
      !Number.isSafeInteger(value.elapsed) || value.elapsed < 0 ||
      (value.limit && value.elapsed > value.limit * 1000) ||
      !Number.isSafeInteger(value.started) || value.started < 0 || value.started > now
    ) return { ...initial };
    return settleBreakClock({ limit: value.limit, elapsed: value.elapsed, started: value.started }, now);
  } catch {
    return { ...initial };
  }
}

export function toggleBreakClock(state: BreakClockState, now: number): BreakClockState {
  const current = settleBreakClock(state, now);
  if (current.started) return { ...current, elapsed: elapsedAt(current, now), started: 0 };
  if (current.limit && current.elapsed >= current.limit * 1000) return current;
  return { ...current, started: now };
}
