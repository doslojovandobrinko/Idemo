/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Спутник путешественника · Russian Edition (Gate 3B)
 *
 * Natural, concise Russian wording (consistent polite "Вы" address).
 * Cover inspires; interior teaches clearly without hype or unsupported claims.
 */

import type { CompanionDictionary } from '../companionContent';

const RU_COMPANION: CompanionDictionary = {
  lang: 'ru',
  title: 'Спутник путешественника',
  subtitle: 'Искусство собирать воспоминания.',
  coverCta: 'Открыть гид',
  controls: {
    dialogAria: 'IDEMO Спутник путешественника',
    contents: 'Разделы',
    close: 'Закрыть',
    previousPage: 'Назад',
    nextPage: 'Далее',
    reducedMotionOn: 'Спокойно',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Переключить анимацию страниц',
    coverCounter: 'Обложка',
    pageOf: (pageNum, total) =>
      `${String(pageNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
  },
  labels: {
    contentsTitle: 'Оглавление',
    contentsSubtitle: '8 коротких страниц · Нажмите раздел',
    coverEntry: 'Обложка · Спутник путешественника',
  },
  moodDemo: {
    replayLabel: 'Нажмите кнопку для показа',
    modeHintMove: 'Выберите настроение.',
    modeHintResize: 'Задайте бюджет.',
    modeHintRotate: 'Выберите доступное время.',
    modeHintApply: 'Примените выбор.',
    appliedFeedback: 'Применено — подбор обновлён.',
  },
  personalRequests: {
    plaque: 'ЛИЧНЫЕ ЗАПРОСЫ',
    title: 'Спросите местного',
    privacyReminder: 'Не указывайте телефон или e-mail в тексте запроса.',
    actionLabel: 'Создать личный запрос',
    unavailableIntro: 'Личные запросы сейчас не активны для этого направления.',
    unavailableSteps: [
      {
        num: '1',
        text: 'Откройте любое место в разделе Обзор для местных заметок.',
      },
      {
        num: '2',
        text: 'Используйте кнопку запроса на карточке, если помощь доступна.',
      },
      {
        num: '3',
        text: 'Ранее отправленные запросы остаются в вашем Планере.',
      },
    ],
    unavailableNote: 'Все отобранные впечатления можно смотреть и сохранять всегда.',
    unavailableActionLabel: 'Открыть впечатления',
    savedRequestsActionLabel: 'Посмотреть мои запросы',
  },
  pages: {
    page_01: {
      id: 'page_01',
      number: '01',
      plaque: 'ДОБРО ПОЖАЛОВАТЬ',
      title: 'Начните с Главной',
      steps: [
        { num: '1', text: 'Листайте Выбор кураторов с отобранными местами.' },
        { num: '2', text: 'Нажмите карточку для заметок, расстояния и деталей.' },
        { num: '3', text: 'Загляните в Закрытые показы со свободными местами партнёров.' },
      ],
      note: 'Для просмотра и планирования аккаунт не нужен.',
      actionId: 'start_exploring',
      actionLabel: 'Начать обзор',
      screenshot: {
        id: 'tc-ru-01-home',
        src: '/assets/companion/ru/01_home.webp',
        alt: 'Главный экран IDEMO с карточкой Выбор кураторов и мини-схемой Mood Orbit.',
        width: 732,
        height: 480,
        callouts: [
          { num: 1, leftPct: 3, topPct: 12, widthPct: 90, heightPct: 86 },
        ],
      },
    },
    page_02: {
      id: 'page_02',
      number: '02',
      plaque: 'МОЙ ПРОФИЛЬ',
      title: 'Настройте настроение',
      steps: [
        { num: '1', lead: 'Двигайте', text: 'под ваше настроение.' },
        { num: '2', lead: 'Меняйте размер', text: 'под ваш бюджет.' },
        { num: '3', lead: 'Вращайте', text: 'под свободное время.' },
      ],
      note: 'Нажмите Применить выбор, чтобы увидеть подборку.',
      actionId: 'try_mood_orbit',
      actionLabel: 'Открыть Mood Orbit',
    },
    page_03: {
      id: 'page_03',
      number: '03',
      plaque: 'ОБЗОР',
      title: 'Ищите и фильтруйте',
      steps: [
        { num: '1', text: 'Выберите категорию или Mood Orbit для точного списка.' },
        { num: '2', text: 'Откройте карточку ради деталей, карты и местных мастеров.' },
        { num: '3', text: 'Нажмите закладку, чтобы сохранить избранное.' },
      ],
      actionId: 'explore_experiences',
      actionLabel: 'Открыть впечатления',
      screenshot: {
        id: 'tc-ru-03-explore',
        src: '/assets/companion/ru/03_explore.webp',
        alt: 'Экран Обзор в IDEMO с поиском, фильтрами и карточками категорий.',
        width: 740,
        height: 476,
        callouts: [
          { num: 1, leftPct: 2, topPct: 52, widthPct: 95, heightPct: 28 },
        ],
      },
    },
    page_04: {
      id: 'page_04',
      number: '04',
      plaque: 'СОХРАНЁННЫЕ',
      title: 'Соберите подборку',
      steps: [
        { num: '1', text: 'Нажмите значок закладки на любой карточке.' },
        { num: '2', text: 'Откройте Планер и перейдите во вкладку Сохранённые.' },
        { num: '3', text: 'Закладки хранятся отдельно от вашего маршрута.' },
      ],
      actionId: 'view_saved_places',
      actionLabel: 'Мои сохранённые места',
      screenshot: {
        id: 'tc-ru-04-saved',
        src: '/assets/companion/ru/04_saved.webp',
        alt: 'Планер IDEMO с вкладкой Сохранённые и отмеченной карточкой.',
        width: 740,
        height: 460,
        callouts: [
          { num: 1, leftPct: 82, topPct: 35, widthPct: 14, heightPct: 18 },
          { num: 2, leftPct: 2, topPct: 7, widthPct: 34, heightPct: 16 },
        ],
      },
    },
    page_05: {
      id: 'page_05',
      number: '05',
      plaque: 'МОЙ ПЛАНЕР',
      title: 'Соберите свой день',
      steps: [
        { num: '1', text: 'Добавьте место в Маршрут с экрана его подробностей.' },
        { num: '2', text: 'Есть пара часов? Откройте Чем заняться сегодня? ниже.' },
        { num: '3', text: 'Меняйте порядок или удаляйте пункты в любой момент.' },
      ],
      actionId: 'open_planner',
      actionLabel: 'Открыть мой планер',
      screenshot: {
        id: 'tc-ru-05-planner',
        src: '/assets/companion/ru/05_planner.webp',
        alt: 'Планер IDEMO с маршрутом и блоком идей на несколько часов.',
        width: 740,
        height: 414,
        callouts: [
          { num: 1, leftPct: 34, topPct: 8, widthPct: 24, heightPct: 19 },
          { num: 2, leftPct: 2, topPct: 84, widthPct: 68, heightPct: 15 },
        ],
      },
    },
    page_06: {
      id: 'page_06',
      number: '06',
      plaque: 'ЛИЧНЫЕ ЗАПРОСЫ',
      title: 'Спросите местного',
      steps: [
        { num: '1', text: 'Опишите пожелание, число гостей, дату и язык.' },
        { num: '2', text: 'Отправьте запрос проверенным местным партнёрам.' },
      ],
      note: 'Не указывайте телефон или e-mail в тексте запроса.',
      actionId: 'make_personal_request',
      actionLabel: 'Создать личный запрос',
    },
    page_07: {
      id: 'page_07',
      number: '07',
      plaque: 'МОИ ЗАПРОСЫ',
      title: 'Проверка и подтверждение',
      steps: [
        { num: '1', text: 'Красная точка на Планере сообщит об ответе партнёра.' },
        { num: '2', text: 'Сначала прочтите предложение и Паспорт партнёра.' },
        { num: '3', text: 'Примите для прямого контакта или отклоните.' },
      ],
      note: 'Подтверждение открывает только прямую связь — это не оплата и не бронь IDEMO.',
      actionId: 'view_my_requests',
      actionLabel: 'Посмотреть мои запросы',
      screenshot: {
        id: 'tc-ru-07-requests',
        src: '/assets/companion/ru/07_requests.webp',
        alt: 'Предложение партнёра IDEMO с Паспортом партнёра и кнопками выбора или отказа.',
        width: 732,
        height: 648,
        callouts: [
          { num: 2, leftPct: 7, topPct: 25, widthPct: 86, heightPct: 32 },
          { num: 3, leftPct: 7, topPct: 78, widthPct: 60, heightPct: 16 },
        ],
      },
    },
    page_08: {
      id: 'page_08',
      number: '08',
      plaque: 'ПОЛЕЗНЫЕ СОВЕТЫ',
      title: 'Советы, Travel Pass и связь',
      steps: [
        { num: '1', text: 'Читайте Культурные заметки на Главной об обычаях.' },
        { num: '2', text: 'Делитесь вкусом через IDEMO Travel Pass в Профиле.' },
        { num: '3', text: 'Включите Режим слабой связи в Профиле для экономии трафика.' },
      ],
      note: 'Уже открытые страницы проще перечитать при слабой связи.',
      actionId: 'view_useful_tips',
      actionLabel: 'Посмотреть советы',
      screenshot: {
        id: 'tc-ru-08-tips',
        src: '/assets/companion/ru/08_tips.webp',
        alt: 'Раздел Культурные заметки на Главной IDEMO с историями и этикетом.',
        width: 732,
        height: 464,
        callouts: [
          { num: 1, leftPct: 2, topPct: 4, widthPct: 58, heightPct: 20 },
        ],
      },
    },
  },
};

export default RU_COMPANION;
