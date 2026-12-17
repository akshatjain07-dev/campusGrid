import React, { useMemo, useState } from 'react';
import { RefreshCw, ExternalLink, Clock, Utensils } from 'lucide-react';
import {
  MESS_CAMPUSES,
  MESS_DAY_KEYS,
  MESS_MEAL_KEYS,
  getIstClockParts,
  getMealStatusesForDay,
  getMealsForDayAndCampus,
  getNextOrCurrentMeal,
  getSeasonTimings,
} from '../lib/mess';
import { formatDate, formatShortDate } from '../lib/temporal';

export function MessPage({
  messData,
  loadingMess,
  syncingMess,
  campus,
  season = 'winter',
  onSelectCampus,
  onSelectSeason,
  onRefreshMess,
  nowMs,
  searchQuery = '',
}) {
  const ist = useMemo(() => getIstClockParts(nowMs), [nowMs]);
  const [selectedDay, setSelectedDay] = useState(() => ist.dayKey);

  const timings = useMemo(() => getSeasonTimings(messData, season), [messData, season]);
  const { isToday, statuses } = useMemo(
    () => getMealStatusesForDay(selectedDay, timings, nowMs),
    [selectedDay, timings, nowMs]
  );

  const dayMeals = useMemo(
    () => getMealsForDayAndCampus(messData, selectedDay, campus, {}),
    [messData, selectedDay, campus]
  );

  const heroMeal = useMemo(
    () => getNextOrCurrentMeal(messData, campus, season, {}, nowMs),
    [messData, campus, season, nowMs]
  );

  const selectedDateYmd = messData?.datesByDay?.[selectedDay] || '';
  const portalUrl = messData?.portalUrl || 'https://poornima.edu.in/life-at-poornima/menu-facility/';
  const q = searchQuery.trim().toLowerCase();

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
              Mess Menu
            </h1>
            <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              Poornima Hostel Dining{selectedDateYmd ? ` · ${selectedDay} (${formatDate(selectedDateYmd)})` : ''}
            </p>
          </div>

          {/* Winter / Summer Timing Toggle */}
          <div className="inline-flex rounded-full border border-[#E5E7EB] bg-white p-0.5 dark:border-white/[0.06] dark:bg-[#121215]">
            {['winter', 'summer'].map((sKey) => (
              <button
                key={sKey}
                type="button"
                onClick={() => onSelectSeason?.(sKey)}
                className={`ui-transition rounded-full px-3 py-1 text-xs font-medium capitalize ${
                  season === sKey
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                    : 'text-[#71717A] hover:text-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                }`}
              >
                {sKey}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ui-transition inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3.5 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
          >
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Portal</span>
          </a>
          <button
            type="button"
            disabled={syncingMess}
            onClick={() => onRefreshMess?.(true)}
            className="ui-transition inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingMess ? 'animate-spin' : ''}`} strokeWidth={1.5} />
            <span>{syncingMess ? 'Syncing...' : 'Sync Live'}</span>
          </button>
        </div>
      </div>

      {/* Single Filter Bar: Horizontally Scrollable Campus Pills (Left) + Day Pills (Right) */}
      <div className="obsidian-card flex flex-col gap-2.5 p-3.5 md:flex-row md:items-center md:justify-between md:gap-3">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
          {MESS_CAMPUSES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onSelectCampus?.(c)}
              className={`ui-transition min-h-[36px] shrink-0 rounded-full border px-3 py-1 text-xs font-medium ${
                campus === c
                  ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white/15 dark:bg-white/[0.1] dark:text-zinc-100'
                  : 'border-[#E5E7EB] text-[#71717A] hover:text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
          {MESS_DAY_KEYS.map((day) => {
            const active = selectedDay === day;
            const todayMarker = day === ist.dayKey;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`ui-transition inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                  active
                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                    : 'border-[#E5E7EB] text-[#71717A] hover:text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                }`}
              >
                <span>{day}</span>
                {todayMarker ? (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-emerald-500' : 'bg-emerald-400'
                    }`}
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hero Banner (Serving Now / Up Next, or Clean Error + Retry) */}
      {messData?.source === 'unavailable' ? (
        <div className="obsidian-card flex flex-wrap items-center justify-between gap-3 border-rose-500/25 p-5">
          <div>
            <p className="text-xs font-semibold text-rose-500 dark:text-rose-400">
              Live Portal Feed Unavailable
            </p>
            <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              {messData.error || 'Could not reach Poornima live menu service. Click Sync Live to retry.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRefreshMess?.(true)}
            className="rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white dark:bg-zinc-100 dark:text-zinc-950"
          >
            Retry Sync
          </button>
        </div>
      ) : heroMeal ? (
        <section className="obsidian-card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5]">
                {heroMeal.state === 'Serving Now' ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                ) : null}
                <span>{heroMeal.state}</span>
              </span>
              <h2 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                {heroMeal.meal} ({heroMeal.dayKey})
              </h2>
              <span className="tabular-nums text-xs text-[#71717A] dark:text-[#A1A1AA]">
                {heroMeal.timing?.label} IST
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span>
                {messData?.fetchedAt ? `Synced · ${formatShortDate(messData.fetchedAt)}` : `Synced · ${campus}`}
              </span>
            </span>
          </div>

          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {heroMeal.dishes.length === 0 ? (
              <span className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                No live dishes published for this slot yet.
              </span>
            ) : (
              heroMeal.dishes.map((dish, i) => (
                <span
                  key={i}
                  className="rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5]"
                >
                  {dish}
                </span>
              ))
            )}
          </div>
        </section>
      ) : null}

      {/* 2x2 Meal Card Grid */}
      {loadingMess && !messData ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {MESS_MEAL_KEYS.map((m) => (
            <div key={m} className="obsidian-card h-40 animate-pulse p-5" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {MESS_MEAL_KEYS.map((mealKey) => {
            const timing = timings[mealKey];
            const dishes = (dayMeals[mealKey] || []).filter(
              (d) => !q || d.toLowerCase().includes(q)
            );
            const status = statuses[mealKey];

            const statusBadge = !isToday ? null : status === 'serving' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-[#18181B] px-2.5 py-0.5 text-[11px] font-medium text-[#18181B] dark:text-[#F4F4F5]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>Serving Now</span>
              </span>
            ) : status === 'next' ? (
              <span className="rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-2.5 py-0.5 text-[11px] font-medium text-[#71717A] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#A1A1AA]">
                Up Next
              </span>
            ) : status === 'done' ? (
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] text-[#71717A] dark:bg-[#18181B] dark:text-[#71717A]">
                Completed
              </span>
            ) : null;

            return (
              <section key={mealKey} className="obsidian-card flex flex-col justify-between p-5 sm:p-6">
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] pb-3 dark:border-white/[0.06]">
                    <div>
                      <div className="flex items-center gap-2">
                        <Utensils className="h-3.5 w-3.5 text-[#A1A1AA]" strokeWidth={1.5} />
                        <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                          {mealKey}
                        </h3>
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
                        <Clock className="h-3 w-3" strokeWidth={1.5} />
                        <span className="tabular-nums">{timing.label} IST</span>
                      </p>
                    </div>
                    {statusBadge}
                  </div>

                  <ul className="mt-3.5 flex flex-wrap gap-1.5">
                    {dishes.length === 0 ? (
                      <li className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                        {q ? 'No matching dishes.' : 'No live dishes published yet.'}
                      </li>
                    ) : (
                      dishes.map((dish, idx) => (
                        <li
                          key={`${mealKey}-${idx}`}
                          className="rounded-full border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1 text-xs font-medium text-[#18181B] dark:border-white/[0.06] dark:bg-[#18181B] dark:text-[#F4F4F5]"
                        >
                          {dish}
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
