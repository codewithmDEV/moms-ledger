// ============================================================
//  app.js — Mom's Ledger
//  - Add, edit, delete transactions
//  - Filter by date, type, category, search
//  - Customer balances with history modal
//  - Export CSV, Backup, Import
// ============================================================

let transactions = [];
let isEditing = false;
let editId = null;

// ============================================================
//  STORAGE
// ============================================================
function loadFromStorage(key, fallback = []) {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : fallback;
}

function saveToStorage(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

// ============================================================
//  DATE HELPERS
// ============================================================
function getToday() {
  return new Date().toISOString().split('T')[0];
}

function getMonthStart() {
  const d = new Date();
  d.setDate(1);
  return d.toISOString().split('T')[0];
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-KE', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ============================================================
//  CALCULATIONS
// ============================================================
function calculateBalance(txns) {
  return txns.reduce((sum, t) => {
    if (t.type === 'income' || t.type === 'payment') return sum + t.amount;
    return sum - t.amount;
  }, 0);
}

function getStats(txns) {
  const income = txns.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const expense = txns.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const debt = txns.filter(t => t.type === 'debt').reduce((s, t) => s + t.amount, 0);
  const payment = txns.filter(t => t.type === 'payment').reduce((s, t) => s + t.amount, 0);
  return { income, expense, debt, payment };
}

function getCustomerBalances(txns) {
  const map = {};
  txns.forEach(t => {
    if (!map[t.customer]) map[t.customer] = { name: t.customer, debt: 0, paid: 0 };
    if (t.type === 'debt') map[t.customer].debt += t.amount;
    if (t.type === 'payment') map[t.customer].paid += t.amount;
  });
  return Object.values(map).map(c => ({
    ...c,
    balance: c.debt - c.paid,
    status: c.debt === c.paid ? '✅ Paid' : c.paid > 0 ? '⏳ Partial' : '❌ Unpaid'
  }));
}

// ============================================================
//  FILTERS
// ============================================================
function getFilteredTransactions() {
  const from = document.getElementById('filterFrom')?.value || '';
  const to = document.getElementById('filterTo')?.value || '';
  const type = document.getElementById('filterType')?.value || 'all';
  const category = document.getElementById('filterCategory')?.value || 'all';
  const search = document.getElementById('searchInput')?.value?.toLowerCase() || '';

  return transactions.filter(t => {
    if (from && t.date < from) return false;
    if (to && t.date > to) return false;
    if (type !== 'all' && t.type !== type) return false;
    if (category !== 'all' && t.category !== category) return false;
    if (search) {
      const match = t.customer.toLowerCase().includes(search) ||
                    (t.description || '').toLowerCase().includes(search);
      if (!match) return false;
    }
    return true;
  });
}

// ============================================================
//  RENDER
// ============================================================
function render() {
  const filtered = getFilteredTransactions();
  renderTable(filtered);
  updateBalance(calculateBalance(transactions));
  updateStats(transactions);
  renderCustomerBalances(transactions);
  document.getElementById('txnCount').textContent = `${filtered.length} entries`;
}

function renderTable(txns) {
  const tbody = document.getElementById('txnTableBody');
  if (txns.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:40px;color:var(--text-muted);">
      <i class="fas fa-inbox" style="font-size:2rem;display:block;margin-bottom:8px;opacity:0.5;"></i>
      No transactions yet. Add one above!
    </td></tr>`;
    return;
  }
  tbody.innerHTML = txns.map(t => `
    <tr>
      <td>${formatDate(t.date)}</td>
      <td><strong>${t.customer}</strong></td>
      <td>${t.description || '—'}</td>
      <td style="text-align:right;font-weight:600;color:${t.type === 'income' || t.type === 'payment' ? 'var(--green)' : 'var(--red)'}">
        KES ${t.amount.toLocaleString()}
      </td>
      <td><span class="badge badge-${t.type}">${t.type}</span></td>
      <td>${t.category || 'General'}</td>
      <td style="text-align:center;">
        <button onclick="editTransaction('${t.id}')" class="btn btn-sm">✏️</button>
        <button onclick="deleteTransaction('${t.id}')" class="btn btn-sm btn-danger">🗑️</button>
      </td>
    </tr>
  `).join('');
}

function updateBalance(balance) {
  document.getElementById('balance').textContent = `KES ${balance.toLocaleString()}`;
}

function updateStats(txns) {
  const stats = getStats(txns);
  const container = document.getElementById('statsContainer');
  container.innerHTML = `
    <div class="stat-item"><div class="stat-value text-green">KES ${stats.income.toLocaleString()}</div><div class="stat-label">Income</div></div>
    <div class="stat-item"><div class="stat-value text-red">KES ${stats.expense.toLocaleString()}</div><div class="stat-label">Expense</div></div>
    <div class="stat-item"><div class="stat-value text-amber">KES ${stats.debt.toLocaleString()}</div><div class="stat-label">Debt Given</div></div>
    <div class="stat-item"><div class="stat-value text-blue">KES ${stats.payment.toLocaleString()}</div><div class="stat-label">Paid Back</div></div>
  `;
}

function renderCustomerBalances(txns) {
  const tbody = document.getElementById('customerBalanceBody');
  const customers = getCustomerBalances(txns);
  if (customers.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:20px;color:var(--text-muted);">No customers yet.</td></tr>`;
    return;
  }
  tbody.innerHTML = customers.map(c => `
    <tr onclick="openCustomerHistory('${c.name}')">
      <td><strong>${c.name}</strong></td>
      <td>KES ${c.debt.toLocaleString()}</td>
      <td>KES ${c.paid.toLocaleString()}</td>
      <td><span class="badge badge-${c.balance === 0 ? 'paid' : 'unpaid'}">${c.status}</span></td>
      <td style="text-align:center;"><button class="btn btn-sm">📜</button></td>
    </tr>
  `).join('');
}

// ============================================================
//  CUSTOMER HISTORY MODAL
// ============================================================
function openCustomerHistory(customerName) {
  const modal = document.getElementById('historyModalOverlay');
  const body = document.getElementById('historyModalBody');
  const title = document.getElementById('historyModalTitle');
  const finalBalance = document.getElementById('historyModalFinalBalance');

  title.textContent = `📜 ${customerName}'s Transactions`;
  const customerTxns = transactions.filter(t => t.customer === customerName).sort((a, b) => a.date.localeCompare(b.date));
  let running = 0;

  if (customerTxns.length === 0) {
    body.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:30px;color:var(--text-muted);">No transactions for this customer.</td></tr>`;
    finalBalance.textContent = '';
  } else {
    body.innerHTML = customerTxns.map(t => {
      running += (t.type === 'income' || t.type === 'payment') ? t.amount : -t.amount;
      return `
        <tr>
          <td>${formatDate(t.date)}</td>
          <td><span class="badge badge-${t.type}">${t.type}</span></td>
          <td>${t.description || '—'}</td>
          <td style="text-align:right;font-weight:600;color:${t.type === 'income' || t.type === 'payment' ? 'var(--green)' : 'var(--red)'}">
            KES ${t.amount.toLocaleString()}
          </td>
          <td style="text-align:right;font-weight:600;">KES ${running.toLocaleString()}</td>
        </tr>
      `;
    }).join('');
    finalBalance.textContent = `Final Balance: KES ${running.toLocaleString()}`;
  }
  modal.style.display = 'flex';
}

function closeCustomerHistory() {
  document.getElementById('historyModalOverlay').style.display = 'none';
}

// Make modal functions globally accessible
window.openCustomerHistory = openCustomerHistory;
window.closeCustomerHistory = closeCustomerHistory;

// ============================================================
//  ADD / EDIT / DELETE
// ============================================================
function handleAddTransaction(e) {
  e.preventDefault();

  const date = document.getElementById('date').value;
  const type = document.getElementById('type').value;
  const customer = document.getElementById('customer').value.trim();
  const amount = parseFloat(document.getElementById('amount').value);
  const description = document.getElementById('description').value.trim();
  const category = document.getElementById('category').value;

  if (!date || !customer || !amount || amount <= 0) {
    showToast('⚠️ Please fill all required fields correctly.', 'error');
    return;
  }

  if (isEditing && editId) {
    // Edit existing
    const index = transactions.findIndex(t => t.id === editId);
    if (index !== -1) {
      transactions[index] = { ...transactions[index], date, type, customer, amount, description, category };
    }
    isEditing = false;
    editId = null;
    document.getElementById('editId').value = '';
    document.getElementById('formTitle').textContent = 'Add Transaction';
    document.getElementById('submitBtn').textContent = '➕ Add Transaction';
    document.getElementById('cancelEditBtn').style.display = 'none';
    showToast('✅ Transaction updated!', 'success');
  } else {
    // Add new
    const newTxn = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      date, type, customer, amount, description: description || '—', category: category || 'General'
    };
    transactions.push(newTxn);
    showToast(`✅ ${type} added for ${customer} — KES ${amount.toLocaleString()}`, 'success');
  }

  saveToStorage('ledgerData', transactions);
  document.getElementById('txnForm').reset();
  document.getElementById('date').value = getToday();
  render();
}

function editTransaction(id) {
  const t = transactions.find(txn => txn.id === id);
  if (!t) return;
  isEditing = true;
  editId = id;
  document.getElementById('editId').value = id;
  document.getElementById('date').value = t.date;
  document.getElementById('type').value = t.type;
  document.getElementById('customer').value = t.customer;
  document.getElementById('amount').value = t.amount;
  document.getElementById('description').value = t.description === '—' ? '' : t.description;
  document.getElementById('category').value = t.category || 'General';
  document.getElementById('formTitle').textContent = '✏️ Edit Transaction';
  document.getElementById('submitBtn').textContent = '💾 Update Transaction';
  document.getElementById('cancelEditBtn').style.display = 'inline-flex';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function deleteTransaction(id) {
  if (!confirm('Delete this transaction?')) return;
  transactions = transactions.filter(t => t.id !== id);
  saveToStorage('ledgerData', transactions);
  render();
  showToast('🗑️ Transaction deleted.', 'info');
}

function cancelEdit() {
  isEditing = false;
  editId = null;
  document.getElementById('editId').value = '';
  document.getElementById('formTitle').textContent = 'Add Transaction';
  document.getElementById('submitBtn').textContent = '➕ Add Transaction';
  document.getElementById('cancelEditBtn').style.display = 'none';
  document.getElementById('txnForm').reset();
  document.getElementById('date').value = getToday();
}

// Make edit/delete globally accessible
window.editTransaction = editTransaction;
window.deleteTransaction = deleteTransaction;
window.cancelEdit = cancelEdit;

// ============================================================
//  TOAST
// ============================================================
function showToast(message, type = 'info') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.className = type;
  el.classList.add('show');
  clearTimeout(el._timeout);
  el._timeout = setTimeout(() => el.classList.remove('show'), 3000);
}

// ============================================================
//  EXPORT / IMPORT / BACKUP / PRINT / CLEAR
// ============================================================
function exportCSV() {
  const filtered = getFilteredTransactions();
  if (filtered.length === 0) {
    showToast('⚠️ No data to export.', 'error');
    return;
  }
  const headers = ['Date', 'Customer', 'Description', 'Amount', 'Type', 'Category'];
  const rows = filtered.map(t => [
    t.date, `"${t.customer}"`, `"${t.description}"`, t.amount, t.type, t.category || ''
  ]);
  const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Ledger_${getToday()}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
  showToast(`📥 Exported ${filtered.length} transactions`, 'success');
}

function backupData() {
  const data = JSON.stringify(transactions, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `ledger_backup_${getToday()}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
  showToast('💾 Backup downloaded!', 'success');
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (Array.isArray(data)) {
          transactions = data;
          saveToStorage('ledgerData', transactions);
          render();
          showToast(`📥 Imported ${transactions.length} transactions`, 'success');
        } else {
          showToast('⚠️ Invalid file format.', 'error');
        }
      } catch (err) {
        showToast('⚠️ Failed to import file.', 'error');
      }
    };
    reader.readAsText(file);
  };
  input.click();
}

function clearAllTransactions() {
  if (!confirm('⚠️ Delete ALL transactions? This cannot be undone.')) return;
  transactions = [];
  saveToStorage('ledgerData', transactions);
  render();
  showToast('🗑️ All transactions cleared.', 'info');
}

function applyFilters() {
  render();
  document.getElementById('filterIndicator').textContent = '🔍 Filters applied';
  setTimeout(() => document.getElementById('filterIndicator').textContent = '', 3000);
}

function clearFilters() {
  document.getElementById('filterFrom').value = '';
  document.getElementById('filterTo').value = '';
  document.getElementById('filterType').value = 'all';
  document.getElementById('filterCategory').value = 'all';
  document.getElementById('searchInput').value = '';
  document.getElementById('filterIndicator').textContent = '🧹 Filters cleared';
  render();
  setTimeout(() => document.getElementById('filterIndicator').textContent = '', 3000);
}

// ============================================================
//  EVENT LISTENERS
// ============================================================
document.addEventListener('DOMContentLoaded', function() {
  transactions = loadFromStorage('ledgerData', []);
  document.getElementById('date').value = getToday();
  document.getElementById('filterFrom').value = getMonthStart();
  document.getElementById('filterTo').value = getToday();

  render();

  document.getElementById('txnForm').addEventListener('submit', handleAddTransaction);
  document.getElementById('clearFiltersBtn').addEventListener('click', clearFilters);
  document.getElementById('exportBtn').addEventListener('click', exportCSV);
  document.getElementById('backupBtn').addEventListener('click', backupData);
  document.getElementById('importBtn').addEventListener('click', importData);
  document.getElementById('printBtn').addEventListener('click', () => window.print());
  document.getElementById('clearAllBtn').addEventListener('click', clearAllTransactions);
  document.getElementById('cancelEditBtn').addEventListener('click', cancelEdit);

  // Auto-apply filters on change
  document.querySelectorAll('#filterFrom, #filterTo, #filterType, #filterCategory, #searchInput').forEach(el => {
    el.addEventListener('change', applyFilters);
    el.addEventListener('input', applyFilters);
  });
});