// ===== DATE UTILITIES MODULE =====
// Handles date formatting, validation, filtering, and range helpers

/**
 * Format a date string to a readable format (DD MMM YYYY)
 * @param {string} dateStr - Date string (YYYY-MM-DD)
 * @param {string} format - 'short' (DD/MM/YY) | 'long' (DD MMM YYYY) | 'input' (YYYY-MM-DD)
 * @returns {string} - Formatted date
 */
export function formatDate(dateStr, format = 'long') {
  if (!dateStr) return '—';
  
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'Invalid Date';

  const formats = {
    short: () => d.toLocaleDateString('en-KE', {
      day: '2-digit',
      month: '2-digit',
      year: '2-digit'
    }),
    long: () => d.toLocaleDateString('en-KE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }),
    input: () => d.toISOString().split('T')[0],
    full: () => d.toLocaleDateString('en-KE', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    })
  };

  return (formats[format] || formats.long)();
}

/**
 * Get today's date in YYYY-MM-DD format
 * @returns {string} - Today's date
 */
export function getToday() {
  return new Date().toISOString().split('T')[0];
}

/**
 * Get the start of the current month (YYYY-MM-DD)
 * @returns {string} - First day of current month
 */
export function getMonthStart() {
  const d = new Date();
  d.setDate(1);
  return d.toISOString().split('T')[0];
}

/**
 * Get the end of the current month (YYYY-MM-DD)
 * @returns {string} - Last day of current month
 */
export function getMonthEnd() {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return d.toISOString().split('T')[0];
}

/**
 * Get the start of the current week (Monday) in YYYY-MM-DD format
 * @returns {string} - Start of week
 */
export function getWeekStart() {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().split('T')[0];
}

/**
 * Validate if a string is a valid date (YYYY-MM-DD)
 * @param {string} dateStr - Date string to validate
 * @returns {boolean} - True if valid
 */
export function isValidDate(dateStr) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  return !isNaN(d.getTime()) && dateStr === d.toISOString().split('T')[0];
}

/**
 * Check if a date falls within a date range
 * @param {string} dateStr - Date to check (YYYY-MM-DD)
 * @param {string} from - Start date (YYYY-MM-DD)
 * @param {string} to - End date (YYYY-MM-DD)
 * @returns {boolean} - True if within range
 */
export function isDateInRange(dateStr, from, to) {
  if (!dateStr) return false;
  
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return false;

  if (from) {
    const fromDate = new Date(from);
    if (isNaN(fromDate.getTime())) return false;
    if (date < fromDate) return false;
  }

  if (to) {
    const toDate = new Date(to);
    if (isNaN(toDate.getTime())) return false;
    if (date > toDate) return false;
  }

  return true;
}

/**
 * Get the difference in days between two dates
 * @param {string} date1 - First date (YYYY-MM-DD)
 * @param {string} date2 - Second date (YYYY-MM-DD)
 * @returns {number} - Difference in days (absolute)
 */
export function getDateDiff(date1, date2) {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
  const diff = Math.abs(d2 - d1);
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

/**
 * Check if a date is today
 * @param {string} dateStr - Date to check (YYYY-MM-DD)
 * @returns {boolean} - True if today
 */
export function isToday(dateStr) {
  return dateStr === getToday();
}

/**
 * Check if a date is in the current month
 * @param {string} dateStr - Date to check (YYYY-MM-DD)
 * @returns {boolean} - True if in current month
 */
export function isCurrentMonth(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
}

/**
 * Get the month name from a date string
 * @param {string} dateStr - Date (YYYY-MM-DD)
 * @returns {string} - Month name (e.g., 'July')
 */
export function getMonthName(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-KE', { month: 'long' });
}

/**
 * Get the year from a date string
 * @param {string} dateStr - Date (YYYY-MM-DD)
 * @returns {number} - Year (e.g., 2026)
 */
export function getYear(dateStr) {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return d.getFullYear();
}

/**
 * Generate an array of dates between two dates
 * @param {string} from - Start date (YYYY-MM-DD)
 * @param {string} to - End date (YYYY-MM-DD)
 * @returns {Array<string>} - Array of dates
 */
export function getDateRange(from, to) {
  const dates = [];
  const current = new Date(from);
  const end = new Date(to);
  
  if (isNaN(current.getTime()) || isNaN(end.getTime())) return dates;
  if (current > end) return dates;

  while (current <= end) {
    dates.push(current.toISOString().split('T')[0]);
    current.setDate(current.getDate() + 1);
  }

  return dates;
}

/**
 * Group transactions by date
 * @param {Array} transactions - Array of transaction objects with a 'date' field
 * @returns {Object} - Object with dates as keys and arrays as values
 */
export function groupByDate(transactions) {
  if (!Array.isArray(transactions)) return {};
  
  return transactions.reduce((groups, txn) => {
    const date = txn.date || 'unknown';
    if (!groups[date]) groups[date] = [];
    groups[date].push(txn);
    return groups;
  }, {});
}

/**
 * Sort transactions by date
 * @param {Array} transactions - Array of transaction objects
 * @param {string} order - 'asc' (oldest first) or 'desc' (newest first)
 * @returns {Array} - Sorted array
 */
export function sortByDate(transactions, order = 'desc') {
  if (!Array.isArray(transactions)) return [];
  
  return [...transactions].sort((a, b) => {
    const dateA = new Date(a.date);
    const dateB = new Date(b.date);
    if (isNaN(dateA.getTime())) return 1;
    if (isNaN(dateB.getTime())) return -1;
    return order === 'asc' ? dateA - dateB : dateB - dateA;
  });
}

// ===== EXPORT DEFAULT =====
export default {
  formatDate,
  getToday,
  getMonthStart,
  getMonthEnd,
  getWeekStart,
  isValidDate,
  isDateInRange,
  getDateDiff,
  isToday,
  isCurrentMonth,
  getMonthName,
  getYear,
  getDateRange,
  groupByDate,
  sortByDate
};
