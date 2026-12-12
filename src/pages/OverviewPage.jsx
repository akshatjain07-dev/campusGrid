import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  GraduationCap,
  CheckCircle2,
  BookOpen,
  CalendarClock,
  Plus,
  ClipboardPaste,
  Puzzle,
  Utensils,
} from 'lucide-react';
import { calcAttendanceStats, calcOverallSGPA, isAggregateBannerRow } from '../lib/academics';
import {
  formatDate,
  formatDurationCompact,
  formatTimeRange,
  getDeadlineStatus,
  nowTimeMinutes,
  parseTimeToMinutes,
  todayIsoDate,
} from '../lib/temporal';
import { getNextOrCurrentMeal } from '../lib/mess';

export function OverviewPage({
  subjects,
  marks,
  studyLogs,
  deadlines,
  schedule = [],
  userSettings,
  examWeights,
  isDemoMode,
  messData,
  messCampus = 'PIET',
  messSeason = 'winter',
  messOverrides = {},
  showMessMenu = true,
  searchQuery,
  onNavigate,
  onOpenAddSubject,
  onOpenErpSync,
  onMarkScheduleSlot,
  nowMs,
}) {
  const q = searchQuery.trim().toLowerCase();

  const subjectById = useMemo(() => {
    const map = new Map();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const filteredSubjects = useMemo(() => {
    if (!q) return subjects;
    return subjects.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }, [subjects, q]);

  const globalTarget = userSettings?.default_target_percentage || 75;

  // KPI 1: Overall Attendance % (strictly individual courses only)
  const validSubjects = useMemo(
    () => subjects.filter((s) => !isAggregateBannerRow(s)),
    [subjects]
  );

  const overallAttendance = useMemo(() => {
    const totals = validSubjects.reduce(
      (acc, s) => {
        acc.attended += Number(s.attended_classes) || 0;
        acc.total += Number(s.total_classes) || 0;
        return acc;
      },
      { attended: 0, total: 0 }
    );
    const pct = totals.total > 0 ? (totals.attended / totals.total) * 100 : 100;
    return { ...totals, pct };
  }, [validSubjects]);

  // KPI 2: Predicted 10-Point SGPA
  const sgpaInfo = useMemo(
    () => calcOverallSGPA(subjects, marks, examWeights),
    [subjects, marks, examWeights]
  );

  // KPI 3: Weekly Study Hours (last 7 days)
  const weeklyMinutes = useMemo(() => {
    const cutoff = new Date(nowMs - 6 * 86_400_000);
    const y = cutoff.getFullYear();
    const m = String(cutoff.getMonth() + 1).padStart(2, '0');
    const d = String(cutoff.getDate()).padStart(2, '0');
    const cutoffStr = `${y}-${m}-${d}`;
    return studyLogs
      .filter((l) => l.date >= cutoffStr)
      .reduce((sum, l) => sum + (Number(l.duration_minutes) || 0), 0);
  }, [studyLogs, nowMs]);

  // KPI 4: Next Urgent Deadline
  const pendingDeadlines = useMemo(() => {
    return deadlines
      .filter((d) => d.status !== 'Completed')
      .map((d) => ({ ...d, meta: getDeadlineStatus(d.due_date, d.status, nowMs) }))
      .sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
  }, [deadlines, nowMs]);

  const nextDeadline = pendingDeadlines[0] || null;
  const urgent48hDeadlines = pendingDeadlines.filter((d) => d.meta.isUrgent);

  const lowAttendanceSubjects = useMemo(() => {
    return validSubjects
      .map((s) => ({
        ...s,
        stats: calcAttendanceStats(
          s.attended_classes,
          s.total_classes,
          s.target_percentage || globalTarget
        ),
      }))
      .filter(
        (s) => s.total_classes > 0 && s.stats.percentage < (s.target_percentage || globalTarget)
      );
  }, [validSubjects, globalTarget]);

  // Next Class (Happening Now or Up Next today)
  const todayKey = todayIsoDate();
  const todayDayOfWeek = new Date(nowMs).getDay();
  const currentMinutes = nowTimeMinutes(nowMs);
  const todayStatusMap = userSettings?.auto_mark_log?.[todayKey] || {};

  const nextClassSlot = useMemo(() => {
    const items = schedule
      .filter((slot) => Number(slot.day_of_week) === todayDayOfWeek)
      .sort((a, b) => parseTimeToMinutes(a.start_time) - parseTimeToMinutes(b.start_time));

    const current = items.find((s) => {
      const startM = parseTimeToMinutes(s.start_time);
      const endM = parseTimeToMinutes(s.end_time);
      return currentMinutes >= startM && currentMinutes < endM;
    });
    if (current) {
      return {
        ...current,
        liveLabel: 'Happening Now',
        subject: subjectById.get(current.subject_id) || null,
        markedStatus: todayStatusMap[current.id] || null,
      };
    }

    const upcoming = items.find((s) => parseTimeToMinutes(s.start_time) > currentMinutes);
    if (upcoming) {
      return {
        ...upcoming,
        liveLabel: 'Up Next',
        subject: subjectById.get(upcoming.subject_id) || null,
        markedStatus: todayStatusMap[upcoming.id] || null,
      };
    }
    return null;
  }, [schedule, todayDayOfWeek, currentMinutes, subjectById, todayStatusMap]);

  // Next Meal
  const nextMeal = useMemo(
    () =>
      showMessMenu
        ? getNextOrCurrentMeal(messData, messCampus, messSeason, messOverrides, nowMs)
        : null,
    [showMessMenu, messData, messCampus, messSeason, messOverrides, nowMs]
  );

  // GitHub-style Daily Study Heatmap (last 14 weeks = 98 days)
  const heatmapWeeks = useMemo(() => {
    const map = new Map();
    for (const log of studyLogs) {
      map.set(log.date, (map.get(log.date) || 0) + (Number(log.duration_minutes) || 0));
    }

    const totalDays = 98;
    const today = new Date(nowMs);
    today.setHours(0, 0, 0, 0);
    const cells = [];

    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86_400_000);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const mins = map.get(key) || 0;
      cells.push({ date: key, mins });
    }

    const weeks = [];
    for (let w = 0; w < cells.length; w += 7) {
      weeks.push(cells.slice(w, w + 7));
    }
    return weeks;
  }, [studyLogs, nowMs]);

  const heatmapTotalMinutes = useMemo(
    () =>
      heatmapWeeks.reduce(
        (sum, wk) => sum + wk.reduce((wSum, cell) => wSum + cell.mins, 0),
        0
      ),
    [heatmapWeeks]
  );

  // Clean Empty-State Onboarding for newly registered Supabase users with 0 courses
  if (!isDemoMode && subjects.length === 0) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-balance text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Welcome to CampusGrid
          </h1>
          <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Your workspace is empty. Import your semester courses or connect TCS iON to begin.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <button
            type="button"
            onClick={onOpenAddSubject}
            className="obsidian-card ui-transition flex flex-col items-start gap-2 p-4 text-left hover:border-emerald-500/60"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]">
              <Plus className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                Add Course Manually
              </h2>
              <p className="mt-1 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Create courses with credits, attendance counts, and custom cutoff targets.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenErpSync}
            className="obsidian-card ui-transition flex flex-col items-start gap-2 p-4 text-left hover:border-emerald-500/60"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]">
              <ClipboardPaste className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                Sync TCS iON (Smart Paste)
              </h2>
              <p className="mt-1 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Paste TCS iON Semester View or use the 1-Click Bookmarklet to import all courses.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="obsidian-card ui-transition flex flex-col items-start gap-2 p-4 text-left hover:border-emerald-500/60"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#10B981]/30 bg-[#10B981]/10 text-[#10B981]">
              <Puzzle className="h-4 w-4" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                Connect mION Extension
              </h2>
              <p className="mt-1 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Copy your personal Sync Token in Settings to auto-sync attendance from TCS iON mION.
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Priority Strip: 3 Equal Cards */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* Card 1: Next Class */}
        <section className="obsidian-card flex flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.5} />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                  Next Class
                </h2>
              </div>
              {nextClassSlot ? (
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                    nextClassSlot.liveLabel === 'Happening Now'
                      ? 'bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981]'
                      : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {nextClassSlot.liveLabel}
                </span>
              ) : null}
            </div>

            {nextClassSlot ? (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="obsidian-elevated px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {nextClassSlot.subject?.code || 'CLASS'}
                  </span>
                  <span className="truncate text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {nextClassSlot.subject?.name || 'Scheduled Session'}
                  </span>
                </div>
                <p className="tabular-nums font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  {formatTimeRange(nextClassSlot.start_time, nextClassSlot.end_time)}
                  {nextClassSlot.room ? ` · Room ${nextClassSlot.room}` : ''}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                No upcoming scheduled classes remaining today.
              </p>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#E5E7EB] pt-2.5 dark:border-[#22262E]">
            {nextClassSlot ? (
              <div className="flex items-center gap-1">
                {['present', 'absent', 'cancelled'].map((act) => {
                  const active = nextClassSlot.markedStatus === act;
                  return (
                    <button
                      key={act}
                      type="button"
                      onClick={() => onMarkScheduleSlot?.(nextClassSlot, act)}
                      className={`ui-transition rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium capitalize ${
                        active
                          ? act === 'present'
                            ? 'border-[#10B981] bg-[#10B981] text-[#070709]'
                            : act === 'absent'
                              ? 'border-red-500 bg-red-500 text-white'
                              : 'border-zinc-500 bg-zinc-600 text-white'
                          : 'border-[#E5E7EB] text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                      }`}
                    >
                      {act === 'present' ? 'P' : act === 'absent' ? 'A' : 'C'}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="font-mono text-[10px] text-[#71717A]">Schedule</span>
            )}
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-[#10B981]"
            >
              <span>Attendance</span>
              <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
            </button>
          </div>
        </section>

        {/* Card 2: Next Meal */}
        <section className="obsidian-card flex flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Utensils className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.5} />
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                  Next Meal · {messCampus}
                </h2>
              </div>
              {nextMeal ? (
                <span className="rounded bg-[#10B981]/15 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-[#10B981]">
                  {nextMeal.state}
                </span>
              ) : null}
            </div>

            {!showMessMenu ? (
              <p className="mt-3 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Mess Menu module is hidden in Settings.
              </p>
            ) : nextMeal ? (
              <div className="mt-3 space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {nextMeal.meal} ({nextMeal.dayKey})
                  </span>
                  <span className="tabular-nums font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    {nextMeal.timing?.label} IST
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {nextMeal.dishes.length === 0 ? (
                    <span className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                      No live dishes published yet.
                    </span>
                  ) : (
                    nextMeal.dishes.slice(0, 5).map((dish, i) => (
                      <span
                        key={i}
                        className="obsidian-elevated px-1.5 py-0.5 text-[11px] text-[#18181B] dark:text-[#F4F4F5]"
                      >
                        {dish}
                      </span>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Fetching live Poornima mess schedule...
              </p>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#E5E7EB] pt-2.5 dark:border-[#22262E]">
            <span className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
              {messData?.source === 'live' ? 'Live Firestore' : 'Poornima Mess'}
            </span>
            {showMessMenu ? (
              <button
                type="button"
                onClick={() => onNavigate('mess')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-[#10B981]"
              >
                <span>Mess Menu</span>
                <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
        </section>

        {/* Card 3: Action Required */}
        <section className="obsidian-card flex flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {lowAttendanceSubjects.length > 0 || urgent48hDeadlines.length > 0 ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-red-400" strokeWidth={1.5} />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.5} />
                )}
                <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                  Action Required
                </h2>
              </div>
            </div>

            {lowAttendanceSubjects.length === 0 && urgent48hDeadlines.length === 0 ? (
              <p className="mt-3 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                All courses meet target thresholds and no deadlines are due within 48h.
              </p>
            ) : (
              <ul className="mt-3 space-y-1.5 text-xs">
                {lowAttendanceSubjects.slice(0, 2).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-[#18181B] dark:text-[#F4F4F5]">
                      <span className="font-mono font-semibold">{s.code}</span>{' '}
                      <span className="text-red-500 dark:text-red-400">
                        ({s.stats.percentage.toFixed(1)}%)
                      </span>
                    </span>
                    <span className="shrink-0 rounded bg-red-500/10 px-1.5 py-0.5 font-mono text-[10px] text-red-600 dark:text-red-400">
                      Attend {s.stats.mustAttend}
                    </span>
                  </li>
                ))}
                {urgent48hDeadlines.slice(0, 2).map((d) => {
                  const isRed = d.meta.urgency === 'overdue' || d.meta.urgency === 'critical';
                  return (
                    <li key={d.id} className="flex items-center justify-between gap-2">
                      <span className="truncate text-[#18181B] dark:text-[#F4F4F5]">
                        {d.title}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                          isRed
                            ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {d.meta.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="mt-3 flex items-center justify-end gap-3 border-t border-[#E5E7EB] pt-2.5 dark:border-[#22262E]">
            {lowAttendanceSubjects.length > 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-[#10B981]"
              >
                <span>Fix Attendance</span>
                <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
              </button>
            ) : null}
            {urgent48hDeadlines.length > 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('deadlines')}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-[#10B981]"
              >
                <span>View Tasks</span>
                <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
        </section>
      </div>

      {/* 4 KPI Cards (2-col compact grid on mobile) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="obsidian-card p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-[#71717A] dark:text-[#A1A1AA]">
            <span className="truncate">Overall Attendance</span>
            <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-1.5">
            <p className="tabular-nums font-mono text-xl font-semibold tracking-tight text-[#18181B] sm:text-2xl dark:text-[#F4F4F5]">
              {overallAttendance.pct.toFixed(1)}%
            </p>
            {lowAttendanceSubjects.length > 0 ? (
              <span className="tabular-nums rounded bg-red-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-red-600 dark:text-red-400">
                {lowAttendanceSubjects.length} &lt; {globalTarget}%
              </span>
            ) : null}
          </div>
          <p className="tabular-nums mt-1 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
            {overallAttendance.attended}/{overallAttendance.total} classes
          </p>
        </div>

        <div className="obsidian-card p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-[#71717A] dark:text-[#A1A1AA]">
            <span className="truncate">Predicted SGPA</span>
            <GraduationCap className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          </div>
          <p className="tabular-nums mt-2 font-mono text-xl font-semibold tracking-tight text-[#18181B] sm:text-2xl dark:text-[#F4F4F5]">
            {sgpaInfo.sgpa.toFixed(2)}
            <span className="ml-1 text-xs font-normal text-[#71717A] dark:text-[#A1A1AA]">
              / 10
            </span>
          </p>
          <p className="tabular-nums mt-1 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
            {sgpaInfo.gradedCredits}/{sgpaInfo.totalCredits} cr
          </p>
        </div>

        <div className="obsidian-card p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-[#71717A] dark:text-[#A1A1AA]">
            <span className="truncate">Weekly Study</span>
            <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          </div>
          <p className="tabular-nums mt-2 font-mono text-xl font-semibold tracking-tight text-[#18181B] sm:text-2xl dark:text-[#F4F4F5]">
            {formatDurationCompact(weeklyMinutes)}
          </p>
          <p className="tabular-nums mt-1 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
            Last 7 days
          </p>
        </div>

        <div className="obsidian-card p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-xs text-[#71717A] dark:text-[#A1A1AA]">
            <span className="truncate">Next Deadline</span>
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
          </div>
          {nextDeadline ? (
            <>
              <p
                className={`tabular-nums mt-2 font-mono text-lg font-semibold tracking-tight sm:text-2xl ${
                  nextDeadline.meta.urgency === 'overdue' ||
                  nextDeadline.meta.urgency === 'critical'
                    ? 'text-red-500 dark:text-red-400'
                    : nextDeadline.meta.urgency === 'warning'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-[#18181B] dark:text-[#F4F4F5]'
                }`}
              >
                {nextDeadline.meta.label}
              </p>
              <p className="mt-1 truncate text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                {nextDeadline.title}
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 font-mono text-xl font-semibold text-[#18181B] sm:text-2xl dark:text-[#F4F4F5]">
                Clear
              </p>
              <p className="mt-1 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                No pending tasks
              </p>
            </>
          )}
        </div>
      </div>

      {/* Bottom 2-Column Row: Horizontal Course Attendance Bars (75% line) + Daily Study Heatmap */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Horizontal Attendance Progress Bars with vertical dashed 75% threshold */}
        <section className="obsidian-card p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                Course Attendance vs 75% Threshold
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-medium text-emerald-600 hover:underline dark:text-[#10B981]"
            >
              Manage
            </button>
          </div>

          {filteredSubjects.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
              No matching courses.
            </p>
          ) : (
            <div className="space-y-3">
              {filteredSubjects.map((sub) => {
                const targetPct = Number(sub.target_percentage) || globalTarget;
                const stats = calcAttendanceStats(
                  sub.attended_classes,
                  sub.total_classes,
                  targetPct
                );
                const barWidth = Math.min(100, Math.max(0, stats.percentage));
                const barColor =
                  stats.status === 'red'
                    ? 'bg-red-500'
                    : stats.status === 'amber'
                      ? 'bg-amber-500'
                      : 'bg-[#10B981]';

                return (
                  <div key={sub.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                          {sub.code}
                        </span>
                        <span className="truncate text-[#71717A] dark:text-[#A1A1AA]">
                          {sub.name}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 font-mono text-[11px]">
                        <span className="tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                          {sub.attended_classes}/{sub.total_classes}
                        </span>
                        <span
                          className={`tabular-nums font-semibold ${
                            stats.status === 'red'
                              ? 'text-red-500 dark:text-red-400'
                              : stats.status === 'amber'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-[#10B981]'
                          }`}
                        >
                          {stats.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="relative h-2 w-full overflow-hidden rounded-sm bg-zinc-200 dark:bg-[#16161B]">
                      <div
                        className={`h-full ${barColor} ui-transition`}
                        style={{ width: `${barWidth}%` }}
                      />
                      <div
                        title="75% Target Threshold"
                        style={{ left: '75%' }}
                        className="pointer-events-none absolute inset-y-0 w-px border-l border-dashed border-zinc-500 dark:border-zinc-400"
                      />
                    </div>
                  </div>
                );
              })}
              <div className="flex items-center justify-end gap-3 pt-1 font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                <span>Dashed line = 75.0% threshold</span>
              </div>
            </div>
          )}
        </section>

        {/* Emerald GitHub-style Daily Study Heatmap */}
        <section className="obsidian-card flex flex-col justify-between p-4 lg:col-span-5">
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                Daily Study Consistency (14W)
              </h3>
              <span className="tabular-nums font-mono text-[11px] text-[#10B981]">
                {formatDurationCompact(heatmapTotalMinutes)}
              </span>
            </div>

            <div className="overflow-x-auto pb-1">
              <div
                className="grid min-w-[340px] gap-1"
                style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}
              >
                {heatmapWeeks.map((week, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-1">
                    {week.map((cell) => {
                      const intensity =
                        cell.mins === 0
                          ? 'bg-zinc-200/80 border-zinc-300 dark:bg-[#16161B] dark:border-[#22262E]'
                          : cell.mins < 45
                            ? 'bg-emerald-200 border-emerald-300 dark:bg-emerald-950 dark:border-emerald-800'
                            : cell.mins < 90
                              ? 'bg-emerald-400 border-emerald-500 dark:bg-emerald-700 dark:border-emerald-600'
                              : 'bg-emerald-600 border-emerald-700 dark:bg-[#10B981] dark:border-emerald-400';

                      return (
                        <div
                          key={cell.date}
                          title={`${formatDate(cell.date)}: ${cell.mins} min`}
                          aria-label={`${formatDate(cell.date)}: ${cell.mins} minutes studied`}
                          className={`aspect-square w-full rounded-[2px] border ${intensity}`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#E5E7EB] pt-2.5 text-[11px] text-[#71717A] dark:border-[#22262E] dark:text-[#A1A1AA]">
            <div className="flex items-center gap-1">
              <span>Less</span>
              <span className="h-2.5 w-2.5 rounded-[2px] border border-zinc-300 bg-zinc-200 dark:border-[#22262E] dark:bg-[#16161B]" />
              <span className="h-2.5 w-2.5 rounded-[2px] border border-emerald-300 bg-emerald-200 dark:border-emerald-800 dark:bg-emerald-950" />
              <span className="h-2.5 w-2.5 rounded-[2px] border border-emerald-500 bg-emerald-400 dark:border-emerald-600 dark:bg-emerald-700" />
              <span className="h-2.5 w-2.5 rounded-[2px] border border-emerald-700 bg-emerald-600 dark:border-emerald-400 dark:bg-[#10B981]" />
              <span>More</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('study')}
              className="font-medium text-emerald-600 hover:underline dark:text-[#10B981]"
            >
              Study Tracker
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
