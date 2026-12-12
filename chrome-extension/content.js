(() => {
  if (window.__campusGridMionInjected) return;
  window.__campusGridMionInjected = true;

  const BTN_ID = 'campusgrid-mion-sync-btn';
  const TOAST_ID = 'campusgrid-mion-toast';
  let lastAutoSyncSignature = '';
  let syncInProgress = false;
  let observerTimer = null;

  // Official PIET 2026-27 course metadata lookup (mirrors pietScheme2026.js lookupCourseByCode)
  const PIET_META = {
    '261HS1-01': { name: 'Communication Skills', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '261AS2-02': { name: 'Engineering Mathematics-I', credits: 4, type: 'Theory', weeklyHours: 4, isNonCredit: false },
    '261AS2-03': { name: 'Engineering Physics', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '261AS2-04': { name: 'Engineering Chemistry', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '261CS3-05': { name: 'Programming for Problem Solving', credits: 3, type: 'Theory', weeklyHours: 3, isNonCredit: false },
    '261EE3-06': { name: 'Basic Electrical & Electronics Engineering', credits: 3, type: 'Theory', weeklyHours: 3, isNonCredit: false },
    '261CS3-07': { name: 'Web Designing', credits: 3, type: 'Theory', weeklyHours: 3, isNonCredit: false },
    '261ME3-08': { name: 'Basic Mechanical Engineering', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '261CE3-09': { name: 'Basic Civil Engineering', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '261HS1-20': { name: 'Language Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261HS1-21': { name: 'Employability & Soft Skills Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261AS2-22': { name: 'Engineering Physics Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261AS2-23': { name: 'Engineering Chemistry Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261CS3-24': { name: 'Computer Programming Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261EE3-25': { name: 'Basic Electrical & Electronics Engineering Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261CS3-26': { name: 'Web Designing Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261ME3-27': { name: 'Advanced Manufacturing Practices Workshop', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261CE3-28': { name: 'Basic Civil Engineering Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261ME3-29': { name: 'Computer Aided Engineering Graphics', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '261FC8-81': { name: 'Design Thinking Lab', credits: 0.5, type: 'Lab', weeklyHours: 1, isNonCredit: false },
    '261FC8-82': { name: 'NSS', credits: 0.5, type: 'Lab', weeklyHours: 1, isNonCredit: false },
    '261FC8-83': { name: 'Sports & Yoga', credits: 0.5, type: 'Lab', weeklyHours: 1, isNonCredit: false },
    '262HS1-01': { name: 'Human Values and Ethics', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '262AS2-02': { name: 'Engineering Mathematics-II', credits: 4, type: 'Theory', weeklyHours: 4, isNonCredit: false },
    '262AS2-03': { name: 'Engineering Physics', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '262AS2-04': { name: 'Engineering Chemistry', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '262CS3-05': { name: 'Object Oriented Programming', credits: 3, type: 'Theory', weeklyHours: 3, isNonCredit: false },
    '262EE3-06': { name: 'Basic Electrical & Electronics Engineering', credits: 3, type: 'Theory', weeklyHours: 3, isNonCredit: false },
    '262CS3-07': { name: 'Web Designing', credits: 3, type: 'Theory', weeklyHours: 3, isNonCredit: false },
    '262ME3-08': { name: 'Basic Mechanical Engineering', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '262CE3-09': { name: 'Basic Civil Engineering', credits: 2, type: 'Theory', weeklyHours: 2, isNonCredit: false },
    '262HS1-20': { name: 'Language Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262HS1-21': { name: 'Employability & Soft Skills Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262AS2-22': { name: 'Engineering Physics Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262AS2-23': { name: 'Engineering Chemistry Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262CS3-24': { name: 'Object Oriented Programming Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262EE3-25': { name: 'Basic Electrical & Electronics Engineering Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262CS3-26': { name: 'Web Designing Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262ME3-27': { name: 'Advanced Manufacturing Practices Workshop', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262CE3-28': { name: 'Basic Civil Engineering Lab', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262ME3-29': { name: 'Computer Aided Machine Drawing', credits: 1, type: 'Lab', weeklyHours: 2, isNonCredit: false },
    '262FC8-81': { name: 'Innovation Development Lab', credits: 0.5, type: 'Lab', weeklyHours: 1, isNonCredit: false },
    '262FC8-82': { name: 'NSS', credits: 0.5, type: 'Lab', weeklyHours: 1, isNonCredit: false },
    '262FC8-83': { name: 'Sports & Yoga', credits: 0.5, type: 'Lab', weeklyHours: 1, isNonCredit: false },
    'CRT002': { name: 'Campus Recruitment Training (CRT)', credits: 0, type: 'Theory', weeklyHours: 2, isNonCredit: true },
    'VAC-CPP': { name: 'VAC: OOPs Concepts with C++', credits: 0, type: 'Lab', weeklyHours: 6, isNonCredit: true },
    'VAC-WEB': { name: 'VAC: HTML & JavaScript', credits: 0, type: 'Lab', weeklyHours: 6, isNonCredit: true },
  };

  const TCS_BANNER_RE = /B\.?\s*Tech|No\s*Shift|Semester\s*\d|PIET20\d{2}|TUTOR\s*ATTENDANCE|TUTOR001/i;
  const OFFICIAL_CODE_RE = /(26[12][A-Z]{2}\d-\d{2}|CRT\d{3}|VAC-[A-Z]+)/i;

  function normalizeTitleKey(str = '') {
    return String(str)
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/\bpractical\b/g, ' lab ')
      .replace(/[^a-z0-9]/g, '');
  }

  function lookupCourseByCode(rawCode = '') {
    const normalized = String(rawCode).trim().toUpperCase().replace(/\s+/g, '');
    if (PIET_META[normalized]) return { code: normalized, ...PIET_META[normalized] };
    for (const [k, v] of Object.entries(PIET_META)) {
      if (normalized.includes(k)) return { code: k, ...v };
    }
    return null;
  }

  function lookupCourseByName(rawName = '') {
    const key = normalizeTitleKey(String(rawName).replace(OFFICIAL_CODE_RE, ''));
    if (!key || key.length < 3) return null;
    for (const [k, v] of Object.entries(PIET_META)) {
      const ck = normalizeTitleKey(v.name);
      if (ck === key || (key.length >= 6 && (ck.includes(key) || key.includes(ck)))) {
        return { code: k, ...v };
      }
    }
    return null;
  }

  function getTabCards() {
    const activePanels = Array.from(
      document.querySelectorAll('[role="tabpanel"][aria-hidden="false"]')
    );
    const panelCards = [];
    for (const panel of activePanels) {
      panelCards.push(...panel.querySelectorAll('div._tabCont'));
    }
    if (panelCards.length > 0) {
      return panelCards;
    }
    return Array.from(document.querySelectorAll('div._tabCont'));
  }

  function extractHeaderInfo(card) {
    const headDesc = card.querySelector('._headDesc');
    if (!headDesc) return { code: '', name: '' };

    const fullHeadText = (headDesc.textContent || '').replace(/\s+/g, ' ').trim();
    if (TCS_BANNER_RE.test(fullHeadText)) return { code: '', name: '' };

    const children = Array.from(headDesc.children).filter(
      (el) => (el.textContent || '').trim().length > 0
    );

    // Course code is inside the pill / last element of ._headDesc
    const pillEl =
      headDesc.querySelector('.pill, .badge, [class*="pill"], [class*="badge"]') ||
      (children.length > 0 ? children[children.length - 1] : null);

    let pillCode = (pillEl?.getAttribute('title') || pillEl?.textContent || '').trim().toUpperCase();

    // Full course name from title element, preferring title attribute to avoid truncation
    let titleEl =
      (children.length > 1 ? children[0] : null) ||
      headDesc.querySelector('[title]') ||
      headDesc;

    if (titleEl === pillEl && children.length > 1) {
      titleEl = children[0];
    }

    const nestedTitleAttrEl = titleEl.querySelector?.('[title]');
    let rawName = (
      titleEl.getAttribute?.('title') ||
      nestedTitleAttrEl?.getAttribute('title') ||
      titleEl.textContent ||
      ''
    ).trim();

    // Extract glued official course code anywhere in pill, title, or header before any fallback
    const gluedMatch = `${pillCode} ${rawName} ${fullHeadText}`.match(OFFICIAL_CODE_RE);
    let code = gluedMatch ? gluedMatch[1].toUpperCase() : pillCode.replace(/\s+/g, '');

    let name = rawName || fullHeadText;
    if (code) {
      const codeEscaped = new RegExp(code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig');
      name = name.replace(codeEscaped, '').replace(/^[\s\-:|()_]+|[\s\-:|()_]+$/g, '').trim();
      if (!name || name === code) {
        name = fullHeadText
          .replace(codeEscaped, '')
          .replace(/^[\s\-:|()_]+|[\s\-:|()_]+$/g, '')
          .trim();
      }
    }

    if (!code && name) {
      const codeMatch = name.match(/([A-Z0-9]{2,6}[-_][A-Z0-9]{2,4})/);
      if (codeMatch) {
        code = codeMatch[1].toUpperCase();
        name = name.replace(codeMatch[0], '').replace(/^[\s\-:|()_]+|[\s\-:|()_]+$/g, '').trim();
      }
    }

    return {
      code: code.replace(/\s+/g, ''),
      name: name || code,
    };
  }

  function parseMionAttendanceCards() {
    const cards = getTabCards();
    const results = [];
    const seenCodes = new Set();

    for (const card of cards) {
      const actPnlText = card.querySelector('._actPnl')?.innerText || '';
      const fullText = card.innerText || '';
      if (TCS_BANNER_RE.test(fullText)) continue;

      const countSource = `${actPnlText}\n${fullText}`;

      const totalMatch = countSource.match(/Total\s*Lectures\s*[:\-]?\s*(\d+)/i);
      if (!totalMatch) continue;

      const totalClasses = parseInt(totalMatch[1], 10);
      if (!Number.isFinite(totalClasses) || totalClasses <= 0) continue;

      const presentMatch = countSource.match(/Present\s*[:\-]?\s*(\d+)/i);
      const rawPresent = presentMatch ? parseInt(presentMatch[1], 10) : 0;
      const attendedClasses = Math.min(totalClasses, Math.max(0, rawPresent));

      const { code, name } = extractHeaderInfo(card);
      if ((!code && !name) || TCS_BANNER_RE.test(`${code} ${name}`)) continue;

      const official = (code ? lookupCourseByCode(code) : null) || (name ? lookupCourseByName(name) : null);
      const courseCode =
        official?.code ||
        code ||
        name
          .replace(/[^A-Za-z0-9]/g, '')
          .slice(0, 10)
          .toUpperCase();

      if (!courseCode || TCS_BANNER_RE.test(courseCode) || seenCodes.has(courseCode)) continue;
      seenCodes.add(courseCode);

      const type = official?.type || (/\b(?:practical|lab)\b/i.test(fullText) ? 'Lab' : 'Theory');

      results.push({
        code: official?.code || courseCode,
        name: official?.name || name || courseCode,
        attended_classes: attendedClasses,
        total_classes: totalClasses,
        type,
        credits: official ? official.credits : 3,
        weeklyHours: official?.weeklyHours ?? (type === 'Lab' ? 2 : 3),
        isNonCredit: Boolean(official?.isNonCredit),
      });
    }

    return results;
  }

  function showInlineToast(message, isError = false) {
    requestAnimationFrame(() => {
      let toast = document.getElementById(TOAST_ID);
      if (!toast) {
        toast = document.createElement('div');
        toast.id = TOAST_ID;
        document.body?.appendChild(toast);
      }

      toast.textContent = message;
      Object.assign(toast.style, {
        position: 'fixed',
        bottom: '60px',
        right: '16px',
        zIndex: '2147483647',
        background: '#09090B',
        color: isError ? '#F87171' : '#10B981',
        border: `1px solid ${isError ? '#EF4444' : '#10B981'}`,
        borderRadius: '6px',
        padding: '7px 11px',
        fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
        fontSize: '11px',
        fontWeight: '500',
        maxWidth: '320px',
      });

      setTimeout(() => {
        toast?.remove();
      }, 4000);
    });
  }

  async function syncToCampusGrid() {
    if (syncInProgress) return { ok: false, error: 'Sync already in progress.' };
    const attendance = parseMionAttendanceCards();
    if (attendance.length === 0) {
      return {
        ok: false,
        attendanceCount: 0,
        error: 'No valid mION attendance cards detected.',
      };
    }

    const { supabaseUrl, supabaseAnonKey, syncToken } = await chrome.storage.local.get([
      'supabaseUrl',
      'supabaseAnonKey',
      'syncToken',
    ]);

    if (!supabaseUrl || !supabaseAnonKey || !syncToken) {
      const msg = 'Set Supabase URL, Anon Key, and Sync Token in extension popup.';
      showInlineToast(msg, true);
      return { ok: false, attendanceCount: attendance.length, error: msg };
    }

    syncInProgress = true;
    const btn = document.getElementById(BTN_ID);
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Syncing...';
    }

    try {
      const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/sync_from_extension`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
        },
        body: JSON.stringify({
          p_sync_token: syncToken,
          p_attendance: attendance,
          p_schedule: null,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        const errMsg = `Sync failed (${res.status}): ${errText}`;
        showInlineToast(errMsg, true);
        return { ok: false, attendanceCount: attendance.length, error: errMsg };
      }

      const timeLabel = new Intl.DateTimeFormat('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date());

      await chrome.storage.local.set({
        lastSync: {
          attendanceCount: attendance.length,
          timeLabel,
        },
      });

      showInlineToast(`Synced ${attendance.length} courses`);
      return { ok: true, attendanceCount: attendance.length };
    } catch (err) {
      const msg = err?.message || 'Network error while syncing.';
      showInlineToast(msg, true);
      return { ok: false, attendanceCount: attendance.length, error: msg };
    } finally {
      syncInProgress = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Sync to CampusGrid';
      }
    }
  }

  function ensureFloatingButton(cards) {
    requestAnimationFrame(() => {
      const existing = document.getElementById(BTN_ID);
      if (cards.length === 0) {
        existing?.remove();
        return;
      }

      if (existing) return;

      const btn = document.createElement('button');
      btn.id = BTN_ID;
      btn.type = 'button';
      btn.textContent = 'Sync to CampusGrid';
      Object.assign(btn.style, {
        position: 'fixed',
        bottom: '16px',
        right: '16px',
        zIndex: '2147483647',
        background: '#09090B',
        color: '#F4F4F5',
        border: '1px solid #10B981',
        borderRadius: '6px',
        padding: '8px 13px',
        fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
        fontSize: '11px',
        fontWeight: '600',
        cursor: 'pointer',
      });

      btn.addEventListener('click', () => {
        syncToCampusGrid();
      });

      document.body?.appendChild(btn);
    });
  }

  async function evaluateDomAndAutoSync() {
    const parsed = parseMionAttendanceCards();
    ensureFloatingButton(parsed);

    if (parsed.length === 0) return;

    const signature = parsed
      .map((c) => `${c.code}:${c.attended_classes}/${c.total_classes}`)
      .join('|');
    if (signature === lastAutoSyncSignature) return;

    const { autoSyncOnLoad, supabaseUrl, supabaseAnonKey, syncToken } =
      await chrome.storage.local.get([
        'autoSyncOnLoad',
        'supabaseUrl',
        'supabaseAnonKey',
        'syncToken',
      ]);

    if (autoSyncOnLoad && supabaseUrl && supabaseAnonKey && syncToken) {
      lastAutoSyncSignature = signature;
      await syncToCampusGrid();
    }
  }

  function scheduleEvaluation() {
    if (observerTimer) clearTimeout(observerTimer);
    observerTimer = setTimeout(() => {
      evaluateDomAndAutoSync();
    }, 250);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    const cards = parseMionAttendanceCards();
    if (cards.length === 0) {
      return false;
    }

    (async () => {
      if (message?.type === 'SCAN_PAGE') {
        sendResponse({
          ok: true,
          attendanceCount: cards.length,
        });
        return;
      }

      if (message?.type === 'EXTRACT_AND_SYNC') {
        const result = await syncToCampusGrid();
        sendResponse(result);
        return;
      }

      sendResponse({ ok: false, error: 'Unknown message type.' });
    })();

    return true;
  });

  const observer = new MutationObserver(() => {
    scheduleEvaluation();
  });

  if (document.body || document.documentElement) {
    observer.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-hidden', 'class', 'style'],
    });
  }

  evaluateDomAndAutoSync();
})();
