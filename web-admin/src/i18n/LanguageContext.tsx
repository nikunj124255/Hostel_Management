import React, { createContext, useContext, useEffect, useState } from 'react';
import { AppLanguage, TranslationKey, translations } from './translations';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
  t: (key: TranslationKey, fallback?: string) => string;
}

const STORAGE_KEY = 'hostel_manager_lang';

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: (key, fallback) => fallback || translations[key]?.en || key,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'hi' ? 'hi' : 'en';
    } catch {
      return 'en';
    }
  });

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const toggleLang = () => setLang(lang === 'en' ? 'hi' : 'en');

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (key: TranslationKey, fallback?: string): string => {
    const entry = translations[key];
    if (!entry) return fallback || key;
    return entry[lang] || entry.en;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);

export const LanguageTogglePill: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language Switcher"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        background: '#f1f5f9',
        border: '1px solid #cbd5e1',
        borderRadius: '9999px',
        padding: '2px',
        gap: '2px',
        flexShrink: 0,
      }}
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        style={{
          padding: compact ? '4px 9px' : '5px 11px',
          borderRadius: '9999px',
          border: 'none',
          background: lang === 'en' ? '#1d4ed8' : 'transparent',
          color: lang === 'en' ? '#ffffff' : '#475569',
          fontSize: compact ? '0.72rem' : '0.75rem',
          fontWeight: 700,
          cursor: 'pointer',
          transition: 'all 0.15s ease',
        }}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('hi')}
        style={{
          padding: compact ? '4px 9px' : '5px 11px',
          borderRadius: '9999px',
          border: 'none',
          background: lang === 'hi' ? '#1d4ed8' : 'transparent',
          color: lang === 'hi' ? '#ffffff' : '#475569',
          fontSize: compact ? '0.72rem' : '0.75rem',
          fontWeight: 700,
          cursor: 'pointer',
          transition: 'all 0.15s ease',
        }}
      >
        हिंदी
      </button>
    </div>
  );
};
