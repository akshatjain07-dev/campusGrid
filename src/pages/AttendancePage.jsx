import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Ban,
  ClipboardPaste,
  CheckCircle2,
  RotateCcw,
  Edit3,
  Check,
  X,
  Trash2,
  CalendarDays,
  Clock,
  Minus,
  Bookmark,
  Puzzle,
  Copy,
  CheckCheck,
  AlertTriangle,
  RefreshCw,
  Wrench,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { calcAttendanceStats, isAggregateBannerRow, parseErpText } from '../lib/academics';
import { lookupCourseByCode } from '../data/pietScheme2026';
import { formatTimeRange, parseTimeToMinutes } from '../lib/temporal';
import { buildTcsBookmarkletHref } from '../lib/tcsSync';
import { ModalDialog } from '../components/ModalDialog';

const SAMPLE_TCS_PASTE = `Engineering Mathematics-II
261AS2-04
Total Lectures: 42
Present: 36
85.7%

Data Structures Practical
261CS2-06
Total Lectures: 16
Present: 14
87.5%`;

const DAYS_OF_WEEK = [
  { id: 1, label: 'Monday' },
  { id: 2, label: 'Tuesday' },
  { id: 3, label: 'Wednesday' },
  { id: 4, label: 'Thursday' },
  { id: 5, label: 'Friday' },
  { id: 6, label: 'Saturday' },
  { id: 0, label: 'Sunday' },
];

export function AttendancePage({
  subjects,
  schedule = [],
  userSettings,
  searchQuery,
  openErpSignal = 0,
  needsCourseCleanup = false,
  onCleanCourses,
  onUpdateSubject,
  onBulkSyncAttendance,
  onCreateScheduleSlot,
  onDeleteScheduleSlot,
  onToggleAutoMark,
  onOpenAddSubject,
  onNavigateSettings,
}) {
  // Unified TCS iON Sync modal (with method switcher inside the single modal: Bookmarklet | Chrome Extension | Smart Paste)
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncMethod, setSyncMethod] = useState('bookmarklet'); // 'bookmarklet' | 'extension' | 'paste'
  const [timetableModalOpen, setTimetableModalOpen] = useState(false);

  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);
  const [rawErp, setRawErp] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [loggingTodayAll, setLoggingTodayAll] = useState(false);
  const bookmarkletAnchorRef = useRef(null);

  // 5-second Undo & confirmation toast state
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const [activityLog, setActivityLog] = useState([]);

  // Inline row edit state
  const [editingRowId, setEditingRowId] = useState(null);
  const [editAttended, setEditAttended] = useState('0');
  const [editTotal, setEditTotal] = useState('0');
  const [editTarget, setEditTarget] = useState('75');

  // Leave Simulator state (1-7 days + optional per-course adjustments)
  const [simLeaveDays, setSimLeaveDays] = useState(0);

  // Timetable slot add form inside Timetable modal
  const [slotSubjectId, setSlotSubjectId] = useState(subjects[0]?.id || '');
  const [slotDay, setSlotDay] = useState('1');
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('09:55');
  const [slotRoom, setSlotRoom] = useState('');
  const [slotError, setSlotError] = useState('');
  const [savingSlot, setSavingSlot] = useState(false);

  const bookmarkletHref = useMemo(
    () =>
      typeof window !== 'undefined'
        ? buildTcsBookmarkletHref(window.location.origin)
        : '',
    []
  );

  useEffect(() => {
    if (syncModalOpen && syncMethod === 'bookmarklet' && bookmarkletAnchorRef.current && bookmarkletHref) {
      bookmarkletAnchorRef.current.setAttribute('href', bookmarkletHref);
    }
  }, [syncModalOpen, syncMethod, bookmarkletHref]);

  useEffect(() => {
    if (openErpSignal > 0) {
      setSyncMethod('paste');
      setSyncModalOpen(true);
    }
  }, [openErpSignal]);

  useEffect(() => {
    if (subjects.length > 0 && !slotSubjectId) {
      setSlotSubjectId(subjects[0].id);
    }
  }, [subjects, slotSubjectId]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  function showToast(message, undoFn = null) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    const id = Date.now();
    setToast({ id, message, undoFn });
    toastTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 5000);
  }

  function pushActivity(code, action, detail) {
    const time = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
    setActivityLog((prev) =>
      [{ id: `${Date.now()}-${Math.random()}`, time, code, action, detail }, ...prev].slice(0, 8)
    );
  }

  const subjectById = useMemo(() => {
    const map = new Map();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const validSubjects = useMemo(
    () => subjects.filter((s) => !isAggregateBannerRow(s)),
    [subjects]
  );

  const q = searchQuery.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!q) return validSubjects;
    return validSubjects.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }, [validSubjects, q]);

  const parsedPreview = useMemo(() => parseErpText(rawErp, validSubjects), [rawErp, validSubjects]);
  const defaultTarget = Number(userSettings?.default_target_percentage) || 75;

  const overallSummary = useMemo(() => {
    let totalPresent = 0;
    let totalClasses = 0;
    for (const sub of validSubjects) {
      totalPresent += Number(sub.attended_classes) || 0;
      totalClasses += Number(sub.total_classes) || 0;
    }
    const totalAbsent = Math.max(0, totalClasses - totalPresent);
    const overallPct = totalClasses > 0 ? (totalPresent / totalClasses) * 100 : 0;
    const stats = calcAttendanceStats(totalPresent, totalClasses, defaultTarget);
    return { totalPresent, totalAbsent, totalClasses, overallPct, stats };
  }, [validSubjects, defaultTarget]);

  async function handleCleanCoursesClick() {
    if (!onCleanCourses || cleaning) return;
    setCleaning(true);
    try {
      const res = await onCleanCourses();
      const updated = res?.updated || 0;
      const deleted = res?.deleted || 0;
      if (updated === 0 && deleted === 0) {
        showToast(`All ${validSubjects.length} courses are normalized and clean.`);
      } else {
        pushActivity('CLEAN', 'Normalized', `${updated} updated, ${deleted} removed`);
        showToast(
          `Fixed ${updated} course${updated === 1 ? '' : 's'} and removed ${deleted} banner/duplicate row${deleted === 1 ? '' : 's'}.`
        );
      }
    } finally {
      setCleaning(false);
    }
  }

  async function handlePresent(sub) {
    const prevAtt = Number(sub.attended_classes) || 0;
    const prevTot = Number(sub.total_classes) || 0;
    await onUpdateSubject(sub.id, {
      attended_classes: prevAtt + 1,
      total_classes: prevTot + 1,
    });
    pushActivity(sub.code, '+1 Present', `${prevAtt + 1}/${prevTot + 1}`);
    showToast(`${sub.code}: +1 Present (${prevAtt + 1}/${prevTot + 1})`, async () => {
      await onUpdateSubject(sub.id, { attended_classes: prevAtt, total_classes: prevTot });
      pushActivity(sub.code, 'Undone', `Restored ${prevAtt}/${prevTot}`);
    });
  }

  async function handleAbsent(sub) {
    const prevAtt = Number(sub.attended_classes) || 0;
    const prevTot = Number(sub.total_classes) || 0;
    await onUpdateSubject(sub.id, {
      total_classes: prevTot + 1,
    });
    pushActivity(sub.code, '+1 Absent', `${prevAtt}/${prevTot + 1}`);
    showToast(`${sub.code}: +1 Absent (${prevAtt}/${prevTot + 1})`, async () => {
      await onUpdateSubject(sub.id, { attended_classes: prevAtt, total_classes: prevTot });
      pushActivity(sub.code, 'Undone', `Restored ${prevAtt}/${prevTot}`);
    });
  }

  async function handleDecrement(sub) {
    const prevAtt = Number(sub.attended_classes) || 0;
    const prevTot = Number(sub.total_classes) || 0;
    if (prevTot <= 0) return;
    const nextTot = Math.max(0, prevTot - 1);
    const nextAtt = Math.min(nextTot, Math.max(0, prevAtt - (prevAtt > 0 ? 1 : 0)));
    await onUpdateSubject(sub.id, {
      attended_classes: nextAtt,
      total_classes: nextTot,
    });
    pushActivity(sub.code, 'Adjusted (-1)', `${nextAtt}/${nextTot}`);
    showToast(`${sub.code}: -1 adjusted (${nextAtt}/${nextTot})`, async () => {
      await onUpdateSubject(sub.id, { attended_classes: prevAtt, total_classes: prevTot });
      pushActivity(sub.code, 'Undone', `Restored ${prevAtt}/${prevTot}`);
    });
  }

  function handleCancelled(sub) {
    pushActivity(sub.code, 'Cancelled', 'Lecture cancelled (counts unchanged)');
    showToast(`${sub.code} lecture marked cancelled (total classes unchanged).`);
  }

  function startInlineEdit(sub) {
    setEditingRowId(sub.id);
    setEditAttended(String(sub.attended_classes));
    setEditTotal(String(sub.total_classes));
    setEditTarget(String(sub.target_percentage || defaultTarget));
  }

  async function saveInlineEdit(sub) {
    const prevAtt = Number(sub.attended_classes) || 0;
    const prevTot = Number(sub.total_classes) || 0;
    const prevTarget = Number(sub.target_percentage) || defaultTarget;

    const nextAtt = Math.max(0, parseInt(editAttended, 10) || 0);
    const nextTot = Math.max(nextAtt, parseInt(editTotal, 10) || 0);
    const nextTarget = Math.min(100, Math.max(1, parseFloat(editTarget) || defaultTarget));

    await onUpdateSubject(sub.id, {
      attended_classes: nextAtt,
      total_classes: nextTot,
      target_percentage: nextTarget,
    });
    setEditingRowId(null);
    pushActivity(sub.code, 'Edited', `${nextAtt}/${nextTot} (${nextTarget}%)`);
    showToast(`${sub.code} updated to ${nextAtt}/${nextTot}`, async () => {
      await onUpdateSubject(sub.id, {
        attended_classes: prevAtt,
        total_classes: prevTot,
        target_percentage: prevTarget,
      });
    });
  }

  async function handleLogTodayAllPresent() {
    if (!validSubjects.length || loggingTodayAll) return;

    const todayDay = new Date().getDay();
    let targets = [];
    if (schedule.length > 0) {
      const todayIds = new Set(
        schedule
          .filter((slot) => Number(slot.day_of_week) === todayDay && slot.subject_id)
          .map((slot) => slot.subject_id)
      );
      targets = validSubjects.filter((s) => todayIds.has(s.id));
      if (targets.length === 0) {
        showToast('No classes scheduled for today in Timetable.');
        return;
      }
    } else {
      targets = validSubjects;
    }

    setLoggingTodayAll(true);
    try {
      const snapshots = targets.map((s) => ({
        id: s.id,
        prevAtt: Number(s.attended_classes) || 0,
        prevTot: Number(s.total_classes) || 0,
      }));

      for (const snap of snapshots) {
        await onUpdateSubject(snap.id, {
          attended_classes: snap.prevAtt + 1,
          total_classes: snap.prevTot + 1,
        });
      }

      pushActivity('BATCH', 'Log Today', `+1 Present on ${snapshots.length} courses`);
      showToast(
        `Marked +1 Present across ${snapshots.length} ${snapshots.length === 1 ? 'course' : 'courses'}.`,
        async () => {
          for (const snap of snapshots) {
            await onUpdateSubject(snap.id, {
              attended_classes: snap.prevAtt,
              total_classes: snap.prevTot,
            });
          }
          pushActivity('BATCH', 'Undone', `Reverted ${snapshots.length} courses`);
        }
      );
    } finally {
      setLoggingTodayAll(false);
    }
  }

  async function handleCommitSync() {
    if (!parsedPreview.length) return;
    setSyncing(true);
    try {
      await onBulkSyncAttendance(parsedPreview);
      pushActivity('SYNC', 'Smart Paste', `Synced ${parsedPreview.length} courses`);
      showToast(`Synced ${parsedPreview.length} courses from TCS iON / ERP.`);
      setRawErp('');
      setSyncModalOpen(false);
    } finally {
      setSyncing(false);
    }
  }

  async function handleCopyBookmarklet() {
    if (!bookmarkletHref) return;
    try {
      await navigator.clipboard.writeText(bookmarkletHref);
      setCopiedBookmarklet(true);
      setTimeout(() => setCopiedBookmarklet(false), 2000);
    } catch {
      showToast('Clipboard permission denied.');
    }
  }

  async function handleAddScheduleSlot(e) {
    e.preventDefault();
    setSlotError('');
    if (!slotSubjectId) {
      setSlotError('Select a course first.');
      return;
    }
    if (parseTimeToMinutes(slotEnd) <= parseTimeToMinutes(slotStart)) {
      setSlotError('End time must be after start time.');
      return;
    }
    setSavingSlot(true);
    try {
      await onCreateScheduleSlot({
        subject_id: slotSubjectId,
        day_of_week: parseInt(slotDay, 10),
        start_time: slotStart,
        end_time: slotEnd,
        room: slotRoom.trim() || null,
      });
      setSlotRoom('');
    } catch (err) {
      setSlotError(err?.message || 'Unable to save slot.');
    } finally {
      setSavingSlot(false);
    }
  }

  // Eligibility Counts + Category Chart + Low-Lecture Swing (>4% drop on 1 absence)
  const analytics = useMemo(() => {
    let safeCount = 0;
    let borderlineCount = 0;
    let riskCount = 0;
    const lowLectureCourses = [];

    const buckets = {
      Theory: { attended: 0, total: 0, count: 0 },
      Lab: { attended: 0, total: 0, count: 0 },
      'Non-Credit': { attended: 0, total: 0, count: 0 },
    };

    for (const sub of validSubjects) {
      const targetPct = Number(sub.target_percentage) || defaultTarget;
      const att = Number(sub.attended_classes) || 0;
      const tot = Number(sub.total_classes) || 0;
      const stats = calcAttendanceStats(att, tot, targetPct);
      const official = sub.code ? lookupCourseByCode(sub.code) : null;
      const isNonCredit = Boolean(official?.isNonCredit || Number(sub.credits) === 0);

      const categoryKey = isNonCredit
        ? 'Non-Credit'
        : (official?.type || sub.type) === 'Lab'
          ? 'Lab'
          : 'Theory';
      buckets[categoryKey].attended += att;
      buckets[categoryKey].total += tot;
      buckets[categoryKey].count += 1;

      if (tot > 0) {
        if (stats.percentage >= 80) safeCount++;
        else if (stats.percentage >= targetPct) borderlineCount++;
        else riskCount++;

        const oneAbsenceDrop = ((att / tot) - att / (tot + 1)) * 100;
        if (oneAbsenceDrop > 4) {
          lowLectureCourses.push({
            id: sub.id,
            code: sub.code,
            total: tot,
            drop: oneAbsenceDrop,
          });
        }
      } else {
        safeCount++;
      }
    }

    const categoryChart = Object.entries(buckets)
      .filter(([, b]) => b.count > 0)
      .map(([category, b]) => ({
        category,
        percentage: b.total > 0 ? Number(((b.attended / b.total) * 100).toFixed(1)) : 100,
      }));

    return { safeCount, borderlineCount, riskCount, lowLectureCourses, categoryChart };
  }, [validSubjects, defaultTarget]);

  // Leave Simulator projection (1-7 days)
  const simulation = useMemo(() => {
    let simTotalAtt = 0;
    let simTotalHeld = 0;
    let curTotalAtt = 0;
    let curTotalHeld = 0;
    const newlyAtRisk = [];

    for (const sub of validSubjects) {
      const targetPct = Number(sub.target_percentage) || defaultTarget;
      const att = Number(sub.attended_classes) || 0;
      const tot = Number(sub.total_classes) || 0;
      const official = sub.code ? lookupCourseByCode(sub.code) : null;
      const weeklyHours = official?.weeklyHours ?? (sub.type === 'Lab' ? 2 : 3);
      const missed = simLeaveDays > 0 ? Math.max(1, Math.round((weeklyHours / 5) * simLeaveDays)) : 0;

      curTotalAtt += att;
      curTotalHeld += tot;
      simTotalAtt += att;
      simTotalHeld += tot + missed;

      const curPct = tot > 0 ? (att / tot) * 100 : 100;
      const simPct = tot + missed > 0 ? (att / (tot + missed)) * 100 : 100;
      if (curPct >= targetPct && simPct < targetPct) {
        newlyAtRisk.push({ code: sub.code, simPct });
      }
    }

    const currentOverall = curTotalHeld > 0 ? (curTotalAtt / curTotalHeld) * 100 : 0;
    const projectedOverall = simTotalHeld > 0 ? (simTotalAtt / simTotalHeld) * 100 : 0;
    return {
      currentOverall,
      projectedOverall,
      curTotalAtt,
      curTotalHeld,
      simTotalAtt,
      simTotalHeld,
      newlyAtRisk,
    };
  }, [validSubjects, simLeaveDays, defaultTarget]);

  const inputCls =
    'w-full rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#18181B] outline-none focus:border-[#10B981] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#F4F4F5]';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-balance text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Attendance &amp; Analytics
          </h1>
          <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Live margin tracking against the {defaultTarget}% threshold, recovery timeline, and leave simulator.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={cleaning}
            onClick={handleCleanCoursesClick}
            className={`ui-transition inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium disabled:opacity-50 ${
              needsCourseCleanup
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-400'
                : 'border-[#E5E7EB] bg-white text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#101013] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{cleaning ? 'Cleaning...' : 'Fix & Clean Courses'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTimetableModalOpen(true)}
            className="ui-transition inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#101013] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
          >
            <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Timetable</span>
          </button>
          <button
            type="button"
            onClick={() => setSyncModalOpen(true)}
            className="ui-transition inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-zinc-50 dark:border-[#22262E] dark:bg-[#101013] dark:text-[#F4F4F5] dark:hover:bg-[#16161B]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.5} />
            <span>Sync TCS iON</span>
          </button>
          <button
            type="button"
            disabled={loggingTodayAll || subjects.length === 0}
            onClick={handleLogTodayAllPresent}
            className="ui-transition inline-flex items-center gap-1.5 rounded-md border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-[#10B981] hover:text-[#070709] disabled:opacity-50 dark:text-[#10B981] dark:hover:text-[#070709]"
          >
            <CheckCheck className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{loggingTodayAll ? 'Logging...' : 'Log Today'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddSubject}
            className="ui-transition inline-flex items-center gap-1.5 rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070709] hover:bg-emerald-400"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Add Course</span>
          </button>
        </div>
      </div>

      {/* 5-Second Undo / Confirmation Toast */}
      {toast ? (
        <div
          role="status"
          className="obsidian-card flex flex-wrap items-center justify-between gap-2 border-[#10B981]/40 px-3.5 py-2 text-xs text-[#18181B] dark:text-[#F4F4F5]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.5} />
            <span>{toast.message}</span>
          </div>
          <div className="flex items-center gap-2">
            {toast.undoFn ? (
              <button
                type="button"
                onClick={async () => {
                  const fn = toast.undoFn;
                  setToast(null);
                  await fn();
                }}
                className="ui-transition inline-flex items-center gap-1 rounded border border-[#10B981]/40 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 hover:bg-[#10B981]/20 dark:text-[#10B981]"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                <span>Undo</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss toast"
              className="text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      ) : null}

      {/* Top 4-Card Summary Strip (2-col on mobile) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Card 1: Overall Attendance (Primary KPI) */}
        <div className="obsidian-card p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
              Overall Attendance
            </p>
            {overallSummary.totalClasses > 0 ? (
              <span
                className={`tabular-nums rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                  overallSummary.overallPct >= defaultTarget
                    ? 'bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981]'
                    : 'bg-red-500/10 text-red-600 dark:text-red-400'
                }`}
              >
                {overallSummary.overallPct >= defaultTarget
                  ? `Can Skip ${overallSummary.stats.canSkip}`
                  : `Attend ${overallSummary.stats.mustAttend}`}
              </span>
            ) : null}
          </div>

          <p
            className={`tabular-nums mt-1 font-mono text-xl font-semibold sm:text-2xl ${
              overallSummary.totalClasses === 0
                ? 'text-[#71717A] dark:text-[#A1A1AA]'
                : overallSummary.overallPct >= 80
                  ? 'text-emerald-600 dark:text-[#10B981]'
                  : overallSummary.overallPct >= defaultTarget
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-red-600 dark:text-red-400'
            }`}
          >
            {overallSummary.overallPct.toFixed(1)}%
          </p>

          <p className="tabular-nums mt-1 font-mono text-[10px] text-[#71717A] sm:text-[11px] dark:text-[#A1A1AA]">
            {overallSummary.totalPresent} Present · {overallSummary.totalAbsent} Absent · {overallSummary.totalClasses} Total
          </p>

          <div className="relative mt-2 h-1.5 w-full overflow-hidden rounded-sm bg-zinc-200 dark:bg-[#16161B]">
            <div
              className={`h-full ui-transition ${
                overallSummary.overallPct >= 80
                  ? 'bg-[#10B981]'
                  : overallSummary.overallPct >= defaultTarget
                    ? 'bg-amber-500'
                    : 'bg-red-500'
              }`}
              style={{
                width: `${Math.min(100, Math.max(0, overallSummary.overallPct))}%`,
              }}
            />
            <div
              style={{ left: `${defaultTarget}%` }}
              className="pointer-events-none absolute inset-y-0 w-px border-l border-dashed border-zinc-600 dark:border-zinc-300"
            />
          </div>
        </div>

        <div className="obsidian-card p-3.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-[#10B981]">
            Safe (&ge; 80%)
          </p>
          <p className="tabular-nums mt-1 font-mono text-2xl font-semibold text-[#18181B] dark:text-[#F4F4F5]">
            {analytics.safeCount}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
            Courses on track
          </p>
        </div>

        <div className="obsidian-card p-3.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Borderline ({defaultTarget}.0%–79.9%)
          </p>
          <p className="tabular-nums mt-1 font-mono text-2xl font-semibold text-[#18181B] dark:text-[#F4F4F5]">
            {analytics.borderlineCount}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
            Tight buffer margin
          </p>
        </div>

        <div className="obsidian-card p-3.5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
            Risk &lt; {defaultTarget}%
          </p>
          <p className="tabular-nums mt-1 font-mono text-2xl font-semibold text-red-600 dark:text-red-400">
            {analytics.riskCount}
          </p>
          <p className="mt-1 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
            Detention warning
          </p>
        </div>
      </div>

      {/* Main 2-Column Layout (65% Left / 35% Right) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Course Attendance List with 75% dashed line & inline steppers */}
        <section className="obsidian-card p-4 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                Course Attendance
              </h2>
              <span className="font-mono text-[10px] text-[#71717A]">
                ({defaultTarget}% dashed line)
              </span>
            </div>
            <span className="tabular-nums obsidian-elevated px-2 py-0.5 font-mono text-[11px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
              Total: {overallSummary.totalPresent}/{overallSummary.totalClasses} (
              {overallSummary.overallPct.toFixed(1)}%)
            </span>
          </div>

          {filtered.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
              No courses found. Click Sync TCS iON or Add Course.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E7EB] dark:divide-[#22262E]">
              {filtered.map((sub) => {
                const targetPct = Number(sub.target_percentage) || defaultTarget;
                const att = Number(sub.attended_classes) || 0;
                const tot = Number(sub.total_classes) || 0;
                const stats = calcAttendanceStats(att, tot, targetPct);
                const isEditing = editingRowId === sub.id;

                const barColor =
                  stats.status === 'red'
                    ? 'bg-red-500'
                    : stats.status === 'amber'
                      ? 'bg-amber-500'
                      : 'bg-[#10B981]';

                return (
                  <div key={sub.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <span className="obsidian-elevated shrink-0 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                          {sub.code}
                        </span>
                        <span className="truncate text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                          {sub.name}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                        {isEditing ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              aria-label="Attended"
                              value={editAttended}
                              onChange={(e) => setEditAttended(e.target.value)}
                              className="tabular-nums w-12 rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-right text-xs dark:border-[#22262E] dark:bg-[#16161B]"
                            />
                            <span>/</span>
                            <input
                              type="number"
                              min={0}
                              aria-label="Total"
                              value={editTotal}
                              onChange={(e) => setEditTotal(e.target.value)}
                              className="tabular-nums w-12 rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-right text-xs dark:border-[#22262E] dark:bg-[#16161B]"
                            />
                            <input
                              type="number"
                              min={1}
                              max={100}
                              aria-label="Target"
                              value={editTarget}
                              onChange={(e) => setEditTarget(e.target.value)}
                              className="tabular-nums w-12 rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-right text-xs dark:border-[#22262E] dark:bg-[#16161B]"
                            />
                            <button
                              type="button"
                              onClick={() => saveInlineEdit(sub)}
                              aria-label="Save edit"
                              className="rounded bg-[#10B981] p-1 text-[#070709]"
                            >
                              <Check className="h-3 w-3" strokeWidth={2} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRowId(null)}
                              aria-label="Cancel edit"
                              className="rounded border border-[#E5E7EB] p-1 text-[#71717A] dark:border-[#22262E]"
                            >
                              <X className="h-3 w-3" strokeWidth={1.5} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="tabular-nums text-[#71717A] dark:text-[#A1A1AA]">
                              {att}/{tot}
                            </span>
                            <span className="tabular-nums text-[10px] text-[#71717A]">
                              {Math.max(0, tot - att)} abs
                            </span>
                            <span
                              className={`tabular-nums rounded px-1.5 py-0.5 font-semibold ${
                                stats.status === 'red'
                                  ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                                  : stats.status === 'amber'
                                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                    : 'bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981]'
                              }`}
                            >
                              {stats.percentage.toFixed(1)}%
                            </span>
                            <span
                              className={`tabular-nums rounded px-1.5 py-0.5 text-[10px] ${
                                stats.status === 'red'
                                  ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                                  : stats.status === 'amber'
                                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                    : 'bg-zinc-100 text-[#71717A] dark:bg-[#16161B] dark:text-[#A1A1AA]'
                              }`}
                            >
                              {stats.percentage >= targetPct
                                ? `Can Skip ${stats.canSkip}`
                                : `Attend ${stats.mustAttend}`}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Progress bar + 75% dashed line + steppers */}
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative h-2 min-w-[160px] flex-1 overflow-hidden rounded-sm bg-zinc-200 dark:bg-[#16161B]">
                        <div
                          className={`h-full ${barColor} ui-transition`}
                          style={{ width: `${Math.min(100, Math.max(0, stats.percentage))}%` }}
                        />
                        <div
                          style={{ left: '75%' }}
                          className="pointer-events-none absolute inset-y-0 w-px border-l border-dashed border-zinc-500 dark:border-zinc-400"
                        />
                      </div>

                      {!isEditing ? (
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handlePresent(sub)}
                            className="ui-transition inline-flex min-h-[38px] min-w-[40px] items-center justify-center rounded border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 font-mono text-xs font-medium text-emerald-700 hover:bg-[#10B981] hover:text-[#070709] dark:text-[#10B981] dark:hover:text-[#070709]"
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAbsent(sub)}
                            title="Log +1 Absent"
                            className="ui-transition inline-flex min-h-[38px] min-w-[40px] items-center justify-center rounded border border-red-500/30 bg-red-500/10 px-2.5 font-mono text-xs font-medium text-red-600 hover:bg-red-500 hover:text-white dark:text-red-400"
                          >
                            Abs
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDecrement(sub)}
                            disabled={tot <= 0}
                            title="Decrement (-1)"
                            aria-label={`Decrement ${sub.code}`}
                            className="ui-transition inline-flex min-h-[38px] min-w-[40px] items-center justify-center rounded border border-[#E5E7EB] text-[#71717A] hover:text-[#18181B] disabled:opacity-40 dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                          >
                            <Minus className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCancelled(sub)}
                            title="Mark Cancelled (no count change)"
                            className="ui-transition inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded border border-[#E5E7EB] text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                          >
                            <Ban className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => startInlineEdit(sub)}
                            title="Edit counts"
                            aria-label={`Edit ${sub.code}`}
                            className="ui-transition inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded border border-[#E5E7EB] text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                          >
                            <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activityLog.length > 0 ? (
            <div className="mt-4 border-t border-[#E5E7EB] pt-3 dark:border-[#22262E]">
              <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                Recent Activity
              </p>
              <div className="space-y-1 text-[11px]">
                {activityLog.slice(0, 4).map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 font-mono">
                    <span className="text-[#71717A] dark:text-[#A1A1AA]">
                      {a.time} · <strong className="text-[#18181B] dark:text-[#F4F4F5]">{a.code}</strong> · {a.action}
                    </span>
                    <span className="text-[#71717A] dark:text-[#A1A1AA]">{a.detail}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* Right Panel: 2 Stacked Live Cards */}
        <div className="space-y-3 lg:col-span-4">
          {/* Card 1: Leave Simulator */}
          <section className="obsidian-card p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                Leave Simulator
              </h2>
              <button
                type="button"
                onClick={() => setSimLeaveDays(0)}
                className="font-mono text-[10px] text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
              >
                Reset Simulation
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#71717A] dark:text-[#A1A1AA]">Missed Days</span>
                <span className="tabular-nums font-mono font-semibold text-[#10B981]">
                  {simLeaveDays} {simLeaveDays === 1 ? 'day' : 'days'}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={7}
                step={1}
                aria-label="Simulated missed days"
                value={simLeaveDays}
                onChange={(e) => setSimLeaveDays(Number(e.target.value))}
                className="w-full accent-[#10B981]"
              />
              <div className="flex justify-between font-mono text-[10px] text-[#71717A]">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <span key={d}>{d}d</span>
                ))}
              </div>

              <div className="obsidian-elevated space-y-1 p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#71717A] dark:text-[#A1A1AA]">Projected Overall</span>
                  <span className="tabular-nums font-mono font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {simulation.currentOverall.toFixed(1)}% &rarr;{' '}
                    <span
                      className={
                        simulation.projectedOverall < defaultTarget
                          ? 'text-red-500 dark:text-red-400'
                          : 'text-[#10B981]'
                      }
                    >
                      {simulation.projectedOverall.toFixed(1)}%
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  <span>Present / Total</span>
                  <span className="tabular-nums">
                    {simulation.curTotalAtt}/{simulation.curTotalHeld} &rarr;{' '}
                    {simulation.simTotalAtt}/{simulation.simTotalHeld}
                  </span>
                </div>
              </div>

              {simulation.newlyAtRisk.length > 0 ? (
                <div className="rounded-md bg-red-500/10 p-2.5 text-[11px] text-red-600 dark:text-red-400">
                  <p className="font-semibold">
                    Newly at risk (&lt; {defaultTarget}%):
                  </p>
                  <p className="mt-0.5 font-mono">
                    {simulation.newlyAtRisk
                      .map((r) => `${r.code} (${r.simPct.toFixed(1)}%)`)
                      .join(' · ')}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  {simLeaveDays === 0
                    ? 'Slide 1–7 days to forecast detention impact.'
                    : 'No additional courses drop below threshold.'}
                </p>
              )}
            </div>
          </section>

          {/* Card 2: Theory vs Lab Breakdown */}
          <section className="obsidian-card p-4">
            <h2 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
              Theory vs. Lab Breakdown
            </h2>

            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.categoryChart}
                  layout="vertical"
                  margin={{ top: 4, right: 14, left: 6, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="2 2"
                    horizontal={false}
                    stroke="currentColor"
                    className="text-zinc-200 dark:text-zinc-800"
                  />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 10, fill: '#71717A', fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={72}
                    tick={{ fontSize: 10, fill: '#A1A1AA', fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <ReferenceLine x={75} stroke="#71717A" strokeDasharray="3 3" strokeWidth={1} />
                  <Tooltip
                    formatter={(val) => [`${val}%`, 'Average']}
                    contentStyle={{
                      backgroundColor: '#101013',
                      border: '1px solid #22262E',
                      borderRadius: '6px',
                      fontSize: '11px',
                      color: '#F4F4F5',
                    }}
                  />
                  <Bar dataKey="percentage" radius={[0, 3, 3, 0]} maxBarSize={20}>
                    {analytics.categoryChart.map((entry) => {
                      const fill =
                        entry.percentage >= 80
                          ? '#10B981'
                          : entry.percentage >= 75
                            ? '#F59E0B'
                            : '#EF4444';
                      return <Cell key={entry.category} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {analytics.lowLectureCourses.length > 0 ? (
              <div className="mt-2.5 rounded-md bg-amber-500/10 p-2.5 text-[11px] text-amber-700 dark:text-amber-400">
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  <span>Low-Lecture Swing (&gt; 4% / absence)</span>
                </div>
                <p className="mt-1 font-mono text-[10px]">
                  {analytics.lowLectureCourses
                    .map((c) => `${c.code} (-${c.drop.toFixed(1)}%)`)
                    .join(' · ')}
                </p>
              </div>
            ) : null}
          </section>
        </div>
      </div>

      {/* Unified Sync TCS iON Modal (Bookmarklet | Chrome Extension | Smart Paste) */}
      <ModalDialog
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        title="Sync TCS iON Attendance"
        subtitle="Choose your preferred ingestion method from g21.tcsion.com/mION."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-1 rounded-md border border-[#E5E7EB] p-0.5 dark:border-[#22262E]">
            {[
              { id: 'bookmarklet', label: '1-Click Bookmarklet', icon: Bookmark },
              { id: 'extension', label: 'Chrome Extension', icon: Puzzle },
              { id: 'paste', label: 'Smart Paste', icon: ClipboardPaste },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSyncMethod(m.id)}
                  className={`ui-transition flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-medium ${
                    syncMethod === m.id
                      ? 'bg-[#10B981] text-[#070709] font-semibold'
                      : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>

          {syncMethod === 'bookmarklet' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed border-[#10B981]/40 bg-[#10B981]/5 p-4">
                <div>
                  <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    Drag to Bookmarks Bar
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                    Press Ctrl+Shift+B if your bookmarks bar is hidden.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    ref={bookmarkletAnchorRef}
                    draggable="true"
                    onClick={(e) => {
                      e.preventDefault();
                      showToast('Drag "Sync CampusGrid" to your bookmarks bar, then click it on TCS iON.');
                    }}
                    className="ui-transition inline-flex cursor-grab items-center gap-1.5 rounded-md border border-[#10B981] bg-[#070709] px-3 py-1.5 font-mono text-xs font-semibold text-[#10B981]"
                  >
                    <Bookmark className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Sync CampusGrid</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyBookmarklet}
                    className="obsidian-elevated inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                  >
                    {copiedBookmarklet ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedBookmarklet ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
              </div>
              <ol className="list-decimal space-y-1.5 pl-4 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                <li>Drag <strong className="text-[#18181B] dark:text-[#F4F4F5]">Sync CampusGrid</strong> to your bookmarks bar.</li>
                <li>Open TCS iON mION Semester Attendance view.</li>
                <li>Click the bookmark to scrape all <code className="font-mono">div._tabCont</code> cards and import via <code className="font-mono">?tcs_sync=</code>.</li>
              </ol>
            </div>
          ) : null}

          {syncMethod === 'extension' ? (
            <div className="space-y-3 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              <ol className="list-decimal space-y-2 pl-4">
                <li>Open <code className="font-mono text-[#18181B] dark:text-[#F4F4F5]">chrome://extensions</code> and enable Developer mode.</li>
                <li>Click <strong className="text-[#18181B] dark:text-[#F4F4F5]">Load unpacked</strong> and select <code className="font-mono text-[#18181B] dark:text-[#F4F4F5]">/chrome-extension</code>.</li>
                <li>Copy your Sync Token from Settings into the extension popup and click <strong className="text-[#18181B] dark:text-[#F4F4F5]">Sync to CampusGrid</strong> on TCS iON.</li>
              </ol>
              {onNavigateSettings ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setSyncModalOpen(false);
                      onNavigateSettings();
                    }}
                    className="rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070709]"
                  >
                    Open Sync Token in Settings
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {syncMethod === 'paste' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                  Press Ctrl+A then Ctrl+C on TCS iON Semester View and paste below
                </span>
                <button
                  type="button"
                  onClick={() => setRawErp(SAMPLE_TCS_PASTE)}
                  className="text-xs font-medium text-emerald-600 hover:underline dark:text-[#10B981]"
                >
                  Load Sample Paste
                </button>
              </div>
              <textarea
                rows={4}
                value={rawErp}
                onChange={(e) => setRawErp(e.target.value)}
                placeholder="Paste TCS iON or ERP table text..."
                className={inputCls + ' font-mono'}
              />
              <div className="obsidian-elevated max-h-44 overflow-auto">
                {parsedPreview.length === 0 ? (
                  <p className="p-3 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
                    {rawErp.trim() ? 'No courses recognized.' : 'Preview appears here.'}
                  </p>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] text-left font-mono text-[10px] uppercase text-[#71717A] dark:border-[#22262E]">
                        <th className="px-3 py-1.5">Code</th>
                        <th className="px-3 py-1.5">Course</th>
                        <th className="px-3 py-1.5 text-right">Attended</th>
                        <th className="px-3 py-1.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#22262E]">
                      {parsedPreview.map((row) => (
                        <tr key={row.id}>
                          <td className="px-3 py-1.5 font-mono text-[11px]">{row.code}</td>
                          <td className="px-3 py-1.5">{row.name}</td>
                          <td className="tabular-nums px-3 py-1.5 text-right font-mono">
                            {row.attended_classes}/{row.total_classes}
                          </td>
                          <td className="px-3 py-1.5 text-right font-mono text-[11px]">
                            <span className={row.matchedSubjectId ? 'text-[#10B981]' : 'text-amber-400'}>
                              {row.matchedSubjectId ? 'Update' : 'Create'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSyncModalOpen(false)}
                  className="rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs dark:border-[#22262E]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={parsedPreview.length === 0 || syncing}
                  onClick={handleCommitSync}
                  className="rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070709] disabled:opacity-50"
                >
                  {syncing ? 'Syncing...' : `Commit ${parsedPreview.length} Courses`}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </ModalDialog>

      {/* Weekly Timetable Modal */}
      <ModalDialog
        open={timetableModalOpen}
        onClose={() => setTimetableModalOpen(false)}
        title="Weekly Class Timetable"
        subtitle="Manage scheduled lectures used by Next Class, Log Today, and Auto-Mark Present."
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="obsidian-elevated flex items-center justify-between gap-3 p-3">
            <div>
              <p className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                Auto-Mark Scheduled Classes as Present
              </p>
              <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Increments attendance once today&apos;s scheduled class ends unless marked Absent or Cancelled.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(userSettings?.auto_mark_present)}
              onClick={() => onToggleAutoMark?.(!userSettings?.auto_mark_present)}
              className={`ui-transition shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium ${
                userSettings?.auto_mark_present
                  ? 'border-[#10B981] bg-[#10B981] text-[#070709] font-semibold'
                  : 'border-[#E5E7EB] text-[#71717A] dark:border-[#22262E] dark:text-[#A1A1AA]'
              }`}
            >
              {userSettings?.auto_mark_present ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <form onSubmit={handleAddScheduleSlot} className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            <select
              value={slotSubjectId}
              onChange={(e) => setSlotSubjectId(e.target.value)}
              className={inputCls + ' col-span-2'}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
            <select value={slotDay} onChange={(e) => setSlotDay(e.target.value)} className={inputCls}>
              {DAYS_OF_WEEK.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
            <input type="time" value={slotStart} onChange={(e) => setSlotStart(e.target.value)} className={inputCls + ' font-mono'} />
            <input type="time" value={slotEnd} onChange={(e) => setSlotEnd(e.target.value)} className={inputCls + ' font-mono'} />
            <button
              type="submit"
              disabled={savingSlot || subjects.length === 0}
              className="rounded-md bg-[#10B981] px-2.5 py-1.5 text-xs font-semibold text-[#070709] disabled:opacity-50"
            >
              + Add
            </button>
          </form>
          {slotError ? <p className="text-xs text-red-400">{slotError}</p> : null}

          <div className="max-h-60 divide-y divide-[#E5E7EB] overflow-y-auto rounded-md border border-[#E5E7EB] dark:divide-[#22262E] dark:border-[#22262E]">
            {schedule.length === 0 ? (
              <p className="p-4 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
                No timetable slots configured yet.
              </p>
            ) : (
              schedule.map((slot) => {
                const sub = subjectById.get(slot.subject_id);
                const dayLabel = DAYS_OF_WEEK.find((d) => d.id === Number(slot.day_of_week))?.label || '';
                return (
                  <div key={slot.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                    <div className="flex items-center gap-2 font-mono text-[11px]">
                      <Clock className="h-3 w-3 text-[#71717A]" strokeWidth={1.5} />
                      <span className="w-20 text-[#71717A] dark:text-[#A1A1AA]">{dayLabel}</span>
                      <span className="tabular-nums">{formatTimeRange(slot.start_time, slot.end_time)}</span>
                      <span className="font-semibold text-[#18181B] dark:text-[#F4F4F5]">{sub?.code || 'COURSE'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteScheduleSlot(slot.id)}
                      aria-label="Delete slot"
                      className="text-[#71717A] hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
