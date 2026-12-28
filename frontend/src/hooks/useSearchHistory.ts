import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'siberian_search_history';
const MAX_HISTORY_ITEMS = 8;

export const useSearchHistory = () => {
  const [history, setHistory] = useState<string[]>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const data: unknown = JSON.parse(saved);
        if (Array.isArray(data))
          return data.filter((v) => typeof v === 'string' && v.length <= 250).slice(0, MAX_HISTORY_ITEMS);
      }
    } catch {
      // Ignore JSON parse errors
    }
    return [];
  });

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore quota errors
    }
  }, [history]);

  const addTerm = useCallback((term: string) => {
    const trimmed = term.trim();
    if (!trimmed || trimmed.length < 2) return;

    setHistory((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
      return [trimmed, ...filtered].slice(0, MAX_HISTORY_ITEMS);
    });
  }, []);

  const removeTerm = useCallback((termToRemove: string) => {
    setHistory((prev) => prev.filter((item) => item !== termToRemove));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return { history, addTerm, removeTerm, clearHistory };
};
