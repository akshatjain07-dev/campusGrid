import React, { useEffect, useState } from 'react';
import {
  LayoutGrid,
  CalendarCheck,
  Utensils,
  Timer,
  Menu,
  BellRing,
  Award,
  BookMarked,
  Settings,
  X,
  ChevronRight,
} from 'lucide-react';

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  onOpenFocus,
  moduleVisibility = { mess: true, study: true, scheme: true, marks: true },
  showMessMenu = true,
  focusRunning = false,
  urgentDeadlineCount = 0,
  lowAttendanceCount = 0,
}) {
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  const primaryItems = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid, action: () => onSelectTab('overview') },
    {
      id: 'attendance',
      label: 'Attendance',
      icon: CalendarCheck,
      badge: lowAttendanceCount > 0 ? lowAttendanceCount : null,
      action: () => onSelectTab('attendance'),
    },
    showMessMenu
      ? { id: 'mess', label: 'Mess', icon: Utensils, action: () => onSelectTab('mess') }
      : { id: 'deadlines', label: 'Deadlines', icon: BellRing, action: () => onSelectTab('deadlines') },
    { id: 'focus', label: 'Focus', icon: Timer, action: onOpenFocus, isFocus: true },
    { id: 'more', label: 'More', icon: Menu, action: () => setMoreOpen(true) },
  ];

  const moreLinks = [
    moduleVisibility.marks !== false
      ? { id: 'marks', label: 'Marks & SGPA', desc: 'MTE/ETE scores & target forecaster', icon: Award }
      : null,
    moduleVisibility.scheme !== false
      ? { id: 'scheme', label: 'Syllabus', desc: 'Enrolled courses & unit checklists', icon: BookMarked }
      : null,
    moduleVisibility.study !== false
      ? { id: 'study', label: 'Study Tracker', desc: 'Custom Pomodoro & session logs', icon: Timer }
      : null,
    {
      id: 'deadlines',
      label: 'Deadlines',
      desc: 'Assignments, exams & alerts',
      icon: BellRing,
      badge: urgentDeadlineCount > 0 ? urgentDeadlineCount : null,
    },
    { id: 'settings', label: 'Settings', desc: 'Sync token, rules & backups', icon: Settings },
  ].filter(Boolean);

  const isMoreActive = ['marks', 'scheme', 'study', 'deadlines', 'settings'].includes(activeTab);

  return (
    <>
      <nav
        aria-label="Mobile bottom navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-[#E5E7EB] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden dark:border-[#22262E] dark:bg-[#0B0B0E]/95"
      >
        <div className="flex items-stretch justify-around px-1">
          {primaryItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.id === 'more'
                ? moreOpen || isMoreActive
                : activeTab === item.id || (item.isFocus && focusRunning);
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className={`ui-transition relative flex min-h-[48px] min-w-[56px] flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 text-[10px] font-medium ${
                  active
                    ? 'text-emerald-600 dark:text-[#10B981]'
                    : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                }`}
              >
                <span className="relative">
                  <Icon className="h-4 w-4" strokeWidth={1.5} />
                  {item.badge ? (
                    <span className="tabular-nums absolute -right-2.5 -top-1 rounded-full bg-red-500 px-1 font-mono text-[9px] font-semibold leading-tight text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Slide-Up More Sheet (< 1024px) */}
      {moreOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More navigation"
          className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[1px] lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="sheet-slide-up max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border-t border-[#E5E7EB] bg-white pb-[calc(1rem+env(safe-area-inset-bottom))] dark:border-[#22262E] dark:border-t-white/[0.08] dark:bg-[#101013]">
            <div className="flex justify-center pt-2.5">
              <span className="h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>

            <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-3 dark:border-[#22262E]">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#71717A] dark:text-[#A1A1AA]">
                More Sections
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close sheet"
                className="rounded p-1 text-[#71717A] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="divide-y divide-[#E5E7EB] px-2 py-1 dark:divide-[#22262E]">
              {moreLinks.map((link) => {
                const Icon = link.icon;
                const active = activeTab === link.id;
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(link.id);
                      setMoreOpen(false);
                    }}
                    className={`ui-transition flex min-h-[52px] w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left ${
                      active
                        ? 'bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981]'
                        : 'text-[#18181B] hover:bg-zinc-50 dark:text-[#F4F4F5] dark:hover:bg-[#16161B]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="obsidian-elevated flex h-8 w-8 shrink-0 items-center justify-center">
                        <Icon className="h-4 w-4 text-[#10B981]" strokeWidth={1.5} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{link.label}</p>
                        <p className="truncate text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                          {link.desc}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {link.badge ? (
                        <span className="tabular-nums rounded bg-red-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-red-500">
                          {link.badge}
                        </span>
                      ) : null}
                      <ChevronRight className="h-4 w-4 text-[#71717A]" strokeWidth={1.5} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
