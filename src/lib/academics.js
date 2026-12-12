// Academic calculations: Attendance targets, 10-point SGPA, PIET Scheme marks, and ERP table parsing.
import { EXAM_SCHEMES, PIET_COURSES, lookupCourseByCode } from '../data/pietScheme2026';

export const EXAM_TYPES = ['Mid-Term 1', 'Mid-Term 2', 'Internal', 'End-Sem'];

export const TCS_BANNER_REGEX = /B\.?\s*Tech|No\s*Shift|Semester\s*\d|PIET20\d{2}/i;
export const TUTOR_ROW_REGEX = /TUTOR\s*ATTENDANCE|TUTOR001|TUTORATT/i;
export const OFFICIAL_COURSE_CODE_REGEX = /(26[12][A-Z]{2}\d-\d{2}|CRT\d{3}|VAC-[A-Z]+)/i;
const BROKEN_PREFIX_CODE_REGEX = /^(ENGINEER|PROGRAMM|EMPLOYAB|BASICMEC|DESIGNTH|COMMUNIC|LANGUAG|COMPUTER|ADVANCED|INNOVATI|HUMANVAL|COURSE|ERP)$/i;

export function isAggregateBannerRow(rowOrText) {
  if (!rowOrText) return false;
  if (typeof rowOrText === 'string') {
    return TCS_BANNER_REGEX.test(rowOrText) || TUTOR_ROW_REGEX.test(rowOrText);
  }
  return (
    TCS_BANNER_REGEX.test(String(rowOrText.code || '')) ||
    TCS_BANNER_REGEX.test(String(rowOrText.name || '')) ||
    TUTOR_ROW_REGEX.test(String(rowOrText.code || '')) ||
    TUTOR_ROW_REGEX.test(String(rowOrText.name || ''))
  );
}

export function extractOfficialCourseCode(text = '') {
  const match = String(text).match(OFFICIAL_COURSE_CODE_REGEX);
  return match ? match[1].toUpperCase() : '';
}

function normalizeTitleKey(str = '') {
  return String(str)
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\bpractical\b/g, ' lab ')
    .replace(/[^a-z0-9]/g, '');
}

export function lookupCourseByName(rawName = '', preferredSemester = 1) {
  const cleaned = String(rawName || '').replace(OFFICIAL_COURSE_CODE_REGEX, '').trim();
  const key = normalizeTitleKey(cleaned);
  if (!key || key.length < 3) return null;

  const matches = PIET_COURSES.filter((c) => {
    const ck = normalizeTitleKey(c.name);
    return ck === key || (key.length >= 6 && (ck.includes(key) || key.includes(ck)));
  });
  if (matches.length === 0) return null;

  return (
    matches.find((c) => c.semester === preferredSemester) ||
    matches.find((c) => c.semester === 0) ||
    matches[0]
  );
}

export function resolveTcsCourseIdentity({ code = '', name = '', type = 'Theory', preferredSemester = 1 }) {
  const rawCode = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
  let rawName = String(name || '').trim();

  // Extract glued official course code from rawName or rawCode first
  const gluedCode = extractOfficialCourseCode(rawName) || extractOfficialCourseCode(rawCode);
  if (gluedCode) {
    rawName = rawName
      .replace(new RegExp(gluedCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), '')
      .replace(/^[\s\-:|()_]+|[\s\-:|()_]+$/g, '')
      .trim();
  }

  let official = gluedCode ? lookupCourseByCode(gluedCode) : null;
  if (!official && rawCode && !BROKEN_PREFIX_CODE_REGEX.test(rawCode)) {
    official = lookupCourseByCode(rawCode);
  }
  if (!official && rawName) {
    official = lookupCourseByName(rawName, preferredSemester);
  }

  const resolvedCode =
    official?.code ||
    gluedCode ||
    (!BROKEN_PREFIX_CODE_REGEX.test(rawCode) ? rawCode : '');

  const resolvedName = official?.name || rawName || resolvedCode || 'Course';
  const resolvedType =
    official?.type ||
    (/\b(?:practical|lab)\b/i.test(`${rawName} ${type}`) ? 'Lab' : type === 'Lab' ? 'Lab' : 'Theory');

  return {
    code: resolvedCode,
    name: resolvedName,
    type: resolvedType,
    credits: official ? official.credits : undefined,
    weeklyHours: official?.weeklyHours ?? (resolvedType === 'Lab' ? 2 : 3),
    isNonCredit: Boolean(official?.isNonCredit),
    official,
  };
}

export function planSubjectCleanup(subjects = []) {
  const toDelete = [];
  const candidates = [];

  // Infer preferred semester from any clean course codes already present
  const hasSem2 = subjects.some((s) => /^262[A-Z]{2}\d-\d{2}$/i.test(String(s.code || '')));
  const hasSem1 = subjects.some((s) => /^261[A-Z]{2}\d-\d{2}$/i.test(String(s.code || '')));
  const preferredSemester = hasSem2 && !hasSem1 ? 2 : 1;

  for (const sub of subjects) {
    if (isAggregateBannerRow(sub)) {
      toDelete.push({ subject: sub, reason: 'Aggregate TCS iON semester banner' });
      continue;
    }

    const identity = resolveTcsCourseIdentity({
      code: sub.code,
      name: sub.name,
      type: sub.type,
      preferredSemester,
    });

    const curCode = String(sub.code || '').trim().toUpperCase();
    const gluedInName = Boolean(extractOfficialCourseCode(sub.name));
    const hasOfficial = Boolean(identity.official);
    const nextCode = identity.code || curCode;
    const nextName = hasOfficial ? identity.name : gluedInName ? identity.name : sub.name;
    const nextType = hasOfficial ? identity.type : sub.type;
    const nextCredits =
      hasOfficial && identity.credits !== undefined ? identity.credits : Number(sub.credits) || 0;

    const changed =
      nextCode !== curCode ||
      nextName !== sub.name ||
      nextType !== sub.type ||
      Number(nextCredits) !== Number(sub.credits);

    candidates.push({
      subject: sub,
      normalized: {
        code: nextCode,
        name: nextName,
        type: nextType,
        credits: nextCredits,
      },
      changed,
    });
  }

  // Deduplicate by normalized uppercase code (keep highest total_classes, then attended_classes)
  const grouped = new Map();
  for (const item of candidates) {
    const key = String(item.normalized.code || item.subject.id).toUpperCase();
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(item);
  }

  const toUpdate = [];
  for (const group of grouped.values()) {
    group.sort((a, b) => {
      const totDiff = (Number(b.subject.total_classes) || 0) - (Number(a.subject.total_classes) || 0);
      if (totDiff !== 0) return totDiff;
      const attDiff =
        (Number(b.subject.attended_classes) || 0) - (Number(a.subject.attended_classes) || 0);
      if (attDiff !== 0) return attDiff;
      const aClean = a.subject.code === a.normalized.code ? 1 : 0;
      const bClean = b.subject.code === b.normalized.code ? 1 : 0;
      return bClean - aClean;
    });

    const winner = group[0];
    if (winner.changed) {
      toUpdate.push({
        id: winner.subject.id,
        patch: winner.normalized,
        before: winner.subject,
      });
    }
    for (let i = 1; i < group.length; i++) {
      toDelete.push({
        subject: group[i].subject,
        reason: `Duplicate of ${winner.normalized.code}`,
      });
    }
  }

  return {
    toDelete,
    toUpdate,
    needsCleanup: toDelete.length > 0 || toUpdate.length > 0,
  };
}

export const DEFAULT_EXAM_WEIGHTS = {
  'Mid-Term 1': 0.16,
  'Mid-Term 2': 0.16,
  Internal: 0.08,
  Lab: 0.24,
  'End-Sem': 0.6,
};

export const EXAM_WEIGHTS = DEFAULT_EXAM_WEIGHTS;

export function getCourseExamScheme(subject) {
  const official = subject?.code ? lookupCourseByCode(subject.code) : null;
  const resolvedType = (official?.type || subject?.type) === 'Lab' ? 'Lab' : 'Theory';
  const scheme = EXAM_SCHEMES[resolvedType];

  return {
    resolvedType,
    isNonCredit: Boolean(official?.isNonCredit || Number(subject?.credits) === 0),
    weeklyHours: official?.weeklyHours ?? (resolvedType === 'Lab' ? 2 : 3),
    iaMax: official?.iaMax ?? scheme.iaMax,
    eteMax: official?.eteMax ?? scheme.eteMax,
    components: [
      { examType: 'Mid-Term 1', key: 'MTE1', label: scheme.components[0].label, max: scheme.components[0].max },
      { examType: 'Mid-Term 2', key: 'MTE2', label: scheme.components[1].label, max: scheme.components[1].max },
      { examType: 'Internal', key: 'MTE3', label: scheme.components[2].label, max: scheme.components[2].max },
      { examType: 'End-Sem', key: 'ETE', label: scheme.components[3].label, max: scheme.components[3].max },
    ],
  };
}

export function getMaxMarksForExam(subject, examType) {
  const scheme = getCourseExamScheme(subject);
  const comp = scheme.components.find((c) => c.examType === examType);
  if (comp) return comp.max;
  if (examType === 'Lab') return scheme.iaMax;
  return 100;
}

export function calcCourseIAObtained(subject, subjectMarks = []) {
  const scheme = getCourseExamScheme(subject);
  const byType = new Map();
  for (const m of subjectMarks) {
    byType.set(m.exam_type, m);
  }

  let iaSum = 0;
  let iaLoggedMax = 0;
  for (const comp of scheme.components) {
    if (comp.key === 'ETE') continue;
    const entry = byType.get(comp.examType);
    if (entry) {
      const ratio = Number(entry.max_score) > 0 ? Number(entry.score) / Number(entry.max_score) : 0;
      iaSum += Math.min(comp.max, Math.max(0, ratio * comp.max));
      iaLoggedMax += comp.max;
    }
  }

  const eteEntry = byType.get('End-Sem');
  const eteObtained = eteEntry
    ? Math.min(
        scheme.eteMax,
        Math.max(
          0,
          (Number(eteEntry.max_score) > 0 ? Number(eteEntry.score) / Number(eteEntry.max_score) : 0) *
            scheme.eteMax
        )
      )
    : null;

  return {
    iaObtained: Number(iaSum.toFixed(1)),
    iaLoggedMax,
    iaMax: scheme.iaMax,
    eteObtained: eteObtained !== null ? Number(eteObtained.toFixed(1)) : null,
    eteMax: scheme.eteMax,
  };
}

export function calcAttendanceStats(attended, total, targetPct = 75) {
  const safeAttended = Math.max(0, Number(attended) || 0);
  const safeTotal = Math.max(0, Number(total) || 0);
  const target = Math.min(100, Math.max(1, Number(targetPct) || 75));

  if (safeTotal === 0) {
    return {
      percentage: 100,
      status: 'green',
      canSkip: 0,
      mustAttend: 0,
      actionLabel: 'No classes logged',
    };
  }

  const percentage = (safeAttended / safeTotal) * 100;
  let status = 'red';
  if (percentage >= 80) status = 'green';
  else if (percentage >= target) status = 'amber';

  let canSkip = 0;
  let mustAttend = 0;
  let actionLabel = '';

  if (percentage >= target) {
    // If >= 75%: Can Skip = Math.floor((attended / 0.75) - total)
    canSkip = Math.max(0, Math.floor(safeAttended / (target / 100) - safeTotal));
    actionLabel = canSkip > 0 ? `Can skip ${canSkip}` : 'On threshold';
  } else {
    // If < 75%: Must Attend = Math.ceil((3 * total) - (4 * attended)) for 75%
    if (target === 75) {
      mustAttend = Math.max(0, Math.ceil(3 * safeTotal - 4 * safeAttended));
    } else {
      mustAttend = Math.max(
        0,
        Math.ceil((target * safeTotal - 100 * safeAttended) / (100 - target))
      );
    }
    actionLabel = `Attend next ${mustAttend}`;
  }

  return {
    percentage,
    status,
    canSkip,
    mustAttend,
    actionLabel,
  };
}

export function percentageToGradePoint(pct) {
  if (pct >= 90) return { gp: 10, letter: 'O' };
  if (pct >= 80) return { gp: 9, letter: 'A+' };
  if (pct >= 70) return { gp: 8, letter: 'A' };
  if (pct >= 60) return { gp: 7, letter: 'B+' };
  if (pct >= 50) return { gp: 6, letter: 'B' };
  if (pct >= 40) return { gp: 5, letter: 'C' };
  return { gp: 0, letter: 'F' };
}

export function calcSubjectPerformance(subjectMarks = [], weights = DEFAULT_EXAM_WEIGHTS) {
  if (!subjectMarks.length) {
    return { weightedPct: null, gradePoint: null, letter: '—', examCount: 0 };
  }

  const activeWeights = weights || DEFAULT_EXAM_WEIGHTS;

  // Group by exam type (latest entry per type if multiple)
  const byType = {};
  for (const m of subjectMarks) {
    const max = Number(m.max_score) || 100;
    const score = Number(m.score) || 0;
    const pct = Math.min(100, Math.max(0, (score / max) * 100));
    byType[m.exam_type] = pct;
  }

  let weightSum = 0;
  let weightedTotal = 0;

  for (const [examType, pct] of Object.entries(byType)) {
    const w = Number(activeWeights[examType] ?? DEFAULT_EXAM_WEIGHTS[examType] ?? 0.2);
    weightedTotal += pct * w;
    weightSum += w;
  }

  const weightedPct = weightSum > 0 ? weightedTotal / weightSum : 0;
  const { gp, letter } = percentageToGradePoint(weightedPct);

  return {
    weightedPct,
    gradePoint: gp,
    letter,
    examCount: subjectMarks.length,
  };
}

export function calcOverallSGPA(subjects = [], marks = [], weights = DEFAULT_EXAM_WEIGHTS) {
  if (!subjects.length) return { sgpa: 0, gradedCredits: 0, totalCredits: 0 };

  let totalWeightedGP = 0;
  let gradedCredits = 0;
  let totalCredits = 0;

  for (const sub of subjects) {
    const official = sub.code ? lookupCourseByCode(sub.code) : null;
    if (official?.isNonCredit) continue;
    const credits = Number(sub.credits) || 0;
    if (credits <= 0) continue;
    totalCredits += credits;
    const subMarks = marks.filter((m) => m.subject_id === sub.id);
    const perf = calcSubjectPerformance(subMarks, weights);
    if (perf.gradePoint !== null) {
      totalWeightedGP += perf.gradePoint * credits;
      gradedCredits += credits;
    }
  }

  const sgpa = gradedCredits > 0 ? totalWeightedGP / gradedCredits : 0;
  return { sgpa, gradedCredits, totalCredits };
}

/**
 * Parses copied text from TCS iON Semester View (Ctrl+A -> Ctrl+C)
 * where cards contain course code, title, Total Lectures, and Present counts.
 */
function parseTcsIonPaste(rawText, existingSubjects = []) {
  if (!/Total\s*Lectures/i.test(rawText) || !/Present/i.test(rawText)) {
    return [];
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const totalLineIndices = [];
  for (let i = 0; i < lines.length; i++) {
    if (/Total\s*Lectures\s*[:\-]?\s*\d+/i.test(lines[i])) {
      totalLineIndices.push(i);
    } else if (/^Total\s*Lectures\s*[:\-]?$/i.test(lines[i]) && /^\d+$/.test(lines[i + 1] || '')) {
      totalLineIndices.push(i);
    }
  }

  if (totalLineIndices.length === 0) return [];

  const hasSem2 = existingSubjects.some((s) => /^262[A-Z]{2}\d-\d{2}$/i.test(String(s.code || '')));
  const hasSem1 = existingSubjects.some((s) => /^261[A-Z]{2}\d-\d{2}$/i.test(String(s.code || '')));
  const preferredSemester = hasSem2 && !hasSem1 ? 2 : 1;

  const results = [];
  const seen = new Set();

  for (let idx = 0; idx < totalLineIndices.length; idx++) {
    const tIdx = totalLineIndices[idx];
    const prevBound = idx === 0 ? 0 : totalLineIndices[idx - 1] + 1;
    const nextBound =
      idx + 1 < totalLineIndices.length ? totalLineIndices[idx + 1] : lines.length;

    const headerStart = Math.max(prevBound, tIdx - 6);
    const blockEnd = Math.min(nextBound, tIdx + 6);
    const blockLines = lines.slice(headerStart, blockEnd);
    const blockText = blockLines.join('\n');

    const totalMatch = blockText.match(/Total\s*Lectures\s*[:\-]?\s*(\d+)/i);
    if (!totalMatch) continue;
    const total = parseInt(totalMatch[1], 10);
    if (!Number.isFinite(total) || total <= 0) continue;

    const presentScope = lines.slice(Math.max(prevBound, tIdx - 3), Math.min(nextBound, tIdx + 5)).join('\n');
    const presentMatch = presentScope.match(/Present\s*[:\-]?\s*(\d+)/i);
    const rawPresent = presentMatch ? parseInt(presentMatch[1], 10) : 0;
    const attended = Math.min(total, Math.max(0, rawPresent));

    const type = /\b(?:practical|lab)\b/i.test(blockText) ? 'Lab' : 'Theory';

    // Candidate title/code lines appear before Total Lectures
    const preLines = lines.slice(headerStart, tIdx).filter(
      (l) =>
        !/^(present|absent|total\s*lectures|percentage|attendance|semester|course|theory|practical|lab|not\s*applicable|view\s*details)/i.test(
          l
        ) &&
        !/^\d+(?:\.\d+)?\s*%?$/.test(l) &&
        l.length >= 2
    );

    const preText = preLines.join(' ');
    // Filter out TCS iON batch / semester aggregate summary banners & Tutor Attendance
    if (TCS_BANNER_REGEX.test(preText) || TUTOR_ROW_REGEX.test(preText)) {
      continue;
    }

    let code = '';
    let name = '';

    for (const line of preLines) {
      if (TCS_BANNER_REGEX.test(line)) {
        code = '';
        name = '';
        break;
      }

      // First check glued or standalone official PIET course codes (no word-boundary failure)
      const officialCode = extractOfficialCourseCode(line);
      const genericCodeMatch = !officialCode
        ? line.match(/(?:^|[\s\-:|()_])([A-Z0-9]{2,6}[-_][A-Z0-9]{2,4}|[A-Z]{2,6}\d{2,4}[A-Z]?)(?=$|[\s\-:|()_])/)
        : null;

      const foundCode = officialCode || (genericCodeMatch ? genericCodeMatch[1].toUpperCase() : '');
      if (foundCode && !code) {
        code = foundCode;
      }

      const cleanedLine = foundCode
        ? line
            .replace(new RegExp(foundCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), '')
            .replace(/^[\s\-:|()_]+|[\s\-:|()_]+$/g, '')
            .trim()
        : line;
      if (cleanedLine.length > name.length) {
        name = cleanedLine;
      }
    }

    if (TCS_BANNER_REGEX.test(`${code} ${name}`)) continue;

    const resolved = resolveTcsCourseIdentity({
      code,
      name,
      type,
      preferredSemester,
    });

    let finalCode = resolved.code;
    const finalName = resolved.name;
    if (!finalCode && finalName) {
      finalCode = finalName
        .replace(/[^A-Za-z0-9]/g, '')
        .slice(0, 8)
        .toUpperCase();
    }
    if (!finalCode || TCS_BANNER_REGEX.test(`${finalCode} ${finalName}`) || seen.has(finalCode)) {
      continue;
    }
    seen.add(finalCode);

    const official = resolved.official || lookupCourseByCode(finalCode);
    const lowerName = (official?.name || finalName).toLowerCase();
    const matched = existingSubjects.find((s) => {
      if (String(s.code || '').toUpperCase() === finalCode) return true;
      const sn = String(s.name || '').toLowerCase();
      return sn === lowerName || sn.includes(lowerName) || lowerName.includes(sn);
    });

    results.push({
      id: `${finalCode}-${results.length}`,
      code: official?.code || finalCode,
      name: official?.name || finalName,
      type: official?.type || resolved.type,
      credits: official ? official.credits : matched?.credits ?? 3,
      weeklyHours: official?.weeklyHours ?? (resolved.type === 'Lab' ? 2 : 3),
      isNonCredit: Boolean(official?.isNonCredit),
      attended_classes: attended,
      total_classes: total,
      matchedSubjectId: matched?.id || null,
    });
  }

  return results;
}

/**
 * Parses copied text from college ERP attendance portals or TCS iON Semester View.
 * Supports patterns like:
 * - TCS iON full-page Ctrl+A / Ctrl+C blocks (Total Lectures / Present)
 * - "CS201  Data Structures   32  40  80%"
 * - "Data Structures | 28/36 | 77.78%"
 * - "1. Operating Systems (CS301)   Present: 24   Total: 34"
 */
export function parseErpText(rawText, existingSubjects = []) {
  if (!rawText || !rawText.trim()) return [];

  const tcsResults = parseTcsIonPaste(rawText, existingSubjects);
  if (tcsResults.length > 0) {
    return tcsResults;
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results = [];

  for (const line of lines) {
    // Skip obvious table header lines and TCS iON summary banners
    if (TCS_BANNER_REGEX.test(line)) {
      continue;
    }
    if (/^(s\.?\s*no|sr\.?|subject|course|code|attended|total)\b/i.test(line) && !/\d+\s*[/|,\t ]\s*\d+/.test(line)) {
      continue;
    }

    // Extract fraction pattern e.g. "28/36" or "28 / 36"
    const fracMatch = line.match(/\b(\d{1,3})\s*\/\s*(\d{1,3})\b/);
    let attended = null;
    let total = null;
    let cleaned = line;

    if (fracMatch) {
      attended = parseInt(fracMatch[1], 10);
      total = parseInt(fracMatch[2], 10);
      cleaned = line.replace(fracMatch[0], ' ').replace(/\d+(?:\.\d+)?\s*%/g, ' ');
    } else {
      // Strip percentages like "78.5%" or "80 %" first so they don't confuse integer pairs
      const noPct = line.replace(/\d+(?:\.\d+)?\s*%/g, ' ');
      // Match trailing or paired integer columns (attended, total)
      const nums = [...noPct.matchAll(/(?:^|[\s\t|,:-])(\d{1,3})(?=$|[\s\t|,])/g)].map((m) => ({
        val: parseInt(m[1], 10),
        index: m.index,
        raw: m[0],
      }));

      // Look for a valid pair (attended <= total, total > 0) from right to left
      for (let i = nums.length - 1; i >= 1; i--) {
        const candidateTotal = nums[i].val;
        const candidateAttended = nums[i - 1].val;
        if (candidateTotal > 0 && candidateAttended <= candidateTotal && candidateTotal <= 500) {
          attended = candidateAttended;
          total = candidateTotal;
          cleaned = noPct.slice(0, nums[i - 1].index);
          break;
        }
      }
    }

    if (attended === null || total === null || total === 0 || attended > total) {
      continue;
    }

    // Extract glued official course code first, or fallback generic code
    const gluedCode = extractOfficialCourseCode(cleaned);
    const codeMatch = !gluedCode ? cleaned.match(/\b([A-Z]{2,5}[-\s]?\d{2,4}[A-Z]?)\b/) : null;
    const rawCode = gluedCode || (codeMatch ? codeMatch[1].replace(/\s+/g, '').toUpperCase() : '');

    // Clean subject name
    let name = cleaned
      .replace(/^\d+[.)]\s*/, '') // leading serial number
      .replace(/\b(present|attended|total|held|classes)\s*:?/gi, ' ')
      .replace(/[|\t]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (gluedCode) {
      name = name
        .replace(new RegExp(gluedCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), '')
        .replace(/^[():\s-]+|[():\s-]+$/g, '')
        .trim();
    } else if (codeMatch && name.length > codeMatch[0].length + 2) {
      name = name.replace(codeMatch[0], '').replace(/^[():\s-]+|[():\s-]+$/g, '').trim();
    }
    name = name.replace(/[()[\]]/g, '').trim();

    const resolved = resolveTcsCourseIdentity({ code: rawCode, name });
    const code = resolved.code;
    if (!name && code) name = code;
    if (!name || TCS_BANNER_REGEX.test(`${code} ${name}`)) continue;

    // Match against existing subjects by code or fuzzy name, plus PIET 2026-27 official scheme
    const official = resolved.official || (code ? lookupCourseByCode(code) : null);
    const finalName = official?.name || resolved.name || name;
    const lowerName = finalName.toLowerCase();
    const matched = existingSubjects.find((s) => {
      if (code && String(s.code || '').toUpperCase() === code) return true;
      const sn = String(s.name || '').toLowerCase();
      return sn === lowerName || sn.includes(lowerName) || lowerName.includes(sn);
    });

    results.push({
      id: `${code || finalName}-${results.length}`,
      code: official?.code || code || matched?.code || 'ERP',
      name: official?.name || matched?.name || finalName,
      type: official?.type || matched?.type || resolved.type || 'Theory',
      credits: official ? official.credits : matched?.credits ?? 3,
      weeklyHours: official?.weeklyHours ?? 3,
      isNonCredit: Boolean(official?.isNonCredit),
      attended_classes: attended,
      total_classes: total,
      matchedSubjectId: matched?.id || null,
    });
  }

  return results;
}
