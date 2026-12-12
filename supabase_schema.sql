-- CampusGrid Academic & Personal Analysis Platform
-- Run this SQL in your Supabase SQL Editor to create tables and strict RLS policies.

create extension if not exists "pgcrypto";

-- 1. Subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  code text not null,
  credits numeric(4, 2) not null default 3 check (credits >= 0),
  type text not null default 'Theory' check (type in ('Theory', 'Lab', 'Elective', 'Project')),
  attended_classes integer not null default 0 check (attended_classes >= 0),
  total_classes integer not null default 0 check (total_classes >= 0),
  target_percentage numeric(5, 2) not null default 75 check (target_percentage > 0 and target_percentage <= 100),
  created_at timestamptz not null default now(),
  constraint attended_lte_total check (attended_classes <= total_classes)
);

-- 2. Marks
create table if not exists public.marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  exam_type text not null check (exam_type in ('Mid-Term 1', 'Mid-Term 2', 'Internal', 'Lab', 'End-Sem')),
  score numeric(6, 2) not null check (score >= 0),
  max_score numeric(6, 2) not null check (max_score > 0),
  created_at timestamptz not null default now(),
  constraint score_lte_max check (score <= max_score)
);

-- 3. Study Logs
create table if not exists public.study_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  duration_minutes integer not null check (duration_minutes > 0),
  date date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

-- 4. Deadlines
create table if not exists public.deadlines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  type text not null default 'Assignment' check (type in ('Assignment', 'Exam', 'Lab', 'Project', 'Quiz')),
  due_date timestamptz not null,
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High')),
  status text not null default 'Pending' check (status in ('Pending', 'Completed')),
  created_at timestamptz not null default now()
);

-- 5. Notifications
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  severity text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 6. Weekly Class Schedule
create table if not exists public.schedule (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  day_of_week integer not null check (day_of_week >= 0 and day_of_week <= 6),
  start_time time not null,
  end_time time not null,
  room text,
  created_at timestamptz not null default now(),
  constraint schedule_time_order check (end_time > start_time)
);

-- 7. User Settings & Extension Sync Token
create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  sync_token text unique not null default encode(gen_random_bytes(24), 'hex'),
  auto_mark_present boolean not null default false,
  auto_mark_log jsonb not null default '{}'::jsonb,
  default_target_percentage numeric(5, 2) not null default 75 check (default_target_percentage > 0 and default_target_percentage <= 100),
  exam_weights jsonb not null default '{"Mid-Term 1":0.15,"Mid-Term 2":0.15,"Internal":0.2,"Lab":0.15,"End-Sem":0.35}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Indexes for query performance
create index if not exists idx_subjects_user_id on public.subjects(user_id);
create index if not exists idx_marks_user_id on public.marks(user_id);
create index if not exists idx_marks_subject_id on public.marks(subject_id);
create index if not exists idx_study_logs_user_date on public.study_logs(user_id, date desc);
create index if not exists idx_deadlines_user_due on public.deadlines(user_id, due_date asc);
create index if not exists idx_notifications_user_created on public.notifications(user_id, created_at desc);
create index if not exists idx_schedule_user_day on public.schedule(user_id, day_of_week, start_time);

-- Enable Row Level Security (RLS)
alter table public.subjects enable row level security;
alter table public.marks enable row level security;
alter table public.study_logs enable row level security;
alter table public.deadlines enable row level security;
alter table public.notifications enable row level security;
alter table public.schedule enable row level security;
alter table public.user_settings enable row level security;

-- Strict RLS Policies (auth.uid() = user_id)

-- subjects
create policy "subjects_select_own" on public.subjects for select using (auth.uid() = user_id);
create policy "subjects_insert_own" on public.subjects for insert with check (auth.uid() = user_id);
create policy "subjects_update_own" on public.subjects for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "subjects_delete_own" on public.subjects for delete using (auth.uid() = user_id);

-- marks
create policy "marks_select_own" on public.marks for select using (auth.uid() = user_id);
create policy "marks_insert_own" on public.marks for insert with check (auth.uid() = user_id);
create policy "marks_update_own" on public.marks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "marks_delete_own" on public.marks for delete using (auth.uid() = user_id);

-- study_logs
create policy "study_logs_select_own" on public.study_logs for select using (auth.uid() = user_id);
create policy "study_logs_insert_own" on public.study_logs for insert with check (auth.uid() = user_id);
create policy "study_logs_update_own" on public.study_logs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "study_logs_delete_own" on public.study_logs for delete using (auth.uid() = user_id);

-- deadlines
create policy "deadlines_select_own" on public.deadlines for select using (auth.uid() = user_id);
create policy "deadlines_insert_own" on public.deadlines for insert with check (auth.uid() = user_id);
create policy "deadlines_update_own" on public.deadlines for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "deadlines_delete_own" on public.deadlines for delete using (auth.uid() = user_id);

-- notifications
create policy "notifications_select_own" on public.notifications for select using (auth.uid() = user_id);
create policy "notifications_insert_own" on public.notifications for insert with check (auth.uid() = user_id);
create policy "notifications_update_own" on public.notifications for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications_delete_own" on public.notifications for delete using (auth.uid() = user_id);

-- schedule
create policy "schedule_select_own" on public.schedule for select using (auth.uid() = user_id);
create policy "schedule_insert_own" on public.schedule for insert with check (auth.uid() = user_id);
create policy "schedule_update_own" on public.schedule for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "schedule_delete_own" on public.schedule for delete using (auth.uid() = user_id);

-- user_settings
create policy "user_settings_select_own" on public.user_settings for select using (auth.uid() = user_id);
create policy "user_settings_insert_own" on public.user_settings for insert with check (auth.uid() = user_id);
create policy "user_settings_update_own" on public.user_settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_settings_delete_own" on public.user_settings for delete using (auth.uid() = user_id);

-- 8. Zero-Backend RPC for TCS iON mION Companion Chrome Extension
create or replace function public.sync_from_extension(
  p_sync_token text,
  p_attendance jsonb,
  p_schedule jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_default_target numeric(5, 2) := 75;
  v_att_item jsonb;
  v_sched_item jsonb;
  v_code text;
  v_name text;
  v_attended integer;
  v_total integer;
  v_subject_id uuid;
  v_day integer;
  v_start time;
  v_end time;
  v_room text;
  v_att_count integer := 0;
  v_sched_count integer := 0;
  v_days integer[] := '{}';
begin
  if p_sync_token is null or length(trim(p_sync_token)) < 12 then
    raise exception 'Invalid sync token';
  end if;

  select user_id, coalesce(default_target_percentage, 75)
    into v_user_id, v_default_target
  from public.user_settings
  where sync_token = trim(p_sync_token)
  limit 1;

  if v_user_id is null then
    raise exception 'Sync token not recognized';
  end if;

  -- Upsert attendance rows
  if jsonb_typeof(p_attendance) = 'array' then
    for v_att_item in select * from jsonb_array_elements(p_attendance) loop
      v_code := upper(trim(coalesce(v_att_item->>'code', '')));
      v_name := trim(coalesce(v_att_item->>'name', v_code));
      v_total := greatest(0, coalesce((v_att_item->>'total_classes')::integer, 0));
      v_attended := least(v_total, greatest(0, coalesce((v_att_item->>'attended_classes')::integer, 0)));

      -- Skip aggregate semester/batch summary banners and Tutor Attendance
      if v_name ~* '(B\.?\s*Tech|No\s*Shift|Semester\s*\d|PIET20\d{2}|TUTOR\s*ATTENDANCE|TUTOR001)'
         or v_code ~* '(B\.?\s*Tech|No\s*Shift|Semester\s*\d|PIET20\d{2}|TUTOR\s*ATTENDANCE|TUTOR001)' then
        continue;
      end if;

      if v_name = '' and v_code = '' then
        continue;
      end if;

      -- Extract glued official course code if present
      if v_code = '' then
        v_code := upper(substring(v_name from '(26[12][A-Z]{2}\d-\d{2}|CRT\d{3}|VAC-[A-Z]+)'));
      end if;
      if coalesce(v_code, '') = '' then
        v_code := upper(left(regexp_replace(v_name, '[^A-Za-z0-9]', '', 'g'), 8));
        if v_code = '' then v_code := 'COURSE'; end if;
      end if;

      v_subject_id := null;
      select id into v_subject_id
      from public.subjects
      where user_id = v_user_id
        and (
          upper(code) = v_code
          or lower(name) = lower(v_name)
        )
      limit 1;

      if v_subject_id is not null then
        update public.subjects
        set attended_classes = v_attended,
            total_classes = v_total,
            name = case when length(v_name) > 0 then v_name else name end,
            type = case
              when coalesce(v_att_item->>'type', '') in ('Theory', 'Lab', 'Elective', 'Project')
                then v_att_item->>'type'
              else type
            end
        where id = v_subject_id;
      else
        insert into public.subjects (
          user_id, name, code, credits, type, attended_classes, total_classes, target_percentage
        ) values (
          v_user_id,
          v_name,
          v_code,
          greatest(0, coalesce((v_att_item->>'credits')::numeric, 3)),
          case
            when coalesce(v_att_item->>'type', '') in ('Theory', 'Lab', 'Elective', 'Project')
              then v_att_item->>'type'
            else 'Theory'
          end,
          v_attended,
          v_total,
          v_default_target
        );
      end if;

      v_att_count := v_att_count + 1;
    end loop;
  end if;

  -- Upsert weekly/daily schedule rows when provided (replaces only days included in payload)
  if p_schedule is not null and jsonb_typeof(p_schedule) = 'array' and jsonb_array_length(p_schedule) > 0 then
    select array_agg(distinct (elem->>'day_of_week')::integer)
      into v_days
    from jsonb_array_elements(p_schedule) elem
    where (elem->>'day_of_week') ~ '^[0-6]$';

    if v_days is not null and array_length(v_days, 1) > 0 then
      delete from public.schedule
      where user_id = v_user_id
        and day_of_week = any(v_days);
    end if;

    for v_sched_item in select * from jsonb_array_elements(p_schedule) loop
      begin
        v_day := (v_sched_item->>'day_of_week')::integer;
        v_start := (v_sched_item->>'start_time')::time;
        v_end := (v_sched_item->>'end_time')::time;
      exception when others then
        continue;
      end;

      if v_day < 0 or v_day > 6 or v_end <= v_start then
        continue;
      end if;

      v_code := upper(trim(coalesce(v_sched_item->>'code', '')));
      v_name := trim(coalesce(v_sched_item->>'subject_name', v_sched_item->>'name', v_code));
      v_room := nullif(trim(coalesce(v_sched_item->>'room', '')), '');

      if v_name = '' and v_code = '' then
        continue;
      end if;
      if v_code = '' then
        v_code := upper(left(regexp_replace(v_name, '[^A-Za-z0-9]', '', 'g'), 8));
        if v_code = '' then v_code := 'COURSE'; end if;
      end if;

      v_subject_id := null;
      select id into v_subject_id
      from public.subjects
      where user_id = v_user_id
        and (
          upper(code) = v_code
          or lower(name) = lower(v_name)
        )
      limit 1;

      if v_subject_id is null then
        insert into public.subjects (
          user_id, name, code, credits, type, attended_classes, total_classes, target_percentage
        ) values (
          v_user_id,
          case when v_name <> '' then v_name else v_code end,
          v_code,
          3,
          'Theory',
          0,
          0,
          v_default_target
        )
        returning id into v_subject_id;
      end if;

      insert into public.schedule (
        user_id, subject_id, day_of_week, start_time, end_time, room
      ) values (
        v_user_id, v_subject_id, v_day, v_start, v_end, v_room
      );

      v_sched_count := v_sched_count + 1;
    end loop;
  end if;

  return jsonb_build_object(
    'ok', true,
    'attendance_synced', v_att_count,
    'schedule_synced', v_sched_count
  );
end;
$$;

grant execute on function public.sync_from_extension(text, jsonb, jsonb) to anon, authenticated;
