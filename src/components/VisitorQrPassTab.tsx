import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { QrCode, TicketCheck, Volume2, ScanLine } from 'lucide-react';
import { VALID_PROMO_CODES } from '../data/shuttleData';
import { TRANSLATIONS } from '../data/translations';
import type { Language, RouteDefinition, RouteId, VisitorPass } from '../types/shuttle';
import { createVisitorPass, validatePromoCode } from '../utils/shuttleLogic';
import { PassLimeTileIcon } from './UnimasIcons';

interface VisitorQrPassTabProps {
  language: Language;
  highContrast: boolean;
  selectedRouteId: RouteId;
  onSelectRoute: (routeId: RouteId) => void;
  issuedPasses: VisitorPass[];
  onIssuePass: (pass: VisitorPass) => void;
  onSpeak: (text: string) => void;
  routes: Record<RouteId, RouteDefinition>;
}

export const VisitorQrPassTab: React.FC<VisitorQrPassTabProps> = ({
  language,
  highContrast,
  selectedRouteId,
  onSelectRoute,
  issuedPasses,
  onIssuePass,
  onSpeak,
  routes,
}) => {
  const ROUTES = routes;
  const t = TRANSLATIONS[language];
  const [promoInput, setPromoInput] = useState('DEVFEST26');
  const [errorMsg, setErrorMsg] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const activePass = issuedPasses[0] ?? null;

  // The countdown re-renders once per second, but only while a pass is on
  // screen — no timer runs when the tab opens with no pass yet.
  useEffect(() => {
    if (!activePass) return;
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activePass]);

  useEffect(() => {
    if (!activePass) {
      setQrDataUrl('');
      return;
    }
    const payload = JSON.stringify({
      app: 'NgabasLok-UNIMAS',
      passId: activePass.id,
      code: activePass.code,
      route: activePass.routeId,
      expiresAt: activePass.expiresAt,
    });
    QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      color: {
        dark: '#212529',
        light: '#FFFFFF',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [activePass]);

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validCode = validatePromoCode(promoInput);
    if (!validCode) {
      setErrorMsg(t.promoInvalid);
      return;
    }
    setErrorMsg('');
    const pass = createVisitorPass(validCode, selectedRouteId, 'promo', Date.now());
    onIssuePass(pass);
    onSpeak(
      `${t.tabVisitorPass}: ${pass.id}, ${ROUTES[selectedRouteId].name[language]}.`,
    );
  };

  const handleSimulateQrScan = () => {
    setErrorMsg('');
    const pass = createVisitorPass('UNIMASGUEST', selectedRouteId, 'qr_scan', Date.now());
    onIssuePass(pass);
    onSpeak(
      `${t.tabVisitorPass}: ${pass.id}, ${ROUTES[selectedRouteId].name[language]}.`,
    );
  };

  const formatRemaining = (expiresAt: number) => {
    const diffSec = Math.max(0, Math.floor((expiresAt - nowMs) / 1000));
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Column: Pass Generator */}
      <section
        aria-label={t.passTitle}
        className={`lg:col-span-6 rounded-2xl border overflow-hidden ${
          highContrast
            ? 'bg-black border-[#FFE033] text-[#FFE033]'
            : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
        }`}
      >
        {/* UNIMAS Now Lime Green Header Block */}
        <div
          className={`px-5 py-4 flex items-center gap-3.5 ${
            highContrast ? 'bg-[#FFE033] text-black' : 'bg-[#74B816] text-white'
          }`}
        >
          <PassLimeTileIcon className="w-12 h-12 shrink-0 shadow-sm" />
          <div>
            <h2 className="font-display text-lg font-extrabold leading-tight">{t.passTitle}</h2>
            <p className="text-xs font-medium opacity-95 mt-0.5">{t.passSubtitle}</p>
          </div>
        </div>

        <div className="p-5 space-y-5">
          {/* Route Bus Selection */}
          <div>
            <p className="text-xs font-bold mb-2 opacity-80">Route Bus</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(['route1', 'route2'] as RouteId[]).map((rId) => {
                const selected = selectedRouteId === rId;
                return (
                  <button
                    key={rId}
                    type="button"
                    onClick={() => onSelectRoute(rId)}
                    aria-pressed={selected}
                    aria-label={`Select ${ROUTES[rId].name[language]} for visitor pass`}
                    className={`min-h-[44px] px-3.5 py-2.5 rounded-xl text-left text-xs font-bold border transition-colors cursor-pointer ${
                      selected
                        ? highContrast
                          ? 'bg-[#FFE033] text-black border-[#FFE033]'
                          : 'bg-[#3B5BDB] text-white border-[#3B5BDB]'
                        : highContrast
                          ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
                          : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
                    }`}
                  >
                    {ROUTES[rId].name[language]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Promo Code Form */}
          <form onSubmit={handlePromoSubmit} className="space-y-3">
            <label htmlFor="visitor-promo-input" className="block text-xs font-bold">
              {t.promoLabel}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {VALID_PROMO_CODES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setPromoInput(code);
                    setErrorMsg('');
                  }}
                  aria-label={`Use promo code ${code}`}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-mono-tabular font-bold border cursor-pointer ${
                    highContrast
                      ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                      : 'bg-[#F8F9FA] text-[#212529] border-[#DEE2E6] hover:bg-[#E9ECEF]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="visitor-promo-input"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder={t.promoPlaceholder}
                className={`flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border text-sm font-mono-tabular font-bold uppercase ${
                  highContrast
                    ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                    : 'bg-white text-[#212529] border-[#CED4DA]'
                }`}
              />
              <button
                type="submit"
                aria-label={`${t.promoApplyBtn} with code ${promoInput || 'guest'}`}
                className={`min-h-[44px] px-5 py-2.5 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                  highContrast
                    ? 'bg-[#FFE033] text-black'
                    : 'bg-[#212529] text-white hover:bg-[#343A40]'
                }`}
              >
                <TicketCheck className="w-4 h-4" aria-hidden="true" />
                <span>{t.promoApplyBtn}</span>
              </button>
            </div>
            {errorMsg && (
              <p role="alert" className="text-xs font-bold text-[#E03131]">
                {errorMsg}
              </p>
            )}
          </form>

          <div className="pt-2 border-t border-[#E9ECEF]">
            <button
              type="button"
              onClick={handleSimulateQrScan}
              aria-label={`${t.simulateScanBtn} for ${ROUTES[selectedRouteId].name[language]}`}
              className={`w-full min-h-[48px] px-4 py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 border cursor-pointer transition-colors ${
                highContrast
                  ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                  : 'bg-[#F4C430] text-[#212529] border-[#E0B020] hover:bg-[#FCC419]'
              }`}
            >
              <ScanLine className="w-4 h-4" aria-hidden="true" />
              <span>{t.simulateScanBtn}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Right Column: Generated Scannable Pass */}
      <section
        aria-label={
          activePass
            ? `UNIMAS Digital Boarding Pass card, ID ${activePass.id}, ${ROUTES[activePass.routeId].name[language]}`
            : 'UNIMAS Digital Boarding Pass card'
        }
        className={`lg:col-span-6 rounded-2xl border overflow-hidden ${
          highContrast
            ? 'bg-black border-[#FFE033] text-[#FFE033]'
            : 'bg-white border-[#E9ECEF] text-[#212529] shadow-sm'
        }`}
      >
        <div
          className={`px-5 py-4 flex items-center justify-between ${
            highContrast ? 'bg-[#121212] border-b border-[#FFE033]' : 'bg-[#212529] text-white'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-[#F4C430]" aria-hidden="true" />
            <span className="font-display text-base font-extrabold">UNIMAS Digital Boarding Pass</span>
          </div>
          {activePass && (
            <span className="font-mono-tabular text-xs font-bold text-[#F4C430]">
              {activePass.id}
            </span>
          )}
        </div>

        <div className="p-6">
          {activePass ? (
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="p-4 bg-white rounded-2xl border border-[#DEE2E6] shadow-xs">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Pass ${activePass.id}`}
                    className="w-44 h-44 object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-44 h-44 flex items-center justify-center bg-[#F8F9FA] text-[#212529] font-mono-tabular font-bold text-sm">
                    {activePass.id}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <p className="font-mono-tabular text-2xl font-extrabold tracking-wide">
                  {activePass.id}
                </p>
                <p className="text-sm font-bold">{ROUTES[activePass.routeId].name[language]}</p>
                <p className="text-xs opacity-80">
                  {activePass.code} · {activePass.source === 'qr_scan' ? 'Bus Stop QR Scan' : 'Promo Web Pass'}
                </p>
              </div>

              <div
                className={`w-full rounded-xl p-3 border flex items-center justify-between ${
                  highContrast
                    ? 'bg-[#121212] border-[#FFE033]'
                    : 'bg-[#F8F9FA] border-[#E9ECEF]'
                }`}
              >
                <span className="text-xs font-bold">{t.passValidUntil}</span>
                <span className="font-mono-tabular text-base font-extrabold">
                  {formatRemaining(activePass.expiresAt)}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onSpeak(
                    `${t.passTitle}. ID ${activePass.id}. ${ROUTES[activePass.routeId].name[language]}.`,
                  )
                }
                aria-label={`${t.passReadAloud} for pass ${activePass.id}`}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 border cursor-pointer ${
                  highContrast
                    ? 'bg-[#FFE033] text-black border-[#FFE033]'
                    : 'bg-[#3B5BDB] text-white border-[#3B5BDB] hover:bg-[#364FC7]'
                }`}
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>{t.passReadAloud}</span>
              </button>
            </div>
          ) : (
            <div className="py-12 text-center space-y-2">
              <QrCode className="w-12 h-12 mx-auto opacity-40" aria-hidden="true" />
              <p className="text-sm font-bold">{t.promoInvalid}</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
