import React, { createContext, useContext } from 'react';
import { I18nManager } from 'react-native';
import { isRTL, t as translate, Lang } from '@fitcombat/shared';
import { theme, Theme } from '@/theme';
import { useStore } from '@/store';

interface UiCtx {
  th: Theme;
  lang: Lang;
  rtl: boolean;
  t: (key: string) => string;
}

const Ctx = createContext<UiCtx>({
  th: theme(true), lang: 'ar', rtl: true, t: (k) => k,
});

export function UiProvider({ children }: { children: React.ReactNode }) {
  const lang = useStore((s) => s.settings.lang);
  const dark = useStore((s) => s.settings.dark);
  React.useEffect(() => {
    I18nManager.allowRTL(true);
    I18nManager.forceRTL(lang === 'ar');
  }, [lang]);
  const value: UiCtx = {
    th: theme(dark),
    lang,
    rtl: lang === 'ar' || isRTL(lang),
    t: (key) => translate(lang, key),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useUi = () => useContext(Ctx);
