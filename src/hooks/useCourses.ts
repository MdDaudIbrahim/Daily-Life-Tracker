import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './useAuth';
import { createDemoCourses } from '../data/demoData';

export interface Course {
  id: number;
  user_id: string;
  name: string;
  room: string;
  section: string;
  day: string;
  start_time: string;
  end_time: string;
  created_at: string;
  updated_at: string;
}

export interface CourseInput {
  name: string;
  room: string;
  section: string;
  day: string;
  startTime: string;
  endTime: string;
}

const DEMO_STORAGE_KEY = 'dlt-demo-courses';

function loadDemoCourses(): Course[] {
  try {
    const raw = sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Course[];
  } catch {
    // ignore
  }
  const initial = createDemoCourses();
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // ignore
  }
  return initial;
}

function saveDemoCourses(items: Course[]): void {
  try {
    sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export const useCourses = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user, isDemoMode } = useAuth();

  const fetchCourses = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (isDemoMode) {
        setCourses(loadDemoCourses());
        return;
      }

      if (!user) {
        setCourses([]);
        return;
      }

      const { data, error: queryError } = await supabase
        .from('courses')
        .select('*')
        .eq('user_id', user.uid)
        .order('day', { ascending: true })
        .order('start_time', { ascending: true });

      if (queryError) {
        setError(`Failed to load courses: ${queryError.message}`);
        return;
      }

      setCourses((data as Course[]) || []);
    } catch {
      setError('An unexpected error occurred while loading courses.');
    } finally {
      setLoading(false);
    }
  }, [isDemoMode, user]);

  const addCourse = useCallback(
    async (courseData: CourseInput) => {
      setError(null);

      if (isDemoMode) {
        const now = new Date().toISOString();
        const created: Course = {
          id: Date.now(),
          user_id: 'demo-user',
          name: courseData.name,
          room: courseData.room,
          section: courseData.section,
          day: courseData.day,
          start_time: courseData.startTime,
          end_time: courseData.endTime,
          created_at: now,
          updated_at: now,
        };
        setCourses((prev) => {
          const next = [...prev, created];
          saveDemoCourses(next);
          return next;
        });
        return;
      }

      if (!user) {
        setError('You must sign in to add courses.');
        return;
      }

      try {
        const { data, error: insertError } = await supabase
          .from('courses')
          .insert([
            {
              user_id: user.uid,
              name: courseData.name,
              room: courseData.room,
              section: courseData.section,
              day: courseData.day,
              start_time: courseData.startTime,
              end_time: courseData.endTime,
            },
          ])
          .select();

        if (insertError) {
          setError(`Failed to add course: ${insertError.message}`);
          return;
        }

        if (data && data.length > 0) {
          setCourses((prev) => [...prev, data[0] as Course]);
        }
      } catch {
        setError('An unexpected error occurred while adding the course.');
      }
    },
    [isDemoMode, user]
  );

  const deleteCourse = useCallback(
    async (id: number) => {
      setError(null);

      if (isDemoMode) {
        setCourses((prev) => {
          const next = prev.filter((course) => course.id !== id);
          saveDemoCourses(next);
          return next;
        });
        return;
      }

      if (!user) {
        setError('You must sign in to delete courses.');
        return;
      }

      try {
        const { error: deleteError } = await supabase
          .from('courses')
          .delete()
          .eq('id', id)
          .eq('user_id', user.uid);

        if (deleteError) {
          setError(`Failed to delete course: ${deleteError.message}`);
          return;
        }

        setCourses((prev) => prev.filter((course) => course.id !== id));
      } catch {
        setError('An unexpected error occurred while deleting the course.');
      }
    },
    [isDemoMode, user]
  );

  const updateCourse = useCallback(
    async (id: number, courseData: CourseInput) => {
      setError(null);
      const updatedAt = new Date().toISOString();

      if (isDemoMode) {
        setCourses((prev) => {
          const next = prev.map((course) =>
            course.id === id
              ? {
                  ...course,
                  name: courseData.name,
                  room: courseData.room,
                  section: courseData.section,
                  day: courseData.day,
                  start_time: courseData.startTime,
                  end_time: courseData.endTime,
                  updated_at: updatedAt,
                }
              : course
          );
          saveDemoCourses(next);
          return next;
        });
        return;
      }

      if (!user) {
        setError('You must sign in to update courses.');
        return;
      }

      try {
        const { data, error: updateError } = await supabase
          .from('courses')
          .update({
            name: courseData.name,
            room: courseData.room,
            section: courseData.section,
            day: courseData.day,
            start_time: courseData.startTime,
            end_time: courseData.endTime,
            updated_at: updatedAt,
          })
          .eq('id', id)
          .eq('user_id', user.uid)
          .select();

        if (updateError) {
          setError(`Failed to update course: ${updateError.message}`);
          return;
        }

        if (data && data.length > 0) {
          setCourses((prev) => prev.map((course) => (course.id === id ? (data[0] as Course) : course)));
        }
      } catch {
        setError('An unexpected error occurred while updating the course.');
      }
    },
    [isDemoMode, user]
  );

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  return {
    courses,
    loading,
    error,
    addCourse,
    deleteCourse,
    updateCourse,
    refetch: fetchCourses,
  };
};
