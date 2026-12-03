/**
 * Safe client-side storage utility that handles QuotaExceededError,
 * iframe cookie/storage restrictions, and private browsing modes gracefully.
 */

const memoryStore = new Map<string, string>();

export const safeStorage = {
  getItem: (key: string): string | null => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const val = window.localStorage.getItem(key);
        if (val !== null) return val;
      }
    } catch (e) {
      // Access to localStorage blocked (iframe / sandbox)
    }

    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        const val = window.sessionStorage.getItem(key);
        if (val !== null) return val;
      }
    } catch (e) {}

    return memoryStore.get(key) ?? null;
  },

  setItem: (key: string, value: string): void => {
    // Always keep memoryStore in sync
    memoryStore.set(key, value);

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        return;
      }
    } catch (e: any) {
      // Handle QuotaExceededError or security restrictions
      try {
        // Attempt to clean up non-essential keys if quota exceeded
        if (typeof window !== 'undefined' && window.localStorage) {
          const keysToPrune: string[] = [];
          for (let i = 0; i < window.localStorage.length; i++) {
            const k = window.localStorage.key(i);
            if (k && !k.startsWith('novacontent_user') && !k.startsWith('novacontent_credits')) {
              keysToPrune.push(k);
            }
          }
          // Remove up to 10 non-essential keys
          keysToPrune.slice(0, 10).forEach(k => {
            try { window.localStorage.removeItem(k); } catch {}
          });

          // Retry writing
          window.localStorage.setItem(key, value);
          return;
        }
      } catch (retryErr) {
        // Fallback to sessionStorage if localStorage quota failed
        try {
          if (typeof window !== 'undefined' && window.sessionStorage) {
            window.sessionStorage.setItem(key, value);
          }
        } catch (sessionErr) {
          // Both failed, memoryStore already saved it above
        }
      }
    }
  },

  removeItem: (key: string): void => {
    memoryStore.delete(key);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch (e) {}

    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
      }
    } catch (e) {}
  }
};
