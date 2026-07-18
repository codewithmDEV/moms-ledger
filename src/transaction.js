// ===== TRANSACTIONS MODULE =====
// Core logic for managing transactions: CRUD, filtering, sorting, stats

import { formatDate, isValidDate, isDateInRange } from './dateUtils.js';
// NOTE: removed `import { generateId } from './utils.js'` — that file
// never existed (see the old "We'll create this later" comment). This
// broken import was fatal: it 404'd, which killed this whole module,
// which killed app.js's import of it, which killed every event listener
// in the app (including the dark mode toggle). A local generateId()
// is already defined below in this same file, so nothing is lost.

// =====================================================
// 1. CREATE (Add)
// =====================================================

/**
 * Create a new transaction object
 * @param {Object} data - Transaction data
 * @param {string} data.date - Date (YYYY-MM-DD)
 * @param {string} data.type - 'income', 'expense', 'debt', 'payment'
 * @param {string} data.customer - Customer name
 * @param {string} data.description - Description
 * @param {number} data.amount - Amount in KES
 * @param {string} data.category - Category (optional)
 * @param {string} data.notes - Additional notes (optional)
 * @returns {Object} - Complete transaction object
 */
export function createTransaction(data) {
  // Validate required fields
  if (!data.date || !isValidDate(data.date)) {
    throw new Error('Invalid date');
  }
  if (!data.type || !['income', 'expense', 'debt', 'payment'].includes(data.type)) {
    throw new Error('Invalid transaction type');
  }
  if (!data.amount || isNaN(data.amount) || data.amount <= 0) {
    throw new Error('Amount must be a positive number');
  }
  if (!data.customer || data.customer.trim() === '') {
    throw new Error('Customer name is required');
  }

  return {
    id: generateId('txn'),
    date: data.date,
    type: data.type,
    customer: data.customer.trim(),
    description: data.description ? data.description.trim() : '',
    amount: Number(data.amount),
    category: data.category ? data.category.trim() : 'General',
    notes: data.notes ? data.notes.trim() : '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

/**
 * Add a transaction to the array
 * @param {Array} transactions - Current transactions array
 * @param {Object} data - Transaction data
 * @returns {Array} - Updated transactions array
 */
export function addTransaction(transactions, data) {
  const txn = createTransaction(data);
  return [...transactions, txn];
}

// =====================================================
// 2. READ (Get)
// =====================================================

/**
 * Get a transaction by ID
 * @param {Array} transactions - Transactions array
 * @param {string} id - Transaction ID
 * @returns {Object|null} - Transaction or null if not found
 */
export function getTransactionById(transactions, id) {
  return transactions.find(t => t.id === id) || null;
}

/**
 * Get all transactions (with optional sorting)
 * @param {Array} transactions - Transactions array
 * @param {string} sortBy - 'date', 'amount', 'customer'
 * @param {string} order - 'asc' or 'desc'
 * @returns {Array} - Sorted transactions
 */
export function getAllTransactions(transactions, sortBy = 'date', order = 'desc') {
  const sorted = [...transactions];

  const sortFunctions = {
    date: (a, b) => new Date(a.date) - new Date(b.date),
    amount: (a, b) => a.amount - b.amount,
    customer: (a, b) => a.customer.localeCompare(b.customer)
  };

  const sortFn = sortFunctions[sortBy] || sortFunctions.date;
  const result = sorted.sort(sortFn);

  return order === 'desc' ? result.reverse() : result;
}

// =====================================================
// 3. UPDATE (Edit)
// =====================================================

/**
 * Update a transaction
 * @param {Array} transactions - Current transactions array
 * @param {string} id - Transaction ID to update
 * @param {Object} updates - Fields to update
 * @returns {Array} - Updated transactions array
 */
export function updateTransaction(transactions, id, updates) {
  const index = transactions.findIndex(t => t.id === id);
  if (index === -1) {
    throw new Error(`Transaction with ID ${id} not found`);
  }

  const current = transactions[index];

  // Validate updates
  if (updates.date && !isValidDate(updates.date)) {
    throw new Error('Invalid date format');
  }
  if (updates.amount && (isNaN(updates.amount) || updates.amount <= 0)) {
    throw new Error('Amount must be a positive number');
  }
  if (updates.type && !['income', 'expense', 'debt', 'payment'].includes(updates.type)) {
    throw new Error('Invalid transaction type');
  }

  const updated = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString()
  };

  const newTransactions = [...transactions];
  newTransactions[index] = updated;
  return newTransactions;
}

// =====================================================
// 4. DELETE
// =====================================================

/**
 * Delete a transaction by ID
 * @param {Array} transactions - Current transactions array
 * @param {string} id - Transaction ID to delete
 * @returns {Array} - Updated transactions array
 */
export function deleteTransaction(transactions, id) {
  if (!transactions.find(t => t.id === id)) {
    throw new Error(`Transaction with ID ${id} not found`);
  }
  return transactions.filter(t => t.id !== id);
}

/**
 * Delete multiple transactions by IDs
 * @param {Array} transactions - Current transactions array
 * @param {Array} ids - Array of transaction IDs
 * @returns {Array} - Updated transactions array
 */
export function deleteTransactions(transactions, ids) {
  const idSet = new Set(ids);
  return transactions.filter(t => !idSet.has(t.id));
}

// =====================================================
// 5. FILTER
// =====================================================

/**
 * Filter transactions by various criteria
 * @param {Array} transactions - Transactions array
 * @param {Object} filters - Filter criteria
 * @param {string} filters.from - Start date (YYYY-MM-DD)
 * @param {string} filters.to - End date (YYYY-MM-DD)
 * @param {string} filters.customer - Customer name (partial match)
 * @param {string} filters.type - 'income', 'expense', 'debt', 'payment', or 'all'
 * @param {string} filters.category - Category (exact match)
 * @param {number} filters.minAmount - Minimum amount
 * @param {number} filters.maxAmount - Maximum amount
 * @param {string} filters.search - Search in customer/description
 * @returns {Array} - Filtered transactions
 */
export function filterTransactions(transactions, filters = {}) {
  const {
    from = null,
    to = null,
    customer = '',
    type = 'all',
    category = '',
    minAmount = null,
    maxAmount = null,
    search = ''
  } = filters;

  return transactions.filter(txn => {
    // Date range
    if (from && !isDateInRange(txn.date, from, to)) return false;
    if (to && !isDateInRange(txn.date, from, to)) return false;

    // Customer (partial match, case-insensitive)
    if (customer && !txn.customer.toLowerCase().includes(customer.toLowerCase())) {
      return false;
    }

    // Type
    if (type !== 'all' && txn.type !== type) return false;

    // Category
    if (category && txn.category !== category) return false;

    // Amount range
    if (minAmount !== null && txn.amount < minAmount) return false;
    if (maxAmount !== null && txn.amount > maxAmount) return false;

    // Search (customer or description)
    if (search) {
      const searchLower = search.toLowerCase();
      const inCustomer = txn.customer.toLowerCase().includes(searchLower);
      const inDescription = txn.description.toLowerCase().includes(searchLower);
      if (!inCustomer && !inDescription) return false;
    }

    return true;
  });
}

// =====================================================
// 6. SORT
// =====================================================

/**
 * Sort transactions by a field
 * @param {Array} transactions - Transactions array
 * @param {string} field - 'date', 'amount', 'customer', 'type'
 * @param {string} order - 'asc' or 'desc'
 * @returns {Array} - Sorted transactions
 */
export function sortTransactions(transactions, field = 'date', order = 'desc') {
  const sorted = [...transactions];

  const compareFunctions = {
    date: (a, b) => new Date(a.date) - new Date(b.date),
    amount: (a, b) => a.amount - b.amount,
    customer: (a, b) => a.customer.localeCompare(b.customer),
    type: (a, b) => a.type.localeCompare(b.type)
  };

  const compareFn = compareFunctions[field] || compareFunctions.date;
  const result = sorted.sort(compareFn);

  return order === 'desc' ? result.reverse() : result;
}

// =====================================================
// 7. STATISTICS
// =====================================================

/**
 * Calculate running balance
 * @param {Array} transactions - Transactions array
 * @param {string} date - Optional date to calculate balance up to
 * @returns {number} - Running balance
 */
export function calculateBalance(transactions, date = null) {
  let filtered = transactions;

  if (date) {
    filtered = transactions.filter(t => t.date <= date);
  }

  return filtered.reduce((sum, txn) => {
    const isIncome = txn.type === 'income' || txn.type === 'payment';
    return isIncome ? sum + txn.amount : sum - txn.amount;
  }, 0);
}

/**
 * Get transaction statistics
 * @param {Array} transactions - Transactions array
 * @returns {Object} - Statistics object
 */
export function getStatistics(transactions) {
  const totalIncome = transactions
    .filter(t => t.type === 'income' || t.type === 'payment')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter(t => t.type === 'expense' || t.type === 'debt')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalDebt = transactions
    .filter(t => t.type === 'debt')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalPayment = transactions
    .filter(t => t.type === 'payment')
    .reduce((sum, t) => sum + t.amount, 0);

  const balance = calculateBalance(transactions);

  const typeCounts = transactions.reduce((counts, txn) => {
    counts[txn.type] = (counts[txn.type] || 0) + 1;
    return counts;
  }, {});

  const categoryCounts = transactions.reduce((counts, txn) => {
    counts[txn.category] = (counts[txn.category] || 0) + 1;
    return counts;
  }, {});

  const uniqueCustomers = new Set(transactions.map(t => t.customer));

  return {
    totalTransactions: transactions.length,
    totalIncome,
    totalExpense,
    totalDebt,
    totalPayment,
    balance,
    netIncome: totalIncome - totalExpense,
    typeCounts,
    categoryCounts,
    uniqueCustomers: uniqueCustomers.size,
    averageTransaction: transactions.length > 0
      ? (totalIncome + totalExpense) / transactions.length
      : 0
  };
}

/**
 * Get monthly summary
 * @param {Array} transactions - Transactions array
 * @param {string} yearMonth - 'YYYY-MM' format
 * @returns {Object} - Monthly summary
 */
export function getMonthlySummary(transactions, yearMonth) {
  const filtered = transactions.filter(t => t.date.startsWith(yearMonth));
  return getStatistics(filtered);
}

/**
 * Get summary by customer
 * @param {Array} transactions - Transactions array
 * @param {string} customer - Customer name
 * @returns {Object} - Customer summary
 */
export function getCustomerSummary(transactions, customer) {
  const filtered = transactions.filter(t => t.customer === customer);
  return {
    customer,
    totalTransactions: filtered.length,
    totalSpent: filtered
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0),
    totalPaid: filtered
      .filter(t => t.type === 'payment' || t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0),
    transactions: filtered
  };
}

/**
 * Get a customer's full transaction history with a running balance
 * after each entry — so you can see how their debt built up or got
 * paid down over time, not just the final total.
 * @param {Array} transactions - Transactions array
 * @param {string} customer - Customer name (exact match)
 * @returns {Object} - { customer, history: [...], finalBalance }
 *   history[i].runningBalance = debt-minus-payments owed as of that entry
 */
export function getCustomerHistory(transactions, customer) {
  const filtered = transactions
    .filter(t => t.customer === customer)
    .sort((a, b) => new Date(a.date) - new Date(b.date) || a.createdAt.localeCompare(b.createdAt));

  let running = 0;
  const history = filtered.map(txn => {
    if (txn.type === 'debt') running += txn.amount;
    if (txn.type === 'payment') running -= txn.amount;
    return { ...txn, runningBalance: running };
  });

  return {
    customer,
    history,
    finalBalance: running
  };
}

/**
 * Get debt/payment balances broken down per customer, so different
 * customers' debts don't get lumped into one running total.
 * @param {Array} transactions - Transactions array
 * @returns {Array} - One entry per customer, sorted by highest amount owed first:
 *   { customer, totalDebt, totalPayment, totalIncome, totalExpense, netOwed, transactionCount }
 *   netOwed = totalDebt - totalPayment (positive = customer still owes you money)
 */
export function getCustomerBalances(transactions) {
  const map = {};

  transactions.forEach(txn => {
    const name = txn.customer && txn.customer.trim() !== '' ? txn.customer : 'Unknown';
    if (!map[name]) {
      map[name] = {
        customer: name,
        totalDebt: 0,
        totalPayment: 0,
        totalIncome: 0,
        totalExpense: 0,
        transactionCount: 0
      };
    }
    const entry = map[name];
    entry.transactionCount += 1;
    if (txn.type === 'debt') entry.totalDebt += txn.amount;
    if (txn.type === 'payment') entry.totalPayment += txn.amount;
    if (txn.type === 'income') entry.totalIncome += txn.amount;
    if (txn.type === 'expense') entry.totalExpense += txn.amount;
  });

  return Object.values(map)
    .map(entry => ({
      ...entry,
      netOwed: entry.totalDebt - entry.totalPayment
    }))
    .sort((a, b) => b.netOwed - a.netOwed);
}

// =====================================================
// 8. VALIDATION
// =====================================================

/**
 * Validate a transaction object
 * @param {Object} txn - Transaction to validate
 * @returns {Object} - { valid: boolean, errors: Array }
 */
export function validateTransaction(txn) {
  const errors = [];

  if (!txn.date || !isValidDate(txn.date)) {
    errors.push('Invalid date');
  }
  if (!txn.type || !['income', 'expense', 'debt', 'payment'].includes(txn.type)) {
    errors.push('Invalid transaction type');
  }
  if (!txn.amount || isNaN(txn.amount) || txn.amount <= 0) {
    errors.push('Amount must be a positive number');
  }
  if (!txn.customer || txn.customer.trim() === '') {
    errors.push('Customer name is required');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}

// =====================================================
// 9. UTILITIES
// =====================================================

/**
 * Generate a unique ID
 * @param {string} prefix - ID prefix
 * @returns {string} - Unique ID
 */
function generateId(prefix = 'txn') {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${prefix}_${timestamp}_${random}`;
}

/**
 * Deep clone a transaction (for editing)
 * @param {Object} txn - Transaction object
 * @returns {Object} - Cloned transaction
 */
export function cloneTransaction(txn) {
  return JSON.parse(JSON.stringify(txn));
}

// =====================================================
// 10. EXPORT DEFAULT
// =====================================================

export default {
  // CRUD
  createTransaction,
  addTransaction,
  getTransactionById,
  getAllTransactions,
  updateTransaction,
  deleteTransaction,
  deleteTransactions,

  // Filter & Sort
  filterTransactions,
  sortTransactions,

  // Statistics
  calculateBalance,
  getStatistics,
  getMonthlySummary,
  getCustomerSummary,
  getCustomerHistory,
  getCustomerBalances,

  // Validation
  validateTransaction,

  // Utilities
  cloneTransaction
};