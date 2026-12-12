import { createClient } from '@supabase/supabase-js';
import { createDemoSeedData } from './demoData';
import { DEFAULT_EXAM_WEIGHTS, isAggregateBannerRow } from './academics';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-anon-public-key')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

const DEMO_STORAGE_KEY = 'campusgrid_demo_store_v1';

export function generateSyncToken() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `cg_${Date.now().toString(16)}${Math.random().toString(16).slice(2, 14)}`;
}

function defaultSettings() {
  return {
    sync_token: generateSyncToken(),
    auto_mark_present: false,
    auto_mark_log: {},
    default_target_percentage: 75,
    exam_weights: { ...DEFAULT_EXAM_WEIGHTS },
  };
}

function readDemoStore() {
  const seed = createDemoSeedData();
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.subjects)) {
        // Hydrate new fields (schedule, user_settings) if upgrading an older local store
        const hydrated = {
          subjects: parsed.subjects,
          marks: Array.isArray(parsed.marks) ? parsed.marks : [],
          study_logs: Array.isArray(parsed.study_logs) ? parsed.study_logs : [],
          deadlines: Array.isArray(parsed.deadlines) ? parsed.deadlines : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          schedule: Array.isArray(parsed.schedule) ? parsed.schedule : seed.schedule,
          user_settings: parsed.user_settings
            ? { ...seed.user_settings, ...parsed.user_settings }
            : seed.user_settings,
        };
        if (!Array.isArray(parsed.schedule) || !parsed.user_settings) {
          writeDemoStore(hydrated);
        }
        return hydrated;
      }
    }
  } catch {
    // ignore storage read error
  }
  writeDemoStore(seed);
  return seed;
}

function writeDemoStore(store) {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

function genId(prefix = 'id') {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export const DEMO_USER = {
  id: 'demo-student',
  email: 'student@campusgrid.local',
  user_metadata: { full_name: 'Demo Student' },
};

/**
 * Unified data repository supporting both Supabase (authenticated user with RLS)
 * and localStorage Demo Mode when Supabase env vars are missing or demo mode is active.
 */
export function createDataClient({ useDemo, userId }) {
  if (useDemo || !supabase) {
    return {
      async fetchAll() {
        return readDemoStore();
      },

      async createSubject(payload) {
        const store = readDemoStore();
        const item = { id: genId('sub'), ...payload };
        store.subjects = [...store.subjects, item];
        writeDemoStore(store);
        return item;
      },

      async updateSubject(id, patch) {
        const store = readDemoStore();
        let updated = null;
        store.subjects = store.subjects.map((s) => {
          if (s.id === id) {
            updated = { ...s, ...patch };
            return updated;
          }
          return s;
        });
        writeDemoStore(store);
        return updated;
      },

      async deleteSubject(id) {
        const store = readDemoStore();
        store.subjects = store.subjects.filter((s) => s.id !== id);
        store.marks = store.marks.filter((m) => m.subject_id !== id);
        store.schedule = (store.schedule || []).filter((slot) => slot.subject_id !== id);
        store.study_logs = store.study_logs.map((l) =>
          l.subject_id === id ? { ...l, subject_id: null } : l
        );
        store.deadlines = store.deadlines.map((d) =>
          d.subject_id === id ? { ...d, subject_id: null } : d
        );
        writeDemoStore(store);
      },

      async bulkUpdateTargetPercentage(target) {
        const store = readDemoStore();
        store.subjects = store.subjects.map((s) => ({ ...s, target_percentage: target }));
        store.user_settings = {
          ...(store.user_settings || defaultSettings()),
          default_target_percentage: target,
        };
        writeDemoStore(store);
        return store.subjects;
      },

      async bulkSyncAttendance(rows) {
        const store = readDemoStore();
        for (const row of rows) {
          if (isAggregateBannerRow(row)) continue;
          if (row.matchedSubjectId) {
            store.subjects = store.subjects.map((s) =>
              s.id === row.matchedSubjectId
                ? {
                    ...s,
                    ...(row.code ? { code: row.code } : {}),
                    ...(row.name ? { name: row.name } : {}),
                    attended_classes: row.attended_classes,
                    total_classes: row.total_classes,
                    ...(row.type ? { type: row.type } : {}),
                    ...(row.credits !== undefined ? { credits: row.credits } : {}),
                  }
                : s
            );
          } else {
            store.subjects.push({
              id: genId('sub'),
              name: row.name,
              code: row.code || 'ERP',
              credits: row.credits !== undefined ? row.credits : 3,
              type: row.type || 'Theory',
              attended_classes: row.attended_classes,
              total_classes: row.total_classes,
              target_percentage: 75,
            });
          }
        }
        writeDemoStore(store);
        return store.subjects;
      },

      async createMark(payload) {
        const store = readDemoStore();
        const existing = store.marks.find(
          (m) => m.subject_id === payload.subject_id && m.exam_type === payload.exam_type
        );
        if (existing) {
          let updated = null;
          store.marks = store.marks.map((m) => {
            if (m.id === existing.id) {
              updated = { ...m, ...payload };
              return updated;
            }
            return m;
          });
          writeDemoStore(store);
          return updated;
        }
        const item = { id: genId('mk'), ...payload };
        store.marks = [...store.marks, item];
        writeDemoStore(store);
        return item;
      },

      async updateMark(id, patch) {
        const store = readDemoStore();
        let updated = null;
        store.marks = store.marks.map((m) => {
          if (m.id === id) {
            updated = { ...m, ...patch };
            return updated;
          }
          return m;
        });
        writeDemoStore(store);
        return updated;
      },

      async deleteMark(id) {
        const store = readDemoStore();
        store.marks = store.marks.filter((m) => m.id !== id);
        writeDemoStore(store);
      },

      async createScheduleSlot(payload) {
        const store = readDemoStore();
        const item = { id: genId('sch'), ...payload };
        store.schedule = [...(store.schedule || []), item];
        writeDemoStore(store);
        return item;
      },

      async updateScheduleSlot(id, patch) {
        const store = readDemoStore();
        let updated = null;
        store.schedule = (store.schedule || []).map((slot) => {
          if (slot.id === id) {
            updated = { ...slot, ...patch };
            return updated;
          }
          return slot;
        });
        writeDemoStore(store);
        return updated;
      },

      async deleteScheduleSlot(id) {
        const store = readDemoStore();
        store.schedule = (store.schedule || []).filter((slot) => slot.id !== id);
        writeDemoStore(store);
      },

      async upsertUserSettings(patch) {
        const store = readDemoStore();
        const next = {
          ...(store.user_settings || defaultSettings()),
          ...patch,
          updated_at: new Date().toISOString(),
        };
        store.user_settings = next;
        writeDemoStore(store);
        return next;
      },

      async regenerateSyncToken() {
        const token = generateSyncToken();
        return this.upsertUserSettings({ sync_token: token });
      },

      async createStudyLog(payload) {
        const store = readDemoStore();
        const item = { id: genId('sl'), ...payload };
        store.study_logs = [item, ...store.study_logs];
        writeDemoStore(store);
        return item;
      },

      async deleteStudyLog(id) {
        const store = readDemoStore();
        store.study_logs = store.study_logs.filter((l) => l.id !== id);
        writeDemoStore(store);
      },

      async createDeadline(payload) {
        const store = readDemoStore();
        const item = { id: genId('dl'), ...payload };
        store.deadlines = [...store.deadlines, item];
        writeDemoStore(store);
        return item;
      },

      async updateDeadline(id, patch) {
        const store = readDemoStore();
        let updated = null;
        store.deadlines = store.deadlines.map((d) => {
          if (d.id === id) {
            updated = { ...d, ...patch };
            return updated;
          }
          return d;
        });
        writeDemoStore(store);
        return updated;
      },

      async deleteDeadline(id) {
        const store = readDemoStore();
        store.deadlines = store.deadlines.filter((d) => d.id !== id);
        writeDemoStore(store);
      },

      async createNotification(payload) {
        const store = readDemoStore();
        const item = {
          id: genId('nt'),
          created_at: new Date().toISOString(),
          is_read: false,
          ...payload,
        };
        store.notifications = [item, ...store.notifications];
        writeDemoStore(store);
        return item;
      },

      async markNotificationRead(id) {
        const store = readDemoStore();
        store.notifications = store.notifications.map((n) =>
          n.id === id ? { ...n, is_read: true } : n
        );
        writeDemoStore(store);
      },

      async markAllNotificationsRead() {
        const store = readDemoStore();
        store.notifications = store.notifications.map((n) => ({ ...n, is_read: true }));
        writeDemoStore(store);
      },

      async importBackup(bundle) {
        const sanitized = {
          subjects: Array.isArray(bundle.subjects) ? bundle.subjects : [],
          marks: Array.isArray(bundle.marks) ? bundle.marks : [],
          study_logs: Array.isArray(bundle.study_logs) ? bundle.study_logs : [],
          deadlines: Array.isArray(bundle.deadlines) ? bundle.deadlines : [],
          notifications: Array.isArray(bundle.notifications) ? bundle.notifications : [],
          schedule: Array.isArray(bundle.schedule) ? bundle.schedule : [],
          user_settings: bundle.user_settings || defaultSettings(),
        };
        writeDemoStore(sanitized);
        return sanitized;
      },

      async resetDemo() {
        const seed = createDemoSeedData();
        writeDemoStore(seed);
        return seed;
      },
    };
  }

  // Supabase Mode (RLS protected by auth.uid() = user_id)
  return {
    async fetchAll() {
      const [subRes, mkRes, slRes, dlRes, ntRes, schRes, setRes] = await Promise.all([
        supabase.from('subjects').select('*').order('created_at', { ascending: true }),
        supabase.from('marks').select('*').order('created_at', { ascending: false }),
        supabase.from('study_logs').select('*').order('date', { ascending: false }),
        supabase.from('deadlines').select('*').order('due_date', { ascending: true }),
        supabase.from('notifications').select('*').order('created_at', { ascending: false }),
        supabase.from('schedule').select('*').order('day_of_week', { ascending: true }).order('start_time', { ascending: true }),
        supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
      ]);

      for (const res of [subRes, mkRes, slRes, dlRes, ntRes]) {
        if (res.error) throw res.error;
      }

      let schedule = [];
      if (!schRes.error) {
        schedule = schRes.data || [];
      }

      let user_settings = defaultSettings();
      if (!setRes.error) {
        if (setRes.data) {
          user_settings = setRes.data;
        } else {
          // Initialize personal user_settings row for new user (gives them a personal sync_token)
          const initial = { user_id: userId, ...defaultSettings() };
          const { data: insertedSettings } = await supabase
            .from('user_settings')
            .upsert(initial, { onConflict: 'user_id' })
            .select()
            .single();
          if (insertedSettings) user_settings = insertedSettings;
        }
      }

      return {
        subjects: subRes.data || [],
        marks: mkRes.data || [],
        study_logs: slRes.data || [],
        deadlines: dlRes.data || [],
        notifications: ntRes.data || [],
        schedule,
        user_settings,
      };
    },

    async createSubject(payload) {
      const { data, error } = await supabase
        .from('subjects')
        .insert([{ ...payload, user_id: userId }])
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async updateSubject(id, patch) {
      const { data, error } = await supabase
        .from('subjects')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async deleteSubject(id) {
      const { error } = await supabase.from('subjects').delete().eq('id', id);
      if (error) throw error;
    },

    async bulkUpdateTargetPercentage(target) {
      const { error } = await supabase
        .from('subjects')
        .update({ target_percentage: target })
        .eq('user_id', userId);
      if (error) throw error;
      await this.upsertUserSettings({ default_target_percentage: target });
      const { data, error: fetchErr } = await supabase
        .from('subjects')
        .select('*')
        .order('created_at', { ascending: true });
      if (fetchErr) throw fetchErr;
      return data || [];
    },

    async bulkSyncAttendance(rows) {
      const cleanRows = rows.filter((r) => !isAggregateBannerRow(r));
      const updates = cleanRows.filter((r) => r.matchedSubjectId);
      const inserts = cleanRows.filter((r) => !r.matchedSubjectId);

      for (const row of updates) {
        const { error } = await supabase
          .from('subjects')
          .update({
            ...(row.code ? { code: row.code } : {}),
            ...(row.name ? { name: row.name } : {}),
            attended_classes: row.attended_classes,
            total_classes: row.total_classes,
            ...(row.type ? { type: row.type } : {}),
            ...(row.credits !== undefined ? { credits: row.credits } : {}),
          })
          .eq('id', row.matchedSubjectId);
        if (error) throw error;
      }

      if (inserts.length > 0) {
        const { error } = await supabase.from('subjects').insert(
          inserts.map((row) => ({
            user_id: userId,
            name: row.name,
            code: row.code || 'ERP',
            credits: row.credits !== undefined ? row.credits : 3,
            type: row.type || 'Theory',
            attended_classes: row.attended_classes,
            total_classes: row.total_classes,
            target_percentage: 75,
          }))
        );
        if (error) throw error;
      }

      const { data, error } = await supabase
        .from('subjects')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw error;
      return data || [];
    },

    async createMark(payload) {
      const { data: existing } = await supabase
        .from('marks')
        .select('id')
        .eq('subject_id', payload.subject_id)
        .eq('exam_type', payload.exam_type)
        .maybeSingle();

      if (existing?.id) {
        const { data, error } = await supabase
          .from('marks')
          .update({ score: payload.score, max_score: payload.max_score })
          .eq('id', existing.id)
          .select()
          .single();
        if (error) throw error;
        return data;
      }

      const { data, error } = await supabase
        .from('marks')
        .insert([{ ...payload, user_id: userId }])
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async updateMark(id, patch) {
      const { data, error } = await supabase
        .from('marks')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async deleteMark(id) {
      const { error } = await supabase.from('marks').delete().eq('id', id);
      if (error) throw error;
    },

    async createScheduleSlot(payload) {
      const { data, error } = await supabase
        .from('schedule')
        .insert([{ ...payload, user_id: userId }])
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async updateScheduleSlot(id, patch) {
      const { data, error } = await supabase
        .from('schedule')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async deleteScheduleSlot(id) {
      const { error } = await supabase.from('schedule').delete().eq('id', id);
      if (error) throw error;
    },

    async upsertUserSettings(patch) {
      const { data, error } = await supabase
        .from('user_settings')
        .upsert(
          { user_id: userId, ...patch, updated_at: new Date().toISOString() },
          { onConflict: 'user_id' }
        )
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async regenerateSyncToken() {
      const token = generateSyncToken();
      return this.upsertUserSettings({ sync_token: token });
    },

    async createStudyLog(payload) {
      const { data, error } = await supabase
        .from('study_logs')
        .insert([{ ...payload, user_id: userId }])
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async deleteStudyLog(id) {
      const { error } = await supabase.from('study_logs').delete().eq('id', id);
      if (error) throw error;
    },

    async createDeadline(payload) {
      const { data, error } = await supabase
        .from('deadlines')
        .insert([{ ...payload, user_id: userId }])
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async updateDeadline(id, patch) {
      const { data, error } = await supabase
        .from('deadlines')
        .update(patch)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async deleteDeadline(id) {
      const { error } = await supabase.from('deadlines').delete().eq('id', id);
      if (error) throw error;
    },

    async createNotification(payload) {
      const { data, error } = await supabase
        .from('notifications')
        .insert([{ ...payload, user_id: userId, is_read: false }])
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async markNotificationRead(id) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id);
      if (error) throw error;
    },

    async markAllNotificationsRead() {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('is_read', false);
      if (error) throw error;
    },

    async importBackup(bundle) {
      // Import subjects first and remap IDs for relational consistency
      const idMap = new Map();
      if (Array.isArray(bundle.subjects) && bundle.subjects.length) {
        for (const s of bundle.subjects) {
          const { id: oldId, user_id: _u, created_at: _c, ...rest } = s;
          const inserted = await this.createSubject(rest);
          if (oldId) idMap.set(oldId, inserted.id);
        }
      }
      if (Array.isArray(bundle.marks) && bundle.marks.length) {
        const rows = bundle.marks
          .map(({ id: _id, user_id: _u, created_at: _c, subject_id, ...rest }) => ({
            ...rest,
            subject_id: idMap.get(subject_id) || null,
            user_id: userId,
          }))
          .filter((r) => r.subject_id);
        if (rows.length) {
          const { error } = await supabase.from('marks').insert(rows);
          if (error) throw error;
        }
      }
      if (Array.isArray(bundle.study_logs) && bundle.study_logs.length) {
        const rows = bundle.study_logs.map(
          ({ id: _id, user_id: _u, created_at: _c, subject_id, ...rest }) => ({
            ...rest,
            subject_id: subject_id ? idMap.get(subject_id) || null : null,
            user_id: userId,
          })
        );
        const { error } = await supabase.from('study_logs').insert(rows);
        if (error) throw error;
      }
      if (Array.isArray(bundle.deadlines) && bundle.deadlines.length) {
        const rows = bundle.deadlines.map(
          ({ id: _id, user_id: _u, created_at: _c, subject_id, ...rest }) => ({
            ...rest,
            subject_id: subject_id ? idMap.get(subject_id) || null : null,
            user_id: userId,
          })
        );
        const { error } = await supabase.from('deadlines').insert(rows);
        if (error) throw error;
      }
      return this.fetchAll();
    },
  };
}
