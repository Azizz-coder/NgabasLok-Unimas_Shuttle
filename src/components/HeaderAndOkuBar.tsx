import React from 'react';
import { Volume2, VolumeX, Eye, Contrast, Bus, UserCheck } from 'lucide-react';
import { TRANSLATIONS } from '../data/translations';
import type { Language, RiderTab, ViewMode } from '../types/shuttle';
import type { ThemeId } from '../utils/themeStore';
import { NgabasLokPinTile } from './UnimasIcons';
import { ThemeSwitcher } from './ThemeSwitcher';

interface HeaderAndOkuBarProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  riderTab: RiderTab;
  onRiderTabChange: (tab: RiderTab) => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  ttsEnabled: boolean;
  onToggleTts: () => void;
  deafVisualAlert: boolean;
  onToggleDeafVisualAlert: () => void;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
}

const LANGUAGES: Language[] = ['EN', 'BM', 'Sarawak', 'AR', 'ZH'];

export const HeaderAndOkuBar: React.FC<HeaderAndOkuBarProps> = ({
  language,
  onLanguageChange,
  viewMode,
  onViewModeChange,
  riderTab,
  onRiderTabChange,
  highContrast,
  onToggleHighContrast,
  ttsEnabled,
  onToggleTts,
  deafVisualAlert,
  onToggleDeafVisualAlert,
  theme,
  onThemeChange,
}) => {
  const t = TRANSLATIONS[language];

  return (
    <>
      {/* Top Header: Clean UNIMAS Dark Slate + Marigold/Royal Blue accents */}
      <header
        className={`border-b transition-colors ${
          highContrast
            ? 'bg-black border-[#FFE033] text-[#FFE033]'
            : 'bg-[#212529] border-[#343A40] text-white'
        }`}
      >
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <NgabasLokPinTile className="w-10 h-10 shrink-0 shadow-sm" />
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-extrabold tracking-tight leading-tight truncate">
                {t.appTitle}
              </h1>
              <p
                className={`text-xs leading-tight truncate ${
                  highContrast ? 'text-[#FFE033]/85' : 'text-[#ADB5BD]'
                }`}
              >
                {t.appSubtitle}
              </p>
            </div>
          </div>

          {/* Language Pill Switcher + Theme Switcher + Rider/Driver View Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Language selector"
              className={`flex items-center p-0.5 rounded-xl border ${
                highContrast
                  ? 'bg-black border-[#FFE033]'
                  : 'bg-[#2B3035] border-[#495057]'
              }`}
            >
              {LANGUAGES.map((lang) => {
                const active = language === lang;
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => onLanguageChange(lang)}
                    aria-pressed={active}
                    aria-label={`Switch app language to ${lang}`}
                    className={`min-h-[36px] px-2.5 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C430] ${
                      active
                        ? highContrast
                          ? 'bg-[#FFE033] text-black'
                          : 'bg-[#F4C430] text-[#212529]'
                        : highContrast
                          ? 'text-[#FFE033] hover:bg-[#1F1F1F]'
                          : 'text-[#DEE2E6] hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>

            {/* Theme Switcher (persistent, localStorage-backed) */}
            <ThemeSwitcher
              language={language}
              theme={theme}
              onThemeChange={onThemeChange}
            />

            {/* Segmented Toggle: Rider View | Driver View */}
            <div
              role="group"
              aria-label="Workspace view switcher"
              className={`flex items-center p-0.5 rounded-xl border ${
                highContrast
                  ? 'bg-black border-[#FFE033]'
                  : 'bg-[#2B3035] border-[#495057]'
              }`}
            >
              <button
                type="button"
                onClick={() => onViewModeChange('rider')}
                aria-pressed={viewMode === 'rider'}
                aria-label={`${t.riderView} mode`}
                className={`min-h-[36px] px-3 py-1 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4C430] ${
                  viewMode === 'rider'
                    ? highContrast
                      ? 'bg-[#FFE033] text-black'
                      : 'bg-[#3B5BDB] text-white'
                    : highContrast
                      ? 'text-[#FFE033]'
                      : 'text-[#DEE2E6] hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.riderView}</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('driver')}
                aria-pressed={viewMode === 'driver'}
                aria-label={`${t.driverView} mode`}
                className={`min-h-[36px] px-3 py-1 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F4C430] ${
                  viewMode === 'driver'
                    ? highContrast
                      ? 'bg-[#FFE033] text-black'
                      : 'bg-[#F4C430] text-[#212529]'
                    : highContrast
                      ? 'text-[#FFE033]'
                      : 'text-[#DEE2E6] hover:text-white'
                }`}
              >
                <Bus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.driverView}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Slim 1-Row OKU Accessibility Bar */}
      <div
        role="region"
        aria-label="Accessibility controls"
        className={`border-b transition-colors ${
          highContrast
            ? 'bg-[#121212] border-[#FFE033] text-[#FFE033]'
            : 'bg-white border-[#E9ECEF] text-[#212529]'
        }`}
      >
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-1.5 grid grid-cols-3 sm:flex sm:items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleHighContrast}
            aria-pressed={highContrast}
            aria-label={`${t.highContrast}: ${highContrast ? 'On' : 'Off'}`}
            className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 border transition-colors min-w-0 cursor-pointer ${
              highContrast
                ? 'bg-[#FFE033] text-black border-[#FFE033]'
                : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
            }`}
          >
            <Contrast className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.highContrast}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTts}
            aria-pressed={ttsEnabled}
            aria-label={`${t.voiceReadAloud}: ${ttsEnabled ? 'On' : 'Off'}`}
            className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 border transition-colors min-w-0 cursor-pointer ${
              ttsEnabled
                ? highContrast
                  ? 'bg-[#FFE033] text-black border-[#FFE033]'
                  : 'bg-[#3B5BDB] text-white border-[#3B5BDB]'
                : highContrast
                  ? 'bg-black text-[#FFE033] border-[#FFE033]'
                  : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
            }`}
          >
            {ttsEnabled ? (
              <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{t.voiceReadAloud}</span>
          </button>

          <button
            type="button"
            onClick={onToggleDeafVisualAlert}
            aria-pressed={deafVisualAlert}
            aria-label={`${t.visualDeafAlert}: ${deafVisualAlert ? 'On' : 'Off'}`}
            className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 border transition-colors min-w-0 cursor-pointer ${
              deafVisualAlert
                ? highContrast
                  ? 'bg-[#FFE033] text-black border-[#FFE033]'
                  : 'bg-[#74B816] text-white border-[#74B816]'
                : highContrast
                  ? 'bg-black text-[#FFE033] border-[#FFE033]'
                  : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
            }`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{t.visualDeafAlert}</span>
          </button>
        </div>
      </div>

      {/* Sticky 2-Tab Bar for Rider View (compact 48px to stay well under 15% mobile sticky cap) */}
      {viewMode === 'rider' && (
        <nav
          aria-label="Rider sections"
          className={`sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
            highContrast
              ? 'bg-black/95 border-[#FFE033]'
              : 'bg-white/95 border-[#E9ECEF]'
          }`}
        >
          <div className="max-w-6xl mx-auto px-3 sm:px-6 grid grid-cols-2 gap-2 py-1.5">
            <button
              type="button"
              onClick={() => onRiderTabChange('live')}
              aria-current={riderTab === 'live' ? 'page' : undefined}
              aria-label={`${t.tabLiveShuttle} route tracker tab`}
              className={`min-h-[42px] rounded-xl text-sm font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                riderTab === 'live'
                  ? highContrast
                    ? 'bg-[#FFE033] text-black'
                    : 'bg-[#3B5BDB] text-white shadow-sm'
                  : highContrast
                    ? 'bg-[#121212] text-[#FFE033] border border-[#FFE033]/50'
                    : 'bg-[#F8F9FA] text-[#495057] hover:bg-[#E9ECEF]'
              }`}
            >
              {t.tabLiveShuttle}
            </button>
            <button
              type="button"
              onClick={() => onRiderTabChange('pass')}
              aria-current={riderTab === 'pass' ? 'page' : undefined}
              aria-label={`${t.tabVisitorPass} digital pass tab`}
              className={`min-h-[42px] rounded-xl text-sm font-extrabold transition-colors whitespace-nowrap cursor-pointer ${
                riderTab === 'pass'
                  ? highContrast
                    ? 'bg-[#FFE033] text-black'
                    : 'bg-[#74B816] text-white shadow-sm'
                  : highContrast
                    ? 'bg-[#121212] text-[#FFE033] border border-[#FFE033]/50'
                    : 'bg-[#F8F9FA] text-[#495057] hover:bg-[#E9ECEF]'
              }`}
            >
              {t.tabVisitorPass}
            </button>
          </div>
        </nav>
      )}
    </>
  );
};
