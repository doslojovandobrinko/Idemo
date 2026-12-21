/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared Mood Orbit Axis & Action Labels (All 7 IDEMO Languages)
 *
 * Separated from legacy OnboardingOverlay.tsx so MoodOrbit, ProfileScreen,
 * ExploreMoodOrbitModal, and The Traveller's Companion never pull legacy
 * video onboarding code into the initial bundle.
 *
 * Legacy OnboardingOverlay.tsx remains preserved on disk for rollback safety.
 */

export interface MoodOrbitActionLabel {
  num: string;
  verb: string;
  label: string;
  icon: 'Move' | 'Maximize2' | 'RotateCw';
}

export interface MoodOrbitCardLabels {
  axis_urban: string;
  axis_nature: string;
  axis_hedonist: string;
  axis_adventurer: string;
  actions: readonly MoodOrbitActionLabel[];
  apply_verb: string;
  apply_label: string;
  core_message: string;
}

export const MOOD_ORBIT_CARD_LABELS: Record<string, MoodOrbitCardLabels> = {
  en: {
    axis_urban: 'URBAN',
    axis_nature: 'NATURE',
    axis_hedonist: 'HEDONIST',
    axis_adventurer: 'ADVENTURER',
    actions: [
      { num: '1', verb: 'MOVE', label: 'Mood', icon: 'Move' },
      { num: '2', verb: 'RESIZE', label: 'Budget', icon: 'Maximize2' },
      { num: '3', verb: 'ROTATE', label: 'Time', icon: 'RotateCw' },
    ],
    apply_verb: 'APPLY',
    apply_label: 'Apply selection',
    core_message: 'YOUR MOOD. YOUR TIME. YOUR BUDGET.',
  },
  sr: {
    axis_urban: 'GRAD',
    axis_nature: 'PRIRODA',
    axis_hedonist: 'HEDONIZAM',
    axis_adventurer: 'AVANTURA',
    actions: [
      { num: '1', verb: 'POMERI', label: 'Raspoloženje', icon: 'Move' },
      { num: '2', verb: 'VELIČINA', label: 'Budžet', icon: 'Maximize2' },
      { num: '3', verb: 'ROTIRAJ', label: 'Vreme', icon: 'RotateCw' },
    ],
    apply_verb: 'PRIMENI',
    apply_label: 'Primeni izbor',
    core_message: 'VAŠE RASPOLOŽENJE. VAŠE VREME. VAŠ BUDŽET.',
  },
  es: {
    axis_urban: 'URBANO',
    axis_nature: 'NATURALEZA',
    axis_hedonist: 'HEDONISMO',
    axis_adventurer: 'AVENTURA',
    actions: [
      { num: '1', verb: 'MOVER', label: 'Ánimo', icon: 'Move' },
      { num: '2', verb: 'TAMAÑO', label: 'Presupuesto', icon: 'Maximize2' },
      { num: '3', verb: 'ROTAR', label: 'Tiempo', icon: 'RotateCw' },
    ],
    apply_verb: 'APLICAR',
    apply_label: 'Aplicar selección',
    core_message: 'TU ÁNIMO. TU TIEMPO. TU PRESUPUESTO.',
  },
  de: {
    axis_urban: 'STADT',
    axis_nature: 'NATUR',
    axis_hedonist: 'GENUSS',
    axis_adventurer: 'ABENTEUER',
    actions: [
      { num: '1', verb: 'STIMMUNG', label: 'Profil', icon: 'Move' },
      { num: '2', verb: 'BUDGET', label: 'Rahmen', icon: 'Maximize2' },
      { num: '3', verb: 'ZEIT', label: 'Dauer', icon: 'RotateCw' },
    ],
    apply_verb: 'ANWENDEN',
    apply_label: 'Auswahl anwenden',
    core_message: 'IHRE STIMMUNG. IHRE ZEIT. IHR BUDGET.',
  },
  ru: {
    axis_urban: 'ГОРОД',
    axis_nature: 'ПРИРОДА',
    axis_hedonist: 'ГЕДОНИЗМ',
    axis_adventurer: 'ПРИКЛЮЧЕНИЯ',
    actions: [
      { num: '1', verb: 'ДВИГАТЬ', label: 'Настроение', icon: 'Move' },
      { num: '2', verb: 'РАЗМЕР', label: 'Бюджет', icon: 'Maximize2' },
      { num: '3', verb: 'КРУТИТЬ', label: 'Время', icon: 'RotateCw' },
    ],
    apply_verb: 'ПРИМЕНИТЬ',
    apply_label: 'Применить выбор',
    core_message: 'НАСТРОЕНИЕ. ВРЕМЯ. БЮДЖЕТ.',
  },
  zh: {
    axis_urban: '都市',
    axis_nature: '自然',
    axis_hedonist: '享乐',
    axis_adventurer: '探险',
    actions: [
      { num: '1', verb: '拖拽', label: '情绪画卷', icon: 'Move' },
      { num: '2', verb: '放缩', label: '预算范围', icon: 'Maximize2' },
      { num: '3', verb: '旋转', label: '可用时间', icon: 'RotateCw' },
    ],
    apply_verb: '应用',
    apply_label: '应用选择',
    core_message: '您的心境 · 您的时间 · 您的预算',
  },
  hu: {
    axis_urban: 'VÁROS',
    axis_nature: 'TERMÉSZET',
    axis_hedonist: 'HEDONIZMUS',
    axis_adventurer: 'KALAND',
    actions: [
      { num: '1', verb: 'MOZGATÁS', label: 'Hangulat', icon: 'Move' },
      { num: '2', verb: 'MÉRETEZÉS', label: 'Keret', icon: 'Maximize2' },
      { num: '3', verb: 'FORGATÁS', label: 'Idő', icon: 'RotateCw' },
    ],
    apply_verb: 'ALKALMAZÁS',
    apply_label: 'Beállítás alkalmazása',
    core_message: 'AZ ÖN HANGULATA. AZ ÖN IDEJE. AZ ÖN KERETE.',
  },
};

export function getMoodOrbitCardLabels(language?: string | null): MoodOrbitCardLabels {
  const key = (language || 'en').toLowerCase().slice(0, 2);
  return MOOD_ORBIT_CARD_LABELS[key] || MOOD_ORBIT_CARD_LABELS.en;
}
