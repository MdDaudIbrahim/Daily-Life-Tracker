import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { createDemoRoutines } from '../data/demoData';

export interface Routine {
  id: number;
  user_id: string;
  title: string;
  time: string;
  completed: boolean;
  created_at: string;
  updated_at: string;
}

const DEMO_STORAGE_KEY = 'dlt-demo-routines';

function loadDemoRoutines(): Routine[] {
  try {
    const raw = sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Routine[];
  } catch {
    // ignore
  }
  const initial = createDemoRoutines();
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function saveDemoRoutines(items: Routine[]): void {
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export const useRoutines = () => {
  const { user, isDemoMode } = useAuth();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRoutines = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (isDemoMode) {
        setRoutines(loadDemoRoutines().sort((a, b) => a.time.localeCompare(b.time)));
        return;
      }

      if (!user) {
        setRoutines([]);
        return;
      }

      const { data, error: queryError } = await supabase
        .from('routines')
        .select('*')
        .eq('user_id', user.uid)
        .order('time', { ascending: true });

      if (queryError) {
        if (queryError.message.includes('does not exist')) {
          setError('Routines table not found. Run supabase-complete-setup.sql in Supabase.');
        } else {
          setError(`Database error: ${queryError.message}`);
        }
        return;
      }

      setRoutines((data as Routine[]) || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load routines');
    } finally {
      setLoading(false);
    }
  }, [isDemoMode, user]);

  const addRoutine = useCallback(
    async (routine: Omit<Routine, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => {
      setError(null);
      if (isDemoMode) {
        const now = new Date().toISOString();
        const created: Routine = {
          ...routine,
          id: Date.now(),
          user_id: 'demo-user',
          created_at: now,
          updated_at: now,
        };
        setRoutines((prev) => {
          const next = [...prev, created].sort((a, b) => a.time.localeCompare(b.time));
          saveDemoRoutines(next);
          return next;
        });
        return created;
      }

      if (!user) throw new Error('You must sign in to add routines.');

      try {
        const { data, error: insertError } = await supabase
          .from('routines')
          .insert([{ ...routine, user_id: user.uid }])
          .select()
          .single();

        if (insertError) throw insertError;
        const created = data as Routine;
        setRoutines((prev) => [...prev, created].sort((a, b) => a.time.localeCompare(b.time)));
        return created;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to add routine');
        throw err;
      }
    },
    [isDemoMode, user]
  );

  const updateRoutine = useCallback(
    async (id: number, updates: Partial<Pick<Routine, 'title' | 'time' | 'completed'>>) => {
      setError(null);
      const updatedAt = new Date().toISOString();

      if (isDemoMode) {
        let updatedItem: Routine | undefined;
        setRoutines((prev) => {
          const next = prev
            .map((item) => {
              if (item.id !== id) return item;
              updatedItem = { ...item, ...updates, updated_at: updatedAt };
              return updatedItem;
            })
            .sort((a, b) => a.time.localeCompare(b.time));
          saveDemoRoutines(next);
          return next;
        });
        return updatedItem;
      }

      if (!user) throw new Error('You must sign in to update routines.');

      try {
        const { data, error: updateError } = await supabase
          .from('routines')
          .update({ ...updates, updated_at: updatedAt })
          .eq('id', id)
          .eq('user_id', user.uid)
          .select()
          .single();

        if (updateError) throw updateError;
        const updated = data as Routine;
        setRoutines((prev) =>
          prev.map((item) => (item.id === id ? updated : item)).sort((a, b) => a.time.localeCompare(b.time))
        );
        return updated;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to update routine');
        throw err;
      }
    },
    [isDemoMode, user]
  );

  const toggleRoutine = useCallback(
    async (id: number) => {
      const target = routines.find((r) => r.id === id);
      if (!target) return;
      return updateRoutine(id, { completed: !target.completed });
    },
    [routines, updateRoutine]
  );

  const deleteRoutine = useCallback(
    async (id: number) => {
      setError(null);
      if (isDemoMode) {
        setRoutines((prev) => {
          const next = prev.filter((item) => item.id !== id);
          saveDemoRoutines(next);
          return next;
        });
        return;
      }

      if (!user) throw new Error('You must sign in to delete routines.');

      try {
        const { error: deleteError } = await supabase
          .from('routines')
          .delete()
          .eq('id', id)
          .eq('user_id', user.uid);

        if (deleteError) throw deleteError;
        setRoutines((prev) => prev.filter((item) => item.id !== id));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to delete routine');
        throw err;
      }
    },
    [isDemoMode, user]
  );

  const resetAllRoutines = useCallback(async () => {
    setError(null);
    const updatedAt = new Date().toISOString();

    if (isDemoMode) {
      setRoutines((prev) => {
        const next = prev.map((item) => ({ ...item, completed: false, updated_at: updatedAt }));
        saveDemoRoutines(next);
        return next;
      });
      return;
    }

    if (!user) throw new Error('You must sign in to reset routines.');

    try {
      const { data, error: resetError } = await supabase
        .from('routines')
        .update({ completed: false, updated_at: updatedAt })
        .eq('user_id', user.uid)
        .select();

      if (resetError) throw resetError;
      const next = ((data as Routine[]) || []).sort((a, b) => a.time.localeCompare(b.time));
      setRoutines(next);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to reset routines');
      throw err;
    }
  }, [isDemoMode, user]);

  useEffect(() => {
    fetchRoutines();
  }, [fetchRoutines]);

  return {
    routines,
    loading,
    error,
    addRoutine,
    updateRoutine,
    toggleRoutine,
    deleteRoutine,
    resetAllRoutines,
    refetch: fetchRoutines,
    isAuthenticated: Boolean(user || isDemoMode),
  };
};
