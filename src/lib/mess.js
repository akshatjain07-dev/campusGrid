export const MESS_DAY_KEYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MESS_MEAL_KEYS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
export const MESS_CAMPUSES = ['All', 'PU', 'PCE', 'PIET'];

export const MESS_CAMPUS_STORAGE_KEY = 'campusgrid_mess_campus_v1';
export const MESS_VISIBLE_STORAGE_KEY = 'campusgrid_show_mess_v1';
export const MESS_CACHE_STORAGE_KEY = 'campusgrid_mess_live_cache_v1';
export const MESS_SEASON_STORAGE_KEY = 'campusgrid_mess_season_v1';
export const MESS_OVERRIDES_STORAGE_KEY = 'campusgrid_mess_overrides_v1';

export const SEASON_MEAL_TIMINGS = {
  summer: {
    Breakfast: { label: '07:00 – 07:55', start: '07:00', end: '07:55', note: 'Summer Schedule · Morning Tea & Breakfast' },
    Lunch: { label: '11:00 – 12:40', start: '11:00', end: '12:40', note: 'Summer Schedule · Mid-Day Mess' },
    Snacks: { label: '17:00 – 18:00', start: '17:00', end: '18:00', note: 'Evening Tea & Snacks' },
    Dinner: { label: '19:30 – 21:30', start: '19:30', end: '21:30', note: 'Dinner · Includes Hot Milk & Gud' },
  },
  winter: {
    Breakfast: { label: '07:30 – 08:25', start: '07:30', end: '08:25', note: 'Winter Schedule · Morning Tea & Breakfast' },
    Lunch: { label: '11:30 – 13:10', start: '11:30', end: '13:10', note: 'Winter Schedule · Mid-Day Mess' },
    Snacks: { label: '17:00 – 18:00', start: '17:00', end: '18:00', note: 'Evening Tea & Snacks' },
    Dinner: { label: '19:30 – 21:30', start: '19:30', end: '21:30', note: 'Dinner · Includes Hot Milk & Gud' },
  },
};

export function getSeasonTimings(messData, season = 'winter') {
  const key = season === 'summer' ? 'summer' : 'winter';
  return messData?.seasonTimings?.[key] || SEASON_MEAL_TIMINGS[key];
}

export function getMealsForDayAndCampus(messData, dayKey, campus = 'PIET', overrides = {}) {
  const baseDay =
    messData?.campusDays?.[campus]?.[dayKey] ||
    messData?.days?.[dayKey] ||
    {};
  const dayOverride = overrides?.[dayKey] || {};
  const result = {};
  for (const meal of MESS_MEAL_KEYS) {
    if (Array.isArray(dayOverride[meal]) && dayOverride[meal].length > 0) {
      result[meal] = dayOverride[meal];
    } else {
      result[meal] = Array.isArray(baseDay[meal]) ? baseDay[meal] : [];
    }
  }
  return result;
}

export function getIstClockParts(nowMs = Date.now()) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date(nowMs));
  const map = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const dayKey = MESS_DAY_KEYS.includes(map.weekday) ? map.weekday : 'Mon';
  const hour = parseInt(map.hour, 10) || 0;
  const minute = parseInt(map.minute, 10) || 0;
  return {
    dayKey,
    minutes: (hour === 24 ? 0 : hour) * 60 + minute,
  };
}

function toMinutes(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function getMealStatusesForDay(selectedDayKey, timings, nowMs = Date.now()) {
  const ist = getIstClockParts(nowMs);
  const isToday = selectedDayKey === ist.dayKey;

  const statuses = {};
  let nextMealKey = null;

  if (isToday) {
    for (const meal of MESS_MEAL_KEYS) {
      const t = timings[meal] || SEASON_MEAL_TIMINGS.winter[meal];
      const startM = toMinutes(t.start);
      const endM = toMinutes(t.end);
      if (ist.minutes >= startM && ist.minutes <= endM) {
        statuses[meal] = 'serving';
      } else if (ist.minutes < startM && !nextMealKey) {
        nextMealKey = meal;
        statuses[meal] = 'next';
      } else if (ist.minutes > endM) {
        statuses[meal] = 'done';
      } else {
        statuses[meal] = 'upcoming';
      }
    }
  } else {
    for (const meal of MESS_MEAL_KEYS) {
      statuses[meal] = 'scheduled';
    }
  }

  return { isToday, todayKey: ist.dayKey, statuses };
}

export function getNextOrCurrentMeal(
  messData,
  campus = 'PIET',
  season = 'winter',
  overrides = {},
  nowMs = Date.now()
) {
  const ist = getIstClockParts(nowMs);
  const timings = getSeasonTimings(messData, season);
  const todayMeals = getMealsForDayAndCampus(messData, ist.dayKey, campus, overrides);

  for (const meal of MESS_MEAL_KEYS) {
    const t = timings[meal] || SEASON_MEAL_TIMINGS.winter[meal];
    const startM = toMinutes(t.start);
    const endM = toMinutes(t.end);
    if (ist.minutes >= startM && ist.minutes <= endM) {
      return {
        dayKey: ist.dayKey,
        meal,
        state: 'Serving Now',
        timing: t,
        dishes: todayMeals[meal] || [],
      };
    }
    if (ist.minutes < startM) {
      return {
        dayKey: ist.dayKey,
        meal,
        state: 'Up Next',
        timing: t,
        dishes: todayMeals[meal] || [],
      };
    }
  }

  const idx = MESS_DAY_KEYS.indexOf(ist.dayKey);
  const tomorrowKey = MESS_DAY_KEYS[(idx + 1) % MESS_DAY_KEYS.length];
  const tomorrowMeals = getMealsForDayAndCampus(messData, tomorrowKey, campus, overrides);
  return {
    dayKey: tomorrowKey,
    meal: 'Breakfast',
    state: 'Tomorrow',
    timing: timings.Breakfast || SEASON_MEAL_TIMINGS.winter.Breakfast,
    dishes: tomorrowMeals.Breakfast || [],
  };
}
