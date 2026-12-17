import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ArrowRight,
  Timer,
  Plus,
  BookOpen,
  BookMarked,
  RefreshCw,
} from 'lucide-react';
import { NAV_ITEMS } from './Sidebar';
import { PIET_COURSES } from '../data/pietScheme2026';

export function CommandPalette({
  open,
  onClose,
  subjects = [],
  moduleVisibility = { mess: true, study: true, scheme: true, marks: true },
  onNavigate,
  onSelectSyllabusCourse,
  onStartFocusMode,
  onQuickAddDeadline,
  onRefreshMess,
}) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const commands = useMemo(() => {
    const list = [];

    // 1. Navigation Pages
    for (const nav of NAV_ITEMS) {
      if (nav.moduleKey && moduleVisibility[nav.moduleKey] === false) continue;
      list.push({
        id: `nav-${nav.id}`,
        group: 'PAGES',
        title: nav.label,
        subtitle: nav.section,
        keywords: `${nav.label} ${nav.section}`,
        icon: nav.icon,
        run: () => onNavigate(nav.id),
      });
    }

    // 2. Quick Actions
    list.push({
      id: 'act-focus',
      group: 'ACTIONS',
      title: 'Launch Focus Studio',
      subtitle: 'Shift + F',
      keywords: 'focus pomodoro timer zen studio',
      icon: Timer,
      run: () => onStartFocusMode?.(),
    });
    list.push({
      id: 'act-deadline',
      group: 'ACTIONS',
      title: 'Add New Deadline',
      subtitle: 'N',
      keywords: 'new deadline assignment task exam',
      icon: Plus,
      run: () => onQuickAddDeadline?.(),
    });
    if (moduleVisibility.mess !== false) {
      list.push({
        id: 'act-mess-sync',
        group: 'ACTIONS',
        title: 'Sync Live Mess Menu',
        subtitle: 'Poornima Portal',
        keywords: 'mess menu breakfast lunch dinner sync',
        icon: RefreshCw,
        run: () => {
          onRefreshMess?.(true);
          onNavigate('mess');
        },
      });
    }

    // 3. Enrolled Courses
    for (const sub of subjects) {
      list.push({
        id: `sub-${sub.id}`,
        group: 'ENROLLED COURSES',
        title: `${sub.code} — ${sub.name}`,
        subtitle: `${sub.attended_classes}/${sub.total_classes} attended`,
        keywords: `${sub.code} ${sub.name} attendance`,
        icon: BookOpen,
        run: () => onNavigate('attendance'),
      });
    }

    // 4. PIET Scheme Courses & Syllabus Units (filtered when searching)
    for (const c of PIET_COURSES) {
      list.push({
        id: `scheme-${c.code}`,
        group: 'SYLLABUS & SCHEME',
        title: `${c.code} — ${c.name}`,
        subtitle: `Sem ${c.semester || 'MC'} · ${c.credits} cr`,
        keywords: `${c.code} ${c.name} ${c.category} syllabus`,
        icon: BookMarked,
        run: () => onSelectSyllabusCourse?.(c.code, c.semester),
      });
      for (const u of c.syllabus || []) {
        list.push({
          id: `unit-${c.code}-${u.id}`,
          group: 'SYLLABUS UNITS',
          title: `${c.code} · ${u.title}`,
          subtitle: u.topics,
          keywords: `${c.code} ${c.name} ${u.title} ${u.topics}`,
          icon: BookMarked,
          run: () => onSelectSyllabusCourse?.(c.code, c.semester),
        });
      }
    }

    return list;
  }, [
    subjects,
    moduleVisibility,
    onNavigate,
    onSelectSyllabusCourse,
    onStartFocusMode,
    onQuickAddDeadline,
    onRefreshMess,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return commands.filter((c) => c.group !== 'SYLLABUS UNITS').slice(0, 14);
    }
    return commands
      .filter((c) => c.keywords.toLowerCase().includes(q) || c.title.toLowerCase().includes(q))
      .slice(0, 18);
  }, [commands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) =>
          filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].run();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[1px] md:items-start md:px-4 md:pt-16"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-md:sheet-slide-up max-md:max-h-[85dvh] max-md:rounded-b-none max-md:rounded-t-2xl max-md:pb-[env(safe-area-inset-bottom)] w-full max-w-xl overflow-hidden rounded-2xl border border-[#E5E7EB] bg-white dark:border-white/[0.06] dark:bg-[#121215]">
        <div className="flex justify-center pt-2 md:hidden">
          <span className="h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
        </div>
        <div className="flex items-center gap-2.5 border-b border-[#E5E7EB] px-4 py-3 dark:border-white/[0.06]">
          <Search className="h-4 w-4 shrink-0 text-[#71717A]" strokeWidth={1.5} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, course, syllabus unit, or action..."
            className="w-full bg-transparent text-base text-[#18181B] outline-none placeholder:text-[#71717A] md:text-xs dark:text-[#F4F4F5] dark:placeholder:text-[#71717A]"
          />
          <kbd className="rounded-md border border-[#E5E7EB] px-1.5 py-0.5 text-[10px] font-medium text-[#71717A] dark:border-white/[0.08]">
            Esc
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
              No matching pages, courses, or syllabus units.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`ui-transition flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs ${
                    selected
                      ? 'bg-zinc-100 text-zinc-950 dark:bg-white/[0.08] dark:text-[#F4F4F5]'
                      : 'text-[#18181B] hover:bg-zinc-50 dark:text-[#F4F4F5] dark:hover:bg-[#18181B]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        selected ? 'text-[#18181B] dark:text-zinc-100' : 'text-[#71717A] dark:text-[#A1A1AA]'
                      }`}
                      strokeWidth={1.5}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.title}</p>
                      <p className="truncate text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                        {item.group} · {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="h-3 w-3 shrink-0 opacity-50" strokeWidth={1.5} />
                </button>
              );
            })
          )}
        </div>

        {/* Keyboard Shortcuts Reference Footer */}
        <div className="hidden items-center justify-between border-t border-[#E5E7EB] px-4 py-2 text-[11px] text-[#71717A] md:flex dark:border-white/[0.06]">
          <span>Shortcuts</span>
          <div className="flex items-center gap-3">
            <span>Ctrl+K Palette</span>
            <span>Shift+F Focus Studio</span>
            <span>N New Deadline</span>
          </div>
        </div>
      </div>
    </div>
  );
}
