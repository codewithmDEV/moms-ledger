// ===== EXPORT UTILITIES MODULE =====
// Handles exporting transactions to CSV, JSON, and printing

/**
 * Convert transactions to CSV format
 * @param {Array} transactions - Array of transaction objects
 * @param {Array} columns - Array of column keys to include (optional)
 * @param {Array} headers - Array of custom header labels (optional)
 * @returns {string} - CSV string
 */
export function toCSV(transactions, columns = null, headers = null) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    return 'No data to export';
  }

  // Default columns if not specified
  const defaultColumns = ['date', 'customer', 'description', 'type', 'category', 'amount'];
  const cols = columns || defaultColumns;

  // Default headers (human-readable)
  const defaultHeaders = {
    date: 'Date',
    customer: 'Customer',
    description: 'Description',
    type: 'Type',
    category: 'Category',
    amount: 'Amount (KES)',
    id: 'ID',
    balance: 'Balance'
  };

  // Use custom headers or fallback to defaults
  const headerLabels = headers || cols.map(col => defaultHeaders[col] || col);

  // Build CSV rows
  const rows = transactions.map(txn => {
    return cols.map(col => {
      let value = txn[col] || '';
      // Special handling for amount
      if (col === 'amount') {
        value = Number(value).toLocaleString();
      }
      // Escape commas and quotes
      if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
        value = `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    }).join(',');
  });

  // Combine header and rows
  return [headerLabels.join(','), ...rows].join('\n');
}

/**
 * Download data as a CSV file
 * @param {Array} transactions - Array of transaction objects
 * @param {string} filename - Name of the file (without extension)
 * @param {Array} columns - Array of column keys to include (optional)
 */
export function downloadCSV(transactions, filename = 'ledger-export', columns = null) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    alert('No transactions to export');
    return;
  }

  const csv = toCSV(transactions, columns);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  // Add date to filename
  const dateStr = new Date().toISOString().split('T')[0];
  const fullFilename = `${filename}-${dateStr}.csv`;
  
  link.href = url;
  link.download = fullFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export transactions as JSON (for backup)
 * @param {Array} transactions - Array of transaction objects
 * @param {string} filename - Name of the file (without extension)
 */
export function downloadJSON(transactions, filename = 'ledger-backup') {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    alert('No transactions to backup');
    return;
  }

  const json = JSON.stringify(transactions, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  const dateStr = new Date().toISOString().split('T')[0];
  const fullFilename = `${filename}-${dateStr}.json`;
  
  link.href = url;
  link.download = fullFilename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Import transactions from a JSON file (restore backup)
 * @param {File} file - The JSON file to import
 * @returns {Promise<Array>} - Resolves with imported transactions
 */
export function importJSON(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        if (Array.isArray(data)) {
          resolve(data);
        } else {
          reject(new Error('Invalid data format: expected an array'));
        }
      } catch (error) {
        reject(new Error('Failed to parse JSON: ' + error.message));
      }
    };
    
    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };
    
    reader.readAsText(file);
  });
}

/**
 * Print the current view (transactions table)
 * @param {string} title - Title for the printout
 */
export function printTransactions(title = 'Ledger Report') {
  const printContent = document.getElementById('printArea');
  if (!printContent) {
    alert('Print area not found');
    return;
  }

  // Capture the current table content
  const tableHTML = document.getElementById('txnTableBody')?.innerHTML || '';
  const balance = document.getElementById('balance')?.innerHTML || 'KES 0';
  
  if (!tableHTML) {
    alert('No data to print');
    return;
  }

  const printWindow = window.open('', '_blank', 'width=800,height=600');
  if (!printWindow) {
    alert('Please allow popups for printing');
    return;
  }

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; color: #333; }
          h1 { color: #222; }
          .meta { color: #666; font-size: 14px; margin-bottom: 20px; }
          table { width: 100%; border-collapse: collapse; margin-top: 10px; }
          th { background: #f0f0f0; padding: 10px; text-align: left; border-bottom: 2px solid #ddd; }
          td { padding: 8px 10px; border-bottom: 1px solid #eee; }
          .amount { font-weight: bold; }
          .income { color: #2e7d32; }
          .expense { color: #c62828; }
          .balance-box { 
            background: #f5f5f5; 
            padding: 15px 20px; 
            border-radius: 8px; 
            margin: 20px 0;
            font-size: 18px;
            font-weight: bold;
          }
          .footer { margin-top: 30px; color: #999; font-size: 12px; border-top: 1px solid #ddd; padding-top: 10px; }
          @media print {
            .no-print { display: none; }
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <h1>${title}</h1>
        <div class="meta">Generated: ${new Date().toLocaleString()}</div>
        <div class="balance-box">Balance: ${balance}</div>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Customer</th>
              <th>Description</th>
              <th>Type</th>
              <th>Category</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            ${tableHTML}
          </tbody>
        </table>
        <div class="footer">Printed from Mom's Ledger App</div>
        <script>
          window.onload = function() {
            window.print();
            setTimeout(function() { window.close(); }, 1000);
          };
        <\/script>
      </body>
    </html>
  `);
  printWindow.document.close();
}

/**
 * Copy transactions to clipboard as a formatted table
 * @param {Array} transactions - Array of transaction objects
 */
export function copyToClipboard(transactions) {
  if (!Array.isArray(transactions) || transactions.length === 0) {
    alert('No data to copy');
    return;
  }

  // Create a text table
  const headers = ['Date', 'Customer', 'Description', 'Type', 'Amount'];
  const rows = transactions.map(txn => [
    txn.date || '—',
    txn.customer || '—',
    txn.description || '—',
    txn.type || '—',
    Number(txn.amount).toLocaleString()
  ]);

  // Build a plain text table
  let text = '📊 LEDGER REPORT\n';
  text += '='.repeat(60) + '\n';
  text += headers.join(' | ') + '\n';
  text += '-'.repeat(60) + '\n';
  
  rows.forEach(row => {
    text += row.join(' | ') + '\n';
  });
  
  text += '='.repeat(60) + '\n';
  text += `Total entries: ${transactions.length}`;

  // Copy to clipboard
  navigator.clipboard.writeText(text).then(() => {
    alert('✅ Copied to clipboard!');
  }).catch(() => {
    // Fallback
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
    alert('✅ Copied to clipboard!');
  });
}

// ===== EXPORT DEFAULT =====
export default {
  toCSV,
  downloadCSV,
  downloadJSON,
  importJSON,
  printTransactions,
  copyToClipboard
};