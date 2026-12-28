/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Country-Specific Travel Support & SOS Directory (Serbia, Montenegro, Croatia, Hungary)
 * Strictly isolated per selected destination country — zero cross-country leaks.
 */

import type { CountryId } from '../config/countries';

export type LocalizedTextMap = Record<string, string>;

export interface EmergencyContactItem {
  id: string;
  label: LocalizedTextMap;
  number: string;
  dialHref: string;
  highlight?: boolean;
}

export interface ParkingZoneItem {
  id: string;
  colorClass: string;
  name: LocalizedTextMap;
  fee: string;
  duration: LocalizedTextMap;
  sms: string;
}

export interface LicensedTaxiFleetItem {
  id: string;
  name: string;
  detail: LocalizedTextMap;
  dialNumber: string;
}

export interface DiplomaticEmbassyItem {
  code: string;
  optionLabel: string;
  name: LocalizedTextMap;
  address: string;
  phone: string;
  emergencyPhone: string;
}

export type TravelSupportTier = 'full' | 'minimal_emergency_112';

export interface CountryTravelSupportConfig {
  countryId: CountryId;
  supportTier?: TravelSupportTier;
  officialReferenceUrl?: string;
  badge: LocalizedTextMap;
  operatorNotice: LocalizedTextMap;
  emergencyContacts: EmergencyContactItem[];
  parkingTitle: LocalizedTextMap;
  parkingSubtitle: LocalizedTextMap;
  plateLabel: LocalizedTextMap;
  platePlaceholder: string;
  parkingZones: ParkingZoneItem[];
  taxiTitle: LocalizedTextMap;
  taxiTip: LocalizedTextMap;
  taxis: LicensedTaxiFleetItem[];
  embassyTitle: LocalizedTextMap;
  embassyAddressLabel: LocalizedTextMap;
  embassies: DiplomaticEmbassyItem[];
}

export const SOS_UI_STRINGS: Record<
  string,
  {
    title: string;
    subtitle: string;
    emergency_title: string;
    taxi_button: string;
    embassy_select: string;
    embassy_phone: string;
    embassy_sos: string;
    call_action: string;
    copy_directive: string;
    copied: string;
    sms_recipient: string;
    sms_body: string;
    start_sms_payment: string;
    sms_helper: string;
    sms_fallback: string;
  }
> = {
  en: {
    title: 'Concierge SOS & Travel Support',
    subtitle: 'Crisis numbers, licensed local transport, parking tools and diplomatic support.',
    emergency_title: 'Crisis & First Response',
    taxi_button: 'Direct Dial',
    embassy_select: 'Select Nationality',
    embassy_phone: 'Inquiries',
    embassy_sos: '24/7 Diplomatic Emergencies',
    call_action: 'Call',
    copy_directive: 'Tap to copy plate for SMS',
    copied: 'Copied!',
    sms_recipient: 'SMS Recipient Number',
    sms_body: 'SMS Content Body',
    start_sms_payment: 'Start SMS Payment',
    sms_helper: 'Your phone will open Messages. Review and send the SMS yourself.',
    sms_fallback: 'SMS not opening? Copy the details and send manually.',
  },
  sr: {
    title: 'SOS i putna asistencija',
    subtitle: 'Hitne službe, licencirani gradski prevoz, servis za parking i diplomatska predstavništva.',
    emergency_title: 'Službe prvog odgovora',
    taxi_button: 'Pozovi odmah',
    embassy_select: 'Izaberite državljanstvo',
    embassy_phone: 'Kancelarija',
    embassy_sos: 'Konzularni dežurni telefon',
    call_action: 'Pozovi',
    copy_directive: 'Kopiraj tablice za slanje SMS-a',
    copied: 'Kopirano!',
    sms_recipient: 'SMS broj primaoca',
    sms_body: 'Sadržaj SMS poruke',
    start_sms_payment: 'Započni plaćanje SMS-om',
    sms_helper: 'Vaš telefon će otvoriti Poruke. Pregledajte i sami pošaljite SMS.',
    sms_fallback: 'SMS se ne otvara? Kopirajte podatke i pošaljite ručno.',
  },
  hu: {
    title: 'SOS és utazási támogatás',
    subtitle: 'Segélyhívó számok, engedélyezett taxik, parkolási segédlet és diplomáciai képviseletek.',
    emergency_title: 'Segélyhívó és elsősegély',
    taxi_button: 'Hívás most',
    embassy_select: 'Válasszon állampolgárságot',
    embassy_phone: 'Központi szám',
    embassy_sos: '0–24 konzuli ügyelet',
    call_action: 'Hívás',
    copy_directive: 'Rendszám másolása SMS-hez',
    copied: 'Másolva!',
    sms_recipient: 'SMS címzett száma',
    sms_body: 'SMS üzenet szövege',
    start_sms_payment: 'SMS-parkolás indítása',
    sms_helper: 'A telefon megnyitja az Üzenetek alkalmazást. Ellenőrizze, majd küldje el az SMS-t.',
    sms_fallback: 'Nem nyílik meg az SMS? Másolja ki az adatokat és küldje el kézzel.',
  },
  es: {
    title: 'Soporte de Viaje & SOS',
    subtitle: 'Números de rescate, transporte oficial verificado, asistente de parking y consulados.',
    emergency_title: 'Servicios de Emergencia',
    taxi_button: 'Llamada Directa',
    embassy_select: 'Seleccionar Nacionalidad',
    embassy_phone: 'Consultas Ordinarias',
    embassy_sos: 'Emergencia Consular 24/7',
    call_action: 'Llamar',
    copy_directive: 'Copiar matrícula para SMS',
    copied: '¡Copiado!',
    sms_recipient: 'Número destinatario SMS',
    sms_body: 'Texto del SMS',
    start_sms_payment: 'Iniciar Pago por SMS',
    sms_helper: 'Se abrirá la aplicación de Mensajes. Revise y envíe el SMS usted mismo.',
    sms_fallback: '¿No se abre el SMS? Copie los detalles y envíelo manualmente.',
  },
  de: {
    title: 'SOS & Reiseunterstützung',
    subtitle: 'Notfallnummern, lizenzierter Transport, Parkschein-Assistent und Botschaften.',
    emergency_title: 'Krisen- & Notrufnummern',
    taxi_button: 'Direkt anrufen',
    embassy_select: 'Nationalität wählen',
    embassy_phone: 'Sekretariat',
    embassy_sos: '24-Stunden-Bereitschaft',
    call_action: 'Anrufen',
    copy_directive: 'Kopieren, um SMS zu senden',
    copied: 'Kopiert!',
    sms_recipient: 'SMS-Empfängernummer',
    sms_body: 'SMS-Text',
    start_sms_payment: 'SMS-Zahlung starten',
    sms_helper: 'Ihre Nachrichten-App wird geöffnet. Bitte prüfen und senden Sie die SMS selbst.',
    sms_fallback: 'SMS öffnet sich nicht? Kopieren Sie die Daten und senden Sie manuell.',
  },
  ru: {
    title: 'Центр помощи и SOS-консьерж',
    subtitle: 'Телефоны спасения, сертифицированный транспорт, парковка и посольства.',
    emergency_title: 'Экстренные службы',
    taxi_button: 'Позвонить',
    embassy_select: 'Выберите гражданство',
    embassy_phone: 'Канцелярия',
    embassy_sos: 'Круглосуточный телефон экстренной связи',
    call_action: 'Позвонить',
    copy_directive: 'Скопировать номер для SMS',
    copied: 'Скопировано!',
    sms_recipient: 'Номер получателя SMS',
    sms_body: 'Текст SMS',
    start_sms_payment: 'Начать оплату по SMS',
    sms_helper: 'Ваш телефон откроет приложение сообщений. Пожалуйста, проверьте и отправьте SMS самостоятельно.',
    sms_fallback: 'SMS не открывается? Скопируйте данные и отправьте вручную.',
  },
  zh: {
    title: '尊享领事保护与应急支持',
    subtitle: '提供即时紧急联络、认证正规交通、停车助手和外交领保通道。',
    emergency_title: '紧急求救第一安全响应',
    taxi_button: '一键呼叫',
    embassy_select: '选择您的国籍 / 国别',
    embassy_phone: '正常办公咨询电话',
    embassy_sos: '24小时领事保护与协助',
    call_action: '拨打',
    copy_directive: '点击复制车牌并发短信',
    copied: '已复制到剪贴板',
    sms_recipient: '短信接收号码',
    sms_body: '短信内容',
    start_sms_payment: '开始短信支付',
    sms_helper: '您的手机将打开短信应用。请核对并自行发送短信。',
    sms_fallback: '无法打开短信？请复制内容并手动发送。',
  },
};

export const COUNTRY_TRAVEL_SUPPORT_CONFIG: Record<CountryId, CountryTravelSupportConfig> = {
  serbia: {
    countryId: 'serbia',
    badge: {
      en: 'EXPO Verified Protocol',
      sr: 'Verifikovan EXPO protokol',
      es: 'Protocolo EXPO Verificado',
      de: 'EXPO-zertifiziertes Protokoll',
      ru: 'Подтверждено стандартами ЭКСПО',
      zh: '世博会实名认证救助规范',
    },
    operatorNotice: {
      en: 'Operators support English and regional EXPO languages.',
      sr: 'Operateri govore srpski, engleski i jezike zemalja učesnica EXPO.',
      es: 'Los operadores disponen de inglés y lenguas oficiales de la EXPO.',
      de: 'Die Mitarbeiter sprechen Serbisch, Englisch und wichtige Messesprachen.',
      ru: 'Операторы поддерживают сербский, английский и официальные языки ЭКСПО.',
      zh: '接线员支持英语以及世博会官方代表国语言沟通。',
    },
    emergencyContacts: [
      {
        id: 'universal',
        label: {
          en: 'Universal Rescue',
          sr: 'Jedinstveni broj za hitne slučajeve',
          es: 'Emergencia Universal',
          de: 'Euro-Notruf',
          ru: 'Единый телефон спасения',
          zh: '通用紧急求助热线',
        },
        number: '112',
        dialHref: 'tel:112',
        highlight: true,
      },
      {
        id: 'police',
        label: {
          en: 'Police Department',
          sr: 'Policija',
          es: 'Policía Nacional',
          de: 'Polizei / Notruf',
          ru: 'Полиция Сербии',
          zh: '国家警察总署',
        },
        number: '192',
        dialHref: 'tel:192',
      },
      {
        id: 'fire',
        label: {
          en: 'Fire Rescue Service',
          sr: 'Vatrogasna služba',
          es: 'Cuerpo de Bomberos',
          de: 'Feuerwehr',
          ru: 'Пожарная служба',
          zh: '消防救灾急救',
        },
        number: '193',
        dialHref: 'tel:193',
      },
      {
        id: 'medical',
        label: {
          en: 'Medical Emergencies',
          sr: 'Hitna medicinska pomoć',
          es: 'Urgencias Médicas',
          de: 'Rettungsdienst / Notarzt',
          ru: 'Скорая медицинская помощь',
          zh: '突发医疗救护',
        },
        number: '194',
        dialHref: 'tel:194',
      },
      {
        id: 'road',
        label: {
          en: 'Roadside Assistance (AMSS)',
          sr: 'Pomoć na putu (AMSS)',
          es: 'Asistencia en Carretera (AMSS)',
          de: 'Pannenhilfe (AMSS)',
          ru: 'Помощь на дорогах (AMSS)',
          zh: 'AMSS道路紧急救援',
        },
        number: '1987',
        dialHref: 'tel:1987',
      },
    ],
    parkingTitle: {
      en: 'Belgrade Smart Parking Assistant',
      sr: 'Pomoćnik za plaćanje parkinga (Beograd)',
      es: 'Asistente de Aparcamiento Belgrado',
      de: 'Belgrader Parkschein-Assistent',
      ru: 'Калькулятор парковки Белграда',
      zh: '贝尔格莱德市区智能停车帮手',
    },
    parkingSubtitle: {
      en: 'SMS to designated code based on area paint colors. Free after 9:00 PM and Sundays.',
      sr: 'Pošaljite SMS sa tablicama na određen broj u zavisnosti od boje zone na asfaltu.',
      es: 'Envíe un SMS con su matrícula según el color pintado en el suelo. Gratis tras las 21H y domingos.',
      de: 'Senden Sie Ihr Kennzeichen per SMS an den Zonen-Code. Kostenlos nach 21 Uhr und sonntags.',
      ru: 'Отправьте SMS с госномером на номер зоны. Бесплатно после 21:00 и по воскресеньям.',
      zh: '请输入完整车牌发至对应颜色代表的短信编码。工作日21点后及周日全天免费。',
    },
    plateLabel: {
      en: 'Enter License Plate (e.g., BG123XX)',
      sr: 'Unesite registarske tablice (npr. BG123XX)',
      es: 'Introduzca su Matrícula (ej: BG123XX)',
      de: 'Kennzeichen eingeben (z. B. BG123XX)',
      ru: 'Введите госномер машины (например, BG123XX)',
      zh: '输入车牌号（如：BG123XX）',
    },
    platePlaceholder: 'BG123XX',
    parkingZones: [
      {
        id: 'red',
        colorClass: 'bg-[#E53935]',
        name: { en: 'Red Zone (Zone 1)', sr: 'Crvena zona (Zona 1)', es: 'Zona Roja', de: 'Rote Zone', ru: 'Красная зона', zh: '红色区域' },
        fee: '60 RSD / hr',
        duration: { en: 'Max 1 hr', sr: 'Maks. 1 sat', es: 'Máx. 1 h', de: 'Max. 1 Std.', ru: 'Макс. 1 ч', zh: '限1小时' },
        sms: '9111',
      },
      {
        id: 'yellow',
        colorClass: 'bg-[#FBC02D]',
        name: { en: 'Yellow Zone (Zone 2)', sr: 'Žuta zona (Zona 2)', es: 'Zona Amarilla', de: 'Gelbe Zone', ru: 'Желтая зона', zh: '黄色区域' },
        fee: '48 RSD / hr',
        duration: { en: 'Max 2 hr', sr: 'Maks. 2 sata', es: 'Máx. 2 h', de: 'Max. 2 Std.', ru: 'Макс. 2 ч', zh: '限2小时' },
        sms: '9112',
      },
      {
        id: 'green',
        colorClass: 'bg-[#43A047]',
        name: { en: 'Green Zone (Zone 3)', sr: 'Zelena zona (Zona 3)', es: 'Zona Verde', de: 'Grüne Zone', ru: 'Зеленая зона', zh: '绿色区域' },
        fee: '41 RSD / hr',
        duration: { en: 'Max 3 hr', sr: 'Maks. 3 sata', es: 'Máx. 3 h', de: 'Max. 3 Std.', ru: 'Макс. 3 ч', zh: '限3小时' },
        sms: '9113',
      },
      {
        id: 'blue',
        colorClass: 'bg-[#1E88E5]',
        name: { en: 'Blue Zone (No limit)', sr: 'Plava zona (Bez limita)', es: 'Zona Azul', de: 'Blaue Zone', ru: 'Синяя зона', zh: '蓝色区域' },
        fee: '31 RSD / hr',
        duration: { en: 'No limit', sr: 'Bez limita', es: 'Sin límite', de: 'Unbegrenzt', ru: 'Без лимита', zh: '不限时' },
        sms: '9119',
      },
    ],
    taxiTitle: {
      en: 'Curated Licensed Fleets',
      sr: 'Sertifikovana taksi udruženja',
      es: 'Flotas de Taxis Certificadas',
      de: 'Sichere Taxi-Dienste',
      ru: 'Лицензированные службы такси',
      zh: '世博会认证正规出租车队',
    },
    taxiTip: {
      en: 'Only use taxi stands with TX license plates. Avoid unsolicited drivers at exit gates.',
      sr: "Koristite isključivo vozila sa 'TX' na registarskim tablicama. Izbegavajte divlje taksiste.",
      es: "Haga uso de vehículos con placas certificadas 'TX'. Evite conductores informales.",
      de: "Nutzen Sie nur Fahrzeuge mit 'TX'-Kennzeichen am Ende. Niemals freie Fahrer ansprechen.",
      ru: "Выбирайте машины исключительно с буквами 'TX' на номерах во избежание обмана.",
      zh: '请务必选乘车牌尾号带有“TX”的正规车辆。严禁搭乘航站楼外的无证拉客车。',
    },
    taxis: [
      {
        id: 'pink-taxi',
        name: 'Pink Taxi Belgrade',
        detail: {
          en: 'Fleet dial: 19803 / Viber available',
          sr: 'Poziv: 19803 / dostupan Viber',
          es: 'Central: 19803 / Viber disponible',
          de: 'Zentrale: 19803 / Viber verfügbar',
          ru: 'Диспетчерская: 19803 / Viber',
          zh: '叫车专线：19803 / 支持 Viber',
        },
        dialNumber: '19803',
      },
      {
        id: 'naxis-taxi',
        name: 'Naxis Taxi Belgrade',
        detail: {
          en: 'Premium English: +381 11 6305555',
          sr: 'Korisnički servis: +381 11 6305555',
          es: 'Atención en inglés: +381 11 6305555',
          de: 'Englischsprachig: +381 11 6305555',
          ru: 'Англоязычная линия: +381 11 6305555',
          zh: '英语专线：+381 11 6305555',
        },
        dialNumber: '+381116305555',
      },
    ],
    embassyTitle: {
      en: 'Diplomatic Concierge Referral',
      sr: 'Diplomatska i konzularna predstavništva',
      es: 'Oficinas Consulares en Belgrado',
      de: 'Diplomatischer Notdienst (Belgrad)',
      ru: 'Дипломатическая поддержка (Белград)',
      zh: '各国驻塞尔维亚使领馆联络',
    },
    embassyAddressLabel: {
      en: 'Belgrade Address',
      sr: 'Adresa u Beogradu',
      es: 'Dirección en Belgrado',
      de: 'Adresse in Belgrad',
      ru: 'Адрес в Белграде',
      zh: '贝尔格莱德馆址',
    },
    embassies: [
      {
        code: 'de',
        optionLabel: '🇩🇪 Germany (Deutschland)',
        name: {
          en: 'Embassy of the Federal Republic of Germany',
          sr: 'Ambasada Savezne Republike Nemačke',
          de: 'Botschaft der Bundesrepublik Deutschland',
          es: 'Embajada de la República Federal de Alemania',
          ru: 'Посольство Федеративной Республики Германия',
          zh: '德意志联邦共和国大使馆',
        },
        address: 'Kneza Miloša 74-76, Beograd',
        phone: '+381 11 3064000',
        emergencyPhone: '+381 63 214363',
      },
      {
        code: 'es',
        optionLabel: '🇪🇸 Spain (España)',
        name: {
          en: 'Embassy of the Kingdom of Spain',
          sr: 'Ambasada Kraljevine Španije',
          de: 'Botschaft des Königreichs Spanien',
          es: 'Embajada del Reino de España',
          ru: 'Посольство Королевства Испания',
          zh: '西班牙王国大使馆',
        },
        address: 'Prote Mateje 45, Beograd',
        phone: '+381 11 3440231',
        emergencyPhone: '+381 63 285032',
      },
      {
        code: 'us',
        optionLabel: '🇺🇸 USA (United States)',
        name: {
          en: 'Embassy of the United States of America',
          sr: 'Ambasada Sjedinjenih Američkih Država',
          de: 'Botschaft der Vereinigten Staaten von Amerika',
          es: 'Embajada de los Estados Unidos',
          ru: 'Посольство Соединенных Штатов Америки',
          zh: '美利坚合众国大使馆',
        },
        address: 'Bulevar kneza Aleksandra Karađorđevića 92, Beograd',
        phone: '+381 11 7064000',
        emergencyPhone: '+381 11 7064000',
      },
      {
        code: 'cn',
        optionLabel: '🇨🇳 China (中华人民共和国)',
        name: {
          en: "Embassy of the People's Republic of China",
          sr: 'Ambasada Narodne Republike Kine',
          de: 'Botschaft der Volksrepublik China',
          es: 'Embajada de la República Popular China',
          ru: 'Посольство Китайской Народной Республики',
          zh: '中华人民共和国大使馆',
        },
        address: 'Užička 25, Beograd',
        phone: '+381 11 3695000',
        emergencyPhone: '+381 63 435555',
      },
      {
        code: 'ru',
        optionLabel: '🇷🇺 Russia (Россия)',
        name: {
          en: 'Embassy of the Russian Federation',
          sr: 'Ambasada Ruske Federacije',
          de: 'Botschaft der Russischen Föderation',
          es: 'Embajada de la Federación de Rusia',
          ru: 'Посольство Российской Федерации',
          zh: '俄罗斯联邦大使馆',
        },
        address: 'Deligradska 32, Beograd',
        phone: '+381 11 3611090',
        emergencyPhone: '+381 63 385034',
      },
      {
        code: 'uk',
        optionLabel: '🇬🇧 United Kingdom (UK)',
        name: {
          en: 'Embassy of the United Kingdom',
          sr: 'Ambasada Ujedinjenog Kraljevstva',
          de: 'Botschaft des Vereinigten Königreichs',
          es: 'Embajada del Reino Unido',
          ru: 'Посольство Великобритании',
          zh: '英国大使馆',
        },
        address: 'Resavska 46, Beograd',
        phone: '+381 11 3060900',
        emergencyPhone: '+381 62 214902',
      },
    ],
  },

  montenegro: {
    countryId: 'montenegro',
    badge: {
      en: 'Montenegro Safety Protocol',
      sr: 'Verifikovan protokol · Crna Gora',
      es: 'Protocolo Verificado · Montenegro',
      de: 'Geprüftes Protokoll · Montenegro',
      ru: 'Протокол безопасности · Черногория',
      zh: '黑山官方应急安全指南',
    },
    operatorNotice: {
      en: '112 dispatch across Montenegro supports Montenegrin and English 24/7, including coastal and mountain rescue coordination.',
      sr: 'Dispečeri na broju 112 širom Crne Gore govore crnogorski i engleski 24/7, uključujući koordinaciju na moru i planinama.',
      es: 'El centro 112 en Montenegro atiende en montenegrino e inglés 24/7, incluyendo rescate costero y de montaña.',
      de: 'Die Notrufzentrale 112 in Montenegro spricht Montenegrinisch und Englisch (24/7), inkl. Küsten- und Bergrettung.',
      ru: 'Служба 112 в Черногории работает круглосуточно на черногорском и английском языках, включая спасение на море и в горах.',
      zh: '黑山112全天候支持黑山语和英语接警，涵盖海岸与山地救援协调。',
    },
    emergencyContacts: [
      {
        id: 'universal',
        label: {
          en: 'Universal Rescue (EU 112)',
          sr: 'Jedinstveni broj za hitne slučajeve',
          es: 'Emergencia Universal',
          de: 'Euro-Notruf',
          ru: 'Единый номер спасения',
          zh: '通用紧急求助热线',
        },
        number: '112',
        dialHref: 'tel:112',
        highlight: true,
      },
      {
        id: 'police',
        label: {
          en: 'Police (Montenegro)',
          sr: 'Policija',
          es: 'Policía',
          de: 'Polizei',
          ru: 'Полиция Черногории',
          zh: '黑山警察',
        },
        number: '122',
        dialHref: 'tel:122',
      },
      {
        id: 'fire',
        label: {
          en: 'Fire & Mountain Rescue',
          sr: 'Služba zaštite i spašavanja',
          es: 'Bomberos y Rescate',
          de: 'Feuerwehr & Rettung',
          ru: 'Пожарная служба',
          zh: '消防与救援',
        },
        number: '123',
        dialHref: 'tel:123',
      },
      {
        id: 'medical',
        label: {
          en: 'Medical Emergencies',
          sr: 'Hitna medicinska pomoć',
          es: 'Urgencias Médicas',
          de: 'Rettungsdienst / Notarzt',
          ru: 'Скорая медицинская помощь',
          zh: '医疗急救',
        },
        number: '124',
        dialHref: 'tel:124',
      },
      {
        id: 'road',
        label: {
          en: 'Roadside Assistance (AMSCG)',
          sr: 'Pomoć na putu (AMSCG)',
          es: 'Asistencia en Carretera (AMSCG)',
          de: 'Pannenhilfe (AMSCG)',
          ru: 'Помощь на дорогах (AMSCG)',
          zh: 'AMSCG 道路救援',
        },
        number: '19807',
        dialHref: 'tel:19807',
      },
      {
        id: 'maritime',
        label: {
          en: 'Maritime Rescue (UPSUL)',
          sr: 'Pomorska sigurnost (UPSUL)',
          es: 'Salvamento Marítimo (UPSUL)',
          de: 'Seenotrettung (UPSUL)',
          ru: 'Спасение на море (UPSUL)',
          zh: '海上救援 (UPSUL)',
        },
        number: '129',
        dialHref: 'tel:129',
      },
    ],
    parkingTitle: {
      en: 'Montenegro Smart Parking Assistant',
      sr: 'Pomoćnik za parking · Crna Gora',
      es: 'Asistente de Aparcamiento Montenegro',
      de: 'Parkschein-Assistent Montenegro',
      ru: 'Помощник по парковке Черногории',
      zh: '黑山智能停车助手',
    },
    parkingSubtitle: {
      en: 'Podgorica SMS zone codes below (EUR). On the coast (Kotor, Budva, Tivat, Herceg Novi), check the local 5-digit SMS code on the street sign or pay at the ramp kiosk.',
      sr: 'Podgoričke SMS zone su navedene ispod (EUR). Na primorju (Kotor, Budva, Tivat, Herceg Novi) provjerite lokalni 5-cifreni kod na tabli ili platite na rampi.',
      es: 'Códigos SMS de Podgorica abajo (EUR). En la costa (Kotor, Budva, Tivat), verifique el código de 5 dígitos en la señal local o pague en cabina.',
      de: 'Podgorica-SMS-Zonen unten (EUR). An der Küste (Kotor, Budva, Tivat) den lokalen 5-stelligen Code am Schild prüfen oder am Automaten zahlen.',
      ru: 'SMS-коды зон Подгорицы указаны ниже (EUR). На побережье (Котор, Будва, Тиват) проверяйте 5-значный код на знаке или оплачивайте у шлагбаума.',
      zh: '下方为波德戈里察短信停车分区（欧元计费）。在科托尔、布德瓦、蒂瓦特等沿海城镇，请查看路牌上的本地5位短信码或现场缴费。',
    },
    plateLabel: {
      en: 'Enter License Plate (e.g., PG123AB)',
      sr: 'Unesite registarske tablice (npr. PG123AB)',
      es: 'Introduzca su Matrícula (ej: PG123AB)',
      de: 'Kennzeichen eingeben (z. B. PG123AB)',
      ru: 'Введите госномер (например, PG123AB)',
      zh: '输入车牌号（如：PG123AB）',
    },
    platePlaceholder: 'PG123AB',
    parkingZones: [
      {
        id: 'me-zone1',
        colorClass: 'bg-[#E53935]',
        name: { en: 'Zone I (Podgorica Center)', sr: 'Zona I (Centar Podgorice)', es: 'Zona I (Podgorica)', de: 'Zone I (Podgorica)', ru: 'Зона I (Подгорица)', zh: '一区（波德戈里察市中心）' },
        fee: '0.60 EUR / hr',
        duration: { en: 'Max 1 hr', sr: 'Maks. 1 sat', es: 'Máx. 1 h', de: 'Max. 1 Std.', ru: 'Макс. 1 ч', zh: '限1小时' },
        sms: '14551',
      },
      {
        id: 'me-zone2',
        colorClass: 'bg-[#FBC02D]',
        name: { en: 'Zone II (Podgorica)', sr: 'Zona II (Podgorica)', es: 'Zona II (Podgorica)', de: 'Zone II (Podgorica)', ru: 'Зона II (Подгорица)', zh: '二区（波德戈里察）' },
        fee: '0.50 EUR / hr',
        duration: { en: 'Max 2 hr', sr: 'Maks. 2 sata', es: 'Máx. 2 h', de: 'Max. 2 Std.', ru: 'Макс. 2 ч', zh: '限2小时' },
        sms: '14552',
      },
      {
        id: 'me-zone3',
        colorClass: 'bg-[#43A047]',
        name: { en: 'Zone III (Podgorica)', sr: 'Zona III (Podgorica)', es: 'Zona III (Podgorica)', de: 'Zone III (Podgorica)', ru: 'Зона III (Подгорица)', zh: '三区（波德戈里察）' },
        fee: '0.40 EUR / hr',
        duration: { en: 'Max 3 hr', sr: 'Maks. 3 sata', es: 'Máx. 3 h', de: 'Max. 3 Std.', ru: 'Макс. 3 ч', zh: '限3小时' },
        sms: '14553',
      },
    ],
    taxiTitle: {
      en: 'Licensed Montenegro Taxi Fleets',
      sr: 'Licencirana taksi udruženja u Crnoj Gori',
      es: 'Taxis Oficiales en Montenegro',
      de: 'Lizenzierte Taxis in Montenegro',
      ru: 'Лицензированные такси Черногории',
      zh: '黑山正规认证出租车队',
    },
    taxiTip: {
      en: 'Choose marked company taxis with TX plates and confirm the taximeter is running—especially at Podgorica & Tivat airports and Kotor/Budva ports.',
      sr: 'Birajte označena taksi vozila sa TX tablicama i provjerite da je taksimetar uključen — posebno na aerodromima Podgorica i Tivat i kod luka.',
      es: 'Elija taxis oficiales con matrícula TX y verifique que el taxímetro esté encendido, especialmente en aeropuertos y puertos.',
      de: 'Nutzen Sie offizielle Taxis mit TX-Kennzeichen und achten Sie auf ein eingeschaltetes Taxameter, besonders an Flughäfen und Häfen.',
      ru: 'Пользуйтесь официальными такси с номерами TX и проверяйте включение счётчика — особенно в аэропортах Подгорицы и Тивата.',
      zh: '请选择带有TX车牌与公司标识的正规出租车并确认打表计价，尤其在波德戈里察、蒂瓦特机场及科托尔港口。',
    },
    taxis: [
      {
        id: 'me-redline',
        name: 'Red Line Taxi (Podgorica)',
        detail: {
          en: '24/7 dispatch: 19714 / Viber +382 67 019 714',
          sr: 'Dispečer 24/7: 19714 / Viber +382 67 019 714',
          es: 'Central 24/7: 19714 / Viber +382 67 019 714',
          de: 'Zentrale 24/7: 19714 / Viber +382 67 019 714',
          ru: 'Диспетчерская 24/7: 19714 / Viber +382 67 019 714',
          zh: '24小时调度：19714 / Viber +382 67 019 714',
        },
        dialNumber: '+38267019714',
      },
      {
        id: 'me-nas',
        name: 'Naš Taxi (Podgorica)',
        detail: {
          en: '24/7 dispatch: 19716 / +382 67 019 716',
          sr: 'Dispečer 24/7: 19716 / +382 67 019 716',
          es: 'Central 24/7: 19716 / +382 67 019 716',
          de: 'Zentrale 24/7: 19716 / +382 67 019 716',
          ru: 'Диспетчерская 24/7: 19716 / +382 67 019 716',
          zh: '24小时调度：19716 / +382 67 019 716',
        },
        dialNumber: '+38267019716',
      },
      {
        id: 'me-kotor',
        name: 'Red Taxi (Kotor & Boka Bay)',
        detail: {
          en: 'Bay dispatch: 19719 / +382 67 019 719',
          sr: 'Boka dispečer: 19719 / +382 67 019 719',
          es: 'Bahía de Kotor: 19719 / +382 67 019 719',
          de: 'Bucht von Kotor: 19719 / +382 67 019 719',
          ru: 'Бока-Которска: 19719 / +382 67 019 719',
          zh: '科托尔湾调度：19719 / +382 67 019 719',
        },
        dialNumber: '+38267019719',
      },
    ],
    embassyTitle: {
      en: 'Diplomatic Missions in Podgorica',
      sr: 'Diplomatska predstavništva u Podgorici',
      es: 'Misiones Diplomáticas en Podgorica',
      de: 'Diplomatische Vertretungen in Podgorica',
      ru: 'Дипломатические миссии в Подгорице',
      zh: '各国驻黑山（波德戈里察）使领馆',
    },
    embassyAddressLabel: {
      en: 'Podgorica Address',
      sr: 'Adresa u Podgorici',
      es: 'Dirección en Podgorica',
      de: 'Adresse in Podgorica',
      ru: 'Адрес в Подгорице',
      zh: '波德戈里察馆址',
    },
    embassies: [
      {
        code: 'de',
        optionLabel: '🇩🇪 Germany (Deutschland)',
        name: {
          en: 'Embassy of the Federal Republic of Germany',
          sr: 'Ambasada Savezne Republike Njemačke',
          de: 'Botschaft der Bundesrepublik Deutschland',
          es: 'Embajada de la República Federal de Alemania',
          ru: 'Посольство Федеративной Республики Германия',
          zh: '德意志联邦共和国驻黑山大使馆',
        },
        address: 'Hercegovačka 10, 81000 Podgorica',
        phone: '+382 20 441 000',
        emergencyPhone: '+382 69 011 268',
      },
      {
        code: 'us',
        optionLabel: '🇺🇸 USA (United States)',
        name: {
          en: 'Embassy of the United States of America',
          sr: 'Ambasada Sjedinjenih Američkih Država',
          de: 'Botschaft der Vereinigten Staaten von Amerika',
          es: 'Embajada de los Estados Unidos',
          ru: 'Посольство Соединенных Штатов Америки',
          zh: '美利坚合众国驻黑山大使馆',
        },
        address: 'Džona Džeksona 2, 81000 Podgorica',
        phone: '+382 20 410 500',
        emergencyPhone: '+382 20 410 500',
      },
      {
        code: 'uk',
        optionLabel: '🇬🇧 United Kingdom (UK)',
        name: {
          en: 'British Embassy Podgorica',
          sr: 'Britanska ambasada Podgorica',
          de: 'Britische Botschaft Podgorica',
          es: 'Embajada Británica en Podgorica',
          ru: 'Посольство Великобритании в Подгорице',
          zh: '英国驻黑山大使馆',
        },
        address: 'Ulcinjska 8, 81000 Podgorica',
        phone: '+382 20 420 100',
        emergencyPhone: '+382 20 420 100',
      },
      {
        code: 'it',
        optionLabel: '🇮🇹 Italy (Italia)',
        name: {
          en: 'Embassy of the Italian Republic',
          sr: 'Ambasada Republike Italije',
          de: 'Botschaft der Italienischen Republik',
          es: 'Embajada de la República Italiana',
          ru: 'Посольство Итальянской Республики',
          zh: '意大利共和国驻黑山大使馆',
        },
        address: 'Džordža Vašingtona 26, 81000 Podgorica',
        phone: '+382 20 234 661',
        emergencyPhone: '+382 67 215 113',
      },
      {
        code: 'fr',
        optionLabel: '🇫🇷 France (EU Consular)',
        name: {
          en: 'Embassy of the French Republic',
          sr: 'Ambasada Republike Francuske',
          de: 'Botschaft der Französischen Republik',
          es: 'Embajada de la República Francesa',
          ru: 'Посольство Французской Республики',
          zh: '法兰西共和国驻黑山大使馆',
        },
        address: 'Atinska 35, 81000 Podgorica',
        phone: '+382 20 655 344',
        emergencyPhone: '+382 67 244 264',
      },
      {
        code: 'cn',
        optionLabel: '🇨🇳 China (中华人民共和国)',
        name: {
          en: "Embassy of the People's Republic of China",
          sr: 'Ambasada Narodne Republike Kine',
          de: 'Botschaft der Volksrepublik China',
          es: 'Embajada de la República Popular China',
          ru: 'Посольство Китайской Народной Республики',
          zh: '中华人民共和国驻黑山大使馆',
        },
        address: 'Radosava Burića 4A, 81000 Podgorica',
        phone: '+382 20 609 275',
        emergencyPhone: '+382 69 183 007',
      },
      {
        code: 'ru',
        optionLabel: '🇷🇺 Russia (Россия)',
        name: {
          en: 'Embassy of the Russian Federation',
          sr: 'Ambasada Ruske Federacije',
          de: 'Botschaft der Russischen Föderation',
          es: 'Embajada de la Federación de Rusia',
          ru: 'Посольство Российской Федерации',
          zh: '俄罗斯联邦驻黑山大使馆',
        },
        address: 'Veliše Mugoše 1, 81000 Podgorica',
        phone: '+382 20 272 460',
        emergencyPhone: '+382 68 852 110',
      },
    ],
  },

  croatia: {
    countryId: 'croatia',
    badge: {
      en: 'Croatia EU 112 Protocol',
      sr: 'Verificirani protokol · Hrvatska',
      es: 'Protocolo UE 112 · Croacia',
      de: 'EU-112-Protokoll · Kroatien',
      ru: 'Протокол ЕС 112 · Хорватия',
      zh: '克罗地亚欧盟112安全指南',
    },
    operatorNotice: {
      en: 'Croatia 112 operators provide 24/7 emergency dispatch in Croatian, English, German, Italian, Hungarian, and Czech.',
      sr: 'Operateri na broju 112 u Hrvatskoj pružaju 24/7 podršku na hrvatskom, engleskom, njemačkom, talijanskom, mađarskom i češkom.',
      es: 'Los operadores del 112 en Croacia atienden 24/7 en croata, inglés, alemán, italiano, húngaro y checo.',
      de: 'Die Notrufzentrale 112 in Kroatien hilft rund um die Uhr auf Kroatisch, Englisch, Deutsch, Italienisch, Ungarisch und Tschechisch.',
      ru: 'Операторы 112 в Хорватии работают 24/7 на хорватском, английском, немецком, итальянском, венгерском и чешском языках.',
      zh: '克罗地亚112全天候支持克罗地亚语、英语、德语、意大利语、匈牙利语和捷克语接警。',
    },
    emergencyContacts: [
      {
        id: 'universal',
        label: {
          en: 'Universal Rescue (EU 112)',
          sr: 'Jedinstveni europski broj 112',
          es: 'Emergencia Universal (UE 112)',
          de: 'Euro-Notruf (EU 112)',
          ru: 'Единый номер спасения (ЕС 112)',
          zh: '欧盟通用紧急热线 112',
        },
        number: '112',
        dialHref: 'tel:112',
        highlight: true,
      },
      {
        id: 'police',
        label: {
          en: 'Police (Croatia)',
          sr: 'Policija',
          es: 'Policía',
          de: 'Polizei',
          ru: 'Полиция Хорватии',
          zh: '克罗地亚警察',
        },
        number: '192',
        dialHref: 'tel:192',
      },
      {
        id: 'fire',
        label: {
          en: 'Fire Rescue Service',
          sr: 'Vatrogasci',
          es: 'Bomberos',
          de: 'Feuerwehr',
          ru: 'Пожарная служба',
          zh: '消防救援',
        },
        number: '193',
        dialHref: 'tel:193',
      },
      {
        id: 'medical',
        label: {
          en: 'Medical Emergencies',
          sr: 'Hitna medicinska služba',
          es: 'Urgencias Médicas',
          de: 'Rettungsdienst / Notarzt',
          ru: 'Скорая медицинская помощь',
          zh: '医疗急救',
        },
        number: '194',
        dialHref: 'tel:194',
      },
      {
        id: 'road',
        label: {
          en: 'Roadside Assistance (HAK)',
          sr: 'Pomoć na cesti (HAK)',
          es: 'Asistencia en Carretera (HAK)',
          de: 'Pannenhilfe (HAK)',
          ru: 'Помощь на дорогах (HAK)',
          zh: 'HAK 道路救援',
        },
        number: '1987',
        dialHref: 'tel:1987',
      },
      {
        id: 'sea',
        label: {
          en: 'Sea Search & Rescue (MRCC)',
          sr: 'Traganje i spašavanje na moru',
          es: 'Salvamento Marítimo (MRCC)',
          de: 'Seenotrettung (MRCC)',
          ru: 'Спасение на море (MRCC)',
          zh: '海上搜救 (MRCC)',
        },
        number: '195',
        dialHref: 'tel:195',
      },
    ],
    parkingTitle: {
      en: 'Croatia Smart Parking Assistant',
      sr: 'Pomoćnik za plaćanje parkinga · Hrvatska',
      es: 'Asistente de Aparcamiento Croacia',
      de: 'Parkschein-Assistent Kroatien',
      ru: 'Помощник по парковке Хорватии',
      zh: '克罗地亚智能停车助手',
    },
    parkingSubtitle: {
      en: 'Zagreb SMS zones below (EUR). Along the coast (Split, Dubrovnik, Zadar, Rovinj), check the 6-digit SMS code on the street sign or pay via Bmove / Aircash.',
      sr: 'Zagrebačke SMS zone su ispod (EUR). Na obali (Split, Dubrovnik, Zadar, Rovinj) provjerite 6-znamenkasti kod na tabli ili platite putem aplikacije Bmove / Aircash.',
      es: 'Zonas SMS de Zagreb abajo (EUR). En la costa (Split, Dubrovnik, Zadar, Rovinj), revise el código de 6 dígitos en la señal o use Bmove / Aircash.',
      de: 'Zagreber SMS-Zonen unten (EUR). An der Küste (Split, Dubrovnik, Zadar, Rovinj) den 6-stelligen Code am Schild prüfen oder per Bmove / Aircash zahlen.',
      ru: 'SMS-зоны Загреба ниже (EUR). На побережье (Сплит, Дубровник, Задар, Ровинь) смотрите 6-значный код на знаке или оплачивайте через Bmove / Aircash.',
      zh: '下方为萨格勒布短信停车分区（欧元计费）。在斯普利特、杜布罗夫尼克、扎达尔、罗维尼等沿海城市，请查看路牌6位短信码或使用 Bmove / Aircash 缴费。',
    },
    plateLabel: {
      en: 'Enter License Plate (e.g., ZG1234AB)',
      sr: 'Unesite registarske oznake (npr. ZG1234AB)',
      es: 'Introduzca su Matrícula (ej: ZG1234AB)',
      de: 'Kennzeichen eingeben (z. B. ZG1234AB)',
      ru: 'Введите госномер (например, ZG1234AB)',
      zh: '输入车牌号（如：ZG1234AB）',
    },
    platePlaceholder: 'ZG1234AB',
    parkingZones: [
      {
        id: 'hr-zone1',
        colorClass: 'bg-[#E53935]',
        name: { en: 'Zone I (Red — Zagreb)', sr: 'I. zona (Crvena — Zagreb)', es: 'Zona I (Roja — Zagreb)', de: 'Zone I (Rot — Zagreb)', ru: 'Зона I (Красная — Загреб)', zh: '一区（红区 · 萨格勒布）' },
        fee: '1.60 EUR / hr',
        duration: { en: 'Max 2 hr', sr: 'Maks. 2 sata', es: 'Máx. 2 h', de: 'Max. 2 Std.', ru: 'Макс. 2 ч', zh: '限2小时' },
        sms: '700101',
      },
      {
        id: 'hr-zone2',
        colorClass: 'bg-[#FBC02D]',
        name: { en: 'Zone II (Yellow — Zagreb)', sr: 'II. zona (Žuta — Zagreb)', es: 'Zona II (Amarilla — Zagreb)', de: 'Zone II (Gelb — Zagreb)', ru: 'Зона II (Желтая — Загреб)', zh: '二区（黄区 · 萨格勒布）' },
        fee: '0.70 EUR / hr',
        duration: { en: 'Max 3 hr', sr: 'Maks. 3 sata', es: 'Máx. 3 h', de: 'Max. 3 Std.', ru: 'Макс. 3 ч', zh: '限3小时' },
        sms: '700102',
      },
      {
        id: 'hr-zone3',
        colorClass: 'bg-[#43A047]',
        name: { en: 'Zone III (Green — Zagreb)', sr: 'III. zona (Zelena — Zagreb)', es: 'Zona III (Verde — Zagreb)', de: 'Zone III (Grün — Zagreb)', ru: 'Зона III (Зеленая — Загреб)', zh: '三区（绿区 · 萨格勒布）' },
        fee: '0.30 EUR / hr',
        duration: { en: 'No limit', sr: 'Bez limita', es: 'Sin límite', de: 'Unbegrenzt', ru: 'Без лимита', zh: '不限时' },
        sms: '700103',
      },
      {
        id: 'hr-zone4',
        colorClass: 'bg-[#1E88E5]',
        name: { en: 'Zone IV.2 (Daily — Zagreb)', sr: 'IV.2 zona (Dnevna — Zagreb)', es: 'Zona IV.2 (Diaria — Zagreb)', de: 'Zone IV.2 (Tagesticket — Zagreb)', ru: 'Зона IV.2 (Суточная — Загреб)', zh: 'IV.2区（全天 · 萨格勒布）' },
        fee: '1.30 EUR / day',
        duration: { en: 'Daily pass', sr: 'Dnevna karta', es: 'Pase diario', de: 'Tageskarte', ru: 'Дневной билет', zh: '全天票' },
        sms: '700107',
      },
    ],
    taxiTitle: {
      en: 'Licensed Croatia Taxi Fleets',
      sr: 'Licencirana taksi udruženja u Hrvatskoj',
      es: 'Taxis Oficiales en Croacia',
      de: 'Lizenzierte Taxis in Kroatien',
      ru: 'Лицензированные такси Хорватии',
      zh: '克罗地亚正规认证出租车队',
    },
    taxiTip: {
      en: 'Licensed taxis display an official price list inside the cabin and issue fiscal receipts. Bolt and Uber also operate widely across Zagreb, Split, Dubrovnik, and Zadar.',
      sr: 'Licencirani taksiji imaju istaknut službeni cjenik u vozilu i izdaju fiskalni račun. Bolt i Uber također rade u Zagrebu, Splitu, Dubrovniku i Zadru.',
      es: 'Los taxis oficiales muestran tarifas visibles y emiten recibo fiscal. Bolt y Uber también operan en Zagreb, Split, Dubrovnik y Zadar.',
      de: 'Lizenzierte Taxis zeigen eine offizielle Preisliste im Fahrzeug und stellen Quittungen aus. Bolt und Uber sind ebenfalls weit verbreitet.',
      ru: 'Лицензированные такси имеют официальный прайс-лист в салоне и выдают чек. Bolt и Uber также широко работают в Загребе, Сплите и Дубровнике.',
      zh: '正规出租车车内均明示价目表并开具票据。Bolt 与 Uber 在萨格勒布、斯普利特、杜布罗夫尼克和扎达尔也广泛运营。',
    },
    taxis: [
      {
        id: 'hr-radio-taxi',
        name: 'Radio Taxi Zagreb',
        detail: {
          en: 'Official 24/7 dispatch: 1717 / +385 1 1717',
          sr: 'Službeni dispečer 24/7: 1717 / +385 1 1717',
          es: 'Central 24/7: 1717 / +385 1 1717',
          de: 'Zentrale 24/7: 1717 / +385 1 1717',
          ru: 'Диспетчерская 24/7: 1717 / +385 1 1717',
          zh: '24小时官方调度：1717 / +385 1 1717',
        },
        dialNumber: '+38511717',
      },
      {
        id: 'hr-eko-taxi',
        name: 'Eko Taxi (Zagreb / Split / Dubrovnik)',
        detail: {
          en: 'National fleet: 1414 / +385 1 1414',
          sr: 'Nacionalna flota: 1414 / +385 1 1414',
          es: 'Flota nacional: 1414 / +385 1 1414',
          de: 'Landesweite Flotte: 1414 / +385 1 1414',
          ru: 'Национальная сеть: 1414 / +385 1 1414',
          zh: '全国车队：1414 / +385 1 1414',
        },
        dialNumber: '+38511414',
      },
      {
        id: 'hr-cammeo',
        name: 'Cammeo Taxi (Nationwide)',
        detail: {
          en: '24/7 booking: 1212 / +385 1 1212',
          sr: 'Rezervacije 24/7: 1212 / +385 1 1212',
          es: 'Reservas 24/7: 1212 / +385 1 1212',
          de: 'Buchung 24/7: 1212 / +385 1 1212',
          ru: 'Заказ 24/7: 1212 / +385 1 1212',
          zh: '24小时叫车：1212 / +385 1 1212',
        },
        dialNumber: '+38511212',
      },
    ],
    embassyTitle: {
      en: 'Diplomatic Missions in Zagreb',
      sr: 'Diplomatska predstavništva u Zagrebu',
      es: 'Misiones Diplomáticas en Zagreb',
      de: 'Diplomatische Vertretungen in Zagreb',
      ru: 'Дипломатические миссии в Загребе',
      zh: '各国驻克罗地亚（萨格勒布）使领馆',
    },
    embassyAddressLabel: {
      en: 'Zagreb Address',
      sr: 'Adresa u Zagrebu',
      es: 'Dirección en Zagreb',
      de: 'Adresse in Zagreb',
      ru: 'Адрес в Загребе',
      zh: '萨格勒布馆址',
    },
    embassies: [
      {
        code: 'de',
        optionLabel: '🇩🇪 Germany (Deutschland)',
        name: {
          en: 'Embassy of the Federal Republic of Germany',
          sr: 'Veleposlanstvo Savezne Republike Njemačke',
          de: 'Botschaft der Bundesrepublik Deutschland',
          es: 'Embajada de la República Federal de Alemania',
          ru: 'Посольство Федеративной Республики Германия',
          zh: '德意志联邦共和国驻克罗地亚大使馆',
        },
        address: 'Ulica grada Vukovara 64, 10000 Zagreb',
        phone: '+385 1 6300 100',
        emergencyPhone: '+385 98 227 136',
      },
      {
        code: 'es',
        optionLabel: '🇪🇸 Spain (España)',
        name: {
          en: 'Embassy of the Kingdom of Spain',
          sr: 'Veleposlanstvo Kraljevine Španjolske',
          de: 'Botschaft des Königreichs Spanien',
          es: 'Embajada del Reino de España',
          ru: 'Посольство Королевства Испания',
          zh: '西班牙王国驻克罗地亚大使馆',
        },
        address: 'Tuškanac 21A, 10000 Zagreb',
        phone: '+385 1 4834 365',
        emergencyPhone: '+385 99 484 8950',
      },
      {
        code: 'us',
        optionLabel: '🇺🇸 USA (United States)',
        name: {
          en: 'Embassy of the United States of America',
          sr: 'Veleposlanstvo Sjedinjenih Američkih Država',
          de: 'Botschaft der Vereinigten Staaten von Amerika',
          es: 'Embajada de los Estados Unidos',
          ru: 'Посольство Соединенных Штатов Америки',
          zh: '美利坚合众国驻克罗地亚大使馆',
        },
        address: 'Ulica Thomasa Jeffersona 2, 10010 Zagreb',
        phone: '+385 1 661 2200',
        emergencyPhone: '+385 1 661 2200',
      },
      {
        code: 'cn',
        optionLabel: '🇨🇳 China (中华人民共和国)',
        name: {
          en: "Embassy of the People's Republic of China",
          sr: 'Veleposlanstvo Narodne Republike Kine',
          de: 'Botschaft der Volksrepublik China',
          es: 'Embajada de la República Popular China',
          ru: 'Посольство Китайской Народной Республики',
          zh: '中华人民共和国驻克罗地亚大使馆',
        },
        address: 'Mlinovi 132, 10000 Zagreb',
        phone: '+385 1 4693 010',
        emergencyPhone: '+385 99 456 8029',
      },
      {
        code: 'ru',
        optionLabel: '🇷🇺 Russia (Россия)',
        name: {
          en: 'Embassy of the Russian Federation',
          sr: 'Veleposlanstvo Ruske Federacije',
          de: 'Botschaft der Russischen Föderation',
          es: 'Embajada de la Federación de Rusia',
          ru: 'Посольство Российской Федерации',
          zh: '俄罗斯联邦驻克罗地亚大使馆',
        },
        address: 'Bosanska ulica 44, 10000 Zagreb',
        phone: '+385 1 3755 038',
        emergencyPhone: '+385 91 571 3972',
      },
      {
        code: 'uk',
        optionLabel: '🇬🇧 United Kingdom (UK)',
        name: {
          en: 'British Embassy Zagreb',
          sr: 'Britansko veleposlanstvo Zagreb',
          de: 'Britische Botschaft Zagreb',
          es: 'Embajada Británica en Zagreb',
          ru: 'Посольство Великобритании в Загребе',
          zh: '英国驻克罗地亚大使馆',
        },
        address: 'Ivana Lučića 4, 10000 Zagreb',
        phone: '+385 1 6009 100',
        emergencyPhone: '+385 1 6009 100',
      },
    ],
  },

  hungary: {
    countryId: 'hungary',
    badge: {
      en: 'Hungary EU 112 Protocol',
      hu: 'Magyarország EU 112 protokoll',
      sr: 'EU 112 protokol · Mađarska',
      es: 'Protocolo UE 112 · Hungría',
      de: 'EU-112-Protokoll · Ungarn',
      ru: 'Протокол ЕС 112 · Венгрия',
      zh: '匈牙利欧盟112安全指南',
    },
    operatorNotice: {
      en: 'Hungary 112 emergency centers operate 24/7 in Hungarian, English, and German across Budapest and all counties.',
      hu: 'A 112-es központi segélyhívó 0–24 órában elérhető magyar, angol és német nyelven Budapesten és országszerte.',
      sr: 'Centar 112 u Mađarskoj radi 24/7 na mađarskom, engleskom i nemačkom jeziku u Budimpešti i širom zemlje.',
      es: 'El centro de emergencias 112 en Hungría atiende 24/7 en húngaro, inglés y alemán en Budapest y todo el país.',
      de: 'Die Notrufzentrale 112 in Ungarn ist rund um die Uhr auf Ungarisch, Englisch und Deutsch in Budapest und landesweit erreichbar.',
      ru: 'Служба 112 в Венгрии работает круглосуточно на венгерском, английском и немецком языках в Будапеште и по всей стране.',
      zh: '匈牙利112急救中心全天候在布达佩斯及全国范围内提供匈牙利语、英语和德语服务。',
    },
    emergencyContacts: [
      {
        id: 'universal',
        label: {
          en: 'Universal Rescue (EU 112)',
          hu: 'Egységes európai segélyhívó',
          sr: 'Jedinstveni broj 112',
          es: 'Emergencia Universal (UE 112)',
          de: 'Euro-Notruf (EU 112)',
          ru: 'Единый номер спасения (ЕС 112)',
          zh: '欧盟通用紧急热线 112',
        },
        number: '112',
        dialHref: 'tel:112',
        highlight: true,
      },
      {
        id: 'police',
        label: {
          en: 'Police (Rendőrség)',
          hu: 'Rendőrség',
          sr: 'Policija (Rendőrség)',
          es: 'Policía (Rendőrség)',
          de: 'Polizei (Rendőrség)',
          ru: 'Полиция (Rendőrség)',
          zh: '匈牙利警察 (Rendőrség)',
        },
        number: '107',
        dialHref: 'tel:107',
      },
      {
        id: 'fire',
        label: {
          en: 'Fire & Disaster Rescue (Tűzoltóság)',
          hu: 'Tűzoltóság / Katasztrófavédelem',
          sr: 'Vatrogasci (Tűzoltóság)',
          es: 'Bomberos (Tűzoltóság)',
          de: 'Feuerwehr (Tűzoltóság)',
          ru: 'Пожарная служба (Tűzoltóság)',
          zh: '消防救援 (Tűzoltóság)',
        },
        number: '105',
        dialHref: 'tel:105',
      },
      {
        id: 'medical',
        label: {
          en: 'Ambulance (Mentők)',
          hu: 'Mentők',
          sr: 'Hitna pomoć (Mentők)',
          es: 'Ambulancia (Mentők)',
          de: 'Rettungsdienst (Mentők)',
          ru: 'Скорая помощь (Mentők)',
          zh: '医疗急救 (Mentők)',
        },
        number: '104',
        dialHref: 'tel:104',
      },
      {
        id: 'road',
        label: {
          en: 'Roadside Assistance (MAK)',
          hu: 'Magyar Autóklub segélyszolgálat',
          sr: 'Pomoć na putu (MAK)',
          es: 'Asistencia en Carretera (MAK)',
          de: 'Pannenhilfe (MAK)',
          ru: 'Помощь на дорогах (MAK)',
          zh: 'MAK 道路救援',
        },
        number: '188',
        dialHref: 'tel:188',
      },
    ],
    parkingTitle: {
      en: 'Budapest & Hungary Smart Parking Assistant',
      hu: 'Budapest és Magyarország okosparkolás',
      sr: 'Pomoćnik za parking · Budimpešta i Mađarska',
      es: 'Asistente de Aparcamiento Budapest y Hungría',
      de: 'Parkschein-Assistent Budapest & Ungarn',
      ru: 'Помощник по парковке Будапешта и Венгрии',
      zh: '布达佩斯及匈牙利智能停车助手',
    },
    parkingSubtitle: {
      en: 'Verify the exact 4-digit zone code on the nearest parking meter (HUF). Pay via Simple or Parkl app, or SMS your plate to +36 30 763 [4-digit zone] (Zone A paid weekdays 08:00–22:00).',
      hu: 'Ellenőrizze a legközelebbi parkolóautomatán lévő 4 jegyű zónakódot (Ft). Fizessen Simple / Parkl appban, vagy küldje el rendszámát SMS-ben a +36 30 763 [zónakód] számra (A zóna: H–P 08:00–22:00).',
      sr: 'Proverite 4-cifreni kod zone na najbližem automatu (HUF). Platite putem aplikacija Simple / Parkl ili pošaljite SMS na +36 30 763 [kod zone].',
      es: 'Verifique el código de zona de 4 dígitos en el parquímetro (HUF). Pague con Simple o Parkl, o envíe su matrícula por SMS al +36 30 763 [zona].',
      de: 'Prüfen Sie den 4-stelligen Zonencode am Parkautomaten (HUF). Zahlen Sie per Simple/Parkl-App oder senden Sie Ihr Kennzeichen per SMS an +36 30 763 [Zone].',
      ru: 'Проверьте 4-значный код зоны на паркомате (HUF). Оплачивайте через Simple / Parkl или отправьте номер по SMS на +36 30 763 [код зоны].',
      zh: '请核对附近咪表上的4位停车区码（福林计费）。可通过 Simple / Parkl 应用缴费，或将车牌发短信至 +36 30 763 [4位区码]。',
    },
    plateLabel: {
      en: 'Enter License Plate (e.g., AAAB123)',
      hu: 'Adja meg a rendszámot (pl. AAAB123)',
      sr: 'Unesite registarske tablice (npr. AAAB123)',
      es: 'Introduzca su Matrícula (ej: AAAB123)',
      de: 'Kennzeichen eingeben (z. B. AAAB123)',
      ru: 'Введите госномер (например, AAAB123)',
      zh: '输入车牌号（如：AAAB123）',
    },
    platePlaceholder: 'AAAB123',
    parkingZones: [
      {
        id: 'hu-zone-a',
        colorClass: 'bg-[#E53935]',
        name: { en: 'Zone A (Inner Pest & Buda)', hu: 'A zóna (Belváros)', sr: 'Zona A (Centar)', es: 'Zona A (Centro)', de: 'Zone A (Innenstadt)', ru: 'Зона A (Центр)', zh: 'A区（佩斯与布达核心区）' },
        fee: '600 Ft / hr',
        duration: { en: 'Max 3 hr', hu: 'Max. 3 óra', sr: 'Maks. 3 sata', es: 'Máx. 3 h', de: 'Max. 3 Std.', ru: 'Макс. 3 ч', zh: '限3小时' },
        sms: '+36307630101',
      },
      {
        id: 'hu-zone-b',
        colorClass: 'bg-[#FBC02D]',
        name: { en: 'Zone B (Central Ring)', hu: 'B zóna (Nagykörút)', sr: 'Zona B (Širi centar)', es: 'Zona B (Anillo Central)', de: 'Zone B (Zentralring)', ru: 'Зона B (Центральное кольцо)', zh: 'B区（中心环线）' },
        fee: '450 Ft / hr',
        duration: { en: 'Max 3 hr', hu: 'Max. 3 óra', sr: 'Maks. 3 sata', es: 'Máx. 3 h', de: 'Max. 3 Std.', ru: 'Макс. 3 ч', zh: '限3小时' },
        sms: '+36307630102',
      },
      {
        id: 'hu-zone-c',
        colorClass: 'bg-[#43A047]',
        name: { en: 'Zone C (Outer Central)', hu: 'C zóna (Külső kerületek)', sr: 'Zona C', es: 'Zona C', de: 'Zone C', ru: 'Зона C', zh: 'C区（外围城区）' },
        fee: '300 Ft / hr',
        duration: { en: 'Max 3 hr', hu: 'Max. 3 óra', sr: 'Maks. 3 sata', es: 'Máx. 3 h', de: 'Max. 3 Std.', ru: 'Макс. 3 ч', zh: '限3小时' },
        sms: '+36307630103',
      },
      {
        id: 'hu-zone-d',
        colorClass: 'bg-[#1E88E5]',
        name: { en: 'Zone D (Residential)', hu: 'D zóna (Lakóövezet)', sr: 'Zona D', es: 'Zona D', de: 'Zone D', ru: 'Зона D', zh: 'D区（居民区）' },
        fee: '200 Ft / hr',
        duration: { en: 'No limit', hu: 'Időkorlát nélkül', sr: 'Bez limita', es: 'Sin límite', de: 'Unbegrenzt', ru: 'Без лимита', zh: '不限时' },
        sms: '+36307630104',
      },
    ],
    taxiTitle: {
      en: 'Licensed Hungary Taxi Fleets',
      hu: 'Engedélyezett budapesti taxitársaságok',
      sr: 'Licencirana taksi udruženja u Mađarskoj',
      es: 'Taxis Oficiales en Hungría',
      de: 'Lizenzierte Taxis in Ungarn',
      ru: 'Лицензированные такси Венгрии',
      zh: '匈牙利正规认证出租车队',
    },
    taxiTip: {
      en: 'Use only official yellow taxis with regulated tariffs printed on the door (1,100 Ft base + 440 Ft/km) or book via Főtaxi / Bolt. Avoid unmarked freelancers.',
      hu: 'Csak hivatalos, sárga színű, az ajtón feltüntetett hatósági tarifás taxit válasszon (1 100 Ft alapdíj + 440 Ft/km), vagy rendeljen a Főtaxi / Bolt alkalmazásban.',
      sr: 'Koristite samo zvanične žute taksije sa propisanom tarifom na vratima (1.100 Ft start + 440 Ft/km) ili naručite preko Főtaxi / Bolt.',
      es: 'Use solo taxis amarillos oficiales con tarifa regulada impresa en la puerta (1.100 Ft base + 440 Ft/km) o reserve por Főtaxi / Bolt.',
      de: 'Nutzen Sie nur offizielle gelbe Taxis mit aufgedrucktem Festtarif an der Tür (1.100 Ft Grundgebühr + 440 Ft/km) oder bestellen Sie per Főtaxi / Bolt.',
      ru: 'Пользуйтесь только официальными жёлтыми такси с тарифом на двери (1 100 Ft посадка + 440 Ft/км) или заказывайте через Főtaxi / Bolt.',
      zh: '请仅乘坐车门印有政府统一定价（起步1,100福林+440福林/公里）的正规黄色出租车，或通过 Főtaxi / Bolt 预约。',
    },
    taxis: [
      {
        id: 'hu-fotaxi',
        name: 'Főtaxi (Official Budapest Airport Partner)',
        detail: {
          en: '24/7 English dispatch: +36 1 222 2222',
          hu: '0–24 diszpécser: +36 1 222 2222',
          sr: 'Dispečer 24/7: +36 1 222 2222',
          es: 'Central 24/7: +36 1 222 2222',
          de: 'Zentrale 24/7: +36 1 222 2222',
          ru: 'Диспетчерская 24/7: +36 1 222 2222',
          zh: '布达佩斯机场官方合作车队：+36 1 222 2222',
        },
        dialNumber: '+3612222222',
      },
      {
        id: 'hu-city-taxi',
        name: 'City Taxi Budapest',
        detail: {
          en: '24/7 fleet dispatch: +36 1 211 1111',
          hu: '0–24 diszpécser: +36 1 211 1111',
          sr: 'Dispečer 24/7: +36 1 211 1111',
          es: 'Central 24/7: +36 1 211 1111',
          de: 'Zentrale 24/7: +36 1 211 1111',
          ru: 'Диспетчерская 24/7: +36 1 211 1111',
          zh: '24小时调度：+36 1 211 1111',
        },
        dialNumber: '+3612111111',
      },
      {
        id: 'hu-6x6-taxi',
        name: '6x6 Taxi Budapest',
        detail: {
          en: '24/7 booking: +36 1 666 6666',
          hu: '0–24 rendelés: +36 1 666 6666',
          sr: 'Poziv 24/7: +36 1 666 6666',
          es: 'Reservas 24/7: +36 1 666 6666',
          de: 'Buchung 24/7: +36 1 666 6666',
          ru: 'Заказ 24/7: +36 1 666 6666',
          zh: '24小时叫车：+36 1 666 6666',
        },
        dialNumber: '+3616666666',
      },
    ],
    embassyTitle: {
      en: 'Diplomatic Missions in Budapest',
      hu: 'Diplomáciai képviseletek Budapesten',
      sr: 'Diplomatska predstavništva u Budimpešti',
      es: 'Misiones Diplomáticas en Budapest',
      de: 'Diplomatische Vertretungen in Budapest',
      ru: 'Дипломатические миссии в Будапеште',
      zh: '各国驻匈牙利（布达佩斯）使领馆',
    },
    embassyAddressLabel: {
      en: 'Budapest Address',
      hu: 'Budapesti cím',
      sr: 'Adresa u Budimpešti',
      es: 'Dirección en Budapest',
      de: 'Adresse in Budapest',
      ru: 'Адрес в Будапеште',
      zh: '布达佩斯馆址',
    },
    embassies: [
      {
        code: 'de',
        optionLabel: '🇩🇪 Germany (Deutschland)',
        name: {
          en: 'Embassy of the Federal Republic of Germany',
          hu: 'Németországi Szövetségi Köztársaság Nagykövetsége',
          sr: 'Ambasada Savezne Republike Nemačke',
          de: 'Botschaft der Bundesrepublik Deutschland',
          es: 'Embajada de la República Federal de Alemania',
          ru: 'Посольство Федеративной Республики Германия',
          zh: '德意志联邦共和国驻匈牙利大使馆',
        },
        address: 'Úri utca 64–66, 1014 Budapest',
        phone: '+36 1 488 3500',
        emergencyPhone: '+36 30 944 0947',
      },
      {
        code: 'es',
        optionLabel: '🇪🇸 Spain (España)',
        name: {
          en: 'Embassy of the Kingdom of Spain',
          hu: 'Spanyol Királyság Nagykövetsége',
          sr: 'Ambasada Kraljevine Španije',
          de: 'Botschaft des Königreichs Spanien',
          es: 'Embajada del Reino de España',
          ru: 'Посольство Королевства Испания',
          zh: '西班牙王国驻匈牙利大使馆',
        },
        address: 'Eötvös utca 11/B, 1067 Budapest',
        phone: '+36 1 202 4006',
        emergencyPhone: '+36 30 931 0060',
      },
      {
        code: 'us',
        optionLabel: '🇺🇸 USA (United States)',
        name: {
          en: 'Embassy of the United States of America',
          hu: 'Amerikai Egyesült Államok Nagykövetsége',
          sr: 'Ambasada Sjedinjenih Američkih Država',
          de: 'Botschaft der Vereinigten Staaten von Amerika',
          es: 'Embajada de los Estados Unidos',
          ru: 'Посольство Соединенных Штатов Америки',
          zh: '美利坚合众国驻匈牙利大使馆',
        },
        address: 'Szabadság tér 12, 1054 Budapest',
        phone: '+36 1 475 4400',
        emergencyPhone: '+36 1 475 4400',
      },
      {
        code: 'cn',
        optionLabel: '🇨🇳 China (中华人民共和国)',
        name: {
          en: "Embassy of the People's Republic of China",
          hu: 'Kínai Népköztársaság Nagykövetsége',
          sr: 'Ambasada Narodne Republike Kine',
          de: 'Botschaft der Volksrepublik China',
          es: 'Embajada de la República Popular China',
          ru: 'Посольство Китайской Народной Республики',
          zh: '中华人民共和国驻匈牙利大使馆',
        },
        address: 'Városligeti fasor 20–22, 1068 Budapest',
        phone: '+36 1 413 2400',
        emergencyPhone: '+36 30 692 5414',
      },
      {
        code: 'ru',
        optionLabel: '🇷🇺 Russia (Россия)',
        name: {
          en: 'Embassy of the Russian Federation',
          hu: 'Oroszországi Föderáció Nagykövetsége',
          sr: 'Ambasada Ruske Federacije',
          de: 'Botschaft der Russischen Föderation',
          es: 'Embajada de la Federación de Rusia',
          ru: 'Посольство Российской Федерации',
          zh: '俄罗斯联邦驻匈牙利大使馆',
        },
        address: 'Bajza utca 35, 1062 Budapest',
        phone: '+36 1 302 5230',
        emergencyPhone: '+36 30 924 2753',
      },
      {
        code: 'uk',
        optionLabel: '🇬🇧 United Kingdom (UK)',
        name: {
          en: 'British Embassy Budapest',
          hu: 'Brit Nagykövetség Budapest',
          sr: 'Britanska ambasada Budimpešta',
          de: 'Britische Botschaft Budapest',
          es: 'Embajada Británica en Budapest',
          ru: 'Посольство Великобритании в Будапеште',
          zh: '英国驻匈牙利大使馆',
        },
        address: 'Füge utca 5–7, 1022 Budapest',
        phone: '+36 1 266 2888',
        emergencyPhone: '+36 1 266 2888',
      },
    ],
  },
};

export type FullTravelSupportCountryId = 'serbia' | 'montenegro' | 'croatia' | 'hungary';
export type VerifiedMinimalEmergencyCountryId = 'italy' | 'spain' | 'greece' | 'turkey';
export type SupportedTravelSupportCountryId =
  | FullTravelSupportCountryId
  | VerifiedMinimalEmergencyCountryId;

export interface SosMinimalUiStrings {
  subtitle: string;
  reference_label: string;
  local_directory_pending: string;
}

export interface SosUnavailableUiStrings {
  title: string;
  badge: string;
  heading: string;
  body: string;
  secondary_note: string;
}

export const SOS_MINIMAL_UI_STRINGS: Record<string, SosMinimalUiStrings> = {
  en: {
    subtitle: 'Verified single emergency number (112) when you are physically located in this destination.',
    reference_label: 'Official reference',
    local_directory_pending:
      'Verified local parking, licensed taxi, roadside, and embassy directories are not yet published for this destination. Please consult official local authorities or your accommodation.',
  },
  sr: {
    subtitle: 'Verifikovani jedinstveni broj za hitne slučajeve (112) dok se fizički nalazite na ovoj destinaciji.',
    reference_label: 'Zvanična referenca',
    local_directory_pending:
      'Verifikovani lokalni imenici za parking, licencirani taksi, pomoć na putu i ambasade još nisu objavljeni za ovu destinaciju. Obratite se zvaničnim lokalnim službama ili svom smeštaju.',
  },
  hu: {
    subtitle: 'Ellenőrzött egységes segélyhívó szám (112), ha fizikailag ezen az úti célon tartózkodik.',
    reference_label: 'Hivatalos forrás',
    local_directory_pending:
      'Az ellenőrzött helyi parkolási, engedélyezett taxi-, autómentő- és nagykövetségi jegyzékek még nem érhetők el ehhez az úti célhoz. Forduljon a hivatalos helyi hatóságokhoz vagy szálláshelyéhez.',
  },
  es: {
    subtitle: 'Número único de emergencias verificado (112) si se encuentra físicamente en este destino.',
    reference_label: 'Referencia oficial',
    local_directory_pending:
      'Los directorios locales verificados de aparcamiento, taxis oficiales, asistencia en carretera y embajadas aún no están publicados para este destino. Consulte a las autoridades locales o a su alojamiento.',
  },
  de: {
    subtitle: 'Verifizierte einheitliche Notrufnummer (112), wenn Sie sich physisch an diesem Reiseziel befinden.',
    reference_label: 'Offizielle Referenz',
    local_directory_pending:
      'Verifizierte lokale Verzeichnisse für Parken, lizenzierte Taxis, Pannenhilfe und Botschaften sind für dieses Reiseziel noch nicht veröffentlicht. Wenden Sie sich an offizielle lokale Stellen oder Ihre Unterkunft.',
  },
  ru: {
    subtitle: 'Проверенный единый номер экстренных служб (112) при физическом нахождении в этой стране.',
    reference_label: 'Официальный источник',
    local_directory_pending:
      'Проверенные местные справочники парковки, лицензированного такси, дорожной помощи и посольств для этого направления ещё не опубликованы. Обратитесь к официальным местным службам или в ваш отель.',
  },
  zh: {
    subtitle: '当您身处该目的地境内时适用的官方统一紧急救援号码（112）。',
    reference_label: '官方参考来源',
    local_directory_pending:
      '该目的地的官方核验停车、正规出租车、道路救援及使领馆目录尚未发布。如需协助，请联系当地官方机构或您入住的酒店。',
  },
};

export const SOS_UNAVAILABLE_UI_STRINGS: Record<string, SosUnavailableUiStrings> = {
  en: {
    title: 'Travel Support & SOS',
    badge: 'Directory Unavailable',
    heading: 'Verified local emergency directory is not yet published',
    body: 'IDEMO does not assume or substitute another country’s emergency numbers. If you require urgent assistance, contact official local emergency services where you are physically located or ask your accommodation.',
    secondary_note: 'No local parking, taxi, roadside, or embassy listings are active for this destination.',
  },
  sr: {
    title: 'SOS i putna asistencija',
    badge: 'Imenik nije dostupan',
    heading: 'Verifikovani lokalni imenik hitnih službi još nije objavljen',
    body: 'IDEMO ne pretpostavlja niti zamenjuje brojeve hitnih službi drugom državom. Ako vam je potrebna hitna pomoć, kontaktirajte zvanične lokalne službe na lokaciji gde se fizički nalazite ili osoblje vašeg smeštaja.',
    secondary_note: 'Lokalni podaci za parking, taksi, pomoć na putu i ambasade nisu aktivni za ovu destinaciju.',
  },
  hu: {
    title: 'SOS és utazási támogatás',
    badge: 'Nem elérhető',
    heading: 'Az ellenőrzött helyi segélyhívó jegyzék még nem jelent meg',
    body: 'Az IDEMO nem feltételez és nem helyettesít más országból származó segélyhívó számokat. Sürgős esetben lépjen kapcsolatba az aktuális tartózkodási helye szerinti hivatalos helyi segélyszolgálattal vagy szálláshelyével.',
    secondary_note: 'Ehhez az úti célhoz jelenleg nem aktívak helyi parkolási, taxi-, autómentő- vagy nagykövetségi adatok.',
  },
  es: {
    title: 'Soporte de Viaje y SOS',
    badge: 'Directorio no disponible',
    heading: 'El directorio local de emergencias verificado aún no está publicado',
    body: 'IDEMO no asume ni sustituye números de emergencia de otro país. Si necesita ayuda urgente, contacte con los servicios oficiales locales donde se encuentre físicamente o solicite asistencia en su alojamiento.',
    secondary_note: 'No hay listados locales activos de aparcamiento, taxis, asistencia en carretera ni embajadas para este destino.',
  },
  de: {
    title: 'SOS & Reiseunterstützung',
    badge: 'Nicht verfügbar',
    heading: 'Verifiziertes lokales Notfallverzeichnis noch nicht veröffentlicht',
    body: 'IDEMO übernimmt oder vermutet niemals Notrufnummern eines anderen Landes. Wenden Sie sich im Notfall an die offiziellen lokalen Notdienste an Ihrem tatsächlichen Aufenthaltsort oder an Ihre Unterkunft.',
    secondary_note: 'Für dieses Reiseziel sind derzeit keine lokalen Park-, Taxi-, Pannenhilfe- oder Botschaftsdaten aktiv.',
  },
  ru: {
    title: 'Центр помощи и SOS',
    badge: 'Справочник недоступен',
    heading: 'Проверенный местный справочник экстренных служб ещё не опубликован',
    body: 'IDEMO не подставляет и не предполагает номера экстренных служб других стран. При необходимости срочной помощи обратитесь в официальные местные экстренные службы по вашему фактическому месту нахождения или в ваш отель.',
    secondary_note: 'Для этого направления пока не активны местные данные о парковке, такси, дорожной помощи и посольствах.',
  },
  zh: {
    title: '旅行支持与 SOS',
    badge: '目录暂不可用',
    heading: '官方核验的当地紧急联络目录尚未发布',
    body: 'IDEMO 不会假设或套用其他国家的紧急电话。如需紧急帮助，请联系您当前实际所在地的官方紧急救援机构或咨询入住酒店。',
    secondary_note: '该目的地目前未启用当地停车、出租车、道路救援或使领馆信息。',
  },
};

function buildVerifiedMinimal112Config(params: {
  countryId: VerifiedMinimalEmergencyCountryId;
  officialReferenceUrl: string;
  countryName: LocalizedTextMap;
}): CountryTravelSupportConfig {
  const { countryId, officialReferenceUrl, countryName } = params;
  return {
    countryId,
    supportTier: 'minimal_emergency_112',
    officialReferenceUrl,
    badge: {
      en: `${countryName.en} • 112 Emergency`,
      sr: `${countryName.sr} • Hitni broj 112`,
      hu: `${countryName.hu} • 112 segélyhívó`,
      es: `${countryName.es} • Emergencias 112`,
      de: `${countryName.de} • Notruf 112`,
      ru: `${countryName.ru} • Экстренный 112`,
      zh: `${countryName.zh} • 112 紧急救援`,
    },
    operatorNotice: {
      en: `112 is the official free 24/7 emergency number when you are physically located in ${countryName.en} (police, ambulance, and fire services). Do not dial 112 expecting ${countryName.en} dispatch while outside ${countryName.en}.`,
      sr: `112 je zvanični besplatni 24/7 broj za hitne slučajeve dok se fizički nalazite u destinaciji ${countryName.sr} (policija, hitna pomoć i vatrogasci). Pozivanje broja 112 važi isključivo unutar destinacije ${countryName.sr}.`,
      hu: `A 112 a hivatalos, ingyenes 0–24 segélyhívó szám, amikor fizikailag itt tartózkodik: ${countryName.hu} (rendőrség, mentők, tűzoltóság). A 112 hívása kizárólag a célország területén irányít helyi diszpécserhez.`,
      es: `El 112 es el número oficial y gratuito de emergencias 24/7 cuando se encuentra físicamente en ${countryName.es} (policía, ambulancia y bomberos). Solo conecta con los servicios de ${countryName.es} desde su territorio.`,
      de: `112 ist die offizielle, kostenlose 24/7-Notrufnummer, wenn Sie sich physisch in ${countryName.de} befinden (Polizei, Rettungsdienst und Feuerwehr). Sie verbindet nur innerhalb von ${countryName.de} mit den dortigen Einsatzkräften.`,
      ru: `112 — официальный бесплатный круглосуточный номер экстренных служб при физическом нахождении в стране ${countryName.ru} (полиция, скорая помощь и пожарная служба). Номер действует исключительно на территории страны ${countryName.ru}.`,
      zh: `当您实际身处${countryName.zh}境内时，112 为官方免费 24 小时统一紧急救援电话（涵盖警察、急救与消防）。该号码仅在${countryName.zh}境内呼叫当地救援调度中心。`,
    },
    emergencyContacts: [
      {
        id: `${countryId}-112`,
        label: {
          en: `Emergency Services in ${countryName.en} (112)`,
          sr: `Hitne službe — ${countryName.sr} (112)`,
          hu: `Segélyhívó — ${countryName.hu} (112)`,
          es: `Emergencias en ${countryName.es} (112)`,
          de: `Notruf in ${countryName.de} (112)`,
          ru: `Экстренные службы — ${countryName.ru} (112)`,
          zh: `${countryName.zh}境内紧急救援（112）`,
        },
        number: '112',
        dialHref: 'tel:112',
        highlight: true,
      },
    ],
    parkingTitle: {},
    parkingSubtitle: {},
    plateLabel: {},
    platePlaceholder: '',
    parkingZones: [],
    taxiTitle: {},
    taxiTip: {},
    taxis: [],
    embassyTitle: {},
    embassyAddressLabel: {},
    embassies: [],
  };
}

/**
 * Minimal verified 112-only emergency configurations for explicitly identified destinations
 * (Italy, Spain, Greece per EU 112 policy; Turkey per 112.gov.tr).
 * Strictly excludes unverified local police, ambulance, fire, roadside, taxi, parking, or embassy data.
 */
export const VERIFIED_MINIMAL_EMERGENCY_SUPPORT_CONFIG: Record<
  VerifiedMinimalEmergencyCountryId,
  CountryTravelSupportConfig
> = {
  italy: buildVerifiedMinimal112Config({
    countryId: 'italy',
    officialReferenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
    countryName: {
      en: 'Italy',
      sr: 'Italija',
      hu: 'Olaszország',
      es: 'Italia',
      de: 'Italien',
      ru: 'Италия',
      zh: '意大利',
    },
  }),
  spain: buildVerifiedMinimal112Config({
    countryId: 'spain',
    officialReferenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
    countryName: {
      en: 'Spain',
      sr: 'Španija',
      hu: 'Spanyolország',
      es: 'España',
      de: 'Spanien',
      ru: 'Испания',
      zh: '西班牙',
    },
  }),
  greece: buildVerifiedMinimal112Config({
    countryId: 'greece',
    officialReferenceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
    countryName: {
      en: 'Greece',
      sr: 'Grčka',
      hu: 'Görögország',
      es: 'Grecia',
      de: 'Griechenland',
      ru: 'Греция',
      zh: '希腊',
    },
  }),
  turkey: buildVerifiedMinimal112Config({
    countryId: 'turkey',
    officialReferenceUrl: 'https://112.gov.tr/',
    countryName: {
      en: 'Turkey',
      sr: 'Turska',
      hu: 'Törökország',
      es: 'Turquía',
      de: 'Türkei',
      ru: 'Турция',
      zh: '土耳其',
    },
  }),
};

const COUNTRY_TRAVEL_SUPPORT_ALIASES: Record<string, SupportedTravelSupportCountryId> = {
  serbia: 'serbia',
  rs: 'serbia',
  montenegro: 'montenegro',
  me: 'montenegro',
  croatia: 'croatia',
  hr: 'croatia',
  hungary: 'hungary',
  hu: 'hungary',
  italy: 'italy',
  it: 'italy',
  spain: 'spain',
  es: 'spain',
  greece: 'greece',
  gr: 'greece',
  turkey: 'turkey',
  tr: 'turkey',
};

export function getCountryTravelSupportConfig(
  countryId: FullTravelSupportCountryId | VerifiedMinimalEmergencyCountryId
): CountryTravelSupportConfig;
export function getCountryTravelSupportConfig(
  countryId?: CountryId | string | null
): CountryTravelSupportConfig | null;
export function getCountryTravelSupportConfig(
  countryId?: CountryId | string | null
): CountryTravelSupportConfig | null {
  const normalized = typeof countryId === 'string' ? countryId.trim().toLowerCase() : '';
  if (!normalized) {
    return null;
  }
  const canonical = COUNTRY_TRAVEL_SUPPORT_ALIASES[normalized];
  if (!canonical) {
    return null;
  }
  if (
    canonical === 'serbia' ||
    canonical === 'montenegro' ||
    canonical === 'croatia' ||
    canonical === 'hungary'
  ) {
    return COUNTRY_TRAVEL_SUPPORT_CONFIG[canonical];
  }
  return VERIFIED_MINIMAL_EMERGENCY_SUPPORT_CONFIG[canonical] ?? null;
}

export function pickLocalizedSupportText(map: LocalizedTextMap, language: string): string {
  return map[language] || map.en || Object.values(map)[0] || '';
}
