import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_USER,
  createDataClient,
  isSupabaseConfigured,
  supabase,
} from './lib/supabase';
import {
  DEFAULT_EXAM_WEIGHTS,
  calcAttendanceStats,
  isAggregateBannerRow,
  planSubjectCleanup,
} from './lib/academics';
import {
  ensureTemporal,
  getDeadlineStatus,
  nowTimeMinutes,
  parseTimeToMinutes,
  todayIsoDate,
} from './lib/temporal';
import {
  MESS_CACHE_STORAGE_KEY,
  MESS_CAMPUS_STORAGE_KEY,
  MESS_OVERRIDES_STORAGE_KEY,
  MESS_SEASON_STORAGE_KEY,
  MESS_VISIBLE_STORAGE_KEY,
} from './lib/mess';
import { decodeTcsSyncParam } from './lib/tcsSync';
import { TimerProvider, useTimer } from './context/TimerContext';
import { FocusModeOverlay } from './components/FocusModeOverlay';
import { Sidebar, NAV_ITEMS } from './components/Sidebar';
import { Header } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { CommandPalette } from './components/CommandPalette';
import { AuthForm, AuthModal } from './components/AuthModal';
import { ModalDialog } from './components/ModalDialog';
import { QuickAddModal } from './components/QuickAddModal';
import { SkeletonLoader } from './components/SkeletonLoader';
import { OverviewPage } from './pages/OverviewPage';
import { AttendancePage } from './pages/AttendancePage';
import { MarksPage } from './pages/MarksPage';
import { SchemePage } from './pages/SchemePage';
import { StudyPage } from './pages/StudyPage';
import { DeadlinesPage } from './pages/DeadlinesPage';
import { MessPage } from './pages/MessPage';
import { SettingsPage } from './pages/SettingsPage';

const ALERT_DISPATCHED_KEY = 'campusgrid_alerts_dispatched_v1';
const DESKTOP_ALERTS_KEY = 'campusgrid_desktop_alerts_v1';
const MODULES_STORAGE_KEY = 'campusgrid_modules_v1';
const SYLLABUS_PROGRESS_KEY = 'campusgrid_syllabus_progress_v1';
const ACTIVE_CYCLE_KEY = 'campusgrid_active_cycle_v1';
const ALERT_RULES_KEY = 'campusgrid_alert_rules_v1';
const AUTO_MARK_CACHE_KEY = 'campusgrid_auto_mark_cache_v1';

function readLocalAutoMarkCache(userId) {
  try {
    const raw = localStorage.getItem(`${AUTO_MARK_CACHE_KEY}:${userId || 'demo'}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalAutoMarkCache(userId, cache) {
  try {
    localStorage.setItem(`${AUTO_MARK_CACHE_KEY}:${userId || 'demo'}`, JSON.stringify(cache));
  } catch {
    // ignore
  }
}

function readStoredThemePreference() {
  try {
    const val = localStorage.getItem('color-scheme');
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // ignore
  }
  return 'system';
}

function slotEffect(status) {
  if (status === 'present') return { att: 1, tot: 1 };
  if (status === 'absent') return { att: 0, tot: 1 };
  return { att: 0, tot: 0 };
}

function TimerConnectedChrome({
  commandPaletteOpen,
  setCommandPaletteOpen,
  subjects,
  moduleVisibility,
  onNavigate,
  onSelectSyllabusCourse,
  onQuickAddDeadline,
  onRefreshMess,
  onMarkSyllabusUnitComplete,
  activeTab,
  showMessMenu,
  urgentDeadlineCount,
  lowAttendanceCount,
}) {
  const { running, enterFocusMode, start } = useTimer();

  const handleOpenFocus = useCallback(() => {
    if (running) enterFocusMode();
    else start(true);
  }, [running, enterFocusMode, start]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((o) => !o);
        return;
      }
      const tag = document.activeElement?.tagName;
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        document.activeElement?.isContentEditable;
      const hasOpenDialog = Boolean(document.querySelector('dialog[open], [role="dialog"]'));
      if (isTyping || hasOpenDialog || commandPaletteOpen) return;

      if (e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        handleOpenFocus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen, handleOpenFocus]);

  return (
    <>
      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={onNavigate}
        onOpenFocus={handleOpenFocus}
        moduleVisibility={moduleVisibility}
        showMessMenu={showMessMenu}
        focusRunning={running}
        urgentDeadlineCount={urgentDeadlineCount}
        lowAttendanceCount={lowAttendanceCount}
      />
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        subjects={subjects}
        moduleVisibility={moduleVisibility}
        onNavigate={onNavigate}
        onSelectSyllabusCourse={onSelectSyllabusCourse}
        onStartFocusMode={handleOpenFocus}
        onQuickAddDeadline={onQuickAddDeadline}
        onRefreshMess={onRefreshMess}
      />
      <FocusModeOverlay onMarkSyllabusUnitComplete={onMarkSyllabusUnitComplete} />
    </>
  );
}

export default function App() {
  // Theme state (supports System / Light / Dark with <meta name="color-scheme"> + .dark class)
  const [themePreference, setThemePreference] = useState(readStoredThemePreference);
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true
  );

  const effectiveDark =
    themePreference === 'dark' || (themePreference === 'system' && systemDark);

  const applyTheme = useCallback((pref, sysIsDark) => {
    try {
      if (pref === 'light' || pref === 'dark') {
        localStorage.setItem('color-scheme', pref);
      } else {
        localStorage.removeItem('color-scheme');
      }
    } catch {
      // ignore
    }
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.content = pref === 'light' || pref === 'dark' ? pref : 'light dark';
    }
    const isDark = pref === 'dark' || (pref === 'system' && sysIsDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, []);

  useEffect(() => {
    applyTheme(themePreference, systemDark);
  }, [themePreference, systemDark, applyTheme]);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    const onStorage = (e) => {
      if (e.key === 'color-scheme') {
        setThemePreference(e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  function handleQuickToggleTheme() {
    const target = effectiveDark ? 'light' : 'dark';
    const systemValue = systemDark ? 'dark' : 'light';
    setThemePreference(target === systemValue ? 'system' : target);
  }

  // Temporal polyfill & live countdown clock
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    ensureTemporal().then(() => setNowMs(Date.now()));
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  // Auth & Demo Mode state
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [user, setUser] = useState(isSupabaseConfigured ? null : DEMO_USER);
  const [demoFallbackActive, setDemoFallbackActive] = useState(!isSupabaseConfigured);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      const sessionUser = data?.session?.user || null;
      if (sessionUser) {
        setUser(sessionUser);
        setDemoFallbackActive(false);
      }
      setAuthReady(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user || null;
      setUser(nextUser);
      if (nextUser) {
        setDemoFallbackActive(false);
      }
      setAuthReady(true);
    });

    return () => sub?.subscription?.unsubscribe();
  }, []);

  const isDemoMode = !isSupabaseConfigured || demoFallbackActive;
  const activeUserId = user?.id || DEMO_USER.id;

  const db = useMemo(
    () => createDataClient({ useDemo: isDemoMode, userId: activeUserId }),
    [isDemoMode, activeUserId]
  );

  // Module visibility & Mess Menu state
  const [moduleVisibility, setModuleVisibility] = useState(() => {
    let fallbackMess = true;
    try {
      const legacy = localStorage.getItem(MESS_VISIBLE_STORAGE_KEY);
      if (legacy !== null) fallbackMess = legacy === 'true';
      const raw = localStorage.getItem(MODULES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          mess: parsed.mess !== undefined ? Boolean(parsed.mess) : fallbackMess,
          study: parsed.study !== undefined ? Boolean(parsed.study) : true,
          scheme: parsed.scheme !== undefined ? Boolean(parsed.scheme) : true,
          marks: parsed.marks !== undefined ? Boolean(parsed.marks) : true,
        };
      }
    } catch {
      // ignore
    }
    return { mess: fallbackMess, study: true, scheme: true, marks: true };
  });
  const showMessMenu = moduleVisibility.mess;

  const [checkedUnits, setCheckedUnits] = useState(() => {
    try {
      const raw = localStorage.getItem(SYLLABUS_PROGRESS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [activeCycleLabel, setActiveCycleLabel] = useState(() => {
    try {
      return localStorage.getItem(ACTIVE_CYCLE_KEY) || 'PIET 2026–27';
    } catch {
      return 'PIET 2026–27';
    }
  });

  const [alertRules, setAlertRules] = useState(() => {
    try {
      const raw = localStorage.getItem(ALERT_RULES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          detention: parsed.detention !== undefined ? Boolean(parsed.detention) : true,
          mte: parsed.mte !== undefined ? Boolean(parsed.mte) : true,
        };
      }
    } catch {
      // ignore
    }
    return { detention: true, mte: true };
  });
  const [messCampus, setMessCampus] = useState(() => {
    try {
      return localStorage.getItem(MESS_CAMPUS_STORAGE_KEY) || 'PIET';
    } catch {
      return 'PIET';
    }
  });
  const [messData, setMessData] = useState(() => {
    try {
      const cached = localStorage.getItem(MESS_CACHE_STORAGE_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [messSeason, setMessSeason] = useState(() => {
    try {
      return localStorage.getItem(MESS_SEASON_STORAGE_KEY) || 'winter';
    } catch {
      return 'winter';
    }
  });
  const [messOverrides, setMessOverrides] = useState(() => {
    try {
      const raw = localStorage.getItem(MESS_OVERRIDES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [loadingMess, setLoadingMess] = useState(false);
  const [syncingMess, setSyncingMess] = useState(false);

  const loadMessMenu = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setSyncingMess(true);
    else setLoadingMess(true);
    try {
      const url = forceRefresh ? '/api/mess-menu?refresh=true' : '/api/mess-menu';
      const res = await fetch(url);
      if (!res.ok) return;
      const json = await res.json();
      setMessData(json);
      if (json?.source === 'live') {
        try {
          localStorage.setItem(MESS_CACHE_STORAGE_KEY, JSON.stringify(json));
        } catch {
          // ignore quota errors
        }
      }
    } catch {
      // keep existing live cache if network fails
    } finally {
      setLoadingMess(false);
      setSyncingMess(false);
    }
  }, []);

  useEffect(() => {
    if (showMessMenu) {
      loadMessMenu(false);
    }
  }, [showMessMenu, loadMessMenu]);

  function handleSelectMessCampus(campus) {
    setMessCampus(campus);
    try {
      localStorage.setItem(MESS_CAMPUS_STORAGE_KEY, campus);
    } catch {
      // ignore
    }
  }

  function handleSelectMessSeason(season) {
    const val = season === 'summer' ? 'summer' : 'winter';
    setMessSeason(val);
    try {
      localStorage.setItem(MESS_SEASON_STORAGE_KEY, val);
    } catch {
      // ignore
    }
  }

  function handleSaveMessOverride(dayKey, mealMap) {
    setMessOverrides((prev) => {
      const next = { ...prev, [dayKey]: mealMap };
      try {
        localStorage.setItem(MESS_OVERRIDES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function handleClearMessOverride(dayKey) {
    setMessOverrides((prev) => {
      const next = { ...prev };
      delete next[dayKey];
      try {
        localStorage.setItem(MESS_OVERRIDES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function handleToggleModuleVisibility(key, next) {
    const val = Boolean(next);
    setModuleVisibility((prev) => {
      const updated = { ...prev, [key]: val };
      try {
        localStorage.setItem(MODULES_STORAGE_KEY, JSON.stringify(updated));
        if (key === 'mess') {
          localStorage.setItem(MESS_VISIBLE_STORAGE_KEY, String(val));
        }
      } catch {
        // ignore
      }
      return updated;
    });
    if (!val && activeTab === key) {
      setActiveTab('overview');
    }
  }

  function handleToggleAlertRule(ruleKey, next) {
    const val = Boolean(next);
    setAlertRules((prev) => {
      const updated = { ...prev, [ruleKey]: val };
      try {
        localStorage.setItem(ALERT_RULES_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  }

  // Academic dataset state
  const [loadingData, setLoadingData] = useState(true);
  const [dataError, setDataError] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [marks, setMarks] = useState([]);
  const [studyLogs, setStudyLogs] = useState([]);
  const [deadlines, setDeadlines] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [userSettings, setUserSettings] = useState(null);

  const loadAll = useCallback(async () => {
    if (!authReady) return;
    if (!isDemoMode && !user) return;
    setLoadingData(true);
    setDataError('');
    try {
      const all = await db.fetchAll();
      setSubjects(all.subjects || []);
      setMarks(all.marks || []);
      setStudyLogs(all.study_logs || []);
      setDeadlines(all.deadlines || []);
      setNotifications(all.notifications || []);
      setSchedule(all.schedule || []);
      setUserSettings(all.user_settings || null);
    } catch (err) {
      setDataError(err?.message || 'Failed to load data.');
    } finally {
      setLoadingData(false);
    }
  }, [authReady, isDemoMode, user, db]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const examWeights = useMemo(
    () => userSettings?.exam_weights || DEFAULT_EXAM_WEIGHTS,
    [userSettings]
  );

  // Auto-Mark Scheduled Classes as Present once today's scheduled end_time passes
  const autoMarkingRef = useRef(false);
  useEffect(() => {
    if (loadingData || !userSettings?.auto_mark_present || !schedule.length || !subjects.length) {
      return;
    }
    if (autoMarkingRef.current) return;

    const todayKey = todayIsoDate();
    const todayDay = new Date(nowMs).getDay();
    const currentMins = nowTimeMinutes(nowMs);
    const existingLog = userSettings.auto_mark_log || {};
    const todayMap = { ...(existingLog[todayKey] || {}) };
    const localCache = readLocalAutoMarkCache(activeUserId);

    const dueSlots = schedule.filter((slot) => {
      if (Number(slot.day_of_week) !== todayDay) return false;
      if (parseTimeToMinutes(slot.end_time) > currentMins) return false;
      const markKey = `${slot.subject_id || 'none'}:${todayKey}:${slot.id}`;
      return !todayMap[slot.id] && !localCache[markKey];
    });

    if (dueSlots.length === 0) return;

    autoMarkingRef.current = true;
    (async () => {
      try {
        const countsBySubject = new Map();
        const nextLocalCache = { ...localCache };
        for (const slot of dueSlots) {
          todayMap[slot.id] = 'present';
          const markKey = `${slot.subject_id || 'none'}:${todayKey}:${slot.id}`;
          nextLocalCache[markKey] = 'present';
          if (slot.subject_id) {
            countsBySubject.set(slot.subject_id, (countsBySubject.get(slot.subject_id) || 0) + 1);
          }
        }
        // Persist local lock immediately so a fast refresh never double-increments
        writeLocalAutoMarkCache(activeUserId, nextLocalCache);

        const updatedSubjects = [];
        for (const [subId, delta] of countsBySubject.entries()) {
          const sub = subjects.find((s) => s.id === subId);
          if (!sub) continue;
          const updated = await db.updateSubject(subId, {
            attended_classes: (Number(sub.attended_classes) || 0) + delta,
            total_classes: (Number(sub.total_classes) || 0) + delta,
          });
          if (updated) updatedSubjects.push(updated);
        }

        if (updatedSubjects.length > 0) {
          const map = new Map(updatedSubjects.map((s) => [s.id, s]));
          setSubjects((prev) => prev.map((s) => map.get(s.id) || s));
        }

        const nextLog = { ...existingLog, [todayKey]: todayMap };
        const savedSettings = await db.upsertUserSettings({ auto_mark_log: nextLog });
        if (savedSettings) setUserSettings(savedSettings);
      } catch {
        // ignore transient auto-mark errors
      } finally {
        autoMarkingRef.current = false;
      }
    })();
  }, [loadingData, nowMs, schedule, subjects, userSettings, db, activeUserId]);

  // Desktop alerts toggle
  const [desktopAlertsEnabled, setDesktopAlertsEnabled] = useState(() => {
    try {
      return localStorage.getItem(DESKTOP_ALERTS_KEY) === 'true';
    } catch {
      return false;
    }
  });

  async function handleToggleDesktopAlerts() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (!desktopAlertsEnabled) {
      let perm = Notification.permission;
      if (perm === 'default') {
        perm = await Notification.requestPermission();
      }
      if (perm === 'granted') {
        setDesktopAlertsEnabled(true);
        try {
          localStorage.setItem(DESKTOP_ALERTS_KEY, 'true');
        } catch {
          // ignore
        }
      }
    } else {
      setDesktopAlertsEnabled(false);
      try {
        localStorage.setItem(DESKTOP_ALERTS_KEY, 'false');
      } catch {
        // ignore
      }
    }
  }

  function sendDesktopNotification(title, body) {
    if (
      desktopAlertsEnabled &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification(title, { body });
    }
  }

  // Notification engine for 48h, 24h, and overdue deadlines
  useEffect(() => {
    if (loadingData || !deadlines.length) return;
    let dispatched = {};
    try {
      dispatched = JSON.parse(localStorage.getItem(ALERT_DISPATCHED_KEY) || '{}');
    } catch {
      dispatched = {};
    }

    const pendingToNotify = [];
    for (const d of deadlines) {
      if (d.status === 'Completed') continue;
      const meta = getDeadlineStatus(d.due_date, d.status, nowMs);
      let bucket = null;
      if (meta.urgency === 'overdue') bucket = 'overdue';
      else if (meta.urgency === 'critical') bucket = '24h';
      else if (meta.urgency === 'warning') bucket = '48h';
      if (!bucket) continue;

      const key = `${d.id}:${bucket}`;
      if (!dispatched[key]) {
        dispatched[key] = true;
        pendingToNotify.push({
          title:
            bucket === 'overdue'
              ? 'Deadline Overdue'
              : bucket === '24h'
                ? 'Due Within 24 Hours'
                : 'Due Within 48 Hours',
          message: `${d.title} (${meta.label})`,
          severity: bucket === 'warning' ? 'warning' : 'critical',
        });
      }
    }

    if (pendingToNotify.length > 0) {
      try {
        localStorage.setItem(ALERT_DISPATCHED_KEY, JSON.stringify(dispatched));
      } catch {
        // ignore
      }
      (async () => {
        for (const item of pendingToNotify) {
          try {
            const created = await db.createNotification(item);
            setNotifications((prev) => [created, ...prev]);
            sendDesktopNotification(item.title, item.message);
          } catch {
            // ignore notification write error
          }
        }
      })();
    }
  }, [deadlines, loadingData, nowMs, db]); // eslint-disable-line react-hooks/exhaustive-deps

  // Navigation & UI chrome state (expanded by default on desktop >= 1024px)
  const [activeTab, setActiveTab] = useState('overview');
  const [openErpSignal, setOpenErpSignal] = useState(0);
  const [schemeTargetCourse, setSchemeTargetCourse] = useState({ code: '', semester: null });
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddKind, setQuickAddKind] = useState('deadline');
  const searchInputRef = useRef(null);

  function handleNavigate(tab) {
    setActiveTab(tab);
  }

  function handleSelectSyllabusCourse(code, semester) {
    setSchemeTargetCourse({ code: code || '', semester: semester ?? null });
    setActiveTab('scheme');
  }

  function handleToggleUnit(courseCode, unitId) {
    if (!courseCode || !unitId) return;
    const key = `${courseCode}:${unitId}`;
    setCheckedUnits((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(SYLLABUS_PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  function handleSetUnitComplete(courseCode, unitId, isChecked) {
    if (!courseCode || !unitId) return;
    const key = `${courseCode}:${unitId}`;
    setCheckedUnits((prev) => {
      const next = { ...prev, [key]: Boolean(isChecked) };
      try {
        localStorage.setItem(SYLLABUS_PROGRESS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  // Keyboard shortcuts: '/' opens Command Palette, 'N' opens Quick Add Deadline
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        document.activeElement?.isContentEditable;
      const hasOpenDialog = Boolean(document.querySelector('dialog[open], [role="dialog"]'));
      if (isTyping || hasOpenDialog) return;

      if (e.key === '/') {
        e.preventDefault();
        setCommandPaletteOpen(true);
      } else if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setQuickAddKind('deadline');
        setQuickAddOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // CRUD handlers
  async function handleCreateSubject(payload) {
    const created = await db.createSubject(payload);
    setSubjects((prev) => [...prev, created]);
  }

  async function handleUpdateSubject(id, patch) {
    const updated = await db.updateSubject(id, patch);
    if (updated) {
      setSubjects((prev) => prev.map((s) => (s.id === id ? updated : s)));
    }
  }

  async function handleDeleteSubject(id) {
    await db.deleteSubject(id);
    setSubjects((prev) => prev.filter((s) => s.id !== id));
    setMarks((prev) => prev.filter((m) => m.subject_id !== id));
    setSchedule((prev) => prev.filter((slot) => slot.subject_id !== id));
  }

  async function handleBulkSyncAttendance(rows) {
    const updatedSubjects = await db.bulkSyncAttendance(rows);
    setSubjects(updatedSubjects);
  }

  const courseCleanupPlan = useMemo(() => planSubjectCleanup(subjects), [subjects]);
  const cleaningRef = useRef(false);
  const autoCleanedUserRef = useRef('');

  const handleCleanBrokenCourses = useCallback(async () => {
    if (cleaningRef.current) return { updated: 0, deleted: 0 };
    const plan = planSubjectCleanup(subjects);
    if (!plan.needsCleanup) {
      return { updated: 0, deleted: 0 };
    }

    cleaningRef.current = true;
    try {
      const deletedIds = new Set();
      for (const item of plan.toDelete) {
        await db.deleteSubject(item.subject.id);
        deletedIds.add(item.subject.id);
      }

      const updatedById = new Map();
      for (const item of plan.toUpdate) {
        const updated = await db.updateSubject(item.id, item.patch);
        if (updated) updatedById.set(item.id, updated);
      }

      setSubjects((prev) =>
        prev
          .filter((s) => !deletedIds.has(s.id))
          .map((s) => updatedById.get(s.id) || s)
      );
      if (deletedIds.size > 0) {
        setMarks((prev) => prev.filter((m) => !deletedIds.has(m.subject_id)));
        setSchedule((prev) => prev.filter((slot) => !deletedIds.has(slot.subject_id)));
      }
      return { updated: updatedById.size, deleted: deletedIds.size };
    } finally {
      cleaningRef.current = false;
    }
  }, [subjects, db]);

  // Safe auto-normalization migration when broken codes (PIET2026, ENGINEER, PROGRAMM, TUTORATT) exist
  useEffect(() => {
    if (loadingData || !subjects.length || !courseCleanupPlan.needsCleanup) return;
    const scopeKey = `${activeUserId}:${subjects.length}`;
    if (autoCleanedUserRef.current === scopeKey) return;
    autoCleanedUserRef.current = scopeKey;
    handleCleanBrokenCourses();
  }, [loadingData, subjects.length, courseCleanupPlan.needsCleanup, activeUserId, handleCleanBrokenCourses]);

  async function handleLoadSemesterPreset(presetCourses, presetLabel) {
    const existingByCode = new Map(
      subjects.map((s) => [String(s.code || '').toUpperCase(), s])
    );
    const rows = presetCourses.map((c) => {
      const existing = existingByCode.get(c.code.toUpperCase());
      return {
        code: c.code,
        name: c.name,
        type: c.type,
        credits: c.credits,
        attended_classes: existing ? Number(existing.attended_classes) || 0 : 0,
        total_classes: existing ? Number(existing.total_classes) || 0 : 0,
        matchedSubjectId: existing?.id || null,
      };
    });
    const updatedSubjects = await db.bulkSyncAttendance(rows);
    setSubjects(updatedSubjects);
    if (presetLabel) {
      setActiveCycleLabel(presetLabel);
      try {
        localStorage.setItem(ACTIVE_CYCLE_KEY, presetLabel);
      } catch {
        // ignore
      }
    }
    return rows.length;
  }

  // ?tcs_sync=<base64> Bookmarklet receiver (placed after subjects, loadingData, and navigation state)
  const [pendingTcsSyncRaw, setPendingTcsSyncRaw] = useState(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return params.get('tcs_sync') || '';
  });
  const [tcsSyncSaving, setTcsSyncSaving] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('tcs_sync')) {
      const raw = url.searchParams.get('tcs_sync') || '';
      if (raw) setPendingTcsSyncRaw(raw);
      url.searchParams.delete('tcs_sync');
      const cleaned = url.pathname + (url.search ? url.search : '') + url.hash;
      window.history.replaceState({}, document.title, cleaned || '/');
    }
  }, []);

  const tcsSyncPreview = useMemo(() => {
    if (!pendingTcsSyncRaw || loadingData) return [];
    return decodeTcsSyncParam(pendingTcsSyncRaw, subjects);
  }, [pendingTcsSyncRaw, loadingData, subjects]);

  async function handleConfirmTcsSync() {
    if (!tcsSyncPreview.length) {
      setPendingTcsSyncRaw('');
      return;
    }
    setTcsSyncSaving(true);
    try {
      await handleBulkSyncAttendance(tcsSyncPreview);
      setPendingTcsSyncRaw('');
      setActiveTab('attendance');
    } finally {
      setTcsSyncSaving(false);
    }
  }

  async function handleBulkUpdateTarget(target) {
    const updatedSubjects = await db.bulkUpdateTargetPercentage(target);
    setSubjects(updatedSubjects);
    setUserSettings((prev) => ({
      ...(prev || {}),
      default_target_percentage: target,
    }));
  }

  async function handleCreateMark(payload) {
    const saved = await db.createMark(payload);
    setMarks((prev) => {
      const exists = prev.some((m) => m.id === saved.id);
      if (exists) {
        return prev.map((m) => (m.id === saved.id ? saved : m));
      }
      return [saved, ...prev];
    });
  }

  async function handleUpdateMark(id, patch) {
    const updated = await db.updateMark(id, patch);
    if (updated) {
      setMarks((prev) => prev.map((m) => (m.id === id ? updated : m)));
    }
  }

  async function handleDeleteMark(id) {
    await db.deleteMark(id);
    setMarks((prev) => prev.filter((m) => m.id !== id));
  }

  const handleCreateStudyLog = useCallback(
    async (payload) => {
      const created = await db.createStudyLog(payload);
      setStudyLogs((prev) => [created, ...prev]);
    },
    [db]
  );

  async function handleDeleteStudyLog(id) {
    await db.deleteStudyLog(id);
    setStudyLogs((prev) => prev.filter((l) => l.id !== id));
  }

  async function handleCreateDeadline(payload) {
    const created = await db.createDeadline(payload);
    setDeadlines((prev) => [...prev, created]);
  }

  async function handleUpdateDeadline(id, patch) {
    const updated = await db.updateDeadline(id, patch);
    if (updated) {
      setDeadlines((prev) => prev.map((d) => (d.id === id ? updated : d)));
    }
  }

  async function handleDeleteDeadline(id) {
    await db.deleteDeadline(id);
    setDeadlines((prev) => prev.filter((d) => d.id !== id));
  }

  async function handleCreateScheduleSlot(payload) {
    const created = await db.createScheduleSlot(payload);
    setSchedule((prev) => [...prev, created]);
  }

  async function handleUpdateScheduleSlot(id, patch) {
    const updated = await db.updateScheduleSlot(id, patch);
    if (updated) {
      setSchedule((prev) => prev.map((slot) => (slot.id === id ? updated : slot)));
    }
  }

  async function handleDeleteScheduleSlot(id) {
    await db.deleteScheduleSlot(id);
    setSchedule((prev) => prev.filter((slot) => slot.id !== id));
  }

  async function handleToggleAutoMark(enabled) {
    const saved = await db.upsertUserSettings({ auto_mark_present: Boolean(enabled) });
    setUserSettings(saved);
  }

  async function handleMarkScheduleSlot(slot, nextStatus) {
    const todayKey = todayIsoDate();
    const existingLog = userSettings?.auto_mark_log || {};
    const todayMap = { ...(existingLog[todayKey] || {}) };
    const prevStatus = todayMap[slot.id] || null;

    if (prevStatus === nextStatus) return;

    const prevEff = slotEffect(prevStatus);
    const nextEff = slotEffect(nextStatus);
    const deltaAtt = nextEff.att - prevEff.att;
    const deltaTot = nextEff.tot - prevEff.tot;

    if (slot.subject_id && (deltaAtt !== 0 || deltaTot !== 0)) {
      const sub = subjects.find((s) => s.id === slot.subject_id);
      if (sub) {
        const nextTot = Math.max(0, (Number(sub.total_classes) || 0) + deltaTot);
        const nextAtt = Math.min(nextTot, Math.max(0, (Number(sub.attended_classes) || 0) + deltaAtt));
        await handleUpdateSubject(sub.id, {
          attended_classes: nextAtt,
          total_classes: nextTot,
        });
      }
    }

    todayMap[slot.id] = nextStatus;
    const localCache = readLocalAutoMarkCache(activeUserId);
    const markKey = `${slot.subject_id || 'none'}:${todayKey}:${slot.id}`;
    writeLocalAutoMarkCache(activeUserId, { ...localCache, [markKey]: nextStatus });

    const saved = await db.upsertUserSettings({
      auto_mark_log: { ...existingLog, [todayKey]: todayMap },
    });
    if (saved) setUserSettings(saved);
  }

  async function handleRegenerateSyncToken() {
    const saved = await db.regenerateSyncToken();
    setUserSettings(saved);
  }

  async function handleUpdateExamWeights(nextWeights) {
    const saved = await db.upsertUserSettings({ exam_weights: nextWeights });
    setUserSettings(saved);
  }

  async function handleMarkNotificationRead(id) {
    await db.markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
  }

  async function handleMarkAllNotificationsRead() {
    await db.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  async function handleImportBackup(bundle) {
    const next = await db.importBackup(bundle);
    setSubjects(next.subjects || []);
    setMarks(next.marks || []);
    setStudyLogs(next.study_logs || []);
    setDeadlines(next.deadlines || []);
    setNotifications(next.notifications || []);
    setSchedule(next.schedule || []);
    if (next.user_settings) setUserSettings(next.user_settings);
  }

  async function handleResetDemo() {
    if (!db.resetDemo) return;
    const seed = await db.resetDemo();
    setSubjects(seed.subjects);
    setMarks(seed.marks);
    setStudyLogs(seed.study_logs);
    setDeadlines(seed.deadlines);
    setNotifications(seed.notifications);
    setSchedule(seed.schedule || []);
    setUserSettings(seed.user_settings || null);
  }

  async function handleSignOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  }

  // Sidebar badge counts
  const lowAttendanceCount = useMemo(
    () =>
      subjects.filter(
        (s) =>
          !isAggregateBannerRow(s) &&
          s.total_classes > 0 &&
          calcAttendanceStats(s.attended_classes, s.total_classes, s.target_percentage)
            .percentage < (s.target_percentage || 75)
      ).length,
    [subjects]
  );

  const urgentDeadlineCount = useMemo(
    () =>
      deadlines.filter(
        (d) =>
          d.status !== 'Completed' &&
          getDeadlineStatus(d.due_date, d.status, nowMs).isUrgent
      ).length,
    [deadlines, nowMs]
  );

  // Mobile Pull-to-Refresh state (< 768px)
  const pullStartYRef = useRef(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [pullRefreshing, setPullRefreshing] = useState(false);

  const handleTouchStart = useCallback((e) => {
    if (typeof window === 'undefined' || window.innerWidth >= 768) return;
    if (window.scrollY > 2 || pullRefreshing) {
      pullStartYRef.current = null;
      return;
    }
    const targetTag = e.target?.tagName;
    if (targetTag === 'INPUT' || targetTag === 'SELECT' || targetTag === 'TEXTAREA') {
      pullStartYRef.current = null;
      return;
    }
    pullStartYRef.current = e.touches?.[0]?.clientY ?? null;
  }, [pullRefreshing]);

  const handleTouchMove = useCallback((e) => {
    if (pullStartYRef.current === null || pullRefreshing) return;
    if (window.scrollY > 2) {
      pullStartYRef.current = null;
      setPullDistance(0);
      return;
    }
    const currentY = e.touches?.[0]?.clientY ?? pullStartYRef.current;
    const rawDelta = currentY - pullStartYRef.current;
    if (rawDelta > 8) {
      setPullDistance(Math.min(96, Math.round(rawDelta * 0.55)));
    } else {
      setPullDistance(0);
    }
  }, [pullRefreshing]);

  const handleTouchEnd = useCallback(async () => {
    if (pullStartYRef.current === null) return;
    const reachedThreshold = pullDistance > 64;
    pullStartYRef.current = null;
    if (!reachedThreshold || pullRefreshing) {
      setPullDistance(0);
      return;
    }
    setPullRefreshing(true);
    setPullDistance(52);
    try {
      await Promise.all([
        loadAll(),
        showMessMenu ? loadMessMenu(true) : Promise.resolve(),
      ]);
    } finally {
      setPullRefreshing(false);
      setPullDistance(0);
    }
  }, [pullDistance, pullRefreshing, loadAll, showMessMenu, loadMessMenu]);

  // Full-page Auth gate only when Supabase IS configured, user is signed out, and Demo Mode wasn't chosen
  if (authReady && isSupabaseConfigured && !user && !demoFallbackActive) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#FAFAFA] p-4 dark:bg-[#09090B]">
        <div className="w-full max-w-sm rounded-2xl border border-[#E5E7EB] bg-white p-6 dark:border-white/[0.06] dark:bg-[#121215]">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="grid h-7 w-7 shrink-0 grid-cols-2 gap-0.5 rounded-lg border border-black/10 bg-zinc-900 p-1.5 dark:border-white/10 dark:bg-[#18181B]">
              <span className="rounded-[1px] bg-zinc-100" />
              <span className="rounded-[1px] bg-zinc-100/40" />
              <span className="rounded-[1px] bg-zinc-100/40" />
              <span className="rounded-[1px] border border-zinc-300/70" />
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
                CampusGrid
              </h1>
              <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                Academic &amp; Personal Analysis Platform
              </p>
            </div>
          </div>
          <AuthForm
            onAuthenticated={(u) => {
              setUser(u);
              setDemoFallbackActive(false);
            }}
            onUseDemo={() => {
              setUser(DEMO_USER);
              setDemoFallbackActive(true);
            }}
          />
        </div>
      </div>
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const nowDateObj = new Date(nowMs);
  const hourNow = nowDateObj.getHours();
  const greetingPrefix =
    hourNow < 12 ? 'Good morning' : hourNow < 17 ? 'Good afternoon' : 'Good evening';
  const weekdayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(nowDateObj);
  const firstNameRaw =
    user?.user_metadata?.full_name?.trim().split(/\s+/)[0] ||
    (() => {
      const prefix = String(user?.email || '').split('@')[0];
      if (!prefix || prefix.toLowerCase() === 'student') return 'Student';
      const part = prefix.split(/[._-]+/)[0];
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    })();
  const headerTitle =
    activeTab === 'overview' ? `${greetingPrefix}, ${firstNameRaw}` : currentNav.label;
  const headerSubtitle =
    activeTab === 'overview'
      ? `${weekdayLabel} · ${
          lowAttendanceCount === 0
            ? 'All courses above 75%'
            : `${lowAttendanceCount} ${lowAttendanceCount === 1 ? 'course' : 'courses'} below 75%`
        }`
      : '';

  return (
    <TimerProvider subjects={subjects} onCreateStudyLog={handleCreateStudyLog}>
      <div className="flex min-h-[100dvh] w-full overflow-x-hidden bg-[#FAFAFA] text-[#18181B] lg:overflow-x-clip dark:bg-[#09090B] dark:text-[#F4F4F5]">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => handleNavigate(tab)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          urgentDeadlineCount={urgentDeadlineCount}
          lowAttendanceCount={lowAttendanceCount}
          moduleVisibility={moduleVisibility}
        />

        <div
          className="flex min-w-0 flex-1 flex-col"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <Header
            pageTitle={headerTitle}
            pageSubtitle={headerSubtitle}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            notifications={notifications}
            onMarkNotificationRead={handleMarkNotificationRead}
            onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
            effectiveDark={effectiveDark}
            onQuickToggleTheme={handleQuickToggleTheme}
            onOpenQuickAdd={() => {
              setQuickAddKind('deadline');
              setQuickAddOpen(true);
            }}
            user={user}
            isDemoMode={isDemoMode}
            onOpenAuth={() => setAuthModalOpen(true)}
            onSignOut={handleSignOut}
          />

          {/* Mobile Pull-to-Refresh Pill */}
          {pullDistance > 16 || pullRefreshing ? (
            <div className="flex justify-center pt-2 md:hidden">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#18181B] px-3 py-1 text-xs text-[#F4F4F5]">
                <span
                  className={`h-2.5 w-2.5 rounded-full border-2 border-zinc-200 border-t-transparent ${
                    pullRefreshing || pullDistance > 64 ? 'animate-spin' : ''
                  }`}
                />
                <span>
                  {pullRefreshing
                    ? 'Syncing...'
                    : pullDistance > 64
                      ? 'Release to sync'
                      : 'Pull to sync'}
                </span>
              </div>
            </div>
          ) : null}

          <main className="mx-auto w-full min-w-0 max-w-[1400px] flex-1 px-4 py-5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:px-6 lg:py-6 lg:pb-6">
            {isDemoMode ? (
              <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs text-[#71717A] dark:border-white/[0.06] dark:bg-[#121215] dark:text-[#A1A1AA]">
                <span>
                  <strong className="font-medium text-[#18181B] dark:text-[#F4F4F5]">Demo Mode:</strong>{' '}
                  Changes are saved locally in this browser until you sign in with Supabase.
                </span>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="font-medium text-[#18181B] hover:underline dark:text-zinc-200"
                >
                  {isSupabaseConfigured ? 'Sign In to Sync' : 'Cloud Setup Info'}
                </button>
              </div>
            ) : null}

            {dataError ? (
              <div className="mb-4 rounded-md border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-400">
                {dataError}
              </div>
            ) : null}

            {loadingData ? (
              <SkeletonLoader />
            ) : (
              <>
                {activeTab === 'overview' ? (
                  <OverviewPage
                    subjects={subjects}
                    marks={marks}
                    studyLogs={studyLogs}
                    deadlines={deadlines}
                    schedule={schedule}
                    userSettings={userSettings}
                    examWeights={examWeights}
                    isDemoMode={isDemoMode}
                    messData={messData}
                    messCampus={messCampus}
                    messSeason={messSeason}
                    messOverrides={messOverrides}
                    showMessMenu={showMessMenu}
                    searchQuery={searchQuery}
                    onNavigate={handleNavigate}
                    onOpenAddSubject={() => {
                      setQuickAddKind('subject');
                      setQuickAddOpen(true);
                    }}
                    onOpenErpSync={() => {
                      setActiveTab('attendance');
                      setOpenErpSignal((n) => n + 1);
                    }}
                    onMarkScheduleSlot={handleMarkScheduleSlot}
                    nowMs={nowMs}
                  />
                ) : null}

                {activeTab === 'attendance' ? (
                  <AttendancePage
                    subjects={subjects}
                    schedule={schedule}
                    userSettings={userSettings}
                    searchQuery={searchQuery}
                    openErpSignal={openErpSignal}
                    needsCourseCleanup={courseCleanupPlan.needsCleanup}
                    onCleanCourses={handleCleanBrokenCourses}
                    onUpdateSubject={handleUpdateSubject}
                    onBulkSyncAttendance={handleBulkSyncAttendance}
                    onCreateScheduleSlot={handleCreateScheduleSlot}
                    onDeleteScheduleSlot={handleDeleteScheduleSlot}
                    onToggleAutoMark={handleToggleAutoMark}
                    onOpenAddSubject={() => {
                      setQuickAddKind('subject');
                      setQuickAddOpen(true);
                    }}
                    onNavigateSettings={() => handleNavigate('settings')}
                  />
                ) : null}

                {activeTab === 'marks' && moduleVisibility.marks ? (
                  <MarksPage
                    subjects={subjects}
                    marks={marks}
                    examWeights={examWeights}
                    searchQuery={searchQuery}
                    onCreateMark={handleCreateMark}
                    onUpdateMark={handleUpdateMark}
                    onDeleteMark={handleDeleteMark}
                  />
                ) : null}

                {activeTab === 'scheme' && moduleVisibility.scheme ? (
                  <SchemePage
                    subjects={subjects}
                    searchQuery={searchQuery}
                    checkedUnits={checkedUnits}
                    activeCycleLabel={activeCycleLabel}
                    initialCourseCode={schemeTargetCourse.code}
                    onToggleUnit={handleToggleUnit}
                    onCreateSubject={handleCreateSubject}
                    onDeleteSubject={handleDeleteSubject}
                    onLoadSemesterPreset={handleLoadSemesterPreset}
                  />
                ) : null}

                {activeTab === 'study' && moduleVisibility.study ? (
                  <StudyPage
                    subjects={subjects}
                    studyLogs={studyLogs}
                    searchQuery={searchQuery}
                    onCreateStudyLog={handleCreateStudyLog}
                    onDeleteStudyLog={handleDeleteStudyLog}
                  />
                ) : null}

                {activeTab === 'deadlines' ? (
                  <DeadlinesPage
                    subjects={subjects}
                    deadlines={deadlines}
                    searchQuery={searchQuery}
                    nowMs={nowMs}
                    onCreateDeadline={handleCreateDeadline}
                    onUpdateDeadline={handleUpdateDeadline}
                    onDeleteDeadline={handleDeleteDeadline}
                  />
                ) : null}

                {activeTab === 'mess' && showMessMenu ? (
                  <MessPage
                    messData={messData}
                    loadingMess={loadingMess}
                    syncingMess={syncingMess}
                    campus={messCampus}
                    season={messSeason}
                    onSelectCampus={handleSelectMessCampus}
                    onSelectSeason={handleSelectMessSeason}
                    onRefreshMess={loadMessMenu}
                    nowMs={nowMs}
                    searchQuery={searchQuery}
                  />
                ) : null}

                {activeTab === 'settings' ? (
                  <SettingsPage
                    subjects={subjects}
                    marks={marks}
                    studyLogs={studyLogs}
                    deadlines={deadlines}
                    notifications={notifications}
                    schedule={schedule}
                    userSettings={userSettings}
                    themePreference={themePreference}
                    systemDark={systemDark}
                    onSetThemePreference={setThemePreference}
                    moduleVisibility={moduleVisibility}
                    onToggleModuleVisibility={handleToggleModuleVisibility}
                    desktopAlertsEnabled={desktopAlertsEnabled}
                    onToggleDesktopAlerts={handleToggleDesktopAlerts}
                    onTestDesktopAlert={() =>
                      sendDesktopNotification(
                        'CampusGrid Alert Test',
                        'Desktop deadline reminders are active.'
                      )
                    }
                    detentionWarningsEnabled={alertRules.detention}
                    mteRemindersEnabled={alertRules.mte}
                    onToggleAlertRule={handleToggleAlertRule}
                    onBulkUpdateTarget={handleBulkUpdateTarget}
                    onImportBackup={handleImportBackup}
                    onResetDemo={handleResetDemo}
                    onRegenerateSyncToken={handleRegenerateSyncToken}
                    onLoadSemesterPreset={handleLoadSemesterPreset}
                    onNavigate={handleNavigate}
                    activeCycleLabel={activeCycleLabel}
                    isDemoMode={isDemoMode}
                  />
                ) : null}
              </>
            )}
          </main>
        </div>

        <QuickAddModal
          open={quickAddOpen}
          onClose={() => setQuickAddOpen(false)}
          initialKind={quickAddKind}
          subjects={subjects}
          onCreateDeadline={handleCreateDeadline}
          onCreateStudyLog={handleCreateStudyLog}
          onCreateMark={handleCreateMark}
          onCreateSubject={handleCreateSubject}
        />

        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={(u) => {
            setUser(u);
            setDemoFallbackActive(false);
          }}
          onUseDemo={() => {
            setUser(DEMO_USER);
            setDemoFallbackActive(true);
          }}
        />

        <TimerConnectedChrome
          commandPaletteOpen={commandPaletteOpen}
          setCommandPaletteOpen={setCommandPaletteOpen}
          subjects={subjects}
          moduleVisibility={moduleVisibility}
          onNavigate={handleNavigate}
          onSelectSyllabusCourse={handleSelectSyllabusCourse}
          onQuickAddDeadline={() => {
            setQuickAddKind('deadline');
            setQuickAddOpen(true);
          }}
          onRefreshMess={() => loadMessMenu(true)}
          onMarkSyllabusUnitComplete={handleSetUnitComplete}
          activeTab={activeTab}
          showMessMenu={showMessMenu}
          urgentDeadlineCount={urgentDeadlineCount}
          lowAttendanceCount={lowAttendanceCount}
        />

        {/* Bookmarklet ?tcs_sync= Import Confirmation Modal */}
        <ModalDialog
          open={Boolean(pendingTcsSyncRaw && !loadingData)}
          onClose={() => setPendingTcsSyncRaw('')}
          title={`Import ${tcsSyncPreview.length} Courses from TCS iON?`}
          subtitle="Review the parsed attendance counts before syncing to your workspace."
          maxWidthClass="max-w-2xl"
        >
          {tcsSyncPreview.length === 0 ? (
            <div className="space-y-3">
              <p className="text-xs text-red-600 dark:text-red-400">
                Could not decode any valid attendance rows from the bookmarklet payload.
              </p>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setPendingTcsSyncRaw('')}
                  className="rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#71717A] dark:border-[#22262E] dark:text-[#A1A1AA]"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="table-wrapper max-h-64 rounded-md border border-[#E5E7EB] dark:border-[#22262E]">
                <table>
                  <thead>
                    <tr className="border-b border-[#E5E7EB] bg-zinc-50 text-left text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:border-[#22262E] dark:bg-[#09090B] dark:text-[#A1A1AA]">
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Course</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2 text-right">Attended</th>
                      <th className="px-3 py-2 text-right">%</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] text-xs dark:divide-[#22262E]">
                    {tcsSyncPreview.map((row) => {
                      const pct = ((row.attended_classes / row.total_classes) * 100).toFixed(1);
                      return (
                        <tr key={row.id}>
                          <td className="px-3 py-2 font-mono text-[11px] font-medium">{row.code}</td>
                          <td className="px-3 py-2">{row.name}</td>
                          <td className="px-3 py-2 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                            {row.type}
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right font-mono">
                            {row.attended_classes}/{row.total_classes}
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right font-mono">{pct}%</td>
                          <td className="px-3 py-2 text-right font-mono text-[11px]">
                            {row.matchedSubjectId ? (
                              <span className="text-emerald-600 dark:text-emerald-400">Update</span>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400">Create</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingTcsSyncRaw('')}
                  className="ui-transition rounded-md border border-[#E5E7EB] px-3 py-1.5 text-xs font-medium text-[#71717A] hover:bg-zinc-100 dark:border-[#22262E] dark:text-[#A1A1AA] dark:hover:bg-zinc-900"
                >
                  Discard
                </button>
                <button
                  type="button"
                  disabled={tcsSyncSaving}
                  onClick={handleConfirmTcsSync}
                  className="ui-transition rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {tcsSyncSaving ? 'Importing...' : `Import ${tcsSyncPreview.length} Courses`}
                </button>
              </div>
            </div>
          )}
        </ModalDialog>
      </div>
    </TimerProvider>
  );
}
