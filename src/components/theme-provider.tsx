'use client';

import * as React from 'react';
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';
import type { ThemeProviderProps } from 'next-themes/dist/types';

function ColorSchemeSync() {
  const { theme } = useTheme();
  React.useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (!meta) return;
    meta.content = theme === 'dark' ? 'dark' : theme === 'light' ? 'light' : 'light dark';
  }, [theme]);
  return null;
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider {...props}>
      <ColorSchemeSync />
      {children}
    </NextThemesProvider>
  );
}
