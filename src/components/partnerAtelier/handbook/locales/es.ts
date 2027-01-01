/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — Spanish (ES) On-Demand Locale Module (12 Pages)
 */

import type { HandbookDictionary } from '../partnerHandbookContent';

export const HANDBOOK_ES: HandbookDictionary = {
  lang: 'es',
  title: 'Manual del Socio',
  subtitle: 'Guía ilustrada y práctica de 12 páginas para su Taller.',
  openAction: 'Abrir manual',
  atelierLinkHint: 'Abrir el Manual del Socio ilustrado (12 páginas)',
  coverEditionLabel: 'EDICIÓN DE BOLSILLO · 12 PÁGINAS',
  welcome: {
    eyebrow: '01 · GALERÍA VIVA DE VIAJES',
    title: 'Bienvenido a IDEMO',
    philosophyLine1: 'Nuestros visitantes coleccionan momentos inolvidables.',
    philosophyLine2: 'Nuestros socios y colaboradores son los artesanos que les dan vida.',
    philosophyLine3: 'IDEMO es el curador que los reúne.',
    note: 'Primera visita: el PIN comunitario abre Socios; elija Convertirse en socio de IDEMO para crear su código y PIN personales de 4 dígitos (no necesita nombre de usuario), complete los 4 pasos del Pasaporte de Socio y envíelo a revisión. Luego acceda a Mi Taller con su código y PIN personales (ayuda: office@idemo.group). Doce páginas claras sobre Pasaporte, ofertas, Tablón de Solicitudes Abiertas y reservas directas (0 % comisión).',
    beginAction: 'Empezar →',
    contentsAction: 'Las 12 páginas',
  },
  pages: [
    {
      pageId: 'page_02',
      number: '02',
      eyebrow: '02 · PASAPORTE DE SOCIO',
      title: 'Completar su Pasaporte de Socio',
      screenshot: {
        id: '02-passport-overview',
        src: '/assets/handbook/es/02-passport-overview.webp',
        alt: 'Vista general de Perfil y pasaporte con las cuatro secciones obligatorias',
        width: 360,
        height: 259,
        callouts: [
          { num: 1, leftPct: 1.67, topPct: 3.19, widthPct: 96.67, heightPct: 23.41 },
          { num: 2, leftPct: 1.67, topPct: 73.43, widthPct: 96.67, heightPct: 23.41 },
        ],
      },
      steps: [
        'Elija Convertirse en socio de IDEMO y cree su código y PIN personales.',
        'Complete los 4 pasos del Pasaporte: datos, servicios, presentación y revisión.',
        'Envíelo a revisión y consulte el estado en Mi Taller.',
      ],
      outcome: 'Después acceda a Mi Taller con su código y PIN personales.',
    },
    {
      pageId: 'page_03',
      number: '03',
      eyebrow: '03 · PERFIL Y LICENCIAS',
      title: 'Fotografía, presentación y credenciales',
      screenshot: {
        id: '03-intro-photo',
        src: '/assets/handbook/es/03-intro-photo.webp',
        alt: 'Editor de Presentación y fotografía con contador de 200 palabras',
        width: 356,
        height: 388,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 7.74, widthPct: 97.75, heightPct: 41.24 },
          { num: 2, leftPct: 23.6, topPct: 84.32, widthPct: 33.43, heightPct: 11.34 },
        ],
      },
      steps: [
        'Escriba su presentación personal (máx. 200 palabras) sin datos de contacto.',
        'Suba un retrato claro (máx. 5 MB) y mantenga marcado el consentimiento.',
        'Añada teléfono, correo y licencia dentro de Contacto y licencias.',
      ],
      warning: 'Nunca incluya teléfono, correo ni enlaces en su presentación pública.',
    },
    {
      pageId: 'page_04',
      number: '04',
      eyebrow: '04 · OPERATIVA',
      title: 'Idiomas, transporte y área de servicio',
      screenshot: {
        id: '04-transport-area',
        src: '/assets/handbook/es/04-transport-area.webp',
        alt: 'Lista de idiomas disponibles y botón Guardar cambios',
        width: 356,
        height: 350,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 80.69, widthPct: 97.75, heightPct: 14.86 },
        ],
      },
      steps: [
        'Marque todos sus idiomas, su antelación mínima y capacidad de transporte.',
        'Elija todo el país o regiones concretas y pulse Guardar cambios.',
      ],
      outcome: 'Solo llegan a su Taller las consultas de sus regiones e idiomas.',
    },
    {
      pageId: 'page_05',
      number: '05',
      eyebrow: '05 · PRIORIDADES',
      title: 'Elegir especialidad y prioridades',
      screenshot: {
        id: '05-expertise-priorities',
        src: '/assets/handbook/es/05-expertise-priorities.webp',
        alt: 'Panel de cupos de 1.ª, 2.ª y 3.ª prioridad (máx. 4 cada una) y buscador',
        width: 356,
        height: 271,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 17.05, widthPct: 85.96, heightPct: 20.76 },
          { num: 2, leftPct: 7.02, topPct: 75.73, widthPct: 85.96, heightPct: 17.71 },
        ],
      },
      steps: [
        'Revise sus cupos de 1.ª, 2.ª y 3.ª prioridad (máx. 4 cada uno, 12 en total).',
        'Busque recomendaciones existentes y reserve sus puntos fuertes.',
      ],
      outcome: 'La 1.ª prioridad recibe solicitudes al instante; 2.ª y 3.ª si no hay respuesta.',
    },
    {
      pageId: 'page_06',
      number: '06',
      eyebrow: '06 · APROBACIÓN EDITORIAL',
      title: 'Enviar su Pasaporte a revisión',
      screenshot: {
        id: '06-submit-approval',
        src: '/assets/handbook/es/06-submit-approval.webp',
        alt: 'Botones Guardar borrador y Enviar a revisión en el Pasaporte',
        width: 368,
        height: 150,
        callouts: [
          { num: 1, leftPct: 2.72, topPct: 15.19, widthPct: 94.57, heightPct: 33.33 },
          { num: 2, leftPct: 2.72, topPct: 55.19, widthPct: 94.57, heightPct: 32 },
        ],
      },
      steps: [
        'Pulse Guardar borrador para guardar cambios en privado sin publicar.',
        'Pulse Enviar a revisión para que los editores de IDEMO aprueben su perfil.',
      ],
      outcome: 'El botón pasa a verde. Si piden ajustes, lea la nota, edite y vuelva a enviar.',
    },
    {
      pageId: 'page_07',
      number: '07',
      eyebrow: '07 · SUS PROPUESTAS',
      title: 'Proponer recomendaciones propias',
      screenshot: {
        id: '07-propose-experience',
        src: '/assets/handbook/es/07-propose-experience.webp',
        alt: 'Formulario con Opción A Nuevo lugar y Opción B Paquete de día',
        width: 356,
        height: 290,
        callouts: [
          { num: 1, leftPct: 8.43, topPct: 5.48, widthPct: 40.45, heightPct: 19.48 },
          { num: 2, leftPct: 51.12, topPct: 5.48, widthPct: 40.45, heightPct: 19.48 },
        ],
      },
      steps: [
        'Elija Opción A: Nuevo lugar u Opción B: Paquete de día.',
        'Indique título, categoría, ubicación y detalles auténticos, luego envíe.',
      ],
      outcome: 'Tras la aprobación editorial, las solicitudes de su paquete llegan directas a usted.',
    },
    {
      pageId: 'page_08',
      number: '08',
      eyebrow: '08 · PLAZAS PRIVADAS',
      title: 'Crear ofertas y Plazas Privadas',
      screenshot: {
        id: '08-private-openings',
        src: '/assets/handbook/es/08-private-openings.webp',
        alt: 'Sección Plazas Privadas en Mi Taller con botones Publicar y Gestionar',
        width: 356,
        height: 380,
        callouts: [
          { num: 1, leftPct: 41.85, topPct: 15.5, widthPct: 28.37, heightPct: 11.58 },
        ],
      },
      steps: [
        'Los socios autorizados pueden pulsar + Publicar para anunciar plazas de última hora.',
        'Mantenga hasta 2 ofertas activas; use Gestionar para ajustar o cerrar plazas.',
      ],
      outcome: 'Visible al instante para los viajeros, con 0 % de comisión de IDEMO.',
    },
    {
      pageId: 'page_09',
      number: '09',
      eyebrow: '09 · SOLICITUDES ABIERTAS',
      title: 'Entender el Tablón de Solicitudes',
      screenshot: {
        id: '09-open-requests',
        src: '/assets/handbook/es/09-open-requests.webp',
        alt: 'Tarjeta de solicitud abierta con fecha, grupo, presupuesto y Preparar una propuesta',
        width: 356,
        height: 457,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 76.99, widthPct: 85.96, heightPct: 10.5 },
        ],
      },
      steps: [
        'Revise fecha, grupo, idioma, presupuesto y plazas libres (máx. 3 ofertas).',
        'Pulse Preparar una propuesta cuando realmente pueda prestar la experiencia.',
      ],
      outcome: 'Abre el formulario con su Pasaporte aprobado adjunto automáticamente.',
    },
    {
      pageId: 'page_10',
      number: '10',
      eyebrow: '10 · ENVIAR PROPUESTA',
      title: 'Preparar y enviar una propuesta',
      screenshot: {
        id: '10-prepare-proposal',
        src: '/assets/handbook/es/10-prepare-proposal.webp',
        alt: 'Panel de propuesta con Proponer alternativa, texto y botón Enviar propuesta',
        width: 388,
        height: 885,
        callouts: [
          { num: 1, leftPct: 51.03, topPct: 44.84, widthPct: 43.56, heightPct: 4.97 },
          { num: 2, leftPct: 5.41, topPct: 92.77, widthPct: 89.18, heightPct: 5.42 },
        ],
      },
      steps: [
        'Deje Aceptar tal cual o elija Proponer alternativa para otra fecha.',
        'Indique qué incluye y su tarifa orientativa (sin contacto), luego Enviar propuesta.',
      ],
      warning: 'Teléfonos, correos, enlaces o WhatsApp/Viber bloquean el envío automáticamente.',
    },
    {
      pageId: 'page_11',
      number: '11',
      eyebrow: '11 · CONTACTO DIRECTO',
      title: 'Confirmación del viajero y contacto',
      screenshot: {
        id: '11-visitor-confirmation',
        src: '/assets/handbook/es/11-visitor-confirmation.webp',
        alt: 'Tarjeta de confirmación con botón burdeos Confirmar recibo',
        width: 356,
        height: 340,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 83.64, widthPct: 85.96, heightPct: 14.12 },
        ],
      },
      steps: [
        'Una propuesta enviada no es reserva hasta que el viajero la elige.',
        'Pulse Confirmar recibo en la tarjeta confirmada para desbloquear su contacto.',
      ],
      outcome: 'Acuerde encuentro y pago directamente — 100 % suyo, 0 % comisión.',
    },
  ],
  dosAndDonts: {
    pageId: 'page_12',
    number: '12',
    eyebrow: '12 · GUÍA RÁPIDA',
    title: 'Reglas esenciales',
    doHeading: 'HACER',
    dos: [
      'Envíe su Pasaporte tras completar los campos obligatorios.',
      'Responda a consultas asignadas en menos de 30 minutos.',
      'Indique qué incluye y el precio total o por persona.',
      'Pulse Confirmar recibo para abrir el contacto directo.',
    ],
    dontHeading: 'EVITAR',
    donts: [
      'No escriba teléfono, correo, enlaces ni WhatsApp en ofertas.',
      'No trate borradores ni propuestas enviadas como reserva.',
      'No supere 200 palabras ni las 12 plazas de prioridad.',
    ],
    footerNote: 'Condiciones y pagos son directos entre usted y sus huéspedes.',
  },
  contents: [
    { pageId: 'page_01', number: '01', title: 'Bienvenido a IDEMO' },
    { pageId: 'page_02', number: '02', title: 'Completar su Pasaporte de Socio' },
    { pageId: 'page_03', number: '03', title: 'Fotografía, presentación y credenciales' },
    { pageId: 'page_04', number: '04', title: 'Idiomas, transporte y área de servicio' },
    { pageId: 'page_05', number: '05', title: 'Elegir especialidad y prioridades' },
    { pageId: 'page_06', number: '06', title: 'Enviar su Pasaporte a revisión' },
    { pageId: 'page_07', number: '07', title: 'Proponer recomendaciones propias' },
    { pageId: 'page_08', number: '08', title: 'Crear ofertas y Plazas Privadas' },
    { pageId: 'page_09', number: '09', title: 'Entender el Tablón de Solicitudes' },
    { pageId: 'page_10', number: '10', title: 'Preparar y enviar una propuesta' },
    { pageId: 'page_11', number: '11', title: 'Confirmación del viajero y contacto' },
    { pageId: 'page_12', number: '12', title: 'Reglas esenciales' },
  ],
  labels: {
    outcomePrefix: 'Resultado',
    warningPrefix: 'Importante',
    contentsTitle: 'Índice del manual',
    contentsSubtitle: 'Vaya directamente a cualquiera de las 12 páginas.',
  },
  controls: {
    contents: 'Índice',
    close: 'Cerrar',
    previousPage: 'Anterior',
    nextPage: 'Siguiente',
    reducedMotionOn: 'Suave',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Alternar modo de lectura con movimiento reducido',
    pageOf: (current, total) => `${String(current).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
    openBookAria: 'Abrir Manual del Socio',
    dialogAria: 'Manual del Socio',
  },
};

export default HANDBOOK_ES;
