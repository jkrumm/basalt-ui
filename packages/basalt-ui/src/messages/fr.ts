/**
 * The French message pack. Its terms follow `GLOSSARY.md` beside it.
 */
import type { Format } from '../core/format'
import type { BasaltMessages } from '../core/messages'

/** One counted noun; French counts 0 as singular, as `f.plural` does. */
function counted(f: Format, n: number, one: string, other: string): string {
  return `${f.number(n)} ${f.plural(n) === 'one' ? one : other}`
}

/** A step's working time: rounded to the printed precision first, then the unit is picked. */
function stepDuration(f: Format, ms: number): string {
  const whole = Math.round(ms)
  if (whole < 1000) return `${f.number(whole)}\u00a0ms`
  const tenths = Math.round(ms / 100)
  if (tenths < 600) {
    return `${f.number(tenths / 10, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}\u00a0s`
  }
  const minutes = Math.max(1, Math.floor(ms / 60_000))
  if (minutes < 60) return `${f.number(minutes)}\u00a0min`
  const rest = minutes % 60
  const hours = f.number(Math.floor(minutes / 60))
  return rest === 0 ? `${hours}\u00a0h` : `${hours}\u00a0h ${f.number(rest)}\u00a0min`
}

const took = (f: Format, seconds: number | undefined): string =>
  seconds === undefined ? '' : ` · ${f.number(seconds)}\u00a0s`

const STREAM_STATE: ReadonlyMap<string, string> = new Map([
  ['none', 'Aucun flux'],
  ['idle', 'Inactif'],
  ['connecting', 'Connexion en cours'],
  ['live', 'Connecté'],
  ['retrying', 'Reconnexion en cours'],
  ['unauthorized', 'Non autorisé'],
  ['failed', 'Échec'],
  ['done', 'Terminé'],
])

/** Under a minute a run's time keeps a decimal, so a quick command does not read as zero. */
function runTime(f: Format, ms: number): string {
  return ms < 60_000
    ? f.number(ms / 1000, { style: 'unit', unit: 'second', maximumFractionDigits: 1 })
    : f.duration(ms, 'compact')
}

const COLOR_NAMES: ReadonlyMap<string, string> = new Map([
  ['neutral', 'Gris'],
  ['brand', 'Couleur de marque'],
  ['good', 'Vert'],
  ['warn', 'Ambre'],
  ['bad', 'Rouge'],
  ['info', 'Bleu'],
  ['chart-3', 'Bleu sarcelle'],
  ['chart-4', 'Violet'],
])

const ACCENT_NAMES: ReadonlyMap<string, string> = new Map([
  ['blue', 'Bleu'],
  ['violet', 'Violet'],
  ['rose', 'Rose'],
  ['orange', 'Orange'],
  ['green', 'Vert'],
  ['teal', 'Bleu sarcelle'],
])

const FILE_KINDS: ReadonlyMap<string, string> = new Map([
  ['image', 'images'],
  ['audio', 'fichiers audio'],
  ['video', 'vidéos'],
  ['text', 'fichiers texte'],
])

/**
 * Every built-in string in French. Pass it to the provider with its locale; spread it under your own
 * overrides to change a word.
 *
 * @useWhen the app's reader reads French
 * @neverWhen the string is the app's own: a pack holds the parts' built-in strings only
 * @instead BasaltProvider
 *
 * @example
 * <BasaltProvider locale="fr" messages={fr}>
 *   <App />
 * </BasaltProvider>
 */
export const fr: BasaltMessages = {
  // select
  'combobox.create': (_f, text) => `Créer «\u00a0${text}\u00a0»`,
  'select.empty': 'Aucun résultat',
  'select.error': (_f, cause) =>
    cause === ''
      ? 'Les options n’ont pas été chargées. Saisissez à nouveau pour réessayer.'
      : `Les options n’ont pas été chargées\u00a0: ${cause}. Saisissez à nouveau pour réessayer.`,

  // dialogs
  'toast.viewport': 'Notifications',
  'toast.undo': 'Annuler',
  'toast.details': 'Détails',
  'lightbox.pictures': 'Images',
  'lightbox.position': (f, n, total) => `${f.number(n)} sur ${f.number(total)}`,

  // photos
  'photos.stage': 'Visionneuse de photos',
  'photos.failed': 'Cette photo n’a pas été chargée',

  // base
  'base.spinner.loading': 'Chargement',
  'base.password.show': 'Afficher le mot de passe',
  'base.password.hide': 'Masquer le mot de passe',
  'base.infoHint.label': (_f, term) => `Que signifie «\u00a0${term}\u00a0»\u00a0?`,
  'base.number.decrease': 'Diminuer',
  'base.number.increase': 'Augmenter',
  'base.matrix.all': 'Tout',
  'base.popup.list': 'Fenêtre de liste',
  'base.matrix.allForRow': (_f, row) => `Tout pour ${row}`,
  'base.matrix.allForColumn': (_f, column) => `${column} pour toutes les lignes`,

  // date
  'date.rangePlaceholder': 'Choisir une période',
  'date.time': 'Heure',
  'date.previousMonth': 'Mois précédent',
  'date.nextMonth': 'Mois suivant',
  'date.busy': 'occupé',
  'date.range': (f, from, to) => `${f.date(from)} – ${f.date(to)}`,
  'date.rangeStart': (f, from) => `${f.date(from)} –`,

  // cards
  'cards.status': 'État',
  'cards.openNamed': (_f, name) => `Ouvrir ${name}`,
  'cards.doAction': (_f, action) => `Action : ${action}`,

  // lists
  'lists.noItems': 'Aucun élément à comparer pour l’instant',
  'lists.noRows': 'Rien à afficher pour l’instant',
  'lists.noEvents': 'Aucun événement pour l’instant',
  'lists.yesterday': 'Hier',
  'lists.thisWeek': 'Cette semaine',
  'lists.earlierThisMonth': 'Plus tôt ce mois-ci',
  'lists.collapseBody': 'Moins',
  'lists.showMore': (f, n) => `Afficher plus (${f.number(n)})`,
  'lists.rowsShown': (f, shown, total) =>
    `Affichage\u00a0: ${f.number(shown)} sur ${f.number(total)}`,
  'lists.eventCount': (f, n) => counted(f, n, 'événement', 'événements'),
  'lists.stepFailed': 'Échec',
  'lists.stepColumn': 'Étape',
  'lists.durationColumn': 'Durée',
  'lists.timeColumn': 'Heure',
  'lists.usualColumn': 'Durée habituelle',
  'lists.stepUsualMark': 'Un repère sur une barre indique la durée habituelle de l’étape',
  'lists.detailColumn': 'Détail',
  'lists.noMail': 'Aucun message ici',
  'lists.mailUnread': 'Non lu',
  'lists.mailStar': 'Ajouter une étoile',
  'lists.mailUnstar': 'Retirer l’étoile',
  'lists.mailActions': 'Actions sur le message',
  'lists.mailAttachment': 'Contient des pièces jointes',
  'lists.mailDownload': (_f, name) => `Télécharger ${name}`,
  'lists.pictureFailed': 'Non chargée',
  'lists.stepDuration': stepDuration,
  'lists.stepScale': (f, longest) =>
    `Barres à l’échelle de l’étape la plus longue\u00a0: ${stepDuration(f, longest)}`,
  'lists.stepScaleShared': (f, longest) =>
    `Barres à une échelle commune\u00a0: ${stepDuration(f, longest)}`,
  'lists.stepScaleUsual': (f, longest) =>
    `Barres à l’échelle de la plus longue durée habituelle\u00a0: ${stepDuration(f, longest)}`,

  // chain
  'chain.blocks': 'Bloque',
  'chain.planned': 'Prévu',
  'chain.waitsOn': (_f, names) => `En attente de\u00a0: ${names}`,
  'chain.alsoWaitsOn': (_f, names) => `Également en attente de\u00a0: ${names}`,
  'chain.fit': 'Ajuster à la largeur',
  'chain.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'chain.focus': (_f, name) => `Mettre en évidence ${name}`,
  'chain.focusNone': 'Pointez un nœud pour le mettre en évidence',
  'chain.focusNoneTouch': 'Touchez un nœud pour le mettre en évidence',
  'chain.controls': 'Affichage de la chaîne',

  // order
  'order.alone': "N'attendent rien et ne bloquent rien",
  'order.decides': 'Décide de la fin',
  'order.waitsOn': (_f, names) => `Attend ${names}`,
  'order.after': (_f, names) => `après ${names}`,
  'order.steps': (f, count) =>
    `${f.number(count)} ${f.plural(count) === 'one' ? 'étape' : 'étapes'}`,
  'order.hangs': (f, name, more) =>
    more > 0
      ? `La fin dépend de ${name} et de ${f.number(more)} ensuite`
      : `La fin dépend de ${name}`,
  // change
  'change.shipped': 'livré',
  'change.working': 'en cours',
  'change.ready': 'prêt à démarrer',
  'change.blocked': 'pas encore possible',
  'change.stuck': 'bloqué',
  'change.asks': 'vous sollicite',

  // flow
  'flow.tools': 'Outils du canevas',
  'flow.pointer': 'Pointeur',
  'flow.hand': 'Main',
  'flow.fit': 'Ajuster à l’écran',
  'flow.zoom': 'Zoom',
  'flow.zoomLevel': (f, scale) => f.number(scale, { style: 'percent' }),
  'flow.issues': (f, count) =>
    `${f.number(count)} ${f.plural(count) === 'one' ? 'problème' : 'problèmes'}`,
  'flow.rowIssue': (_f, text) => `Problème\u00a0: ${text}`,
  'flow.toFix': (f, count) =>
    count === 1
      ? 'À corriger avant l’exécution'
      : `${f.number(count)} points à corriger avant l’exécution`,
  'flow.allSet': 'Tout le nécessaire est en place',

  // kanban
  'kanban.moveUp': 'Monter',
  'kanban.moveDown': 'Descendre',
  'kanban.moveTo': (_f, column) => `Déplacer vers ${column}`,
  'kanban.actionFor': (_f, action, title) => `${action}\u00a0: ${title}`,
  'kanban.moved': (_f, title, column, position, of) =>
    `${title}\u00a0: déplacement vers ${column}, position ${position} sur ${of}`,
  'kanban.movedTo': (_f, title, column) => `${title}\u00a0: déplacement vers ${column}`,
  'kanban.empty': 'Aucune carte',
  'kanban.addTo': (_f, place) => `Ajouter à ${place}`,

  // sortable
  'sortable.handle': (_f, name) => `Réorganiser ${name}`,
  'sortable.hint': 'Faites glisser ou utilisez les flèches haut et bas pour déplacer',
  'sortable.moved': (_f, name, position, of) =>
    `${name}\u00a0: déplacement en position ${position} sur ${of}`,

  // tree
  'tree.newFile': 'Nouveau fichier',
  'tree.newFolder': 'Nouveau dossier',
  'tree.move': 'Déplacer vers…',
  'tree.copyPath': 'Copier le chemin',
  'tree.reveal': 'Afficher dans l’arborescence',
  'tree.expandBelow': 'Tout développer en dessous',
  'tree.collapseBelow': 'Tout réduire en dessous',
  'tree.unhide': 'Afficher',
  'tree.customize': 'Icône et couleur…',
  'tree.empty': 'Rien ici pour l’instant',
  'tree.filter': 'Filtrer par nom',
  'tree.collapseAll': 'Tout réduire',
  'tree.sortManual': 'Ordre manuel',
  'tree.sortName': 'Nom, de A à Z',
  'tree.sortNameDesc': 'Nom, de Z à A',
  'tree.showHidden': 'Afficher les éléments masqués',
  'tree.revealActive': 'Localiser l’élément ouvert',
  'tree.moveHint':
    'Choisissez un dossier avec les flèches, Entrée pour déplacer, Échap pour annuler',
  'tree.icon': 'Icône',
  'tree.reset': 'Réinitialiser',
  'tree.noMatch': (_f, query) => `Aucun résultat pour «\u00a0${query}\u00a0»`,
  'tree.moved': (_f, names, into) => `${names}\u00a0: déplacement vers ${into}`,
  'tree.colorName': (_f, token) => COLOR_NAMES.get(token) ?? String(token),

  // controls
  'controls.continue': 'Continuer',
  'controls.review': 'Vérification',
  'controls.reviewHelp': 'Vérifiez chaque réponse ou revenez en arrière pour en modifier une.',
  'controls.preview': 'Aperçu',
  'controls.appearance.scheme': 'Thème',
  'controls.appearance.light': 'Clair',
  'controls.appearance.dark': 'Sombre',
  'controls.appearance.system': 'Système',
  'controls.appearance.accent': 'Couleur d’accentuation',
  'controls.appearance.density': 'Densité',
  'controls.appearance.denseHelp': 'Contrôles de 28\u00a0px, un maximum de lignes.',
  'controls.appearance.normal': 'Normale',
  'controls.appearance.normalHelp': 'Contrôles de 32\u00a0px.',
  'controls.appearance.comfortableHelp': 'Contrôles de 40\u00a0px, faciles à toucher.',
  'controls.appearance.panel': 'En retrait',
  'controls.appearance.panelHelp': 'La page repose sur un panneau arrondi.',
  'controls.appearance.flush': 'Bord à bord',
  'controls.appearance.flushHelp':
    'La page touche les bords de la fenêtre. Toujours le cas sur téléphone.',
  'controls.appearance.reset': 'Réinitialiser l’apparence',
  'controls.appearance.accentName': (_f, name) => ACCENT_NAMES.get(name) ?? String(name),
  'controls.rangeFrom': (_f, name) => `${name}\u00a0: de`,
  'controls.rangeTo': (_f, name) => `${name}\u00a0: à`,
  'controls.typeToConfirm': (_f, word) => `Saisissez ${word} pour confirmer`,
  'controls.stepOf': (f, n, total) => `Étape ${f.number(n)} sur ${f.number(total)}`,
  'controls.statusDone': 'terminée',
  'controls.statusCurrent': 'étape en cours',
  'controls.statusUpcoming': 'non commencée',
  'controls.stepperProgress': 'Progression',
  'controls.submitFailed': 'La requête a échoué. Réessayez.',

  // home
  'home.refreshFailed': 'Données enregistrées affichées. La dernière actualisation a échoué.',

  // filters
  'filters.showMore': 'Plus de filtres',
  'filters.on': 'Activé',
  'filters.off': 'Désactivé',
  'filters.filter': 'Filtrer',
  'filters.triggerName': (f, word, n) => (n > 0 ? `${word} (${f.number(n)})` : word),
  'filters.showing': (f, shown, total) =>
    `Affichage\u00a0: ${f.number(shown)} sur ${f.number(total)}`,
  'filters.moreFilters': (f, n) =>
    `${f.number(n)} ${f.plural(n) === 'one' ? 'autre filtre' : 'autres filtres'}`,

  // table
  'table.selectRow': 'Sélectionner la ligne',
  'table.selectGroup': (_f, name) =>
    name === '' ? 'Sélectionner le groupe' : `Sélectionner toutes les lignes de ${name}`,
  'table.selectAll': 'Sélectionner toutes les lignes de cette page',
  'table.actions': 'Actions sur la ligne',
  'table.empty': 'La source n’a renvoyé aucune ligne.',
  'table.noMatches': 'Aucune ligne ne correspond à la recherche et aux filtres actuels',
  'table.noMatchesFilters': 'Aucune ligne ne correspond aux filtres actuels',
  'table.forbidden': 'Vous n’avez pas accès à ces lignes',
  'table.notFound': 'Ces lignes n’existent plus',
  'table.pager': 'Pagination',
  'table.pagePrev': 'Page précédente',
  'table.pageNext': 'Page suivante',
  'table.pageSize': 'Lignes par page',
  'table.pageNumber': (f, page) => `Page ${f.number(page)}`,
  'table.loadMore': 'Charger plus',
  'table.rowRangeNone': 'Aucune ligne sur cette page',
  'table.rowRangeUnknown': 'Lignes affichées',
  'table.rowRange': (f, from, to, total) =>
    `${f.number(from)}–${f.number(to)} sur ${f.number(total)}`,
  'table.search': 'Rechercher des lignes',
  'table.filterAdd': '+ Filtre',
  'table.filterColumn': 'Filtrer par colonne',
  'table.filtersClear': 'Effacer tous les filtres',
  'table.filterValue': 'Contient',
  'table.filterNoOptions': 'Aucune valeur correspondante',
  'table.display': 'Affichage',
  'table.chips': 'Filtres actifs',
  'table.opContains': 'contient',
  'table.opAnyOf': 'est',
  'table.headerFilter': 'Filtrer la colonne...',
  'table.rangeMin': 'Min.',
  'table.rangeMax': 'Max.',
  'table.optionSearch': 'Rechercher des valeurs',
  'table.presets': 'Périodes rapides',
  'table.presetWeek': '7 derniers jours',
  'table.presetMonth30': '30 derniers jours',
  'table.presetThisMonth': 'Ce mois-ci',
  'table.presetThisYear': 'Cette année',
  'table.orderCategories': 'Ordonner les catégories...',
  'table.orderReset': 'Rétablir par défaut',
  'table.orderHint': 'Faites glisser une ligne ou appuyez sur Alt avec une flèche',
  'table.bulk': 'Actions groupées',
  'table.bulkClear': 'Effacer la sélection',
  'table.sortAsc': 'Trier par ordre croissant',
  'table.sortDesc': 'Trier par ordre décroissant',
  'table.sortClear': 'Aucun tri',
  'table.hideColumn': 'Masquer la colonne',
  'table.resetColumn': 'Réinitialiser la colonne',
  'table.moveStart': 'Déplacer tout à gauche',
  'table.moveEnd': 'Déplacer tout à droite',
  'table.sortedAsc': 'tri croissant',
  'table.sortedDesc': 'tri décroissant',
  'table.pinColumn': 'Épingler la colonne',
  'table.unpinColumn': 'Désépingler la colonne',
  'table.views': 'Vues',
  'table.viewNone': 'Toutes les lignes',
  'table.viewNew': 'Nouvelle vue',
  'table.viewModified': 'modifiée',
  'table.viewMenuSave': 'Enregistrer les modifications',
  'table.viewMenuDiscard': 'Abandonner les modifications',
  'table.viewSetDefault': 'Définir par défaut',
  'table.viewUnsetDefault': 'Ne plus utiliser par défaut',
  'table.viewExport': 'Exporter',
  'table.viewAdd': 'Ajouter une vue',
  'table.viewAddShort': 'Vue',
  'table.viewFailed': 'Impossible de mettre à jour les vues',
  'table.panelWide': 'Large',
  'table.panelCustom': 'Personnalisée',
  'table.panelName': 'Nom',
  'table.panelSharing': 'Partage',
  'table.panelShared': 'Partagée',
  'table.panelPrivate': 'Privée',
  'table.panelDefaultView': 'Vue par défaut',
  'common.yes': 'Oui',
  'common.no': 'Non',
  'table.panelRowHeight': 'Hauteur des lignes',
  'table.panelColumnWidth': 'Largeur des colonnes',
  'table.panelResetWidths': 'Réinitialiser les largeurs',
  'table.panelAllShown': 'Toutes affichées',
  'table.panelFilter': 'Filtre',
  'table.panelSortDefault': 'Ordre par défaut',
  'table.panelGroup': 'Regroupement',
  'table.panelDuplicate': 'Dupliquer la vue',
  'table.panelExport': 'Exporter le tableau',
  'table.panelRemove': 'Supprimer la vue',
  'table.panelNameTaken': 'Une autre vue porte ce nom. Choisissez-en un autre.',
  'table.panelPrivateHint': 'Vous seul voyez cette vue',
  'table.panelSharedHint': 'Visible par toute personne ayant accès à ce tableau',
  'table.panelCompactRows': 'Plus de lignes à l’écran',
  'table.panelDefaultRows': 'Équilibrée pour la lecture',
  'table.panelComfortableRows': 'Plus d’espace autour de chaque ligne',
  'table.panelCompactWidth': 'Colonnes étroites, davantage à l’écran',
  'table.panelDefaultWidth': 'Chaque colonne à la largeur de son type',
  'table.panelWideWidth': 'Colonnes larges, moins de texte tronqué',
  'table.panelHideAll': 'Tout masquer',
  'table.panelLocked': 'Toujours affichée',
  'table.panelDirection': 'Sens',
  'table.panelAscending': 'Croissant',
  'table.panelDescending': 'Décroissant',
  'table.panelCancel': 'Annuler',
  'table.details': 'Détails',
  'table.rowsBelow': 'Sous-lignes',
  'table.aggSum': 'Somme',
  'table.aggMean': 'Moyenne',
  'table.aggMin': 'Min.',
  'table.aggMax': 'Max.',
  'table.aggCount': 'Nombre',
  'table.rowNumber': 'Ligne',
  'table.resetWidth': 'Réinitialiser la largeur',
  'table.groupNone': 'Dégrouper',
  'table.layoutTable': 'Tableau',
  'table.layoutList': 'Liste',
  'table.layoutBoard': 'Tableau Kanban',
  'table.layoutGallery': 'Galerie',
  'table.layoutTableHint': 'Des lignes et des colonnes à comparer',
  'table.layoutListHint': 'Une ligne par fiche',
  'table.layoutBoardHint': 'Des cartes en colonnes, à faire glisser',
  'table.layoutBoardStaticHint': 'Des cartes en colonnes par statut',
  'table.layoutGalleryHint': 'Des cartes en grille',
  'table.viewAddLayout': 'Ajouter une vue',
  'table.boardGroupBy': 'Grouper par',
  'table.cardSelect': 'Sélectionner',
  'table.cardDeselect': 'Désélectionner',
  'table.countdownLate': (f, days) => `${counted(f, days, 'jour', 'jours')} de retard`,
  'table.countdownIn': (f, days) => `dans ${counted(f, days, 'jour', 'jours')}`,
  'table.trendUp': (_f, before) => `en hausse par rapport à ${before}`,
  'table.trendDown': (_f, before) => `en baisse par rapport à ${before}`,
  'table.trendFlat': (_f, before) => `inchangé par rapport à ${before}`,
  'table.fraction': (f, part, whole) => `${f.number(part)} sur ${f.number(whole)}`,
  'table.meterName': (_f, column, value, target) =>
    target === undefined
      ? `${column}\u00a0: ${value}`
      : `${column}\u00a0: ${value} pour un objectif de ${target}`,
  'table.groupRows': (f, count) => counted(f, count, 'ligne', 'lignes'),
  'table.allMatching': (f, count) =>
    f.plural(count) === 'one'
      ? `${f.number(count)} ligne sélectionnée`
      : `Les ${f.number(count)} lignes sont sélectionnées`,
  'table.selectAllMatching': (f, count) =>
    f.plural(count) === 'one'
      ? `Sélectionner ${f.number(count)} ligne`
      : `Sélectionner les ${f.number(count)} lignes`,
  'table.chipRemove': (_f, subject) => `Retirer le filtre ${subject}`,
  'table.resizeColumn': (_f, header) => `Redimensionner la colonne ${header}`,
  'table.groupBy': (_f, header) => `Grouper par ${header}`,
  'table.summaryOf': (_f, header) => `Synthèse\u00a0: ${header}`,
  'table.boardHint': (_f, header) =>
    `Faites glisser une carte pour modifier la valeur «\u00a0${header}\u00a0»`,
  'table.boardFailed': (_f, title) =>
    `Impossible de déplacer «\u00a0${title}\u00a0». La carte a repris sa place.`,
  'table.viewCopyOf': (_f, name) => `${name} (copie)`,
  'table.viewMenu': (_f, name) => `Actions de la vue ${name}`,
  'table.panelTitleOf': (_f, name) => `Modifier la vue\u00a0: ${name}`,
  'table.panelRemoveConfirm': (_f, name) =>
    `Supprimer la vue «\u00a0${name}\u00a0»\u00a0? Cette action est irréversible.`,
  'table.panelFilterOf': (_f, header) => `Filtre\u00a0: ${header}`,
  'table.rangeBetween': (_f, from, to) => `${from} – ${to}`,
  'table.rangeFrom': (_f, value) => `≥ ${value}`,
  'table.rangeTo': (_f, value) => `≤ ${value}`,
  'table.dayFrom': (_f, value) => `à partir du ${value}`,
  'table.dayTo': (_f, value) => `jusqu’au ${value}`,
  'table.filterOf': (_f, header) => `Filtrer ${header}`,
  'table.filteredBy': (_f, value) => `filtre\u00a0: ${value}`,
  'table.orderOf': (_f, header) => `Ordre\u00a0: ${header}`,
  'table.dateRange': (_f, header) => `${header}\u00a0: période`,
  'table.optionsOf': (_f, header) => `${header}\u00a0: valeurs`,
  'table.searchIn': (_f, label) => `Rechercher\u00a0: ${label}`,
  'table.displayHidden': (f, hidden) => `Affichage, ${counted(f, hidden, 'masquée', 'masquées')}`,
  'table.displayFrom': (f, px) => `Visible à partir de ${f.number(px)} px`,
  'table.displayNever': 'Jamais visible',
  'table.panelHidden': (f, count) => counted(f, count, 'masquée', 'masquées'),
  'table.panelActive': (f, count) => counted(f, count, 'actif', 'actifs'),
  'table.orderMoved': (f, label, at, of) =>
    `${label}\u00a0: déplacement en position ${f.number(at)} sur ${f.number(of)}`,
  'table.orderHandle': (f, label, at, of) =>
    `Déplacer ${label}, position ${f.number(at)} sur ${f.number(of)}`,
  'table.actionsHeader': 'Actions',
  'table.boolTrue': 'vrai',
  'table.boolFalse': 'faux',

  // live
  'live.connected': 'En direct',
  'live.polling': 'Actualisation périodique',
  'live.reconnecting': 'Reconnexion',
  'live.offline': 'Hors ligne',
  'live.unauthorized': 'Session fermée',
  'live.name': 'Connexion',
  'live.stream': 'Flux',
  'live.lastEvent': 'Dernier événement',
  'live.dataAge': 'Données',
  'live.never': 'Pas encore',
  'live.refresh': 'Actualiser',
  'live.updated': (f, at) => `Mise à jour\u00a0: ${f.dateTime(at)}`,
  'live.streamState': (_f, stream) => STREAM_STATE.get(stream) ?? String(stream),

  // menu
  'menu.openInNewTab': 'Ouvrir dans un nouvel onglet',
  'menu.copyValue': 'Copier la valeur',
  'menu.pin': 'Épingler',
  'menu.unpin': 'Désépingler',
  'menu.closeOthers': 'Fermer les autres',
  'menu.removed': 'Supprimé',

  // mark
  'mark.chartRole': 'graphique',
  'mark.noData': 'Aucune mesure',
  'mark.noValue': 'aucune donnée',
  'mark.warnMark': 'avertissement',
  'mark.badMark': 'problème',
  'mark.openFrom': (_f, from) => `depuis ${from}, en cours`,
  'mark.rangeBetween': (_f, from, to) => `${from} à ${to}`,
  'mark.comparedWith': (_f, reading, other) => `${reading}, comparé à ${other}`,
  'mark.summary': (_f, lo, hi, last) => `Minimum ${lo}, maximum ${hi}, dernière valeur ${last}`,
  'mark.pastRuleFor': (_f, side, rule, spent) =>
    `${side === 'above' ? 'Au-dessus de' : 'En dessous de'} ${rule} pendant ${spent}`,
  'mark.pastRuleShare': (_f, side, rule, share) =>
    `${side === 'above' ? 'Au-dessus de' : 'En dessous de'} ${rule} pour ${share} des valeurs`,

  // charts
  'charts.expand': (_f, title) => (title === '' ? 'Agrandir' : `Agrandir ${title}`),
  'charts.csv': 'Télécharger en CSV',
  'charts.nothingPlotted': 'Rien à tracer sur cette plage.',
  'charts.loadingChart': 'Chargement du graphique',
  'charts.legend': 'Légende',
  'charts.amount': 'Montant',
  'charts.extremeHigh': 'Maximum',
  'charts.extremeLow': 'Minimum',
  'charts.runningTotal': 'Total cumulé',
  'charts.windowStart': 'Début de la plage',
  'charts.windowEnd': 'Fin de la plage',
  'charts.rangeStart': 'Début de la sélection',
  'charts.compare': 'Évolution sur la plage marquée',
  'charts.compareMean': (_f, value) => `moyenne ${value}`,
  'charts.compareZoom': 'Zoomer',
  'charts.rangeEnd': 'Fin de la sélection',
  'charts.rangeSpan': (_f, from, to, length) => `de ${from} à ${to}, ${length}`,
  'charts.rangeStep': (_f, at, length) => `${at}, ${length}`,
  'charts.rangePoints': (f, n) => `${f.number(n)} ${f.plural(n) === 'one' ? 'point' : 'points'}`,
  'charts.windowOf': (_f, name) => `${name}\u00a0: plage`,
  'charts.value': 'Valeur',
  'charts.flowOf': (_f, from, to) => `${from} vers ${to}`,
  'charts.shareOfSource': 'Part de la source',
  'charts.seriesSummary': (_f, name, lo, hi, last) =>
    `${name}\u00a0: minimum ${lo}, maximum ${hi}, dernière valeur ${last}`,
  'charts.seriesCategories': (_f, name, list) => `${name}\u00a0: ${list}`,
  'charts.seriesNoData': (_f, name) => `${name}\u00a0: aucune donnée`,
  'charts.xHeader': 'x',
  'charts.reduced': (f, points) =>
    `${f.number(points)} points, tracés comme le maximum et le minimum de chaque pixel`,

  // ai
  'ai.toolRunning': 'En cours',
  'ai.toolAwaitingApproval': 'En attente d’approbation',
  'ai.toolDenied': 'Refusé',
  'ai.toolArguments': 'Arguments',
  'ai.toolResult': 'Résultat',
  'ai.toolShowAll': 'Tout afficher',
  'ai.toolWaiting': 'En attente du résultat…',
  'ai.toolRetry': 'Réessayer',
  'ai.approve': 'Approuver',
  'ai.deny': 'Refuser',
  'ai.approved': 'Approuvé',
  'ai.questionProposed': 'proposée',
  'ai.questionOwn': 'Avec vos mots',
  'ai.questionAnswer': 'Répondre',
  'ai.questionLater': 'Pas maintenant',
  'ai.questionPrevious': 'Question précédente',
  'ai.questionNext': 'Question suivante',
  'ai.questionStep': (f, current, total) => `${f.number(current)} sur ${f.number(total)}`,
  'ai.questionFailed': 'La réponse n’est pas arrivée. Réessayez.',
  'ai.blockUnavailable': 'Impossible d’afficher ce contenu.',
  'ai.steps': (f, n, seconds) =>
    `${counted(f, n, 'outil utilisé', 'outils utilisés')}${took(f, seconds)}`,
  'ai.stepsFailed': (f, n, failed, seconds) =>
    `${counted(f, n, 'outil utilisé', 'outils utilisés')}, ${f.number(failed)} en échec${took(f, seconds)}`,
  'ai.reasoned': (f, seconds) => `Réflexion terminée${took(f, seconds)}`,
  'ai.thinking': 'Réflexion en cours',
  'ai.composerSend': 'Envoyer',
  'ai.composerStop': 'Arrêter',
  'ai.composerAdd': 'Ajouter',
  'ai.composerAttach': 'Joindre des fichiers',
  'ai.composerMention': 'Mentionner',
  'ai.composerFiles': 'Fichiers joints',
  'ai.composerRemoveFile': 'Retirer',
  'ai.composerUploading': 'Envoi…',
  'ai.composerFailed': 'Échec',
  'ai.composerAbout': 'Références',
  'ai.mentions': 'Mentions',
  'ai.modelSearch': 'Rechercher des modèles',
  'ai.modelsSelected': (f, n) => counted(f, n, 'modèle sélectionné', 'modèles sélectionnés'),
  'ai.models': (f, n) => counted(f, n, 'modèle', 'modèles'),
  'ai.actions': 'Actions sur le message',
  'ai.actionCopy': 'le message',
  'ai.actionRegenerate': 'Régénérer',
  'ai.actionGood': 'Bonne réponse',
  'ai.actionBad': 'Mauvaise réponse',
  'ai.conversationNewLine': 'Nouveau',
  'ai.conversationLatest': 'Derniers messages',
  'ai.conversationTurns': 'Échanges',
  'ai.conversationNew': (f, n) => counted(f, n, 'nouveau', 'nouveaux'),

  // page
  'page.kindInfo': 'Info',
  'page.kindGood': 'Succès',
  'page.kindWarn': 'Avertissement',
  'page.kindBad': 'Erreur',
  'page.pinPanel': 'Ancrer le panneau',
  'page.resizeList': 'Redimensionner la liste',
  'page.openFullPage': 'Ouvrir en pleine page',
  'page.closeRecord': 'Fermer la fiche',
  'page.itemAttention': 'À vérifier',
  'page.openAs': 'Mode d’ouverture',
  'page.presentPeek': 'Panneau latéral',
  'page.presentWindow': 'Fenêtre',
  'page.presentPage': 'Pleine page',
  'page.presentDrawer': 'Tiroir',
  'page.presentCorner': 'Panneau en coin',
  'page.discardTitle': 'Abandonner les modifications\u00a0?',
  'page.discardDescription': 'Vos modifications de cette fiche ne sont pas encore enregistrées.',
  'page.keepEditing': 'Continuer la saisie',
  'page.presentSheet': 'Volet',
  'page.resizeDrawer': 'Redimensionner le tiroir',
  'page.minimise': 'Réduire',
  'page.restore': 'Restaurer',
  'page.propertyEmpty': 'Non défini',
  'page.propertyInvalid': 'Erreur\u00a0: cette valeur n’est pas valide.',
  'page.propertyRange': (f, min, max) =>
    `Erreur\u00a0: saisissez un nombre compris entre ${f.number(min)} et ${f.number(max)}.`,
  'page.minRead': (f, minutes) => `${f.number(minutes)}\u00a0min de lecture`,

  // runs
  'runs.list': 'Exécutions',
  'runs.waiting': 'En attente',
  'runs.running': 'En cours',
  'runs.waitingHint': 'En attente de la commande précédente.',
  'runs.stepOk': 'réussi',
  'runs.stepFailed': 'échoué',
  'runs.elapsed': (f, ms) => `En cours depuis ${f.duration(ms, 'compact')}.`,
  'runs.finished': (f, ms) => `Terminé en ${runTime(f, ms)}.`,
  'runs.failed': (_f, label) => `${label}\u00a0: échec`,
  'runs.steps': (f, count) => `Étapes (${f.number(count)})`,

  // schedule
  'schedule.railContent': 'À côté du planning',
  'schedule.period': 'Période',
  'common.view': 'Vue',
  'schedule.day': 'Jour',
  'schedule.week': 'Semaine',
  'schedule.month': 'Mois',
  'schedule.allDay': 'Toute la journée',
  'schedule.upNext': 'À suivre',
  'schedule.nothingNext': 'Rien d’autre de prévu',
  'schedule.days': 'Jours de la semaine',
  'schedule.failed': 'Impossible de charger le planning. La requête a échoué.',
  'schedule.more': (f, n) => `+${counted(f, n, 'autre', 'autres')}`,
  'schedule.slot': (f, at) => `Nouvel événement\u00a0: ${f.dateTime(at)}`,

  // common
  'common.dismiss': 'Fermer',
  'common.search': 'Rechercher',
  'common.loading': 'Chargement…',
  'common.close': 'Fermer',
  'common.resizePanel': 'Redimensionner le panneau',
  'common.done': 'Terminé',
  'common.copy': 'Copier',
  'common.copyNamed': 'Copier {label}',
  'common.copied': 'Copié',
  'common.color': 'Couleur',
  'common.pickDate': 'Choisir une date',
  'common.retry': 'Réessayer',
  'common.clearFilters': 'Effacer les filtres',
  'common.error.default': 'Impossible de charger ce contenu. La requête a échoué.',
  'common.error.forbidden': 'Vous n’avez pas accès à ce contenu.',
  'common.error.notFound': 'Ce contenu n’existe plus.',
  'common.unavailable': 'indisponible',
  'common.today': 'Aujourd’hui',
  'common.zoomIn': 'Zoom avant',
  'common.zoomOut': 'Zoom arrière',
  'common.showAll': 'Tout afficher',
  'common.rename': 'Renommer',
  'common.duplicate': 'Dupliquer',
  'common.delete': 'Supprimer',
  'common.addFavorite': 'Ajouter aux favoris',
  'common.removeFavorite': 'Retirer des favoris',
  'common.hide': 'Masquer',
  'common.sort': 'Tri',
  'common.default': 'Par défaut',
  'common.local': 'Local',
  'common.useGlobal': 'Utiliser la valeur globale',
  'common.clear': 'Effacer',
  'common.any': 'Indifférent',
  'common.back': 'Retour',
  'common.edit': 'Modifier',
  'common.previous': 'Précédent',
  'common.next': 'Suivant',
  'common.compact': 'Compacte',
  'common.comfortable': 'Aérée',
  'common.layout': 'Disposition',
  'common.filters': 'Filtres',
  'common.resetAll': 'Tout réinitialiser',
  'common.moveLeft': 'Déplacer à gauche',
  'common.moveRight': 'Déplacer à droite',
  'common.columns': 'Colonnes',
  'common.editView': 'Modifier la vue',
  'common.copyLink': 'Copier le lien',
  'common.discard': 'Abandonner',
  'common.cancel': 'Annuler',
  'common.confirm': 'Confirmer',
  'common.saveAsView': 'Enregistrer comme vue',
  'common.save': 'Enregistrer',
  'common.none': 'Aucun',
  'common.summary': 'Synthèse',
  'common.open': 'Ouvrir',
  'common.onThisPage': 'Sur cette page',
  'common.moreActions': 'Autres actions',
  'common.sentToChat': 'Envoyé à un chat',
  'common.closePanel': 'Fermer le panneau',
  'common.offline': 'Vous êtes hors ligne. Le chargement se fera au retour de la connexion.',
  'common.refreshFailed': 'Échec de l’actualisation. Données précédentes affichées.',
  'common.updating': 'Mise à jour en cours',
  'common.requestFailed': 'La requête a échoué.',
  'common.remove': (_f, label) => `Retirer ${label}`,
  'common.actionsFor': (_f, name) => `Actions pour ${name}`,
  'common.editField': (_f, label) => `Modifier ${label}`,
  'common.resetToGlobal': (_f, label) => `${label}\u00a0: rétablir la valeur globale`,
  'common.overridesGlobal': (_f, value) => `Remplace la valeur globale\u00a0: ${value}`,
  'common.selectNamed': (_f, name) => `Sélectionner ${name}`,
  'common.filtersCount': (f, n) => (n > 0 ? `Filtres (${f.number(n)})` : 'Filtres'),
  'common.selectedCount': (f, n) => `Sélection\u00a0: ${f.number(n)}`,
  'common.couldNotLoad': (_f, noun) => {
    // The noun stands alone in quotes: it is never lower-cased and needs no article.
    const label = String(noun).trim()
    return label ? `Impossible de charger «\u00a0${label}\u00a0».` : 'Chargement impossible.'
  },
  'common.retryOn': (_f, noun) => {
    const label = String(noun).trim()
    return label
      ? `«\u00a0Réessayer\u00a0» se trouve sur «\u00a0${label}\u00a0».`
      : '«\u00a0Réessayer\u00a0» se trouve sur une autre partie.'
  },
  'common.moreCount': (f, n) => `${f.number(n)} de plus`,
  'common.favorites': 'Favoris',
  'common.more': 'Plus',
  'common.unsavedChanges': 'Modifications non enregistrées',
  'common.previousRecord': 'Fiche précédente',
  'common.nextRecord': 'Fiche suivante',
  'common.primary': 'Principale',

  // shell
  'shell.resizeSidebar': 'Redimensionner la barre latérale',
  'shell.switchWorkspace': 'Changer d’espace de travail',
  'shell.switchWorkspaceOf': (_f, name) => `Changer d’espace de travail\u00a0: ${name}`,
  'shell.expand': 'Développer la barre latérale',
  'shell.collapse': 'Réduire la barre latérale',
  'shell.containsActive': 'Contient la page actuelle',
  'shell.removeFavorite': (_f, label) => `Retirer ${label} des favoris`,
  'shell.skip': 'Aller au contenu',
  'shell.notFound': 'Page introuvable',
  'shell.signIn': 'Se connecter',
  'shell.signOut': 'Se déconnecter',
  'shell.accountMenu': 'menu du compte',
  'shell.settings': 'Paramètres',
  'shell.paletteHint': 'Saisissez une commande ou une page',
  'shell.searchCommands': 'Rechercher des commandes',
  'shell.preview': 'Aperçu du résultat',
  'shell.commandPalette': 'Palette de commandes',
  'shell.keyboardShortcuts': 'Raccourcis clavier',
  'shell.pressToOpen': 'Appuyez sur ? pour ouvrir cette liste.',
  'shell.toggleSidebar': 'Afficher ou masquer la barre latérale',
  'shell.groupShell': 'Interface',
  'shell.groupRecord': 'Fiche',
  'shell.groupNavigate': 'Navigation',
  'shell.groupGeneral': 'Général',
  'shell.signBroken': 'en panne',
  'shell.signNew': 'nouveau',
  'shell.signWork': 'en cours',
  'shell.signAsks': 'demande',
  'shell.signStuck': 'bloqué',
  'shell.signWaits': 'attend',
  'shell.signQuiet': 'au calme',
  'shell.signEnded': 'terminé',
  'shell.redo': 'Rétablir',
  'shell.goTo': (_f, name) => `Aller à ${name}`,
  'shell.goToIn': (_f, name, section) => `Aller à ${name} · ${section}`,
  'shell.badgeNew': (_f, label) => `${label}, nouveauté`,
  'shell.badgeCount': (f, label, count) => `${label}, ${f.number(count)}`,

  // content
  'content.diagram': 'Diagramme',

  // diff
  'diff.binary': (_f, name) => `${name} : fichier binaire, non affiché.`,
  'diff.empty': (_f, name) => `${name} : aucune modification à afficher.`,
  'diff.tooLarge': (_f, name, size) =>
    `${name} : le diff pèse ${size}, trop volumineux pour être affiché.`,
  'diff.renamed': (_f, from, to) => `Renommé de ${from} en ${to}, contenu inchangé.`,
  'diff.unmodified': '{count, plural, one {# ligne inchangée} other {# lignes inchangées}}',
  'diff.moreContext': 'Lignes inchangées non affichées',
  'diff.noNewline': 'Pas de saut de ligne à la fin du fichier',
  'diff.file': 'Fichier',

  // keys
  'keys.ctrl': 'Ctrl',
  'keys.alt': 'Alt',
  'keys.shift': 'Maj',
  'keys.win': 'Win',
  'keys.space': 'Espace',
  'keys.esc': 'Échap',
  'keys.then': 'puis',

  // status
  'status.up': 'Hausse\u00a0: ',
  'status.upGood': 'Hausse, favorable\u00a0: ',
  'status.upBad': 'Hausse, défavorable\u00a0: ',
  'status.down': 'Baisse\u00a0: ',
  'status.downGood': 'Baisse, favorable\u00a0: ',
  'status.downBad': 'Baisse, défavorable\u00a0: ',
  'status.noChange': 'Aucun changement\u00a0: ',

  // upload
  'upload.browse': 'parcourez vos fichiers',
  'upload.replace': 'Remplacer le fichier',
  'upload.dropOr': (_f, action) => `Déposez des fichiers ici ou ${action}`,
  'upload.dropOneOr': (_f, action) => `Déposez un fichier ici ou ${action}`,
  'upload.limits': (f, type, size, each, count) => {
    const parts = [type]
    if (size !== undefined) parts.push(`${size} max.${each ? ' par fichier' : ''}`)
    if (count !== undefined) parts.push(`${counted(f, count, 'fichier', 'fichiers')} max.`)
    return parts.filter((part) => part !== '').join(', ')
  },
  'upload.onlyCount': (f, n) =>
    n === 1
      ? 'Vous ne pouvez ajouter qu’un seul fichier.'
      : `Vous ne pouvez ajouter que ${counted(f, n, 'fichier', 'fichiers')}.`,
  'upload.notAccepted': (_f, name, type) =>
    type === ''
      ? `${name}\u00a0: type de fichier non accepté.`
      : `${name}\u00a0: type de fichier non accepté (acceptés\u00a0: ${type}).`,
  'upload.overSize': (_f, name, size) => `${name} dépasse ${size}.`,
  'upload.fileKind': (_f, kind) => FILE_KINDS.get(kind) ?? `fichiers ${kind}`,
  'upload.typeList': (_f, ...types) => `${types.slice(0, -1).join(', ')} ou ${types.at(-1)}`,
}
