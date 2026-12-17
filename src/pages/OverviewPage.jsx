import React, { useMemo } from 'react';
import {
  ArrowRight,
  Plus,
  ClipboardPaste,
  Puzzle,
  Play,
} from 'lucide-react';
import { calcAttendanceStats, calcOverallSGPA, isAggregateBannerRow } from '../lib/academics';
import {
  formatDurationCompact,
  formatTimeRange,
  getDeadlineStatus,
  nowTimeMinutes,
  parseTimeToMinutes,
  todayIsoDate,
} from '../lib/temporal';
import { getNextOrCurrentMeal } from '../lib/mess';
import { useOptionalTimer } from '../context/TimerContext';

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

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
  searchQuery = '',
  onNavigate,
  onOpenAddSubject,
  onOpenErpSync,
  nowMs,
}) {
  const timer = useOptionalTimer();
  const q = searchQuery.trim().toLowerCase();

  const validSubjects = useMemo(
    () => subjects.filter((s) => !isAggregateBannerRow(s)),
    [subjects]
  );

  const filteredSubjects = useMemo(() => {
    if (!q) return validSubjects;
    return validSubjects.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }, [validSubjects, q]);

  const globalTarget = userSettings?.default_target_percentage || 75;

  // Overall Attendance % (strictly individual courses only)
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

  // Predicted 10-Point SGPA
  const sgpaInfo = useMemo(
    () => calcOverallSGPA(validSubjects, marks, examWeights),
    [validSubjects, marks, examWeights]
  );

  // Weekly Study Hours (last 7 days) + Mon..Sun 7-day strip
  const { weeklyMinutes, weekStrip } = useMemo(() => {
    const map = new Map();
    for (const log of studyLogs) {
      map.set(log.date, (map.get(log.date) || 0) + (Number(log.duration_minutes) || 0));
    }

    const today = new Date(nowMs);
    today.setHours(0, 0, 0, 0);

    // 7-day Mon..Sun current calendar week
    const jsDay = today.getDay(); // 0=Sun .. 6=Sat
    const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
    const monday = new Date(today.getTime() + mondayOffset * 86_400_000);

    const strip = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getTime() + i * 86_400_000);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      strip.push({
        letter: WEEKDAY_LETTERS[i],
        date: key,
        mins: map.get(key) || 0,
        isToday: key === todayIsoDate(),
      });
    }

    const cutoff = new Date(today.getTime() - 6 * 86_400_000);
    const cy = cutoff.getFullYear();
    const cm = String(cutoff.getMonth() + 1).padStart(2, '0');
    const cd = String(cutoff.getDate()).padStart(2, '0');
    const cutoffStr = `${cy}-${cm}-${cd}`;
    const last7Total = studyLogs
      .filter((l) => l.date >= cutoffStr)
      .reduce((sum, l) => sum + (Number(l.duration_minutes) || 0), 0);

    return { weeklyMinutes: last7Total, weekStrip: strip };
  }, [studyLogs, nowMs]);

  const urgentDeadlines = useMemo(() => {
    return deadlines
      .filter((d) => d.status !== 'Completed')
      .map((d) => ({ ...d, meta: getDeadlineStatus(d.due_date, d.status, nowMs) }))
      .filter((d) => d.meta.isUrgent)
      .sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
  }, [deadlines, nowMs]);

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
      )
      .sort((a, b) => a.stats.percentage - b.stats.percentage);
  }, [validSubjects, globalTarget]);

  // Next Class (kept for quick awareness if schedule exists)
  const subjectById = useMemo(() => {
    const map = new Map();
    for (const s of validSubjects) map.set(s.id, s);
    return map;
  }, [validSubjects]);

  const todayDayOfWeek = new Date(nowMs).getDay();
  const currentMinutes = nowTimeMinutes(nowMs);
  const nextClassSlot = useMemo(() => {
    const items = schedule
      .filter((slot) => Number(slot.day_of_week) === todayDayOfWeek)
      .sort((a, b) => parseTimeToMinutes(a.start_time) - parseTimeToMinutes(b.start_time));
    const current = items.find(
      (s) => currentMinutes >= parseTimeToMinutes(s.start_time) && currentMinutes < parseTimeToMinutes(s.end_time)
    );
    if (current) {
      return { ...current, liveLabel: 'Now', subject: subjectById.get(current.subject_id) || null };
    }
    const upcoming = items.find((s) => parseTimeToMinutes(s.start_time) > currentMinutes);
    if (upcoming) {
      return { ...upcoming, liveLabel: 'Next', subject: subjectById.get(upcoming.subject_id) || null };
    }
    return null;
  }, [schedule, todayDayOfWeek, currentMinutes, subjectById]);

  // Next Meal
  const nextMeal = useMemo(
    () =>
      showMessMenu
        ? getNextOrCurrentMeal(messData, messCampus, messSeason, messOverrides, nowMs)
        : null,
    [showMessMenu, messData, messCampus, messSeason, messOverrides, nowMs]
  );

  // Clean Empty-State Onboarding for newly registered Supabase users with 0 courses
  if (!isDemoMode && validSubjects.length === 0) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Welcome to CampusGrid
          </h1>
          <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Your workspace is empty. Import your semester courses or connect TCS iON to begin.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <button
            type="button"
            onClick={onOpenAddSubject}
            className="obsidian-card ui-transition flex flex-col items-start gap-3 p-6 text-left hover:border-zinc-300 dark:hover:border-white/15"
          >
            <div className="obsidian-elevated flex h-9 w-9 items-center justify-center">
              <Plus className="h-4 w-4 text-[#18181B] dark:text-[#F4F4F5]" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Add Course Manually
              </h2>
              <p className="mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Create courses with credits, attendance counts, and custom cutoff targets.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenErpSync}
            className="obsidian-card ui-transition flex flex-col items-start gap-3 p-6 text-left hover:border-zinc-300 dark:hover:border-white/15"
          >
            <div className="obsidian-elevated flex h-9 w-9 items-center justify-center">
              <ClipboardPaste className="h-4 w-4 text-[#18181B] dark:text-[#F4F4F5]" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Sync TCS iON (Smart Paste)
              </h2>
              <p className="mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Paste TCS iON Semester View or use the 1-Click Bookmarklet to import all courses.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="obsidian-card ui-transition flex flex-col items-start gap-3 p-6 text-left hover:border-zinc-300 dark:hover:border-white/15"
          >
            <div className="obsidian-elevated flex h-9 w-9 items-center justify-center">
              <Puzzle className="h-4 w-4 text-[#18181B] dark:text-[#F4F4F5]" strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Connect mION Extension
              </h2>
              <p className="mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Copy your personal Sync Token in Settings to auto-sync attendance from TCS iON mION.
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  // Circular SVG Ring Geometry for Overall Attendance
  const ringRadius = 28;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringClampedPct = Math.min(100, Math.max(0, overallAttendance.pct));
  const ringOffset = ringCircumference * (1 - ringClampedPct / 100);
  const maxStripMins = Math.max(30, ...weekStrip.map((d) => d.mins));

  return (
    <div className="space-y-5">
      {/* Top Row: 3 Balanced Rounded-2xl Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Overall Attendance (Circular SVG Ring) */}
        <section className="obsidian-card flex flex-col justify-between p-5 sm:p-6">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
              Overall Attendance
            </h2>
            {lowAttendanceSubjects.length > 0 ? (
              <span className="tabular-nums rounded-full bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-500 dark:text-rose-400">
                {lowAttendanceSubjects.length} below {globalTarget}%
              </span>
            ) : (
              <span className="rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#71717A] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA]">
                All above {globalTarget}%
              </span>
            )}
          </div>

          <div className="mt-4 flex items-center gap-4">
            <div className="relative h-16 w-16 shrink-0">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 68 68" aria-hidden="true">
                <circle
                  cx="34"
                  cy="34"
                  r={ringRadius}
                  fill="none"
                  className="stroke-zinc-200 dark:stroke-white/10"
                  strokeWidth="5"
                />
                <circle
                  cx="34"
                  cy="34"
                  r={ringRadius}
                  fill="none"
                  className="stroke-zinc-900 transition-[stroke-dashoffset] duration-300 dark:stroke-zinc-200"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              </svg>
            </div>

            <div className="min-w-0">
              <p className="tabular-nums text-3xl font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
                {overallAttendance.pct.toFixed(1)}%
              </p>
              <p className="tabular-nums mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                {overallAttendance.attended} / {overallAttendance.total} classes
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-xs dark:border-white/[0.06]">
            <span className="truncate text-[#71717A] dark:text-[#A1A1AA]">
              {nextClassSlot
                ? `${nextClassSlot.liveLabel}: ${nextClassSlot.subject?.code || 'Class'} · ${formatTimeRange(nextClassSlot.start_time, nextClassSlot.end_time)}`
                : 'No remaining scheduled class today'}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="inline-flex shrink-0 items-center gap-1 font-medium text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
            >
              <span>Details</span>
              <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
            </button>
          </div>
        </section>

        {/* Card 2: Next Meal · PIET */}
        <section className="obsidian-card flex flex-col justify-between p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Next Meal · {messCampus}
              </h2>
              {nextMeal ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5]">
                  {nextMeal.state === 'Serving Now' ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  ) : null}
                  <span>{nextMeal.state}</span>
                </span>
              ) : null}
            </div>

            {!showMessMenu ? (
              <p className="mt-4 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Mess Menu module is hidden in Settings.
              </p>
            ) : nextMeal ? (
              <div className="mt-4 space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {nextMeal.meal} ({nextMeal.dayKey})
                  </span>
                  <span className="tabular-nums text-xs text-[#71717A] dark:text-[#A1A1AA]">
                    {nextMeal.timing?.label} IST
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {nextMeal.dishes.length === 0 ? (
                    <span className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      No live dishes published yet.
                    </span>
                  ) : (
                    nextMeal.dishes.slice(0, 5).map((dish, i) => (
                      <span
                        key={i}
                        className="rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5]"
                      >
                        {dish}
                      </span>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Fetching live Poornima mess schedule...
              </p>
            )}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-xs dark:border-white/[0.06]">
            <span className="inline-flex items-center gap-1.5 text-[#71717A] dark:text-[#A1A1AA]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  messData?.source === 'live' ? 'bg-emerald-400' : 'bg-zinc-500'
                }`}
              />
              <span>Synced · {messCampus}</span>
            </span>
            {showMessMenu ? (
              <button
                type="button"
                onClick={() => onNavigate('mess')}
                className="inline-flex items-center gap-1 font-medium text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
              >
                <span>Mess Menu</span>
                <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
        </section>

        {/* Card 3: Action Required */}
        <section className="obsidian-card flex flex-col justify-between p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Action Required
              </h2>
              {lowAttendanceSubjects.length === 0 && urgentDeadlines.length === 0 ? (
                <span className="rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#71717A] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA]">
                  Clear
                </span>
              ) : null}
            </div>

            {lowAttendanceSubjects.length === 0 && urgentDeadlines.length === 0 ? (
              <p className="mt-4 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                All courses meet target thresholds and no deadlines are due within 48h.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5 text-xs">
                {lowAttendanceSubjects.slice(0, 3).map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[#18181B] dark:text-[#F4F4F5]">
                      <span className="font-medium">{s.code}</span>
                      <span className="ml-1.5 text-[#71717A] dark:text-[#A1A1AA]">
                        · <span className="tabular-nums text-rose-500 dark:text-rose-400">{s.stats.percentage.toFixed(1)}%</span>
                      </span>
                    </span>
                    <span className="tabular-nums shrink-0 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-zinc-200">
                      Attend {s.stats.mustAttend}
                    </span>
                  </li>
                ))}
                {urgentDeadlines.slice(0, 2).map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[#18181B] dark:text-[#F4F4F5]">
                      {d.title}
                    </span>
                    <span className="tabular-nums shrink-0 rounded-full bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-medium text-rose-500 dark:text-rose-400">
                      {d.meta.label}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 flex items-center justify-end gap-4 border-t border-[#E5E7EB] pt-3 text-xs dark:border-white/[0.06]">
            {lowAttendanceSubjects.length > 0 ? (
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="inline-flex items-center gap-1 font-medium text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
              >
                <span>Fix Attendance</span>
                <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onNavigate('deadlines')}
              className="inline-flex items-center gap-1 font-medium text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
            >
              <span>Deadlines</span>
              <ArrowRight className="h-3 w-3" strokeWidth={1.5} />
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Row: 2-Column Asymmetric (~65% Left / ~35% Right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Course Attendance */}
        <section className="obsidian-card p-5 sm:p-6 lg:col-span-8">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Course Attendance
              </h3>
              <p className="mt-0.5 text-xs text-[#71717A]">
                Tracking against {globalTarget}% mandatory criteria
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-medium text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
            >
              Manage
            </button>
          </div>

          {filteredSubjects.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
              No matching courses.
            </p>
          ) : (
            <div className="space-y-4">
              {filteredSubjects.map((sub) => {
                const targetPct = Number(sub.target_percentage) || globalTarget;
                const stats = calcAttendanceStats(
                  sub.attended_classes,
                  sub.total_classes,
                  targetPct
                );
                const barWidth = Math.min(100, Math.max(0, stats.percentage));
                const isBelow = sub.total_classes > 0 && stats.percentage < targetPct;
                const isPerfect = sub.total_classes > 0 && stats.percentage >= 100;
                const barColor = isBelow
                  ? 'bg-rose-400/80'
                  : isPerfect
                    ? 'bg-emerald-500/60 dark:bg-emerald-200/50'
                    : 'bg-zinc-800/85 dark:bg-zinc-200/85';

                return (
                  <div key={sub.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="min-w-0 truncate text-[#18181B] dark:text-[#F4F4F5]">
                        <span className="font-medium text-[#71717A] dark:text-[#A1A1AA]">
                          {sub.code}
                        </span>
                        <span className="mx-1.5 text-[#71717A]">·</span>
                        <span className="font-medium">{sub.name}</span>
                      </span>
                      <div className="flex shrink-0 items-center gap-2.5 text-xs">
                        <span className="tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                          {sub.attended_classes}/{sub.total_classes}
                        </span>
                        <span
                          className={`tabular-nums w-12 text-right font-semibold ${
                            isBelow
                              ? 'text-rose-500 dark:text-rose-400'
                              : 'text-[#18181B] dark:text-[#F4F4F5]'
                          }`}
                        >
                          {stats.percentage.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full ${barColor} ui-transition`}
                        style={{ width: `${barWidth}%` }}
                      />
                      <div
                        title={`${targetPct}% Threshold`}
                        style={{ left: `${targetPct}%` }}
                        className="pointer-events-none absolute inset-y-0 w-px bg-zinc-500/60 dark:bg-white/25"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: 2 Stacked Compact Cards */}
        <div className="space-y-5 lg:col-span-4">
          {/* Card A: Predicted SGPA */}
          <section className="obsidian-card flex flex-col justify-between p-5 sm:p-6">
            <div>
              <h3 className="text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Predicted SGPA
              </h3>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="tabular-nums text-3xl font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
                  {sgpaInfo.sgpa.toFixed(2)}
                </span>
                <span className="text-xs text-[#71717A]">/ 10</span>
              </div>
              <p className="tabular-nums mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                {sgpaInfo.gradedCredits === 0
                  ? 'No semester assessments graded yet'
                  : `${sgpaInfo.gradedCredits} of ${sgpaInfo.totalCredits} credits graded`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('marks')}
              className="ui-transition mt-4 w-full rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2 text-center text-xs font-medium text-[#18181B] hover:border-zinc-300 hover:bg-zinc-100 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:border-white/15 dark:hover:bg-white/[0.08]"
            >
              {sgpaInfo.gradedCredits === 0 ? 'Set up semester grades' : 'Open Marks & SGPA'}
            </button>
          </section>

          {/* Card B: Study Focus (Compact 7-Day Activity Strip M-S) */}
          <section className="obsidian-card flex flex-col justify-between p-5 sm:p-6">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  Study Focus
                </h3>
                <span className="tabular-nums text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  {formatDurationCompact(weeklyMinutes)} this week
                </span>
              </div>

              <div className="mt-4 grid grid-cols-7 gap-2">
                {weekStrip.map((day) => {
                  const pct = day.mins > 0 ? Math.max(18, Math.round((day.mins / maxStripMins) * 100)) : 0;
                  return (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.mins} min`}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <div className="flex h-12 w-full items-end rounded-lg bg-zinc-100 p-1 dark:bg-white/[0.04]">
                        <div
                          className={`w-full rounded-md ui-transition ${
                            day.mins > 0
                              ? 'bg-zinc-800 dark:bg-zinc-200/85'
                              : 'bg-transparent'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[11px] font-medium ${
                          day.isToday
                            ? 'text-[#18181B] dark:text-[#F4F4F5]'
                            : 'text-[#71717A]'
                        }`}
                      >
                        {day.letter}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (timer) {
                  timer.startNewFocus(25);
                } else {
                  onNavigate('study');
                }
              }}
              className="ui-transition mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-4 py-2 text-xs font-medium text-[#18181B] hover:border-zinc-300 hover:bg-zinc-100 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:border-white/15 dark:hover:bg-white/[0.08]"
            >
              <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Start 25m Session</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
