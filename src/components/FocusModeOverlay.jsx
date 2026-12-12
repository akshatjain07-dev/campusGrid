import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  ChevronDown,
  Volume2,
  VolumeX,
  Plus,
  Minus,
  Check,
  Coffee,
  Moon,
  SlidersHorizontal,
} from 'lucide-react';
import { useTimer } from '../context/TimerContext';
import { SOUND_MODES, ambientAudio } from '../lib/ambientAudio';

export function FocusModeOverlay({ onMarkSyllabusUnitComplete }) {
  const {
    focusMode,
    mode,
    phase,
    customFocusMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    running,
    formattedClock,
    progressFraction,
    activeSubject,
    unitId,
    unitTitle,
    microGoal,
    microGoalDone,
    notes,
    canLogSession,
    saving,
    sessionCompleted,
    lastLoggedMinutes,
    pause,
    start,
    toggleRunning,
    reset,
    addMinutes,
    startBreak,
    startNewFocus,
    selectPhase,
    updateCustomDurations,
    setMicroGoal,
    toggleMicroGoalDone,
    minimizeFocusMode,
    logSession,
  } = useTimer();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [oledMode, setOledMode] = useState(false);
  const [soundIndex, setSoundIndex] = useState(0); // index in SOUND_MODES
  const [dockVisible, setDockVisible] = useState(true);
  const [editingGoal, setEditingGoal] = useState(false);
  const [durationsOpen, setDurationsOpen] = useState(false);
  const [unitMarkedComplete, setUnitMarkedComplete] = useState(false);

  const idleTimerRef = useRef(null);
  const goalInputRef = useRef(null);

  const activeSound = SOUND_MODES[soundIndex] || SOUND_MODES[0];

  // Reset unit-completion checkbox whenever a new session starts
  useEffect(() => {
    if (!sessionCompleted) {
      setUnitMarkedComplete(false);
    }
  }, [sessionCompleted]);

  // Sync Web Audio soundscape with Focus Studio state
  useEffect(() => {
    if (!focusMode) {
      ambientAudio.stopSoundscape();
      return;
    }
    ambientAudio.setMode(activeSound.id);
    return () => {
      // keep playing if focusMode stays true, stop on unmount
    };
  }, [focusMode, activeSound.id]);

  useEffect(() => {
    return () => ambientAudio.stopSoundscape();
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Auto-hide dock after 3 seconds of mouse inactivity while running
  useEffect(() => {
    if (!focusMode) return;

    const wakeDock = () => {
      setDockVisible(true);
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      if (running && !sessionCompleted && !editingGoal) {
        idleTimerRef.current = setTimeout(() => {
          setDockVisible(false);
        }, 3000);
      }
    };

    wakeDock();
    window.addEventListener('mousemove', wakeDock);
    window.addEventListener('pointerdown', wakeDock);
    window.addEventListener('touchstart', wakeDock, { passive: true });
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      window.removeEventListener('mousemove', wakeDock);
      window.removeEventListener('pointerdown', wakeDock);
      window.removeEventListener('touchstart', wakeDock);
    };
  }, [focusMode, running, sessionCompleted, editingGoal]);

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by browser policy
    }
  }

  async function handleMinimize() {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    minimizeFocusMode();
  }

  // Keyboard shortcuts inside Focus Studio: Space, +, F, Esc
  useEffect(() => {
    if (!focusMode) return;
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA';
      if (e.key === 'Escape') {
        if (editingGoal) {
          setEditingGoal(false);
          return;
        }
        if (!document.fullscreenElement) {
          e.preventDefault();
          minimizeFocusMode();
        }
        return;
      }
      if (isTyping || sessionCompleted) return;

      if (e.code === 'Space') {
        e.preventDefault();
        toggleRunning();
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        addMinutes(5);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusMode, editingGoal, sessionCompleted, toggleRunning, addMinutes, minimizeFocusMode]);

  async function handleLogAndExit() {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
    await logSession();
  }

  if (!focusMode) return null;

  const radius = 152;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressFraction);

  const ringStroke =
    phase === 'short_break'
      ? '#F59E0B'
      : phase === 'long_break'
        ? '#64748B'
        : '#10B981';

  const radialBackground = oledMode
    ? 'none'
    : phase === 'short_break'
      ? 'radial-gradient(circle at 50% 48%, rgba(245, 158, 11, 0.08), transparent 52%)'
      : phase === 'long_break'
        ? 'radial-gradient(circle at 50% 48%, rgba(100, 116, 139, 0.09), transparent 52%)'
        : 'radial-gradient(circle at 50% 48%, rgba(16, 185, 129, 0.09), transparent 52%)';

  const phaseLabel =
    mode === 'stopwatch'
      ? 'STOPWATCH'
      : phase === 'short_break'
        ? 'SHORT BREAK'
        : phase === 'long_break'
          ? 'LONG BREAK'
          : 'FOCUS STUDIO';

  const courseDisplay = activeSubject
    ? `${activeSubject.code}${unitTitle ? ` · ${unitTitle}` : ` — ${activeSubject.name}`}`
    : unitTitle || 'General Study Session';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Focus Studio"
      style={{ backgroundImage: radialBackground }}
      onClick={() => setDockVisible(true)}
      onTouchStart={() => setDockVisible(true)}
      className={`fixed inset-0 z-50 flex h-[100dvh] w-full flex-col items-center justify-between overflow-y-auto px-4 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-[#F4F4F5] select-none sm:px-6 sm:py-7 ${
        oledMode ? 'bg-black' : 'bg-[#060608]'
      }`}
    >
      {/* Top Bar */}
      <div
        className={`ui-transition flex w-full max-w-4xl items-center justify-between text-xs ${
          dockVisible || !running || sessionCompleted ? 'opacity-100' : 'opacity-20'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: running ? ringStroke : '#52525B' }}
          />
          <span className="font-mono text-[11px] uppercase tracking-widest text-[#A1A1AA]">
            {phaseLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={handleMinimize}
          className="ui-transition inline-flex items-center gap-1.5 rounded-md border border-[#22262E] bg-[#101013] px-2.5 py-1 font-mono text-[11px] text-[#A1A1AA] hover:border-zinc-600 hover:text-[#F4F4F5]"
        >
          <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>Minimize (Esc)</span>
        </button>
      </div>

      {/* Centerpiece */}
      {sessionCompleted ? (
        <div className="w-full max-w-md rounded-lg border border-[#22262E] border-t-white/[0.08] bg-[#101013] p-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#10B981]">
            Session Complete
          </p>
          <h2 className="mt-1.5 text-lg font-semibold text-[#F4F4F5]">
            {phase === 'focus' ? 'Focus Block Finished' : 'Break Complete'}
          </h2>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            {lastLoggedMinutes > 0
              ? `Auto-logged ${lastLoggedMinutes}m to Study Tracker (${courseDisplay}).`
              : `${courseDisplay}`}
          </p>

          {activeSubject && unitId && onMarkSyllabusUnitComplete ? (
            <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-md border border-[#22262E] bg-[#16161B] px-3 py-2.5 text-left text-xs text-[#F4F4F5]">
              <input
                type="checkbox"
                checked={unitMarkedComplete}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setUnitMarkedComplete(checked);
                  onMarkSyllabusUnitComplete(activeSubject.code, unitId, checked);
                }}
                className="h-4 w-4 accent-[#10B981]"
              />
              <span className="min-w-0 truncate">
                Mark <strong className="text-[#10B981]">{unitTitle}</strong> complete in Syllabus
              </span>
            </label>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {phase === 'focus' ? (
              <>
                <button
                  type="button"
                  onClick={() => startBreak(shortBreakMinutes)}
                  className="ui-transition inline-flex items-center gap-1.5 rounded-md bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#060608] hover:bg-emerald-400"
                >
                  <Coffee className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Start {shortBreakMinutes}m Break</span>
                </button>
                <button
                  type="button"
                  onClick={() => startBreak('long')}
                  className="ui-transition rounded-md border border-[#22262E] bg-[#16161B] px-3 py-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
                >
                  Long Break ({longBreakMinutes}m)
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => startNewFocus(customFocusMinutes)}
                className="ui-transition inline-flex items-center gap-1.5 rounded-md bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#060608] hover:bg-emerald-400"
              >
                <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Start {customFocusMinutes}m Focus</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleMinimize}
              className="ui-transition rounded-md border border-[#22262E] bg-[#16161B] px-3.5 py-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5]"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center">
          {/* Course & Syllabus Unit Pill */}
          <div className="mb-5 max-w-md rounded-full border border-[#22262E] bg-[#101013] px-3.5 py-1 text-center font-mono text-[11px] text-[#A1A1AA]">
            <span className="text-[#10B981]">{activeSubject ? activeSubject.code : 'FOCUS'}</span>
            <span className="mx-1.5 opacity-40">·</span>
            <span className="text-[#F4F4F5]">
              {unitTitle || activeSubject?.name || notes.trim() || 'Deep Study'}
            </span>
          </div>

          {/* Razor-thin SVG Ring + Giant Digits */}
          <div className="relative flex h-[min(72vw,300px)] w-[min(72vw,300px)] items-center justify-center">
            <svg
              className="absolute inset-0 h-full w-full -rotate-90"
              viewBox="0 0 328 328"
              aria-hidden="true"
            >
              <circle
                cx="164"
                cy="164"
                r={radius}
                fill="none"
                stroke="#22262E"
                strokeWidth="1.25"
              />
              <circle
                cx="164"
                cy="164"
                r={radius}
                fill="none"
                stroke={ringStroke}
                strokeWidth="2"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                className="transition-[stroke-dashoffset] duration-300 ease-linear"
              />
            </svg>

            <div className="relative z-10 flex flex-col items-center text-center">
              <span className="tabular-nums font-mono text-5xl font-semibold tracking-tight text-white sm:text-7xl">
                {formattedClock}
              </span>
              <span className="mt-2 font-mono text-[10px] uppercase tracking-widest text-[#71717A]">
                {running ? 'Running' : 'Paused'}
              </span>
            </div>
          </div>

          {/* Interactive Micro-Goal Checkbox Beneath Ring */}
          <div className="mt-5 flex items-center justify-center">
            {editingGoal ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setEditingGoal(false);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  ref={goalInputRef}
                  type="text"
                  autoFocus
                  value={microGoal}
                  onChange={(e) => setMicroGoal(e.target.value)}
                  onBlur={() => setEditingGoal(false)}
                  placeholder="Enter session micro-goal..."
                  className="w-64 rounded-md border border-[#10B981]/50 bg-[#101013] px-3 py-1.5 text-xs text-[#F4F4F5] outline-none"
                />
              </form>
            ) : (
              <div className="flex items-center gap-2 rounded-md border border-[#22262E] bg-[#101013] px-3 py-1.5 text-xs">
                <button
                  type="button"
                  onClick={toggleMicroGoalDone}
                  aria-label="Toggle micro-goal complete"
                  className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                    microGoalDone
                      ? 'border-[#10B981] bg-[#10B981] text-[#060608]'
                      : 'border-[#3F3F46] hover:border-[#10B981]'
                  }`}
                >
                  {microGoalDone ? <Check className="h-3 w-3" strokeWidth={2.25} /> : null}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingGoal(true);
                    setTimeout(() => goalInputRef.current?.focus(), 20);
                  }}
                  className={`max-w-[260px] truncate text-left ${
                    microGoalDone
                      ? 'text-[#71717A] line-through'
                      : microGoal.trim()
                        ? 'text-[#F4F4F5]'
                        : 'text-[#71717A] hover:text-[#A1A1AA]'
                  }`}
                >
                  {microGoal.trim() || 'Click to set micro-goal...'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Durations Popover (when toggled from dock) */}
      {durationsOpen && mode === 'pomodoro' ? (
        <div className="w-full max-w-md rounded-lg border border-[#22262E] border-t-white/[0.08] bg-[#101013] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
              Custom Timer Lengths (1–180m)
            </span>
            <div className="flex items-center gap-1">
              {[
                { id: 'focus', label: 'Focus' },
                { id: 'short_break', label: 'Short' },
                { id: 'long_break', label: 'Long' },
              ].map((ph) => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => selectPhase(ph.id)}
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] ${
                    phase === ph.id
                      ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                      : 'border-[#22262E] text-[#71717A] hover:text-[#F4F4F5]'
                  }`}
                >
                  {ph.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'customFocusMinutes', label: 'Focus', val: customFocusMinutes },
              { key: 'shortBreakMinutes', label: 'Short Break', val: shortBreakMinutes },
              { key: 'longBreakMinutes', label: 'Long Break', val: longBreakMinutes },
            ].map((item) => (
              <div key={item.key} className="rounded border border-[#22262E] bg-[#16161B] p-2">
                <span className="block font-mono text-[10px] text-[#71717A]">{item.label}</span>
                <div className="mt-1 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      updateCustomDurations({ [item.key]: Math.max(1, item.val - 1) })
                    }
                    className="rounded border border-[#22262E] p-1 text-[#A1A1AA] hover:text-white"
                  >
                    <Minus className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={item.val}
                    onChange={(e) => {
                      const raw = parseInt(e.target.value, 10);
                      if (!Number.isNaN(raw)) updateCustomDurations({ [item.key]: raw });
                    }}
                    className="tabular-nums w-full rounded border border-[#22262E] bg-[#09090B] px-1 py-0.5 text-center font-mono text-xs text-white outline-none focus:border-[#10B981]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateCustomDurations({ [item.key]: Math.min(180, item.val + 1) })
                    }
                    className="rounded border border-[#22262E] p-1 text-[#A1A1AA] hover:text-white"
                  >
                    <Plus className="h-3 w-3" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Auto-Hiding Floating Bottom Dock */}
      <div
        className={`ui-transition flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-[#22262E] border-t-white/[0.08] bg-[#101013] px-3 py-1.5 ${
          dockVisible || !running || sessionCompleted || durationsOpen
            ? 'opacity-100'
            : 'pointer-events-none opacity-15'
        }`}
      >
        <button
          type="button"
          onClick={() => (running ? pause() : start(true))}
          className="ui-transition inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-[#060608] hover:bg-emerald-400"
        >
          {running ? (
            <>
              <Pause className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Resume</span>
            </>
          )}
        </button>

        {mode === 'pomodoro' ? (
          <>
            <button
              type="button"
              onClick={() => addMinutes(5)}
              title="Add 5 minutes (+)"
              className="ui-transition inline-flex items-center gap-1 rounded-full border border-[#22262E] bg-[#16161B] px-2.5 py-1.5 font-mono text-[11px] text-[#F4F4F5] hover:border-zinc-600"
            >
              <Plus className="h-3 w-3" strokeWidth={1.5} />
              <span>5m</span>
            </button>
            <button
              type="button"
              onClick={() => setDurationsOpen((v) => !v)}
              title="Customize focus & break durations"
              className={`ui-transition inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[11px] ${
                durationsOpen
                  ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]'
                  : 'border-[#22262E] bg-[#16161B] text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3" strokeWidth={1.5} />
              <span className="hidden sm:inline">Timers</span>
            </button>
          </>
        ) : null}

        <button
          type="button"
          onClick={reset}
          title="Reset timer"
          className="ui-transition inline-flex items-center gap-1 rounded-full border border-[#22262E] bg-[#16161B] px-2.5 py-1.5 text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5]"
        >
          <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <button
          type="button"
          disabled={!canLogSession || saving}
          onClick={handleLogAndExit}
          title={canLogSession ? 'Log study session' : 'Active after 1 minute elapsed'}
          className="ui-transition inline-flex items-center gap-1 rounded-full border border-[#22262E] bg-[#16161B] px-2.5 py-1.5 text-[11px] text-[#F4F4F5] hover:border-zinc-600 disabled:opacity-40"
        >
          <Save className="h-3 w-3" strokeWidth={1.5} />
          <span className="hidden sm:inline">{saving ? 'Logging...' : 'Log'}</span>
        </button>

        <div className="h-4 w-px bg-[#22262E]" />

        <button
          type="button"
          onClick={() => setSoundIndex((i) => (i + 1) % SOUND_MODES.length)}
          title="Cycle ambient soundscape"
          className={`ui-transition inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-mono text-[11px] ${
            activeSound.id !== 'off'
              ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]'
              : 'border-[#22262E] bg-[#16161B] text-[#A1A1AA] hover:text-[#F4F4F5]'
          }`}
        >
          {activeSound.id === 'off' ? (
            <VolumeX className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <Volume2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
          <span>{activeSound.label}</span>
        </button>

        <button
          type="button"
          onClick={() => setOledMode((v) => !v)}
          title="Toggle Pure Black (OLED)"
          className={`ui-transition inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 font-mono text-[11px] ${
            oledMode
              ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#10B981]'
              : 'border-[#22262E] bg-[#16161B] text-[#A1A1AA] hover:text-[#F4F4F5]'
          }`}
        >
          <Moon className="h-3 w-3" strokeWidth={1.5} />
          <span>OLED</span>
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          title="Toggle fullscreen (F)"
          className="ui-transition inline-flex items-center gap-1 rounded-full border border-[#22262E] bg-[#16161B] px-2.5 py-1.5 text-[11px] text-[#A1A1AA] hover:text-[#F4F4F5]"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
        </button>
      </div>
    </div>
  );
}
