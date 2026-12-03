import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { createDemoExpenses } from '../data/demoData';

export type PaymentMethod = 'Cash' | 'bKash' | 'Nagad' | 'Card / Bank';

export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'bKash', 'Nagad', 'Card / Bank'];

export interface Expense {
  id: number;
  user_id: string;
  date: string;
  category: string;
  amount: number;
  note?: string;
  payment_method?: PaymentMethod;
  created_at?: string;
}

export type ExpenseInput = Omit<Expense, 'id' | 'user_id' | 'created_at'>;

interface LocalExpenseMeta {
  note?: string;
  payment_method?: PaymentMethod;
}

const DEMO_STORAGE_KEY = 'dlt-demo-expenses-v2';

function loadDemoExpenses(): Expense[] {
  try {
    const raw = sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Expense[];
  } catch {
    // ignore
  }
  const initial = createDemoExpenses();
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function saveDemoExpenses(items: Expense[]): void {
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

function loadLocalMeta(uid: string): Record<number, LocalExpenseMeta> {
  try {
    const raw = localStorage.getItem(`dlt-expense-meta-${uid}`);
    if (raw) return JSON.parse(raw) as Record<number, LocalExpenseMeta>;
  } catch {
    // ignore
  }
  return {};
}

function saveLocalMeta(uid: string, id: number, meta: LocalExpenseMeta): void {
  try {
    const current = loadLocalMeta(uid);
    current[id] = meta;
    localStorage.setItem(`dlt-expense-meta-${uid}`, JSON.stringify(current));
  } catch {
    // ignore
  }
}

function removeLocalMeta(uid: string, id: number): void {
  try {
    const current = loadLocalMeta(uid);
    delete current[id];
    localStorage.setItem(`dlt-expense-meta-${uid}`, JSON.stringify(current));
  } catch {
    // ignore
  }
}

function normalizePaymentMethod(val: unknown): PaymentMethod {
  if (val === 'bKash' || val === 'Nagad' || val === 'Card / Bank' || val === 'Cash') {
    return val;
  }
  return 'Cash';
}

function isMissingColumnError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const msg = String((err as { message?: unknown }).message || '').toLowerCase();
  const code = String((err as { code?: unknown }).code || '');
  return (
    code === 'PGRST204' ||
    code === '42703' ||
    msg.includes('column') ||
    msg.includes('schema cache')
  );
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === 'string' && msg) return msg;
  }
  return fallback;
}

export const useExpenses = () => {
  const { user, isDemoMode } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchExpenses = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (isDemoMode) {
        setExpenses(loadDemoExpenses());
        return;
      }

      if (!user) {
        setExpenses([]);
        return;
      }

      const { data, error: queryError } = await supabase
        .from('expenses')
        .select('*')
        .eq('user_id', user.uid)
        .order('date', { ascending: false });

      if (queryError) {
        if (
          queryError.code === 'PGRST116' ||
          queryError.code === '42P01' ||
          queryError.message.includes('does not exist')
        ) {
          setError('Expenses table not found. Run supabase-complete-setup.sql in Supabase SQL Editor.');
        } else {
          setError(`Database error: ${queryError.message}`);
        }
        return;
      }

      const localMeta = loadLocalMeta(user.uid);
      const normalized = (data || []).map((row) => {
        const id = Number(row.id);
        const fallback = localMeta[id];
        return {
          ...row,
          id,
          amount: Number(row.amount),
          note: typeof row.note === 'string' ? row.note : fallback?.note || '',
          payment_method: row.payment_method
            ? normalizePaymentMethod(row.payment_method)
            : fallback?.payment_method || 'Cash',
        };
      }) as Expense[];

      setExpenses(normalized);
    } catch (err: unknown) {
      setError(`Failed to load expenses: ${extractErrorMessage(err, 'Unexpected error')}`);
    } finally {
      setLoading(false);
    }
  }, [isDemoMode, user]);

  const addExpense = useCallback(
    async (expense: ExpenseInput) => {
      setError(null);
      const cleanNote = expense.note?.trim() || '';
      const cleanMethod = normalizePaymentMethod(expense.payment_method);

      if (isDemoMode) {
        const created: Expense = {
          date: expense.date,
          category: expense.category,
          amount: expense.amount,
          note: cleanNote,
          payment_method: cleanMethod,
          id: Date.now(),
          user_id: 'demo-user',
          created_at: new Date().toISOString(),
        };
        setExpenses((prev) => {
          const next = [created, ...prev];
          saveDemoExpenses(next);
          return next;
        });
        return created;
      }

      if (!user) {
        throw new Error('You must sign in to add expenses.');
      }

      try {
        const fullPayload = {
          date: expense.date,
          category: expense.category,
          amount: expense.amount,
          note: cleanNote,
          payment_method: cleanMethod,
          user_id: user.uid,
        };

        let { data, error: insertError } = await supabase
          .from('expenses')
          .insert([fullPayload])
          .select()
          .single();

        // Graceful fallback if optional note/payment_method columns aren't migrated yet
        if (insertError && isMissingColumnError(insertError)) {
          const retry = await supabase
            .from('expenses')
            .insert([
              {
                date: expense.date,
                category: expense.category,
                amount: expense.amount,
                user_id: user.uid,
              },
            ])
            .select()
            .single();
          data = retry.data;
          insertError = retry.error;
          if (!insertError && data) {
            saveLocalMeta(user.uid, Number(data.id), {
              note: cleanNote,
              payment_method: cleanMethod,
            });
          }
        }

        if (insertError) throw insertError;

        const created: Expense = {
          ...(data as Expense),
          id: Number(data.id),
          amount: Number(data.amount),
          note: cleanNote,
          payment_method: cleanMethod,
        };
        setExpenses((prev) => [created, ...prev]);
        return created;
      } catch (err: unknown) {
        const msg = extractErrorMessage(err, 'Failed to add expense');
        setError(msg);
        throw err;
      }
    },
    [isDemoMode, user]
  );

  const addExpensesBatch = useCallback(
    async (items: ExpenseInput[]) => {
      setError(null);
      if (items.length === 0) return [];

      const sanitized = items.map((item) => ({
        date: item.date,
        category: item.category,
        amount: item.amount,
        note: item.note?.trim() || '',
        payment_method: normalizePaymentMethod(item.payment_method),
      }));

      if (isDemoMode) {
        const nowTs = Date.now();
        const nowIso = new Date().toISOString();
        const created: Expense[] = sanitized.map((item, idx) => ({
          ...item,
          id: nowTs + idx,
          user_id: 'demo-user',
          created_at: nowIso,
        }));
        setExpenses((prev) => {
          const next = [...created, ...prev];
          saveDemoExpenses(next);
          return next;
        });
        return created;
      }

      if (!user) {
        throw new Error('You must sign in to add expenses.');
      }

      try {
        const fullPayloads = sanitized.map((item) => ({
          ...item,
          user_id: user.uid,
        }));

        let { data, error: insertError } = await supabase
          .from('expenses')
          .insert(fullPayloads)
          .select();

        if (insertError && isMissingColumnError(insertError)) {
          const basePayloads = sanitized.map((item) => ({
            date: item.date,
            category: item.category,
            amount: item.amount,
            user_id: user.uid,
          }));
          const retry = await supabase.from('expenses').insert(basePayloads).select();
          data = retry.data;
          insertError = retry.error;
          if (!insertError && Array.isArray(data)) {
            data.forEach((row, idx) => {
              const meta = sanitized[idx];
              if (meta) {
                saveLocalMeta(user.uid, Number(row.id), {
                  note: meta.note,
                  payment_method: meta.payment_method,
                });
              }
            });
          }
        }

        if (insertError) throw insertError;

        const created: Expense[] = (data || []).map((row, idx) => {
          const fallback = sanitized[idx];
          return {
            ...(row as Expense),
            id: Number(row.id),
            amount: Number(row.amount),
            note: typeof row.note === 'string' ? row.note : fallback?.note || '',
            payment_method: row.payment_method
              ? normalizePaymentMethod(row.payment_method)
              : fallback?.payment_method || 'Cash',
          };
        });

        setExpenses((prev) => [...created, ...prev]);
        return created;
      } catch (err: unknown) {
        const msg = extractErrorMessage(err, 'Failed to save expenses');
        setError(msg);
        throw err;
      }
    },
    [isDemoMode, user]
  );

  const updateExpense = useCallback(
    async (id: number, updates: ExpenseInput) => {
      setError(null);
      const cleanNote = updates.note?.trim() || '';
      const cleanMethod = normalizePaymentMethod(updates.payment_method);

      if (isDemoMode) {
        let updatedItem: Expense | undefined;
        setExpenses((prev) => {
          const next = prev.map((item) => {
            if (item.id !== id) return item;
            updatedItem = {
              ...item,
              date: updates.date,
              category: updates.category,
              amount: updates.amount,
              note: cleanNote,
              payment_method: cleanMethod,
            };
            return updatedItem;
          });
          saveDemoExpenses(next);
          return next;
        });
        return updatedItem;
      }

      if (!user) {
        throw new Error('You must sign in to update expenses.');
      }

      try {
        let { data, error: updateError } = await supabase
          .from('expenses')
          .update({
            date: updates.date,
            category: updates.category,
            amount: updates.amount,
            note: cleanNote,
            payment_method: cleanMethod,
          })
          .eq('id', id)
          .eq('user_id', user.uid)
          .select()
          .single();

        if (updateError && isMissingColumnError(updateError)) {
          const retry = await supabase
            .from('expenses')
            .update({
              date: updates.date,
              category: updates.category,
              amount: updates.amount,
            })
            .eq('id', id)
            .eq('user_id', user.uid)
            .select()
            .single();
          data = retry.data;
          updateError = retry.error;
          if (!updateError) {
            saveLocalMeta(user.uid, id, {
              note: cleanNote,
              payment_method: cleanMethod,
            });
          }
        }

        if (updateError) throw updateError;

        const updated: Expense = {
          ...(data as Expense),
          id: Number(data.id),
          amount: Number(data.amount),
          note: cleanNote,
          payment_method: cleanMethod,
        };
        setExpenses((prev) => prev.map((item) => (item.id === id ? updated : item)));
        return updated;
      } catch (err: unknown) {
        setError(extractErrorMessage(err, 'Failed to update expense'));
        throw err;
      }
    },
    [isDemoMode, user]
  );

  const deleteExpense = useCallback(
    async (id: number) => {
      setError(null);
      if (isDemoMode) {
        setExpenses((prev) => {
          const next = prev.filter((item) => item.id !== id);
          saveDemoExpenses(next);
          return next;
        });
        return;
      }

      if (!user) {
        throw new Error('You must sign in to delete expenses.');
      }

      try {
        const { error: deleteError } = await supabase
          .from('expenses')
          .delete()
          .eq('id', id)
          .eq('user_id', user.uid);

        if (deleteError) throw deleteError;
        removeLocalMeta(user.uid, id);
        setExpenses((prev) => prev.filter((item) => item.id !== id));
      } catch (err: unknown) {
        setError(extractErrorMessage(err, 'Failed to delete expense'));
        throw err;
      }
    },
    [isDemoMode, user]
  );

  const deleteAllExpenses = useCallback(async () => {
    setError(null);
    if (isDemoMode) {
      setExpenses([]);
      saveDemoExpenses([]);
      return;
    }

    if (!user) {
      throw new Error('You must sign in to delete expenses.');
    }

    try {
      const { error: deleteError } = await supabase
        .from('expenses')
        .delete()
        .eq('user_id', user.uid);

      if (deleteError) throw deleteError;
      try {
        localStorage.removeItem(`dlt-expense-meta-${user.uid}`);
      } catch {
        // ignore
      }
      setExpenses([]);
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Failed to delete all expenses'));
      throw err;
    }
  }, [isDemoMode, user]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  return {
    expenses,
    loading,
    error,
    addExpense,
    addExpensesBatch,
    updateExpense,
    deleteExpense,
    deleteAllExpenses,
    refetch: fetchExpenses,
    isAuthenticated: Boolean(user || isDemoMode),
  };
};
