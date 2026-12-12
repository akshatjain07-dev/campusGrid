// Temporal API loader and DST-safe duration/countdown utilities.
// Conditionally loads `temporal-polyfill` only when native `Temporal` is absent.

let polyfillPromise = null;

export async function ensureTemporal() {
  if (typeof globalThis.Temporal !== 'undefined') {
    return globalThis.Temporal;
  }
  if (!polyfillPromise) {
    polyfillPromise = import('temporal-polyfill').then((mod) => {
      if (typeof globalThis.Temporal === 'undefined') {
        globalThis.Temporal = mod.Temporal;
      }
      return globalThis.Temporal;
    });
  }
  return polyfillPromise;
}

export function getDeadlineStatus(isoDueDate, status = 'Pending', nowMs = Date.now()) {
  if (status === 'Completed') {
    return {
      label: 'Completed',
      urgency: 'completed',
      hoursRemaining: Infinity,
      isUrgent: false,
    };
  }

  // Use native/polyfilled Temporal when available for DST-safe differentials
  if (typeof globalThis.Temporal !== 'undefined') {
    try {
      const T = globalThis.Temporal;
      const tz = T.Now.timeZoneId();
      const now = T.Instant.fromEpochMilliseconds(nowMs).toZonedDateTimeISO(tz);
      const due = T.Instant.from(new Date(isoDueDate).toISOString()).toZonedDateTimeISO(tz);
      const diff = now.until(due, { largestUnit: 'day', smallestUnit: 'minute' });
      const totalMinutes =
        diff.days * 1440 + diff.hours * 60 + diff.minutes;
      const hoursRemaining = totalMinutes / 60;

      if (diff.sign < 0 || totalMinutes < 0) {
        const elapsed = due.until(now, { largestUnit: 'day', smallestUnit: 'minute' });
        const absDays = Math.abs(elapsed.days);
        const absHours = Math.abs(elapsed.hours);
        const label =
          absDays >= 1
            ? `Overdue ${absDays}d`
            : absHours >= 1
              ? `Overdue ${absHours}h`
              : `Overdue ${Math.max(1, Math.abs(elapsed.minutes))}m`;
        return { label, urgency: 'overdue', hoursRemaining, isUrgent: true };
      }

      const label =
        diff.days >= 2
          ? `${diff.days} days left`
          : diff.days === 1
            ? `Due in ${24 + diff.hours}h`
            : diff.hours >= 1
              ? `Due in ${diff.hours}h`
              : `Due in ${Math.max(1, diff.minutes)}m`;

      const urgency =
        hoursRemaining <= 24 ? 'critical' : hoursRemaining <= 48 ? 'warning' : 'normal';
      return {
        label,
        urgency,
        hoursRemaining,
        isUrgent: hoursRemaining <= 48,
      };
    } catch {
      // Fall through to epoch calculation if timestamp is malformed
    }
  }

  const dueMs = new Date(isoDueDate).getTime();
  const diffMs = dueMs - nowMs;
  const hoursRemaining = diffMs / 3_600_000;

  if (diffMs < 0) {
    const absHours = Math.floor(Math.abs(hoursRemaining));
    const absDays = Math.floor(absHours / 24);
    const label =
      absDays >= 1
        ? `Overdue ${absDays}d`
        : absHours >= 1
          ? `Overdue ${absHours}h`
          : `Overdue ${Math.max(1, Math.floor(Math.abs(diffMs) / 60_000))}m`;
    return { label, urgency: 'overdue', hoursRemaining, isUrgent: true };
  }

  const days = Math.floor(hoursRemaining / 24);
  const hours = Math.floor(hoursRemaining);
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  const label =
    days >= 2 ? `${days} days left` : hours >= 1 ? `Due in ${hours}h` : `Due in ${mins}m`;
  const urgency =
    hoursRemaining <= 24 ? 'critical' : hoursRemaining <= 48 ? 'warning' : 'normal';
  return { label, urgency, hoursRemaining, isUrgent: hoursRemaining <= 48 };
}

export function formatDurationCompact(totalMinutes) {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (typeof globalThis.Temporal !== 'undefined' && typeof Intl.DurationFormat !== 'undefined') {
    try {
      const balanced = globalThis.Temporal.Duration.from({ minutes: mins }).round({
        largestUnit: 'hour',
      });
      return new Intl.DurationFormat('en-US', { style: 'narrow' }).format(balanced);
    } catch {
      // fallback below
    }
  }
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatDate(iso) {
  if (!iso) return '—';
  let d;
  if (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) {
    const [y, m, day] = iso.trim().split('-').map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = new Date(iso);
  }
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(d);
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0;
  const parts = String(timeStr).trim().split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
}

export function formatTimeShort(timeStr) {
  if (!timeStr) return '—';
  const parts = String(timeStr).trim().split(':');
  const h = String(parseInt(parts[0], 10) || 0).padStart(2, '0');
  const m = String(parseInt(parts[1], 10) || 0).padStart(2, '0');
  return `${h}:${m}`;
}

export function formatTimeRange(startTime, endTime) {
  return `${formatTimeShort(startTime)} – ${formatTimeShort(endTime)}`;
}

export function nowTimeMinutes(nowMs = Date.now()) {
  const d = new Date(nowMs);
  return d.getHours() * 60 + d.getMinutes();
}

export function todayIsoDate() {
  if (typeof globalThis.Temporal !== 'undefined') {
    try {
      return globalThis.Temporal.Now.plainDateISO().toString();
    } catch {
      // fallback below
    }
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toLocalDateTimeInput(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
