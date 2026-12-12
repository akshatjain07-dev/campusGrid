export const MESS_PORTAL_URL = 'https://poornima.edu.in/life-at-poornima/menu-facility/';
export const POORNIMA_FIRESTORE_MEALS_URL =
  'https://firestore.googleapis.com/v1/projects/poornima-5c202/databases/(default)/documents/meals?pageSize=35&orderBy=date%20desc';

export const DAY_KEYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MEAL_KEYS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
export const CAMPUSES = ['All', 'PU', 'PCE', 'PIET'];

export const SEASON_TIMINGS = {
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

const CAMPUS_NOTES = {
  All: 'Poornima Group Vegetarian Mess — Live feed from poornima.edu.in (PU, PCE & PIET)',
  PU: 'Poornima University Hostels — Main Campus Mess Hall',
  PCE: 'Poornima College of Engineering Hostels',
  PIET: 'PIET + PGI Hostels — Sitapura Institutional Area Mess',
};

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)));
}

function extractLinesFromMealHtml(rawHtml) {
  if (!rawHtml) return [];
  const normalized = decodeHtmlEntities(rawHtml)
    .replace(/<\/(p|li|div|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  return normalized
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function splitDishesFromLine(line) {
  return line
    .split(/,+/)
    .map((item) => item.replace(/^[\s\-:–—]+|[\s\-:–—]+$/g, '').trim())
    .filter((item) => item.length >= 2);
}

function detectCampusTag(line) {
  const match = line.match(/\(([^)]*(?:PU|PCE|PIET|PGI)[^)]*)\)/i);
  if (!match) return null;
  const tag = match[1].toUpperCase();
  return {
    rawTag: match[0],
    matchesPU: /\bPU\b/.test(tag),
    matchesPCE: /\bPCE\b/.test(tag),
    matchesPIET: /\bPIET\b|\bPGI\b/.test(tag),
  };
}

function parseMealForCampus(rawHtml, campus) {
  const lines = extractLinesFromMealHtml(rawHtml);
  if (lines.length === 0) return [];

  const hasCampusTags = lines.some((l) => detectCampusTag(l) !== null);
  if (!hasCampusTags) {
    return lines.flatMap(splitDishesFromLine);
  }

  if (campus === 'All') {
    return lines.map((l) => l.replace(/,\s*$/, '').trim()).filter(Boolean);
  }

  const matchedLines = lines.filter((l) => {
    const tag = detectCampusTag(l);
    if (!tag) return true;
    if (campus === 'PU') return tag.matchesPU;
    if (campus === 'PCE') return tag.matchesPCE;
    if (campus === 'PIET') return tag.matchesPIET;
    return true;
  });

  const targetLines = matchedLines.length > 0 ? matchedLines : lines;
  return targetLines.flatMap((l) => {
    const tag = detectCampusTag(l);
    const cleaned = tag ? l.replace(tag.rawTag, '').trim() : l;
    return splitDishesFromLine(cleaned);
  });
}

function getWeekdayKeyFromYmd(ymd) {
  const [y, m, d] = String(ymd).split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  const idx = dt.getUTCDay(); // 0=Sun..6=Sat
  const map = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return map[idx] || null;
}

function getCurrentIstYmd() {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return fmt.format(new Date()); // YYYY-MM-DD
}

function getCurrentIstWeekRange() {
  const todayYmd = getCurrentIstYmd();
  const [y, m, d] = todayYmd.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const day = utcDate.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(utcDate.getTime() + diffToMon * 86_400_000);
  const sunday = new Date(monday.getTime() + 6 * 86_400_000);
  return {
    monYmd: monday.toISOString().slice(0, 10),
    sunYmd: sunday.toISOString().slice(0, 10),
  };
}

export function parseFirestoreMealsDocuments(documents = []) {
  const docs = (documents || [])
    .map((doc) => {
      const f = doc.fields || {};
      const date = f.date?.stringValue || doc.name?.split('/').pop() || '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
      return {
        date,
        dayKey: getWeekdayKeyFromYmd(date),
        breakfast: f.breakfast?.stringValue || '',
        lunch: f.lunch?.stringValue || '',
        snacks: f.snacks?.stringValue || '',
        dinner: f.dinner?.stringValue || '',
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date));

  if (docs.length === 0) return null;

  const { monYmd, sunYmd } = getCurrentIstWeekRange();
  const selectedByDay = {};

  // Prefer documents belonging to the current Mon–Sun IST week
  for (const doc of docs) {
    if (doc.date >= monYmd && doc.date <= sunYmd && doc.dayKey && !selectedByDay[doc.dayKey]) {
      selectedByDay[doc.dayKey] = doc;
    }
  }
  // Fill any remaining days of the week with the most recent Firestore document for that weekday
  for (const doc of docs) {
    if (doc.dayKey && !selectedByDay[doc.dayKey]) {
      selectedByDay[doc.dayKey] = doc;
    }
  }

  const campusDays = {};
  for (const campus of CAMPUSES) {
    campusDays[campus] = {};
    for (const dayKey of DAY_KEYS) {
      const doc = selectedByDay[dayKey];
      campusDays[campus][dayKey] = {
        Breakfast: doc ? parseMealForCampus(doc.breakfast, campus) : [],
        Lunch: doc ? parseMealForCampus(doc.lunch, campus) : [],
        Snacks: doc ? parseMealForCampus(doc.snacks, campus) : [],
        Dinner: doc ? parseMealForCampus(doc.dinner, campus) : [],
      };
    }
  }

  const datesByDay = {};
  for (const dayKey of DAY_KEYS) {
    if (selectedByDay[dayKey]) {
      datesByDay[dayKey] = selectedByDay[dayKey].date;
    }
  }

  return {
    days: campusDays.All,
    campusDays,
    datesByDay,
    documentCount: docs.length,
  };
}

let cachedResponse = null;
let cachedAtMs = 0;
const CACHE_TTL_MS = 3600 * 1000;

export async function fetchMessMenuPayload(forceRefresh = false) {
  if (!forceRefresh && cachedResponse && cachedResponse.source === 'live' && Date.now() - cachedAtMs < CACHE_TTL_MS) {
    return cachedResponse;
  }

  try {
    const res = await fetch(POORNIMA_FIRESTORE_MEALS_URL, {
      headers: {
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (res.ok) {
      const json = await res.json();
      const parsed = parseFirestoreMealsDocuments(json?.documents || []);
      if (parsed) {
        const payload = {
          source: 'live',
          portalUrl: MESS_PORTAL_URL,
          fetchedAt: new Date().toISOString(),
          seasonTimings: SEASON_TIMINGS,
          timings: SEASON_TIMINGS.winter,
          campusNotes: CAMPUS_NOTES,
          datesByDay: parsed.datesByDay,
          days: parsed.days,
          campusDays: parsed.campusDays,
        };
        cachedResponse = payload;
        cachedAtMs = Date.now();
        return payload;
      }
    }
  } catch {
    // Return clean empty live-unavailable payload (zero invented dishes)
  }

  return {
    source: 'unavailable',
    error: 'Unable to fetch live Poornima mess menu right now. Click Sync Live or use Edit Today\'s Menu.',
    portalUrl: MESS_PORTAL_URL,
    fetchedAt: new Date().toISOString(),
    seasonTimings: SEASON_TIMINGS,
    timings: SEASON_TIMINGS.winter,
    campusNotes: CAMPUS_NOTES,
    datesByDay: {},
    days: {},
    campusDays: {},
  };
}

export default async function handler(req, res) {
  try {
    const reqUrl = new URL(req.url || '/api/mess-menu', 'http://localhost');
    const forceRefresh = reqUrl.searchParams.get('refresh') === 'true';
    const payload = await fetchMessMenuPayload(forceRefresh);

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');
    res.statusCode = 200;
    res.end(JSON.stringify(payload));
  } catch {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        source: 'unavailable',
        error: 'Unable to fetch live Poornima mess menu.',
        portalUrl: MESS_PORTAL_URL,
        fetchedAt: new Date().toISOString(),
        seasonTimings: SEASON_TIMINGS,
        timings: SEASON_TIMINGS.winter,
        campusNotes: CAMPUS_NOTES,
        datesByDay: {},
        days: {},
        campusDays: {},
      })
    );
  }
}
