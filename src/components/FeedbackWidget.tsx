import React, { useEffect, useState } from 'react';
import { Download, FileJson, MessageSquareHeart, Star, Trash2, X } from 'lucide-react';
import { TRANSLATIONS } from '../data/translations';
import type { Language, RouteId, RouteDefinition, ViewMode } from '../types/shuttle';
import {
  buildFeedbackSummary,
  clearFeedbackEntries,
  createFeedbackEntry,
  downloadFeedbackFile,
  FEEDBACK_NOTE_MAX_LENGTH,
  loadFeedbackEntries,
  saveFeedbackEntry,
  type FeedbackEntry,
  type FeedbackRating,
  type FeedbackTag,
} from '../utils/feedbackStore';

interface FeedbackWidgetProps {
  language: Language;
  highContrast: boolean;
  activeRouteId: RouteId;
  routes: Record<RouteId, RouteDefinition>;
  currentStopName: string;
  /** Active mode from the parent; management controls are driver-only. */
  viewMode: ViewMode;
}

const TAG_KEYS: FeedbackTag[] = [
  'eta_accurate',
  'eta_wrong',
  'bus_full',
  'bus_late',
  'helpful_oku',
  'need_ramp',
  'clean_comfort',
  'ai_helpful',
  'ai_confusing',
];

/**
 * Compact low-friction rider feedback modal: quick star rating, optional issue
 * tags, optional note, and optional route/stop. Entries stay in localStorage
 * (no personal data collected) with one-click CSV/JSON export for testing.
 */
export const FeedbackWidget: React.FC<FeedbackWidgetProps> = ({
  language,
  highContrast,
  activeRouteId,
  routes,
  currentStopName,
  viewMode,
}) => {
  const t = TRANSLATIONS[language];
  const isDriver = viewMode === 'driver';
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<FeedbackRating | null>(null);
  const [tags, setTags] = useState<FeedbackTag[]>([]);
  const [note, setNote] = useState('');
  const [includeRouteStop, setIncludeRouteStop] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [entries, setEntries] = useState<FeedbackEntry[]>([]);

  useEffect(() => {
    if (open) {
      setEntries(loadFeedbackEntries());
    }
  }, [open]);

  const resetForm = () => {
    setRating(null);
    setTags([]);
    setNote('');
    setIncludeRouteStop(true);
    setSubmitted(false);
  };

  const toggleTag = (tag: FeedbackTag) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((x) => x !== tag) : prev.length < 5 ? [...prev, tag] : prev,
    );
  };

  const handleSubmit = () => {
    if (rating === null) return;
    const entry = createFeedbackEntry({
      rating,
      tags,
      note,
      routeId: includeRouteStop ? activeRouteId : null,
      stopName: includeRouteStop ? currentStopName : null,
    });
    setEntries(saveFeedbackEntry(entry));
    setSubmitted(true);
  };

  const summary = buildFeedbackSummary(entries);
  const routeOptions = Object.values(routes);

  const panelClass = highContrast
    ? 'bg-black text-[#FFE033] border-[#FFE033]'
    : 'bg-white text-[#212529] border-[#E9ECEF]';
  const chipActive = highContrast
    ? 'bg-[#FFE033] text-black border-[#FFE033]'
    : 'bg-[#3B5BDB] text-white border-[#3B5BDB]';
  const chipIdle = highContrast
    ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]/50'
    : 'bg-white text-[#495057] border-[#CED4DA]';

  return (
    <>
      {/* Floating launcher */}
      <button
        type="button"
        data-testid="feedback-launcher-btn"
        onClick={() => {
          resetForm();
          setOpen(true);
        }}
        aria-label={t.feedbackLauncher}
        className={`fixed bottom-4 right-4 z-40 min-h-[48px] px-4 py-3 rounded-full font-extrabold text-xs flex items-center gap-2 shadow-lg cursor-pointer transition-colors ${
          highContrast ? 'bg-[#FFE033] text-black' : 'bg-[#212529] text-white hover:bg-[#343A40]'
        }`}
      >
        <MessageSquareHeart className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">{t.feedbackLauncher}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.feedbackTitle}
          data-testid="feedback-modal"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            className={`w-full max-w-md rounded-2xl border shadow-xl max-h-[85vh] overflow-y-auto ${panelClass}`}
          >
            <div
              className={`px-4 py-3.5 flex items-center justify-between sticky top-0 ${
                highContrast ? 'bg-black border-b border-[#FFE033]' : 'bg-[#F8F9FA] border-b border-[#E9ECEF]'
              }`}
            >
              <h2 className="font-display text-sm font-extrabold">{t.feedbackTitle}</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.feedbackClose}
                className="w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {submitted ? (
                <div className="space-y-4" data-testid="feedback-summary-view">
                  <div
                    role="status"
                    className={`p-3 rounded-xl border text-xs font-bold ${
                      highContrast
                        ? 'bg-[#121212] border-[#FFE033] text-[#FFE033]'
                        : 'bg-[#EBFBEE] border-[#74B816] text-[#2B8A3E]'
                    }`}
                  >
                    {t.feedbackSavedMsg}
                  </div>

                  {isDriver && (
                    <div className="space-y-4" data-testid="feedback-management-controls">
                      <div className="text-xs space-y-1.5">
                        <p className="font-extrabold">{t.feedbackSummaryTitle}</p>
                        <p>
                          {t.feedbackTotalLabel}: {summary.total}
                          {summary.averageRating !== null && (
                            <>
                              {' · '}
                              {t.feedbackAvgLabel}: {summary.averageRating}/5
                            </>
                          )}
                        </p>
                        <p className="opacity-75">{t.feedbackLocalOnlyNote}</p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => downloadFeedbackFile(entries, 'csv')}
                          aria-label={t.feedbackExportCsv}
                          className={`min-h-[44px] px-4 py-2 rounded-xl font-extrabold text-xs flex items-center gap-2 cursor-pointer ${
                            highContrast ? 'bg-[#FFE033] text-black' : 'bg-[#74B816] text-white'
                          }`}
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.feedbackExportCsv}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadFeedbackFile(entries, 'json')}
                          aria-label={t.feedbackExportJson}
                          className={`min-h-[44px] px-4 py-2 rounded-xl font-extrabold text-xs flex items-center gap-2 border cursor-pointer ${
                            highContrast
                              ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                              : 'bg-white text-[#212529] border-[#CED4DA]'
                          }`}
                        >
                          <FileJson className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.feedbackExportJson}</span>
                        </button>
                      </div>

                      {entries.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            clearFeedbackEntries();
                            setEntries([]);
                            resetForm();
                          }}
                          aria-label={t.feedbackClear}
                          className={`min-h-[44px] px-4 py-2 rounded-xl font-extrabold text-xs flex items-center gap-1.5 border cursor-pointer ${
                            highContrast
                              ? 'bg-black text-[#FFE033] border-[#FFE033]'
                              : 'bg-[#FFF5F5] text-[#E03131] border-[#FFA8A8]'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.feedbackClear}</span>
                        </button>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={resetForm}
                    className={`min-h-[44px] px-4 py-2 rounded-xl font-extrabold text-xs cursor-pointer ${
                      highContrast ? 'bg-[#FFE033] text-black' : 'bg-[#3B5BDB] text-white'
                    }`}
                  >
                    {t.feedbackAnother}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Quick star rating */}
                  <div>
                    <p className="text-xs font-extrabold mb-2">{t.feedbackRatingLabel}</p>
                    <div className="flex gap-1.5" role="group" aria-label={t.feedbackRatingLabel}>
                      {([1, 2, 3, 4, 5] as FeedbackRating[]).map((value) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setRating(value)}
                          aria-pressed={rating === value}
                          aria-label={`${t.feedbackRatingLabel}: ${value}/5`}
                          data-testid={`feedback-star-${value}`}
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                            rating !== null && value <= rating ? chipActive : chipIdle
                          }`}
                        >
                          <Star
                            className={`w-5 h-5 ${
                              rating !== null && value <= rating ? 'fill-current' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Optional issue tags */}
                  <div>
                    <p className="text-xs font-extrabold mb-2">{t.feedbackTagsLabel}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {TAG_KEYS.map((tag) => {
                        const active = tags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => toggleTag(tag)}
                            aria-pressed={active}
                            className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                              active ? chipActive : chipIdle
                            }`}
                          >
                            {t[`feedbackTag_${tag}` as keyof typeof t]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Optional route/stop context */}
                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeRouteStop}
                      onChange={(e) => setIncludeRouteStop(e.target.checked)}
                      className="w-4 h-4"
                    />
                    <span>
                      {t.feedbackAttachRouteLabel}: {routes[activeRouteId]?.name[language]} —{' '}
                      {currentStopName}
                    </span>
                  </label>

                  {/* Optional short note */}
                  <div>
                    <p className="text-xs font-extrabold mb-2">{t.feedbackNoteLabel}</p>
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value.slice(0, FEEDBACK_NOTE_MAX_LENGTH))}
                      placeholder={t.feedbackNotePlaceholder}
                      aria-label={t.feedbackNoteLabel}
                      rows={3}
                      maxLength={FEEDBACK_NOTE_MAX_LENGTH}
                      data-testid="feedback-note-input"
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-medium resize-none ${
                        highContrast
                          ? 'bg-[#121212] text-[#FFE033] border-[#FFE033]'
                          : 'bg-white text-[#212529] border-[#CED4DA]'
                      }`}
                    />
                    <p className="text-[10px] opacity-70 mt-1">
                      {note.length}/{FEEDBACK_NOTE_MAX_LENGTH} · {t.feedbackPrivacyNote}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={rating === null}
                    data-testid="feedback-submit-btn"
                    aria-label={t.feedbackSubmit}
                    className={`w-full min-h-[48px] px-4 py-3 rounded-xl font-extrabold text-sm cursor-pointer ${
                      rating === null
                        ? highContrast
                          ? 'bg-[#121212] text-[#FFE033]/40 border border-[#FFE033]/30'
                          : 'bg-[#E9ECEF] text-[#ADB5BD]'
                        : highContrast
                          ? 'bg-[#FFE033] text-black'
                          : 'bg-[#74B816] text-white'
                    }`}
                  >
                    {t.feedbackSubmit}
                  </button>
                </div>
              )}

              {/* Tester-side management preview: driver mode only */}
              {isDriver && entries.length > 0 && !submitted && (
                <div className="pt-3 border-t border-[#E9ECEF] text-xs space-y-1.5">
                  <p className="font-extrabold">
                    {t.feedbackSummaryTitle}: {summary.total}
                    {summary.averageRating !== null && <> · {summary.averageRating}/5 ★</>}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => downloadFeedbackFile(entries, 'csv')}
                      className="underline font-bold cursor-pointer"
                    >
                      {t.feedbackExportCsv}
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadFeedbackFile(entries, 'json')}
                      className="underline font-bold cursor-pointer"
                    >
                      {t.feedbackExportJson}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
