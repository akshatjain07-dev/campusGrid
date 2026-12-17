import React, { useEffect, useMemo, useState } from 'react';
import { Check, Download, CheckCircle2, Plus, Trash2, RotateCcw, X, ArrowLeft } from 'lucide-react';
import {
  EXAM_SCHEMES,
  PIET_COURSES,
  SEMESTER_PRESETS,
  getPresetCourses,
  lookupCourseByCode,
} from '../data/pietScheme2026';
import { isAggregateBannerRow } from '../lib/academics';
import { ModalDialog } from '../components/ModalDialog';

export function SchemePage({
  subjects = [],
  searchQuery = '',
  checkedUnits = {},
  activeCycleLabel = 'PIET 2026–27',
  initialCourseCode = '',
  onToggleUnit,
  onCreateSubject,
  onDeleteSubject,
  onLoadSemesterPreset,
}) {
  const [selectedId, setSelectedId] = useState('');
  const [mobileView, setMobileView] = useState('list'); // 'list' | 'detail' on < 768px
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addTab, setAddTab] = useState('scheme'); // 'scheme' | 'custom'
  const [schemeSearch, setSchemeSearch] = useState('');
  const [loadingPresetKey, setLoadingPresetKey] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [confirmRemoveId, setConfirmRemoveId] = useState('');

  // Custom subject form
  const [customCode, setCustomCode] = useState('');
  const [customName, setCustomName] = useState('');
  const [customCredits, setCustomCredits] = useState('3');
  const [customType, setCustomType] = useState('Theory');
  const [addingSubject, setAddingSubject] = useState(false);

  const q = searchQuery.trim().toLowerCase();

  const enrolledItems = useMemo(() => {
    return subjects
      .filter((s) => !isAggregateBannerRow(s))
      .map((s) => {
        const official = s.code ? lookupCourseByCode(s.code) : null;
        return {
          subject: s,
          code: String(s.code || '').toUpperCase(),
          name: official?.name || s.name,
          type: official?.type || s.type || 'Theory',
          credits: official ? official.credits : Number(s.credits) || 0,
          isNonCredit: Boolean(official?.isNonCredit || Number(s.credits) === 0),
          iaMax: official?.iaMax ?? EXAM_SCHEMES[s.type === 'Lab' ? 'Lab' : 'Theory'].iaMax,
          eteMax: official?.eteMax ?? EXAM_SCHEMES[s.type === 'Lab' ? 'Lab' : 'Theory'].eteMax,
          syllabus: official?.syllabus || [],
        };
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.code.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q)
        );
      });
  }, [subjects, q]);

  useEffect(() => {
    if (initialCourseCode) {
      const match = enrolledItems.find(
        (item) => item.code === String(initialCourseCode).toUpperCase()
      );
      if (match) {
        setSelectedId(match.subject.id);
        setMobileView('detail');
      }
    }
  }, [initialCourseCode, enrolledItems]);

  const activeItem = useMemo(() => {
    return (
      enrolledItems.find((item) => item.subject.id === selectedId) ||
      enrolledItems[0] ||
      null
    );
  }, [enrolledItems, selectedId]);

  const enrolledCodesSet = useMemo(
    () => new Set(subjects.map((s) => String(s.code || '').toUpperCase())),
    [subjects]
  );

  const unenrolledSchemeCourses = useMemo(() => {
    const sq = schemeSearch.trim().toLowerCase();
    return PIET_COURSES.filter((c) => !enrolledCodesSet.has(c.code.toUpperCase())).filter(
      (c) =>
        !sq ||
        c.code.toLowerCase().includes(sq) ||
        c.name.toLowerCase().includes(sq)
    );
  }, [enrolledCodesSet, schemeSearch]);

  async function handleAddSchemeCourse(course) {
    if (!onCreateSubject || addingSubject) return;
    setAddingSubject(true);
    try {
      await onCreateSubject({
        code: course.code,
        name: course.name,
        credits: course.credits,
        type: course.type,
        attended_classes: 0,
        total_classes: 0,
        target_percentage: 75,
      });
      setStatusMessage(`Added ${course.code} — ${course.name}.`);
    } finally {
      setAddingSubject(false);
    }
  }

  async function handleCreateCustom(e) {
    e.preventDefault();
    if (!onCreateSubject || !customCode.trim() || !customName.trim() || addingSubject) return;
    setAddingSubject(true);
    try {
      await onCreateSubject({
        code: customCode.trim().toUpperCase(),
        name: customName.trim(),
        credits: Math.max(0, parseFloat(customCredits) || 0),
        type: customType,
        attended_classes: 0,
        total_classes: 0,
        target_percentage: 75,
      });
      setStatusMessage(`Added ${customCode.trim().toUpperCase()} — ${customName.trim()}.`);
      setCustomCode('');
      setCustomName('');
      setCustomCredits('3');
      setCustomType('Theory');
      setAddModalOpen(false);
    } finally {
      setAddingSubject(false);
    }
  }

  async function handleRemoveSubject(item) {
    if (!onDeleteSubject) return;
    await onDeleteSubject(item.subject.id);
    setConfirmRemoveId('');
    setStatusMessage(`Removed ${item.code} from your enrolled subjects.`);
    if (selectedId === item.subject.id) {
      setSelectedId('');
    }
  }

  async function handleApplyPreset(presetKey) {
    const preset = SEMESTER_PRESETS[presetKey];
    const courses = getPresetCourses(presetKey);
    if (!preset || !courses.length || !onLoadSemesterPreset) return;
    setLoadingPresetKey(presetKey);
    setStatusMessage('');
    try {
      const count = await onLoadSemesterPreset(courses, preset.label);
      setStatusMessage(`Loaded ${preset.label} (${count} courses).`);
      setAddModalOpen(false);
    } finally {
      setLoadingPresetKey('');
    }
  }

  const totalCredits = useMemo(
    () =>
      enrolledItems.reduce((sum, item) => sum + (item.isNonCredit ? 0 : item.credits), 0),
    [enrolledItems]
  );

  const totalUnits = enrolledItems.reduce((sum, item) => sum + item.syllabus.length, 0);
  const completedUnits = enrolledItems.reduce(
    (sum, item) =>
      sum +
      item.syllabus.filter((u) => Boolean(checkedUnits[`${item.code}:${u.id}`])).length,
    0
  );
  const overallPct = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;

  const activeUnits = activeItem?.syllabus || [];
  const activeDoneCount = activeItem
    ? activeUnits.filter((u) => Boolean(checkedUnits[`${activeItem.code}:${u.id}`])).length
    : 0;
  const activePct = activeUnits.length > 0 ? Math.round((activeDoneCount / activeUnits.length) * 100) : 0;
  const activeScheme = activeItem
    ? EXAM_SCHEMES[activeItem.type === 'Lab' ? 'Lab' : 'Theory']
    : null;

  const inputCls =
    'w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-zinc-500 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:focus:border-zinc-400';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-balance text-lg font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Syllabus
          </h1>
          <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Enrolled subjects and unit progress tracker
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSchemeSearch('');
            setAddModalOpen(true);
          }}
          className="ui-transition inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span>Add Subject</span>
        </button>
      </div>

      {statusMessage ? (
        <div className="obsidian-card flex items-center justify-between gap-2 px-4 py-2.5 text-xs text-[#18181B] dark:text-[#F4F4F5]">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            aria-label="Dismiss"
            className="text-[#71717A] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        </div>
      ) : null}

      {/* 4-Card Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
        <div className="obsidian-card p-5">
          <p className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
            Enrolled Credits
          </p>
          <p className="tabular-nums mt-2 text-2xl font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            {totalCredits}
          </p>
        </div>
        <div className="obsidian-card p-5">
          <p className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
            Syllabus Completed
          </p>
          <p className="tabular-nums mt-2 text-2xl font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            {overallPct}%
          </p>
        </div>
        <div className="obsidian-card p-5">
          <p className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
            Enrolled Subjects
          </p>
          <p className="tabular-nums mt-2 text-2xl font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            {enrolledItems.length}
          </p>
        </div>
        <div className="obsidian-card p-5">
          <p className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
            Active Scheme Cycle
          </p>
          <p className="mt-2 truncate text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
            {activeCycleLabel}
          </p>
        </div>
      </div>

      {/* Master-Detail 2-Column Layout (Drill-down on < 768px) */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
        {/* Left Column: Enrolled Subjects Only */}
        <section
          className={`obsidian-card flex-col overflow-hidden md:col-span-5 md:flex ${
            mobileView === 'list' ? 'flex' : 'hidden'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3.5 dark:border-white/[0.06]">
            <h2 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
              Enrolled Subjects ({enrolledItems.length})
            </h2>
          </div>

          <div className="divide-y divide-[#E5E7EB] overflow-y-auto md:max-h-[540px] dark:divide-white/[0.06]">
            {enrolledItems.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                  No enrolled subjects yet.
                </p>
                <button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="mt-3 inline-flex items-center gap-1 rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-950"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Add Subject</span>
                </button>
              </div>
            ) : (
              enrolledItems.map((item) => {
                const units = item.syllabus;
                const done = units.filter((u) => Boolean(checkedUnits[`${item.code}:${u.id}`])).length;
                const pct = units.length > 0 ? Math.round((done / units.length) * 100) : 0;
                const isSelected = activeItem?.subject.id === item.subject.id;
                const isConfirming = confirmRemoveId === item.subject.id;

                return (
                  <div
                    key={item.subject.id}
                    className={`ui-transition flex items-start justify-between gap-2 px-5 py-3.5 md:py-3 ${
                      isSelected
                        ? 'bg-zinc-100 dark:bg-white/[0.06]'
                        : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(item.subject.id);
                        setMobileView('detail');
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                          {item.code}
                        </span>
                        <span className="tabular-nums text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                          {item.type}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                        {item.name}
                      </p>
                      <div className="mt-2 flex items-center gap-2.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-zinc-800/85 dark:bg-zinc-200/85"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="tabular-nums text-[11px] text-[#71717A]">
                          {units.length > 0 ? `${done}/${units.length}` : 'Custom'}
                        </span>
                      </div>
                    </button>

                    <div className="shrink-0 pt-0.5">
                      {isConfirming ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleRemoveSubject(item)}
                            className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-medium text-white"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId('')}
                            className="rounded-lg border border-[#E5E7EB] p-1 text-[#71717A] dark:border-white/[0.08]"
                            aria-label="Cancel removal"
                          >
                            <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(item.subject.id)}
                          aria-label={`Remove ${item.code}`}
                          title="Remove subject"
                          className="rounded-lg p-1.5 text-[#71717A] hover:bg-rose-500/10 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Column: Active Subject Syllabus Detail */}
        <section
          className={`obsidian-card p-5 sm:p-6 md:col-span-7 md:block ${
            mobileView === 'detail' ? 'block' : 'hidden'
          }`}
        >
          {/* Mobile sticky back button */}
          <div className="sticky top-14 z-10 -mx-5 -mt-5 mb-4 border-b border-[#E5E7EB] bg-white/95 px-5 py-3 backdrop-blur md:hidden dark:border-white/[0.06] dark:bg-[#121215]/95">
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className="ui-transition inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]"
            >
              <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Back to Courses</span>
            </button>
          </div>
          {!activeItem ? (
            <p className="py-12 text-center text-xs text-[#71717A]">
              Select an enrolled subject to inspect its syllabus units.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-[#E5E7EB] pb-4 dark:border-white/[0.06]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="obsidian-elevated px-2.5 py-0.5 text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                      {activeItem.code}
                    </span>
                    <span className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                      {activeItem.type}
                    </span>
                  </div>
                  <span className="tabular-nums text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                    {activeUnits.length > 0
                      ? `${activeDoneCount}/${activeUnits.length} (${activePct}%)`
                      : 'No unit checklist'}
                  </span>
                </div>

                <h2 className="mt-2.5 text-base font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                  {activeItem.name}
                </h2>

                {activeScheme && !activeItem.isNonCredit ? (
                  <p className="mt-1 tabular-nums text-xs text-[#71717A] dark:text-[#A1A1AA]">
                    {activeItem.iaMax} IA ({activeScheme.components.slice(0, 3).map((c) => `${c.key} ${c.max}`).join(', ')}) | {activeItem.eteMax} ETE
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                    Non-Credit Course
                  </p>
                )}

                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-zinc-800/85 ui-transition dark:bg-zinc-200/85"
                    style={{ width: `${activePct}%` }}
                  />
                </div>
              </div>

              {activeUnits.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
                  This custom subject does not have pre-loaded PIET scheme units.
                </p>
              ) : (
                <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
                  {activeUnits.map((unit) => {
                    const checked = Boolean(checkedUnits[`${activeItem.code}:${unit.id}`]);
                    return (
                      <button
                        key={unit.id}
                        type="button"
                        onClick={() => onToggleUnit?.(activeItem.code, unit.id)}
                        className={`ui-transition flex w-full items-start gap-3 rounded-xl border p-3.5 text-left ${
                          checked
                            ? 'border-[#E5E7EB] bg-zinc-50/70 dark:border-white/[0.06] dark:bg-[#18181B]/60'
                            : 'border-[#E5E7EB] bg-[#FAFAFA] hover:border-zinc-400 dark:border-white/[0.06] dark:bg-[#18181B] dark:hover:border-white/[0.14]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-md border ${
                            checked
                              ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                              : 'border-[#D4D4D8] dark:border-zinc-600'
                          }`}
                        >
                          {checked ? <Check className="h-3 w-3" strokeWidth={2.25} /> : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <span
                            className={`block text-xs font-medium ${
                              checked
                                ? 'text-[#71717A] line-through dark:text-[#A1A1AA]'
                                : 'text-[#18181B] dark:text-[#F4F4F5]'
                            }`}
                          >
                            {unit.title}
                          </span>
                          <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                            {unit.topics}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* + Add Subject Modal */}
      <ModalDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Subject to Syllabus"
        subtitle="Enroll in a PIET 2026–27 course, load a semester cycle, or add a custom course."
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#E5E7EB] bg-zinc-100 p-1 dark:border-white/[0.06] dark:bg-[#18181B]">
            <button
              type="button"
              onClick={() => setAddTab('scheme')}
              className={`rounded-lg py-1.5 text-xs font-medium ${
                addTab === 'scheme'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-[#71717A] dark:text-[#A1A1AA]'
              }`}
            >
              From PIET Scheme
            </button>
            <button
              type="button"
              onClick={() => setAddTab('custom')}
              className={`rounded-lg py-1.5 text-xs font-medium ${
                addTab === 'custom'
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-[#71717A] dark:text-[#A1A1AA]'
              }`}
            >
              Custom Subject
            </button>
          </div>

          {addTab === 'scheme' ? (
            <div className="space-y-3">
              {/* Quick Preset Loaders */}
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(SEMESTER_PRESETS).map(([key, preset]) => (
                  <button
                    key={key}
                    type="button"
                    disabled={Boolean(loadingPresetKey)}
                    onClick={() => handleApplyPreset(key)}
                    className="ui-transition inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1 text-[11px] font-medium text-[#18181B] hover:bg-zinc-100 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:bg-white/[0.08]"
                  >
                    <Download className="h-3 w-3 text-[#71717A] dark:text-[#A1A1AA]" strokeWidth={1.5} />
                    <span>{loadingPresetKey === key ? 'Loading...' : preset.label}</span>
                  </button>
                ))}
              </div>

              <input
                type="text"
                value={schemeSearch}
                onChange={(e) => setSchemeSearch(e.target.value)}
                placeholder="Search un-enrolled PIET course by code or name..."
                className={inputCls}
              />

              <div className="max-h-64 divide-y divide-[#E5E7EB] overflow-y-auto rounded-xl border border-[#E5E7EB] dark:divide-white/[0.06] dark:border-white/[0.06]">
                {unenrolledSchemeCourses.length === 0 ? (
                  <p className="p-4 text-center text-xs text-[#71717A]">
                    All matching PIET scheme courses are already enrolled.
                  </p>
                ) : (
                  unenrolledSchemeCourses.map((c) => (
                    <div
                      key={c.code}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                            {c.code}
                          </span>
                          <span className="text-[11px] text-[#71717A]">{c.type}</span>
                        </div>
                        <p className="truncate text-xs text-[#71717A] dark:text-[#A1A1AA]">
                          {c.name}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={addingSubject}
                        onClick={() => handleAddSchemeCourse(c)}
                        className="shrink-0 rounded-full bg-zinc-900 px-3 py-1 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                      >
                        Add
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleCreateCustom} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                    Course Code
                  </label>
                  <input
                    type="text"
                    required
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    placeholder="CS301"
                    className={inputCls + ' uppercase'}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                    Type
                  </label>
                  <select
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value)}
                    className={inputCls}
                  >
                    <option value="Theory">Theory</option>
                    <option value="Lab">Lab</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  Course Name
                </label>
                <input
                  type="text"
                  required
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Discrete Mathematics"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
                  Credits (for SGPA weighting)
                </label>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step="0.5"
                  value={customCredits}
                  onChange={(e) => setCustomCredits(e.target.value)}
                  className={inputCls + ' tabular-nums'}
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-full border border-[#E5E7EB] px-3.5 py-1.5 text-xs font-medium text-[#71717A] dark:border-white/[0.08]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingSubject}
                  className="rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  {addingSubject ? 'Saving...' : 'Create Subject'}
                </button>
              </div>
            </form>
          )}
        </div>
      </ModalDialog>
    </div>
  );
}
