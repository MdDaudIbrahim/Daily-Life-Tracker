import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus,
  X,
  CheckCircle2,
  Circle,
  Clock,
  Pencil,
  RefreshCw,
  AlertCircle,
  Trash2,
  GraduationCap,
  CalendarCheck2,
} from 'lucide-react';
import AuthGuard from '../components/AuthGuard';
import { useRoutines, type Routine as RoutineItem } from '../hooks/useRoutines';
import { useCourses } from '../hooks/useCourses';
import { formatTime12h } from '../utils/formatters';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const GRID_START_HOUR = 8;
const GRID_END_HOUR = 19;
const PIXELS_PER_HOUR = 64;

const TIME_SLOTS = Array.from(
  { length: GRID_END_HOUR - GRID_START_HOUR + 1 },
  (_, idx) => `${String(GRID_START_HOUR + idx).padStart(2, '0')}:00`
);

const COURSE_PALETTE = [
  'bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 border-indigo-500/35',
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/35',
  'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35',
  'bg-sky-500/15 text-sky-700 dark:text-sky-200 border-sky-500/35',
  'bg-rose-500/15 text-rose-700 dark:text-rose-200 border-rose-500/35',
  'bg-violet-500/15 text-violet-700 dark:text-violet-200 border-violet-500/35',
];

function timeToMinutes(time: string): number {
  const [hoursStr, minutesStr = '0'] = time.split(':');
  return Number.parseInt(hoursStr, 10) * 60 + Number.parseInt(minutesStr, 10);
}

function getCourseStyle(name: string): string {
  const hash = name.split('').reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return COURSE_PALETTE[hash % COURSE_PALETTE.length];
}

const Routine: React.FC = () => {
  const {
    routines,
    loading,
    error,
    addRoutine,
    updateRoutine,
    toggleRoutine,
    deleteRoutine,
    resetAllRoutines,
    refetch,
  } = useRoutines();

  const {
    courses,
    loading: coursesLoading,
    error: coursesError,
    addCourse: addCourseToDb,
    deleteCourse: deleteCourseFromDb,
  } = useCourses();

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<RoutineItem | null>(null);
  const [taskForm, setTaskForm] = useState({ time: '07:00', title: '' });
  const [taskFormError, setTaskFormError] = useState<string | null>(null);
  const [savingTask, setSavingTask] = useState(false);

  const [newCourse, setNewCourse] = useState({
    name: '',
    room: '',
    section: '',
    day: 'Sunday',
    startTime: '09:00',
    endTime: '10:30',
  });
  const [courseFormError, setCourseFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isTaskModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTaskModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow || '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isTaskModalOpen]);

  const openCreateTask = () => {
    setEditingTask(null);
    setTaskForm({ time: '07:00', title: '' });
    setTaskFormError(null);
    setIsTaskModalOpen(true);
  };

  const openEditTask = (routine: RoutineItem) => {
    setEditingTask(routine);
    setTaskForm({ time: routine.time, title: routine.title });
    setTaskFormError(null);
    setIsTaskModalOpen(true);
  };

  const closeTaskModal = () => {
    setIsTaskModalOpen(false);
    setEditingTask(null);
    setTaskFormError(null);
    setTaskForm({ time: '07:00', title: '' });
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = taskForm.title.trim();
    if (!title) {
      setTaskFormError('Please enter a task description.');
      return;
    }

    try {
      setSavingTask(true);
      setTaskFormError(null);
      if (editingTask) {
        await updateRoutine(editingTask.id, {
          time: taskForm.time,
          title,
        });
      } else {
        await addRoutine({
          time: taskForm.time,
          title,
          completed: false,
        });
      }
      closeTaskModal();
    } catch {
      setTaskFormError('Could not save routine task. Please try again.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleDeleteTask = async (id: number) => {
    if (!window.confirm('Delete this routine task?')) return;
    await deleteRoutine(id).catch(() => {});
  };

  const handleResetAll = async () => {
    if (!window.confirm('Reset completion status on all routine tasks?')) return;
    await resetAllRoutines().catch(() => {});
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCourseFormError(null);

    if (!newCourse.name.trim() || !newCourse.room.trim() || !newCourse.section.trim()) {
      setCourseFormError('Please fill in course name, room, and section.');
      return;
    }

    if (timeToMinutes(newCourse.endTime) <= timeToMinutes(newCourse.startTime)) {
      setCourseFormError('End time must be later than start time.');
      return;
    }

    await addCourseToDb({
      name: newCourse.name.trim(),
      room: newCourse.room.trim(),
      section: newCourse.section.trim(),
      day: newCourse.day,
      startTime: newCourse.startTime,
      endTime: newCourse.endTime,
    });

    setNewCourse({
      name: '',
      room: '',
      section: '',
      day: newCourse.day,
      startTime: '09:00',
      endTime: '10:30',
    });
  };

  const handleDeleteCourse = async (id: number) => {
    if (!window.confirm('Remove this course from your schedule?')) return;
    await deleteCourseFromDb(id);
  };

  const totalTasks = routines.length;
  const completedTasks = routines.filter((r) => r.completed).length;
  const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const gridHeight = (GRID_END_HOUR - GRID_START_HOUR) * PIXELS_PER_HOUR;

  return (
    <AuthGuard featureName="Daily Routine & Class Schedule">
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-ink">Daily Routine & Schedule</h1>
            <p className="text-sm text-ink-secondary mt-1">
              Build repeatable daily habits and organize your weekly university classes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {routines.length > 0 && (
              <button type="button" onClick={() => void handleResetAll()} className="btn-secondary">
                <RefreshCw size={15} />
                <span>Reset Today</span>
              </button>
            )}
            <button type="button" onClick={openCreateTask} className="btn-primary">
              <Plus size={16} />
              <span>Add Task</span>
            </button>
          </div>
        </div>

        {/* Loading & Errors */}
        {(loading || coursesLoading) && (
          <div className="surface-card p-6 flex items-center justify-center gap-3 text-sm text-ink-secondary">
            <RefreshCw className="animate-spin text-accent" size={18} />
            <span>Loading routine and schedule...</span>
          </div>
        )}

        {(error || coursesError) && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/25 flex items-center gap-3 text-sm text-red-500">
            <AlertCircle size={18} className="shrink-0" />
            <span className="flex-1">{error || coursesError}</span>
            <button type="button" onClick={() => void refetch()} className="btn-secondary py-1.5 text-xs">
              Retry
            </button>
          </div>
        )}

        {/* Daily Progress + Checklist */}
        <section className="space-y-4">
          <div className="surface-card p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <CalendarCheck2 size={18} className="text-accent" />
                <h2 className="text-base font-semibold text-ink">Today&apos;s Completion</h2>
              </div>
              <span className="metric-num font-mono text-sm font-semibold text-accent">
                {progressPercent}% ({completedTasks}/{totalTasks})
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-subtle overflow-hidden">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="surface-card overflow-hidden">
            <div className="px-6 py-4 border-b border-hairline flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">Daily Checklist</h2>
              <span className="font-mono text-xs text-ink-muted">Ordered by time</span>
            </div>

            {routines.length > 0 ? (
              <div className="divide-y divide-hairline">
                {routines.map((routine) => (
                  <div
                    key={routine.id}
                    className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4 hover:bg-elevated/60 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => void toggleRoutine(routine.id)}
                      className="flex items-center gap-3.5 flex-1 min-w-0 text-left group"
                    >
                      <span
                        className={
                          routine.completed
                            ? 'text-emerald-500 shrink-0'
                            : 'text-ink-muted group-hover:text-accent shrink-0 transition-colors'
                        }
                      >
                        {routine.completed ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            routine.completed ? 'line-through text-ink-muted' : 'text-ink'
                          }`}
                        >
                          {routine.title}
                        </p>
                        <p className="font-mono text-xs text-ink-muted mt-0.5 inline-flex items-center gap-1">
                          <Clock size={12} />
                          {formatTime12h(routine.time)}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditTask(routine)}
                        className="p-2 rounded-lg text-ink-muted hover:text-accent hover:bg-subtle transition-colors"
                        aria-label={`Edit ${routine.title}`}
                        title="Edit task"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteTask(routine.id)}
                        className="p-2 rounded-lg text-ink-muted hover:text-red-500 hover:bg-subtle transition-colors"
                        aria-label={`Delete ${routine.title}`}
                        title="Delete task"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              !loading && (
                <div className="p-10 text-center space-y-2">
                  <p className="text-sm font-medium text-ink-secondary">No routine tasks yet.</p>
                  <p className="text-xs text-ink-muted">
                    Add your daily habits to track completion progress.
                  </p>
                </div>
              )
            )}
          </div>
        </section>

        {/* Class Schedule Section */}
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <GraduationCap size={20} className="text-accent" />
            <h2 className="text-2xl font-bold text-ink">Weekly Class Schedule</h2>
          </div>

          {/* Add Course Form */}
          <form onSubmit={(e) => void handleAddCourse(e)} className="surface-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">Add Course Slot</h3>
              <span className="font-mono text-xs text-ink-muted">08:00 – 19:00 grid</span>
            </div>

            {courseFormError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
                {courseFormError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="lg:col-span-2">
                <label htmlFor="course-name" className="block text-xs font-medium text-ink-secondary mb-1">
                  Course Name
                </label>
                <input
                  id="course-name"
                  type="text"
                  value={newCourse.name}
                  onChange={(e) => setNewCourse({ ...newCourse, name: e.target.value })}
                  className="input-field"
                  placeholder="e.g. Machine Learning"
                />
              </div>
              <div>
                <label htmlFor="course-room" className="block text-xs font-medium text-ink-secondary mb-1">
                  Room
                </label>
                <input
                  id="course-room"
                  type="text"
                  value={newCourse.room}
                  onChange={(e) => setNewCourse({ ...newCourse, room: e.target.value })}
                  className="input-field"
                  placeholder="DS-402"
                />
              </div>
              <div>
                <label htmlFor="course-sec" className="block text-xs font-medium text-ink-secondary mb-1">
                  Section
                </label>
                <input
                  id="course-sec"
                  type="text"
                  value={newCourse.section}
                  onChange={(e) => setNewCourse({ ...newCourse, section: e.target.value })}
                  className="input-field"
                  placeholder="A"
                />
              </div>
              <div>
                <label htmlFor="course-day" className="block text-xs font-medium text-ink-secondary mb-1">
                  Day
                </label>
                <select
                  id="course-day"
                  value={newCourse.day}
                  onChange={(e) => setNewCourse({ ...newCourse, day: e.target.value })}
                  className="input-field"
                >
                  {DAYS.map((day) => (
                    <option key={day} value={day}>
                      {day}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="course-start" className="block text-xs font-medium text-ink-secondary mb-1">
                    Start
                  </label>
                  <input
                    id="course-start"
                    type="time"
                    value={newCourse.startTime}
                    onChange={(e) => setNewCourse({ ...newCourse, startTime: e.target.value })}
                    className="input-field px-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="course-end" className="block text-xs font-medium text-ink-secondary mb-1">
                    End
                  </label>
                  <input
                    id="course-end"
                    type="time"
                    value={newCourse.endTime}
                    onChange={(e) => setNewCourse({ ...newCourse, endTime: e.target.value })}
                    className="input-field px-2 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <button type="submit" className="btn-primary">
                <Plus size={16} />
                <span>Add Course</span>
              </button>
            </div>
          </form>

          {/* Weekly Calendar Grid */}
          <div className="surface-card p-5 overflow-x-auto">
            <div className="min-w-[820px]">
              <div className="grid grid-cols-[56px_repeat(7,1fr)] gap-2 pb-3 border-b border-hairline">
                <div className="font-mono text-[11px] text-ink-muted pt-0.5">TIME</div>
                {DAYS.map((day) => (
                  <div key={day} className="text-center text-xs font-semibold text-ink">
                    {day}
                  </div>
                ))}
              </div>

              <div className="relative mt-2 grid grid-cols-[56px_1fr]" style={{ height: `${gridHeight}px` }}>
                {/* Hour Labels */}
                <div className="relative">
                  {TIME_SLOTS.slice(0, -1).map((slot, idx) => (
                    <div
                      key={slot}
                      className="absolute left-0 font-mono text-[11px] text-ink-muted -translate-y-2"
                      style={{ top: `${idx * PIXELS_PER_HOUR}px` }}
                    >
                      {slot}
                    </div>
                  ))}
                </div>

                {/* Day Columns & Positioned Courses */}
                <div className="relative">
                  {TIME_SLOTS.map((slot, idx) => (
                    <div
                      key={slot}
                      className="absolute left-0 right-0 border-t border-hairline"
                      style={{ top: `${idx * PIXELS_PER_HOUR}px` }}
                    />
                  ))}

                  {courses.map((course) => {
                    const dayIndex = DAYS.indexOf(course.day);
                    if (dayIndex === -1) return null;

                    const startMin = timeToMinutes(course.start_time) - GRID_START_HOUR * 60;
                    const endMin = timeToMinutes(course.end_time) - GRID_START_HOUR * 60;
                    const clampedTop = Math.max(0, (startMin / 60) * PIXELS_PER_HOUR);
                    const rawHeight = ((endMin - startMin) / 60) * PIXELS_PER_HOUR;
                    const clampedHeight = Math.max(44, Math.min(rawHeight, gridHeight - clampedTop));

                    return (
                      <div
                        key={course.id}
                        className={`absolute p-2 rounded-xl border backdrop-blur-xs overflow-hidden ${getCourseStyle(
                          course.name
                        )}`}
                        style={{
                          top: `${clampedTop}px`,
                          height: `${clampedHeight}px`,
                          left: `calc(${(dayIndex * 100) / 7}% + 3px)`,
                          width: `calc(${100 / 7}% - 6px)`,
                        }}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <p className="text-xs font-bold leading-tight line-clamp-2">{course.name}</p>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCourse(course.id)}
                            className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 shrink-0"
                            aria-label={`Delete ${course.name}`}
                          >
                            <X size={13} />
                          </button>
                        </div>
                        <p className="text-[11px] opacity-85 mt-1 truncate">
                          {course.room} · Sec {course.section}
                        </p>
                        <p className="font-mono text-[10px] opacity-75 mt-0.5">
                          {formatTime12h(course.start_time)} – {formatTime12h(course.end_time)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Add / Edit Task Modal */}
        {isTaskModalOpen &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
              onClick={closeTaskModal}
            >
              <div
                className="surface-card w-full max-w-md p-6 shadow-elevated space-y-5"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="routine-modal-title"
              >
                <div className="flex items-center justify-between">
                  <h3 id="routine-modal-title" className="text-lg font-bold text-ink">
                    {editingTask ? 'Edit Routine Task' : 'Add Routine Task'}
                  </h3>
                  <button
                    type="button"
                    onClick={closeTaskModal}
                    className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-subtle"
                    aria-label="Close modal"
                  >
                    <X size={18} />
                  </button>
                </div>

                {taskFormError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-500">
                    {taskFormError}
                  </div>
                )}

                <form onSubmit={(e) => void handleSaveTask(e)} className="space-y-4">
                  <div>
                    <label htmlFor="task-time" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Scheduled Time
                    </label>
                    <input
                      id="task-time"
                      type="time"
                      value={taskForm.time}
                      onChange={(e) => setTaskForm({ ...taskForm, time: e.target.value })}
                      className="input-field font-mono"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="task-title" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Task Description
                    </label>
                    <input
                      id="task-title"
                      type="text"
                      value={taskForm.title}
                      onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                      className="input-field"
                      placeholder="e.g. Morning run or review lecture notes"
                      required
                      autoFocus
                    />
                  </div>

                  <div className="flex gap-2.5 pt-2">
                    <button type="button" onClick={closeTaskModal} className="btn-secondary flex-1">
                      Cancel
                    </button>
                    <button type="submit" disabled={savingTask} className="btn-primary flex-1">
                      {savingTask ? 'Saving...' : editingTask ? 'Update Task' : 'Add Task'}
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          )}
      </div>
    </AuthGuard>
  );
};

export default Routine;
