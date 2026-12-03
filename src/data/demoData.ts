import type { Expense } from '../hooks/useExpenses';
import type { MonthlyBudget } from '../hooks/useBudgets';
import type { Note } from '../hooks/useNotes';
import type { Routine } from '../hooks/useRoutines';
import type { Course } from '../hooks/useCourses';

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function monthKeyOffset(monthsAgo: number): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function dateInMonthOffset(monthsAgo: number, dayOfMonth: number): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  const maxDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const capped = monthsAgo === 0 ? Math.min(dayOfMonth, now.getDate()) : Math.min(dayOfMonth, maxDay);
  d.setDate(Math.max(1, capped));
  return formatYmd(d);
}

function daysAgoIsoDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return formatYmd(d);
}

function daysAgoIsoTimestamp(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString();
}

export function createDemoExpenses(): Expense[] {
  const nowDay = new Date().getDate();
  return [
    // Current month
    { id: 101, user_id: 'demo-user', date: dateInMonthOffset(0, nowDay), category: 'Food', amount: 420, note: 'Lunch with friends near campus', payment_method: 'bKash' },
    { id: 102, user_id: 'demo-user', date: dateInMonthOffset(0, nowDay), category: 'Transport', amount: 180, note: 'Pathao bike + local bus', payment_method: 'Cash' },
    { id: 103, user_id: 'demo-user', date: dateInMonthOffset(0, Math.max(1, nowDay - 1)), category: 'Groceries', amount: 1650, note: 'Weekly vegetables, rice & eggs', payment_method: 'bKash' },
    { id: 104, user_id: 'demo-user', date: dateInMonthOffset(0, Math.max(1, nowDay - 1)), category: 'Subscriptions', amount: 1190, note: 'Cloud tools & mobile internet pack', payment_method: 'Card / Bank' },
    { id: 105, user_id: 'demo-user', date: dateInMonthOffset(0, Math.max(1, nowDay - 2)), category: 'Education', amount: 850, note: 'Course printouts & notebook', payment_method: 'Cash' },
    { id: 106, user_id: 'demo-user', date: dateInMonthOffset(0, 1), category: 'Utilities', amount: 2300, note: 'WiFi & electricity share', payment_method: 'Nagad' },
    { id: 107, user_id: 'demo-user', date: dateInMonthOffset(0, 1), category: 'Gym/Fitness', amount: 1500, note: 'Monthly gym membership renewal', payment_method: 'bKash' },

    // 1 month ago
    { id: 111, user_id: 'demo-user', date: dateInMonthOffset(1, 24), category: 'Groceries', amount: 2950, note: 'Monthly super-shop essentials', payment_method: 'bKash' },
    { id: 112, user_id: 'demo-user', date: dateInMonthOffset(1, 19), category: 'Utilities', amount: 2450, note: 'Electricity, gas & broadband', payment_method: 'Nagad' },
    { id: 113, user_id: 'demo-user', date: dateInMonthOffset(1, 15), category: 'Food', amount: 2150, note: 'Dining out & coffee sessions', payment_method: 'Cash' },
    { id: 114, user_id: 'demo-user', date: dateInMonthOffset(1, 10), category: 'Transport', amount: 1320, note: 'Metro Rail card reload + rickshaw', payment_method: 'Cash' },
    { id: 115, user_id: 'demo-user', date: dateInMonthOffset(1, 6), category: 'Shopping', amount: 2400, note: 'USB-C hub & desk organizer', payment_method: 'Card / Bank' },
    { id: 116, user_id: 'demo-user', date: dateInMonthOffset(1, 3), category: 'Gym/Fitness', amount: 1500, note: 'Monthly gym membership', payment_method: 'bKash' },

    // 2 months ago
    { id: 121, user_id: 'demo-user', date: dateInMonthOffset(2, 22), category: 'Groceries', amount: 3100, note: 'Monthly pantry restock', payment_method: 'bKash' },
    { id: 122, user_id: 'demo-user', date: dateInMonthOffset(2, 16), category: 'Food', amount: 2680, note: 'Campus meals & weekend dinner', payment_method: 'Cash' },
    { id: 123, user_id: 'demo-user', date: dateInMonthOffset(2, 12), category: 'Utilities', amount: 2300, note: 'Broadband & electricity', payment_method: 'Nagad' },
    { id: 124, user_id: 'demo-user', date: dateInMonthOffset(2, 7), category: 'Education', amount: 1950, note: 'Reference books & lab fees', payment_method: 'Card / Bank' },
    { id: 125, user_id: 'demo-user', date: dateInMonthOffset(2, 4), category: 'Transport', amount: 1200, note: 'Daily commute', payment_method: 'Cash' },

    // 3 months ago
    { id: 131, user_id: 'demo-user', date: dateInMonthOffset(3, 21), category: 'Groceries', amount: 2800, note: 'Groceries & fruits', payment_method: 'bKash' },
    { id: 132, user_id: 'demo-user', date: dateInMonthOffset(3, 14), category: 'Travel', amount: 3800, note: 'Weekend family visit tickets', payment_method: 'Card / Bank' },
    { id: 133, user_id: 'demo-user', date: dateInMonthOffset(3, 9), category: 'Food', amount: 2200, note: 'Meals & snacks', payment_method: 'Cash' },
    { id: 134, user_id: 'demo-user', date: dateInMonthOffset(3, 5), category: 'Utilities', amount: 2350, note: 'Monthly bills', payment_method: 'Nagad' },

    // 4 months ago
    { id: 141, user_id: 'demo-user', date: dateInMonthOffset(4, 20), category: 'Groceries', amount: 2650, note: 'Groceries', payment_method: 'bKash' },
    { id: 142, user_id: 'demo-user', date: dateInMonthOffset(4, 13), category: 'Clothing', amount: 3100, note: 'Casual shirts & sneakers', payment_method: 'Card / Bank' },
    { id: 143, user_id: 'demo-user', date: dateInMonthOffset(4, 8), category: 'Food', amount: 2050, note: 'Daily meals', payment_method: 'Cash' },
    { id: 144, user_id: 'demo-user', date: dateInMonthOffset(4, 3), category: 'Utilities', amount: 2250, note: 'WiFi & utilities', payment_method: 'Nagad' },

    // 5 months ago
    { id: 151, user_id: 'demo-user', date: dateInMonthOffset(5, 19), category: 'Groceries', amount: 2900, note: 'Groceries', payment_method: 'bKash' },
    { id: 152, user_id: 'demo-user', date: dateInMonthOffset(5, 11), category: 'Healthcare', amount: 1750, note: 'Dental checkup & pharmacy', payment_method: 'Cash' },
    { id: 153, user_id: 'demo-user', date: dateInMonthOffset(5, 6), category: 'Food', amount: 2300, note: 'Food & tea', payment_method: 'Cash' },
    { id: 154, user_id: 'demo-user', date: dateInMonthOffset(5, 2), category: 'Utilities', amount: 2200, note: 'Monthly utilities', payment_method: 'Nagad' },
  ];
}

export function createDemoBudgets(): Record<string, MonthlyBudget> {
  const now = new Date().toISOString();
  return {
    [monthKeyOffset(0)]: {
      month_key: monthKeyOffset(0),
      initial_balance: 15000,
      top_ups: [
        {
          id: 'topup-1',
          amount: 3500,
          source: 'Part-time IT allowance',
          date: daysAgoIsoDate(0),
        },
      ],
      rollover: false,
      updated_at: now,
    },
    [monthKeyOffset(1)]: {
      month_key: monthKeyOffset(1),
      initial_balance: 15000,
      top_ups: [],
      rollover: false,
      updated_at: now,
    },
    [monthKeyOffset(2)]: {
      month_key: monthKeyOffset(2),
      initial_balance: 14500,
      top_ups: [],
      rollover: false,
      updated_at: now,
    },
    [monthKeyOffset(3)]: {
      month_key: monthKeyOffset(3),
      initial_balance: 14000,
      top_ups: [],
      rollover: false,
      updated_at: now,
    },
    [monthKeyOffset(4)]: {
      month_key: monthKeyOffset(4),
      initial_balance: 14000,
      top_ups: [],
      rollover: false,
      updated_at: now,
    },
    [monthKeyOffset(5)]: {
      month_key: monthKeyOffset(5),
      initial_balance: 13500,
      top_ups: [],
      rollover: false,
      updated_at: now,
    },
  };
}

export function createDemoNotes(): Note[] {
  return [
    {
      id: 201,
      user_id: 'demo-user',
      title: 'Weekly Priorities',
      content:
        '1. Review monthly grocery and utility budget targets\n2. Prepare Machine Learning lab presentation slides\n3. Finish Software Engineering project sprint tasks\n4. Organize semester notes and exam prep checklist',
      created_at: daysAgoIsoTimestamp(1),
      updated_at: daysAgoIsoTimestamp(0),
    },
    {
      id: 202,
      user_id: 'demo-user',
      title: 'System Design Study Notes',
      content:
        'Key takeaways from class & reading:\n- Add indexes on user_id and date columns to keep filtered queries fast.\n- Enforce Row Level Security policies at the database layer.\n- Debounce live search inputs by ~300ms to avoid unnecessary API calls.',
      created_at: daysAgoIsoTimestamp(3),
      updated_at: daysAgoIsoTimestamp(2),
    },
    {
      id: 203,
      user_id: 'demo-user',
      title: 'Reading & Learning Queue',
      content:
        '- Designing Data-Intensive Applications (Ch. 5: Replication)\n- Clean Architecture by Robert C. Martin\n- React docs: Keeping components pure',
      created_at: daysAgoIsoTimestamp(5),
      updated_at: daysAgoIsoTimestamp(4),
    },
  ];
}

export function createDemoRoutines(): Routine[] {
  const now = new Date().toISOString();
  return [
    { id: 301, user_id: 'demo-user', title: 'Morning hydration & 20-minute mobility stretch', time: '07:00', completed: true, created_at: now, updated_at: now },
    { id: 302, user_id: 'demo-user', title: 'Focused coding & project work', time: '09:30', completed: true, created_at: now, updated_at: now },
    { id: 303, user_id: 'demo-user', title: 'Review daily expenses and budget pacing', time: '14:00', completed: true, created_at: now, updated_at: now },
    { id: 304, user_id: 'demo-user', title: 'Strength training / evening walk', time: '17:30', completed: false, created_at: now, updated_at: now },
    { id: 305, user_id: 'demo-user', title: 'Plan tomorrow & read 20 pages before sleep', time: '22:00', completed: false, created_at: now, updated_at: now },
  ];
}

export function createDemoCourses(): Course[] {
  const now = new Date().toISOString();
  return [
    { id: 401, user_id: 'demo-user', name: 'Machine Learning', room: 'DS-402', section: 'A', day: 'Sunday', start_time: '09:30', end_time: '11:00', created_at: now, updated_at: now },
    { id: 402, user_id: 'demo-user', name: 'Software Engineering', room: 'DN-310', section: 'B', day: 'Monday', start_time: '11:00', end_time: '12:30', created_at: now, updated_at: now },
    { id: 403, user_id: 'demo-user', name: 'Machine Learning Lab', room: 'CL-05', section: 'A', day: 'Tuesday', start_time: '14:00', end_time: '16:00', created_at: now, updated_at: now },
    { id: 404, user_id: 'demo-user', name: 'Computer Networks', room: 'DS-208', section: 'C', day: 'Wednesday', start_time: '10:00', end_time: '11:30', created_at: now, updated_at: now },
    { id: 405, user_id: 'demo-user', name: 'Data Visualization', room: 'DN-412', section: 'A', day: 'Thursday', start_time: '13:00', end_time: '14:30', created_at: now, updated_at: now },
  ];
}
