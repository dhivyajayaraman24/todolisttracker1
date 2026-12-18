export const TASK_PRIORITIES = Object.freeze(['Low', 'Medium', 'High']);

export const TASK_STATUS = Object.freeze({
  pending: 'pending',
  completed: 'completed',
});

export const TASK_FILTERS = Object.freeze({
  all: 'all',
  pending: TASK_STATUS.pending,
  completed: TASK_STATUS.completed,
});

export const mutableTaskFieldNames = Object.freeze([
  'title',
  'description',
  'dueDate',
  'priority',
]);

const DATE_KEY_PATTERN = /^(\d{4,})-(\d{2})-(\d{2})$/;
const TASK_SEEDS = Object.freeze([
  {
    id: 'invoice',
    title: 'Follow up on the print shop invoice',
    description: 'Confirm the outstanding balance for the sample menu cards.',
    dueOffset: -2,
    priority: 'High',
    status: TASK_STATUS.pending,
  },
  {
    id: 'stock',
    title: 'Reorder packing supplies',
    description: 'Check the stockroom before ordering more mailers and tape.',
    dueOffset: -1,
    priority: 'Medium',
    status: TASK_STATUS.pending,
  },
  {
    id: 'quote',
    title: 'Review the new supplier quote',
    description: 'Compare lead times and minimum quantities against the current supplier.',
    dueOffset: 0,
    priority: 'High',
    status: TASK_STATUS.pending,
  },
  {
    id: 'window',
    title: 'Plan next week\'s window display',
    description: 'Make a short list of products to feature.',
    dueOffset: 3,
    priority: 'Low',
    status: TASK_STATUS.pending,
  },
  {
    id: 'receipts',
    title: 'File last week\'s receipts',
    description: 'Group sample receipts by date for the bookkeeping folder.',
    dueOffset: -4,
    priority: 'Low',
    status: TASK_STATUS.completed,
  },
]);

const padCalendarPart = (value, size) => String(value).padStart(size, '0');

export const formatLocalCalendarKey = ({ year, month, day }) => (
  `${padCalendarPart(year, 4)}-${padCalendarPart(month, 2)}-${padCalendarPart(day, 2)}`
);

const isLeapYear = (year) => (
  year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
);

const daysInMonth = (year, month) => {
  const monthLengths = [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];

  return monthLengths[month - 1] ?? 0;
};

export const parseLocalCalendarKey = (dateKey) => {
  const match = DATE_KEY_PATTERN.exec(String(dateKey ?? ''));

  if (match === null) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    year < 1
    || month < 1
    || month > 12
    || day < 1
    || day > daysInMonth(year, month)
  ) {
    return null;
  }

  return { year, month, day };
};

export const getLocalCalendarKey = (date = new Date()) => (
  formatLocalCalendarKey({
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  })
);

export const compareLocalCalendarKeys = (leftDateKey, rightDateKey) => {
  const left = parseLocalCalendarKey(leftDateKey);
  const right = parseLocalCalendarKey(rightDateKey);

  if (left === null || right === null) {
    throw new Error('Cannot compare invalid local calendar keys.');
  }

  if (left.year !== right.year) {
    return left.year - right.year;
  }

  if (left.month !== right.month) {
    return left.month - right.month;
  }

  return left.day - right.day;
};

const createLocalDate = ({ year, month, day }) => {
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  return date;
};

export const addLocalCalendarDays = (dateKey, offsetDays) => {
  const parsedDate = parseLocalCalendarKey(dateKey);

  if (parsedDate === null) {
    throw new Error('Cannot add days to an invalid local calendar key.');
  }

  const date = createLocalDate(parsedDate);
  date.setDate(date.getDate() + offsetDays);

  return getLocalCalendarKey(date);
};

const normalizeInitializationDate = (initializationDate) => {
  if (initializationDate instanceof Date) {
    return getLocalCalendarKey(initializationDate);
  }

  const parsedDate = parseLocalCalendarKey(initializationDate);

  if (parsedDate === null) {
    throw new Error('Seed tasks require a valid local calendar date.');
  }

  return formatLocalCalendarKey(parsedDate);
};

export const createSeedTasks = (initializationDate) => {
  const baseDateKey = normalizeInitializationDate(initializationDate);

  return TASK_SEEDS.map((seed, order) => ({
    id: seed.id,
    title: seed.title,
    description: seed.description,
    dueDate: addLocalCalendarDays(baseDateKey, seed.dueOffset),
    priority: seed.priority,
    status: seed.status,
    revision: 1,
    order,
  }));
};

export const validateTaskFields = ({
  title,
  description,
  dueDate,
  priority,
} = {}) => {
  const normalizedTitle = String(title ?? '').trim();
  const normalizedDescription = String(description ?? '').trim();
  const normalizedDueDate = String(dueDate ?? '').trim();
  const errors = {};

  if (normalizedTitle === '') {
    errors.title = 'Enter a task title.';
  }

  if (parseLocalCalendarKey(normalizedDueDate) === null) {
    errors.dueDate = 'Enter a valid date in YYYY-MM-DD format.';
  }

  if (!TASK_PRIORITIES.includes(priority)) {
    errors.priority = 'Choose Low, Medium, or High.';
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const fields = {
    title: normalizedTitle,
    dueDate: normalizedDueDate,
    priority,
  };

  if (normalizedDescription !== '') {
    fields.description = normalizedDescription;
  }

  return { ok: true, fields };
};

export const isTaskOverdue = (task, todayDateKey = getLocalCalendarKey()) => (
  task.status === TASK_STATUS.pending
  && compareLocalCalendarKeys(task.dueDate, todayDateKey) < 0
);

export const selectTaskCounts = (tasks, todayDateKey = getLocalCalendarKey()) => (
  tasks.reduce((counts, task) => {
    const nextCounts = {
      ...counts,
      Total: counts.Total + 1,
    };

    if (task.status === TASK_STATUS.completed) {
      nextCounts.Completed += 1;
    }

    if (task.status === TASK_STATUS.pending) {
      nextCounts.Pending += 1;
    }

    if (isTaskOverdue(task, todayDateKey)) {
      nextCounts.Overdue += 1;
    }

    return nextCounts;
  }, {
    Total: 0,
    Pending: 0,
    Completed: 0,
    Overdue: 0,
  })
);

export const selectVisibleTasks = (
  tasks,
  {
    status = TASK_FILTERS.all,
    titleQuery = '',
  } = {},
) => {
  const normalizedTitleQuery = String(titleQuery).trim().toLowerCase();

  return [...tasks]
    .sort((leftTask, rightTask) => leftTask.order - rightTask.order)
    .filter((task) => status === TASK_FILTERS.all || task.status === status)
    .filter((task) => (
      normalizedTitleQuery === ''
      || task.title.toLowerCase().includes(normalizedTitleQuery)
    ));
};
