/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — Russian (RU) On-Demand Locale Module (12 Pages)
 */

import type { HandbookDictionary } from '../partnerHandbookContent';

export const HANDBOOK_RU: HandbookDictionary = {
  lang: 'ru',
  title: 'Справочник партнёра',
  subtitle: 'Краткое иллюстрированное руководство на 12 страниц для вашей Мастерской.',
  openAction: 'Открыть справочник',
  atelierLinkHint: 'Открыть иллюстрированный Справочник партнёра (12 страниц)',
  coverEditionLabel: 'КАРМАННОЕ ИЗДАНИЕ · 12 СТРАНИЦ',
  welcome: {
    eyebrow: '01 · ЖИВАЯ ГАЛЕРЕЯ ПУТЕШЕСТВИЙ',
    title: 'Добро пожаловать в IDEMO',
    philosophyLine1: 'Наши гости собирают незабываемые мгновения жизни.',
    philosophyLine2: 'Наши партнёры и мастера воплощают их в реальность.',
    philosophyLine3: 'IDEMO — куратор, который соединяет их.',
    note: 'Первый вход: PIN сообщества открывает раздел Партнёры; выберите «Стать партнёром IDEMO», задайте личный код и 4-значный PIN (имя пользователя не требуется), заполните 4 шага Паспорта партнёра и отправьте на проверку. Позже входите в Мою мастерскую по личному коду и PIN (поддержка: office@idemo.group). 12 кратких страниц о Паспорте, предложениях, Доске запросов и прямых заказах (0% комиссии).',
    beginAction: 'Начать →',
    contentsAction: 'Все 12 страниц',
  },
  pages: [
    {
      pageId: 'page_02',
      number: '02',
      eyebrow: '02 · ПАСПОРТ ПАРТНЁРА',
      title: 'Заполнение Паспорта партнёра',
      screenshot: {
        id: '02-passport-overview',
        src: '/assets/handbook/ru/02-passport-overview.webp',
        alt: 'Обзор раздела Профиль и паспорт с четырьмя обязательными пунктами',
        width: 360,
        height: 259,
        callouts: [
          { num: 1, leftPct: 1.67, topPct: 3.38, widthPct: 96.67, heightPct: 23.41 },
          { num: 2, leftPct: 1.67, topPct: 73.62, widthPct: 96.67, heightPct: 23.41 },
        ],
      },
      steps: [
        'Выберите «Стать партнёром IDEMO» и задайте личный код и PIN (без имени пользователя).',
        'Заполните 4 шага Паспорта: контакты, услуги и регион, представление и проверку.',
        'Отправьте Паспорт на проверку и отслеживайте статус в Моей мастерской.',
      ],
      outcome: 'Позже входите в Мою мастерскую по личному коду и PIN.',
    },
    {
      pageId: 'page_03',
      number: '03',
      eyebrow: '03 · ПРОФИЛЬ И ДАННЫЕ',
      title: 'Фото, представление и лицензии',
      screenshot: {
        id: '03-intro-photo',
        src: '/assets/handbook/ru/03-intro-photo.webp',
        alt: 'Редактор представления и фото со счётчиком до 200 слов',
        width: 356,
        height: 370,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 8.25, widthPct: 97.75, heightPct: 43.24 },
          { num: 2, leftPct: 23.6, topPct: 83.72, widthPct: 37.97, heightPct: 11.89 },
        ],
      },
      steps: [
        'Напишите личное представление (до 200 слов) без контактных данных.',
        'Загрузите чёткий портрет (до 5 МБ) и оставьте отметку о согласии.',
        'Укажите телефон, почту и лицензию в разделе Контакты и лицензии.',
      ],
      warning: 'Никогда не добавляйте телефон, почту или ссылки в публичный текст.',
    },
    {
      pageId: 'page_04',
      number: '04',
      eyebrow: '04 · УСЛОВИЯ РАБОТЫ',
      title: 'Языки, транспорт и регион работы',
      screenshot: {
        id: '04-transport-area',
        src: '/assets/handbook/ru/04-transport-area.webp',
        alt: 'Выбор языков работы и кнопка Сохранить изменения',
        width: 356,
        height: 350,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 80.66, widthPct: 97.75, heightPct: 14.86 },
        ],
      },
      steps: [
        'Отметьте языки, на которых работаете, срок предупреждения и транспорт.',
        'Выберите всю страну или нужные регионы, затем нажмите Сохранить изменения.',
      ],
      outcome: 'К вам поступают только запросы по вашим регионам и языкам.',
    },
    {
      pageId: 'page_05',
      number: '05',
      eyebrow: '05 · ПРИОРИТЕТЫ',
      title: 'Выбор специализации и приоритетов',
      screenshot: {
        id: '05-expertise-priorities',
        src: '/assets/handbook/ru/05-expertise-priorities.webp',
        alt: 'Квоты 1-го, 2-го и 3-го приоритета (до 4 в каждом) и строка поиска',
        width: 356,
        height: 271,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 17.01, widthPct: 85.96, heightPct: 20.76 },
          { num: 2, leftPct: 7.02, topPct: 75.68, widthPct: 85.96, heightPct: 17.71 },
        ],
      },
      steps: [
        'Проверьте лимиты 1-го, 2-го и 3-го приоритета (по 4 места, всего 12).',
        'Найдите существующие рекомендации и выберите свои сильные направления.',
      ],
      outcome: 'Партнёры 1-го приоритета получают запросы сразу; 2-й и 3-й — если нет ответа.',
    },
    {
      pageId: 'page_06',
      number: '06',
      eyebrow: '06 · ПРОВЕРКА РЕДАКЦИИ',
      title: 'Отправка Паспорта на одобрение',
      screenshot: {
        id: '06-submit-approval',
        src: '/assets/handbook/ru/06-submit-approval.webp',
        alt: 'Кнопки Сохранить черновик и Отправить на проверку',
        width: 368,
        height: 150,
        callouts: [
          { num: 1, leftPct: 2.72, topPct: 14.94, widthPct: 94.57, heightPct: 33.33 },
          { num: 2, leftPct: 2.72, topPct: 54.94, widthPct: 94.57, heightPct: 32 },
        ],
      },
      steps: [
        'Нажмите Сохранить черновик, чтобы сохранить правки без публикации.',
        'Нажмите Отправить на проверку для одобрения редакцией IDEMO.',
      ],
      outcome: 'Кнопка станет зелёной. Если нужны правки, прочтите комментарий и отправьте снова.',
    },
    {
      pageId: 'page_07',
      number: '07',
      eyebrow: '07 · ВАШИ ИДЕИ',
      title: 'Предложение своих рекомендаций',
      screenshot: {
        id: '07-propose-experience',
        src: '/assets/handbook/ru/07-propose-experience.webp',
        alt: 'Форма новых предложений: Вариант A Новое место и Вариант B Пакет на день',
        width: 356,
        height: 290,
        callouts: [
          { num: 1, leftPct: 8.43, topPct: 5.45, widthPct: 40.45, heightPct: 19.48 },
          { num: 2, leftPct: 51.12, topPct: 5.45, widthPct: 40.45, heightPct: 19.48 },
        ],
      },
      steps: [
        'Выберите Вариант A (Новое место) или Вариант B (Пакет на день).',
        'Заполните название, категорию, локацию и честное описание, затем отправьте.',
      ],
      outcome: 'После одобрения IDEMO запросы по вашему пакету приходят напрямую вам.',
    },
    {
      pageId: 'page_08',
      number: '08',
      eyebrow: '08 · ЧАСТНЫЕ ПРЕДЛОЖЕНИЯ',
      title: 'Создание частных предложений',
      screenshot: {
        id: '08-private-openings',
        src: '/assets/handbook/ru/08-private-openings.webp',
        alt: 'Раздел Частные предложения с кнопками Опубликовать и Управлять',
        width: 356,
        height: 380,
        callouts: [
          { num: 1, leftPct: 46.91, topPct: 15.5, widthPct: 39.84, heightPct: 11.58 },
        ],
      },
      steps: [
        'Уполномоченные партнёры нажимают + Опубликовать для срочных свободных мест.',
        'До 2 активных предложений одновременно; кнопка Управлять обновляет места.',
      ],
      outcome: 'Сразу видно гостям — без комиссии IDEMO.',
    },
    {
      pageId: 'page_09',
      number: '09',
      eyebrow: '09 · ОТКРЫТЫЕ ЗАПРОСЫ',
      title: 'Доска открытых запросов гостей',
      screenshot: {
        id: '09-open-requests',
        src: '/assets/handbook/ru/09-open-requests.webp',
        alt: 'Карточка открытого запроса с датой, группой, бюджетом и кнопкой Подготовить предложение',
        width: 356,
        height: 457,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 76.89, widthPct: 85.96, heightPct: 10.5 },
        ],
      },
      steps: [
        'Проверьте дату, число гостей, язык, бюджет и свободные слоты (до 3 предложений).',
        'Нажмите Подготовить предложение, если действительно готовы провести программу.',
      ],
      outcome: 'Откроется форма ответа с автоматически прикреплённым Паспортом партнёра.',
    },
    {
      pageId: 'page_10',
      number: '10',
      eyebrow: '10 · ОТПРАВКА ОТВЕТА',
      title: 'Подготовка и отправка предложения',
      screenshot: {
        id: '10-prepare-proposal',
        src: '/assets/handbook/ru/10-prepare-proposal.webp',
        alt: 'Форма ответа с выбором Предложить вариант и кнопкой Отправить предложение',
        width: 388,
        height: 885,
        callouts: [
          { num: 1, leftPct: 51.03, topPct: 42.55, widthPct: 43.56, heightPct: 4.97 },
          { num: 2, leftPct: 5.41, topPct: 92.77, widthPct: 89.18, heightPct: 5.42 },
        ],
      },
      steps: [
        'Оставьте Принять по запросу или выберите Предложить вариант для другой даты.',
        'Укажите состав программы и цену (без контактов), затем Отправить предложение.',
      ],
      warning: 'Телефоны, почта, ссылки и WhatsApp/Viber автоматически блокируют отправку.',
    },
    {
      pageId: 'page_11',
      number: '11',
      eyebrow: '11 · ПРЯМОЙ КОНТАКТ',
      title: 'Подтверждение гостя и прямой контакт',
      screenshot: {
        id: '11-visitor-confirmation',
        src: '/assets/handbook/ru/11-visitor-confirmation.webp',
        alt: 'Карточка подтверждения с бордовой кнопкой Подтвердить получение',
        width: 356,
        height: 340,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 84.55, widthPct: 85.96, heightPct: 14.12 },
        ],
      },
      steps: [
        'Отправленное предложение не является бронью, пока гость не выберет вас.',
        'Нажмите Подтвердить получение, чтобы открыть прямые контакты гостя.',
      ],
      outcome: 'Встречу и оплату вы согласуете напрямую — 100% ваши, 0% комиссии.',
    },
  ],
  dosAndDonts: {
    pageId: 'page_12',
    number: '12',
    eyebrow: '12 · ПАМЯТКА',
    title: 'Главные правила',
    doHeading: 'ДЕЛАЙТЕ',
    dos: [
      'Отправьте Паспорт на проверку после заполнения полей.',
      'Отвечайте на назначенные запросы за 30 минут.',
      'Укажите состав услуги и общую цену или цену с гостя.',
      'Подтвердите получение, чтобы открыть контакты гостя.',
    ],
    dontHeading: 'НЕ ДЕЛАЙТЕ',
    donts: [
      'Не пишите телефон, почту, ссылки или WhatsApp в тексте.',
      'Не считайте черновик или ответ подтверждённой бронью.',
      'Соблюдайте лимиты: 200 слов и 12 мест приоритета.',
    ],
    footerNote: 'Условия и расчёты — напрямую между вами и гостями.',
  },
  contents: [
    { pageId: 'page_01', number: '01', title: 'Добро пожаловать в IDEMO' },
    { pageId: 'page_02', number: '02', title: 'Заполнение Паспорта партнёра' },
    { pageId: 'page_03', number: '03', title: 'Фото, представление и лицензии' },
    { pageId: 'page_04', number: '04', title: 'Языки, транспорт и регион работы' },
    { pageId: 'page_05', number: '05', title: 'Выбор специализации и приоритетов' },
    { pageId: 'page_06', number: '06', title: 'Отправка Паспорта на одобрение' },
    { pageId: 'page_07', number: '07', title: 'Предложение своих рекомендаций' },
    { pageId: 'page_08', number: '08', title: 'Создание частных предложений' },
    { pageId: 'page_09', number: '09', title: 'Доска открытых запросов гостей' },
    { pageId: 'page_10', number: '10', title: 'Подготовка и отправка предложения' },
    { pageId: 'page_11', number: '11', title: 'Подтверждение гостя и прямой контакт' },
    { pageId: 'page_12', number: '12', title: 'Главные правила работы' },
  ],
  labels: {
    outcomePrefix: 'Результат',
    warningPrefix: 'Важно',
    contentsTitle: 'Содержание справочника',
    contentsSubtitle: 'Перейдите сразу к любой из 12 страниц.',
  },
  controls: {
    contents: 'Оглавление',
    close: 'Закрыть',
    previousPage: 'Назад',
    nextPage: 'Далее',
    reducedMotionOn: 'Спокойно',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Переключить режим без анимации перелистывания',
    pageOf: (current, total) => `${String(current).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
    openBookAria: 'Открыть Справочник партнёра',
    dialogAria: 'Справочник партнёра',
  },
};

export default HANDBOOK_RU;
