/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  Sun,
  Cloud,
  CloudRain,
  Snowflake,
  AlertTriangle,
  Waves,
  Wind,
  Droplets,
  Home,
  ChevronRight,
  Info,
} from 'lucide-react';
import type { Recommendation } from '../types';
import {
  EvaluatedWeatherAdvisory,
  isOutdoorRecommendation,
  loadRecommendationWeatherAdvisory,
  selectIndoorAlternatives,
} from '../lib/weatherAdvisoryService';

interface WeatherAdvisoryCardProps {
  recommendation: Recommendation;
  allRecommendations: Recommendation[];
  language: string;
  lowSignalMode?: boolean;
  targetDate?: string | null;
  onSelectRec?: (recId: string) => void;
}

const UI_LABELS: Record<
  string,
  {
    sectionEyebrow: string;
    riverStatusLabel: string;
    riverHigh: string;
    riverElevated: string;
    riverNormal: string;
    indoorTitle: string;
    indoorSubtitle: string;
    windUnit: string;
    rainLabel: string;
    plannedDatePrefix: string;
    openIndoor: string;
  }
> = {
  en: {
    sectionEyebrow: 'LIVE WEATHER',
    riverStatusLabel: 'River Flow',
    riverHigh: 'High Flow',
    riverElevated: 'Elevated',
    riverNormal: 'Normal',
    indoorTitle: 'Indoor Alternatives Nearby',
    indoorSubtitle: 'Curated shelters if outdoor weather turns rough',
    windUnit: 'km/h gusts',
    rainLabel: 'rain',
    plannedDatePrefix: 'Forecast',
    openIndoor: 'Explore',
  },
  sr: {
    sectionEyebrow: 'VREME UŽIVO',
    riverStatusLabel: 'Protok reke',
    riverHigh: 'Visok protok',
    riverElevated: 'Povišen',
    riverNormal: 'Normalan',
    indoorTitle: 'Zatvorene alternative u blizini',
    indoorSubtitle: 'Odabrani zatvoreni sadržaji za loše vreme',
    windUnit: 'km/h udari',
    rainLabel: 'kiša',
    plannedDatePrefix: 'Prognoza',
    openIndoor: 'Pogledaj',
  },
  es: {
    sectionEyebrow: 'CLIMA EN VIVO',
    riverStatusLabel: 'Caudal del río',
    riverHigh: 'Caudal alto',
    riverElevated: 'Elevado',
    riverNormal: 'Normal',
    indoorTitle: 'Alternativas en interior cercanas',
    indoorSubtitle: 'Planes bajo techo recomendados por mal clima',
    windUnit: 'km/h rachas',
    rainLabel: 'lluvia',
    plannedDatePrefix: 'Pronóstico',
    openIndoor: 'Ver',
  },
  de: {
    sectionEyebrow: 'WETTER LIVE',
    riverStatusLabel: 'Flussabfluss',
    riverHigh: 'Hochwasser',
    riverElevated: 'Erhöht',
    riverNormal: 'Normal',
    indoorTitle: 'Indoor-Alternativen in der Nähe',
    indoorSubtitle: 'Kuratierte Innenziele bei unbeständigem Wetter',
    windUnit: 'km/h Böen',
    rainLabel: 'Regen',
    plannedDatePrefix: 'Prognose',
    openIndoor: 'Ansehen',
  },
  ru: {
    sectionEyebrow: 'ПОГОДА СЕЙЧАС',
    riverStatusLabel: 'Уровень реки',
    riverHigh: 'Высокий сток',
    riverElevated: 'Повышенный',
    riverNormal: 'Нормальный',
    indoorTitle: 'Варианты в помещении рядом',
    indoorSubtitle: 'Подобранные места на случай непогоды',
    windUnit: 'км/ч порывы',
    rainLabel: 'дождь',
    plannedDatePrefix: 'Прогноз',
    openIndoor: 'Открыть',
  },
  zh: {
    sectionEyebrow: '实时天气',
    riverStatusLabel: '河流水情',
    riverHigh: '高流量',
    riverElevated: '偏高',
    riverNormal: '正常',
    indoorTitle: '附近精选室内替代方案',
    indoorSubtitle: '户外天气欠佳时的理想室内去处',
    windUnit: 'km/h 阵风',
    rainLabel: '降水',
    plannedDatePrefix: '预报',
    openIndoor: '查看',
  },
};

function getLocalizedTitle(rec: Recommendation, language: string): string {
  const lang = String(language || 'en').toLowerCase();
  const translated = (rec as any)?.translations?.[lang]?.title;
  if (typeof translated === 'string' && translated.trim()) return translated;
  if (lang === 'sr' && (rec as any).titleSr) return (rec as any).titleSr;
  return rec.title;
}

function WeatherIcon({
  category,
  severity,
  size = 18,
}: {
  category: EvaluatedWeatherAdvisory['weatherCategory'];
  severity: EvaluatedWeatherAdvisory['severity'];
  size?: number;
}) {
  if (severity === 'warning') {
    return <AlertTriangle size={size} className="text-[#800020] shrink-0" />;
  }
  switch (category) {
    case 'Rainy':
      return <CloudRain size={size} className="text-[#9A6B16] shrink-0" />;
    case 'Snowy':
      return <Snowflake size={size} className="text-[#1F7A6E] shrink-0" />;
    case 'Cloudy':
      return <Cloud size={size} className="text-[#5C5A4D] shrink-0" />;
    default:
      return <Sun size={size} className="text-[#B8860B] shrink-0" />;
  }
}

export const WeatherAdvisoryCard: React.FC<WeatherAdvisoryCardProps> = ({
  recommendation,
  allRecommendations,
  language,
  lowSignalMode = false,
  targetDate = null,
  onSelectRec,
}) => {
  const [advisory, setAdvisory] = useState<EvaluatedWeatherAdvisory | null>(null);
  const langKey = String(language || 'en').toLowerCase();
  const labels = UI_LABELS[langKey] || UI_LABELS.en;

  useEffect(() => {
    let active = true;
    setAdvisory(null);

    loadRecommendationWeatherAdvisory(recommendation, {
      targetDate,
      language: langKey,
      lowSignalMode,
    }).then((result) => {
      if (active) {
        setAdvisory(result);
      }
    });

    return () => {
      active = false;
    };
  }, [
    recommendation.id,
    recommendation.coordinates?.lat,
    recommendation.coordinates?.lng,
    targetDate,
    langKey,
    lowSignalMode,
  ]);

  const indoorAlternatives = useMemo(() => {
    if (!advisory || !advisory.shouldSuggestIndoors) return [];
    return selectIndoorAlternatives(recommendation, allRecommendations, 3);
  }, [advisory, recommendation, allRecommendations]);

  // Fail-silent: when offline, low-signal, or unavailable, render nothing cleanly
  if (!advisory) return null;

  const isWarning = advisory.severity === 'warning';
  const isAdvisory = advisory.severity === 'advisory';

  const containerStyle = isWarning
    ? 'bg-[#FDF6F6] border-[#800020]/35'
    : isAdvisory
      ? 'bg-[#FCF8EE] border-[#C5A059]/55'
      : 'bg-[#FAF9F5] border-[#E5E2D9]';

  const badgeStyle = isWarning
    ? 'bg-[#800020] text-white'
    : isAdvisory
      ? 'bg-[#9A6B16] text-white'
      : 'bg-[#1F7A6E]/12 text-[#1F7A6E] border border-[#1F7A6E]/25';

  const riverPillStyle =
    advisory.riverStatus === 'high'
      ? 'bg-[#800020]/10 text-[#800020] border-[#800020]/30'
      : advisory.riverStatus === 'elevated'
        ? 'bg-[#C5A059]/20 text-[#7A520B] border-[#C5A059]/45'
        : 'bg-[#1F7A6E]/10 text-[#1F7A6E] border-[#1F7A6E]/25';

  const riverStatusText =
    advisory.riverStatus === 'high'
      ? labels.riverHigh
      : advisory.riverStatus === 'elevated'
        ? labels.riverElevated
        : labels.riverNormal;

  return (
    <section
      data-testid="weather-advisory-card"
      data-severity={advisory.severity}
      data-river-status={advisory.riverStatus || 'none'}
      className={`rounded-2xl border p-4 space-y-3 transition-colors ${containerStyle}`}
    >
      {/* Row 1: Icon + Eyebrow on left, Temperature & Condition pill on right */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <WeatherIcon category={advisory.weatherCategory} severity={advisory.severity} size={17} />
          <p className="text-[9.5px] font-mono font-black uppercase tracking-[0.16em] text-[#5C5A4D] truncate">
            {advisory.isTargetDateForecast
              ? `${labels.plannedDatePrefix} ${advisory.targetDate}`
              : labels.sectionEyebrow}
          </p>
        </div>

        <span
          data-testid="weather-advisory-temp"
          className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-lg text-[11.5px] font-mono font-bold whitespace-nowrap ${badgeStyle}`}
        >
          {advisory.tempC}°C · {advisory.conditionLabel}
        </span>
      </div>

      {/* Row 2: Full-width Editorial Headline */}
      <h4
        data-testid="weather-advisory-headline"
        className={`font-serif text-[16px] font-bold leading-snug ${
          isWarning ? 'text-[#800020]' : 'text-[#1E2E20]'
        }`}
      >
        {advisory.headline}
      </h4>

      {/* Concise Meteorological & River Metrics */}
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11.5px] font-sans text-[#4A4940]">
        <span className="inline-flex items-center gap-1">
          <Wind size={13} className="text-[#6C6A5D]" />
          {advisory.windGustsKmh} {labels.windUnit}
        </span>
        {(advisory.precipitationMm > 0 || advisory.precipitationProbPct >= 25) && (
          <span className="inline-flex items-center gap-1">
            <Droplets size={13} className="text-[#1F7A6E]" />
            {advisory.precipitationMm > 0
              ? `${advisory.precipitationMm} mm`
              : `${advisory.precipitationProbPct}%`}{' '}
            {labels.rainLabel}
          </span>
        )}
        {advisory.isWaterActivity && advisory.riverStatus && (
          <span
            data-testid="weather-river-pill"
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${riverPillStyle}`}
          >
            <Waves size={12} />
            {labels.riverStatusLabel}: {riverStatusText}
          </span>
        )}
      </div>

      {/* Guidance & River/Water Note */}
      <p
        data-testid="weather-advisory-guidance"
        className="text-[13px] font-sans leading-relaxed text-[#2D3025]"
      >
        {advisory.guidance}
      </p>

      {advisory.isWaterActivity &&
        advisory.riverStatus &&
        advisory.riverStatus !== 'normal' &&
        advisory.riverNote &&
        advisory.riverNote !== advisory.guidance && (
          <div
            data-testid="weather-river-note"
            className="flex items-start gap-2 rounded-xl bg-white/75 border border-[#E2DFD5] px-3 py-2 text-[12px] text-[#35372D] leading-snug"
          >
            <Waves
              size={14}
              className={`shrink-0 mt-0.5 ${
                advisory.riverStatus === 'high'
                  ? 'text-[#800020]'
                  : 'text-[#9A6B16]'
              }`}
            />
            <span>{advisory.riverNote}</span>
          </div>
        )}

      {/* Curated Indoor Alternatives (shown on outdoor advisory / warning) */}
      {indoorAlternatives.length > 0 && (
        <div
          data-testid="weather-indoor-alternatives"
          className="pt-2.5 border-t border-[#DFDBD0]/90 space-y-2"
        >
          <div className="flex items-center gap-2">
            <Home size={14} className="text-[#800020] shrink-0" />
            <div>
              <p className="text-[12px] font-bold text-[#1E2E20] leading-tight">
                {labels.indoorTitle}
              </p>
              <p className="text-[11px] text-[#5C5A4D] leading-tight mt-0.5">
                {labels.indoorSubtitle}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            {indoorAlternatives.map(({ recommendation: alt, distanceKm, driveMinutes, walkingMinutes }) => {
              const transitTag =
                walkingMinutes !== null
                  ? langKey === 'sr'
                    ? `~${walkingMinutes} min peške`
                    : langKey === 'de'
                      ? `~${walkingMinutes} Min. zu Fuß`
                      : langKey === 'es'
                        ? `~${walkingMinutes} min a pie`
                        : langKey === 'ru'
                          ? `~${walkingMinutes} мин пешком`
                          : langKey === 'zh'
                            ? `步行约 ${walkingMinutes} 分钟`
                            : `~${walkingMinutes} min walk`
                  : langKey === 'sr'
                    ? `~${driveMinutes} min vožnje`
                    : langKey === 'de'
                      ? `~${driveMinutes} Min. Fahrt`
                      : langKey === 'es'
                        ? `~${driveMinutes} min en coche`
                        : langKey === 'ru'
                          ? `~${driveMinutes} мин на авто`
                          : langKey === 'zh'
                            ? `车程约 ${driveMinutes} 分钟`
                            : `~${driveMinutes} min drive`;
              return (
                <button
                  key={alt.id}
                  type="button"
                  data-testid={`indoor-alt-${alt.id}`}
                  onClick={() => onSelectRec?.(alt.id)}
                  className="w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white hover:bg-[#F5F2EA] active:scale-[0.99] border border-[#E3DFD3] text-left transition-all cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-[13.5px] font-bold text-[#1E2E20] truncate">
                      {getLocalizedTitle(alt, langKey)}
                    </p>
                    <p className="text-[11px] font-sans text-[#5C5A4D] truncate">
                      {alt.category} · {transitTag} (~{distanceKm.toFixed(1)} km)
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold uppercase tracking-wider text-[#800020] shrink-0">
                    {labels.openIndoor}
                    <ChevronRight size={14} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Restrained Informational Disclaimer */}
      <p className="flex items-start gap-1.5 text-[10.5px] text-[#6E6C60] leading-snug pt-0.5">
        <Info size={12} className="shrink-0 mt-0.5 text-[#8C8A7D]" />
        <span>{advisory.disclaimer}</span>
      </p>
    </section>
  );
};

interface PlannerWeatherBadgeProps {
  item: Recommendation & { scheduledDate?: string };
  allRecommendations: Recommendation[];
  language: string;
  lowSignalMode?: boolean;
  onSelectRec?: (recId: string) => void;
}

/**
 * Compact date-aware weather & river badge rendered below outdoor/water Planner items.
 * Surfaces warnings/advisories for the planned date (up to 14 days ahead) and offers
 * a quick 1-tap indoor alternative when weather is unfavorable.
 */
export const PlannerWeatherBadge: React.FC<PlannerWeatherBadgeProps> = ({
  item,
  allRecommendations,
  language,
  lowSignalMode = false,
  onSelectRec,
}) => {
  const [advisory, setAdvisory] = useState<EvaluatedWeatherAdvisory | null>(null);
  const langKey = String(language || 'en').toLowerCase();
  const labels = UI_LABELS[langKey] || UI_LABELS.en;
  const outdoor = isOutdoorRecommendation(item);

  useEffect(() => {
    if (!outdoor) return;
    let active = true;
    loadRecommendationWeatherAdvisory(item, {
      targetDate: item.scheduledDate || null,
      language: langKey,
      lowSignalMode,
    }).then((res) => {
      if (active) setAdvisory(res);
    });
    return () => {
      active = false;
    };
  }, [outdoor, item.id, item.scheduledDate, item.coordinates?.lat, item.coordinates?.lng, langKey, lowSignalMode]);

  const topIndoor = useMemo(() => {
    if (!advisory || !advisory.shouldSuggestIndoors) return null;
    return selectIndoorAlternatives(item, allRecommendations, 1)[0] || null;
  }, [advisory, item, allRecommendations]);

  if (!outdoor || !advisory) return null;

  const isWarning = advisory.severity === 'warning';
  const isAdvisory = advisory.severity === 'advisory';

  // Keep Planner clean: show compact strip for favorable, richer advisory + indoor button on caution/warning
  const stripStyle = isWarning
    ? 'bg-[#FDF6F6] border-[#800020]/35 text-[#800020]'
    : isAdvisory
      ? 'bg-[#FCF8EE] border-[#C5A059]/55 text-[#7A520B]'
      : 'bg-[#FAF9F5] border-[#E5E2D9] text-[#3F4238]';

  return (
    <div
      data-testid={`planner-weather-badge-${item.id}`}
      data-severity={advisory.severity}
      className={`mt-1.5 rounded-xl border px-3 py-2 text-[11.5px] flex flex-col gap-1.5 ${stripStyle}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <WeatherIcon category={advisory.weatherCategory} severity={advisory.severity} size={14} />
          <span className="font-bold truncate">
            {advisory.tempC}°C · {advisory.conditionLabel}
          </span>
          {advisory.isWaterActivity && advisory.riverStatus && advisory.riverStatus !== 'normal' && (
            <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold shrink-0">
              · <Waves size={11} />{' '}
              {advisory.riverStatus === 'high' ? labels.riverHigh : labels.riverElevated}
            </span>
          )}
        </div>
        {(isWarning || isAdvisory) && (
          <span className="text-[10px] font-mono font-black uppercase tracking-wider shrink-0">
            {isWarning ? '!' : 'i'}
          </span>
        )}
      </div>

      {(isWarning || isAdvisory) && (
        <p className="text-[11.5px] leading-snug text-[#2D3025]">{advisory.guidance}</p>
      )}

      {topIndoor && onSelectRec && (
        <button
          type="button"
          onClick={() => onSelectRec(topIndoor.recommendation.id)}
          className="self-start inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg bg-white border border-[#DFDBD0] text-[11px] font-bold text-[#1E2E20] hover:bg-[#F5F2EA] cursor-pointer transition-colors"
        >
          <Home size={12} className="text-[#800020] shrink-0" />
          <span className="truncate max-w-[240px]">
            {labels.indoorTitle}: {getLocalizedTitle(topIndoor.recommendation, langKey)}
          </span>
          <ChevronRight size={12} className="text-[#800020] shrink-0" />
        </button>
      )}
    </div>
  );
};
