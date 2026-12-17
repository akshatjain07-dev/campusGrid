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
  Timer,
} from 'lucide-react';
import { formatShortDate } from '../lib/temporal';
import { useTimer } from '../context/TimerContext';

function getUserFirstName(user) {
  const full = user?.user_metadata?.full_name || user?.user_metadata?.name || '';
  if (full.trim()) {
    return full.trim().split(/\s+/)[0];
  }
  const emailPrefix = String(user?.email || '').split('@')[0];
  if (!emailPrefix || emailPrefix.toLowerCase() === 'student') {
    return 'Student';
  }
  const rawFirst = emailPrefix.split(/[._-]+/)[0];
  return rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1).toLowerCase();
}

export function Header({
  pageTitle,
  pageSubtitle = '',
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
  const firstName = getUserFirstName(user);
  const avatarInitial = firstName.charAt(0).toUpperCase();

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
    <header className="no-print sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E5E7EB] bg-white/95 px-4 backdrop-blur-md lg:px-6 dark:border-white/[0.06] dark:bg-[#09090B]/90">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="rounded-lg p-1.5 text-[#71717A] hover:bg-zinc-100 lg:hidden dark:text-[#A1A1AA] dark:hover:bg-[#18181B]"
        >
          <Menu className="h-4 w-4" strokeWidth={1.5} />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold tracking-tight text-[#18181B] sm:text-[15px] dark:text-[#F4F4F5]">
              {pageTitle}
            </h2>
            {isDemoMode ? (
              <span className="hidden rounded-full border border-[#E5E7EB] bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-[#71717A] sm:inline-block dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA]">
                Demo
              </span>
            ) : null}
          </div>
          {pageSubtitle ? (
            <p className="truncate text-xs text-[#71717A]">{pageSubtitle}</p>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Minimized Running Timer Pill */}
        {running && !focusMode ? (
          <button
            type="button"
            onClick={enterFocusMode}
            title="Return to Focus Studio"
            className="ui-transition inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 text-xs font-medium text-[#18181B] hover:border-zinc-300 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:border-white/15"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            <Timer className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
            <span className="tabular-nums">{formattedClock}</span>
            {activeSubject ? (
              <span className="hidden text-[11px] text-[#71717A] md:inline">
                {activeSubject.code}
              </span>
            ) : null}
          </button>
        ) : null}

        {/* Command Palette Mobile Trigger */}
        {onOpenCommandPalette ? (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette"
            className="ui-transition rounded-full border border-[#E5E7EB] p-2 text-[#71717A] hover:bg-zinc-100 hover:text-[#18181B] lg:hidden dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
          </button>
        ) : null}

        {/* Quick Add (Crisp off-white primary pill) */}
        <button
          type="button"
          onClick={onOpenQuickAdd}
          className="ui-transition inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
          <span className="hidden sm:inline">Quick Add</span>
        </button>

        {/* Light / Dark Toggle */}
        <button
          type="button"
          onClick={onQuickToggleTheme}
          aria-label={effectiveDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={effectiveDark ? 'Switch to light theme' : 'Switch to dark theme'}
          className="ui-transition rounded-full border border-[#E5E7EB] p-2 text-[#71717A] hover:bg-zinc-100 hover:text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
        >
          {effectiveDark ? (
            <Sun className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <Moon className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
        </button>

        {/* Notification Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label={`Notifications (${unreadCount} unread)`}
            className="ui-transition relative rounded-full border border-[#E5E7EB] p-2 text-[#71717A] hover:bg-zinc-100 hover:text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
          >
            <Bell className="h-3.5 w-3.5" strokeWidth={1.5} />
            {unreadCount > 0 ? (
              <span className="tabular-nums absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            ) : null}
          </button>

          {notifOpen ? (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#E5E7EB] bg-white dark:border-white/[0.08] dark:bg-[#121215]">
              <div className="flex items-center justify-between border-b border-[#E5E7EB] px-4 py-2.5 dark:border-white/[0.06]">
                <span className="text-xs font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                  Notifications
                </span>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="flex items-center gap-1 text-[11px] font-medium text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
                  >
                    <CheckCheck className="h-3 w-3" strokeWidth={1.5} />
                    <span>Mark all read</span>
                  </button>
                ) : null}
              </div>
              <div className="max-h-72 divide-y divide-[#E5E7EB] overflow-y-auto dark:divide-white/[0.06]">
                {notifications.length === 0 ? (
                  <p className="p-4 text-center text-xs text-[#71717A]">
                    No notifications recorded.
                  </p>
                ) : (
                  notifications.slice(0, 15).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => onMarkNotificationRead(n.id)}
                      className={`ui-transition block w-full px-4 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-[#18181B] ${
                        n.is_read ? 'opacity-55' : ''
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
                                ? 'bg-rose-400'
                                : n.severity === 'warning'
                                  ? 'bg-zinc-400'
                                  : 'bg-emerald-400'
                            }`}
                          />
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                        {n.message}
                      </p>
                      <p className="mt-1 text-[10px] text-[#71717A]">
                        {formatShortDate(n.created_at)}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </div>

        {/* Compact User Avatar + First Name Pill */}
        <div className="relative" ref={userRef}>
          <button
            type="button"
            onClick={() => setUserOpen((v) => !v)}
            aria-label="User account menu"
            className="ui-transition flex items-center gap-2 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] py-1 pl-1 pr-2.5 text-xs font-medium text-[#18181B] hover:border-zinc-300 dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5] dark:hover:border-white/15"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-zinc-200 text-[11px] font-semibold text-zinc-900 dark:bg-white/[0.1] dark:text-zinc-100">
              {avatarInitial}
            </span>
            <span className="hidden max-w-24 truncate sm:inline">{firstName}</span>
          </button>

          {userOpen ? (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#E5E7EB] bg-white p-1.5 dark:border-white/[0.08] dark:bg-[#121215]">
              <div className="border-b border-[#E5E7EB] px-3 py-2 dark:border-white/[0.06]">
                <p className="truncate text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]">
                  {user?.email || 'student@campusgrid.local'}
                </p>
                <p className="mt-0.5 text-[11px] text-[#71717A]">
                  {isDemoMode ? 'Local Demo Store' : 'Supabase Sync Active'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUserOpen(false);
                  onOpenAuth();
                }}
                className="ui-transition mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-[#18181B] hover:bg-zinc-100 dark:text-[#F4F4F5] dark:hover:bg-[#18181B]"
              >
                <User className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
                <span>{isDemoMode ? 'Supabase Account Setup' : 'Account Details'}</span>
              </button>
              {!isDemoMode && onSignOut ? (
                <button
                  type="button"
                  onClick={() => {
                    setUserOpen(false);
                    onSignOut();
                  }}
                  className="ui-transition flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-rose-500 hover:bg-rose-500/10 dark:text-rose-400"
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
