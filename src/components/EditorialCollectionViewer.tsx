/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ArrowLeft, CalendarPlus, Check, Clock, Compass, MapPin } from 'lucide-react';
import { EditorialCollection, Recommendation } from '../types';
import {
  getLocalizedCollectionIntroduction,
  getLocalizedCollectionSubtitle,
  getLocalizedCollectionTitle,
  getRecommendationsForCollection,
} from '../lib/editorialCollectionService';
import { getLocalizedValue } from '../lib/utils';
import { getApprovedPrimaryMedia } from '../lib/recommendationMediaService';
import { LazyImage } from './LazyImage';
import { SupportedPlannerLang, normalizePlannerLang } from '../lib/plannerLocalization';

interface EditorialCollectionViewerProps {
  collection: EditorialCollection | null;
  blockedAsUnpublished: boolean;
  isPreviewMode: boolean;
  isLoading: boolean;
  language: string;
  onChangeLanguage: (lang: string) => void;
  allRecommendations: Recommendation[];
  scheduledRecIds: Set<string>;
  onSelectRec: (id: string) => void;
  onAddToPlanner: (rec: Recommendation) => void;
  onOpenExplore: () => void;
}

const LANGUAGES: Array<{ code: SupportedPlannerLang; label: string }> = [
  { code: 'sr', label: 'SR' },
  { code: 'en', label: 'EN' },
  { code: 'es', label: 'ES' },
  { code: 'de', label: 'DE' },
  { code: 'ru', label: 'RU' },
  { code: 'zh', label: 'ZH' },
];

const VIEWER_COPY: Record<
  SupportedPlannerLang,
  {
    eyebrow: string;
    stopPrefix: string;
    openDetails: string;
    addToPlan: string;
    inPlan: string;
    exploreSerbia: string;
    backToExplore: string;
    loading: string;
    unpublishedTitle: string;
    unpublishedBody: string;
    notFoundTitle: string;
    notFoundBody: string;
    previewBanner: string;
    suggestedSequence: string;
    practicalNoteDisclaimer: string;
  }
> = {
  en: {
    eyebrow: 'IDEMO EDITORIAL COLLECTION',
    stopPrefix: 'STOP',
    openDetails: 'View details',
    addToPlan: 'Add to Planner',
    inPlan: 'In Planner',
    exploreSerbia: 'Explore Serbia in IDEMO',
    backToExplore: 'Explore',
    loading: 'Loading collection…',
    unpublishedTitle: 'Collection Pending Verification',
    unpublishedBody:
      'This curated collection is not yet published. Practical details are still being verified before public release.',
    notFoundTitle: 'Collection Not Found',
    notFoundBody: 'We could not find this curated collection. Explore all published Serbia recommendations in IDEMO.',
    previewBanner: 'UNPUBLISHED CANDIDATE PREVIEW — NOT VISIBLE PUBLICLY',
    suggestedSequence: 'Suggested Sequence',
    practicalNoteDisclaimer: 'Opening hours and access may change. Verify on the day of your visit.',
  },
  sr: {
    eyebrow: 'IDEMO UREDNIČKA KOLEKCIJA',
    stopPrefix: 'STANICA',
    openDetails: 'Detalji',
    addToPlan: 'Dodaj u planer',
    inPlan: 'U planeru',
    exploreSerbia: 'Istraži Srbiju u IDEMO',
    backToExplore: 'Istraži',
    loading: 'Učitavanje kolekcije…',
    unpublishedTitle: 'Kolekcija čeka proveru',
    unpublishedBody:
      'Ova kolekcija još nije javno objavljena. Praktične informacije se trenutno proveravaju na terenu.',
    notFoundTitle: 'Kolekcija nije pronađena',
    notFoundBody: 'Tražena kolekcija nije dostupna. Istražite sve objavljene preporuke za Srbiju u IDEMO aplikaciji.',
    previewBanner: 'NEOBJAVLJENI KANDIDAT (PREGLED) — NIJE JAVNO VIDLJIVO',
    suggestedSequence: 'Predloženi redosled',
    practicalNoteDisclaimer: 'Radno vreme i pristup mogu da se promene. Proverite na dan posete.',
  },
  de: {
    eyebrow: 'IDEMO REDAKTIONELLE KOLLEKTION',
    stopPrefix: 'STATION',
    openDetails: 'Details ansehen',
    addToPlan: 'Zum Planer',
    inPlan: 'Im Planer',
    exploreSerbia: 'Serbien in IDEMO entdecken',
    backToExplore: 'Entdecken',
    loading: 'Kollektion wird geladen…',
    unpublishedTitle: 'Kollektion wird noch geprüft',
    unpublishedBody:
      'Diese Kollektion ist noch nicht veröffentlicht. Praktische Angaben werden vor der Freigabe geprüft.',
    notFoundTitle: 'Kollektion nicht gefunden',
    notFoundBody: 'Diese Kollektion wurde nicht gefunden. Entdecken Sie alle veröffentlichten Empfehlungen in IDEMO.',
    previewBanner: 'UNVERÖFFENTLICHTE VORSCHAU — ÖFFENTLICH NICHT SICHTBAR',
    suggestedSequence: 'Empfohlene Reihenfolge',
    practicalNoteDisclaimer: 'Öffnungszeiten und Zugang können sich ändern. Bitte am Besuchstag prüfen.',
  },
  es: {
    eyebrow: 'COLECCIÓN EDITORIAL IDEMO',
    stopPrefix: 'PARADA',
    openDetails: 'Ver detalles',
    addToPlan: 'Añadir al plan',
    inPlan: 'En el plan',
    exploreSerbia: 'Explorar Serbia en IDEMO',
    backToExplore: 'Explorar',
    loading: 'Cargando colección…',
    unpublishedTitle: 'Colección pendiente de verificación',
    unpublishedBody:
      'Esta colección aún no está publicada. Los detalles prácticos están en proceso de verificación.',
    notFoundTitle: 'Colección no encontrada',
    notFoundBody: 'No encontramos esta colección. Explore todas las recomendaciones publicadas de Serbia en IDEMO.',
    previewBanner: 'VISTA PREVIA NO PUBLICADA — NO VISIBLE AL PÚBLICO',
    suggestedSequence: 'Secuencia sugerida',
    practicalNoteDisclaimer: 'Los horarios y el acceso pueden cambiar. Verifique el día de su visita.',
  },
  ru: {
    eyebrow: 'РЕДАКЦИОННАЯ КОЛЛЕКЦИЯ IDEMO',
    stopPrefix: 'ТОЧКА',
    openDetails: 'Подробнее',
    addToPlan: 'В планировщик',
    inPlan: 'В плане',
    exploreSerbia: 'Открыть IDEMO Сербия',
    backToExplore: 'Обзор',
    loading: 'Загрузка коллекции…',
    unpublishedTitle: 'Коллекция ожидает проверки',
    unpublishedBody:
      'Эта коллекция ещё не опубликована. Практические сведения проходят проверку перед публикацией.',
    notFoundTitle: 'Коллекция не найдена',
    notFoundBody: 'Мы не нашли эту коллекцию. Посмотрите все опубликованные рекомендации Сербии в IDEMO.',
    previewBanner: 'ПРЕДПРОСМОТР ЧЕРНОВИКА — НЕ ОПУБЛИКОВАНО ПУБЛИЧНО',
    suggestedSequence: 'Рекомендуемый порядок',
    practicalNoteDisclaimer: 'Часы работы и доступ могут меняться. Уточняйте в день визита.',
  },
  zh: {
    eyebrow: 'IDEMO 编辑精选合集',
    stopPrefix: '第',
    openDetails: '查看详情',
    addToPlan: '加入行程',
    inPlan: '已加入行程',
    exploreSerbia: '在 IDEMO 中探索塞尔维亚',
    backToExplore: '探索',
    loading: '正在加载合集…',
    unpublishedTitle: '合集待核实发布',
    unpublishedBody: '该精选合集尚未公开发布，相关实用信息正在实地核实中。',
    notFoundTitle: '未找到该合集',
    notFoundBody: '未找到对应的精选合集，欢迎在 IDEMO 中浏览塞尔维亚已发布的精选推荐。',
    previewBanner: '未发布候选预览 — 公众不可见',
    suggestedSequence: '建议游览顺序',
    practicalNoteDisclaimer: '开放时间与通行条件可能调整，请于造访当日确认。',
  },
};

export const EditorialCollectionViewer: React.FC<EditorialCollectionViewerProps> = ({
  collection,
  blockedAsUnpublished,
  isPreviewMode,
  isLoading,
  language,
  onChangeLanguage,
  allRecommendations,
  scheduledRecIds,
  onSelectRec,
  onAddToPlanner,
  onOpenExplore,
}) => {
  const safeLang = normalizePlannerLang(language);
  const copy = VIEWER_COPY[safeLang];

  const orderedStops = React.useMemo(() => {
    if (!collection) return [];
    return getRecommendationsForCollection(collection, allRecommendations);
  }, [collection, allRecommendations]);

  const localizedDuration =
    collection?.translations?.[safeLang]?.estimatedDuration || collection?.estimatedDuration || '';
  const localizedScope =
    collection?.translations?.[safeLang]?.geographicScope || collection?.geographicScope || '';

  return (
    <div
      data-testid="editorial-collection-viewer"
      className="flex-1 overflow-y-auto bg-[#FAF9F5] text-[#23251E] pb-28 no-scrollbar"
    >
      {/* Top Bar: Back + 6-language inline switcher */}
      <div className="sticky top-0 z-20 bg-[#FAF9F5]/95 backdrop-blur-md border-b border-[#E5E3DB] px-4 py-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenExplore}
          data-testid="collection-back-explore-btn"
          className="min-h-[44px] px-2.5 -ml-1 flex items-center gap-1.5 text-[13px] font-sans font-semibold text-[#23251E] hover:text-[#800020] cursor-pointer"
        >
          <ArrowLeft size={17} />
          <span>{copy.backToExplore}</span>
        </button>

        <div
          role="group"
          aria-label="Language"
          className="flex items-center gap-1 bg-white border border-[#E5E3DB] rounded-full p-1"
        >
          {LANGUAGES.map((item) => {
            const active = language === item.code;
            return (
              <button
                key={item.code}
                type="button"
                data-testid={`collection-lang-${item.code}`}
                onClick={() => onChangeLanguage(item.code)}
                className={`min-w-[34px] min-h-[34px] px-2 rounded-full text-[11px] font-sans font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#800020] text-white'
                    : 'text-[#5C5E54] hover:text-[#23251E]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="px-6 py-20 text-center text-[14px] font-sans text-[#6C6A5D]">
          {copy.loading}
        </div>
      ) : !collection ? (
        <div className="px-6 py-16 max-w-md mx-auto text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#EFECE4] flex items-center justify-center text-[#800020]">
            <Compass size={22} />
          </div>
          <h1 className="font-serif text-[24px] font-bold text-[#1E2E20] leading-snug">
            {blockedAsUnpublished ? copy.unpublishedTitle : copy.notFoundTitle}
          </h1>
          <p className="text-[14px] font-sans text-[#5C5E54] leading-relaxed">
            {blockedAsUnpublished ? copy.unpublishedBody : copy.notFoundBody}
          </p>
          <button
            type="button"
            onClick={onOpenExplore}
            className="min-h-[48px] px-6 rounded-xl bg-[#800020] hover:bg-[#660019] text-white font-sans font-semibold text-[14px] cursor-pointer"
          >
            {copy.exploreSerbia}
          </button>
        </div>
      ) : (
        <div className="px-5 pt-5 space-y-6 max-w-xl mx-auto">
          {collection.isPublished === false && isPreviewMode && (
            <div
              data-testid="collection-unpublished-preview-banner"
              className="rounded-xl border border-[#C5A059] bg-[#FDF8EC] px-3.5 py-2.5 text-[11px] font-sans font-bold uppercase tracking-wider text-[#6B4E16]"
            >
              {copy.previewBanner}
            </div>
          )}

          {/* Editorial Header */}
          <header className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="w-5 h-[1.5px] bg-[#800020]" />
              <span className="text-[10px] font-sans font-black uppercase tracking-[0.22em] text-[#6C6A5D]">
                {copy.eyebrow}
              </span>
            </div>
            <h1 className="font-serif text-[28px] font-bold text-[#1E2E20] leading-tight">
              {getLocalizedCollectionTitle(collection, safeLang)}
            </h1>
            <p className="text-[15px] font-sans font-medium text-[#5C5E54] leading-snug">
              {getLocalizedCollectionSubtitle(collection, safeLang)}
            </p>
            {(localizedDuration || localizedScope) && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-[12.5px] font-sans font-semibold text-[#1E2E20]">
                {localizedDuration && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock size={14} className="text-[#800020]" />
                    {localizedDuration}
                  </span>
                )}
                {localizedScope && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={14} className="text-[#800020]" />
                    {localizedScope}
                  </span>
                )}
              </div>
            )}
            <p className="text-[14px] font-sans text-[#3C3E36] leading-relaxed pt-1">
              {getLocalizedCollectionIntroduction(collection, safeLang)}
            </p>
          </header>

          {/* Ordered Stops */}
          <section className="space-y-3.5" aria-label={copy.suggestedSequence}>
            <h2 className="text-[11px] font-sans font-black uppercase tracking-[0.22em] text-[#6C6A5D]">
              {copy.suggestedSequence}
            </h2>

            {orderedStops.map((rec, index) => {
              const title = getLocalizedValue(rec, 'title', safeLang) || rec.title;
              const location = getLocalizedValue(rec, 'location', safeLang) || rec.location;
              const shortDesc = getLocalizedValue(rec, 'shortDescription', safeLang) || rec.shortDescription;
              const duration = getLocalizedValue(rec, 'duration', safeLang) || rec.duration;
              const imgUrl = getApprovedPrimaryMedia(String(rec.id), rec.image);
              const isInPlan = scheduledRecIds.has(String(rec.id));
              const stopBadge =
                safeLang === 'zh'
                  ? `${copy.stopPrefix} ${index + 1} 站`
                  : `${copy.stopPrefix} ${index + 1}`;

              return (
                <article
                  key={rec.id}
                  data-testid={`collection-stop-${rec.id}`}
                  className="bg-white border border-[#E5E3DB] rounded-2xl overflow-hidden shadow-[0_2px_10px_rgba(35,37,30,0.04)]"
                >
                  <button
                    type="button"
                    onClick={() => onSelectRec(String(rec.id))}
                    className="w-full text-left cursor-pointer block"
                  >
                    <div className="relative w-full aspect-[16/10] bg-[#EFECE4] overflow-hidden">
                      <LazyImage
                        src={imgUrl}
                        fallbackSrc={rec.image}
                        alt={title}
                        containerClassName="w-full h-full"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-3 left-3 bg-[#1E2E20]/90 text-[#FAF9F5] px-2.5 py-1 rounded-md text-[10px] font-sans font-bold uppercase tracking-widest">
                        {stopBadge}
                      </span>
                    </div>
                    <div className="p-4 space-y-1.5">
                      <h3 className="font-serif text-[20px] font-bold text-[#1E2E20] leading-snug">
                        {title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] font-sans font-medium text-[#6C6A5D]">
                        {location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} />
                            {location}
                          </span>
                        )}
                        {duration && (
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} />
                            {duration}
                          </span>
                        )}
                      </div>
                      {shortDesc && (
                        <p className="text-[13.5px] font-sans text-[#3C3E36] leading-relaxed pt-1">
                          {shortDesc}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="px-4 pb-4 pt-1 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectRec(String(rec.id))}
                      className="flex-1 min-h-[44px] px-3 rounded-xl border border-[#23251E]/25 bg-[#FAF9F5] hover:bg-[#EFECE4] text-[#1E2E20] text-[13px] font-sans font-semibold cursor-pointer"
                    >
                      {copy.openDetails}
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddToPlanner(rec)}
                      className={`flex-1 min-h-[44px] px-3 rounded-xl text-[13px] font-sans font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        isInPlan
                          ? 'bg-[#1E2E20] text-[#FAF9F5]'
                          : 'bg-[#800020] hover:bg-[#660019] text-white'
                      }`}
                    >
                      {isInPlan ? <Check size={15} /> : <CalendarPlus size={15} />}
                      <span>{isInPlan ? copy.inPlan : copy.addToPlan}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </section>

          <p className="text-[11.5px] font-sans text-[#6C6A5D] text-center leading-relaxed pt-2">
            {copy.practicalNoteDisclaimer}
          </p>
        </div>
      )}
    </div>
  );
};
