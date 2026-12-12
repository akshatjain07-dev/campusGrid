import React, { useEffect, useMemo, useState } from 'react';
import { Play, Pause, RotateCcw, Save, Trash2, Plus, Minus, Maximize2 } from 'lucide-react';
import { formatDate, formatDurationCompact, todayIsoDate } from '../lib/temporal';
import { lookupCourseByCode } from '../data/pietScheme2026';
import { useTimer } from '../context/TimerContext';

export function StudyPage({
  subjects,
  studyLogs,
  searchQuery,
  onCreateStudyLog,
  onDeleteStudyLog,
}) {
  const {
    mode,
    phase,
    pomodoroMinutes,
    customFocusMinutes,
    shortBreakMinutes,
    longBreakMinutes,
    running,
    formattedClock,
    subjectId: timerSubjectId,
    unitId: timerUnitId,
    microGoal,
    elapsedSeconds,
    canLogSession,
    saving: timerSaving,
    start,
    pause,
    reset,
    switchMode,
    applyPreset,
    selectPhase,
    updateCustomDurations,
    setSubjectId: setTimerSubjectId,
    setUnit,
    setMicroGoal,
    enterFocusMode,
    logSession,
  } = useTimer();

  // Manual log state
  const [manualSubjectId, setManualSubjectId] = useState(subjects[0]?.id || '');
  const [manualMinutes, setManualMinutes] = useState('45');
  const [manualNotes, setManualNotes] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  useEffect(() => {
    if (subjects.length > 0 && !manualSubjectId) {
      setManualSubjectId(subjects[0].id);
    }
  }, [subjects, manualSubjectId]);

  const activeTimerCourse = useMemo(
    () => subjects.find((s) => s.id === timerSubjectId) || null,
    [subjects, timerSubjectId]
  );

  const syllabusUnitsForTimerCourse = useMemo(() => {
    if (!activeTimerCourse?.code) return [];
    return lookupCourseByCode(activeTimerCourse.code)?.syllabus || [];
  }, [activeTimerCourse]);

  async function handleManualSubmit(e) {
    e.preventDefault();
    const mins = parseInt(manualMinutes, 10);
    if (!mins || mins <= 0) return;
    setSavingManual(true);
    try {
      await onCreateStudyLog({
        subject_id: manualSubjectId || null,
        duration_minutes: mins,
        date: todayIsoDate(),
        notes: manualNotes.trim() || null,
      });
      setManualNotes('');
    } finally {
      setSavingManual(false);
    }
  }

  const subjectById = useMemo(() => {
    const map = new Map();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const q = searchQuery.trim().toLowerCase();
  const filteredLogs = useMemo(() => {
    if (!q) return studyLogs;
    return studyLogs.filter((l) => {
      const sub = subjectById.get(l.subject_id);
      return (
        (l.notes || '').toLowerCase().includes(q) ||
        (sub?.name || '').toLowerCase().includes(q) ||
        (sub?.code || '').toLowerCase().includes(q)
      );
    });
  }, [studyLogs, q, subjectById]);

  const totalMinutesAll = useMemo(
    () => studyLogs.reduce((acc, l) => acc + (Number(l.duration_minutes) || 0), 0),
    [studyLogs]
  );

  const inputCls =
    'w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#18181B] outline-none focus:border-[#10B981] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#F4F4F5]';
  const labelCls = 'mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-balance text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Study Tracker
          </h1>
          <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Launch Full-Screen Focus Studio or record study sessions manually.
          </p>
        </div>
        <div className="obsidian-card px-3 py-1.5 font-mono text-xs">
          <span className="text-[#71717A] dark:text-[#A1A1AA]">Cumulative: </span>
          <span className="tabular-nums font-semibold text-[#10B981]">
            {formatDurationCompact(totalMinutesAll)}
          </span>
        </div>
      </div>

      {/* Top 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Focus Timer Launcher */}
        <section className="obsidian-card flex flex-col justify-between p-4 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-md border border-[#E5E7EB] p-0.5 dark:border-[#22262E]">
                <button
                  type="button"
                  onClick={() => switchMode('pomodoro')}
                  className={`ui-transition rounded px-2.5 py-1 text-xs font-medium ${
                    mode === 'pomodoro'
                      ? 'bg-[#10B981] font-semibold text-[#070709]'
                      : 'text-[#71717A] dark:text-[#A1A1AA]'
                  }`}
                >
                  Pomodoro
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('stopwatch')}
                  className={`ui-transition rounded px-2.5 py-1 text-xs font-medium ${
                    mode === 'stopwatch'
                      ? 'bg-[#10B981] font-semibold text-[#070709]'
                      : 'text-[#71717A] dark:text-[#A1A1AA]'
                  }`}
                >
                  Stopwatch
                </button>
              </div>

              {mode === 'pomodoro' ? (
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { mins: 25, label: '25m' },
                    { mins: 50, label: '50m' },
                  ].map((p) => (
                    <button
                      key={p.mins}
                      type="button"
                      onClick={() => applyPreset(p.mins)}
                      className={`ui-transition tabular-nums rounded border px-2 py-0.5 font-mono text-[11px] ${
                        phase === 'focus' && pomodoroMinutes === p.mins
                          ? 'border-[#10B981] bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981]'
                          : 'border-[#E5E7EB] text-[#71717A] dark:border-[#22262E] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                  {[
                    { id: 'focus', label: 'Focus' },
                    { id: 'short_break', label: 'Short' },
                    { id: 'long_break', label: 'Long' },
                  ].map((ph) => (
                    <button
                      key={ph.id}
                      type="button"
                      onClick={() => selectPhase(ph.id)}
                      className={`ui-transition rounded border px-2 py-0.5 font-mono text-[11px] ${
                        phase === ph.id
                          ? 'border-[#10B981] bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981]'
                          : 'border-[#E5E7EB] text-[#71717A] dark:border-[#22262E] dark:text-[#A1A1AA]'
                      }`}
                    >
                      {ph.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {mode === 'pomodoro' ? (
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {[
                  {
                    key: 'customFocusMinutes',
                    label: 'Focus (min)',
                    val: customFocusMinutes,
                  },
                  {
                    key: 'shortBreakMinutes',
                    label: 'Short Break (min)',
                    val: shortBreakMinutes,
                  },
                  {
                    key: 'longBreakMinutes',
                    label: 'Long Break (min)',
                    val: longBreakMinutes,
                  },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="obsidian-elevated px-2.5 py-2"
                  >
                    <label
                      htmlFor={`timer-${item.key}`}
                      className="block truncate font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]"
                    >
                      {item.label}
                    </label>
                    <div className="mt-1 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          updateCustomDurations({ [item.key]: Math.max(1, item.val - 1) })
                        }
                        aria-label={`Decrease ${item.label}`}
                        className="rounded border border-[#E5E7EB] p-1 text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#101013] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                      >
                        <Minus className="h-3 w-3" strokeWidth={1.5} />
                      </button>
                      <input
                        id={`timer-${item.key}`}
                        type="number"
                        min={1}
                        max={180}
                        value={item.val}
                        onChange={(e) => {
                          const raw = parseInt(e.target.value, 10);
                          if (!Number.isNaN(raw)) {
                            updateCustomDurations({ [item.key]: raw });
                          }
                        }}
                        className="tabular-nums w-full rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-center font-mono text-xs text-[#18181B] outline-none focus:border-[#10B981] dark:border-[#22262E] dark:bg-[#101013] dark:text-[#F4F4F5]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateCustomDurations({ [item.key]: Math.min(180, item.val + 1) })
                        }
                        aria-label={`Increase ${item.label}`}
                        className="rounded border border-[#E5E7EB] p-1 text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#101013] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                      >
                        <Plus className="h-3 w-3" strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}

            <div className="my-5 text-center">
              <p className="tabular-nums font-mono text-5xl font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
                {formattedClock}
              </p>
              <p className="mt-1 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                {running
                  ? 'Active in background — return to Focus Studio anytime'
                  : elapsedSeconds > 0
                    ? `${Math.floor(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s elapsed`
                    : 'Press Start Focus Mode (or Shift+F) to launch Focus Studio'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Course</label>
                <select
                  aria-label="Focus course"
                  value={timerSubjectId}
                  onChange={(e) => setTimerSubjectId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">General Study</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Syllabus Unit</label>
                <select
                  aria-label="Syllabus unit"
                  value={timerUnitId}
                  disabled={syllabusUnitsForTimerCourse.length === 0}
                  onChange={(e) => {
                    const u = syllabusUnitsForTimerCourse.find((x) => x.id === e.target.value);
                    setUnit(e.target.value, u ? u.title : '');
                  }}
                  className={inputCls + ' disabled:opacity-50'}
                >
                  <option value="">
                    {syllabusUnitsForTimerCourse.length ? 'All / General Unit' : 'No scheme units'}
                  </option>
                  {syllabusUnitsForTimerCourse.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-2">
              <label className={labelCls}>Micro-Goal (Optional)</label>
              <input
                type="text"
                value={microGoal}
                onChange={(e) => setMicroGoal(e.target.value)}
                placeholder="e.g., Solve 5 Laplace ODE problems"
                className={inputCls}
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {running ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={enterFocusMode}
                  className="ui-transition inline-flex items-center justify-center gap-1.5 rounded-md bg-[#10B981] px-3 py-2 text-xs font-semibold text-[#070709] hover:bg-emerald-400"
                >
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Open Focus Studio</span>
                </button>
                <button
                  type="button"
                  onClick={pause}
                  className="ui-transition inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] px-3 py-2 text-xs font-medium dark:border-[#22262E] dark:bg-[#16161B]"
                >
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Pause</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => start(true)}
                className="ui-transition flex w-full items-center justify-center gap-1.5 rounded-md bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#070709] hover:bg-emerald-400"
              >
                <Play className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{elapsedSeconds > 0 ? 'Resume Focus Mode' : 'Start Focus Mode'}</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={reset}
                className="ui-transition inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Reset</span>
              </button>
              <button
                type="button"
                disabled={!canLogSession || timerSaving}
                onClick={logSession}
                className="ui-transition inline-flex items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-zinc-100 disabled:opacity-40 dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#F4F4F5]"
              >
                <Save className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Log Session</span>
              </button>
            </div>
          </div>
        </section>

        {/* Right: Quick Manual Log */}
        <section className="obsidian-card flex flex-col justify-between p-4 lg:col-span-5">
          <div>
            <h2 className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
              Quick Manual Log
            </h2>
            <form id="manual-study-form" onSubmit={handleManualSubmit} className="space-y-3">
              <div>
                <label className={labelCls}>Course</label>
                <select
                  value={manualSubjectId}
                  onChange={(e) => setManualSubjectId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">General Study</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelCls}>Minutes</label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  required
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(e.target.value)}
                  className={inputCls + ' tabular-nums font-mono'}
                />
              </div>

              <div>
                <label className={labelCls}>Notes</label>
                <input
                  type="text"
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  placeholder="Topic covered or lab prep..."
                  className={inputCls}
                />
              </div>
            </form>
          </div>

          <button
            type="submit"
            form="manual-study-form"
            disabled={savingManual}
            className="ui-transition mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 text-xs font-semibold text-[#18181B] hover:border-[#10B981] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#F4F4F5] dark:hover:border-[#10B981]"
          >
            <Plus className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.75} />
            <span>{savingManual ? 'Saving...' : 'Save Log'}</span>
          </button>
        </section>
      </div>

      {/* Bottom Full-Width Card: Recent Sessions */}
      <section className="obsidian-card overflow-hidden">
        <div className="border-b border-[#E5E7EB] px-4 py-2.5 dark:border-[#22262E]">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
            Recent Sessions ({filteredLogs.length})
          </h2>
        </div>

        <div tabIndex={0} role="region" aria-labelledby="study-log-caption" className="table-wrapper">
          <table>
            <caption id="study-log-caption" className="sr-only">
              Recent study sessions
            </caption>
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-zinc-50 text-left font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A] dark:border-[#22262E] dark:bg-[#070709] dark:text-[#A1A1AA]">
                <th className="px-4 py-2.5">Date</th>
                <th className="px-3 py-2.5">Course</th>
                <th className="px-3 py-2.5">Topic</th>
                <th className="px-3 py-2.5 text-right">Duration</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-xs dark:divide-[#22262E]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#71717A] dark:text-[#A1A1AA]">
                    No study logs recorded yet.
                  </td>
                </tr>
              ) : (
                filteredLogs.slice(0, 30).map((log) => {
                  const sub = subjectById.get(log.subject_id);
                  return (
                    <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-[#16161B]/60">
                      <td className="tabular-nums whitespace-nowrap px-4 py-2.5 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                        {formatDate(log.date)}
                      </td>
                      <td className="px-3 py-2.5 font-medium text-[#18181B] dark:text-[#F4F4F5]">
                        {sub ? `${sub.code} — ${sub.name}` : 'General Study'}
                      </td>
                      <td className="px-3 py-2.5 text-[#52525B] dark:text-[#A1A1AA]">
                        {log.notes || '—'}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-mono font-semibold text-[#10B981]">
                        {formatDurationCompact(log.duration_minutes)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteStudyLog(log.id)}
                          aria-label="Delete study log"
                          className="rounded p-1 text-[#71717A] hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
