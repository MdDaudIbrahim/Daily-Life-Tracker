import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { createDemoBudgets } from '../data/demoData';

export interface FundTopUp {
  id: string;
  amount: number;
  source: string;
  date: string;
}

export interface MonthlyBudget {
  month_key: string;
  initial_balance: number;
  top_ups: FundTopUp[];
  rollover: boolean;
  updated_at: string;
}

const DEMO_BUDGETS_KEY = 'dlt-demo-budgets-v1';

function loadDemoBudgets(): Record<string, MonthlyBudget> {
  try {
    const raw = sessionStorage.getItem(DEMO_BUDGETS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, MonthlyBudget>;
  } catch {
    // ignore
  }
  const initial = createDemoBudgets();
  try {
    sessionStorage.setItem(DEMO_BUDGETS_KEY, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function saveDemoBudgets(map: Record<string, MonthlyBudget>): void {
  try {
    sessionStorage.setItem(DEMO_BUDGETS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function loadLocalBudgets(uid: string): Record<string, MonthlyBudget> {
  try {
    const raw = localStorage.getItem(`dlt-budgets-${uid}`);
    if (raw) return JSON.parse(raw) as Record<string, MonthlyBudget>;
  } catch {
    // ignore
  }
  return {};
}

function saveLocalBudgets(uid: string, map: Record<string, MonthlyBudget>): void {
  try {
    localStorage.setItem(`dlt-budgets-${uid}`, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = String((err as { code?: unknown }).code || '');
  const msg = String((err as { message?: unknown }).message || '').toLowerCase();
  return code === '42P01' || code === 'PGRST205' || msg.includes('does not exist') || msg.includes('schema cache');
}

export const useBudgets = () => {
  const { user, isDemoMode } = useAuth();
  const [budgets, setBudgets] = useState<Record<string, MonthlyBudget>>({});
  const [loading, setLoading] = useState(true);
  const [usingLocalFallback, setUsingLocalFallback] = useState(false);

  const fetchBudgets = useCallback(async () => {
    try {
      setLoading(true);
      setUsingLocalFallback(false);

      if (isDemoMode) {
        setBudgets(loadDemoBudgets());
        return;
      }

      if (!user) {
        setBudgets({});
        return;
      }

      const { data, error } = await supabase
        .from('monthly_budgets')
        .select('*')
        .eq('user_id', user.uid);

      if (error) {
        if (isMissingTableError(error)) {
          setUsingLocalFallback(true);
          setBudgets(loadLocalBudgets(user.uid));
          return;
        }
        setBudgets(loadLocalBudgets(user.uid));
        return;
      }

      const map: Record<string, MonthlyBudget> = {};
      for (const row of data || []) {
        const key = String(row.month_key);
        map[key] = {
          month_key: key,
          initial_balance: Number(row.initial_balance) || 0,
          top_ups: Array.isArray(row.top_ups) ? (row.top_ups as FundTopUp[]) : [],
          rollover: Boolean(row.rollover),
          updated_at: String(row.updated_at || new Date().toISOString()),
        };
      }
      setBudgets(map);
      saveLocalBudgets(user.uid, map);
    } catch {
      if (user) {
        setUsingLocalFallback(true);
        setBudgets(loadLocalBudgets(user.uid));
      }
    } finally {
      setLoading(false);
    }
  }, [isDemoMode, user]);

  const persistBudget = useCallback(
    async (entry: MonthlyBudget) => {
      if (isDemoMode) {
        setBudgets((prev) => {
          const next = { ...prev, [entry.month_key]: entry };
          saveDemoBudgets(next);
          return next;
        });
        return;
      }

      if (!user) return;

      // Optimistic local state + localStorage mirror
      setBudgets((prev) => {
        const next = { ...prev, [entry.month_key]: entry };
        saveLocalBudgets(user.uid, next);
        return next;
      });

      try {
        const { error } = await supabase.from('monthly_budgets').upsert(
          {
            user_id: user.uid,
            month_key: entry.month_key,
            initial_balance: entry.initial_balance,
            top_ups: entry.top_ups,
            rollover: entry.rollover,
            updated_at: entry.updated_at,
          },
          { onConflict: 'user_id,month_key' }
        );

        if (error && isMissingTableError(error)) {
          setUsingLocalFallback(true);
        }
      } catch {
        setUsingLocalFallback(true);
      }
    },
    [isDemoMode, user]
  );

  const getBudgetSummary = useCallback(
    (monthKey: string) => {
      const entry = budgets[monthKey];
      const initialBalance = entry?.initial_balance ?? 0;
      const topUps = entry?.top_ups ?? [];
      const totalTopUps = topUps.reduce((sum, item) => sum + item.amount, 0);
      return {
        hasBudget: Boolean(entry && (initialBalance > 0 || totalTopUps > 0)),
        initialBalance,
        topUps,
        totalTopUps,
        totalFunds: initialBalance + totalTopUps,
        rollover: entry?.rollover ?? false,
      };
    },
    [budgets]
  );

  const setInitialBalance = useCallback(
    async (monthKey: string, amount: number, rollover?: boolean) => {
      const existing = budgets[monthKey];
      const entry: MonthlyBudget = {
        month_key: monthKey,
        initial_balance: Math.max(0, amount),
        top_ups: existing?.top_ups ?? [],
        rollover: rollover ?? existing?.rollover ?? false,
        updated_at: new Date().toISOString(),
      };
      await persistBudget(entry);
    },
    [budgets, persistBudget]
  );

  const addTopUp = useCallback(
    async (monthKey: string, input: { amount: number; source: string; date: string }) => {
      const existing = budgets[monthKey];
      const nextTopUp: FundTopUp = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        amount: Math.max(0, input.amount),
        source: input.source.trim() || 'Additional Funds',
        date: input.date,
      };
      const entry: MonthlyBudget = {
        month_key: monthKey,
        initial_balance: existing?.initial_balance ?? 0,
        top_ups: [nextTopUp, ...(existing?.top_ups ?? [])],
        rollover: existing?.rollover ?? false,
        updated_at: new Date().toISOString(),
      };
      await persistBudget(entry);
    },
    [budgets, persistBudget]
  );

  const deleteTopUp = useCallback(
    async (monthKey: string, topUpId: string) => {
      const existing = budgets[monthKey];
      if (!existing) return;
      const entry: MonthlyBudget = {
        ...existing,
        top_ups: existing.top_ups.filter((t) => t.id !== topUpId),
        updated_at: new Date().toISOString(),
      };
      await persistBudget(entry);
    },
    [budgets, persistBudget]
  );

  useEffect(() => {
    void fetchBudgets();
  }, [fetchBudgets]);

  return {
    budgets,
    loading,
    usingLocalFallback,
    getBudgetSummary,
    setInitialBalance,
    addTopUp,
    deleteTopUp,
    refetch: fetchBudgets,
  };
};
