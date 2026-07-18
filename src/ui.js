// ===== UI MODULE =====
// Handles rendering, balance updates, messages, and form helpers

/**
 * Render transactions into the table
 * @param {Array} transactions - Array of transaction objects
 */
export function renderTable(transactions) {
  const tbody = document.getElementById('txnTableBody');
  if (!tbody) return;

  if (transactions.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="text-center text-[#6b6b6b] py-6">
          📭 No transactions yet. Add your first one above.
        </td>
      </tr>
    `;
    return;
  }

  // Sort by date (newest first)
  const sorted = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));

  tbody.innerHTML = sorted.map((txn, index) => {
    const isIncome = txn.type === 'income' || txn.type === 'payment';
    const amountClass = isIncome ? 'text-green-400' : 'text-red-400';
    const sign = isIncome ? '+' : '-';

    return `
      <tr class="border-b border-[#1a1a1a] hover:bg-[#1a1a1a] transition">
        <td class="px-3 py-2 text-sm">${formatDate(txn.date)}</td>
        <td class="px-3 py-2 text-sm font-medium">${escapeHtml(txn.customer || '—')}</td>
        <td class="px-3 py-2 text-sm text-[#9a9a9a]">${escapeHtml(txn.description || '—')}</td>
        <td class="px-3 py-2 text-sm ${amountClass} font-semibold">
          ${sign} KES ${Number(txn.amount).toLocaleString()}
        </td>
        <td class="px-3 py-2 text-sm capitalize">${txn.type || '—'}</td>
        <td class="px-3 py-2 text-sm">
          <span class="text-xs bg-[#2a2a2a] px-2 py-1 rounded-full">
            ${txn.category || 'General'}
          </span>
        </td>
        <td class="px-3 py-2 text-sm">
          <button 
            onclick="window.editTransaction('${txn.id}')" 
            class="text-blue-400 hover:text-blue-300 mr-2 transition"
            title="Edit"
          >
            ✏️
          </button>
          <button 
            onclick="window.deleteTransaction('${txn.id}')" 
            class="text-red-400 hover:text-red-300 transition"
            title="Delete"
          >
            🗑️
          </button>
        </td>
      </tr>
    `;
  }).join('');

  // Update total count
  const countEl = document.getElementById('txnCount');
  if (countEl) {
    countEl.textContent = `${transactions.length} entries`;
  }
}

/**
 * Update the balance display
 * @param {Array} transactions - Array of transaction objects
 */
export function updateBalance(transactions) {
  const balanceEl = document.getElementById('balance');
  if (!balanceEl) return;

  const total = transactions.reduce((sum, txn) => {
    const isIncome = txn.type === 'income' || txn.type === 'payment';
    return isIncome ? sum + Number(txn.amount) : sum - Number(txn.amount);
  }, 0);

  const isPositive = total >= 0;
  balanceEl.innerHTML = `
    <span class="text-2xl font-bold ${isPositive ? 'text-green-400' : 'text-red-400'}">
      KES ${total.toLocaleString()}
    </span>
  `;
}

/**
 * Render the per-customer balance panel, so debts owed by different
 * customers are shown separately instead of lumped into one total.
 * @param {Array} balances - Array from getCustomerBalances() in transactions.js
 */
export function renderCustomerBalances(balances) {
  const tbody = document.getElementById('customerBalanceBody');
  if (!tbody) return;

  // Only show customers who actually have debt/payment activity —
  // pure income/expense entries (e.g. a walk-in cash sale) don't need
  // a row here since there's nothing owed.
  const withActivity = balances.filter(b => b.totalDebt > 0 || b.totalPayment > 0);

  if (withActivity.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4" class="text-center py-6" style="color: var(--text-muted);">
          📭 No customer debts recorded yet.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = withActivity.map(b => {
    const owesMoney = b.netOwed > 0;
    const settled = b.netOwed === 0;
    const statusColor = owesMoney ? 'var(--red)' : (settled ? 'var(--green)' : 'var(--blue)');
    const statusLabel = owesMoney
      ? `Owes KES ${b.netOwed.toLocaleString()}`
      : (settled ? 'Settled ✅' : `Overpaid KES ${Math.abs(b.netOwed).toLocaleString()}`);

    return `
      <tr>
        <td class="px-3 py-2 text-sm font-medium">${escapeHtml(b.customer)}</td>
        <td class="px-3 py-2 text-sm">KES ${b.totalDebt.toLocaleString()}</td>
        <td class="px-3 py-2 text-sm">KES ${b.totalPayment.toLocaleString()}</td>
        <td class="px-3 py-2 text-sm font-semibold" style="color: ${statusColor};">${statusLabel}</td>
        <td class="px-3 py-2 text-sm text-center">
          <button
            onclick="window.showCustomerHistory('${escapeHtml(b.customer)}')"
            class="btn"
            style="padding: 4px 10px; font-size: 12px;"
          >
            📜 History
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * Render a customer's transaction history (with running balance) into
 * the history modal.
 * @param {Object} data - { customer, history, finalBalance } from getCustomerHistory()
 */
export function renderCustomerHistoryModal(data) {
  const titleEl = document.getElementById('historyModalTitle');
  const bodyEl = document.getElementById('historyModalBody');
  const finalEl = document.getElementById('historyModalFinalBalance');
  if (!titleEl || !bodyEl || !finalEl) return;

  titleEl.textContent = `📜 ${data.customer} — Transaction History`;

  if (data.history.length === 0) {
    bodyEl.innerHTML = `
      <tr><td colspan="5" class="text-center py-6" style="color: var(--text-muted);">No transactions for this customer yet.</td></tr>
    `;
  } else {
    bodyEl.innerHTML = data.history.map(h => {
      const isDebt = h.type === 'debt';
      const isPayment = h.type === 'payment';
      const amountColor = isDebt ? 'var(--red)' : (isPayment ? 'var(--green)' : 'var(--text-primary)');
      const sign = isDebt ? '+' : (isPayment ? '−' : '');
      return `
        <tr>
          <td class="px-3 py-2 text-sm">${escapeHtml(h.date)}</td>
          <td class="px-3 py-2 text-sm capitalize">${escapeHtml(h.type)}</td>
          <td class="px-3 py-2 text-sm" style="color: var(--text-muted);">${escapeHtml(h.description || '—')}</td>
          <td class="px-3 py-2 text-sm font-semibold" style="color: ${amountColor};">${sign} KES ${h.amount.toLocaleString()}</td>
          <td class="px-3 py-2 text-sm font-semibold">KES ${h.runningBalance.toLocaleString()}</td>
        </tr>
      `;
    }).join('');
  }

  const owes = data.finalBalance > 0;
  finalEl.textContent = owes
    ? `Currently owes: KES ${data.finalBalance.toLocaleString()}`
    : (data.finalBalance === 0 ? 'Fully settled ✅' : `Overpaid by KES ${Math.abs(data.finalBalance).toLocaleString()}`);
  finalEl.style.color = owes ? 'var(--red)' : 'var(--green)';
}

/**
 * Show a temporary toast message
 * @param {string} message - Message to display
 * @param {string} type - 'success', 'error', 'info'
 */
export function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  if (!toast) {
    // Fallback if toast element doesn't exist
    alert(message);
    return;
  }

  const colors = {
    success: 'bg-green-600',
    error: 'bg-red-600',
    info: 'bg-blue-600'
  };

  toast.className = `fixed top-4 right-4 px-6 py-3 rounded-xl text-white font-medium shadow-lg transition-all duration-300 transform ${colors[type] || colors.info} translate-y-0 opacity-100 z-50`;
  toast.textContent = message;

  // Auto-hide after 3 seconds
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-[-20px]');
  }, 3000);
}

/**
 * Populate a select dropdown with options
 * @param {string} selectId - ID of the select element
 * @param {Array} options - Array of { value, label } objects
 * @param {string} defaultLabel - Label for default "All" option
 */
export function populateSelect(selectId, options, defaultLabel = 'All Types') {
  const select = document.getElementById(selectId);
  if (!select) return;

  select.innerHTML = `
    <option value="all">${defaultLabel}</option>
    ${options.map(opt => `
      <option value="${opt.value}">${opt.label}</option>
    `).join('')}
  `;
}

/**
 * Get form values from the add/edit form
 * @param {string} formId - ID of the form
 * @returns {Object} - Form data
 */
export function getFormData(formId = 'txnForm') {
  const form = document.getElementById(formId);
  if (!form) return {};

  const formData = new FormData(form);
  return {
    date: formData.get('date') || new Date().toISOString().split('T')[0],
    type: formData.get('type') || 'expense',
    customer: formData.get('customer')?.trim() || '',
    description: formData.get('description')?.trim() || '',
    amount: parseFloat(formData.get('amount')) || 0,
    category: formData.get('category')?.trim() || 'General'
  };
}

/**
 * Reset a form to its default state
 * @param {string} formId - ID of the form
 */
export function resetForm(formId = 'txnForm') {
  const form = document.getElementById(formId);
  if (form) form.reset();
  // Set default date to today
  const dateInput = document.getElementById('date');
  if (dateInput) {
    dateInput.value = new Date().toISOString().split('T')[0];
  }
}

/**
 * Populate form fields with transaction data (for editing)
 * @param {Object} txn - Transaction object
 * @param {string} formId - ID of the form
 */
export function populateForm(txn, formId = 'txnForm') {
  const form = document.getElementById(formId);
  if (!form || !txn) return;

  Object.keys(txn).forEach(key => {
    const field = form.querySelector(`[name="${key}"]`);
    if (field) {
      field.value = txn[key] || '';
    }
  });

  // Store the ID for update
  const idField = document.getElementById('editId');
  if (idField) idField.value = txn.id || '';
}

/**
 * Get the current edit ID (hidden field)
 * @returns {string|null} - ID of transaction being edited
 */
export function getEditId() {
  const field = document.getElementById('editId');
  return field ? field.value : null;
}

// ===== Helper Functions (Internal) =====

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-KE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function escapeHtml(text) {
  if (!text) return '—';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ===== Expose to window (for inline onclick handlers) =====
// These will be overridden by app.js but serve as a fallback
window.editTransaction = (id) => {
  showToast(`Edit transaction ${id}`, 'info');
};

window.deleteTransaction = (id) => {
  if (confirm('Delete this transaction?')) {
    showToast(`Deleted ${id}`, 'error');
  }
};