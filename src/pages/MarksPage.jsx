import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Check } from 'lucide-react';
import {
  DEFAULT_EXAM_WEIGHTS,
  calcCourseIAObtained,
  calcOverallSGPA,
  calcSubjectPerformance,
  getCourseExamScheme,
  getMaxMarksForExam,
} from '../lib/academics';
import { calculateRequiredETE } from '../data/pietScheme2026';

const GRADE_TARGETS = [
  { key: 'O', label: 'O (90%)', pct: 90 },
  { key: 'A+', label: 'A+ (80%)', pct: 80 },
  { key: 'A', label: 'A (70%)', pct: 70 },
  { key: 'Pass', label: 'Pass (40%)', pct: 40 },
];

export function MarksPage({
  subjects,
  marks,
  examWeights = DEFAULT_EXAM_WEIGHTS,
  searchQuery,
  onCreateMark,
  onUpdateMark,
  onDeleteMark,
}) {
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [examType, setExamType] = useState('Mid-Term 1');
  const [score, setScore] = useState('');
  const [maxScore, setMaxScore] = useState(() =>
    String(getMaxMarksForExam(subjects[0], 'Mid-Term 1'))
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Per-card target grade selection { [subjectId]: targetPct }
  const [cardTargets, setCardTargets] = useState({});

  const effectiveSubjectId =
    subjects.some((s) => s.id === subjectId) ? subjectId : subjects[0]?.id || '';

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === effectiveSubjectId) || null,
    [subjects, effectiveSubjectId]
  );

  const selectedScheme = useMemo(
    () => getCourseExamScheme(selectedSubject),
    [selectedSubject]
  );

  const schemeMaxForSelection = useMemo(
    () => getMaxMarksForExam(selectedSubject, examType),
    [selectedSubject, examType]
  );

  useEffect(() => {
    setMaxScore(String(schemeMaxForSelection));
    setError('');
  }, [schemeMaxForSelection]);

  const existingMatch = useMemo(
    () => marks.find((m) => m.subject_id === effectiveSubjectId && m.exam_type === examType) || null,
    [marks, effectiveSubjectId, examType]
  );

  const q = searchQuery.trim().toLowerCase();
  const filteredSubjects = useMemo(() => {
    if (!q) return subjects;
    return subjects.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }, [subjects, q]);

  const sgpaSummary = useMemo(
    () => calcOverallSGPA(subjects, marks, examWeights),
    [subjects, marks, examWeights]
  );

  function handleChipClick(mark) {
    setSubjectId(mark.subject_id);
    setExamType(mark.exam_type);
    setScore(String(mark.score));
    const sub = subjects.find((s) => s.id === mark.subject_id);
    setMaxScore(String(getMaxMarksForExam(sub, mark.exam_type)));
    setError('');
  }

  function handleScoreChange(val) {
    setScore(val);
    if (val === '') {
      setError('');
      return;
    }
    const s = parseFloat(val);
    if (s < 0) {
      setError('Score cannot be negative.');
    } else if (s > schemeMaxForSelection) {
      setError(`Max allowed is ${schemeMaxForSelection} (${selectedScheme.resolvedType}).`);
    } else {
      setError('');
    }
  }

  async function handleSubmitScore(e) {
    e.preventDefault();
    setError('');
    if (!effectiveSubjectId) {
      setError('Add a course before logging marks.');
      return;
    }
    const s = parseFloat(score);
    const m = schemeMaxForSelection;
    if (Number.isNaN(s) || s < 0 || s > m) {
      setError(`Enter a score between 0 and ${m}.`);
      return;
    }

    setSaving(true);
    try {
      if (existingMatch && onUpdateMark) {
        await onUpdateMark(existingMatch.id, { score: s, max_score: m });
      } else {
        await onCreateMark({
          subject_id: effectiveSubjectId,
          exam_type: examType,
          score: s,
          max_score: m,
        });
      }
      setScore('');
    } catch (err) {
      setError(err?.message || 'Unable to save score.');
    } finally {
      setSaving(false);
    }
  }

  const labelCls = 'mb-1.5 block text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]';

  return (
    <div className="space-y-5">
      {/* Header + Live SGPA Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Marks &amp; SGPA
          </h1>
          <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
            PIET 2026–27 assessment limits (Theory 16/16/8 + 60 · Lab 24/24/12 + 40) &amp; ETE target calculator.
          </p>
        </div>

        <div className="obsidian-card flex items-center gap-3 px-4 py-2">
          <span className="text-xs font-medium text-[#71717A] dark:text-[#A1A1AA]">
            SGPA
          </span>
          <span className="tabular-nums text-lg font-semibold text-[#18181B] dark:text-[#F4F4F5]">
            {sgpaSummary.sgpa.toFixed(2)}
            <span className="ml-1 text-xs font-normal text-[#71717A]">/ 10</span>
          </span>
        </div>
      </div>

      {/* Single-Row Log Score Bar (2-col mobile grid) */}
      <form onSubmit={handleSubmitScore} className="obsidian-card p-5">
        <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-12">
          <div className="col-span-2 lg:col-span-4">
            <label htmlFor="marks-course" className={labelCls}>
              Course
            </label>
            <select
              id="marks-course"
              value={effectiveSubjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-zinc-400 lg:py-1.5 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5]"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 lg:col-span-3">
            <label htmlFor="marks-exam" className={labelCls}>
              Exam (MTE1/MTE2/MTE3/ETE)
            </label>
            <select
              id="marks-exam"
              value={examType}
              onChange={(e) => setExamType(e.target.value)}
              className="w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-zinc-400 lg:py-1.5 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5]"
            >
              {selectedScheme.components.map((comp) => (
                <option key={comp.examType} value={comp.examType}>
                  {comp.key} — {comp.label} ({comp.max})
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-1 lg:col-span-2">
            <label htmlFor="marks-score" className={labelCls}>
              Score
            </label>
            <input
              id="marks-score"
              type="number"
              step="0.5"
              min={0}
              max={schemeMaxForSelection}
              required
              value={score}
              onChange={(e) => handleScoreChange(e.target.value)}
              placeholder={`0–${schemeMaxForSelection}`}
              className="tabular-nums w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-zinc-400 lg:py-1.5 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5]"
            />
          </div>

          <div className="col-span-1 lg:col-span-1">
            <label htmlFor="marks-max" className={labelCls}>
              Max
            </label>
            <input
              id="marks-max"
              type="number"
              readOnly
              value={maxScore}
              className="tabular-nums w-full cursor-not-allowed rounded-xl border border-[#E5E7EB] bg-zinc-50 px-2 py-2 text-center text-xs text-[#71717A] lg:py-1.5 dark:border-white/[0.06] dark:bg-[#09090B] dark:text-[#A1A1AA]"
            />
          </div>

          <div className="col-span-2 lg:col-span-2">
            <button
              type="submit"
              disabled={saving || subjects.length === 0 || Boolean(error)}
              className="ui-transition inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full bg-zinc-900 px-3 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 lg:h-[34px] lg:min-h-0 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              {existingMatch ? <Check className="h-3.5 w-3.5" strokeWidth={2} /> : <Plus className="h-3.5 w-3.5" strokeWidth={2} />}
              <span>{saving ? 'Saving...' : existingMatch ? 'Update' : '+ Add'}</span>
            </button>
          </div>
        </div>

        {error ? <p className="mt-2 text-xs text-rose-500 dark:text-rose-400">{error}</p> : null}
      </form>

      {/* 2x2 Grid of Course Grade Cards */}
      {filteredSubjects.length === 0 ? (
        <div className="obsidian-card p-8 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
          No courses found. Add a course or load a PIET preset from Syllabus.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredSubjects.map((sub) => {
            const subMarks = marks.filter((m) => m.subject_id === sub.id);
            const perf = calcSubjectPerformance(subMarks, examWeights);
            const scheme = getCourseExamScheme(sub);
            const ia = calcCourseIAObtained(sub, subMarks);
            const targetPct = cardTargets[sub.id] ?? 80;
            const forecast = calculateRequiredETE(scheme.resolvedType, ia.iaObtained, targetPct);
            const iaBarPct = ia.iaMax > 0 ? Math.min(100, (ia.iaObtained / ia.iaMax) * 100) : 0;

            return (
              <section key={sub.id} className="obsidian-card flex flex-col justify-between gap-4 p-5 sm:p-6">
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="obsidian-elevated px-2 py-0.5 text-[11px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                          {sub.code}
                        </span>
                        <span className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                          {scheme.resolvedType}
                        </span>
                      </div>
                      <h2 className="mt-1.5 truncate text-sm font-medium text-[#18181B] dark:text-[#F4F4F5]">
                        {sub.name}
                      </h2>
                    </div>

                    {perf.gradePoint !== null && !scheme.isNonCredit ? (
                      <span className="tabular-nums shrink-0 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-semibold text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5]">
                        {perf.letter} ({perf.gradePoint})
                      </span>
                    ) : null}
                  </div>

                  {/* Clickable Assessment Chips */}
                  <div className="mt-3.5 flex flex-wrap gap-1.5">
                    {scheme.components.map((comp) => {
                      const entry = subMarks.find((m) => m.exam_type === comp.examType);
                      const isSelected =
                        effectiveSubjectId === sub.id && examType === comp.examType;

                      if (!entry) {
                        return (
                          <button
                            key={comp.key}
                            type="button"
                            onClick={() => {
                              setSubjectId(sub.id);
                              setExamType(comp.examType);
                              setScore('');
                              setError('');
                            }}
                            className={`rounded-full border border-dashed px-2.5 py-1 text-[11px] ${
                              isSelected
                                ? 'border-zinc-900 text-zinc-900 dark:border-zinc-200 dark:text-zinc-100'
                                : 'border-[#E5E7EB] text-[#71717A] hover:border-zinc-400 dark:border-white/[0.1] dark:text-[#A1A1AA]'
                            }`}
                          >
                            + {comp.key}
                          </button>
                        );
                      }

                      return (
                        <span
                          key={entry.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleChipClick(entry)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleChipClick(entry);
                            }
                          }}
                          title="Click to edit score"
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                            isSelected
                              ? 'border-zinc-900 bg-zinc-100 text-zinc-950 dark:border-zinc-200 dark:bg-white/[0.08] dark:text-zinc-100'
                              : 'border-[#E5E7EB] bg-[#FAFAFA] dark:border-white/[0.06] dark:bg-[#18181B]'
                          }`}
                        >
                          <span className="text-[#71717A] dark:text-[#A1A1AA]">{comp.key}:</span>
                          <span className="tabular-nums font-medium text-[#18181B] dark:text-[#F4F4F5]">
                            {entry.score}/{entry.max_score}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteMark(entry.id);
                            }}
                            aria-label={`Delete ${comp.key}`}
                            className="text-[#71717A] hover:text-rose-500"
                          >
                            <Trash2 className="h-3 w-3" strokeWidth={1.5} />
                          </button>
                        </span>
                      );
                    })}
                  </div>

                  {/* IA Progress Bar */}
                  {!scheme.isNonCredit ? (
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#71717A] dark:text-[#A1A1AA]">IA Total</span>
                        <span className="tabular-nums font-medium text-[#18181B] dark:text-[#F4F4F5]">
                          {ia.iaObtained} / {ia.iaMax}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-zinc-800 ui-transition dark:bg-zinc-200/85"
                          style={{ width: `${iaBarPct}%` }}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* Target Grade Pills + Required ETE Readout */}
                {!scheme.isNonCredit ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3 dark:border-white/[0.06]">
                    <div className="flex items-center gap-1">
                      {GRADE_TARGETS.map((g) => (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => setCardTargets((prev) => ({ ...prev, [sub.id]: g.pct }))}
                          className={`ui-transition rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            targetPct === g.pct
                              ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white/15 dark:bg-white/[0.1] dark:text-zinc-100'
                              : 'border-[#E5E7EB] text-[#71717A] dark:border-white/[0.06] dark:text-[#A1A1AA]'
                          }`}
                        >
                          {g.key}
                        </button>
                      ))}
                    </div>

                    <span
                      className={`tabular-nums text-xs font-medium ${
                        forecast.needed === 0 || forecast.achievable
                          ? 'text-[#18181B] dark:text-zinc-200'
                          : 'text-rose-500 dark:text-rose-400'
                      }`}
                    >
                      {forecast.needed === 0
                        ? 'Target Achieved'
                        : forecast.achievable
                          ? `Need ${forecast.needed}/${forecast.eteMax} in ETE`
                          : `Not achievable (>${forecast.eteMax})`}
                    </span>
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
