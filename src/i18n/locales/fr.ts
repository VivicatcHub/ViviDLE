import type { Catalogue } from "./en";

export const fr: Catalogue = {
  common: {
    all: "Tout",
    clear: "Effacer",
    close: "Fermer",
    found: "Déjà trouvé",
    level: "Niveau",
    game: "Jeu",
    bestStreak: "Meilleure série",
    finished: "Terminées",
  },

  numbers: {
    one: "un",
    two: "deux",
    three: "trois",
    four: "quatre",
    five: "cinq",
    six: "six",
    seven: "sept",
    eight: "huit",
  },

  language: {
    label: "Langue",
    en: "English",
    fr: "Français",
  },

  menu: {
    label: "Menu : langue, retour, thème",
  },

  theme: {
    toLight: "Passer en mode clair",
    toDark: "Passer en mode sombre",
  },

  nav: {
    main: "Navigation principale",
    game: "Jeu",
    stats: "Stats",
    universe: "Changer d'univers (actuel : {{universe}})",
    allUniverses: "Tous les univers",
  },

  picker: {
    title: "Choisissez un univers",
    intro:
      "Les mêmes jeux et les mêmes règles partout : chaque univers a ses propres énigmes du jour, sa progression et ses séries.",
    back: "Retour à {{universe}}",
    list: "Univers",
    current: "Actuel",
    new: "Nouveau",
    allDone: "Tout est terminé aujourd'hui",
    progress: "{{level}} : {{over}} sur {{total}} terminées aujourd'hui",
  },

  app: {
    title: "ViviDLE",
    description:
      "Un jeu quotidien de devinettes de personnages, alimenté par une base JSON.",
    footer: "De nouvelles énigmes chaque jour. Projet de fan par Vivicaty.",
    loading: "Chargement de la base de personnages…",
  },

  errors: {
    dataTitle: "Les données posent problème",
    noUniverse: "Aucun univers n'est installé dans public/data/.",
    index: "Impossible de lire l'index des univers : {{message}}",
    dataset: "Impossible de charger « {{id}} » : {{message}}",
  },

  difficulty: {
    easy: {
      label: "Facile",
      blurb: "Les noms que tous les fans connaissent par cœur.",
    },
    hard: {
      label: "Difficile",
      blurb: "Les seconds rôles — même les fans ne s'en souviennent pas tous.",
    },
    tooltip: "{{label}} — {{blurb}}",
  },

  games: {
    aria: "Mini-jeux",
    /** A game a universe names itself: "Quote DLE". */
    titleFor: "{{label}} DLE",
    classic: {
      label: "Personnage",
      title: "Personnage DLE",
      description: "Vert : exact. Jaune : partiel. Flèches : plus ou moins.",
      shareLabel: "Personnage",
    },
    value: {
      label: "Valeur",
      title: "Valeur DLE",
      description: "À qui cela appartient-il ?",
      shareLabel: "Valeur",
    },
    hidden: {
      label: "Flou",
      title: "Flou DLE",
      description: "Chaque erreur rend l'image plus nette.",
      shareLabel: "Flou",
    },
    zoomed: {
      label: "Zoom",
      title: "Zoom DLE",
      description: "Chaque erreur dézoome.",
      shareLabel: "Zoom",
    },
    silhouette: {
      label: "Silhouette",
      title: "Silhouette DLE",
      description: "Chaque erreur éclaircit l'ombre.",
      shareLabel: "Silhouette",
    },
    picture: {
      label: "Image",
      title: "Image DLE",
      description: "À qui appartient cette image ?",
      shareLabel: "Image",
    },
  },

  ladder: {
    aria: "Difficulté",
    characters_one: "{{count}} personnage",
    characters_other: "{{count}} personnages",
    locked: "Terminez {{label}}",
    done: "Terminée aujourd'hui",
    lockedHint:
      "Terminez l'énigme {{previous}} du jour pour débloquer {{label}}",
    emptyHint: "Aucun personnage n'est classé {{label}}",
    emptyLevel:
      "Aucun personnage de cet univers n'est classé <1>{{label}}</1> : il n'y a donc pas d'énigme à jouer ici.",
  },

  play: {
    /** Hard's extra Classic column: a field it does not name. */
    surprise: "Surprise",
    giveUp: "Abandonner",
    freeRow: "Réponse d'hier · offerte",
    clue: "Indice",
    mystery: "Personnage mystère",
    noImage: "Aucune image pour ce personnage",
    showOriginalBlur: "Revoir le flou d'origine",
    showOriginalZoom: "Revoir le zoom d'origine",
    showOriginalSilhouette: "Revoir l'ombre d'origine",
    showCurrent: "Revenir à l'image actuelle",
    revealed: "Entièrement révélé",
    reveal: "Révélation {{step}}/{{levels}}",
    cell: "{{attribute}} : {{value}}",
    cellHigher: "{{attribute}} : {{value}} — la réponse est plus élevée",
    cellLower: "{{attribute}} : {{value}} — la réponse est plus basse",
  },

  welcome: {
    aria: "Bienvenue sur ViviDLE",
    kicker: "Bienvenue sur",
    intro:
      "Chaque jour, devinez des personnages de {{universe}} dans {{games}} mini-jeux. Les mêmes énigmes pour tout le monde, renouvelées à minuit.",
    pillGames_one: "{{count}} mini-jeu par jour",
    pillGames_other: "{{count}} mini-jeux par jour",
    pillLevels: "Facile, puis Difficile",
    pillDaily: "Nouveau à minuit",
    levels:
      "Chaque jeu a deux niveaux : terminez le Facile pour débloquer le Difficile. Finir les {{games}} énigmes Faciles ouvre {{theCard}}, la fiche de tous les personnages.",
    levelsSingle:
      "Finir les {{games}} énigmes du jour ouvre {{theCard}}, la fiche de tous les personnages.",
    step: "Étape {{current}} sur {{total}}",
    goTo: "Aller à l'étape {{step}}",
    classic:
      "Proposez un personnage : chaque colonne dit à quel point il ressemble au mystère. Vert : exact, jaune : en partie, rouge : faux, et une flèche indique plus ou moins.",
    value:
      "Un indice, un personnage : trouvez à qui il appartient. Des indices se débloquent après quelques erreurs, dans tous les jeux.",
    hidden: "L'image commence floue. Chaque erreur la rend un peu plus nette.",
    zoomed:
      "L'image commence très zoomée. Chaque erreur fait reculer la caméra.",
    silhouette:
      "L'image commence en ombre noire. Chaque erreur laisse passer un peu plus de lumière.",
    picture:
      "Toute l'image, dès le départ : elle est assez difficile comme ça. Des indices arrivent après quelques erreurs.",
    mystery: "Personnage mystère",
    settingsTitle: "Avant de jouer",
    languageTitle: "Votre langue",
    languageBody:
      "Français ou anglais, à changer à tout moment depuis la barre du haut (le menu ☰ sur téléphone). Essayez ici.",
    feedbackTitle: "Un problème ?",
    feedbackBody:
      "Un personnage manquant, une info fausse, un bug : la bulle dans la barre du haut (dans le menu ☰ sur téléphone) ouvre un court formulaire.",
    universesTitle: "D'autres univers",
    universesBody:
      "Le bouton de l'univers, dans la barre du haut, les montre tous, avec où vous en êtes aujourd'hui dans chacun. Chaque univers garde sa propre progression.",
    replay: "Envie de revoir cette visite ? Elle est toujours sur",
    skip: "Passer",
    back: "Retour",
    next: "Suivant",
    play: "Jouer",
    replayLink: "Revoir la visite",
  },

  notFound: {
    title: "Page introuvable",
    message: "Cette page n'existe pas — ou plus.",
    home: "Retour au jeu",
  },

  hints: {
    aria: "Indices",
    reveal: "Voir",
    in_one: "encore {{count}} erreur",
    in_other: "encore {{count}} erreurs",
  },

  feedback: {
    title: "Un retour ?",
    character: "Proposer un personnage",
    error: "Signaler une erreur",
    other: "Autre chose",
    errorOn: "Signaler une erreur sur cette fiche",
  },

  search: {
    placeholder: "Tapez un nom de personnage…",
    aria: "Proposer un personnage",
    submit: "Valider la proposition",
    guess: "Proposer",
  },

  result: {
    won: "Trouvé !",
    solved_one: "Résolu en {{count}} essai.",
    solved_other: "Résolu en {{count}} essais.",
    played: "Parties · {{level}}",
    streak: "Série · {{level}}",
    playedSingle: "Parties",
    streakSingle: "Série",
    share: "Partager le résultat",
    copied: "Copié !",
    vivreCard: "Voir {{theCard}}",
    shareHeader:
      "ViviDLE · {{universe}} — {{game}} {{level}} #{{day}} {{score}}",
    shareHeaderSingle: "ViviDLE · {{universe}} — {{game}} #{{day}} {{score}}",
  },

  day: {
    next: "Jeu suivant : {{game}}",
    nextLevel: "Jeu suivant : {{game}} · {{level}}",
    share: "Partager mes {{total}} jeux",
    gaveUp: "abandon",
    shareHeader:
      "ViviDLE · {{universe}} #{{day}} — {{scope}} {{won}}/{{total}}",
    shareHeaderSingle: "ViviDLE · {{universe}} #{{day}} — {{won}}/{{total}}",
  },

  card: {
    fallback: "Fichier des personnages",
    the_masculine: "le {{card}}",
    the_feminine: "la {{card}}",
    the_elided: "l'{{card}}",
    The_masculine: "Le {{card}}",
    The_feminine: "La {{card}}",
    The_elided: "L'{{card}}",
    toThe_masculine: "au {{card}}",
    toThe_feminine: "à la {{card}}",
    toThe_elided: "à l'{{card}}",
  },

  vivreCard: {
    subtitle: "Tous les personnages du jeu.",
    search: "Rechercher parmi {{count}} personnages…",
    searchAria: "Rechercher un personnage",
    filters: "Filtres",
    showMore_one: "Voir {{count}} personnage de plus ({{left}} restant)",
    showMore_other: "Voir {{count}} personnages de plus ({{left}} restants)",
    count_one: "{{count}} personnage",
    count_other: "{{count}} personnages",
    empty: "Aucun personnage ne correspond à ces filtres.",
    aliases: "alias {{aliases}}",
    rosterStats: "Stats du casting",
    back: "Retour {{toTheCard}}",
    locked: {
      title_masculine: "{{TheCard}} est verrouillé",
      title_feminine: "{{TheCard}} est verrouillée",
      body_masculine:
        "Terminez les {{total}} jeux {{level}} du jour pour l'ouvrir, gagnés ou abandonnés : tout le casting d'un coup donnerait les réponses. Il se reverrouille à minuit.",
      body_feminine:
        "Terminez les {{total}} jeux {{level}} du jour pour l'ouvrir, gagnés ou abandonnés : tout le casting d'un coup donnerait les réponses. Elle se reverrouille à minuit.",
      bodySingle_masculine:
        "Terminez les {{total}} jeux du jour pour l'ouvrir, gagnés ou abandonnés : tout le casting d'un coup donnerait les réponses. Il se reverrouille à minuit.",
      bodySingle_feminine:
        "Terminez les {{total}} jeux du jour pour l'ouvrir, gagnés ou abandonnés : tout le casting d'un coup donnerait les réponses. Elle se reverrouille à minuit.",
      play: "Jouer",
      done: "Terminé",
    },
  },

  backstage: {
    title: "Coulisses",
    subtitle_one:
      "Tout ce que les jeux savent, {{count}} personnage à la fois.",
    subtitle_other:
      "Tout ce que les jeux savent sur ses {{count}} personnages, un par un. ← → pour naviguer.",
    search: "Nom, alias ou id…",
    previous: "Personnage précédent",
    next: "Personnage suivant",
    fields: "Tous les champs",
    extraFields: "Dans les données, pas dans la config",
    valueClues: "Indices du jeu {{game}}",
    noClue: "Rien ici : jamais tiré pour ce jeu.",
    noPicture: "Pas d'image : jamais tiré pour ce jeu.",
    anchor: "Point de zoom",
    today: "aujourd'hui",
    revealed: "Révélée",
    afterMisses_one: "{{count}} erreur",
    afterMisses_other: "{{count}} erreurs",
    hints: "Indices par jeu",
    noHints: "Aucun indice à donner.",
    unlocksAt_one: "{{count}} erreur",
    unlocksAt_other: "{{count}} erreurs",
    surprise: "Colonne Surprise du jour (Difficile) : {{field}}",
    appearances:
      "En réponse, de {{past}} jours en arrière à {{future}} jours en avant",
    turns_one: "{{count}} passage",
    turns_other: "{{count}} passages",
    nextTurn_one: "prochain demain",
    nextTurn_other: "prochain dans {{count}} jours",
    noTurns: "Jamais la réponse sur cette période.",
    raw: "JSON brut",
  },

  stats: {
    title: "Stats",
    empty: "Rien de joué dans {{universe}} pour l'instant.",
    subtitle_one: "{{count}} énigme terminée dans {{universe}}.",
    subtitle_other: "{{count}} énigmes terminées dans {{universe}}.",

    winRate: "Taux de réussite",
    winRateScoped: "Taux de réussite · {{scope}}",
    wonOf: "{{wins}} gagnées sur {{played}} terminées",
    playOne: "Jouez-en une pour lancer le compteur",
    currentStreak: "Série en cours",
    currentStreakHint: "Un jour manqué y met fin.",
    averageGuesses: "Essais moy.",

    distribution: "Répartition des essais",
    distributionCaption: "{{average}} essais par victoire en moyenne",
    distributionPerfect_one: " · {{count}} résolue du premier coup",
    distributionPerfect_other: " · {{count}} résolues du premier coup",
    distributionEmptyCaption: "Combien d'essais chaque victoire a demandés.",
    distributionEmpty: "Aucune énigme terminée dans cette sélection.",
    solvedIn_one: "{{solved}} fois en {{count}} essai",
    solvedIn_other: "{{solved}} fois en {{count}} essais",
    givenUpCount_one: "{{count}} abandonnée",
    givenUpCount_other: "{{count}} abandonnées",

    activity: "Activité",
    activityCaption:
      "{{days}} jours joués · plus longue série quotidienne {{run}} · première le {{date}}",
    activityEmptyCaption: "Les six derniers mois.",
    activityNote: "Le journal démarre à votre première énigme terminée.",

    matrix: "Chaque jeu, chaque niveau",
    matrixCaption: "Touchez une case pour filtrer la page.",
    matrixCell: "{{game}} · {{level}} : {{wins}} gagnées sur {{played}}",
    unplayed: "jamais joué",
    playedCount_one: "{{count}} partie",
    playedCount_other: "{{count}} parties",

    records: "Records",
    allScopes: "Tous les jeux, tous les niveaux",
    won: "Gagnées",
    givenUp: "Abandonnées",
    guessesSpent: "Essais dépensés",
    perfect: "Victoires du premier coup",
    fastest: "Victoire la plus rapide",
    slowest: "Victoire la plus lente",
    guessesUnit: "essais",

    roster: "Le casting de {{universe}}",
    rosterCaption: "Ce dans quoi les énigmes puisent.",
  },

  roster: {
    across: "personnages répartis sur {{count}} niveaux",
    single: "personnages",
    distinct: "{{count}} valeurs distinctes",
    filled: "{{percent}} % renseigné",
    min: "min",
    median: "médiane",
    mean: "moyenne",
    max: "max",
    levelCount: "{{label}} : {{count}}",
  },

  explain: {
    open: "{{cell}} — ouvrir l'explication",
    guess: "Essai : {{name}}",
    translation: "Traduction",
    correct: "C'est juste : le personnage mystère a exactement ça.",
    correctEmpty: "C'est juste : le personnage mystère n'en a pas non plus.",
    not: "Ce n'est pas « {{value}} ».",
    otherLadder:
      "Ce n'est pas « {{value}} », ni rien sur la même échelle : les flèches ne comparent que les valeurs d'une même échelle.",
    hasValue:
      "Le personnage mystère, lui, en a un : ce champ n'est pas vide chez lui.",
    noValue: "Le personnage mystère n'en a pas.",
    numberMore: "C'est plus que {{value}}.",
    numberLess: "C'est moins que {{value}}.",
    ordinalMore: "C'est au-dessus de « {{value}} ».",
    ordinalLess: "C'est en dessous de « {{value}} ».",
    noneOf_one: "Ce n'est pas celle-ci :",
    noneOf_other: "Ce n'est ni l'une ni l'autre de ces {{count}} valeurs :",
    oneOf:
      "Au moins une valeur est bonne, mais pas tout. C'est l'une de ces possibilités :",
    othersNote:
      "« + … » : avec au moins une autre valeur, absente de cet essai.",
    more: "et au moins une autre valeur",
    someOf:
      "Au moins une de ces {{count}} valeurs est bonne, mais pas exactement toutes celles-là :",
    allRows: "D'après toutes vos lignes",
    known: "Une autre ligne l'a trouvé, la bonne réponse est :",
    excluded_one: "Exclu par vos essais :",
    excluded_other: "Exclus par vos essais ({{count}}) :",
    between: "C'est entre {{above}} et {{below}}.",
    steps_one: "Il reste {{count}} possibilité :",
    steps_other: "Il reste {{count}} possibilités :",
    candidates_one: "Une seule possibilité tient avec toutes vos lignes :",
    candidates_other:
      "{{count}} possibilités tiennent avec toutes vos lignes :",
    sure: "Sûrement dedans :",
    maybe: "Peut-être dedans :",
    timelineHelp: "Vos essais les plus proches de chaque côté de la réponse.",
    timelineLater: "Plus tard",
    timelineEarlier: "Plus tôt",
    timelineGap: "Au moins un arc entre les deux",
  },

  updates: {
    kicker: "Mise à jour du {{date}}",
    kickerNoDate: "Mise à jour",
    title: "Quoi de neuf ?",
    nothing: "Pas de nouveautés à afficher pour le moment.",
    close: "Fermer les nouveautés",
    play: "Jouer",
    gameplay: "Gameplay",
    gameplayRead_one: "Déjà lue dans un autre univers — revoir la nouveauté",
    gameplayRead_other:
      "Déjà lues dans un autre univers — revoir les {{count}} nouveautés",
    characters: "Personnages de {{universe}}",
    noCharacters: "Aucun personnage n'a changé dans cet univers.",
    addedCount_one: "{{count}} nouveau",
    addedCount_other: "{{count}} nouveaux",
    changedCount_one: "{{count}} modifié",
    changedCount_other: "{{count}} modifiés",
    removedCount_one: "{{count}} retiré",
    removedCount_other: "{{count}} retirés",
    added: "Nouveaux venus",
    changed: "Fiches corrigées",
    removed: "Retirés du jeu",
    more_one: "Voir l'autre",
    more_other: "Voir les {{count}} autres",
    otherUniverses: "Ailleurs aussi, des personnages ont changé :",
    otherCount_one: "{{count}} changement",
    otherCount_other: "{{count}} changements",
    fields: {
      difficulty: "Difficulté",
      aliases: "Autres noms",
    },
  },

  heatmap: {
    mon: "Lun",
    wed: "Mer",
    fri: "Ven",
    less: "Moins",
    more: "Plus",
    nothing: "{{date}} — rien de joué",
    played: "{{date}} — {{finished}} terminées, {{won}} gagnées",
  },
};
