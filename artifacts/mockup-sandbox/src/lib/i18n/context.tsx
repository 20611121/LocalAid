import {
  createContext,
  useContext,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import {
  translations,
  type Language,
  type TranslationKey,
} from "./translations";

export type I18nContextType = {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (
    key: TranslationKey | string,
    params?: Record<string, string | number>,
  ) => string;
};

const I18nContext = createContext<I18nContextType | null>(null);
export { I18nContext };

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem("lang");
    return saved === "ne" ? "ne" : "en";
  });

  const t = useCallback(
    (key: TranslationKey | string, params?: Record<string, string | number>) => {
      const dict = translations[lang];
      let val = (dict as Record<string, string>)[key] ?? (translations.en as Record<string, string>)[key] ?? key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          val = val.replace(`{${k}}`, String(v));
        }
      }
      return val;
    },
    [lang],
  );

  const handleSetLang = useCallback((newLang: Language) => {
    setLang(newLang);
    localStorage.setItem("lang", newLang);
  }, []);

  return (
    <I18nContext.Provider value={{ lang, setLang: handleSetLang, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useTranslation(): I18nContextType {
  const ctx = useContext(I18nContext);
  if (!ctx)
    throw new Error("useTranslation must be used within LanguageProvider");
  return ctx;
}
