import React, { useMemo, useState } from 'react';
import { Plus, Check, Trash2, Edit3, AlertTriangle, X } from 'lucide-react';
import { formatShortDate, getDeadlineStatus, toLocalDateTimeInput } from '../lib/temporal';
import { ModalDialog } from '../components/ModalDialog';

function presetDueIso(daysOffset) {
  const dt = new Date(Date.now() + daysOffset * 86_400_000);
  dt.setHours(23, 59, 0, 0);
  return toLocalDateTimeInput(dt.toISOString());
}

export function DeadlinesPage({
  subjects,
  deadlines,
  searchQuery,
  nowMs,
  onCreateDeadline,
  onUpdateDeadline,
  onDeleteDeadline,
}) {
  const [filter, setFilter] = useState('All'); // 'All' | 'Pending' | 'Urgent' | 'Completed'
  const [bannerDismissed, setBannerDismissed] = useState(false);

  // Single-row inline Quick-Add state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickDue, setQuickDue] = useState(() => presetDueIso(1));
  const [quickSubjectId, setQuickSubjectId] = useState('');
  const [quickPresetKey, setQuickPresetKey] = useState('tomorrow');
  const [addingQuick, setAddingQuick] = useState(false);

  // Edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [type, setType] = useState('Assignment');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [saving, setSaving] = useState(false);

  const subjectById = useMemo(() => {
    const map = new Map();
    for (const s of subjects) map.set(s.id, s);
    return map;
  }, [subjects]);

  const enriched = useMemo(() => {
    return deadlines
      .map((d) => ({
        ...d,
        meta: getDeadlineStatus(d.due_date, d.status, nowMs),
        subject: subjectById.get(d.subject_id),
      }))
      .sort((a, b) => {
        const aDone = a.status === 'Completed';
        const bDone = b.status === 'Completed';
        if (aDone !== bDone) return aDone ? 1 : -1;
        if (!aDone) {
          return new Date(a.due_date) - new Date(b.due_date);
        }
        return new Date(b.due_date) - new Date(a.due_date);
      });
  }, [deadlines, nowMs, subjectById]);

  const urgentDeadlines = useMemo(
    () => enriched.filter((d) => d.status !== 'Completed' && d.meta.isUrgent),
    [enriched]
  );

  const counts = useMemo(() => {
    const pending = enriched.filter((d) => d.status !== 'Completed').length;
    const completed = enriched.filter((d) => d.status === 'Completed').length;
    return {
      All: enriched.length,
      Pending: pending,
      Urgent: urgentDeadlines.length,
      Completed: completed,
    };
  }, [enriched, urgentDeadlines]);

  const q = searchQuery.trim().toLowerCase();
  const visible = useMemo(() => {
    return enriched.filter((d) => {
      if (filter === 'Pending' && d.status !== 'Pending') return false;
      if (filter === 'Completed' && d.status !== 'Completed') return false;
      if (filter === 'Urgent' && !(d.status !== 'Completed' && d.meta.isUrgent)) return false;
      if (q) {
        const subText = `${d.subject?.code || ''} ${d.subject?.name || ''}`.toLowerCase();
        return d.title.toLowerCase().includes(q) || subText.includes(q);
      }
      return true;
    });
  }, [enriched, filter, q]);

  async function handleQuickAdd(e) {
    e.preventDefault();
    if (!quickTitle.trim() || !quickDue) return;
    setAddingQuick(true);
    try {
      await onCreateDeadline({
        title: quickTitle.trim(),
        subject_id: quickSubjectId || null,
        type: 'Assignment',
        due_date: new Date(quickDue).toISOString(),
        priority: 'Medium',
        status: 'Pending',
      });
      setQuickTitle('');
    } finally {
      setAddingQuick(false);
    }
  }

  function applyQuickDate(key, days) {
    setQuickPresetKey(key);
    setQuickDue(presetDueIso(days));
  }

  function openEdit(item) {
    setEditingItem(item);
    setTitle(item.title);
    setSubjectId(item.subject_id || '');
    setType(item.type);
    setDueDate(toLocalDateTimeInput(item.due_date));
    setPriority(item.priority);
    setEditOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!title.trim() || !editingItem) return;
    setSaving(true);
    try {
      await onUpdateDeadline(editingItem.id, {
        title: title.trim(),
        subject_id: subjectId || null,
        type,
        due_date: new Date(dueDate).toISOString(),
        priority,
      });
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(item) {
    await onUpdateDeadline(item.id, {
      status: item.status === 'Completed' ? 'Pending' : 'Completed',
    });
  }

  const inputCls =
    'w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-zinc-500 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:focus:border-zinc-400';

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-balance text-lg font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
          Deadlines &amp; Alerts
        </h1>
        <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
          Smart-sorted task queue with 48h amber and &lt; 24h rose urgency alerts
        </p>
      </div>

      {/* Dismissible Urgent Banner */}
      {!bannerDismissed && urgentDeadlines.length > 0 ? (
        <div
          role="alert"
          className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-xs ${
            urgentDeadlines.some(
              (d) => d.meta.urgency === 'overdue' || d.meta.urgency === 'critical'
            )
              ? 'border-rose-500/20 bg-rose-500/10 text-rose-700 dark:text-rose-400'
              : 'border-amber-500/20 bg-amber-500/10 text-amber-800 dark:text-amber-400'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <div>
              <p className="font-semibold">
                {urgentDeadlines.length} urgent{' '}
                {urgentDeadlines.length === 1 ? 'deadline' : 'deadlines'} within 48h or overdue
              </p>
              <p className="mt-0.5 text-[11px] opacity-90">
                {urgentDeadlines.map((d) => `${d.title} (${d.meta.label})`).join(' · ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss urgent banner"
            className="rounded-lg p-1 hover:bg-black/10 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      ) : null}

      {/* Single-Row Inline Quick-Add Bar (Stacked cleanly on mobile) */}
      <form onSubmit={handleQuickAdd} className="obsidian-card p-4">
        <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
          <input
            type="text"
            required
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Add assignment or lab file..."
            aria-label="Deadline title"
            className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-zinc-500 sm:min-w-[200px] sm:flex-1 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:focus:border-zinc-400"
          />

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
            {[
              { key: 'today', label: 'Today', days: 0 },
              { key: 'tomorrow', label: 'Tomorrow', days: 1 },
              { key: 'week', label: 'Next Week', days: 7 },
            ].map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => applyQuickDate(chip.key, chip.days)}
                className={`ui-transition min-h-[36px] shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium sm:min-h-0 ${
                  quickPresetKey === chip.key
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border-[#E5E7EB] text-[#71717A] dark:border-white/[0.08] dark:bg-[#18181B] dark:text-[#A1A1AA]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <input
            type="datetime-local"
            required
            aria-label="Custom due date"
            value={quickDue}
            onChange={(e) => {
              setQuickPresetKey('custom');
              setQuickDue(e.target.value);
            }}
            className="tabular-nums w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-zinc-500 sm:w-auto dark:border-white/[0.08] dark:bg-[#18181B] dark:text-[#F4F4F5]"
          />

          <select
            aria-label="Select Subject"
            value={quickSubjectId}
            onChange={(e) => setQuickSubjectId(e.target.value)}
            className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-zinc-500 sm:w-auto dark:border-white/[0.08] dark:bg-[#18181B] dark:text-[#F4F4F5]"
          >
            <option value="">Select Subject</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={addingQuick}
            className="ui-transition inline-flex min-h-[40px] w-full items-center justify-center gap-1 rounded-full bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 sm:min-h-0 sm:w-auto dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{addingQuick ? 'Adding...' : 'Add'}</span>
          </button>
        </div>
      </form>

      {/* Filter Pills with Live Counts */}
      <div className="flex flex-wrap items-center gap-2">
        {['All', 'Pending', 'Urgent', 'Completed'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`ui-transition inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              filter === tab
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                : 'border-[#E5E7EB] bg-white text-[#71717A] hover:text-[#18181B] dark:border-white/[0.06] dark:bg-[#121215] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
            }`}
          >
            <span>{tab}</span>
            <span className="tabular-nums text-[11px] opacity-80">
              {counts[tab]}
            </span>
          </button>
        ))}
      </div>

      {/* Smart-Sorted Task List */}
      <div className="obsidian-card divide-y divide-[#E5E7EB] dark:divide-white/[0.06]">
        {visible.length === 0 ? (
          <p className="p-8 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
            No deadlines match this filter.
          </p>
        ) : (
          visible.map((item) => {
            const isDone = item.status === 'Completed';
            const badgeStyle =
              item.meta.urgency === 'completed'
                ? 'bg-zinc-100 text-[#71717A] dark:bg-[#18181B] dark:text-[#A1A1AA]'
                : item.meta.urgency === 'overdue' || item.meta.urgency === 'critical'
                  ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                  : item.meta.urgency === 'warning'
                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                    : 'bg-zinc-100 text-[#71717A] dark:bg-[#18181B] dark:text-[#A1A1AA]';

            return (
              <div
                key={item.id}
                className={`ui-transition flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-zinc-50 dark:hover:bg-white/[0.02] ${
                  isDone ? 'opacity-55' : ''
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleStatus(item)}
                    aria-label={isDone ? 'Mark pending' : 'Mark completed'}
                    className={`ui-transition mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                      isDone
                        ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border-[#D4D4D8] hover:border-zinc-500 dark:border-zinc-600'
                    }`}
                  >
                    {isDone ? <Check className="h-3 w-3" strokeWidth={2} /> : null}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-medium ${
                          isDone
                            ? 'text-[#71717A] line-through dark:text-[#A1A1AA]'
                            : 'text-[#18181B] dark:text-[#F4F4F5]'
                        }`}
                      >
                        {item.title}
                      </span>
                      {item.subject ? (
                        <span className="obsidian-elevated px-2 py-0.5 text-[11px] font-medium">
                          {item.subject.code}
                        </span>
                      ) : null}
                      <span className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                        {item.type} · {item.priority}
                      </span>
                    </div>
                    <p className="tabular-nums mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      Due {formatShortDate(item.due_date)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}`}
                  >
                    {item.meta.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label="Edit deadline"
                    className="rounded-lg p-1.5 text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                  >
                    <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteDeadline(item.id)}
                    aria-label="Delete deadline"
                    className="rounded-lg p-1.5 text-[#71717A] hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Edit Deadline Modal */}
      <ModalDialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Edit Deadline"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
              Title
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Course
              </label>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={inputCls}>
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Category
              </label>
              <select value={type} onChange={(e) => setType(e.target.value)} className={inputCls}>
                <option>Assignment</option>
                <option>Exam</option>
                <option>Lab</option>
                <option>Project</option>
                <option>Quiz</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Due Date &amp; Time
              </label>
              <input
                type="datetime-local"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={`${inputCls} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                Priority
              </label>
              <select value={priority} onChange={(e) => setPriority(e.target.value)} className={inputCls}>
                <option>High</option>
                <option>Medium</option>
                <option>Low</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="rounded-full border border-[#E5E7EB] px-3.5 py-1.5 text-xs font-medium text-[#71717A] dark:border-white/[0.08] dark:text-[#A1A1AA]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              {saving ? 'Saving...' : 'Save Deadline'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
