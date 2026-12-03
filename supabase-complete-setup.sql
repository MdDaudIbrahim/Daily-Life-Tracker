-- Daily Life Tracker - Supabase database schema
-- Run in Supabase Dashboard > SQL Editor

-- 1. Expenses
CREATE TABLE IF NOT EXISTS public.expenses (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  date DATE NOT NULL,
  category TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount >= 0),
  note TEXT DEFAULT '',
  payment_method TEXT DEFAULT 'Cash',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Safe column upgrades for existing deployments
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS note TEXT DEFAULT '';
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'Cash';

-- 2. Monthly Budgets / Initial Wallet Balance & Top-Ups
CREATE TABLE IF NOT EXISTS public.monthly_budgets (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  month_key TEXT NOT NULL,
  initial_balance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (initial_balance >= 0),
  top_ups JSONB NOT NULL DEFAULT '[]'::jsonb,
  rollover BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, month_key)
);

-- 3. Notes
CREATE TABLE IF NOT EXISTS public.notes (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Daily Routines
CREATE TABLE IF NOT EXISTS public.routines (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  time TEXT NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. University / Class Schedule Courses
CREATE TABLE IF NOT EXISTS public.courses (
  id BIGSERIAL PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  room TEXT NOT NULL,
  section TEXT NOT NULL,
  day TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_expenses_user_id ON public.expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(date);
CREATE INDEX IF NOT EXISTS idx_monthly_budgets_user_month ON public.monthly_budgets(user_id, month_key);
CREATE INDEX IF NOT EXISTS idx_notes_user_id ON public.notes(user_id);
CREATE INDEX IF NOT EXISTS idx_notes_updated_at ON public.notes(updated_at);
CREATE INDEX IF NOT EXISTS idx_routines_user_id ON public.routines(user_id);
CREATE INDEX IF NOT EXISTS idx_routines_time ON public.routines(time);
CREATE INDEX IF NOT EXISTS idx_courses_user_id ON public.courses(user_id);
CREATE INDEX IF NOT EXISTS idx_courses_day ON public.courses(day);

-- Enable Row Level Security
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

-- Grants for Supabase API roles
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.expenses TO anon, authenticated;
GRANT ALL ON TABLE public.monthly_budgets TO anon, authenticated;
GRANT ALL ON TABLE public.notes TO anon, authenticated;
GRANT ALL ON TABLE public.routines TO anon, authenticated;
GRANT ALL ON TABLE public.courses TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- Row Level Security policies (safe to re-run)
DROP POLICY IF EXISTS "expenses_app_access" ON public.expenses;
CREATE POLICY "expenses_app_access" ON public.expenses
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "monthly_budgets_app_access" ON public.monthly_budgets;
CREATE POLICY "monthly_budgets_app_access" ON public.monthly_budgets
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "notes_app_access" ON public.notes;
CREATE POLICY "notes_app_access" ON public.notes
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "routines_app_access" ON public.routines;
CREATE POLICY "routines_app_access" ON public.routines
  FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "courses_app_access" ON public.courses;
CREATE POLICY "courses_app_access" ON public.courses
  FOR ALL USING (true) WITH CHECK (true);

-- Optional stricter RLS:
-- If Firebase is connected under Supabase > Authentication > Third-Party Auth
-- and the Supabase client forwards the Firebase ID token via `accessToken`,
-- replace the policies above with owner-only checks:
--   USING ((auth.jwt()->>'sub') = user_id) WITH CHECK ((auth.jwt()->>'sub') = user_id)
