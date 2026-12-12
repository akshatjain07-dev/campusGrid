import React, { useMemo, useRef, useState } from 'react';
import {
  Printer,
  Download,
  Upload,
  Bell,
  RotateCcw,
  Copy,
  Check,
  RefreshCw,
  Minus,
  Plus,
  Eye,
  EyeOff,
} from 'lucide-react';
import { SEMESTER_PRESETS, getPresetCourses } from '../data/pietScheme2026';

export function SettingsPage({
  subjects,
  marks,
  studyLogs,
  deadlines,
  notifications,
  schedule = [],
  userSettings,
  themePreference,
  systemDark,
  onSetThemePreference,
  moduleVisibility = { mess: true, study: true, scheme: true, marks: true },
  onToggleModuleVisibility,
  desktopAlertsEnabled,
  onToggleDesktopAlerts,
  onTestDesktopAlert,
  detentionWarningsEnabled = true,
  mteRemindersEnabled = true,
  onToggleAlertRule,
  onBulkUpdateTarget,
  onImportBackup,
  onResetDemo,
  onRegenerateSyncToken,
  onLoadSemesterPreset,
  onNavigate,
  activeCycleLabel = 'PIET 2026–27',
  isDemoMode,
}) {
  const fileInputRef = useRef(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedToken, setCopiedToken] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [presetKey, setPresetKey] = useState('sem1_cycle_a');
  const [loadingPreset, setLoadingPreset] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const syncToken = userSettings?.sync_token || '';
  const targetThreshold = Number(userSettings?.default_target_percentage) || 75;
  const notifSupported = typeof window !== 'undefined' && 'Notification' in window;
  const notifPermission = notifSupported ? Notification.permission : 'unsupported';

  const storageSummary = useMemo(() => {
    const bytes = new Blob([
      JSON.stringify({ subjects, marks, studyLogs, deadlines, notifications, schedule }),
    ]).size;
    return `${(bytes / 1024).toFixed(1)} KB`;
  }, [subjects, marks, studyLogs, deadlines, notifications, schedule]);

  function handleExportJson() {
    const bundle = {
      exported_at: new Date().toISOString(),
      version: 2,
      subjects,
      marks,
      study_logs: studyLogs,
      deadlines,
      notifications,
      schedule,
      user_settings: userSettings,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `campusgrid-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('JSON backup exported.');
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await onImportBackup(parsed);
      setStatusMsg('Backup imported successfully.');
    } catch (err) {
      setStatusMsg(`Import failed: ${err?.message || 'Invalid JSON file.'}`);
    } finally {
      e.target.value = '';
    }
  }

  async function handleCopyToken() {
    if (!syncToken) return;
    try {
      await navigator.clipboard.writeText(syncToken);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    } catch {
      setStatusMsg('Clipboard permission denied.');
    }
  }

  async function handleRegenerateToken() {
    if (!onRegenerateSyncToken) return;
    setRegenerating(true);
    try {
      await onRegenerateSyncToken();
      setStatusMsg('Sync token regenerated.');
    } finally {
      setRegenerating(false);
    }
  }

  async function handleLoadScheme() {
    const preset = SEMESTER_PRESETS[presetKey];
    const courses = getPresetCourses(presetKey);
    if (!preset || !courses.length || !onLoadSemesterPreset) return;
    setLoadingPreset(true);
    try {
      const count = await onLoadSemesterPreset(courses, preset.label);
      setStatusMsg(`Loaded ${preset.label} (${count} courses).`);
    } finally {
      setLoadingPreset(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-balance text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
            Settings &amp; Sync
          </h1>
          <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
            Appearance, modular sidebar toggles, TCS iON sync, alert thresholds, and scheme data.
          </p>
        </div>

        <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
          <button
            type="button"
            onClick={() => window.print()}
            className="obsidian-card ui-transition inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 sm:min-h-0 sm:w-auto dark:hover:bg-[#16161B]"
          >
            <Printer className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Print PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="obsidian-card ui-transition inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 sm:min-h-0 sm:w-auto dark:hover:bg-[#16161B]"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="obsidian-card ui-transition inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 sm:min-h-0 sm:w-auto dark:hover:bg-[#16161B]"
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Import JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>

      {statusMsg ? (
        <div className="obsidian-card border-[#10B981]/40 px-3.5 py-2 text-xs text-emerald-700 dark:text-[#10B981]">
          {statusMsg}
        </div>
      ) : null}

      {/* 4 Flat Cards in a 2x2 Grid */}
      <div className="no-print grid grid-cols-1 gap-3 lg:grid-cols-2">
        {/* Card 1: Appearance & Modules */}
        <section className="obsidian-card space-y-4 p-4">
          <div>
            <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
              Appearance &amp; Modules
            </h2>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {[
                { id: 'dark', label: 'Dark' },
                { id: 'light', label: 'Light' },
                { id: 'system', label: `System (${systemDark ? 'Dark' : 'Light'})` },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSetThemePreference(opt.id)}
                  className={`ui-transition rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                    themePreference === opt.id
                      ? 'border-[#10B981] bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981]'
                      : 'border-[#E5E7EB] text-[#71717A] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t border-[#E5E7EB] pt-3 dark:border-[#22262E]">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Sidebar &amp; Dashboard Modules
            </p>
            {[
              { key: 'mess', label: 'Hostel Mess Menu' },
              { key: 'study', label: 'Study Pomodoro' },
              { key: 'scheme', label: 'Syllabus Progress' },
              { key: 'marks', label: 'GPA Calculator' },
            ].map((mod) => {
              const enabled = moduleVisibility[mod.key] !== false;
              return (
                <div key={mod.key} className="flex items-center justify-between text-xs">
                  <span className="text-[#18181B] dark:text-[#F4F4F5]">{mod.label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => onToggleModuleVisibility?.(mod.key, !enabled)}
                    className={`ui-transition rounded border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                      enabled
                        ? 'border-[#10B981] bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981]'
                        : 'border-[#E5E7EB] text-[#71717A] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA]'
                    }`}
                  >
                    {enabled ? 'Shown' : 'Hidden'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Card 2: TCS iON Auto-Sync */}
        <section className="obsidian-card flex flex-col justify-between space-y-4 p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                TCS iON Auto-Sync
              </h2>
              <span className="rounded bg-[#10B981]/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-[#10B981]">
                {isDemoMode ? 'Local Mode' : 'Supabase RPC Active'}
              </span>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Personal Sync Token
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type={showToken ? 'text' : 'password'}
                  readOnly
                  value={syncToken || 'Initializing...'}
                  aria-label="Sync Token"
                  className="w-full rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1.5 font-mono text-xs text-[#18181B] outline-none dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#F4F4F5]"
                />
                <button
                  type="button"
                  onClick={() => setShowToken((v) => !v)}
                  aria-label={showToken ? 'Hide token' : 'Show token'}
                  className="obsidian-elevated p-1.5 text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                >
                  {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleCopyToken}
                  className="obsidian-elevated inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium"
                >
                  {copiedToken ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedToken ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={handleRegenerateToken}
                  aria-label="Regenerate sync token"
                  className="obsidian-elevated p-1.5 text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${regenerating ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 border-t border-[#E5E7EB] pt-3 sm:flex sm:flex-wrap sm:items-center dark:border-[#22262E]">
            <button
              type="button"
              onClick={() => onNavigate?.('attendance')}
              className="obsidian-elevated min-h-[40px] w-full px-3 py-1.5 text-center text-xs font-medium hover:border-[#10B981] sm:min-h-0 sm:w-auto"
            >
              Bookmarklet Setup
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('attendance')}
              className="obsidian-elevated min-h-[40px] w-full px-3 py-1.5 text-center text-xs font-medium hover:border-[#10B981] sm:min-h-0 sm:w-auto"
            >
              Extension Setup (/chrome-extension)
            </button>
          </div>
        </section>

        {/* Card 3: Alerts & Rules */}
        <section className="obsidian-card space-y-3 p-4">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
            Alerts &amp; Rules
          </h2>

          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                Desktop Alerts ({notifPermission})
              </p>
              <p className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                Browser notifications only trigger while a CampusGrid tab is open.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {desktopAlertsEnabled ? (
                <button
                  type="button"
                  onClick={onTestDesktopAlert}
                  className="font-mono text-[11px] text-[#10B981] hover:underline"
                >
                  Test
                </button>
              ) : null}
              <button
                type="button"
                role="switch"
                aria-checked={desktopAlertsEnabled}
                onClick={onToggleDesktopAlerts}
                className={`ui-transition inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium ${
                  desktopAlertsEnabled
                    ? 'border-[#10B981] bg-[#10B981] font-semibold text-[#070709]'
                    : 'border-[#E5E7EB] text-[#71717A] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA]'
                }`}
              >
                <Bell className="h-3 w-3" strokeWidth={1.5} />
                <span>{desktopAlertsEnabled ? 'On' : 'Off'}</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-2.5 text-xs dark:border-[#22262E]">
            <span className="text-[#18181B] dark:text-[#F4F4F5]">Target Attendance Threshold</span>
            <div className="inline-flex items-center gap-1 font-mono">
              <button
                type="button"
                onClick={() => onBulkUpdateTarget?.(Math.max(50, targetThreshold - 5))}
                aria-label="Decrease target threshold"
                className="obsidian-elevated p-1 text-[#71717A] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="tabular-nums w-12 text-center font-semibold text-[#10B981]">
                {targetThreshold}%
              </span>
              <button
                type="button"
                onClick={() => onBulkUpdateTarget?.(Math.min(95, targetThreshold + 5))}
                aria-label="Increase target threshold"
                className="obsidian-elevated p-1 text-[#71717A] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-[#18181B] dark:text-[#F4F4F5]">Detention Warning Alerts</span>
            <button
              type="button"
              role="switch"
              aria-checked={detentionWarningsEnabled}
              onClick={() => onToggleAlertRule?.('detention', !detentionWarningsEnabled)}
              className={`rounded border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                detentionWarningsEnabled
                  ? 'border-[#10B981] bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981]'
                  : 'border-[#E5E7EB] text-[#71717A] dark:border-[#22262E] dark:bg-[#16161B]'
              }`}
            >
              {detentionWarningsEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between text-xs">
            <span className="text-[#18181B] dark:text-[#F4F4F5]">MTE Assessment Reminders</span>
            <button
              type="button"
              role="switch"
              aria-checked={mteRemindersEnabled}
              onClick={() => onToggleAlertRule?.('mte', !mteRemindersEnabled)}
              className={`rounded border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                mteRemindersEnabled
                  ? 'border-[#10B981] bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981]'
                  : 'border-[#E5E7EB] text-[#71717A] dark:border-[#22262E] dark:bg-[#16161B]'
              }`}
            >
              {mteRemindersEnabled ? 'On' : 'Off'}
            </button>
          </div>
        </section>

        {/* Card 4: Scheme & Data */}
        <section className="obsidian-card flex flex-col justify-between space-y-4 p-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                Scheme &amp; Data
              </h2>
              <span className="font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                {subjects.length} courses · {storageSummary}
              </span>
            </div>

            <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
              Active Scheme: <strong className="text-[#18181B] dark:text-[#F4F4F5]">{activeCycleLabel}</strong>
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="PIET Scheme Preset"
                value={presetKey}
                onChange={(e) => setPresetKey(e.target.value)}
                className="min-w-[180px] flex-1 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs text-[#18181B] outline-none dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#F4F4F5]"
              >
                {Object.entries(SEMESTER_PRESETS).map(([k, p]) => (
                  <option key={k} value={k}>
                    {p.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={loadingPreset}
                onClick={handleLoadScheme}
                className="min-h-[40px] w-full rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070709] hover:bg-emerald-400 disabled:opacity-50 sm:min-h-0 sm:w-auto"
              >
                {loadingPreset ? 'Loading...' : 'Load PIET Scheme'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#E5E7EB] pt-3 dark:border-[#22262E]">
            <span className="text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              {isDemoMode ? 'Reset demo local store to seed state' : 'Workspace storage'}
            </span>
            {isDemoMode ? (
              confirmReset ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemo?.();
                      setConfirmReset(false);
                      setStatusMsg('Demo dataset reset.');
                    }}
                    className="rounded bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded border border-[#E5E7EB] px-2 py-1 text-xs dark:border-[#22262E]"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="ui-transition inline-flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-500 hover:bg-red-500 hover:text-white"
                >
                  <RotateCcw className="h-3 w-3" strokeWidth={1.5} />
                  <span>Reset Data</span>
                </button>
              )
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}
