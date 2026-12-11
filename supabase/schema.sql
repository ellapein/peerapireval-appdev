-- =====================================================================
-- PeerApirEval - Supabase (PostgreSQL) schema, ADET / AppDev version
-- Run this whole file once in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Privacy lives in the database: Row Level Security (RLS) policies below
-- decide who can read or change each row, even if the app code is wrong.
-- =====================================================================

-- ---------- types ----------
create type public.app_role  as enum ('student', 'adviser');
create type public.eval_term as enum ('Midterm', 'Final');

-- ---------- tables ----------
-- Pre-approved adviser emails (a student can never register as an adviser).
create table public.adviser_invites (
  email      text primary key check (email = lower(email)),
  added_by   uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- One row per capstone team. The team code is the primary key.
create table public.teams (
  code             text primary key check (code ~ '^[A-Z0-9-]{4,20}$'),
  name             text not null check (char_length(btrim(name)) between 2 and 100),
  project          text not null check (char_length(btrim(project)) between 2 and 200),
  adviser_id       uuid not null references auth.users (id) on delete cascade,
  midterm_deadline timestamptz,
  final_deadline   timestamptz,
  created_at       timestamptz not null default now()
);

-- One profile per signed-up user (id = the Supabase Auth user id).
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 2 and 100),
  email        text not null,
  role         public.app_role not null,
  student_id   text check (student_id ~ '^[0-9]{4}-[0-9]{3,5}$'),
  team_id      text references public.teams (code) on delete set null,
  project_role text check (char_length(project_role) <= 60),
  photo_url    text check (char_length(photo_url) <= 65000),
  deadline_reminders_enabled boolean not null default true,
  created_at   timestamptz not null default now(),
  constraint student_needs_id check (role <> 'student' or student_id is not null)
);

-- One evaluation per evaluator + teammate + period (the primary key stops duplicates).
create table public.evaluations (
  evaluator_id  uuid not null references public.profiles (id) on delete cascade,
  evaluatee_id  uuid not null references public.profiles (id) on delete cascade,
  term          public.eval_term not null,
  team_id       text not null references public.teams (code) on delete cascade,
  contribution  smallint not null check (contribution  between 1 and 5),
  quality       smallint not null check (quality       between 1 and 5),
  communication smallint not null check (communication between 1 and 5),
  teamwork      smallint not null check (teamwork      between 1 and 5),
  reliability   smallint not null check (reliability   between 1 and 5),
  initiative    smallint not null check (initiative    between 1 and 5),
  strengths     text not null check (char_length(btrim(strengths))    between 20 and 500),
  improvements  text not null check (char_length(btrim(improvements)) between 20 and 500),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (evaluator_id, evaluatee_id, term),
  constraint no_self_evaluation check (evaluator_id <> evaluatee_id)
);

-- Grade integration settings (adviser only), one row per team and period.
create table public.grade_configs (
  team_id       text not null references public.teams (code) on delete cascade,
  term          public.eval_term not null,
  adviser_id    uuid not null references auth.users (id) on delete cascade,
  team_grade    numeric(5,2) not null check (team_grade   between 0 and 100),
  peer_weight   numeric(5,2) not null check (peer_weight  between 0 and 100),
  passing_grade numeric(5,2) not null check (passing_grade between 0 and 100),
  notes         text check (char_length(notes) <= 300),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  primary key (team_id, term)
);

-- Previous semester grades typed in by the student.
create table public.grade_history (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  semester    text not null check (char_length(btrim(semester)) between 1 and 60),
  course_code text not null check (char_length(btrim(course_code)) between 1 and 24),
  grade_percent numeric(5,2) not null check (grade_percent between 0 and 100),
  ph_grade    text not null check (char_length(ph_grade) <= 6),
  order_index smallint not null default 1 check (order_index between 1 and 100),
  created_at  timestamptz not null default now()
);

-- Audit log: rows can be added but never edited or deleted.
create table public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid not null references auth.users (id) on delete cascade,
  actor_name text not null,
  actor_role public.app_role not null,
  adviser_id uuid not null references auth.users (id) on delete cascade,
  team_id    text,                 -- no foreign key: the log must survive a deleted team
  term       public.eval_term,
  action     text not null check (char_length(action) between 2 and 60),
  category   text not null default 'account' check (char_length(category) <= 30),
  target_id    text check (char_length(target_id) <= 254),
  target_label text check (char_length(target_label) <= 200),
  details    text check (char_length(details) <= 500),
  created_at timestamptz not null default now()
);

create index evaluations_team_term_idx on public.evaluations (team_id, term);
create index profiles_team_idx         on public.profiles (team_id);
create index audit_logs_adviser_idx    on public.audit_logs (adviser_id, created_at desc);

-- ---------- helper functions (SECURITY DEFINER so policies do not loop) ----------
create function public.my_role() returns public.app_role
  language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() $$;

create function public.my_team() returns text
  language sql stable security definer set search_path = public as
$$ select team_id from public.profiles where id = auth.uid() $$;

create function public.owns_team(p_code text) returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.teams where code = p_code and adviser_id = auth.uid()) $$;

create function public.team_adviser(p_code text) returns uuid
  language sql stable security definer set search_path = public as
$$ select adviser_id from public.teams where code = p_code $$;

-- Is this user a student in the same team as the signed-in user?
create function public.is_my_teammate(p_user uuid) returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (
     select 1 from public.profiles p
     where p.id = p_user and p.role = 'student'
       and p.team_id is not null and p.team_id = public.my_team()) $$;

-- Does the signed-in adviser own the team that this user belongs to?
create function public.advises_user(p_user uuid) returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (
     select 1 from public.profiles p join public.teams t on t.code = p.team_id
     where p.id = p_user and t.adviser_id = auth.uid()) $$;

-- Lets the sign-up page check a team code before the user has an account.
create function public.team_exists(p_code text) returns boolean
  language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.teams where code = upper(btrim(p_code))) $$;

-- ---------- creating a profile (used by sign-up and by "complete profile") ----------
create function public.create_profile(
  p_uid uuid, p_email text, p_role public.app_role, p_name text,
  p_student_id text, p_team_code text, p_project_role text)
returns void language plpgsql security definer set search_path = public as $$
declare v_code text := upper(btrim(coalesce(p_team_code, '')));
begin
  if p_role = 'adviser' then
    if not exists (select 1 from public.adviser_invites where email = lower(p_email)) then
      raise exception 'This email is not approved as an adviser.';
    end if;
    insert into public.profiles (id, name, email, role)
      values (p_uid, p_name, lower(p_email), 'adviser');
    update public.profiles set project_role = 'Capstone Adviser' where id = p_uid;
  else
    if not exists (select 1 from public.teams where code = v_code) then
      raise exception 'That team code does not exist.';
    end if;
    insert into public.profiles (id, name, email, role, student_id, team_id, project_role)
      values (p_uid, p_name, lower(p_email), 'student', p_student_id, v_code, coalesce(nullif(btrim(p_project_role), ''), 'Member'));
    insert into public.audit_logs (actor_id, actor_name, actor_role, adviser_id, team_id, action, category, target_id, target_label, details)
      select p_uid, p_name, 'student', t.adviser_id, v_code, 'member_joined', 'member', p_uid::text, p_name,
             p_name || ' joined team ' || v_code || '.'
      from public.teams t where t.code = v_code;
  end if;
end $$;

-- Runs automatically when someone signs up with email + password
-- (the sign-up form sends role, name, student_id, team_code as metadata).
create function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if m ->> 'role' in ('student', 'adviser') then
    perform public.create_profile(new.id, new.email, (m ->> 'role')::public.app_role,
      m ->> 'name', m ->> 'student_id', m ->> 'team_code', m ->> 'project_role');
  end if;       -- Google sign-ups have no metadata: they finish with complete_profile()
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.complete_profile(
  p_role public.app_role, p_name text, p_student_id text, p_team_code text, p_project_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Your profile already exists.';
  end if;
  perform public.create_profile(auth.uid(),
    (select email from auth.users where id = auth.uid()),
    p_role, p_name, p_student_id, p_team_code, p_project_role);
end $$;

-- ---------- team actions that need more than a simple update ----------
create function public.join_team(p_code text) returns void
  language plpgsql security definer set search_path = public as $$
declare v_code text := upper(btrim(p_code));
begin
  if public.my_role() is distinct from 'student' then raise exception 'Only students can join a team.'; end if;
  if public.my_team() is not null then raise exception 'You are already in a team.'; end if;
  if not exists (select 1 from public.teams where code = v_code) then
    raise exception 'That team code does not exist.';
  end if;
  update public.profiles set team_id = v_code where id = auth.uid();
  insert into public.audit_logs (actor_id, actor_name, actor_role, adviser_id, team_id, action, category, target_id, target_label, details)
    select auth.uid(), p.name, 'student', t.adviser_id, v_code, 'member_joined', 'member', auth.uid()::text, p.name,
           p.name || ' joined team ' || v_code || '.'
    from public.profiles p, public.teams t where p.id = auth.uid() and t.code = v_code;
end $$;

create function public.remove_member(p_user uuid) returns void
  language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  select team_id into v_code from public.profiles where id = p_user;
  if v_code is null or not public.owns_team(v_code) then
    raise exception 'You can only remove members of your own teams.';
  end if;
  delete from public.evaluations
    where team_id = v_code and (evaluator_id = p_user or evaluatee_id = p_user);
  update public.profiles set team_id = null where id = p_user;
end $$;

-- ---------- triggers that keep rows honest ----------
create function public.evaluations_guard() returns trigger
  language plpgsql as $$
begin
  if new.evaluator_id <> old.evaluator_id or new.evaluatee_id <> old.evaluatee_id
     or new.term <> old.term or new.team_id <> old.team_id or new.created_at <> old.created_at then
    raise exception 'Only the ratings and comments of an evaluation can be changed.';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger evaluations_guard_trg
  before update on public.evaluations
  for each row execute function public.evaluations_guard();

-- ---------- Row Level Security ----------
alter table public.adviser_invites enable row level security;
alter table public.teams           enable row level security;
alter table public.profiles        enable row level security;
alter table public.evaluations     enable row level security;
alter table public.grade_configs   enable row level security;
alter table public.grade_history   enable row level security;
alter table public.audit_logs      enable row level security;

-- adviser_invites: advisers manage it; students and guests cannot even read it
create policy invites_select on public.adviser_invites for select to authenticated
  using (public.my_role() = 'adviser');
create policy invites_insert on public.adviser_invites for insert to authenticated
  with check (public.my_role() = 'adviser' and added_by = auth.uid());
create policy invites_delete on public.adviser_invites for delete to authenticated
  using (public.my_role() = 'adviser');

-- teams: the owning adviser and the members can read; only the owning adviser changes
create policy teams_select on public.teams for select to authenticated
  using (adviser_id = auth.uid() or code = public.my_team());
create policy teams_insert on public.teams for insert to authenticated
  with check (public.my_role() = 'adviser' and adviser_id = auth.uid());
create policy teams_update on public.teams for update to authenticated
  using (adviser_id = auth.uid()) with check (adviser_id = auth.uid());
create policy teams_delete on public.teams for delete to authenticated
  using (adviser_id = auth.uid());

-- profiles: you, your teammates, and your adviser can read; you edit only yourself
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid()
         or (team_id is not null and team_id = public.my_team())
         or (team_id is not null and public.owns_team(team_id)));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- evaluations: PRIVACY RULE - only the author and the team's adviser can read
create policy evaluations_select on public.evaluations for select to authenticated
  using (evaluator_id = auth.uid() or public.owns_team(team_id));
create policy evaluations_insert on public.evaluations for insert to authenticated
  with check (
    public.my_role() = 'student'
    and evaluator_id = auth.uid()
    and team_id = public.my_team()
    and public.is_my_teammate(evaluatee_id));
create policy evaluations_update on public.evaluations for update to authenticated
  using (evaluator_id = auth.uid() and team_id = public.my_team())
  with check (evaluator_id = auth.uid());
create policy evaluations_delete on public.evaluations for delete to authenticated
  using (evaluator_id = auth.uid() or public.owns_team(team_id));

-- grade_configs: the owning adviser only
create policy grade_configs_all on public.grade_configs for all to authenticated
  using (adviser_id = auth.uid() and public.owns_team(team_id))
  with check (adviser_id = auth.uid() and public.owns_team(team_id));

-- grade_history: the student owns it; the student's adviser can read it
create policy grade_history_select on public.grade_history for select to authenticated
  using (user_id = auth.uid() or public.advises_user(user_id));
create policy grade_history_insert on public.grade_history for insert to authenticated
  with check (user_id = auth.uid());
create policy grade_history_delete on public.grade_history for delete to authenticated
  using (user_id = auth.uid());

-- audit_logs: insert only (no update or delete policy exists); the owning adviser reads
create policy audit_select on public.audit_logs for select to authenticated
  using (adviser_id = auth.uid());
create policy audit_insert on public.audit_logs for insert to authenticated
  with check (
    actor_id = auth.uid()
    and actor_role = public.my_role()
    and ( (team_id is null and actor_role = 'adviser' and adviser_id = auth.uid())
       or (team_id is not null
           and adviser_id = public.team_adviser(team_id)
           and (team_id = public.my_team() or public.owns_team(team_id))) ));

-- ---------- table privileges (RLS decides rows; GRANT decides columns) ----------
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, delete                           on public.adviser_invites to authenticated;
grant select, insert, delete                           on public.teams           to authenticated;
grant update (name, project, midterm_deadline, final_deadline) on public.teams   to authenticated;
grant select                                           on public.profiles        to authenticated;
grant update (name, project_role, photo_url, deadline_reminders_enabled) on public.profiles        to authenticated;
grant select, insert, delete                           on public.evaluations     to authenticated;
grant update (contribution, quality, communication, teamwork, reliability, initiative,
              strengths, improvements)                 on public.evaluations     to authenticated;
grant select, insert, update, delete                   on public.grade_configs   to authenticated;
grant select, insert, delete                           on public.grade_history   to authenticated;
grant select, insert                                   on public.audit_logs      to authenticated;

revoke execute on all functions in schema public from public;
grant execute on function public.team_exists(text)                                  to anon, authenticated;
grant execute on function public.my_role(), public.my_team(), public.owns_team(text),
      public.team_adviser(text), public.is_my_teammate(uuid), public.advises_user(uuid) to authenticated;
grant execute on function public.complete_profile(public.app_role, text, text, text, text) to authenticated;
grant execute on function public.join_team(text), public.remove_member(uuid)       to authenticated;

-- Realtime (needed so lists refresh by themselves). Run once; ignore the error if a table is already added.
alter publication supabase_realtime add table
  public.evaluations, public.teams, public.profiles, public.grade_configs,
  public.grade_history, public.audit_logs, public.adviser_invites;
