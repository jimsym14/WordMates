'use client';

import { useEffect, useState } from 'react';

import { LanguageStudioPage } from '@/components/play/language-studio-page';

/** Legacy `/phrasebook` route redirects visually to Greek or Spanish (?lang=es). */
export default function PhrasebookPage() {
  const [lang, setLang] = useState<'el' | 'es'>('el');

  useEffect(() => {
    try {
      const qLang = new URLSearchParams(window.location.search).get('lang');
      if (qLang === 'es') {
        const raf = window.requestAnimationFrame(() => setLang('es'));
        return () => window.cancelAnimationFrame(raf);
      }
    } catch {
      /* ignore */
    }
  }, []);

  return <LanguageStudioPage fixedLang={lang} />;
}
