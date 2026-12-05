import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  BelgradeCalendarDate,
  SeasonalHeaderHolidayId,
  SeasonalLanguageCode,
  getHolidaysForLanguage,
  getPrimaryDateForHoliday,
  isSeasonalHolidayLiveEnabled,
  parseIsoCalendarDate,
} from '../lib/seasonalHeaderGreeting';
import { formatIsoCalendarDate } from '../lib/seasonalHolidayDates';

export interface DevSeasonalPreviewDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  language: string;
  onSelectLanguage: (lang: SeasonalLanguageCode) => void;
  selectedHolidayId: SeasonalHeaderHolidayId | null;
  onSelectHolidayId: (id: SeasonalHeaderHolidayId | null) => void;
  simulatedDateIso: string;
  onChangeSimulatedDateIso: (iso: string) => void;
  onReplay: () => void;
  onResetSession: () => void;
}

const LANGUAGES: { code: SeasonalLanguageCode; label: string }[] = [
  { code: 'sr', label: 'SR' },
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
  { code: 'de', label: 'DE' },
  { code: 'ru', label: 'RU' },
  { code: 'zh', label: 'ZH' },
];

const PILOT_2027_QUICK_DATES: { label: string; iso: string; lang?: SeasonalLanguageCode }[] = [
  { label: 'Halloween', iso: '2027-10-31' },
  { label: 'SR Božić', iso: '2027-01-07', lang: 'sr' },
  { label: 'SR Vaskrs', iso: '2027-05-02', lang: 'sr' },
  { label: 'W. Easter', iso: '2027-03-28', lang: 'en' },
  { label: 'Thanksgiving', iso: '2027-11-25', lang: 'en' },
  { label: 'ZH 春节', iso: '2027-02-06', lang: 'zh' },
  { label: 'Ordinary', iso: '2027-07-15' },
];

/**
 * Strictly development-only seasonal header preview panel.
 * Rendered only when import.meta.env.DEV is true and explicitly opened via ?seasonalPreview=1
 * or Ctrl+Shift+H. Never exposed to visitors or included in production bundles.
 */
export const DevSeasonalPreviewDrawer: React.FC<DevSeasonalPreviewDrawerProps> = ({
  isOpen,
  onClose,
  language,
  onSelectLanguage,
  selectedHolidayId,
  onSelectHolidayId,
  simulatedDateIso,
  onChangeSimulatedDateIso,
  onReplay,
  onResetSession,
}) => {
  if (!import.meta.env?.DEV || !isOpen) return null;

  const langHolidays = getHolidaysForLanguage(language);
  const parsedDate: BelgradeCalendarDate | null = parseIsoCalendarDate(simulatedDateIso);
  const previewYear = parsedDate?.year || 2027;

  return (
    <aside
      data-testid="dev-seasonal-preview-drawer"
      aria-label="Development Seasonal Greeting Preview"
      className="fixed left-3 right-3 bottom-24 z-[85] max-w-[390px] mx-auto rounded-xl border border-[#23251E]/20 bg-[#FAF9F5]/95 backdrop-blur-md shadow-xl p-3 text-[#23251E]"
    >
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-[#E7E4DB]">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#800020] font-semibold">
            DEV Seasonal Preview
          </p>
          <p className="text-[11px] text-[#5C5E54]">
            Live gate: Halloween only · Preview unlocks all 28 occasions
          </p>
        </div>
        <button
          type="button"
          data-testid="dev-seasonal-close"
          onClick={onClose}
          aria-label="Close dev seasonal preview"
          className="w-7 h-7 rounded-md flex items-center justify-center text-[#5C5E54] hover:text-[#23251E] hover:bg-[#ECEAE2]"
        >
          <X size={15} />
        </button>
      </div>

      {/* 1. Language Selector */}
      <div className="mb-2.5">
        <span className="block text-[10px] font-mono uppercase tracking-[0.12em] text-[#5C5E54] mb-1">
          Language
        </span>
        <div className="grid grid-cols-6 gap-1">
          {LANGUAGES.map((item) => {
            const active = item.code === language;
            return (
              <button
                key={item.code}
                type="button"
                data-testid={`dev-seasonal-lang-${item.code}`}
                onClick={() => {
                  onSelectLanguage(item.code);
                  onSelectHolidayId(null);
                  onReplay();
                }}
                className={`py-1 rounded text-[11px] font-mono font-semibold transition-colors ${
                  active
                    ? 'bg-[#800020] text-[#FAF9F5]'
                    : 'bg-[#F0EEE6] text-[#23251E] hover:bg-[#E5E2D7]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Holiday Selector for Active Language */}
      <div className="mb-2.5">
        <label
          htmlFor="dev-seasonal-holiday-select"
          className="block text-[10px] font-mono uppercase tracking-[0.12em] text-[#5C5E54] mb-1"
        >
          Occasion ({String(language).toUpperCase()})
        </label>
        <select
          id="dev-seasonal-holiday-select"
          data-testid="dev-seasonal-holiday-select"
          value={selectedHolidayId || ''}
          onChange={(e) => {
            const nextId = (e.target.value || null) as SeasonalHeaderHolidayId | null;
            onSelectHolidayId(nextId);
            if (nextId) {
              const def = langHolidays.find((h) => h.id === nextId);
              if (def) {
                const primary = getPrimaryDateForHoliday(def, previewYear);
                if (primary) onChangeSimulatedDateIso(formatIsoCalendarDate(primary));
              }
            }
            onReplay();
          }}
          className="w-full rounded-md border border-[#D8D4C7] bg-white px-2.5 py-1.5 text-[12px] text-[#23251E]"
        >
          <option value="">Auto by simulated Belgrade date</option>
          {langHolidays.map((entry) => {
            const liveBadge = isSeasonalHolidayLiveEnabled(entry.id) ? ' [LIVE]' : ' [PREVIEW]';
            return (
              <option key={`${entry.language}:${entry.id}`} value={entry.id}>
                {entry.occasionName} ({entry.dateRuleLabel}){liveBadge}
              </option>
            );
          })}
        </select>
      </div>

      {/* 3. Simulated Europe/Belgrade Date & Replay Controls */}
      <div className="flex items-end gap-2 mb-2">
        <div className="flex-1">
          <label
            htmlFor="dev-seasonal-date-input"
            className="block text-[10px] font-mono uppercase tracking-[0.12em] text-[#5C5E54] mb-1"
          >
            Simulated Date (Belgrade)
          </label>
          <input
            id="dev-seasonal-date-input"
            data-testid="dev-seasonal-date-input"
            type="date"
            value={simulatedDateIso}
            onChange={(e) => {
              onSelectHolidayId(null);
              onChangeSimulatedDateIso(e.target.value);
              onReplay();
            }}
            className="w-full rounded-md border border-[#D8D4C7] bg-white px-2 py-1 text-[12px] font-mono text-[#23251E]"
          />
        </div>

        <button
          type="button"
          data-testid="dev-seasonal-replay"
          onClick={onReplay}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#800020] px-3 py-1.5 text-[12px] font-medium text-[#FAF9F5] hover:bg-[#6A001A] cursor-pointer"
        >
          <RotateCcw size={13} />
          <span>Replay</span>
        </button>
      </div>

      {/* Quick 2027 Serbia Pilot Dates */}
      <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-[#E7E4DB]">
        {PILOT_2027_QUICK_DATES.map((preset) => (
          <button
            key={preset.label}
            type="button"
            onClick={() => {
              if (preset.lang) onSelectLanguage(preset.lang);
              onSelectHolidayId(null);
              onChangeSimulatedDateIso(preset.iso);
              onReplay();
            }}
            className="px-1.5 py-0.5 rounded bg-[#F0EEE6] hover:bg-[#E4E0D4] text-[10px] font-mono text-[#23251E]"
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          onClick={onResetSession}
          className="ml-auto px-1.5 py-0.5 rounded border border-[#D8D4C7] text-[10px] font-mono text-[#5C5E54] hover:text-[#23251E]"
        >
          Reset session
        </button>
      </div>
    </aside>
  );
};

export default DevSeasonalPreviewDrawer;
