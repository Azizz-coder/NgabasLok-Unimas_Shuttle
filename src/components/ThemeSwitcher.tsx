import React, { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { TRANSLATIONS } from '../data/translations';
import type { Language } from '../types/shuttle';
import {
  THEME_IDS,
  THEME_NAME_KEYS,
  THEME_SWATCH,
  type ThemeId,
} from '../utils/themeStore';

interface ThemeSwitcherProps {
  language: Language;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
}

/** Compact theme dropdown for the header/settings area. */
export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  language,
  theme,
  onThemeChange,
}) => {
  const t = TRANSLATIONS[language];
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // Close on outside click / Escape so the popover never blocks the UI.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeName = (t as unknown as Record<string, string>)[THEME_NAME_KEYS[theme]] ?? theme;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${t.themeSwitcherLabel}: ${activeName}`}
        data-testid="theme-switcher-btn"
        className="min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer bg-[#2B3035] border-[#495057] text-[#DEE2E6] hover:text-white"
      >
        <span
          aria-hidden="true"
          className="w-3.5 h-3.5 rounded-md border border-white/30 shrink-0"
          style={{
            background: `linear-gradient(135deg, ${THEME_SWATCH[theme].accent} 0%, ${THEME_SWATCH[theme].accent} 45%, ${THEME_SWATCH[theme].surface} 45%, ${THEME_SWATCH[theme].surface} 100%)`,
          }}
        />
        <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline truncate max-w-[80px]">{activeName}</span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.themeSwitcherLabel}
          data-testid="theme-switcher-menu"
          className="absolute top-[calc(100%+8px)] right-0 z-40 min-w-[190px] rounded-xl border shadow-lg overflow-hidden bg-white border-[#E9ECEF]"
        >
          <p className="px-3 pt-2.5 pb-1 text-[10px] font-extrabold uppercase tracking-wide text-[#495057]">
            {t.themeSwitcherLabel}
          </p>
          {THEME_IDS.map((id) => {
            const name = (t as unknown as Record<string, string>)[THEME_NAME_KEYS[id]] ?? id;
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onThemeChange(id);
                  setOpen(false);
                }}
                data-testid={`theme-option-${id}`}
                className={`w-full min-h-[42px] px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#EDF2FF] text-[#1C3FAA]'
                    : 'text-[#212529] hover:bg-[#F8F9FA]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-md border border-black/15 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${THEME_SWATCH[id].accent} 0%, ${THEME_SWATCH[id].accent} 45%, ${THEME_SWATCH[id].surface} 45%, ${THEME_SWATCH[id].surface} 100%)`,
                    }}
                  />
                  <span className="truncate">{name}</span>
                </span>
                {active && <Check className="w-4 h-4 shrink-0 text-[#3B5BDB]" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
