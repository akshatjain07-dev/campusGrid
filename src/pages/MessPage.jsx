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
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-balance text-base font-semibold tracking-tight text-[#18181B] dark:text-[#F4F4F5]">
              Mess Menu
            </h1>
            <p className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
              Poornima Hostel Dining{selectedDateYmd ? ` · ${selectedDay} (${formatDate(selectedDateYmd)})` : ''}
            </p>
          </div>

          {/* Winter / Summer Timing Toggle */}
          <div className="inline-flex rounded-md border border-[#E5E7EB] bg-white p-0.5 dark:border-[#22262E] dark:bg-[#101013]">
            {['winter', 'summer'].map((sKey) => (
              <button
                key={sKey}
                type="button"
                onClick={() => onSelectSeason?.(sKey)}
                className={`ui-transition rounded px-2.5 py-1 font-mono text-[11px] font-medium capitalize ${
                  season === sKey
                    ? 'bg-[#10B981] font-semibold text-[#070709]'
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
            className="ui-transition inline-flex items-center gap-1.5 rounded-md border border-[#E5E7EB] bg-white px-2.5 py-1.5 text-xs font-medium text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#101013] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]"
          >
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Portal</span>
          </a>
          <button
            type="button"
            disabled={syncingMess}
            onClick={() => onRefreshMess?.(true)}
            className="ui-transition inline-flex items-center gap-1.5 rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070709] hover:bg-emerald-400 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncingMess ? 'animate-spin' : ''}`} strokeWidth={1.75} />
            <span>{syncingMess ? 'Syncing...' : 'Sync Live'}</span>
          </button>
        </div>
      </div>

      {/* Single Filter Bar: Horizontally Scrollable Campus Pills (Left) + Day Pills (Right) */}
      <div className="obsidian-card flex flex-col gap-2.5 p-3 md:flex-row md:items-center md:justify-between md:gap-3">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
          {MESS_CAMPUSES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onSelectCampus?.(c)}
              className={`ui-transition min-h-[36px] shrink-0 rounded-md border px-3 py-1 font-mono text-xs font-medium ${
                campus === c
                  ? 'border-[#10B981] bg-[#10B981]/10 text-emerald-700 dark:text-[#10B981]'
                  : 'border-[#E5E7EB] text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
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
                className={`ui-transition inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-md border px-3 py-1 font-mono text-xs font-medium ${
                  active
                    ? 'border-[#10B981] bg-[#10B981] font-semibold text-[#070709]'
                    : 'border-[#E5E7EB] text-[#71717A] hover:text-[#18181B] dark:border-[#22262E] dark:bg-[#16161B] dark:text-[#A1A1AA] dark:hover:text-[#F4F4F5]'
                }`}
              >
                <span>{day}</span>
                {todayMarker ? (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-[#070709]' : 'bg-[#10B981]'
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
        <div className="obsidian-card flex flex-wrap items-center justify-between gap-3 border-red-500/30 p-4">
          <div>
            <p className="font-mono text-xs font-semibold text-red-500 dark:text-red-400">
              Live Portal Feed Unavailable
            </p>
            <p className="mt-0.5 text-xs text-[#71717A] dark:text-[#A1A1AA]">
              {messData.error || 'Could not reach Poornima live menu service. Click Sync Live to retry.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onRefreshMess?.(true)}
            className="rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#070709]"
          >
            Retry Sync
          </button>
        </div>
      ) : heroMeal ? (
        <section className="obsidian-card border-[#10B981]/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded bg-[#10B981]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-[#10B981]">
                {heroMeal.state === 'Serving Now' ? (
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10B981]" />
                ) : null}
                <span>{heroMeal.state}</span>
              </span>
              <h2 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                {heroMeal.meal} ({heroMeal.dayKey})
              </h2>
              <span className="tabular-nums font-mono text-xs text-[#71717A] dark:text-[#A1A1AA]">
                {heroMeal.timing?.label} IST
              </span>
            </div>

            <span className="font-mono text-[10px] text-[#71717A] dark:text-[#A1A1AA]">
              {messData?.fetchedAt ? `Synced ${formatShortDate(messData.fetchedAt)}` : ''}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {heroMeal.dishes.length === 0 ? (
              <span className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                No live dishes published for this slot yet.
              </span>
            ) : (
              heroMeal.dishes.map((dish, i) => (
                <span
                  key={i}
                  className="obsidian-elevated px-2.5 py-1 text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]"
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
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {MESS_MEAL_KEYS.map((m) => (
            <div key={m} className="obsidian-card h-40 animate-pulse p-4" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {MESS_MEAL_KEYS.map((mealKey) => {
            const timing = timings[mealKey];
            const dishes = (dayMeals[mealKey] || []).filter(
              (d) => !q || d.toLowerCase().includes(q)
            );
            const status = statuses[mealKey];

            const statusBadge = !isToday ? null : status === 'serving' ? (
              <span className="rounded bg-[#10B981]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-[#10B981]">
                Serving Now
              </span>
            ) : status === 'next' ? (
              <span className="rounded bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-amber-700 dark:text-amber-400">
                Up Next
              </span>
            ) : status === 'done' ? (
              <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-[#71717A] dark:bg-[#16161B] dark:text-[#71717A]">
                Completed
              </span>
            ) : null;

            return (
              <section
                key={mealKey}
                className={`obsidian-card flex flex-col justify-between p-4 ${
                  status === 'serving' ? 'border-[#10B981]/60' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-[#E5E7EB] pb-2.5 dark:border-[#22262E]">
                    <div>
                      <div className="flex items-center gap-2">
                        <Utensils className="h-3.5 w-3.5 text-[#10B981]" strokeWidth={1.5} />
                        <h3 className="text-sm font-semibold text-[#18181B] dark:text-[#F4F4F5]">
                          {mealKey}
                        </h3>
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-[#71717A] dark:text-[#A1A1AA]">
                        <Clock className="h-3 w-3" strokeWidth={1.5} />
                        <span className="tabular-nums">{timing.label} IST</span>
                      </p>
                    </div>
                    {statusBadge}
                  </div>

                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {dishes.length === 0 ? (
                      <li className="text-xs text-[#71717A] dark:text-[#A1A1AA]">
                        {q ? 'No matching dishes.' : 'No live dishes published yet.'}
                      </li>
                    ) : (
                      dishes.map((dish, idx) => (
                        <li
                          key={`${mealKey}-${idx}`}
                          className="obsidian-elevated px-2.5 py-1 text-xs font-medium text-[#18181B] dark:text-[#F4F4F5]"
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
