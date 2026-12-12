import React from 'react';
import {
  LayoutGrid,
  CalendarCheck,
  Award,
  Timer,
  BellRing,
  Utensils,
  BookMarked,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', section: 'ACADEMICS', icon: LayoutGrid },
  { id: 'attendance', label: 'Attendance', section: 'ACADEMICS', icon: CalendarCheck },
  { id: 'marks', label: 'Marks & SGPA', section: 'ACADEMICS', icon: Award, moduleKey: 'marks' },
  { id: 'scheme', label: 'Syllabus', section: 'ACADEMICS', icon: BookMarked, moduleKey: 'scheme' },
  { id: 'study', label: 'Study Tracker', section: 'DAILY LIFE', icon: Timer, moduleKey: 'study' },
  { id: 'deadlines', label: 'Deadlines', section: 'DAILY LIFE', icon: BellRing },
  { id: 'mess', label: 'Mess Menu', section: 'DAILY LIFE', icon: Utensils, moduleKey: 'mess' },
  { id: 'settings', label: 'Settings', section: 'SYSTEM', icon: Settings },
];

const SECTIONS = ['ACADEMICS', 'DAILY LIFE', 'SYSTEM'];

export function Sidebar({
  activeTab,
  onSelectTab,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenCommandPalette,
  urgentDeadlineCount,
  lowAttendanceCount,
  moduleVisibility = { mess: true, study: true, scheme: true, marks: true },
}) {
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.moduleKey || moduleVisibility[item.moduleKey] !== false
  );

  const navContent = (isMobile = false) => {
    const isExpanded = !collapsed || isMobile;
    return (
      <div className="flex min-h-full w-full flex-col justify-between">
        <div className="w-full">
          {/* Brand Header */}
          <div
            className={`flex h-12 items-center justify-between border-b border-[#E5E7EB] dark:border-[#22262E] ${
              isExpanded ? 'px-4' : 'px-2'
            }`}
          >
            {isExpanded && (
              <div className="flex min-w-0 items-center gap-2 overflow-hidden">
                <div className="grid h-6 w-6 shrink-0 grid-cols-2 gap-0.5 rounded border border-[#E5E7EB] bg-zinc-950 p-1 dark:border-[#22262E]">
                  <span className="rounded-[1px] bg-[#10B981]" />
                  <span className="rounded-[1px] bg-[#10B981]/40" />
                  <span className="rounded-[1px] bg-[#10B981]/40" />
                  <span className="rounded-[1px] border border-[#10B981]" />
                </div>
                <span className="truncate text-sm font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
                  CampusGrid
                </span>
              </div>
            )}
            {isMobile ? (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation"
                className="ml-auto shrink-0 rounded p-1 text-[#71717A] hover:bg-zinc-100 dark:text-[#A1A1AA] dark:hover:bg-[#16161B]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className={`ui-transition shrink-0 rounded p-1 text-[#71717A] hover:bg-zinc-100 hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:bg-[#16161B] dark:hover:text-[#F4F4F5] ${
                  isExpanded ? 'ml-auto' : 'mx-auto'
                }`}
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
                ) : (
                  <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
                )}
              </button>
            )}
          </div>

          {/* Top Search / Command Palette Trigger */}
          <div className={isExpanded ? 'px-4 pt-3' : 'px-2 pt-2.5'}>
            {isExpanded ? (
              <button
                type="button"
                onClick={() => {
                  onOpenCommandPalette?.();
                  if (isMobile) onCloseMobile();
                }}
                className="ui-transition flex w-full items-center justify-between gap-2 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-1.5 text-left text-xs text-[#71717A] hover:border-zinc-400 hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA] dark:hover:border-zinc-600 dark:hover:text-[#F4F4F5]"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Search className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                  <span className="truncate">Search or jump...</span>
                </span>
                <kbd className="shrink-0 rounded border border-[#E5E7EB] px-1 py-0.5 font-mono text-[10px] dark:border-[#22262E]">
                  Ctrl K
                </kbd>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                title="Search or jump (Ctrl+K)"
                aria-label="Open command palette"
                className="ui-transition flex w-full items-center justify-center rounded-md border border-[#E5E7EB] bg-[#FAFAFA] p-2 text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
              >
                <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
              </button>
            )}
          </div>

          {/* Categorized Navigation */}
          <nav
            aria-label="Primary navigation"
            className={`space-y-4 py-3 ${isExpanded ? 'px-4' : 'px-2'}`}
          >
            {SECTIONS.map((section) => {
              const sectionItems = visibleItems.filter((item) => item.section === section);
              if (sectionItems.length === 0) return null;

              return (
                <div key={section}>
                  {isExpanded && (
                    <p className="mb-1.5 px-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                      {section}
                    </p>
                  )}
                  <div className="space-y-0.5">
                    {sectionItems.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      const badge =
                        item.id === 'attendance' && lowAttendanceCount > 0
                          ? lowAttendanceCount
                          : item.id === 'deadlines' && urgentDeadlineCount > 0
                            ? urgentDeadlineCount
                            : null;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectTab(item.id);
                            if (isMobile) onCloseMobile();
                          }}
                          title={!isExpanded ? item.label : undefined}
                          aria-current={active ? 'page' : undefined}
                          className={`ui-transition flex w-full items-center gap-2.5 rounded-md py-2 text-left text-xs font-medium ${
                            active
                              ? 'bg-emerald-500/10 text-emerald-700 dark:bg-[#10B981]/15 dark:text-[#10B981]'
                              : 'text-[#71717A] hover:bg-zinc-100 hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:bg-[#16161B] dark:hover:text-[#F4F4F5]'
                          } ${isExpanded ? 'px-2.5' : 'justify-center px-0'}`}
                        >
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                          {isExpanded && (
                            <span className="min-w-0 flex-1 truncate">{item.label}</span>
                          )}
                          {isExpanded && badge !== null ? (
                            <span className="tabular-nums shrink-0 rounded bg-red-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-red-600 dark:text-red-400">
                              {badge}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </div>

        {isExpanded && (
          <div className="border-t border-[#E5E7EB] px-4 py-3 dark:border-[#22262E]">
            <p className="px-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              Shortcuts
            </p>
            <div className="mt-1.5 space-y-1 px-0.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Command palette</span>
                <kbd className="shrink-0 rounded border border-[#E5E7EB] px-1.5 py-0.5 font-mono text-[10px] dark:border-[#22262E]">
                  Ctrl+K
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">Focus Studio</span>
                <kbd className="shrink-0 rounded border border-[#E5E7EB] px-1.5 py-0.5 font-mono text-[10px] dark:border-[#22262E]">
                  Shift+F
                </kbd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">New deadline</span>
                <kbd className="shrink-0 rounded border border-[#E5E7EB] px-1.5 py-0.5 font-mono text-[10px] dark:border-[#22262E]">
                  N
                </kbd>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop rail (>= 1024px) */}
      <aside
        className={`no-print sticky top-0 left-0 ml-0 hidden h-[100dvh] shrink-0 overflow-y-auto overflow-x-hidden border-r border-[#E5E7EB] bg-white dark:border-[#22262E] dark:bg-[#101013] lg:block ${
          collapsed ? 'w-14 min-w-[3.5rem]' : 'w-60 min-w-[15rem]'
        } ui-transition`}
      >
        {navContent(false)}
      </aside>

      {/* Mobile drawer (< 1024px) */}
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 border-r border-[#E5E7EB] bg-white dark:border-[#22262E] dark:bg-[#101013]">
            {navContent(true)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
