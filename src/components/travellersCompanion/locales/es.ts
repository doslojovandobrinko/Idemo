/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Guía del Viajero · Spanish Edition (Gate 3B)
 *
 * Natural, direct Spanish wording.
 * Cover inspires; interior teaches clearly without hype or unsupported claims.
 */

import type { CompanionDictionary } from '../companionContent';

const ES_COMPANION: CompanionDictionary = {
  lang: 'es',
  title: 'Guía del Viajero',
  subtitle: 'El arte de coleccionar recuerdos.',
  coverCta: 'Abrir guía',
  controls: {
    dialogAria: 'IDEMO Guía del Viajero',
    contents: 'Índice',
    close: 'Cerrar',
    previousPage: 'Atrás',
    nextPage: 'Siguiente',
    reducedMotionOn: 'Calma',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Cambiar animación de página',
    coverCounter: 'Portada',
    pageOf: (pageNum, total) =>
      `${String(pageNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
  },
  labels: {
    contentsTitle: 'Índice',
    contentsSubtitle: '8 páginas breves · Toca un capítulo',
    coverEntry: 'Portada · Guía del Viajero',
  },
  moodDemo: {
    replayLabel: 'Toca un control para ver',
    modeHintMove: 'Elige tu ánimo.',
    modeHintResize: 'Ajusta tu presupuesto.',
    modeHintRotate: 'Define tu tiempo disponible.',
    modeHintApply: 'Aplica tu selección.',
    appliedFeedback: 'Aplicado — selección actualizada.',
  },
  personalRequests: {
    plaque: 'SOLICITUDES PERSONALES',
    title: 'Pregunta a un local',
    privacyReminder: 'No incluyas teléfono ni correo electrónico en tu solicitud.',
    actionLabel: 'Enviar solicitud personal',
    unavailableIntro: 'Las solicitudes personales no están activas ahora en este destino.',
    unavailableSteps: [
      {
        num: '1',
        text: 'Abre cualquier experiencia en Explorar para leer notas locales.',
      },
      {
        num: '2',
        text: 'Usa el botón de consulta en la tarjeta cuando haya asistencia local.',
      },
      {
        num: '3',
        text: 'Cualquier solicitud ya enviada sigue visible en tu Planificador.',
      },
    ],
    unavailableNote: 'Puedes ver todas las experiencias y guardar favoritos cuando quieras.',
    unavailableActionLabel: 'Explorar experiencias',
    savedRequestsActionLabel: 'Ver mis solicitudes',
  },
  pages: {
    page_01: {
      id: 'page_01',
      number: '01',
      plaque: 'BIENVENIDO',
      title: 'Empieza en Inicio',
      steps: [
        { num: '1', text: 'Desliza Selección del Curador para ver lugares escogidos.' },
        { num: '2', text: 'Toca una tarjeta para leer notas, distancia y datos prácticos.' },
        { num: '3', text: 'Revisa Aperturas Privadas cuando socios locales publiquen cupos.' },
      ],
      note: 'No necesitas crear cuenta para explorar o planificar.',
      actionId: 'start_exploring',
      actionLabel: 'Empezar a explorar',
      screenshot: {
        id: 'tc-es-01-home',
        src: '/assets/companion/es/01_home.webp',
        alt: 'Pantalla de Inicio de IDEMO con Selección del Curador y vista previa de Mood Orbit.',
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
      plaque: 'MI PERFIL',
      title: 'Sigue tu ánimo',
      steps: [
        { num: '1', lead: 'Mueve', text: 'para elegir tu ánimo.' },
        { num: '2', lead: 'Ajusta el tamaño', text: 'para tu presupuesto.' },
        { num: '3', lead: 'Gira', text: 'para tu tiempo libre.' },
      ],
      note: 'Toca Aplicar selección para ver tus sugerencias.',
      actionId: 'try_mood_orbit',
      actionLabel: 'Probar Mood Orbit',
    },
    page_03: {
      id: 'page_03',
      number: '03',
      plaque: 'EXPLORAR',
      title: 'Navega y filtra',
      steps: [
        { num: '1', text: 'Elige una categoría o abre Mood Orbit para afinar la lista.' },
        { num: '2', text: 'Toca una experiencia para ver detalles, mapa y creadores locales.' },
        { num: '3', text: 'Toca el marcador para guardar tus favoritos.' },
      ],
      actionId: 'explore_experiences',
      actionLabel: 'Explorar experiencias',
      screenshot: {
        id: 'tc-es-03-explore',
        src: '/assets/companion/es/03_explore.webp',
        alt: 'Pantalla Explorar de IDEMO con búsqueda, filtros y tarjetas de categoría.',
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
      plaque: 'GUARDADOS',
      title: 'Guarda tus favoritos',
      steps: [
        { num: '1', text: 'Toca el ícono de marcador en cualquier tarjeta.' },
        { num: '2', text: 'Abre Planificador y entra a la pestaña Guardados.' },
        { num: '3', text: 'Tus guardados quedan separados de tu itinerario diario.' },
      ],
      actionId: 'view_saved_places',
      actionLabel: 'Ver lugares guardados',
      screenshot: {
        id: 'tc-es-04-saved',
        src: '/assets/companion/es/04_saved.webp',
        alt: 'Planificador de IDEMO mostrando la pestaña Guardados y una tarjeta marcada.',
        width: 740,
        height: 460,
        callouts: [
          { num: 1, leftPct: 82, topPct: 35, widthPct: 14, heightPct: 18 },
          { num: 2, leftPct: 2, topPct: 7, widthPct: 30, heightPct: 16 },
        ],
      },
    },
    page_05: {
      id: 'page_05',
      number: '05',
      plaque: 'MI PLANIFICADOR',
      title: 'Arma tu día',
      steps: [
        { num: '1', text: 'Añade lugares a tu Itinerario desde su pantalla de detalles.' },
        { num: '2', text: '¿Tienes unas horas libres? Usa ¿Qué puedo hacer hoy? abajo.' },
        { num: '3', text: 'Reordena o quita paradas cuando cambien tus planes.' },
      ],
      actionId: 'open_planner',
      actionLabel: 'Abrir mi planificador',
      screenshot: {
        id: 'tc-es-05-planner',
        src: '/assets/companion/es/05_planner.webp',
        alt: 'Vista de Itinerario en el Planificador de IDEMO con ideas para hoy.',
        width: 740,
        height: 414,
        callouts: [
          { num: 1, leftPct: 30, topPct: 8, widthPct: 24, heightPct: 19 },
          { num: 2, leftPct: 2, topPct: 84, widthPct: 68, heightPct: 15 },
        ],
      },
    },
    page_06: {
      id: 'page_06',
      number: '06',
      plaque: 'SOLICITUDES PERSONALES',
      title: 'Pregunta a un local',
      steps: [
        { num: '1', text: 'Describe qué buscas, tamaño del grupo, fecha e idioma.' },
        { num: '2', text: 'Envía tu solicitud a socios locales verificados.' },
      ],
      note: 'No incluyas teléfono ni correo electrónico en tu solicitud.',
      actionId: 'make_personal_request',
      actionLabel: 'Enviar solicitud personal',
    },
    page_07: {
      id: 'page_07',
      number: '07',
      plaque: 'MIS SOLICITUDES',
      title: 'Revisa y confirma',
      steps: [
        { num: '1', text: 'Un punto rojo en Planificador avisa cuando responde un socio.' },
        { num: '2', text: 'Lee primero su propuesta y su presentación Partner Passport.' },
        { num: '3', text: 'Acepta para confirmar y ver su contacto directo, o rechaza.' },
      ],
      note: 'La confirmación solo habilita coordinación directa — no es pago ni reserva IDEMO.',
      actionId: 'view_my_requests',
      actionLabel: 'Ver mis solicitudes',
      screenshot: {
        id: 'tc-es-07-requests',
        src: '/assets/companion/es/07_requests.webp',
        alt: 'Propuesta de socio en IDEMO con Partner Passport y botones para confirmar o rechazar.',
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
      plaque: 'HERRAMIENTAS ÚTILES',
      title: 'Consejos, Travel Pass y señal',
      steps: [
        { num: '1', text: 'Lee Notas Culturales en Inicio para costumbres y etiqueta.' },
        { num: '2', text: 'Usa IDEMO Travel Pass en Perfil para compartir tus gustos.' },
        { num: '3', text: 'Activa Modo Señal Baja en Perfil para ahorrar datos.' },
      ],
      note: 'Las páginas ya abiertas resultan más fáciles de volver a ver con señal débil.',
      actionId: 'view_useful_tips',
      actionLabel: 'Ver consejos útiles',
      screenshot: {
        id: 'tc-es-08-tips',
        src: '/assets/companion/es/08_tips.webp',
        alt: 'Sección de Notas Culturales en Inicio de IDEMO con historias y costumbres.',
        width: 732,
        height: 464,
        callouts: [
          { num: 1, leftPct: 2, topPct: 4, widthPct: 58, heightPct: 20 },
        ],
      },
    },
  },
};

export default ES_COMPANION;
