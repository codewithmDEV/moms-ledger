// ===== STORAGE MODULE =====
// Handles localStorage, IndexedDB, and data persistence

// =====================================================
// 1. LOCAL STORAGE (Simple Key-Value)
// =====================================================

/**
 * Save data to localStorage
 * @param {string} key - Storage key
 * @param {*} data - Data to store (will be JSON.stringify'd)
 * @param {boolean} encrypt - Whether to encrypt (future implementation)
 * @returns {boolean} - Success status
 */
export function saveToStorage(key, data, encrypt = false) {
  try {
    const serialized = JSON.stringify(data);
    localStorage.setItem(key, serialized);
    return true;
  } catch (error) {
    console.error('❌ Failed to save to localStorage:', error);
    return false;
  }
}

/**
 * Load data from localStorage
 * @param {string} key - Storage key
 * @param {*} defaultValue - Default value if key doesn't exist
 * @returns {*} - Parsed data or default value
 */
export function loadFromStorage(key, defaultValue = null) {
  try {
    const data = localStorage.getItem(key);
    if (data === null) return defaultValue;
    return JSON.parse(data);
  } catch (error) {
    console.error('❌ Failed to load from localStorage:', error);
    return defaultValue;
  }
}

/**
 * Remove data from localStorage
 * @param {string} key - Storage key
 * @returns {boolean} - Success status
 */
export function removeFromStorage(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error('❌ Failed to remove from localStorage:', error);
    return false;
  }
}

/**
 * Clear all localStorage data
 * @param {Array} excludeKeys - Keys to exclude from clearing
 * @returns {boolean} - Success status
 */
export function clearStorage(excludeKeys = []) {
  try {
    const allKeys = Object.keys(localStorage);
    allKeys.forEach(key => {
      if (!excludeKeys.includes(key)) {
        localStorage.removeItem(key);
      }
    });
    return true;
  } catch (error) {
    console.error('❌ Failed to clear localStorage:', error);
    return false;
  }
}

/**
 * Get all keys in localStorage
 * @returns {Array} - Array of keys
 */
export function getStorageKeys() {
  return Object.keys(localStorage);
}

/**
 * Get localStorage size in bytes
 * @returns {number} - Size in bytes (approximate)
 */
export function getStorageSize() {
  let total = 0;
  for (let key in localStorage) {
    if (localStorage.hasOwnProperty(key)) {
      total += localStorage[key].length * 2; // UTF-16 = 2 bytes per character
    }
  }
  return total;
}

// =====================================================
// 2. INDEXED DB (For large datasets - future upgrade)
// =====================================================

/**
 * Open an IndexedDB database
 * @param {string} dbName - Database name
 * @param {number} version - Database version
 * @param {Array} stores - Array of store names to create/upgrade
 * @returns {Promise<IDBDatabase>} - Database instance
 */
export function openDB(dbName, version = 1, stores = []) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, version);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      stores.forEach(storeName => {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
        }
      });
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onerror = (event) => {
      reject(new Error(`Failed to open DB: ${event.target.error}`));
    };
  });
}

/**
 * Save data to IndexedDB
 * @param {string} dbName - Database name
 * @param {string} storeName - Store name
 * @param {*} data - Data to save (must have an 'id' field)
 * @param {number} version - Database version
 * @returns {Promise<number>} - The ID of the saved record
 */
export function saveToIndexedDB(dbName, storeName, data, version = 1) {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB(dbName, version, [storeName]);
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.put(data);

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(new Error(`Failed to save to IndexedDB: ${request.error}`));
      };

      transaction.oncomplete = () => {
        db.close();
      };
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Load all data from IndexedDB
 * @param {string} dbName - Database name
 * @param {string} storeName - Store name
 * @param {number} version - Database version
 * @returns {Promise<Array>} - Array of records
 */
export function loadFromIndexedDB(dbName, storeName, version = 1) {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB(dbName, version, [storeName]);
      const transaction = db.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(new Error(`Failed to load from IndexedDB: ${request.error}`));
      };

      transaction.oncomplete = () => {
        db.close();
      };
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * Delete data from IndexedDB
 * @param {string} dbName - Database name
 * @param {string} storeName - Store name
 * @param {number|string} id - ID of record to delete
 * @param {number} version - Database version
 * @returns {Promise<boolean>} - Success status
 */
export function deleteFromIndexedDB(dbName, storeName, id, version = 1) {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB(dbName, version, [storeName]);
      const transaction = db.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve(true);
      };

      request.onerror = () => {
        reject(new Error(`Failed to delete from IndexedDB: ${request.error}`));
      };

      transaction.oncomplete = () => {
        db.close();
      };
    } catch (error) {
      reject(error);
    }
  });
}

// =====================================================
// 3. DATA MIGRATION (Backward Compatibility)
// =====================================================

/**
 * Migrate data from old storage format to new format
 * @param {string} oldKey - Old localStorage key
 * @param {string} newKey - New localStorage key
 * @param {Function} transform - Transform function (oldData => newData)
 * @returns {boolean} - Success status
 */
export function migrateData(oldKey, newKey, transform) {
  try {
    const oldData = loadFromStorage(oldKey);
    if (oldData === null) return false;

    const newData = transform(oldData);
    saveToStorage(newKey, newData);
    removeFromStorage(oldKey);
    return true;
  } catch (error) {
    console.error('❌ Failed to migrate data:', error);
    return false;
  }
}

/**
 * Check if data exists in storage
 * @param {string} key - Storage key
 * @returns {boolean} - True if data exists
 */
export function hasData(key) {
  return localStorage.getItem(key) !== null;
}

/**
 * Get storage usage percentage (approximate)
 * @returns {Object} - { used: number, total: number, percentage: number }
 */
export function getStorageUsage() {
  const total = 5 * 1024 * 1024; // 5MB (typical localStorage limit)
  const used = getStorageSize();
  return {
    used,
    total,
    percentage: Math.min((used / total) * 100, 100)
  };
}

// =====================================================
// 4. BACKUP & RESTORE (User-friendly)
// =====================================================

/**
 * Create a full backup of all app data
 * @param {Array} keys - Keys to include in backup
 * @returns {Object} - Backup object with timestamp and data
 */
export function createBackup(keys = []) {
  const backup = {
    timestamp: new Date().toISOString(),
    version: '1.0',
    data: {}
  };

  const allKeys = keys.length > 0 ? keys : getStorageKeys();
  allKeys.forEach(key => {
    backup.data[key] = loadFromStorage(key);
  });

  return backup;
}

/**
 * Restore a backup
 * @param {Object} backup - Backup object from createBackup()
 * @param {boolean} overwrite - Whether to overwrite existing keys
 * @returns {boolean} - Success status
 */
export function restoreBackup(backup, overwrite = true) {
  try {
    if (!backup || !backup.data) {
      throw new Error('Invalid backup format');
    }

    Object.keys(backup.data).forEach(key => {
      if (overwrite || !hasData(key)) {
        saveToStorage(key, backup.data[key]);
      }
    });

    return true;
  } catch (error) {
    console.error('❌ Failed to restore backup:', error);
    return false;
  }
}

// =====================================================
// 5. ENCRYPTION (Future implementation)
// =====================================================

/**
 * Simple XOR encryption (for demonstration only — not secure!)
 * DO NOT use this for sensitive data in production
 */
export function _encrypt(text, key = 'ledger-key') {
  let result = '';
  for (let i = 0; i < text.length; i++) {
    result += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  }
  return btoa(result);
}

export function _decrypt(encoded, key = 'ledger-key') {
  const text = atob(encoded);
  let result = '';
  for (let i = 0; i < text.length; i++) {
    result += String.fromCharCode(text.charCodeAt(i) ^ key.charCodeAt(i % key.length));
  }
  return result;
}

// =====================================================
// 6. EXPORT DEFAULT
// =====================================================

export default {
  // LocalStorage
  saveToStorage,
  loadFromStorage,
  removeFromStorage,
  clearStorage,
  getStorageKeys,
  getStorageSize,
  getStorageUsage,
  hasData,

  // IndexedDB
  openDB,
  saveToIndexedDB,
  loadFromIndexedDB,
  deleteFromIndexedDB,

  // Migration
  migrateData,

  // Backup
  createBackup,
  restoreBackup
};