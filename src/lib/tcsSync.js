// Helpers for TCS iON 1-Click Bookmarklet generation and ?tcs_sync= payload decoding
import { lookupCourseByCode } from '../data/pietScheme2026';
import {
  isAggregateBannerRow,
  resolveTcsCourseIdentity,
} from './academics';

export function buildTcsBookmarkletHref(origin) {
  const safeOrigin = String(origin || '').replace(/'/g, '');
  const script = `(() => {
    const BANNER_RE = /B\\.?\\s*Tech|No\\s*Shift|Semester\\s*\\d|PIET20\\d{2}|TUTOR\\s*ATTENDANCE|TUTOR001/i;
    const CODE_RE = /(26[12][A-Z]{2}\\d-\\d{2}|CRT\\d{3}|VAC-[A-Z]+)/i;
    const panels = Array.from(document.querySelectorAll('[role="tabpanel"][aria-hidden="false"]'));
    let cards = [];
    for (const p of panels) cards.push(...p.querySelectorAll('div._tabCont'));
    if (!cards.length) cards = Array.from(document.querySelectorAll('div._tabCont'));
    const out = [];
    const seen = new Set();
    for (const card of cards) {
      const act = card.querySelector('._actPnl')?.innerText || '';
      const txt = card.innerText || '';
      if (BANNER_RE.test(txt)) continue;
      const src = act + '\\n' + txt;
      const tm = src.match(/Total\\s*Lectures\\s*[:\\-]?\\s*(\\d+)/i);
      if (!tm) continue;
      const total = parseInt(tm[1], 10);
      if (!total || total <= 0) continue;
      const pm = src.match(/Present\\s*[:\\-]?\\s*(\\d+)/i);
      const attended = Math.min(total, Math.max(0, pm ? parseInt(pm[1], 10) : 0));
      const hd = card.querySelector('._headDesc');
      if (!hd) continue;
      const fullHead = (hd.textContent || '').replace(/\\s+/g, ' ').trim();
      if (BANNER_RE.test(fullHead)) continue;
      const kids = Array.from(hd.children).filter((e) => (e.textContent || '').trim().length > 0);
      const pill = hd.querySelector('.pill, .badge, [class*="pill"], [class*="badge"]') || kids[kids.length - 1];
      let titleEl = (kids.length > 1 ? kids[0] : null) || hd.querySelector('[title]') || hd;
      if (titleEl === pill && kids.length > 1) titleEl = kids[0];
      const nested = titleEl.querySelector ? titleEl.querySelector('[title]') : null;
      let rawName = ((titleEl.getAttribute && titleEl.getAttribute('title')) || (nested && nested.getAttribute('title')) || titleEl.textContent || '').trim();
      let pillText = ((pill && (pill.getAttribute('title') || pill.textContent)) || '').trim();
      const gluedMatch = (pillText + ' ' + rawName + ' ' + fullHead).match(CODE_RE);
      let code = gluedMatch ? gluedMatch[1].toUpperCase() : pillText.toUpperCase().replace(/\\s+/g, '');
      let name = rawName || fullHead;
      if (code) {
        name = name.replace(new RegExp(code.replace(/[.*+?^$\{\}()|[\\]\\\\]/g, '\\\\$&'), 'ig'), '').replace(/^[\\s\\-:|()_]+|[\\s\\-:|()_]+$/g, '').trim();
        if (!name || name === code) {
          name = fullHead.replace(new RegExp(code.replace(/[.*+?^$\{\}()|[\\]\\\\]/g, '\\\\$&'), 'ig'), '').replace(/^[\\s\\-:|()_]+|[\\s\\-:|()_]+$/g, '').trim();
        }
      }
      if (!code && name) {
        const m2 = name.match(CODE_RE);
        if (m2) {
          code = m2[1].toUpperCase();
          name = name.replace(m2[0], '').trim();
        }
      }
      if (!code || BANNER_RE.test(code + ' ' + name) || seen.has(code)) continue;
      seen.add(code);
      const type = /\\b(?:practical|lab)\\b/i.test(txt) ? 'Lab' : 'Theory';
      out.push({ code, name: name || code, attended_classes: attended, total_classes: total, type });
    }
    if (!out.length) {
      alert('CampusGrid: No TCS iON attendance cards (div._tabCont) found on this view. Open Semester View first.');
      return;
    }
    const json = JSON.stringify(out);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    window.open('${safeOrigin}/?tcs_sync=' + encodeURIComponent(b64), '_blank');
  })();`;

  return `javascript:${script.replace(/\n\s*/g, ' ')}`;
}

export function decodeTcsSyncParam(encodedValue, existingSubjects = []) {
  if (!encodedValue || typeof encodedValue !== 'string') return [];
  try {
    let raw = encodedValue;
    try {
      raw = decodeURIComponent(encodedValue);
    } catch {
      raw = encodedValue;
    }
    // Restore '+' if converted to spaces in query strings
    const normalizedB64 = raw.replace(/ /g, '+');
    const json = decodeURIComponent(escape(atob(normalizedB64)));
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];

    const hasSem2 = existingSubjects.some((s) => /^262[A-Z]{2}\d-\d{2}$/i.test(String(s.code || '')));
    const hasSem1 = existingSubjects.some((s) => /^261[A-Z]{2}\d-\d{2}$/i.test(String(s.code || '')));
    const preferredSemester = hasSem2 && !hasSem1 ? 2 : 1;

    return parsed
      .map((item, idx) => {
        if (isAggregateBannerRow(item)) return null;
        const total = Math.max(0, parseInt(item.total_classes, 10) || 0);
        if (total <= 0) return null;
        const attended = Math.min(total, Math.max(0, parseInt(item.attended_classes, 10) || 0));

        const resolved = resolveTcsCourseIdentity({
          code: item.code,
          name: item.name,
          type: item.type,
          preferredSemester,
        });
        if (isAggregateBannerRow(resolved)) return null;

        const official = resolved.official || (resolved.code ? lookupCourseByCode(resolved.code) : null);
        const code = official?.code || resolved.code || String(item.code || '').trim().toUpperCase();
        const name = official?.name || resolved.name || String(item.name || code || 'Course').trim();
        const type = official?.type || resolved.type || (item.type === 'Lab' ? 'Lab' : 'Theory');

        const lowerName = name.toLowerCase();
        const matched = existingSubjects.find((s) => {
          if (code && String(s.code || '').toUpperCase() === code) return true;
          const sn = String(s.name || '').toLowerCase();
          return sn === lowerName || sn.includes(lowerName) || lowerName.includes(sn);
        });

        return {
          id: `${code || name}-${idx}`,
          code: official?.code || code || matched?.code || 'COURSE',
          name: official?.name || name || matched?.name,
          type,
          credits: official ? official.credits : matched?.credits ?? 3,
          weeklyHours: official?.weeklyHours ?? (type === 'Lab' ? 2 : 3),
          isNonCredit: Boolean(official?.isNonCredit),
          attended_classes: attended,
          total_classes: total,
          matchedSubjectId: matched?.id || null,
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}
