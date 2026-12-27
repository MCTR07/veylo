export type FocusTimer = {
  duration: number;
  focus: number;
  left: number;
  stop: number;
};

const baseline: FocusTimer = { duration: 25, focus: 0, left: 1500, stop: 0 };

export function remainingFocusSeconds(stop: number, duration: number, now: number) {
  return Math.min(duration * 60, Math.max(0, Math.ceil((stop - now) / 1000)));
}

// A timer belongs to one authenticated tab/workspace. Treat malformed values
// as a fresh timer and never manufacture a completion from invalid storage.
export function recoverFocusTimer(raw: string | null, now: number): FocusTimer {
  try {
    const value = JSON.parse(raw ?? "null");
    if (
      !value ||
      ![value.duration, value.focus, value.left, value.stop].every(Number.isSafeInteger) ||
      value.duration < 1 || value.duration > 240 ||
      value.focus < 0 || value.left < 0 || value.left > value.duration * 60 ||
      value.stop < 0 || value.stop > now + (value.duration * 60 + 1) * 1000
    ) return { ...baseline };
    return {
      duration: value.duration,
      focus: value.focus,
      left: value.stop
        ? remainingFocusSeconds(value.stop, value.duration, now)
        : value.left,
      stop: value.stop,
    };
  } catch {
    return { ...baseline };
  }
}

export function focusTaskLocked({ stop, left, duration }: FocusTimer) {
  return Boolean(stop || (left > 0 && left < duration * 60));
}

export function hasFocusSession(
  sessions: unknown,
  { stop, focus, duration }: Pick<FocusTimer, "stop" | "focus" | "duration">,
) {
  return Array.isArray(sessions) && sessions.some(
    (session) => session?.at === stop && session?.task === focus && session?.minutes === duration,
  );
}
