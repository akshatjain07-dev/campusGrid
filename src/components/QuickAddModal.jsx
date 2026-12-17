import React, { useEffect, useState } from 'react';
import { ModalDialog } from './ModalDialog';
import { EXAM_TYPES, getMaxMarksForExam } from '../lib/academics';
import { todayIsoDate } from '../lib/temporal';

export function QuickAddModal({
  open,
  onClose,
  initialKind = 'deadline',
  subjects = [],
  onCreateDeadline,
  onCreateStudyLog,
  onCreateMark,
  onCreateSubject,
}) {
  const [kind, setKind] = useState(initialKind);

  // Deadline state
  const [dlTitle, setDlTitle] = useState('');
  const [dlSubjectId, setDlSubjectId] = useState('');
  const [dlType, setDlType] = useState('Assignment');
  const [dlDue, setDlDue] = useState('');
  const [dlPriority, setDlPriority] = useState('Medium');

  // Study Log state
  const [slSubjectId, setSlSubjectId] = useState('');
  const [slMinutes, setSlMinutes] = useState('45');
  const [slDate, setSlDate] = useState(todayIsoDate());
  const [slNotes, setSlNotes] = useState('');

  // Mark state
  const [mkSubjectId, setMkSubjectId] = useState('');
  const [mkType, setMkType] = useState('Mid-Term 1');
  const [mkScore, setMkScore] = useState('');
  const [mkMax, setMkMax] = useState('30');

  // Subject state
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subCredits, setSubCredits] = useState('3');
  const [subType, setSubType] = useState('Theory');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setKind(initialKind);
      setError('');
      setSlDate(todayIsoDate());
      const defaultDue = new Date(Date.now() + 24 * 3_600_000);
      const pad = (n) => String(n).padStart(2, '0');
      setDlDue(
        `${defaultDue.getFullYear()}-${pad(defaultDue.getMonth() + 1)}-${pad(defaultDue.getDate())}T${pad(defaultDue.getHours())}:00`
      );
      if (subjects.length > 0) {
        const defaultSub = subjects.find((s) => s.id === mkSubjectId) || subjects[0];
        setDlSubjectId((prev) => prev || subjects[0].id);
        setSlSubjectId((prev) => prev || subjects[0].id);
        setMkSubjectId((prev) => prev || subjects[0].id);
        setMkMax(String(getMaxMarksForExam(defaultSub, mkType)));
      }
    }
  }, [open, initialKind, subjects]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const sub = subjects.find((s) => s.id === mkSubjectId) || subjects[0];
    if (sub) {
      setMkMax(String(getMaxMarksForExam(sub, mkType)));
    }
  }, [mkSubjectId, mkType, subjects]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (kind === 'deadline') {
        if (!dlTitle.trim()) throw new Error('Enter a deadline title.');
        await onCreateDeadline({
          title: dlTitle.trim(),
          subject_id: dlSubjectId || null,
          type: dlType,
          due_date: new Date(dlDue).toISOString(),
          priority: dlPriority,
          status: 'Pending',
        });
        setDlTitle('');
      } else if (kind === 'study') {
        const mins = parseInt(slMinutes, 10);
        if (!mins || mins <= 0) throw new Error('Duration must be greater than 0 minutes.');
        await onCreateStudyLog({
          subject_id: slSubjectId || null,
          duration_minutes: mins,
          date: slDate,
          notes: slNotes.trim() || null,
        });
        setSlNotes('');
      } else if (kind === 'mark') {
        if (!mkSubjectId) throw new Error('Select a subject first.');
        const score = parseFloat(mkScore);
        const max = parseFloat(mkMax);
        if (Number.isNaN(score) || Number.isNaN(max) || max <= 0 || score < 0 || score > max) {
          throw new Error('Score must be between 0 and max score.');
        }
        await onCreateMark({
          subject_id: mkSubjectId,
          exam_type: mkType,
          score,
          max_score: max,
        });
        setMkScore('');
      } else if (kind === 'subject') {
        if (!subName.trim() || !subCode.trim()) throw new Error('Subject name and code are required.');
        await onCreateSubject({
          name: subName.trim(),
          code: subCode.trim().toUpperCase(),
          credits: parseFloat(subCredits) || 3,
          type: subType,
          attended_classes: 0,
          total_classes: 0,
          target_percentage: 75,
        });
        setSubName('');
        setSubCode('');
      }
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to save entry.');
    } finally {
      setSubmitting(false);
    }
  }

  const inputCls =
    'w-full rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#18181B] outline-none focus:border-zinc-400 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:focus:border-white/20';
  const labelCls = 'mb-1 block text-[11px] font-medium text-[#71717A] dark:text-[#A1A1AA]';

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Quick Entry"
      subtitle="Log an academic record directly to your workspace."
      maxWidthClass="max-w-md"
    >
      <div className="mb-3.5 grid grid-cols-4 gap-1 rounded-xl border border-[#E5E7EB] bg-[#FAFAFA] p-1 dark:border-white/[0.06] dark:bg-[#18181B]">
        {[
          { id: 'deadline', label: 'Deadline' },
          { id: 'study', label: 'Study' },
          { id: 'mark', label: 'Mark' },
          { id: 'subject', label: 'Subject' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setKind(tab.id);
              setError('');
            }}
            className={`ui-transition rounded-lg px-2 py-1.5 text-[11px] font-medium ${
              kind === tab.id
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="mb-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-500 dark:text-rose-400">
          {error}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-3">
        {kind === 'deadline' ? (
          <>
            <div>
              <label className={labelCls}>Task Title</label>
              <input
                type="text"
                autoFocus
                required
                value={dlTitle}
                onChange={(e) => setDlTitle(e.target.value)}
                placeholder="CS201 Binary Tree Lab Report"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Course</label>
                <select
                  value={dlSubjectId}
                  onChange={(e) => setDlSubjectId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">General</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Category</label>
                <select value={dlType} onChange={(e) => setDlType(e.target.value)} className={inputCls}>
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
                <label className={labelCls}>Due Date &amp; Time</label>
                <input
                  type="datetime-local"
                  required
                  value={dlDue}
                  onChange={(e) => setDlDue(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Priority</label>
                <select value={dlPriority} onChange={(e) => setDlPriority(e.target.value)} className={inputCls}>
                  <option>High</option>
                  <option>Medium</option>
                  <option>Low</option>
                </select>
              </div>
            </div>
          </>
        ) : null}

        {kind === 'study' ? (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Course</label>
                <select value={slSubjectId} onChange={(e) => setSlSubjectId(e.target.value)} className={inputCls}>
                  <option value="">General Study</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Duration (minutes)</label>
                <input
                  type="number"
                  min={1}
                  max={720}
                  required
                  autoFocus
                  value={slMinutes}
                  onChange={(e) => setSlMinutes(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
            </div>
            <div>
              <label className={labelCls}>Date</label>
              <input
                type="date"
                required
                value={slDate}
                onChange={(e) => setSlDate(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className={labelCls}>Session Notes</label>
              <input
                type="text"
                value={slNotes}
                onChange={(e) => setSlNotes(e.target.value)}
                placeholder="AVL tree rotations and practice problems"
                className={inputCls}
              />
            </div>
          </>
        ) : null}

        {kind === 'mark' ? (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Course</label>
                <select value={mkSubjectId} onChange={(e) => setMkSubjectId(e.target.value)} className={inputCls}>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Assessment</label>
                <select value={mkType} onChange={(e) => setMkType(e.target.value)} className={inputCls}>
                  {EXAM_TYPES.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className={labelCls}>Score Obtained</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  required
                  autoFocus
                  value={mkScore}
                  onChange={(e) => setMkScore(e.target.value)}
                  placeholder="26"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Max Score</label>
                <input
                  type="number"
                  step="0.5"
                  min={1}
                  required
                  value={mkMax}
                  onChange={(e) => setMkMax(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
            </div>
          </>
        ) : null}

        {kind === 'subject' ? (
          <>
            <div>
              <label className={labelCls}>Course Title</label>
              <input
                type="text"
                required
                autoFocus
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="Data Structures & Algorithms"
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className={labelCls}>Code</label>
                <input
                  type="text"
                  required
                  value={subCode}
                  onChange={(e) => setSubCode(e.target.value)}
                  placeholder="CS201"
                  className={`${inputCls} font-mono uppercase`}
                />
              </div>
              <div>
                <label className={labelCls}>Credits</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  max={10}
                  required
                  value={subCredits}
                  onChange={(e) => setSubCredits(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Type</label>
                <select value={subType} onChange={(e) => setSubType(e.target.value)} className={inputCls}>
                  <option>Theory</option>
                  <option>Lab</option>
                  <option>Elective</option>
                  <option>Project</option>
                </select>
              </div>
            </div>
          </>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="ui-transition rounded-full border border-[#E5E7EB] px-4 py-1.5 text-xs font-medium text-[#71717A] hover:bg-zinc-100 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="ui-transition rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            {submitting ? 'Saving...' : 'Save Entry'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
