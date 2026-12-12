import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  User,
  LogOut,
  CheckCheck,
  X,
  Timer,
} from 'lucide-react';
import { formatShortDate } from '../lib/temporal';
import { useTimer } from '../context/TimerContext';

export function Header({
  pageTitle,
  searchQuery,
  onSearchChange,
  searchInputRef,
  onOpenMobileMenu,
  onOpenCommandPalette,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  effectiveDark,
  onQuickToggleTheme,
  onOpenQuickAdd,
  user,
  isDemoMode,
  onOpenAuth,
  onSignOut,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const notifRef = useRef(null);
  const userRef = useRef(null);
  const { running, focusMode, formattedClock, activeSubject, enterFocusMode } = useTimer();

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    const onDocClick = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (userRef.current && !userRef.current.contains(e.target)) {
        setUserOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  return (
    <header className="no-print sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white px-4 dark:border-[#22262E] dark:bg-[#101013]">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded p-1 text-[#71717A] hover:bg-zinc-100 lg:hidden dark:text-[#A1A1AA] dark:hover:bg-[#16161B]"
        >
          <Menu className="h-4 w-4" strokeWidth={1.5} />
        </button>
        <h2 className="truncate text-sm font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
          {pageTitle}
        </h2>
        {isDemoMode ? (
          <span className="hidden rounded border border-[#E5E7EB] bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#52525B] sm:inline-block dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA]">
            DEMO
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-2">
        {/* Minimized Running Timer Pill */}
        {running && !focusMode ? (
          <button
            type="button"
            onClick={enterFocusMode}
            title="Return to Focus Studio"
            className="ui-transition inline-flex items-center gap-1.5 rounded-md border border-[#10B981]/50 bg-[#10B981]/10 px-2.5 py-1 font-mono text-xs font-medium text-emerald-700 hover:bg-[#10B981]/20 dark:bg-[#16161B] dark:text-[#10B981]"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10B981]" />
            <Timer className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span className="tabular-nums">{formattedClock}</span>
            {activeSubject ? (
              <span className="hidden text-[10px] opacity-80 md:inline">
                {activeSubject.code}
              </span>
            ) : null}
          </button>
        ) : null}

        {/* Command Palette Mobile/Compact Trigger */}
        {onOpenCommandPalette ? (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette"
            className="ui-transition rounded-md border border-[#E5E7EB] p-1.5 text-[#71717A] hover:bg-zinc-100 hover:text-[#18181B] sm:hidden dark:border-[#22262E] dark:text-[#A1A1AA] dark:hover:bg-[#16161B] dark:hover:text-[#F4F4F5]"
          >
            <Search className="h-4 w-4" strokeWidth={1.5} />
          </button>
        ) : null}

        {/* Global filter search */}
        <div className="relative hidden sm:block">
          <Search
            className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#71717A]"
            strokeWidth={1.5}
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter view..."
            aria-label="Filter active view"
            className="ui-transition w-44 rounded-md border border-[#E5E7EB] bg-[#FAFAFA] py-1 pl-8 pr-6 text-xs text-[#18181B] outline-none focus:w-60 focus:border-emerald-600 dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#F4F4F5] dark:focus:border-[#10B981]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1.5 rounded p-0.5 text-[#71717A] hover:text-[#18181B] dark:hover:text-[#F4F4F5]"
            >
              <X className="h-3 w-3" strokeWidth={1.5} />
            </button>
          ) : null}
        </div>

        {/* Quick Add */}
        <button
          type="button"
          onClick={onOpenQuickAdd}
          className="ui-transition flex items-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span className="hidden sm:inline">Quick Add</span>
        </button>

        {/* Light / Dark Toggle */}
        <button
          type="button"
          onClick={onQuickToggleTheme}
          aria-label={effectiveDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={effectiveDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="ui-transition rounded-md border border-[#E5E7EB] p-1.5 text-[#71717A] hover:bg-zinc-100 hover:text-[#18181B] dark:border-[#22262E] dark:text-[#A1A1AA] dark:hover:bg-zinc-900 dark:hover:text-[#F4F4F5]"
        >
          {effectiveDark ? (
            <Sun className="h-4 w-4" strokeWidth={1.5} />
          ) : (
            <Moon className="h-4 w-4" strokeWidth={1.5} />
          )}
        </button>

        {/* Notification Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label={`Notifications (${unreadCount} unread)`}
            className="ui-transition relative rounded-md border border-[#E5E7EB] p-1.5 text-[#71717A] hover:bg-zinc-100 hover:text-[#18181B] dark:border-[#22262E] dark:text-[#A1A1AA] dark:hover:bg-zinc-900 dark:hover:text-[#F4F4F5]"
          >
            <Bell className="h-4 w-4" strokeWidth={1.5} />
            {unreadCount > 0 ? (
              <span className="tabular-nums absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-semibold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            ) : null}
          </button>

          {notifOpen ? (
            <div className="absolute right-0 mt-2 w-80 rounded-lg border border-[#E5E7EB] bg-white dark:border-[#22262E] dark:bg-[#111114]">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-3 py-2 dark:border-[#22262E]">
                <span className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                  Notifications
                </span>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    <CheckCheck className="h-3 w-3" strokeWidth={1.5} />
                    <span>Mark all read</span>
                  </button>
                ) : null}
              </div>
              <div className="max-h-72 divide-y divide-[#E5E7EB] overflow-y-auto dark:divide-[#22262E]">
                {notifications.length === 0 ? (
                  <p className="p-4 text-center text-xs text-[#71717A] dark:text-[#A1A1AA]">
                    No notifications recorded.
                  </p>
                ) : (
                  notifications.slice(0, 15).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onMarkNotificationRead(n.id)}
                      className={`ui-transition block w-full px-3 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900 ${
                        n.is_read ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                          {n.title}
                        </span>
                        {!n.is_read ? (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              n.severity === 'critical'
                                ? 'bg-red-500'
                                : n.severity === 'warning'
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                            }`}
                          />
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                        {n.message}
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
                        {formatShortDate(n.created_at)}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* User Auth menu */}
        <div className="relative" ref={userRef}>
          <button
            type="button"
            onClick={() => setUserOpen((v) => !v)}
            aria-label="User account menu"
            className="ui-transition flex items-center gap-1.5 rounded-md border border-[#E5E7EB] px-2 py-1.5 text-xs font-medium text-[#18181B] hover:bg-zinc-100 dark:border-[#22262E] dark:text-[#F4F4F5] dark:hover:bg-zinc-900"
          >
            <User className="h-3.5 w-3.5 text-[#71717A] dark:text-[#A1A1AA]" strokeWidth={1.5} />
            <span className="hidden max-w-28 truncate lg:inline">
              {user?.email || 'Demo Student'}
            </span>
          </button>

          {userOpen ? (
            <div className="absolute right-0 mt-2 w-56 rounded-lg border border-[#E5E7EB] bg-white p-1.5 dark:border-[#22262E] dark:bg-[#111114]">
              <div className="border-b border-[#E5E7EB] px-2.5 py-2 dark:border-[#22262E]">
                <p className="truncate text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  {user?.email || 'student@campusgrid.local'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                  {isDemoMode ? 'LocalStorage Demo Store' : 'Supabase RLS Sync'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUserOpen(false);
                  onOpenAuth();
                }}
                className="ui-transition mt-1 flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs text-[#18181B] hover:bg-zinc-100 dark:text-[#F4F4F5] dark:hover:bg-zinc-900"
              >
                <User className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{isDemoMode ? 'Supabase Account Setup' : 'Account Details'}</span>
              </button>
              {!isDemoMode && onSignOut ? (
                <button
                  type="button"
                  onClick={() => {
                    setUserOpen(false);
                    onSignOut();
                  }}
                  className="ui-transition flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Sign Out</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
