import { useState, useEffect } from 'react';

export type Theme = 'dark' | 'light';

export const useTheme = () => {
  const [theme, setTheme] = useState<Theme>(() => {
    const initial = document.documentElement.dataset.theme;
    if (initial === 'light' || initial === 'dark') return initial;
    let saved: string | null | undefined;
    try {
      saved = localStorage.getItem('siberian_theme');
    } catch {
      /* Storage is optional. */
    }
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('siberian_theme', theme);
    } catch {
      /* Private browsing. */
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return { theme, toggleTheme, setTheme };
};
