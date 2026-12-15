export type TimerMode = 'off' | 'sleep' | 'focus';

export interface CozyTimerState {
  mode: TimerMode;
  durationSec: number;
  remainingSec: number;
  completed: boolean;
}

export function createOffTimer(): CozyTimerState {
  return {
    mode: 'off',
    durationSec: 0,
    remainingSec: 0,
    completed: false,
  };
}

export function startCozyTimer(mode: Exclude<TimerMode, 'off'>, minutes: number): CozyTimerState {
  const durationSec = Math.max(1, Math.round(minutes * 60));
  return {
    mode,
    durationSec,
    remainingSec: durationSec,
    completed: false,
  };
}

export function stepCozyTimer(
  state: CozyTimerState,
  dt: number
): { nextState: CozyTimerState; justCompleted: boolean } {
  if (state.mode === 'off' || state.completed || state.remainingSec <= 0) {
    return { nextState: state, justCompleted: false };
  }

  const nextRemaining = Math.max(0, state.remainingSec - Math.max(0, dt));
  if (nextRemaining === 0) {
    return {
      nextState: {
        ...state,
        remainingSec: 0,
        completed: true,
      },
      justCompleted: true,
    };
  }

  return {
    nextState: {
      ...state,
      remainingSec: nextRemaining,
    },
    justCompleted: false,
  };
}

/**
 * In sleep mode, smoothly fades audio down to 0 over the final 25% (capped at 120s).
 */
export function computeSleepAudioFactor(state: CozyTimerState): number {
  if (state.mode !== 'sleep') return 1;
  if (state.completed || state.remainingSec <= 0) return 0;
  if (state.durationSec <= 0) return 1;

  const fadeWindow = Math.min(120, Math.max(15, state.durationSec * 0.25));
  if (state.remainingSec >= fadeWindow) return 1;
  return Math.max(0, Math.min(1, state.remainingSec / fadeWindow));
}

/**
 * In sleep mode, gently deepens mist & night hush as sleep approaches.
 */
export function computeSleepMistBoost(state: CozyTimerState): number {
  if (state.mode !== 'sleep') return 0;
  if (state.completed || state.remainingSec <= 0) return 0.35;
  if (state.durationSec <= 0) return 0;
  const fadeWindow = Math.min(180, Math.max(20, state.durationSec * 0.3));
  if (state.remainingSec >= fadeWindow) return 0;
  const progress = 1 - state.remainingSec / fadeWindow;
  return Math.max(0, Math.min(0.35, progress * 0.35));
}

export function formatTimerRemaining(seconds: number): string {
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
