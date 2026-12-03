import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { createDemoNotes } from '../data/demoData';

export interface Note {
  id: number;
  user_id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

const DEMO_STORAGE_KEY = 'dlt-demo-notes';

function loadDemoNotes(): Note[] {
  try {
    const raw = sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Note[];
  } catch {
    // ignore
  }
  const initial = createDemoNotes();
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function saveDemoNotes(items: Note[]): void {
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export const useNotes = () => {
  const { user, isDemoMode } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNotes = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (isDemoMode) {
        setNotes(loadDemoNotes());
        return;
      }

      if (!user) {
        setNotes([]);
        return;
      }

      const { data, error: queryError } = await supabase
        .from('notes')
        .select('*')
        .eq('user_id', user.uid)
        .order('updated_at', { ascending: false });

      if (queryError) {
        if (queryError.message.includes('does not exist')) {
          setError('Notes table not found. Run supabase-complete-setup.sql in Supabase.');
        } else {
          setError(`Database error: ${queryError.message}`);
        }
        return;
      }

      setNotes((data as Note[]) || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load notes');
    } finally {
      setLoading(false);
    }
  }, [isDemoMode, user]);

  const addNote = useCallback(
    async (note: Omit<Note, 'id' | 'user_id' | 'created_at' | 'updated_at'>) => {
      setError(null);
      if (isDemoMode) {
        const now = new Date().toISOString();
        const created: Note = {
          ...note,
          id: Date.now(),
          user_id: 'demo-user',
          created_at: now,
          updated_at: now,
        };
        setNotes((prev) => {
          const next = [created, ...prev];
          saveDemoNotes(next);
          return next;
        });
        return created;
      }

      if (!user) throw new Error('You must sign in to add notes.');

      try {
        const { data, error: insertError } = await supabase
          .from('notes')
          .insert([{ ...note, user_id: user.uid }])
          .select()
          .single();

        if (insertError) throw insertError;
        const created = data as Note;
        setNotes((prev) => [created, ...prev]);
        return created;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to add note');
        throw err;
      }
    },
    [isDemoMode, user]
  );

  const updateNote = useCallback(
    async (id: number, updates: Partial<Pick<Note, 'title' | 'content'>>) => {
      setError(null);
      const updatedAt = new Date().toISOString();

      if (isDemoMode) {
        let updatedItem: Note | undefined;
        setNotes((prev) => {
          const next = prev.map((item) => {
            if (item.id !== id) return item;
            updatedItem = { ...item, ...updates, updated_at: updatedAt };
            return updatedItem;
          });
          saveDemoNotes(next);
          return next;
        });
        return updatedItem;
      }

      if (!user) throw new Error('You must sign in to update notes.');

      try {
        const { data, error: updateError } = await supabase
          .from('notes')
          .update({ ...updates, updated_at: updatedAt })
          .eq('id', id)
          .eq('user_id', user.uid)
          .select()
          .single();

        if (updateError) throw updateError;
        const updated = data as Note;
        setNotes((prev) => prev.map((item) => (item.id === id ? updated : item)));
        return updated;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to update note');
        throw err;
      }
    },
    [isDemoMode, user]
  );

  const deleteNote = useCallback(
    async (id: number) => {
      setError(null);
      if (isDemoMode) {
        setNotes((prev) => {
          const next = prev.filter((item) => item.id !== id);
          saveDemoNotes(next);
          return next;
        });
        return;
      }

      if (!user) throw new Error('You must sign in to delete notes.');

      try {
        const { error: deleteError } = await supabase
          .from('notes')
          .delete()
          .eq('id', id)
          .eq('user_id', user.uid);

        if (deleteError) throw deleteError;
        setNotes((prev) => prev.filter((item) => item.id !== id));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to delete note');
        throw err;
      }
    },
    [isDemoMode, user]
  );

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  return {
    notes,
    loading,
    error,
    addNote,
    updateNote,
    deleteNote,
    refetch: fetchNotes,
    isAuthenticated: Boolean(user || isDemoMode),
  };
};
