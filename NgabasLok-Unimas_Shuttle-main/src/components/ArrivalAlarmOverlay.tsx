import React from 'react';
import { BellRing, X, Volume2 } from 'lucide-react';
import { TRANSLATIONS } from '../data/translations';
import type { AlarmState, Language, RouteDefinition, RouteId } from '../types/shuttle';
import { SosAlarmTileIcon } from './UnimasIcons';

interface ArrivalAlarmOverlayProps {
  alarm: AlarmState;
  language: Language;
  highContrast: boolean;
  deafVisualAlert: boolean;
  onDismiss: () => void;
  onSpeakAlarm: () => void;
  routes: Record<RouteId, RouteDefinition>;
}

export const ArrivalAlarmOverlay: React.FC<ArrivalAlarmOverlayProps> = ({
  alarm,
  language,
  highContrast,
  deafVisualAlert,
  onDismiss,
  onSpeakAlarm,
  routes,
}) => {
  const ROUTES = routes;
  const t = TRANSLATIONS[language];
  const routeName = ROUTES[alarm.routeId].name[language];

  if (!alarm.active) return null;

  return (
    <>
      {/* Visual / Deaf Alert Mode: Full-width pulsing high-visibility screen banner */}
      {deafVisualAlert && (
        <div
          role="status"
          aria-live="assertive"
          data-testid="deaf-visual-banner"
          className="fixed top-0 left-0 right-0 z-50 px-4 py-4 shadow-xl border-b-4 border-black animate-deaf-alert"
        >
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BellRing className="w-7 h-7 shrink-0" aria-hidden="true" />
              <p className="font-display text-base sm:text-lg font-extrabold tracking-tight">
                {t.deafBannerPrefix} {alarm.stopName} ({alarm.bayName}) — {t.alarmSubtext}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={`${t.alarmDismiss} visual arrival alert`}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-black text-[#FFE033] font-bold text-sm cursor-pointer"
            >
              {t.alarmDismiss}
            </button>
          </div>
        </div>
      )}

      {/* Full-Screen Drop-Off Wake-Up Alarm Modal */}
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="alarm-dialog-title"
        data-testid="arrival-alarm-dialog"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      >
        <div
          className={`w-full max-w-md rounded-3xl overflow-hidden shadow-2xl border-2 ${
            highContrast
              ? 'bg-black border-[#FFE033] text-[#FFE033]'
              : 'bg-white border-[#E03131] text-[#212529]'
          }`}
        >
          {/* Color-blocked Crimson / Yellow Header */}
          <div
            className={`px-6 py-5 flex items-center justify-between gap-3 ${
              deafVisualAlert
                ? 'animate-deaf-alert'
                : highContrast
                  ? 'bg-[#FFE033] text-black'
                  : 'bg-[#E03131] text-white'
            }`}
          >
            <div className="flex items-center gap-3">
              <SosAlarmTileIcon className="w-12 h-12 shrink-0 rounded-xl shadow" />
              <div>
                <p className="text-xs font-bold opacity-90">{routeName}</p>
                <h2 id="alarm-dialog-title" className="font-display text-xl font-extrabold leading-tight">
                  {t.alarmHeadline}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismiss}
              aria-label={`${t.alarmDismiss} modal`}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-black/20 hover:bg-black/30 cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            <div
              className={`p-4 rounded-2xl border ${
                highContrast
                  ? 'bg-[#121212] border-[#FFE033]'
                  : 'bg-[#FFF5F5] border-[#FFC9C9]'
              }`}
            >
              <p className="text-xs font-bold uppercase tracking-wide opacity-75">
                {t.dropoffStop}
              </p>
              <p className="font-display text-xl font-extrabold mt-1">{alarm.stopName}</p>
              <p className="text-sm font-medium mt-0.5">{alarm.bayName}</p>
            </div>

            <p className="text-base font-semibold leading-relaxed">{t.alarmSubtext}</p>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={onSpeakAlarm}
                aria-label={`${t.voiceReadAloud}: ${t.alarmHeadline} ${alarm.stopName}`}
                className={`min-h-[48px] px-4 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 border cursor-pointer ${
                  highContrast
                    ? 'bg-black text-[#FFE033] border-[#FFE033]'
                    : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
                }`}
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>{t.voiceReadAloud}</span>
              </button>
              <button
                type="button"
                onClick={onDismiss}
                aria-label={`${t.alarmDismiss} for ${alarm.stopName}`}
                className={`flex-1 min-h-[48px] px-5 py-3 rounded-xl font-extrabold text-sm cursor-pointer ${
                  highContrast
                    ? 'bg-[#FFE033] text-black'
                    : 'bg-[#212529] text-white hover:bg-[#343A40]'
                }`}
              >
                {t.alarmDismiss}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
