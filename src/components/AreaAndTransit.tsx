/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Navigation, Compass, AlertCircle, Copy, Check, Info } from 'lucide-react';
import { Recommendation } from '../types';
import { triggerHaptic } from '../App';
import { getLocalizedValue } from '../lib/utils';
import { trackMapOpenSignal } from '../lib/preferenceEngine';
import { routeOutboundAction } from '../lib/outboundRouter';
import {
  locationService,
  LocationState,
  LocationHubId,
  COUNTRY_CAPITAL_HUBS,
  calculateRoadDistanceKm,
  getLocalizedAbroadNotice,
  getLocalizedLocationError,
} from '../lib/locationService';

import {
  Hub,
  BASE_HUBS,
  REGIONS,
  getBaseHubsForCountry,
  isLocationInRegion,
  calculateDistance,
  getTaxiEstimation,
  resolveLocalTransitForRecommendation,
} from '../lib/areaAndTransitHelper';
import { CountryId } from '../config/countries';
import {
  resolveCanonicalHubId,
  type HubAvailabilityConfig,
  type JourneyOriginContext,
} from '../lib/journeyOrigin';
import { TRANSLATIONS } from '../data/translations';

export type { Hub };
export {
  BASE_HUBS,
  REGIONS,
  isLocationInRegion,
  calculateDistance,
  getTaxiEstimation
};

export function LocalTransitCard({ 
  recommendation, 
  language,
  countryId = 'serbia',
  journeyOrigin = null,
  hubAvailability,
}: { 
  recommendation: Recommendation; 
  language: string;
  countryId?: CountryId;
  journeyOrigin?: JourneyOriginContext | null;
  hubAvailability?: HubAvailabilityConfig;
}) {
  const isNonSerbia = countryId !== 'serbia';
  const activeHubs = getBaseHubsForCountry(countryId, hubAvailability);
  const [selectedLocalHubId, setSelectedLocalHubId] = useState<string>(activeHubs[0]?.id || 'podgorica_center');
  const [locState, setLocState] = useState<LocationState>(() => locationService.getState());
  const [hasManualHubOverride, setHasManualHubOverride] = useState(false);
  const [copied, setCopied] = useState(false);
  const [addressCopied, setAddressCopied] = useState(false);

  useEffect(() => {
    return locationService.subscribe(setLocState);
  }, []);

  useEffect(() => {
    setSelectedLocalHubId(activeHubs[0]?.id || 'podgorica_center');
    setHasManualHubOverride(false);
  }, [countryId]);

  useEffect(() => {
    setHasManualHubOverride(false);
  }, [
    journeyOrigin?.countryId,
    journeyOrigin?.hubId,
    journeyOrigin?.label,
    journeyOrigin?.legKind,
    journeyOrigin?.previousStopTitle,
    journeyOrigin?.coords?.lat,
    journeyOrigin?.coords?.lng,
  ]);

  const handleRequestDeviceLocation = () => {
    setHasManualHubOverride(true);
    triggerHaptic(20);
    locationService.requestDeviceLocation();
  };

  const defaultCoords = (COUNTRY_CAPITAL_HUBS[countryId] || COUNTRY_CAPITAL_HUBS.serbia).coords;
  const recCoords =
    recommendation.coordinates &&
    typeof recommendation.coordinates.lat === 'number' &&
    recommendation.coordinates.lat !== 0
      ? recommendation.coordinates
      : defaultCoords;

  const activeJourneyOrigin =
    !hasManualHubOverride && journeyOrigin && journeyOrigin.countryId === countryId
      ? journeyOrigin
      : null;

  const selectedLocalHub = activeHubs.find((h) => h.id === selectedLocalHubId) || activeHubs[0];
  const resolved = activeJourneyOrigin
    ? resolveLocalTransitForRecommendation(recCoords, countryId, activeJourneyOrigin)
    : null;

  const transit = resolved
    ? resolved.transit
    : locationService.calculateTransitTo(recCoords, countryId);
  const isLiveGpsInCountry = transit.isLiveGps;

  const distance = resolved
    ? resolved.transit.distanceKm
    : isNonSerbia && !isLiveGpsInCountry
      ? calculateRoadDistanceKm(
          selectedLocalHub.coordinates.lat,
          selectedLocalHub.coordinates.lng,
          recCoords.lat,
          recCoords.lng
        ).roadKm
      : transit.distanceKm;

  const taxiEst = getTaxiEstimation(distance, countryId);
  const activeJourneyCanonicalHubId = activeJourneyOrigin?.hubId
    ? resolveCanonicalHubId(activeJourneyOrigin.hubId, countryId)
    : undefined;
  const tr: Record<string, string> =
    TRANSLATIONS[String(language || 'en').toLowerCase()] || TRANSLATIONS.en;

  const handleCopyCoords = () => {
    const coordString = `${recCoords.lat}, ${recCoords.lng}`;
    navigator.clipboard.writeText(coordString);
    setCopied(true);
    triggerHaptic(60);
    setTimeout(() => setCopied(false), 2000);
  };

  const getSerbianAddress = () => {
    const localLang =
      countryId === 'hungary'
        ? 'hu'
        : countryId === 'serbia' || countryId === 'montenegro' || countryId === 'croatia'
          ? 'sr'
          : 'en';
    const localTitle = getLocalizedValue(recommendation, 'title', localLang) || recommendation.title || '';
    const loc = getLocalizedValue(recommendation, 'location', localLang) || recommendation.location || '';
    if (loc.includes(',')) {
      return `${localTitle}, ${loc.split(',')[0].trim()}`;
    }
    return `${localTitle}, ${loc}`;
  };

  const handleCopySerbianCue = () => {
    const cue = `${l.prompt_driver}: ${getSerbianAddress()}`;
    navigator.clipboard.writeText(cue);
    setAddressCopied(true);
    triggerHaptic(60);
    setTimeout(() => setAddressCopied(false), 2000);
  };

  const labels: Record<string, any> = {
    en: {
      location_router: "Logistics & Transport Calibrator",
      transit_from: "Set Current Belgrade Hub:",
      scam_free_taxi: "Verified Local Taxi Fare (Scam-Free):",
      estimated_dist: "Calculated Distance:",
      approx_transit: "Est. Driving Time:",
      copy_gps: "Copy Decoded GPS Coords",
      gps_copied: "Coordinates Copied!",
      warning_scam: "Insist on the taximeter being active. Official city starts at 270 RSD. Avoid airport solicitors.",
      tip_label: "Concierge Tip",
      coord_system: "Secure Coordinate Payload",
      walk_score: "Walkability Index",
      high_walk: "✦✦✦ High Walkability (Scenic, flat boulevard stroll)",
      mod_walk: "✦✦✧ Moderate Walkability (Suggest Taxi or Cargo app)",
      low_walk: "✦✧✧ Adventure Transit (Dedicated drive required)",
      show_driver: "Show Taxi Driver Card / Map Address",
      copy_address: "Copy Serbian Direction Cue",
      address_copied: "Direction Cue Copied!",
      prompt_driver: "Please take me to",
      custom_calc_active: "Bespoke Concierge Transit Calculations Active"
    },
    sr: {
      location_router: "Kalibracija logistike i prevoza",
      transit_from: "Izaberite polaznu tačku u Beogradu:",
      scam_free_taxi: "Procenjena fer cena taksija (bez prevara):",
      estimated_dist: "Izračunata udaljenost:",
      approx_transit: "Procenjeno vreme vožnje:",
      copy_gps: "Kopiraj GPS koordinate",
      gps_copied: "Koordinate kopirane!",
      warning_scam: "Uvek insistirajte na uključenom taksimetru. Početna cena je 270 RSD. Izbegavajte neovlašćene taksiste na aerodromu.",
      tip_label: "Savet konsijerža",
      coord_system: "Sigurnosne koordinate lokacije",
      walk_score: "Indeks prohodnosti",
      high_walk: "✦✦✦ Visoka prohodnost (Odlično za laganu šetnju)",
      mod_walk: "✦✦✧ Srednja prohodnost (Preporučuje se taksi ili Cargo)",
      low_walk: "✦✧✧ Dalji prevoz (Potrebna vožnja auto-putem)",
      show_driver: "Prikaži karticu za taksistu / Lokalna adresa",
      copy_address: "Kopiraj uputstvo na srpskom",
      address_copied: "Uputstvo kopirano!",
      prompt_driver: "Molim vas odvezite me do",
      custom_calc_active: "Aktivna luksuzna kalkulacija rute"
    },
    hu: {
      location_router: "Logisztika és közlekedés kalibrátor",
      transit_from: "Válassza ki a kiindulópontot Magyarországon:",
      scam_free_taxi: "Hivatalos helyi taxidíj becslés:",
      estimated_dist: "Számított távolság:",
      approx_transit: "Becsült menetidő:",
      copy_gps: "GPS-koordináták másolása",
      gps_copied: "Koordináták másolva!",
      warning_scam: "Mindig hivatalos sárga taxit (Bolt, Főtaxi) válasszon egységes budapesti tarifával (1 100 Ft alapdíj + 440 Ft/km).",
      tip_label: "Concierge tipp",
      coord_system: "Pontos koordináták",
      walk_score: "Sétálhatósági index",
      high_walk: "✦✦✦ Kiválóan bejárható gyalog (kellemes, sík séta)",
      mod_walk: "✦✦✧ Mérsékelt távolság (taxi vagy BudapestGO javasolt)",
      low_walk: "✦✧✧ Távolabbi célpont (autó vagy MÁV vonat javasolt)",
      show_driver: "Taxisofőr kártya / Cím megtekintése",
      copy_address: "Magyar úti cél másolása",
      address_copied: "Úti cél másolva!",
      prompt_driver: "Kérem, vigyen el ide",
      custom_calc_active: "Egyedi concierge útvonal-kalibráció aktív"
    },
    es: {
      location_router: "Calibrador de Logística y Transporte",
      transit_from: "Punto de partida en Belgrado:",
      scam_free_taxi: "Tarifa de Taxi Certificada (Sin estafas):",
      estimated_dist: "Distancia calculada:",
      approx_transit: "Tiempo est. de viaje:",
      copy_gps: "Copiar coordenadas GPS",
      gps_copied: "¡Coordenadas copiadas!",
      warning_scam: "Exija siempre el taxímetro encendido. Tarifa inicial oficial 270 RSD. Evite captadores en el aeropuerto.",
      tip_label: "Nota del Conserje",
      coord_system: "Coordenadas seguras",
      walk_score: "Índice de Caminabilidad",
      high_walk: "✦✦✦ Alta Caminabilidad (Paseo panorámico y plano)",
      mod_walk: "✦✦✧ Caminabilidad Moderada (Se sugiere taxi o app)",
      low_walk: "✦✧✧ Tránsito Distante (Requiere transporte vehicular)",
      show_driver: "Mostrar Tarjeta para el Taxista",
      copy_address: "Copiar dirección en serbio",
      address_copied: "¡Copidado en portapapeles!",
      prompt_driver: "Por favor lléveme a",
      custom_calc_active: "Cálculos de tránsito concierge activos"
    },
    de: {
      location_router: "Logistik- & Transport-Kalibrierung",
      transit_from: "Belgrader Ausgangspunkt festlegen:",
      scam_free_taxi: "Zertifizierter lokaler Taxitarif (Scam-frei):",
      estimated_dist: "Berechnete Entfernung:",
      approx_transit: "Geschätzte Fahrzeit:",
      copy_gps: "GPS-Koordinaten kopieren",
      gps_copied: "Koordinaten kopiert!",
      warning_scam: "Bestehen Sie immer auf ein eingeschaltetes Taxameter. Grundgebühr 270 RSD. Keine Flughafen-Werber annehmen.",
      tip_label: "Concierge-Hinweis",
      coord_system: "Sichere Koordinaten",
      walk_score: "Begehbarkeits-Index",
      high_walk: "✦✦✦ Hohe Begehbarkeit (Ebene, malerische Allee)",
      mod_walk: "✦✦✧ Mittlere Begehbarkeit (Taxi/Cargo empfohlen)",
      low_walk: "✦✧✧ Ferne Erkundung (Fahrzeug erforderlich)",
      show_driver: "Taxi-Fahrerkarte / Adresse anzeigen",
      copy_address: "Anweisung auf Serbisch kopieren",
      address_copied: "Anweisung kopiert!",
      prompt_driver: "Bitte bringen Sie mich zu",
      custom_calc_active: "Individuelle Concierge-Routenberechnung aktiv"
    },
    ru: {
      location_router: "Калибровка логистики и транспорта",
      transit_from: "Выберите вашу базу в Белграде:",
      scam_free_taxi: "Сертифицированный тариф такси (без обмана):",
      estimated_dist: "Вычисленное расстояние:",
      approx_transit: "Оцененное время в пути:",
      copy_gps: "Скопировать GPS координаты",
      gps_copied: "Координаты скопированы!",
      warning_scam: "Всегда требуйте включения таксометра. Официальная посадка — 270 RSD. Избегайте частников в аэропорту.",
      tip_label: "Совет консьержа",
      coord_system: "Координаты объекта",
      walk_score: "Индекс пешеходности",
      high_walk: "✦✦✦ Отличная пешеходность (Живописные плоские улочки)",
      mod_walk: "✦✦✧ Средняя пешеходность (Рекомендуется такси/карго)",
      low_walk: "✦✧✧ Дальний транзит (Требуется автотранспорт)",
      show_driver: "Показать карту для водителя такси",
      copy_address: "Скопировать адрес на сербском",
      address_copied: "Адрес скопирован!",
      prompt_driver: "Пожалуйста, отвезите меня в",
      custom_calc_active: "Расчеты консьерж-логистики выполнены"
    },
    zh: {
      location_router: "物流及交通校准",
      transit_from: "设置您当前的贝尔格莱德基地：",
      scam_free_taxi: "官方出租车收费（无欺诈估算）：",
      estimated_dist: "经计算距离：",
      approx_transit: "预计行程时间：",
      copy_gps: "复制 GPS 坐标",
      gps_copied: "坐标已复制！",
      warning_scam: "坚持要求开启计价器。官方起步价 270 RSD。避免接受机场黑车司机的兜售。",
      tip_label: "专属管家提示",
      coord_system: "安全坐标位置",
      walk_score: "步行指数评价",
      high_walk: "✦✦✦ 高步行舒适度 (适合平坦而美丽的林荫漫步)",
      mod_walk: "✦✦✧ 中等步行距离 (推荐使用出租车或打车软件)",
      low_walk: "✦✧✧ 长途探索路段 (需要专车或公共交通工具)",
      show_driver: "向司机显示中塞地址卡片",
      copy_address: "复制塞尔维亚文目的地指令",
      address_copied: "目的地卡片已成功复制！",
      prompt_driver: "请送我去",
      custom_calc_active: "个性化世博管家交通数据计算完成"
    }
  };

  const l = labels[language] || labels['en'];

  const isAdriaticMountain = countryId === 'montenegro' || countryId === 'croatia';
  const avgDrivingSpeed = isAdriaticMountain
    ? distance > 35
      ? 64
      : 36
    : distance > 35
      ? 78
      : 38;
  const estMinutes = resolved
    ? resolved.transit.drivingMins
    : isNonSerbia && !isLiveGpsInCountry
      ? Math.max(4, Math.round((distance / avgDrivingSpeed) * 60))
      : transit.drivingMins;
  const travelTimeString = estMinutes >= 60 
    ? `~${Math.floor(estMinutes / 60)}h ${estMinutes % 60}m`
    : `~${estMinutes} mins`;

  const contextualOriginCaption = (() => {
    if (!activeJourneyOrigin) return null;
    const langKey = String(language || 'en').toLowerCase();
    if (activeJourneyOrigin.legKind === 'previous_stop' && activeJourneyOrigin.previousStopTitle) {
      const tpl = tr.journey_from_previous_stop || 'From previous stop: {stop}';
      return tpl.replace('{stop}', activeJourneyOrigin.previousStopTitle);
    }
    const label =
      activeJourneyOrigin.labels?.[langKey] ||
      activeJourneyOrigin.labels?.en ||
      activeJourneyOrigin.label;
    const tpl = tr.journey_from_origin || 'From {origin}';
    return tpl.replace('{origin}', label);
  })();

  // Walkability algorithm based on computed distance
  const getWalkabilityInfo = () => {
    if (distance <= 2.2) {
      return { 
        text: l.high_walk, 
        color: "text-emerald-700 bg-emerald-50 border-emerald-100", 
        badge: "bg-emerald-500" 
      };
    }
    if (distance <= 6.0) {
      return { 
        text: l.mod_walk, 
        color: "text-amber-700 bg-amber-50 border-amber-100", 
        badge: "bg-amber-500" 
      };
    }
    return { 
      text: l.low_walk, 
      color: "text-[#8C8A7D] bg-brand-pearl border-[#E7E4DB]", 
      badge: "bg-brand-charcoal/40" 
    };
  };

  const walkability = getWalkabilityInfo();

  return (
    <div className="bg-[#FAF9F5] border border-[#E7E4DB] rounded-[32px] p-6 space-y-6 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Navigation size={16} className="text-accent-red animate-pulse" />
          <h4 className="text-[13.5px] uppercase tracking-[0.25em] text-brand-charcoal font-black">{l.location_router}</h4>
        </div>
        <span className="text-[12px] font-mono uppercase tracking-widest text-[#5C5A4D] font-bold select-none">
          {l.custom_calc_active}
        </span>
      </div>

      <div className="space-y-3">
        <label className="text-[13px] uppercase tracking-[0.15em] text-[#5C5A4D] font-extrabold block">
          {isNonSerbia
            ? countryId === 'montenegro'
              ? language === 'sr'
                ? 'Izaberite polaznu tačku u Crnoj Gori:'
                : 'Set Current Montenegro Hub:'
              : countryId === 'croatia'
                ? language === 'sr'
                  ? 'Odaberite polaznu točku u Hrvatskoj:'
                  : 'Set Current Croatia Hub:'
                : countryId === 'hungary'
                  ? language === 'hu'
                    ? 'Válassza ki a kiindulópontot Magyarországon:'
                    : language === 'sr'
                      ? 'Izaberite polaznu tačku u Mađarskoj:'
                      : 'Set Current Hungary Hub:'
                  : countryId === 'turkey'
                    ? language === 'sr'
                      ? 'Izaberite polaznu tačku u Turskoj:'
                      : language === 'hu'
                        ? 'Válassza ki a kiindulópontot Törökországban:'
                        : language === 'de'
                          ? 'Ausgangspunkt in der Türkei wählen:'
                          : language === 'es'
                            ? 'Punto de partida en Turquía:'
                            : language === 'ru'
                              ? 'Выберите отправную точку в Турции:'
                              : language === 'zh'
                                ? '选择您当前的土耳其出发点：'
                                : 'Set Current Turkey Hub:'
                    : language === 'sr'
                      ? 'Izaberite polaznu tačku:'
                      : language === 'hu'
                        ? 'Válassza ki a kiindulópontot:'
                        : language === 'de'
                          ? 'Ausgangspunkt festlegen:'
                          : language === 'es'
                            ? 'Seleccione su punto de partida:'
                            : language === 'ru'
                              ? 'Выберите отправную точку:'
                              : language === 'zh'
                                ? '选择您当前的出发点：'
                                : 'Set Current Starting Hub:'
            : l.transit_from}
        </label>
        <div
          className={`grid gap-1.5 ${
            activeHubs.length === 2 ? 'grid-cols-3' : 'grid-cols-4'
          }`}
        >
          {activeHubs.map((hub, idx) => {
            const hubCanonical = resolveCanonicalHubId(hub.id, countryId);
            const isSelected = activeJourneyOrigin
              ? activeJourneyOrigin.legKind !== 'previous_stop' &&
                activeJourneyOrigin.source !== 'live_gps' &&
                Boolean(activeJourneyCanonicalHubId) &&
                hubCanonical === activeJourneyCanonicalHubId
              : isNonSerbia
                ? selectedLocalHubId === hub.id
                : locState.selectedHubId === hub.id;
            return (
              <button
                key={hub.id}
                onClick={() => {
                  setHasManualHubOverride(true);
                  if (isNonSerbia) {
                    setSelectedLocalHubId(hub.id);
                  } else {
                    locationService.setSelectedHub(hub.id as LocationHubId);
                  }
                  triggerHaptic(10);
                }}
                className={`p-2 rounded-xl border text-center font-bold text-[11px] uppercase tracking-wider transition-all cursor-pointer min-h-[46px] flex items-center justify-center leading-none ${
                  isSelected
                    ? 'bg-brand-charcoal border-brand-charcoal text-white shadow-sm font-black scale-[1.02]'
                    : 'bg-white border-[#E7E4DB] text-[#5C5A4D] hover:bg-brand-pearl hover:text-brand-charcoal'
                }`}
              >
                {idx === 0 ? '📍' : idx === 1 ? '✦' : '🏔️'}{' '}
                {hub.name[language as keyof typeof hub.name]?.split(' ')[0] || hub.name.en.split(' ')[0]}
              </button>
            );
          })}
          <button
            onClick={handleRequestDeviceLocation}
            className={`p-2 rounded-xl border text-center font-bold text-[11px] uppercase tracking-wider transition-all cursor-pointer min-h-[46px] flex items-center justify-center gap-1 leading-none ${
              (activeJourneyOrigin
                ? activeJourneyOrigin.source === 'live_gps'
                : locState.selectedHubId === 'live_gps' && locState.deviceCoords && !locState.isAbroad)
                ? 'bg-[#155e5b] border-[#155e5b] text-white shadow-sm font-black scale-[1.02]' 
                : 'bg-white border-[#E7E4DB] text-[#155e5b] hover:bg-brand-pearl font-extrabold'
            }`}
          >
            {locState.isLocating ? '⏳...' : '🧭 GPS'}
          </button>
        </div>
        {contextualOriginCaption && (
          <p
            data-testid="local-transit-journey-origin"
            className="text-[12.5px] font-sans font-semibold text-[#5C5A4D] bg-white border border-[#E7E4DB] px-3 py-2 rounded-xl leading-snug"
          >
            {contextualOriginCaption}
          </p>
        )}
        {transit.isAbroad && (
          <div className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-300/40 p-2.5 rounded-xl flex items-center gap-1.5 leading-tight mt-2 select-none">
            <Info size={13} className="shrink-0 text-amber-700" />
            <span>{getLocalizedAbroadNotice(transit.distanceFromCapitalKm, language, countryId)}</span>
          </div>
        )}
        {getLocalizedLocationError(locState.locErrorCode, language, countryId) && (
          <div className="text-[11px] font-bold text-accent-red bg-red-50/50 border border-red-500/15 p-2.5 rounded-xl flex items-center gap-1.5 leading-none mt-2 select-none">
            <AlertCircle size={12} className="shrink-0" />
            <span>{getLocalizedLocationError(locState.locErrorCode, language, countryId)}</span>
          </div>
        )}
      </div>

      {/* Dynamic Walkability Score Card */}
      <div className={`p-4 rounded-2xl border flex items-center gap-3.5 select-none transition-all duration-300 ${walkability.color}`}>
        <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${walkability.badge}`} />
        <div className="min-w-0 flex-1">
          <p className="text-[12px] uppercase tracking-wider font-extrabold opacity-80 leading-none mb-1">{l.walk_score}</p>
          <p className="text-[14px] font-black uppercase tracking-wider truncate leading-tight">{walkability.text}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3.5">
        <div className="bg-white border border-[#E7E4DB] p-4 rounded-2xl flex flex-col justify-center shadow-xs">
          <p className="text-[13px] uppercase tracking-wider text-[#5C5A4D] font-extrabold">{l.estimated_dist}</p>
          <p className="text-2xl font-serif font-black text-brand-charcoal mt-1">~{distance} km</p>
        </div>
        <div className="bg-white border border-[#E7E4DB] p-4 rounded-2xl flex flex-col justify-center shadow-xs">
          <p className="text-[13px] uppercase tracking-wider text-[#5C5A4D] font-extrabold">{l.approx_transit}</p>
          <p className="text-2xl font-serif font-black text-brand-charcoal mt-1">{travelTimeString}</p>
        </div>
      </div>

      <div className="bg-white border border-[#E7E4DB] p-4 rounded-2xl space-y-2.5 shadow-xs relative overflow-hidden">
        <p className="text-[13px] uppercase tracking-wider text-[#155e5b] font-black">{l.scam_free_taxi}</p>
        <div className="flex items-baseline justify-between select-none">
          <span className="text-2xl font-serif font-black text-brand-charcoal">
            {countryId === 'hungary' || countryId === 'turkey'
              ? taxiEst.localDisplay
              : isNonSerbia
                ? taxiEst.eur
                : taxiEst.rsd}
          </span>
          {!isNonSerbia && <span className="text-sm font-extrabold text-[#5C5A4D]">({taxiEst.eur})</span>}
        </div>
        <div className="pt-2.5 border-t border-[#F0EDE6] flex gap-2 items-start mt-1">
          <AlertCircle size={14} className="text-accent-red shrink-0 mt-0.5" />
          <p className="text-[13px] leading-relaxed text-[#4C4A3D] font-bold italic">
            {countryId === 'hungary'
              ? language === 'hu'
                ? 'Mindig hivatalos sárga taxit (Bolt, Főtaxi) válasszon egységes budapesti tarifával (1 100 Ft alapdíj + 440 Ft/km).'
                : language === 'sr'
                  ? 'Uvek koristite zvanični žuti taksi (Főtaxi, Bolt) sa jedinstvenom budimpeštanskom tarifom (1.100 Ft start + 440 Ft/km).'
                  : 'Always use official yellow Budapest taxis (Főtaxi, Bolt) with the regulated flat tariff (1,100 Ft base + 440 Ft/km).'
              : countryId === 'montenegro'
                ? language === 'sr'
                  ? 'Koristite licencirani taksi sa taksimetrom (Podgorica start ~€1,00 + €0,75/km) ili dogovorite cenu u evrima (€) unapred.'
                  : 'Use a licensed metered taxi (Podgorica Tariff 1: ~€1.00 base + €0.75/km) or agree on the EUR (€) fare before departure.'
                : countryId === 'croatia'
                  ? language === 'sr'
                    ? 'Koristite licencirani taksi sa taksimetrom (Zagreb start ~€2,50 + €1,10/km) ili aplikacije Bolt/Uber u evrima (€).'
                    : 'Use a licensed metered taxi (Zagreb Tariff 1: ~€2.50 base + €1.10/km) or Bolt/Uber with upfront EUR (€) pricing.'
                  : countryId === 'turkey'
                    ? language === 'sr'
                      ? 'Koristite zvanične žute ili tirkizne taksije sa uključenim taksimetrom (taksimetre) ili aplikacije BiTaksi / Uber u turskim lirama (₺ / TRY). Izbegavajte fiksne ponude bez taksimetra.'
                      : language === 'hu'
                        ? 'Mindig hivatalos sárga vagy türkiz taxit válasszon bekapcsolt taxiórával (taksimetre), illetve használja a BiTaksi vagy Uber alkalmazást török lírában (₺ / TRY).'
                        : language === 'de'
                          ? 'Nutzen Sie offizielle gelbe oder türkise Taxis mit eingeschaltetem Taxameter (taksimetre) oder BiTaksi / Uber in Türkischer Lira (₺ / TRY). Keine Festpreis-Werber am Flughafen.'
                          : language === 'es'
                            ? 'Use taxis oficiales amarillos o turquesas con taxímetro activo (taksimetre) o las apps BiTaksi / Uber en liras turcas (₺ / TRY). Evite ofertas sin taxímetro en aeropuertos.'
                            : language === 'ru'
                              ? 'Пользуйтесь официальными жёлтыми или бирюзовыми такси с включённым счётчиком (taksimetre) или приложениями BiTaksi / Uber в турецких лирах (₺ / TRY).'
                              : language === 'zh'
                                ? '请乘坐开启计价器（taksimetre）的正规黄色或蓝绿色出租车，或使用 BiTaksi / Uber 以土耳其里拉（₺ / TRY）结算，拒绝机场无表议价。'
                                : 'Use official yellow or turquoise metered taxis with an active taksimetre, or book via BiTaksi / Uber in Turkish Lira (₺ / TRY). Decline unmetered airport touts.'
                    : isNonSerbia
                      ? language === 'sr'
                        ? 'Koristite zvanični licencirani taksi sa uključenim taksimetrom ili proverenu aplikaciju sa unapred prikazanom cenom u evrima (€).'
                        : 'Use an official licensed metered taxi or trusted local ride app with transparent EUR (€) pricing.'
                      : l.warning_scam}
          </p>
        </div>
      </div>

      {/* Tactile Show Driver Direction Cue Flashcard */}
      <div className="bg-white border border-[#D5D3C8] p-5 rounded-2xl space-y-3.5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-[13px] uppercase tracking-wider font-extrabold text-brand-charcoal/70">
            ✉️ {l.show_driver}
          </span>
          <span className="text-[12px] font-mono uppercase bg-emerald-500/10 text-emerald-700 font-bold px-2.5 py-0.5 rounded-full">
            Offline Safe
          </span>
        </div>
        
        <div className="bg-brand-pearl p-4 rounded-xl border border-[#FAF9F5] select-all">
          <p className="text-[12px] font-mono font-bold text-[#5C5A4D]/70 uppercase mb-1">
            {isNonSerbia ? 'Local Driver Prompt:' : 'Serbian Prompt:'}
          </p>
          <p className="text-base md:text-lg font-serif text-brand-charcoal font-black italic tracking-wide leading-snug">
            "{l.prompt_driver}: {getSerbianAddress()}"
          </p>
        </div>

        <button
          onClick={handleCopySerbianCue}
          className={`w-full py-3.5 rounded-xl text-xs font-bold uppercase tracking-wider border cursor-pointer flex items-center justify-center gap-2 transition-all outline-none active:scale-95 min-h-[48px] ${
            addressCopied 
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 font-black' 
              : 'bg-white border-[#D5D3C8] hover:bg-brand-pearl text-brand-charcoal font-extrabold shadow-sm'
          }`}
        >
          {addressCopied ? <Check size={14} /> : <Copy size={14} />}
          <span>
            {addressCopied
              ? l.address_copied
              : isNonSerbia
                ? language === 'sr'
                  ? 'Kopiraj uputstvo za vozača'
                  : 'Copy Local Direction Cue'
                : l.copy_address}
          </span>
        </button>
      </div>

      <div className="pt-1 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[13px] uppercase tracking-widest text-[#5C5A4D] font-extrabold">{l.coord_system}</span>
            <p className="text-base font-mono text-brand-charcoal font-bold mt-0.5">
              {recCoords.lat.toFixed(5)}° N, {recCoords.lng.toFixed(5)}° E
            </p>
          </div>
          <button
            onClick={handleCopyCoords}
            className={`px-4 py-3 rounded-xl text-[12px] font-black uppercase tracking-wider border cursor-pointer flex items-center gap-1.5 transition-all outline-none min-h-[44px] ${
              copied 
                ? 'bg-accent-teal/10 border-accent-teal/30 text-accent-teal shadow-inner' 
                : 'bg-white border-[#D5D3C8] hover:bg-[#F6F5F2] text-[#5C5A4D]'
            }`}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            <span>{copied ? l.gps_copied : l.copy_gps}</span>
          </button>
        </div>

        {/* Dual Native Map Shortcuts */}
        <div className="grid grid-cols-2 gap-3 pt-3.5 border-t border-dashed border-[#E7E4DB]">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              trackMapOpenSignal(recommendation);
              const recTitle = getLocalizedValue(recommendation, 'title', language || 'en');
              const appleUrl = `maps://?q=${encodeURIComponent(recTitle)}&ll=${recCoords.lat},${recCoords.lng}`;
              const googleWebUrl = `https://www.google.com/maps/search/?api=1&query=${recCoords.lat},${recCoords.lng}`;
              const cleanAddress = (recommendation as any).address || recommendation.location || `${recTitle} (${recCoords.lat}, ${recCoords.lng})`;
              routeOutboundAction({
                url: appleUrl,
                type: 'EXTERNAL_INTENT',
                fallbackData: {
                  fallbackUrl: googleWebUrl,
                  address: cleanAddress,
                  copyText: cleanAddress
                }
              });
            }}
            className="p-3 bg-white border border-[#D5D3C8] hover:bg-brand-pearl rounded-xl text-center font-extrabold text-[11px] uppercase tracking-wider text-brand-charcoal flex items-center justify-center gap-1.5 transition-all outline-none cursor-pointer"
            id="open-apple-maps"
          >
            🍎 {language === 'sr' ? 'Apple Mape' : language === 'zh' ? '苹果地图' : 'Apple Maps'}
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              trackMapOpenSignal(recommendation);
              const recTitle = getLocalizedValue(recommendation, 'title', language || 'en');
              const googleUrl = `https://www.google.com/maps/search/?api=1&query=${recCoords.lat},${recCoords.lng}`;
              const cleanAddress = (recommendation as any).address || recommendation.location || `${recTitle} (${recCoords.lat}, ${recCoords.lng})`;
              routeOutboundAction({
                url: googleUrl,
                type: 'EXTERNAL_INTENT',
                fallbackData: {
                  fallbackUrl: googleUrl,
                  address: cleanAddress,
                  copyText: cleanAddress
                }
              });
            }}
            className="p-3 bg-white border border-[#D5D3C8] hover:bg-brand-pearl rounded-xl text-center font-extrabold text-[11px] uppercase tracking-wider text-brand-charcoal flex items-center justify-center gap-1.5 transition-all outline-none cursor-pointer"
            id="open-google-maps"
          >
            🌐 {language === 'sr' ? 'Google Mape' : language === 'zh' ? '谷歌地图' : 'Google Maps'}
          </button>
        </div>
      </div>
    </div>
  );
}
