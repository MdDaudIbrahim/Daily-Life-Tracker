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

-- Row Level Security (RLS) policy examples
-- When Firebase is configured under Supabase > Authentication > Third-Party Auth,
-- enforce per-user access with policies matching auth.jwt()->>'sub' to user_id:
--
--   CREATE POLICY "expenses_owner_only" ON public.expenses
--     FOR ALL USING ((auth.jwt()->>'sub') = user_id)
--     WITH CHECK ((auth.jwt()->>'sub') = user_id);
--
--   CREATE POLICY "monthly_budgets_owner_only" ON public.monthly_budgets
--     FOR ALL USING ((auth.jwt()->>'sub') = user_id)
--     WITH CHECK ((auth.jwt()->>'sub') = user_id);
--
--   CREATE POLICY "notes_owner_only" ON public.notes
--     FOR ALL USING ((auth.jwt()->>'sub') = user_id)
--     WITH CHECK ((auth.jwt()->>'sub') = user_id);
--
--   CREATE POLICY "routines_owner_only" ON public.routines
--     FOR ALL USING ((auth.jwt()->>'sub') = user_id)
--     WITH CHECK ((auth.jwt()->>'sub') = user_id);
--
--   CREATE POLICY "courses_owner_only" ON public.courses
--     FOR ALL USING ((auth.jwt()->>'sub') = user_id)
--     WITH CHECK ((auth.jwt()->>'sub') = user_id);
