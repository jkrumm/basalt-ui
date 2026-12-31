/**
 * The Spanish message pack. Its terms follow `GLOSSARY.md` beside it.
 */
import type { Format } from '../core/format'
import type { BasaltMessages } from '../core/messages'

/** A step's working time: round to the printed precision first, then pick the unit. */
function stepDuration(f: Format, ms: number): string {
  const whole = Math.round(ms)
  if (whole < 1000) return `${f.number(whole)} ms`
  const tenths = Math.round(ms / 100)
  if (tenths < 600) {
    return `${f.number(tenths / 10, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`
  }
  const minutes = Math.max(1, Math.floor(ms / 60_000))
  if (minutes < 60) return `${f.number(minutes)} min`
  const rest = minutes % 60
  const hours = f.number(Math.floor(minutes / 60))
  return rest === 0 ? `${hours} h` : `${hours} h ${f.number(rest)} min`
}

/** The seconds a reasoning trace took, when this client watched it run. */
const took = (f: Format, seconds: number | undefined): string =>
  seconds === undefined ? '' : ` · ${f.number(seconds)} s`

const STREAM_STATE: ReadonlyMap<string, string> = new Map([
  ['none', 'Sin transmisión'],
  ['idle', 'En reposo'],
  ['connecting', 'Conectando'],
  ['live', 'Conectada'],
  ['retrying', 'Reconectando'],
  ['unauthorized', 'No autorizada'],
  ['failed', 'Error'],
  ['done', 'Finalizada'],
])

/** Under a minute a run's time keeps a decimal, so a quick command does not read as zero. */
function runTime(f: Format, ms: number): string {
  return ms < 60_000
    ? f.number(ms / 1000, { style: 'unit', unit: 'second', maximumFractionDigits: 1 })
    : f.duration(ms, 'compact')
}

const COLOR_NAMES: ReadonlyMap<string, string> = new Map([
  ['neutral', 'Gris'],
  ['brand', 'Marca'],
  ['good', 'Verde'],
  ['warn', 'Ámbar'],
  ['bad', 'Rojo'],
  ['info', 'Azul'],
  ['chart-3', 'Verde azulado'],
  ['chart-4', 'Violeta'],
])

const ACCENT_COLOR_NAMES: ReadonlyMap<string, string> = new Map([
  ['blue', 'Azul'],
  ['violet', 'Violeta'],
  ['rose', 'Rosa'],
  ['orange', 'Naranja'],
  ['green', 'Verde'],
  ['teal', 'Verde azulado'],
])

const FILE_KINDS: ReadonlyMap<string, string> = new Map([
  ['image', 'imágenes'],
  ['audio', 'archivos de audio'],
  ['video', 'vídeos'],
  ['text', 'archivos de texto'],
])

/**
 * Every built-in string in Spanish. Pass it to the provider with its locale; spread it under your own
 * overrides to change a word.
 *
 * @useWhen the app's reader reads Spanish
 * @neverWhen the string is the app's own: a pack holds the parts' built-in strings only
 * @instead BasaltProvider
 *
 * @example
 * <BasaltProvider locale="es" messages={es}>
 *   <App />
 * </BasaltProvider>
 */
export const es: BasaltMessages = {
  // select
  'combobox.create': (_f, text) => `Crear “${text}”`,
  'select.empty': 'Sin coincidencias',
  'select.error': (_f, cause) =>
    cause === ''
      ? 'No se cargaron las opciones. Escribe de nuevo para reintentar.'
      : `No se cargaron las opciones: ${cause}. Escribe de nuevo para reintentar.`,

  // dialogs
  'toast.viewport': 'Notificaciones',
  'toast.undo': 'Deshacer',
  'toast.details': 'Detalles',
  'lightbox.pictures': 'Imágenes',
  'lightbox.position': (f, n, total) => `${f.number(n)} de ${f.number(total)}`,

  // photos
  'photos.stage': 'Visor de fotos',
  'photos.failed': 'Esta foto no se ha cargado',

  // base
  'base.spinner.loading': 'Cargando',
  'base.password.show': 'Mostrar contraseña',
  'base.password.hide': 'Ocultar contraseña',
  'base.infoHint.label': (_f, term) => `Qué significa “${term}”`,
  'base.number.decrease': 'Disminuir',
  'base.number.increase': 'Aumentar',
  'base.matrix.all': 'Todo',
  'base.popup.list': 'Ventana de lista',
  'base.matrix.allForRow': (_f, row) => `Todo para ${row}`,
  'base.matrix.allForColumn': (_f, column) => `${column} en todas las filas`,

  // date
  'date.rangePlaceholder': 'Elegir un intervalo de fechas',
  'date.time': 'Hora',
  'date.previousMonth': 'Mes anterior',
  'date.nextMonth': 'Mes siguiente',
  'date.busy': 'ocupado',
  'date.range': (f, from, to) => `${f.date(from)} – ${f.date(to)}`,
  'date.rangeStart': (f, from) => `${f.date(from)} –`,

  // cards
  'cards.status': 'Estado',
  'cards.openNamed': (_f, name) => `Abrir ${name}`,
  'cards.doAction': (_f, action) => `Acción: ${action}`,

  // lists
  'lists.noItems': 'Aún no hay nada que comparar',
  'lists.noRows': 'Aún no hay nada que mostrar',
  'lists.noEvents': 'Aún no ha pasado nada',
  'lists.yesterday': 'Ayer',
  'lists.thisWeek': 'Esta semana',
  'lists.earlierThisMonth': 'Anteriormente este mes',
  'lists.collapseBody': 'Menos',
  'lists.showMore': (f, n) => `Ver más (${f.number(n)})`,
  'lists.rowsShown': (f, shown, total) => `Mostrando ${f.number(shown)} de ${f.number(total)}`,
  'lists.eventCount': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'evento' : 'eventos'}`,
  'lists.stepFailed': 'Fallido',
  'lists.stepColumn': 'Paso',
  'lists.durationColumn': 'Duración',
  'lists.timeColumn': 'Hora',
  'lists.usualColumn': 'Duración habitual',
  'lists.stepUsualMark': 'Una marca en una barra indica la duración habitual del paso',
  'lists.detailColumn': 'Detalle',
  'lists.noMail': 'No hay correos aquí',
  'lists.mailUnread': 'No leído',
  'lists.mailStar': 'Destacar',
  'lists.mailUnstar': 'Quitar destacado',
  'lists.mailActions': 'Acciones del correo',
  'lists.mailAttachment': 'Con archivos adjuntos',
  'lists.mailDownload': (_f, name) => `Descargar ${name}`,
  'lists.pictureFailed': 'No cargada',
  'lists.stepDuration': stepDuration,
  'lists.stepScale': (f, longest) =>
    `Barras a escala del paso más largo, ${stepDuration(f, longest)}`,
  'lists.stepScaleShared': (f, longest) =>
    `Barras a una escala compartida, ${stepDuration(f, longest)}`,
  'lists.stepScaleUsual': (f, longest) =>
    `Barras a escala de la duración habitual más larga, ${stepDuration(f, longest)}`,

  // chain
  'chain.blocks': 'Bloquea',
  'chain.planned': 'Planificado',
  'chain.waitsOn': (_f, names) => `Espera a ${names}`,
  'chain.alsoWaitsOn': (_f, names) => `También espera a ${names}`,
  'chain.fit': 'Ajustar al ancho',
  'chain.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'chain.focus': (_f, name) => `Enfocar ${name}`,
  'chain.focusNone': 'Señala un nodo para enfocarlo',
  'chain.focusNoneTouch': 'Toca un nodo para enfocarlo',
  'chain.controls': 'Vista de la cadena',

  // order
  'order.alone': 'No esperan a nada y no frenan nada',
  'order.decides': 'Decide el final',
  'order.waitsOn': (_f, names) => `Espera a ${names}`,
  'order.after': (_f, names) => `después de ${names}`,
  'order.steps': (f, count) => (count === 1 ? '1 paso' : `${f.number(count)} pasos`),
  'order.hangs': (f, name, more) =>
    more > 0
      ? `El final depende de ${name} y ${f.number(more)} después`
      : `El final depende de ${name}`,
  // change
  'change.shipped': 'publicado',
  'change.working': 'en curso',
  'change.ready': 'puede empezar',
  'change.blocked': 'aún no puede empezar',
  'change.stuck': 'atascado',
  'change.asks': 'te pregunta',

  // flow
  'flow.tools': 'Herramientas del lienzo',
  'flow.pointer': 'Puntero',
  'flow.hand': 'Mano',
  'flow.fit': 'Ajustar a la vista',
  'flow.zoom': 'Zoom',
  'flow.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'flow.issues': (f, count) => (count === 1 ? '1 problema' : `${f.number(count)} problemas`),
  'flow.rowIssue': (_f, text) => `Problema: ${text}`,
  'flow.toFix': (f, count) =>
    count === 1
      ? 'Corrige esto antes de ejecutar'
      : `Corrige estos ${f.number(count)} problemas antes de ejecutar`,
  'flow.allSet': 'Está todo lo necesario',

  // kanban
  'kanban.moveUp': 'Subir',
  'kanban.moveDown': 'Bajar',
  'kanban.moveTo': (_f, column) => `Mover a ${column}`,
  'kanban.actionFor': (_f, action, title) => `${action}: ${title}`,
  'kanban.moved': (_f, title, column, position, of) =>
    `${title} se movió a ${column}, posición ${position} de ${of}`,
  'kanban.movedTo': (_f, title, column) => `${title} se movió a ${column}`,
  'kanban.empty': 'Sin tarjetas',
  'kanban.addTo': (_f, place) => `Añadir a ${place}`,

  // sortable
  'sortable.handle': (_f, name) => `Reordenar ${name}`,
  'sortable.hint': 'Arrastra o pulsa las flechas arriba y abajo para mover',
  'sortable.moved': (_f, name, position, of) =>
    `${name} se movió a la posición ${position} de ${of}`,

  // tree
  'tree.newFile': 'Nuevo archivo',
  'tree.newFolder': 'Nueva carpeta',
  'tree.move': 'Mover a…',
  'tree.copyPath': 'Copiar ruta',
  'tree.reveal': 'Mostrar en el árbol',
  'tree.expandBelow': 'Expandir todo desde aquí',
  'tree.collapseBelow': 'Contraer todo desde aquí',
  'tree.unhide': 'Mostrar',
  'tree.customize': 'Icono y color…',
  'tree.empty': 'Aún no hay nada aquí',
  'tree.filter': 'Filtrar por nombre',
  'tree.collapseAll': 'Contraer todo',
  'tree.sortManual': 'Orden manual',
  'tree.sortName': 'Nombre, de la A a la Z',
  'tree.sortNameDesc': 'Nombre, de la Z a la A',
  'tree.showHidden': 'Mostrar ocultos',
  'tree.revealActive': 'Mostrar el elemento abierto',
  'tree.moveHint': 'Elige una carpeta con las flechas, Intro para mover, Esc para cancelar',
  'tree.icon': 'Icono',
  'tree.reset': 'Restablecer',
  'tree.noMatch': (_f, query) => `Nada coincide con “${query}”`,
  'tree.moved': (_f, names, into) => `Ahora en ${into}: ${names}`,
  'tree.colorName': (_f, token) => COLOR_NAMES.get(token) ?? String(token),

  // controls
  'controls.continue': 'Continuar',
  'controls.review': 'Revisión',
  'controls.reviewHelp': 'Comprueba cada respuesta o vuelve atrás para cambiarla.',
  'controls.preview': 'Vista previa',
  'controls.appearance.scheme': 'Tema',
  'controls.appearance.light': 'Claro',
  'controls.appearance.dark': 'Oscuro',
  'controls.appearance.system': 'Sistema',
  'controls.appearance.accent': 'Color de énfasis',
  'controls.appearance.density': 'Densidad',
  'controls.appearance.denseHelp': 'Controles de 28 px, el máximo de filas.',
  'controls.appearance.normal': 'Normal',
  'controls.appearance.normalHelp': 'Controles de 32 px.',
  'controls.appearance.comfortableHelp': 'Controles de 40 px, fáciles de tocar.',
  'controls.appearance.panel': 'Con margen',
  'controls.appearance.panelHelp': 'La página va sobre un panel redondeado.',
  'controls.appearance.flush': 'De borde a borde',
  'controls.appearance.flushHelp': 'La página llega al borde de la ventana. En móviles, siempre.',
  'controls.appearance.reset': 'Restablecer apariencia',
  'controls.appearance.accentName': (_f, name) =>
    ACCENT_COLOR_NAMES.get(name) ?? String(name).charAt(0).toUpperCase() + String(name).slice(1),
  'controls.rangeFrom': (_f, name) => `${name}: desde`,
  'controls.rangeTo': (_f, name) => `${name}: hasta`,
  'controls.typeToConfirm': (_f, word) => `Escribe ${word} para confirmar`,
  'controls.stepOf': (f, n, total) => `Paso ${f.number(n)} de ${f.number(total)}`,
  'controls.statusDone': 'completado',
  'controls.statusCurrent': 'paso actual',
  'controls.statusUpcoming': 'sin empezar',
  'controls.stepperProgress': 'Progreso',
  'controls.submitFailed': 'Falló la solicitud. Vuelve a intentarlo.',

  // home
  'home.refreshFailed': 'Se muestran datos guardados. Falló la última actualización.',

  // filters
  'filters.showMore': 'Más filtros',
  'filters.on': 'Activado',
  'filters.off': 'Desactivado',
  'filters.filter': 'Filtrar',
  'filters.triggerName': (f, word, n) => (n > 0 ? `${word} (${f.number(n)})` : word),
  'filters.showing': (f, shown, total) => `Mostrando ${f.number(shown)} de ${f.number(total)}`,
  'filters.moreFilters': (f, n) => `Más filtros (${f.number(n)})`,

  // table
  'table.selectRow': 'Seleccionar fila',
  'table.selectGroup': (_f, name) =>
    name === '' ? 'Seleccionar el grupo' : `Seleccionar todas las filas de ${name}`,
  'table.selectAll': 'Seleccionar todas las filas de esta página',
  'table.actions': 'Acciones de la fila',
  'table.empty': 'El origen no devolvió filas.',
  'table.noMatches': 'Ninguna fila coincide con la búsqueda y los filtros',
  'table.noMatchesFilters': 'Ninguna fila coincide con los filtros',
  'table.forbidden': 'No tienes acceso a estas filas',
  'table.notFound': 'Estas filas ya no existen',
  'table.pager': 'Paginación',
  'table.pagePrev': 'Página anterior',
  'table.pageNext': 'Página siguiente',
  'table.pageSize': 'Filas por página',
  'table.pageNumber': (f, page) => `Página ${f.number(page)}`,
  'table.loadMore': 'Cargar más',
  'table.rowRangeNone': 'No hay filas en esta página',
  'table.rowRangeUnknown': 'Filas mostradas',
  'table.rowRange': (f, from, to, total) =>
    `${f.number(from)}–${f.number(to)} de ${f.number(total)}`,
  'table.search': 'Buscar filas',
  'table.filterAdd': '+ Filtro',
  'table.filterColumn': 'Filtrar por columna',
  'table.filtersClear': 'Borrar todos los filtros',
  'table.filterValue': 'Contiene',
  'table.filterNoOptions': 'Ningún valor coincide',
  'table.display': 'Visualización',
  'table.chips': 'Filtros activos',
  'table.opContains': 'contiene',
  'table.opAnyOf': 'es',
  'table.headerFilter': 'Filtrar columna...',
  'table.rangeMin': 'Mín.',
  'table.rangeMax': 'Máx.',
  'table.optionSearch': 'Buscar valores',
  'table.presets': 'Intervalos rápidos',
  'table.presetWeek': 'Últimos 7 días',
  'table.presetMonth30': 'Últimos 30 días',
  'table.presetThisMonth': 'Este mes',
  'table.presetThisYear': 'Este año',
  'table.orderCategories': 'Ordenar categorías...',
  'table.orderReset': 'Volver al orden por defecto',
  'table.orderHint': 'Arrastra una fila o pulsa Alt con una flecha',
  'table.bulk': 'Acciones en bloque',
  'table.bulkClear': 'Borrar selección',
  'table.sortAsc': 'Ordenar ascendente',
  'table.sortDesc': 'Ordenar descendente',
  'table.sortClear': 'Sin ordenar',
  'table.hideColumn': 'Ocultar columna',
  'table.resetColumn': 'Restablecer columna',
  'table.moveStart': 'Mover al extremo izquierdo',
  'table.moveEnd': 'Mover al extremo derecho',
  'table.sortedAsc': 'orden ascendente',
  'table.sortedDesc': 'orden descendente',
  'table.pinColumn': 'Fijar columna',
  'table.unpinColumn': 'Desfijar columna',
  'table.views': 'Vistas',
  'table.viewNone': 'Todas las filas',
  'table.viewNew': 'Nueva vista',
  'table.viewModified': 'con cambios',
  'table.viewMenuSave': 'Guardar cambios',
  'table.viewMenuDiscard': 'Descartar cambios',
  'table.viewSetDefault': 'Marcar como predeterminada',
  'table.viewUnsetDefault': 'Quitar como predeterminada',
  'table.viewExport': 'Exportar',
  'table.viewAdd': 'Añadir vista',
  'table.viewAddShort': 'Vista',
  'table.viewFailed': 'No se pudieron actualizar las vistas',
  'table.panelWide': 'Amplia',
  'table.panelCustom': 'A medida',
  'table.panelName': 'Nombre',
  'table.panelSharing': 'Uso compartido',
  'table.panelShared': 'Compartida',
  'table.panelPrivate': 'Privada',
  'table.panelDefaultView': 'Vista por defecto',
  'common.yes': 'Sí',
  'common.no': 'No',
  'table.panelRowHeight': 'Altura de fila',
  'table.panelColumnWidth': 'Anchura de columna',
  'table.panelResetWidths': 'Restablecer anchos',
  'table.panelAllShown': 'Todas visibles',
  'table.panelFilter': 'Filtro',
  'table.panelSortDefault': 'Orden por defecto',
  'table.panelGroup': 'Agrupar',
  'table.panelDuplicate': 'Duplicar vista',
  'table.panelExport': 'Exportar tabla',
  'table.panelRemove': 'Eliminar vista',
  'table.panelNameTaken': 'Otra vista ya tiene este nombre. Elige otro.',
  'table.panelPrivateHint': 'Solo tú ves esta vista',
  'table.panelSharedHint': 'La ve cualquiera que pueda abrir esta tabla',
  'table.panelCompactRows': 'Más filas en pantalla',
  'table.panelDefaultRows': 'Equilibrada para leer',
  'table.panelComfortableRows': 'Más espacio en cada fila',
  'table.panelCompactWidth': 'Columnas más estrechas, más a la vista',
  'table.panelDefaultWidth': 'Cada columna con el ancho de su tipo',
  'table.panelWideWidth': 'Columnas más anchas, menos texto cortado',
  'table.panelHideAll': 'Ocultar todas',
  'table.panelLocked': 'Siempre visible',
  'table.panelDirection': 'Dirección',
  'table.panelAscending': 'Ascendente',
  'table.panelDescending': 'Descendente',
  'table.panelCancel': 'Cancelar',
  'table.details': 'Detalles',
  'table.rowsBelow': 'Filas subordinadas',
  'table.aggSum': 'Suma',
  'table.aggMean': 'Promedio',
  'table.aggMin': 'Mín.',
  'table.aggMax': 'Máx.',
  'table.aggCount': 'Recuento',
  'table.rowNumber': 'Fila',
  'table.resetWidth': 'Restablecer ancho',
  'table.groupNone': 'Quitar agrupación',
  'table.layoutTable': 'Tabla',
  'table.layoutList': 'Lista',
  'table.layoutBoard': 'Tablero',
  'table.layoutGallery': 'Galería',
  'table.layoutTableHint': 'Filas y columnas para comparar',
  'table.layoutListHint': 'Una línea por registro',
  'table.layoutBoardHint': 'Tarjetas arrastrables en columnas',
  'table.layoutBoardStaticHint': 'Tarjetas en columnas por estado',
  'table.layoutGalleryHint': 'Tarjetas en cuadrícula',
  'table.viewAddLayout': 'Añadir una vista',
  'table.boardGroupBy': 'Agrupar por',
  'table.cardSelect': 'Seleccionar',
  'table.cardDeselect': 'Deseleccionar',
  'table.countdownLate': (f, days) =>
    `${f.number(days)} ${f.plural(days) === 'one' ? 'día' : 'días'} de retraso`,
  'table.countdownIn': (f, days) =>
    `en ${f.number(days)} ${f.plural(days) === 'one' ? 'día' : 'días'}`,
  'table.trendUp': (_f, before) => `sube desde ${before}`,
  'table.trendDown': (_f, before) => `baja desde ${before}`,
  'table.trendFlat': (_f, before) => `sin cambios respecto a ${before}`,
  'table.fraction': (f, part, whole) => `${f.number(part)} de ${f.number(whole)}`,
  'table.meterName': (_f, column, value, target) =>
    target === undefined
      ? `${column}: ${value}`
      : `${column}: ${value} frente a un objetivo de ${target}`,
  'table.groupRows': (f, count) => (count === 1 ? '1 fila' : `${f.number(count)} filas`),
  'table.allMatching': (f, count) => `Selección: todas las filas (${f.number(count)})`,
  'table.selectAllMatching': (f, count) => `Seleccionar todas las filas (${f.number(count)})`,
  'table.chipRemove': (_f, subject) => `Quitar filtro: ${subject}`,
  'table.resizeColumn': (_f, header) => `Cambiar ancho de ${header}`,
  'table.groupBy': (_f, header) => `Agrupar por ${header}`,
  'table.summaryOf': (_f, header) => `Resumen de ${header}`,
  'table.boardHint': (_f, header) => `Arrastra una tarjeta para cambiar su valor de “${header}”`,
  'table.boardFailed': (_f, title) => `No se pudo mover ${title}. Volvió a su sitio.`,
  'table.viewCopyOf': (_f, name) => `Copia de ${name}`,
  'table.viewMenu': (_f, name) => `Acciones de la vista ${name}`,
  'table.panelTitleOf': (_f, name) => `Editar vista: ${name}`,
  'table.panelRemoveConfirm': (_f, name) => `¿Eliminar la vista ${name}? No se podrá recuperar.`,
  'table.panelFilterOf': (_f, header) => `Filtro: ${header}`,
  'table.rangeBetween': (_f, from, to) => `${from} – ${to}`,
  'table.rangeFrom': (_f, value) => `≥ ${value}`,
  'table.rangeTo': (_f, value) => `≤ ${value}`,
  'table.dayFrom': (_f, value) => `desde ${value}`,
  'table.dayTo': (_f, value) => `hasta ${value}`,
  'table.filterOf': (_f, header) => `Filtrar ${header}`,
  'table.filteredBy': (_f, value) => `filtro: ${value}`,
  'table.orderOf': (_f, header) => `Orden de ${header}`,
  'table.dateRange': (_f, header) => `Intervalo de ${header}`,
  'table.optionsOf': (_f, header) => `Valores de ${header}`,
  'table.searchIn': (_f, label) => `Buscar ${label}`,
  'table.displayHidden': (f, hidden) => `Visualización (columnas ocultas: ${f.number(hidden)})`,
  'table.displayFrom': (f, px) => `Visible desde ${f.number(px)} px`,
  'table.displayNever': 'No visible en ningún ancho',
  'table.panelHidden': (f, count) => `Ocultas: ${f.number(count)}`,
  'table.panelActive': (f, count) => `Activos: ${f.number(count)}`,
  'table.orderMoved': (f, label, at, of) =>
    `${label} se movió a la posición ${f.number(at)} de ${f.number(of)}`,
  'table.orderHandle': (f, label, at, of) =>
    `Mover ${label}, posición ${f.number(at)} de ${f.number(of)}`,
  'table.actionsHeader': 'Acciones',
  'table.boolTrue': 'verdadero',
  'table.boolFalse': 'falso',

  // live
  'live.connected': 'En vivo',
  'live.polling': 'Sondeo',
  'live.reconnecting': 'Reconectando',
  'live.offline': 'Sin conexión',
  'live.unauthorized': 'Sesión cerrada',
  'live.name': 'Conexión',
  'live.stream': 'Transmisión',
  'live.lastEvent': 'Último evento',
  'live.dataAge': 'Datos',
  'live.never': 'Aún nada',
  'live.refresh': 'Actualizar',
  'live.updated': (f, at) => `Actualizado: ${f.dateTime(at)}`,
  'live.streamState': (_f, stream) => STREAM_STATE.get(stream) ?? String(stream),

  // menu
  'menu.openInNewTab': 'Abrir en pestaña nueva',
  'menu.copyValue': 'Copiar valor',
  'menu.pin': 'Fijar',
  'menu.unpin': 'Desfijar',
  'menu.closeOthers': 'Cerrar las demás',
  'menu.removed': 'Eliminado',

  // mark
  'mark.chartRole': 'gráfico',
  'mark.noData': 'Sin mediciones',
  'mark.noValue': 'sin datos',
  'mark.warnMark': 'advertencia',
  'mark.badMark': 'problema',
  'mark.openFrom': (_f, from) => `desde ${from}, sigue abierto`,
  'mark.rangeBetween': (_f, from, to) => `${from} a ${to}`,
  'mark.comparedWith': (_f, reading, other) => `${reading}, en comparación con ${other}`,
  'mark.summary': (_f, lo, hi, last) => `Mín. ${lo}, máx. ${hi}, último ${last}`,
  'mark.pastRuleFor': (_f, side, rule, spent) =>
    `${side === 'above' ? 'Por encima de' : 'Por debajo de'} ${rule} durante ${spent}`,
  'mark.pastRuleShare': (_f, side, rule, share) =>
    `${side === 'above' ? 'Por encima de' : 'Por debajo de'} ${rule} en el ${share} de los valores`,

  // charts
  'charts.expand': (_f, title) => (title === '' ? 'Ampliar' : `Ampliar ${title}`),
  'charts.csv': 'Descargar CSV',
  'charts.nothingPlotted': 'No hay datos que mostrar en este intervalo.',
  'charts.loadingChart': 'Cargando gráfico',
  'charts.legend': 'Leyenda',
  'charts.amount': 'Cantidad',
  'charts.extremeHigh': 'Máximo',
  'charts.extremeLow': 'Mínimo',
  'charts.runningTotal': 'Total acumulado',
  'charts.windowStart': 'Inicio del intervalo',
  'charts.windowEnd': 'Fin del intervalo',
  'charts.rangeStart': 'Inicio del tramo marcado',
  'charts.compare': 'Cambio en el tramo marcado',
  'charts.compareMean': (_f, value) => `media ${value}`,
  'charts.compareZoom': 'Ampliar',
  'charts.rangeEnd': 'Fin del tramo marcado',
  'charts.rangeSpan': (_f, from, to, length) => `de ${from} a ${to}, ${length}`,
  'charts.rangeStep': (_f, at, length) => `${at}, ${length}`,
  'charts.rangePoints': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'punto' : 'puntos'}`,
  'charts.windowOf': (_f, name) => `${name}: intervalo`,
  'charts.value': 'Valor',
  'charts.flowOf': (_f, from, to) => `${from} a ${to}`,
  'charts.shareOfSource': 'Parte del origen',
  'charts.seriesSummary': (_f, name, lo, hi, last) =>
    `${name}: mín. ${lo}, máx. ${hi}, último ${last}`,
  'charts.seriesCategories': (_f, name, list) => `${name}: ${list}`,
  'charts.seriesNoData': (_f, name) => `${name}: sin datos`,
  'charts.xHeader': 'x',
  'charts.reduced': (f, points) =>
    `${f.number(points)} puntos, dibujados como el máximo y el mínimo de cada píxel`,

  // ai
  'ai.toolRunning': 'En curso',
  'ai.toolAwaitingApproval': 'Pendiente de aprobación',
  'ai.toolDenied': 'Denegado',
  'ai.toolArguments': 'Argumentos',
  'ai.toolResult': 'Resultado',
  'ai.toolShowAll': 'Mostrar todo',
  'ai.toolWaiting': 'Esperando el resultado…',
  'ai.toolRetry': 'Reintentar',
  'ai.approve': 'Aprobar',
  'ai.deny': 'Denegar',
  'ai.approved': 'Aprobado',
  'ai.questionProposed': 'propuesta',
  'ai.questionOwn': 'Con tus palabras',
  'ai.questionAnswer': 'Responder',
  'ai.questionLater': 'Ahora no',
  'ai.questionPrevious': 'Pregunta anterior',
  'ai.questionNext': 'Pregunta siguiente',
  'ai.questionStep': (f, current, total) => `${f.number(current)} de ${f.number(total)}`,
  'ai.questionFailed': 'La respuesta no llegó. Inténtalo de nuevo.',
  'ai.blockUnavailable': 'No se pudo mostrar este contenido.',
  'ai.steps': (f, n, seconds) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'herramienta usada' : 'herramientas usadas'}${took(f, seconds)}`,
  'ai.stepsFailed': (f, n, failed, seconds) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'herramienta usada' : 'herramientas usadas'}, ${f.number(failed)} con error${took(f, seconds)}`,
  'ai.reasoned': (f, seconds) => `Razonamiento${took(f, seconds)}`,
  'ai.thinking': 'Pensando',
  'ai.composerSend': 'Enviar',
  'ai.composerStop': 'Detener',
  'ai.composerAdd': 'Añadir',
  'ai.composerAttach': 'Adjuntar archivos',
  'ai.composerMention': 'Mencionar',
  'ai.composerFiles': 'Archivos adjuntos',
  'ai.composerRemoveFile': 'Quitar',
  'ai.composerUploading': 'Subiendo…',
  'ai.composerFailed': 'Error',
  'ai.composerAbout': 'Referencias',
  'ai.mentions': 'Menciones',
  'ai.modelSearch': 'Buscar modelos',
  'ai.modelsSelected': (f, n) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'modelo seleccionado' : 'modelos seleccionados'}`,
  'ai.models': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'modelo' : 'modelos'}`,
  'ai.actions': 'Acciones del mensaje',
  'ai.actionCopy': 'mensaje',
  'ai.actionRegenerate': 'Regenerar',
  'ai.actionGood': 'Buena respuesta',
  'ai.actionBad': 'Mala respuesta',
  'ai.conversationNewLine': 'Nuevo',
  'ai.conversationLatest': 'Últimos mensajes',
  'ai.conversationTurns': 'Turnos',
  'ai.conversationNew': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'nuevo' : 'nuevos'}`,

  // page
  'page.kindInfo': 'Información',
  'page.kindGood': 'Correcto',
  'page.kindWarn': 'Advertencia',
  'page.kindBad': 'Error',
  'page.pinPanel': 'Acoplar panel',
  'page.resizeList': 'Cambiar el ancho de la lista',
  'page.openFullPage': 'Abrir en página completa',
  'page.closeRecord': 'Cerrar registro',
  'page.itemAttention': 'Requiere atención',
  'page.openAs': 'Abrir como',
  'page.presentPeek': 'Panel lateral',
  'page.presentWindow': 'Ventana',
  'page.presentPage': 'Página completa',
  'page.presentDrawer': 'Cajón',
  'page.presentCorner': 'Panel de esquina',
  'page.discardTitle': '¿Descartar los cambios sin guardar?',
  'page.discardDescription': 'Aún no has guardado tus cambios en este registro.',
  'page.keepEditing': 'Seguir editando',
  'page.presentSheet': 'Hoja',
  'page.resizeDrawer': 'Cambiar el tamaño del cajón',
  'page.minimise': 'Minimizar',
  'page.restore': 'Restaurar',
  'page.propertyEmpty': 'Sin definir',
  'page.propertyInvalid': 'Error: este valor no es válido.',
  'page.propertyRange': (f, min, max) =>
    `Error: introduce un número de ${f.number(min)} a ${f.number(max)}.`,
  'page.minRead': (f, minutes) => `${f.number(minutes)} min de lectura`,

  // runs
  'runs.list': 'Ejecuciones',
  'runs.waiting': 'En espera',
  'runs.running': 'En curso',
  'runs.waitingHint': 'Esperando el comando anterior.',
  'runs.stepOk': 'correcto',
  'runs.stepFailed': 'fallido',
  'runs.elapsed': (f, ms) => `En curso desde hace ${f.duration(ms, 'compact')}.`,
  'runs.finished': (f, ms) => `Terminado en ${runTime(f, ms)}.`,
  'runs.failed': (_f, label) => `${label}: falló`,
  'runs.steps': (f, count) => `Pasos (${f.number(count)})`,

  // schedule
  'schedule.railContent': 'Junto a la agenda',
  'schedule.period': 'Periodo',
  'common.view': 'Vista',
  'schedule.day': 'Día',
  'schedule.week': 'Semana',
  'schedule.month': 'Mes',
  'schedule.allDay': 'Todo el día',
  'schedule.upNext': 'A continuación',
  'schedule.nothingNext': 'No hay nada más previsto',
  'schedule.days': 'Días de la semana',
  'schedule.failed': 'No se pudo cargar la agenda. Falló la solicitud.',
  'schedule.more': (f, n) => `+${f.number(n)} más`,
  'schedule.slot': (f, at) => `Nuevo evento: ${f.dateTime(at)}`,

  // common
  'common.dismiss': 'Cerrar',
  'common.search': 'Buscar',
  'common.loading': 'Cargando…',
  'common.close': 'Cerrar',
  'common.resizePanel': 'Cambiar el tamaño del panel',
  'common.done': 'Hecho',
  'common.copy': 'Copiar',
  'common.copyNamed': 'Copiar {label}',
  'common.copied': 'Copiado',
  'common.color': 'Color',
  'common.pickDate': 'Elegir una fecha',
  'common.retry': 'Reintentar',
  'common.clearFilters': 'Borrar filtros',
  'common.error.default': 'No se pudo cargar. Falló la solicitud.',
  'common.error.forbidden': 'No tienes acceso a esto.',
  'common.error.notFound': 'Esto ya no existe.',
  'common.unavailable': 'no disponible',
  'common.today': 'Hoy',
  'common.zoomIn': 'Acercar',
  'common.zoomOut': 'Alejar',
  'common.showAll': 'Mostrar todo',
  'common.rename': 'Cambiar nombre',
  'common.duplicate': 'Duplicar',
  'common.delete': 'Eliminar',
  'common.addFavorite': 'Añadir a favoritos',
  'common.removeFavorite': 'Quitar de favoritos',
  'common.hide': 'Ocultar',
  'common.sort': 'Ordenar',
  'common.default': 'Por defecto',
  'common.local': 'Local',
  'common.useGlobal': 'Usar valor global',
  'common.clear': 'Borrar',
  'common.any': 'Cualquiera',
  'common.back': 'Atrás',
  'common.edit': 'Editar',
  'common.previous': 'Anterior',
  'common.next': 'Siguiente',
  'common.compact': 'Compacta',
  'common.comfortable': 'Cómoda',
  'common.layout': 'Diseño',
  'common.filters': 'Filtros',
  'common.resetAll': 'Restablecer todo',
  'common.moveLeft': 'Mover a la izquierda',
  'common.moveRight': 'Mover a la derecha',
  'common.columns': 'Columnas',
  'common.editView': 'Editar vista',
  'common.copyLink': 'Copiar enlace',
  'common.discard': 'Descartar',
  'common.cancel': 'Cancelar',
  'common.confirm': 'Confirmar',
  'common.saveAsView': 'Guardar como vista',
  'common.save': 'Guardar',
  'common.none': 'Ninguno',
  'common.summary': 'Resumen',
  'common.open': 'Abrir',
  'common.onThisPage': 'En esta página',
  'common.moreActions': 'Más acciones',
  'common.sentToChat': 'Se envía a un chat',
  'common.closePanel': 'Cerrar panel',
  'common.offline': 'No tienes conexión. Se cargará cuando vuelva.',
  'common.refreshFailed': 'No se pudo actualizar. Se muestran datos anteriores.',
  'common.updating': 'Actualizando',
  'common.requestFailed': 'Falló la solicitud.',
  'common.remove': (_f, label) => `Quitar ${label}`,
  'common.actionsFor': (_f, name) => `Acciones de ${name}`,
  'common.editField': (_f, label) => `Editar ${label}`,
  'common.resetToGlobal': (_f, label) => `Restablecer ${label} al valor global`,
  'common.overridesGlobal': (_f, value) => `Sustituye el valor global: ${value}`,
  'common.selectNamed': (_f, name) => `Seleccionar ${name}`,
  'common.filtersCount': (f, n) => (n > 0 ? `Filtros (${f.number(n)})` : 'Filtros'),
  'common.selectedCount': (f, n) => `Selección: ${f.number(n)}`,
  'common.couldNotLoad': (_f, noun) => {
    // The noun stands alone in quotes, so its case and gender never have to agree.
    const label = String(noun).trim()
    return label ? `No se pudo cargar “${label}”.` : 'No se pudo cargar.'
  },
  'common.retryOn': (_f, noun) => {
    const label = String(noun).trim()
    return label ? `“Reintentar” está en “${label}”.` : '“Reintentar” está en otra parte.'
  },
  'common.moreCount': (f, n) => `${f.number(n)} más`,
  'common.favorites': 'Favoritos',
  'common.more': 'Más',
  'common.unsavedChanges': 'Cambios sin guardar',
  'common.previousRecord': 'Registro anterior',
  'common.nextRecord': 'Registro siguiente',
  'common.primary': 'Principal',

  // shell
  'shell.resizeSidebar': 'Cambiar el ancho de la barra lateral',
  'shell.switchWorkspace': 'Cambiar de espacio de trabajo',
  'shell.switchWorkspaceOf': (_f, name) => `Cambiar de espacio de trabajo: ${name}`,
  'shell.expand': 'Expandir barra lateral',
  'shell.collapse': 'Contraer barra lateral',
  'shell.containsActive': 'Contiene la página actual',
  'shell.removeFavorite': (_f, label) => `Quitar ${label} de favoritos`,
  'shell.skip': 'Saltar al contenido',
  'shell.notFound': 'No encontrado',
  'shell.signIn': 'Iniciar sesión',
  'shell.signOut': 'Cerrar sesión',
  'shell.accountMenu': 'menú de la cuenta',
  'shell.settings': 'Ajustes',
  'shell.paletteHint': 'Escribe un comando o una página',
  'shell.searchCommands': 'Buscar comandos',
  'shell.preview': 'Vista previa del resultado',
  'shell.commandPalette': 'Paleta de comandos',
  'shell.keyboardShortcuts': 'Atajos de teclado',
  'shell.pressToOpen': 'Pulsa ? para abrir esta lista.',
  'shell.toggleSidebar': 'Mostrar u ocultar barra lateral',
  'shell.groupShell': 'Interfaz',
  'shell.groupRecord': 'Registro',
  'shell.groupNavigate': 'Navegación',
  'shell.groupGeneral': 'General',
  'shell.signBroken': 'averiado',
  'shell.signNew': 'nuevo',
  'shell.signWork': 'en curso',
  'shell.signAsks': 'pregunta',
  'shell.signStuck': 'atascado',
  'shell.signWaits': 'espera',
  'shell.signQuiet': 'en calma',
  'shell.signEnded': 'terminado',
  'shell.redo': 'Rehacer',
  'shell.goTo': (_f, name) => `Ir a ${name}`,
  'shell.goToIn': (_f, name, section) => `Ir a ${name} · ${section}`,
  'shell.badgeNew': (_f, label) => `${label}, novedades`,
  'shell.badgeCount': (f, label, count) => `${label}, ${f.number(count)}`,

  // content
  'content.diagram': 'Diagrama',

  // diff
  'diff.binary': (_f, name) => `${name}: archivo binario, no se muestra.`,
  'diff.empty': (_f, name) => `${name}: no hay cambios que mostrar.`,
  'diff.tooLarge': (_f, name, size) =>
    `${name}: el diff ocupa ${size} y es demasiado grande para mostrarlo.`,
  'diff.renamed': (_f, from, to) => `Renombrado de ${from} a ${to}, contenido sin cambios.`,
  'diff.unmodified': '{count, plural, one {# línea sin cambios} other {# líneas sin cambios}}',
  'diff.moreContext': 'Líneas sin cambios no mostradas',
  'diff.noNewline': 'Sin salto de línea al final del archivo',
  'diff.file': 'Archivo',

  // keys
  'keys.ctrl': 'Ctrl',
  'keys.alt': 'Alt',
  'keys.shift': 'Mayús',
  'keys.win': 'Win',
  'keys.space': 'Espacio',
  'keys.esc': 'Esc',
  'keys.then': 'luego',

  // status
  'status.up': 'Sube: ',
  'status.upGood': 'Sube, favorable: ',
  'status.upBad': 'Sube, desfavorable: ',
  'status.down': 'Baja: ',
  'status.downGood': 'Baja, favorable: ',
  'status.downBad': 'Baja, desfavorable: ',
  'status.noChange': 'Sin cambios: ',

  // upload
  // The drop zone sets `browse` off inside the drop line, so it has to read as part of that sentence.
  'upload.browse': 'explora',
  'upload.replace': 'Reemplazar archivo',
  'upload.dropOr': (_f, action) => `Arrastra archivos aquí o ${action}`,
  'upload.dropOneOr': (_f, action) => `Arrastra un archivo aquí o ${action}`,
  'upload.limits': (f, type, size, each, count) => {
    const parts = [type]
    if (size !== undefined) parts.push(`hasta ${size}${each ? ' cada uno' : ''}`)
    if (count !== undefined)
      parts.push(
        f.plural(count) === 'one'
          ? `${f.number(count)} archivo como máximo`
          : `${f.number(count)} archivos como máximo`,
      )
    return parts.filter((part) => part !== '').join(', ')
  },
  'upload.onlyCount': (f, n) =>
    f.plural(n) === 'one'
      ? `Solo se puede añadir ${f.number(n)} archivo.`
      : `Solo se pueden añadir ${f.number(n)} archivos.`,
  'upload.notAccepted': (_f, name, type) =>
    type === ''
      ? `${name} no es de un tipo admitido.`
      : `${name} no es de un tipo admitido (${type}).`,
  'upload.overSize': (_f, name, size) => `${name} supera ${size}.`,
  'upload.fileKind': (_f, kind) => FILE_KINDS.get(kind) ?? `archivos ${kind}`,
  'upload.typeList': (_f, ...types) => {
    const last = types.at(-1) ?? ''
    // "o" turns into "u" before a word that starts with the same sound.
    const or = /^h?o/i.test(last) ? 'u' : 'o'
    return `${types.slice(0, -1).join(', ')} ${or} ${last}`
  },
}
