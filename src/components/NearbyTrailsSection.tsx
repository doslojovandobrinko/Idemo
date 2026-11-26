/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ExternalLink, Compass, ShieldCheck, Info } from 'lucide-react';
import { NearbyTrailEntry, TRAILS_FALLBACK_URL } from '../data/nearbyTrails';

interface NearbyTrailsSectionProps {
  trails: NearbyTrailEntry[];
  language: string;
  recommendationTitle: string;
  onInquireGuide?: (trailTitle: string) => void;
  triggerHaptic?: (pattern?: number | number[]) => void;
}

const UI_STRINGS: Record<string, {
  section_title: string;
  section_subtitle: string;
  view_original: string;
  view_all_fallback: string;
  internet_advisory: string;
  inquire_guide: string;
  inquire_guide_sub: string;
  attribution: string;
  activity_hiking: string;
  activity_walking: string;
  activity_cycling: string;
  diff_easy: string;
  diff_moderate: string;
  diff_challenging: string;
}> = {
  en: {
    section_title: 'EXPLORE NEARBY TRAILS',
    section_subtitle: 'Curated outdoor trail connections with verified route maps',
    view_original: 'View Original Trail',
    view_all_fallback: 'View All Green Trails',
    internet_advisory: 'Opens live route map on Yettel Green Trails (internet connection required)',
    inquire_guide: 'Inquire About a Local Guide',
    inquire_guide_sub: 'Subject to local licensed partner availability',
    attribution: 'External route maps and mountain safety data provided by Yettel Green Trails in collaboration with the Mountain Rescue Service of Serbia (GSS).',
    activity_hiking: 'Hiking',
    activity_walking: 'Walking',
    activity_cycling: 'Cycling',
    diff_easy: 'Easy',
    diff_moderate: 'Moderate',
    diff_challenging: 'Challenging',
  },
  sr: {
    section_title: 'OBILAZAK OKOLNIH STAZA',
    section_subtitle: 'Odabrane staze u prirodi sa verifikovanim mapama ruta',
    view_original: 'Otvori originalnu stazu',
    view_all_fallback: 'Sve Zelene staze',
    internet_advisory: 'Otvara mapu uživo na Yettel Zelenim stazama (potrebna internet veza)',
    inquire_guide: 'Raspitaj se za lokalnog vodiča',
    inquire_guide_sub: 'U zavisnosti od dostupnosti licenciranih partnera',
    attribution: 'Mape spoljnih ruta i bezbednosni podaci: Yettel Zelene staze u saradnji sa Gorskom službom spasavanja Srbije (GSS).',
    activity_hiking: 'Planinarenje',
    activity_walking: 'Pešačenje',
    activity_cycling: 'Biciklizam',
    diff_easy: 'Laka',
    diff_moderate: 'Srednja',
    diff_challenging: 'Zahtevna',
  },
  de: {
    section_title: 'WANDERWEGE IN DER NÄHE',
    section_subtitle: 'Kuratierte Naturpfade mit verifizierten Routenkarten',
    view_original: 'Originalroute ansehen',
    view_all_fallback: 'Alle Routen anzeigen',
    internet_advisory: 'Öffnet die Live-Karte auf Yettel Green Trails (Internetverbindung erforderlich)',
    inquire_guide: 'Lokalen Bergführer anfragen',
    inquire_guide_sub: 'Vorbehaltlich Verfügbarkeit lizenzierter Partner',
    attribution: 'Externe Routenkarten und Bergsicherheitsdaten bereitgestellt von Yettel Green Trails in Zusammenarbeit mit dem Bergrettungsdienst Serbiens (GSS).',
    activity_hiking: 'Bergwandern',
    activity_walking: 'Spaziergang',
    activity_cycling: 'Radfahren',
    diff_easy: 'Leicht',
    diff_moderate: 'Mittel',
    diff_challenging: 'Anspruchsvoll',
  },
  es: {
    section_title: 'RUTAS Y SENDEROS CERCANOS',
    section_subtitle: 'Senderos naturales seleccionados con mapas verificados',
    view_original: 'Ver sendero original',
    view_all_fallback: 'Ver todas las rutas',
    internet_advisory: 'Abre el mapa en vivo en Yettel Green Trails (se requiere conexión a internet)',
    inquire_guide: 'Consultar por un guía local',
    inquire_guide_sub: 'Sujeto a la disponibilidad de colaboradores verificados',
    attribution: 'Mapas externos y datos de seguridad proporcionados por Yettel Green Trails en colaboración con el Servicio de Rescate de Montaña de Serbia (GSS).',
    activity_hiking: 'Senderismo',
    activity_walking: 'Caminata',
    activity_cycling: 'Ciclismo',
    diff_easy: 'Fácil',
    diff_moderate: 'Moderada',
    diff_challenging: 'Desafiante',
  },
  ru: {
    section_title: 'БЛИЖАЙШИЕ МАРШРУТЫ',
    section_subtitle: 'Отобранные природные маршруты с проверенными картами',
    view_original: 'Открыть оригинальный маршрут',
    view_all_fallback: 'Все Зелёные тропы',
    internet_advisory: 'Открывает интерактивную карту на Yettel Green Trails (требуется подключение)',
    inquire_guide: 'Запросить местного гида',
    inquire_guide_sub: 'В зависимости от доступности лицензированных партнеров',
    attribution: 'Внешние карты маршрутов предоставлены Yettel Green Trails совместно с Горной спасательной службой Сербии (GSS).',
    activity_hiking: 'Горный поход',
    activity_walking: 'Пешая прогулка',
    activity_cycling: 'Веломаршрут',
    diff_easy: 'Легкий',
    diff_moderate: 'Средний',
    diff_challenging: 'Сложный',
  },
  zh: {
    section_title: '探索周边步道',
    section_subtitle: '精选自然探索步道及官方认证路线图',
    view_original: '查看原始步道',
    view_all_fallback: '浏览全部绿色步道',
    internet_advisory: '在 Yettel 绿色步道中打开实时地图（需要网络连接）',
    inquire_guide: '咨询当地向导',
    inquire_guide_sub: '视当地持证认证向导档期而定',
    attribution: '外部路线地图及山地安全数据由 Yettel 绿色步道与塞尔维亚山地救援队（GSS）联合提供。',
    activity_hiking: '山地徒步',
    activity_walking: '徒步漫步',
    activity_cycling: '骑行路线',
    diff_easy: '轻松',
    diff_moderate: '适中',
    diff_challenging: '具有挑战性',
  },
};

export const NearbyTrailsSection: React.FC<NearbyTrailsSectionProps> = ({
  trails,
  language,
  recommendationTitle,
  onInquireGuide,
  triggerHaptic,
}) => {
  if (!trails || trails.length === 0) return null;

  const t = UI_STRINGS[language] || UI_STRINGS.en;

  const getActivityLabel = (type: string) => {
    switch (type) {
      case 'hiking':
        return `🥾 ${t.activity_hiking}`;
      case 'walking':
        return `🚶 ${t.activity_walking}`;
      case 'cycling':
        return `🚴 ${t.activity_cycling}`;
      default:
        return type;
    }
  };

  const getDifficultyLabel = (diff: string) => {
    switch (diff) {
      case 'easy':
        return t.diff_easy;
      case 'moderate':
        return t.diff_moderate;
      case 'challenging':
        return t.diff_challenging;
      default:
        return diff;
    }
  };

  const getLocalized = (textObj: Record<string, string>) => {
    return textObj[language] || textObj.en || '';
  };

  return (
    <div className="space-y-4 py-1.5">
      {/* Intro Note */}
      <p className="text-[11px] text-[#6C6A5D] leading-relaxed font-medium">
        {t.section_subtitle}
      </p>

      {/* Trail Cards List */}
      <div className="space-y-3.5">
        {trails.map((trail) => {
          const trailTitle = getLocalized(trail.title as unknown as Record<string, string>);
          const trailIntro = getLocalized(trail.curatorIntro as unknown as Record<string, string>);

          return (
            <div
              key={trail.trailId}
              className="p-4 bg-white border border-[#E5E3DB] rounded-3xl space-y-3 shadow-[0_2px_8px_rgba(35,37,30,0.03)]"
            >
              {/* Badges Header */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-mono tracking-wider font-extrabold uppercase bg-accent-teal/10 text-accent-teal px-2 py-0.5 rounded-md leading-none">
                  {getActivityLabel(trail.activityType)}
                </span>
                <span className="text-[10px] font-mono tracking-wider font-bold uppercase bg-[#EAE8DF]/80 text-[#5C5A4D] px-2 py-0.5 rounded-md leading-none">
                  {getDifficultyLabel(trail.difficulty)}
                </span>
              </div>

              {/* Title & Editorial Intro */}
              <div className="space-y-1">
                <h4 className="text-[14px] font-serif font-black text-brand-charcoal leading-snug">
                  {trailTitle}
                </h4>
                <p className="text-[11.5px] text-[#5C5A4D] leading-relaxed font-sans">
                  {trailIntro}
                </p>
              </div>

              {/* Primary Action: View Original Trail */}
              <div className="space-y-1 pt-0.5">
                <a
                  href={trail.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => triggerHaptic?.(10)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-brand-pearl hover:bg-[#EDE9DE] border border-[#DDDCCF] text-brand-charcoal text-[11px] font-bold tracking-wide flex items-center justify-between transition-all active:scale-[0.99] group cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Compass size={14} className="text-accent-teal" />
                    <span>{t.view_original}</span>
                  </span>
                  <ExternalLink size={13} className="text-brand-charcoal/40 group-hover:text-brand-charcoal transition-colors" />
                </a>

                {/* Internet Advisory */}
                <p className="text-[9.5px] text-[#8C8A7D] flex items-center gap-1 px-1">
                  <Info size={10} className="shrink-0" />
                  <span>{t.internet_advisory}</span>
                </p>
              </div>

              {/* Secondary Action: Inquire About Local Guide (where eligible) */}
              {trail.guideEligible && onInquireGuide && (
                <div className="pt-1 border-t border-[#F0EEE6]">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic?.(12);
                      onInquireGuide(trailTitle);
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FAF9F5] border border-dashed border-[#800020]/30 text-[#800020] text-[11px] font-bold tracking-wide flex items-center justify-between transition-all active:scale-[0.99] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck size={14} className="text-[#800020]" />
                      <span className="text-left leading-tight">{t.inquire_guide}</span>
                    </span>
                    <span className="text-[9.5px] font-mono text-[#8C8A7D] shrink-0">
                      →
                    </span>
                  </button>
                  <p className="text-[9px] text-[#8C8A7D] px-1 pt-1 italic">
                    {t.inquire_guide_sub}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Directory Fallback Link */}
      <div className="pt-1">
        <a
          href={TRAILS_FALLBACK_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => triggerHaptic?.(8)}
          className="text-[10.5px] text-[#5C5A4D] hover:text-brand-charcoal underline underline-offset-4 flex items-center gap-1.5 transition-colors font-medium cursor-pointer"
        >
          <span>{t.view_all_fallback}</span>
          <ExternalLink size={11} className="opacity-60" />
        </a>
      </div>

      {/* Mandatory Attribution Notice */}
      <div className="pt-2 border-t border-[#EAE8DF]">
        <p className="text-[9.5px] text-[#8C8A7D] leading-relaxed italic">
          {t.attribution}
        </p>
      </div>
    </div>
  );
};
