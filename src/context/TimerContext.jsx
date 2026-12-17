import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { todayIsoDate } from '../lib/temporal';
import { ambientAudio } from '../lib/ambientAudio';

const TIMER_STORAGE_KEY = 'campusgrid_timer_state_v2';
const TIMER_DURATIONS_KEY = 'campusgrid_timer_durations_v1';

function clampDuration(val, fallback) {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(180, Math.max(1, n));
}

function loadStoredDurations() {
  try {
    const raw = localStorage.getItem(TIMER_DURATIONS_KEY);
    if (!raw) return { customFocusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15 };
    const parsed = JSON.parse(raw);
    return {
      customFocusMinutes: clampDuration(parsed?.customFocusMinutes, 25),
      shortBreakMinutes: clampDuration(parsed?.shortBreakMinutes, 5),
      longBreakMinutes: clampDuration(parsed?.longBreakMinutes, 15),
    };
  } catch {
    return { customFocusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15 };
  }
}

const DEFAULT_STATE = {
  mode: 'pomodoro', // 'pomodoro' | 'stopwatch'
  phase: 'focus', // 'focus' | 'short_break' | 'long_break'
  pomodoroMinutes: 25,
  customFocusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  running: false,
  focusMode: false,
  subjectId: '',
  unitId: '',
  unitTitle: '',
  microGoal: '',
  microGoalDone: false,
  notes: '',
  accumulatedMs: 0,
  startedAtMs: null,
  sessionCompleted: false,
  lastLoggedMinutes: 0,
};

function loadInitialTimerState() {
  const storedDurations = loadStoredDurations();
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_STATE,
        ...storedDurations,
        pomodoroMinutes: storedDurations.customFocusMinutes,
      };
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        ...DEFAULT_STATE,
        ...storedDurations,
        pomodoroMinutes: storedDurations.customFocusMinutes,
      };
    }

    const mode = parsed.mode === 'stopwatch' ? 'stopwatch' : 'pomodoro';
    const phase = ['focus', 'short_break', 'long_break'].includes(parsed.phase)
      ? parsed.phase
      : 'focus';
    const customFocusMinutes = clampDuration(
      parsed.customFocusMinutes,
      storedDurations.customFocusMinutes
    );
    const shortBreakMinutes = clampDuration(
      parsed.shortBreakMinutes,
      storedDurations.shortBreakMinutes
    );
    const longBreakMinutes = clampDuration(
      parsed.longBreakMinutes,
      storedDurations.longBreakMinutes
    );
    const pomodoroMinutes = clampDuration(
      parsed.pomodoroMinutes,
      phase === 'short_break'
        ? shortBreakMinutes
        : phase === 'long_break'
          ? longBreakMinutes
          : customFocusMinutes
    );
    const targetMs = pomodoroMinutes * 60_000;
    let accumulatedMs = Math.max(0, Number(parsed.accumulatedMs) || 0);
    let running = Boolean(parsed.running);
    let startedAtMs = running && parsed.startedAtMs ? Number(parsed.startedAtMs) : null;
    let sessionCompleted = Boolean(parsed.sessionCompleted);

    if (running && startedAtMs) {
      const elapsedNow = accumulatedMs + Math.max(0, Date.now() - startedAtMs);
      if (mode === 'pomodoro' && elapsedNow >= targetMs) {
        accumulatedMs = targetMs;
        running = false;
        startedAtMs = null;
        sessionCompleted = true;
      }
    }

    return {
      ...DEFAULT_STATE,
      mode,
      phase,
      pomodoroMinutes,
      customFocusMinutes,
      shortBreakMinutes,
      longBreakMinutes,
      running,
      focusMode: false,
      subjectId: typeof parsed.subjectId === 'string' ? parsed.subjectId : '',
      unitId: typeof parsed.unitId === 'string' ? parsed.unitId : '',
      unitTitle: typeof parsed.unitTitle === 'string' ? parsed.unitTitle : '',
      microGoal: typeof parsed.microGoal === 'string' ? parsed.microGoal : '',
      microGoalDone: Boolean(parsed.microGoalDone),
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
      accumulatedMs,
      startedAtMs,
      sessionCompleted,
    };
  } catch {
    return {
      ...DEFAULT_STATE,
      ...storedDurations,
      pomodoroMinutes: storedDurations.customFocusMinutes,
    };
  }
}

export function formatTimerClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hrs > 0) return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  return `${pad(mins)}:${pad(secs)}`;
}

const TimerContext = createContext(null);

export function TimerProvider({ subjects = [], onCreateStudyLog, children }) {
  const [state, setState] = useState(loadInitialTimerState);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);
  const autoLoggedRef = useRef(false);

  // Persist timer metadata so page/tab switches and refreshes never lose progress
  useEffect(() => {
    try {
      localStorage.setItem(
        TIMER_STORAGE_KEY,
        JSON.stringify({
          mode: state.mode,
          phase: state.phase,
          pomodoroMinutes: state.pomodoroMinutes,
          customFocusMinutes: state.customFocusMinutes,
          shortBreakMinutes: state.shortBreakMinutes,
          longBreakMinutes: state.longBreakMinutes,
          running: state.running,
          subjectId: state.subjectId,
          unitId: state.unitId,
          unitTitle: state.unitTitle,
          microGoal: state.microGoal,
          microGoalDone: state.microGoalDone,
          notes: state.notes,
          accumulatedMs: state.accumulatedMs,
          startedAtMs: state.startedAtMs,
          sessionCompleted: state.sessionCompleted,
        })
      );
      localStorage.setItem(
        TIMER_DURATIONS_KEY,
        JSON.stringify({
          customFocusMinutes: state.customFocusMinutes,
          shortBreakMinutes: state.shortBreakMinutes,
          longBreakMinutes: state.longBreakMinutes,
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // High-precision Date.now() tick while running (zero drift across background tabs)
  useEffect(() => {
    if (!state.running) return;
    setNowMs(Date.now());
    const id = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      setState((prev) => {
        if (!prev.running || !prev.startedAtMs) return prev;
        if (prev.mode !== 'pomodoro') return prev;
        const targetMs = prev.pomodoroMinutes * 60_000;
        const elapsed = prev.accumulatedMs + Math.max(0, current - prev.startedAtMs);
        if (elapsed >= targetMs) {
          return {
            ...prev,
            running: false,
            accumulatedMs: targetMs,
            startedAtMs: null,
            sessionCompleted: true,
          };
        }
        return prev;
      });
    }, 250);
    return () => clearInterval(id);
  }, [state.running]);

  // Completion side-effects: play chime & auto-log Focus session to study_logs
  useEffect(() => {
    if (!state.sessionCompleted) {
      autoLoggedRef.current = false;
      return;
    }
    if (autoLoggedRef.current) return;
    autoLoggedRef.current = true;

    ambientAudio.playCompletionChime();

    if (state.phase === 'focus' && onCreateStudyLog && state.pomodoroMinutes >= 1) {
      const mins = Math.max(1, Math.round(state.pomodoroMinutes));
      const summaryNote = [
        state.unitTitle,
        state.microGoal.trim() || state.notes.trim(),
      ]
        .filter(Boolean)
        .join(' — ');

      (async () => {
        try {
          await onCreateStudyLog({
            subject_id: state.subjectId || null,
            duration_minutes: mins,
            date: todayIsoDate(),
            notes: summaryNote || 'Focus Studio session',
          });
          setState((prev) => ({ ...prev, lastLoggedMinutes: mins }));
        } catch {
          // ignore auto-log failure
        }
      })();
    }
  }, [
    state.sessionCompleted,
    state.phase,
    state.pomodoroMinutes,
    state.subjectId,
    state.unitTitle,
    state.microGoal,
    state.notes,
    onCreateStudyLog,
  ]);

  const elapsedMs = useMemo(() => {
    const seg = state.running && state.startedAtMs ? Math.max(0, nowMs - state.startedAtMs) : 0;
    const raw = state.accumulatedMs + seg;
    if (state.mode === 'pomodoro') {
      return Math.min(state.pomodoroMinutes * 60_000, raw);
    }
    return raw;
  }, [state.accumulatedMs, state.running, state.startedAtMs, state.mode, state.pomodoroMinutes, nowMs]);

  const totalTargetMs = state.pomodoroMinutes * 60_000;
  const remainingMs = state.mode === 'pomodoro' ? Math.max(0, totalTargetMs - elapsedMs) : 0;
  const displaySeconds =
    state.mode === 'pomodoro' ? Math.ceil(remainingMs / 1000) : Math.floor(elapsedMs / 1000);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);

  const progressFraction = useMemo(() => {
    if (state.mode === 'pomodoro') {
      return totalTargetMs > 0 ? Math.min(1, Math.max(0, elapsedMs / totalTargetMs)) : 0;
    }
    return (elapsedSeconds % 60) / 60;
  }, [state.mode, elapsedMs, totalTargetMs, elapsedSeconds]);

  const start = useCallback((openFocus = true) => {
    const now = Date.now();
    setNowMs(now);
    setState((prev) => {
      if (prev.running) {
        return openFocus ? { ...prev, focusMode: true } : prev;
      }
      const target = prev.pomodoroMinutes * 60_000;
      const shouldRestart = prev.mode === 'pomodoro' && prev.accumulatedMs >= target;
      return {
        ...prev,
        running: true,
        focusMode: openFocus ? true : prev.focusMode,
        sessionCompleted: false,
        accumulatedMs: shouldRestart ? 0 : prev.accumulatedMs,
        startedAtMs: now,
      };
    });
  }, []);

  const pause = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setState((prev) => {
      if (!prev.running) return prev;
      const seg = prev.startedAtMs ? Math.max(0, now - prev.startedAtMs) : 0;
      return {
        ...prev,
        running: false,
        accumulatedMs: prev.accumulatedMs + seg,
        startedAtMs: null,
      };
    });
  }, []);

  const toggleRunning = useCallback(() => {
    if (state.running) {
      pause();
    } else {
      start(true);
    }
  }, [state.running, pause, start]);

  const reset = useCallback(() => {
    setState((prev) => ({
      ...prev,
      running: false,
      accumulatedMs: 0,
      startedAtMs: null,
      sessionCompleted: false,
      lastLoggedMinutes: 0,
    }));
  }, []);

  const addMinutes = useCallback((extraMins = 5) => {
    setState((prev) => ({
      ...prev,
      mode: 'pomodoro',
      pomodoroMinutes: Math.min(180, prev.pomodoroMinutes + extraMins),
      sessionCompleted: false,
    }));
  }, []);

  const startBreak = useCallback((minsOrKind) => {
    const now = Date.now();
    setNowMs(now);
    setState((prev) => {
      const isLong = minsOrKind === 'long';
      const breakMins =
        typeof minsOrKind === 'number'
          ? clampDuration(minsOrKind, prev.shortBreakMinutes)
          : isLong
            ? prev.longBreakMinutes
            : prev.shortBreakMinutes;
      return {
        ...prev,
        mode: 'pomodoro',
        phase: isLong || (typeof minsOrKind === 'number' && breakMins >= 15) ? 'long_break' : 'short_break',
        pomodoroMinutes: breakMins,
        running: true,
        focusMode: true,
        accumulatedMs: 0,
        startedAtMs: now,
        sessionCompleted: false,
        lastLoggedMinutes: 0,
      };
    });
  }, []);

  const startNewFocus = useCallback((mins) => {
    const now = Date.now();
    setNowMs(now);
    setState((prev) => {
      const focusMins =
        typeof mins === 'number' ? clampDuration(mins, prev.customFocusMinutes) : prev.customFocusMinutes;
      return {
        ...prev,
        mode: 'pomodoro',
        phase: 'focus',
        pomodoroMinutes: focusMins,
        running: true,
        focusMode: true,
        accumulatedMs: 0,
        startedAtMs: now,
        sessionCompleted: false,
        lastLoggedMinutes: 0,
      };
    });
  }, []);

  const switchMode = useCallback((nextMode) => {
    setState((prev) => ({
      ...prev,
      mode: nextMode === 'stopwatch' ? 'stopwatch' : 'pomodoro',
      phase: 'focus',
      pomodoroMinutes: prev.customFocusMinutes,
      running: false,
      accumulatedMs: 0,
      startedAtMs: null,
      sessionCompleted: false,
    }));
  }, []);

  const applyPreset = useCallback((mins) => {
    const clamped = clampDuration(mins, 25);
    setState((prev) => ({
      ...prev,
      mode: 'pomodoro',
      phase: 'focus',
      pomodoroMinutes: clamped,
      customFocusMinutes: clamped,
      running: false,
      accumulatedMs: 0,
      startedAtMs: null,
      sessionCompleted: false,
    }));
  }, []);

  const selectPhase = useCallback((nextPhase) => {
    setState((prev) => {
      const targetPhase = ['focus', 'short_break', 'long_break'].includes(nextPhase)
        ? nextPhase
        : 'focus';
      const targetMins =
        targetPhase === 'short_break'
          ? prev.shortBreakMinutes
          : targetPhase === 'long_break'
            ? prev.longBreakMinutes
            : prev.customFocusMinutes;
      return {
        ...prev,
        mode: 'pomodoro',
        phase: targetPhase,
        pomodoroMinutes: targetMins,
        running: false,
        accumulatedMs: 0,
        startedAtMs: null,
        sessionCompleted: false,
      };
    });
  }, []);

  const updateCustomDurations = useCallback((patch) => {
    setState((prev) => {
      const nextFocus =
        patch.customFocusMinutes !== undefined
          ? clampDuration(patch.customFocusMinutes, prev.customFocusMinutes)
          : prev.customFocusMinutes;
      const nextShort =
        patch.shortBreakMinutes !== undefined
          ? clampDuration(patch.shortBreakMinutes, prev.shortBreakMinutes)
          : prev.shortBreakMinutes;
      const nextLong =
        patch.longBreakMinutes !== undefined
          ? clampDuration(patch.longBreakMinutes, prev.longBreakMinutes)
          : prev.longBreakMinutes;

      let nextPomodoro = prev.pomodoroMinutes;
      if (!prev.running && prev.accumulatedMs === 0) {
        if (prev.phase === 'focus') nextPomodoro = nextFocus;
        else if (prev.phase === 'short_break') nextPomodoro = nextShort;
        else if (prev.phase === 'long_break') nextPomodoro = nextLong;
      }

      return {
        ...prev,
        customFocusMinutes: nextFocus,
        shortBreakMinutes: nextShort,
        longBreakMinutes: nextLong,
        pomodoroMinutes: nextPomodoro,
      };
    });
  }, []);

  const setSubjectId = useCallback((subjectId) => {
    setState((prev) => ({ ...prev, subjectId, unitId: '', unitTitle: '' }));
  }, []);

  const setUnit = useCallback((unitId, unitTitle) => {
    setState((prev) => ({ ...prev, unitId, unitTitle }));
  }, []);

  const setMicroGoal = useCallback((microGoal) => {
    setState((prev) => ({ ...prev, microGoal }));
  }, []);

  const toggleMicroGoalDone = useCallback(() => {
    setState((prev) => ({ ...prev, microGoalDone: !prev.microGoalDone }));
  }, []);

  const setNotes = useCallback((notes) => {
    setState((prev) => ({ ...prev, notes }));
  }, []);

  const enterFocusMode = useCallback(() => {
    setState((prev) => ({ ...prev, focusMode: true }));
  }, []);

  const minimizeFocusMode = useCallback(() => {
    setState((prev) => ({ ...prev, focusMode: false }));
  }, []);

  const logSession = useCallback(async () => {
    if (!onCreateStudyLog || elapsedSeconds <= 60) return;
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    const summaryNote = [
      state.unitTitle,
      state.microGoal.trim() || state.notes.trim(),
    ]
      .filter(Boolean)
      .join(' — ');

    setSaving(true);
    try {
      await onCreateStudyLog({
        subject_id: state.subjectId || null,
        duration_minutes: mins,
        date: todayIsoDate(),
        notes:
          summaryNote ||
          `${state.mode === 'pomodoro' ? 'Focus Studio' : 'Stopwatch'} session`,
      });
      setState((prev) => ({
        ...prev,
        running: false,
        focusMode: false,
        notes: '',
        microGoal: '',
        microGoalDone: false,
        accumulatedMs: 0,
        startedAtMs: null,
        sessionCompleted: false,
      }));
    } finally {
      setSaving(false);
    }
  }, [
    onCreateStudyLog,
    elapsedSeconds,
    state.subjectId,
    state.unitTitle,
    state.microGoal,
    state.notes,
    state.mode,
  ]);

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === state.subjectId) || null,
    [subjects, state.subjectId]
  );

  const value = useMemo(
    () => ({
      ...state,
      elapsedMs,
      elapsedSeconds,
      remainingMs,
      displaySeconds,
      formattedClock: formatTimerClock(displaySeconds),
      progressFraction,
      activeSubject,
      saving,
      canLogSession: elapsedSeconds > 60,
      start,
      pause,
      toggleRunning,
      reset,
      addMinutes,
      startBreak,
      startNewFocus,
      switchMode,
      applyPreset,
      selectPhase,
      updateCustomDurations,
      setSubjectId,
      setUnit,
      setMicroGoal,
      toggleMicroGoalDone,
      setNotes,
      enterFocusMode,
      minimizeFocusMode,
      logSession,
    }),
    [
      state,
      elapsedMs,
      elapsedSeconds,
      remainingMs,
      displaySeconds,
      progressFraction,
      activeSubject,
      saving,
      start,
      pause,
      toggleRunning,
      reset,
      addMinutes,
      startBreak,
      startNewFocus,
      switchMode,
      applyPreset,
      selectPhase,
      updateCustomDurations,
      setSubjectId,
      setUnit,
      setMicroGoal,
      toggleMicroGoalDone,
      setNotes,
      enterFocusMode,
      minimizeFocusMode,
      logSession,
    ]
  );

  return <TimerContext.Provider value={value}>{children}</TimerContext.Provider>;
}

export function useTimer() {
  const ctx = useContext(TimerContext);
  if (!ctx) throw new Error('useTimer must be used within TimerProvider');
  return ctx;
}

export function useOptionalTimer() {
  return useContext(TimerContext);
}
