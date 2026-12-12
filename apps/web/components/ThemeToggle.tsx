'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const colorScheme = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const savedTheme = localStorage.getItem('theme');
      const shouldUseDark =
        savedTheme === 'dark' || (savedTheme !== 'light' && colorScheme.matches);
      setIsDark(shouldUseDark);
      document.documentElement.classList.toggle('dark', shouldUseDark);
    };

    const onColorSchemeChange = () => {
      if (localStorage.getItem('theme') === null) applyTheme();
    };

    applyTheme();
    colorScheme.addEventListener('change', onColorSchemeChange);
    return () => colorScheme.removeEventListener('change', onColorSchemeChange);
  }, []);

  const toggleTheme = () => {
    if (isDark) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
      setIsDark(false);
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
      setIsDark(true);
    }
  };

  return (
    <button
      onClick={toggleTheme}
      type="button"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="p-2 text-zinc-500 transition hover:text-cobalt dark:text-zinc-400 dark:hover:text-cobalt"
      title="Toggle Dark Mode"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
