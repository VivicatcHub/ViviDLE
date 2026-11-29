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

  language: {
    label: "Langue",
    en: "English",
    fr: "Français",
  },

  theme: {
    toLight: "Passer en mode clair",
    toDark: "Passer en mode sombre",
  },

  nav: {
    main: "Navigation principale",
    vivreCard: "Vivre Card",
    game: "Jeu",
    stats: "Stats",
    universe: "Univers",
  },

  app: {
    title: "ViviDLE",
    description:
      "Un jeu quotidien de devinettes de personnages, alimenté par une base JSON.",
    footer:
      "Une nouvelle énigme pour chaque mini-jeu, chaque jour. Projet de fan par Vivicaty (GUINET Valentin).",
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
    classic: {
      label: "Personnage",
      title: "Personnage DLE",
      description:
        "Devinez le personnage du jour. Le vert signale une correspondance exacte, le jaune une correspondance partielle, et les flèches pointent vers la réponse.",
      shareLabel: "Personnage",
    },
    value: {
      label: "Valeur",
      title: "Valeur DLE",
      description:
        "Un indice, un seul champ. Quel personnage correspond au champ « {{attribute}} » du jour ?",
      shareLabel: "Valeur",
    },
    hidden: {
      label: "Flou",
      title: "Flou DLE",
      description:
        "Qui se cache derrière le flou ? Chaque mauvaise réponse rend l'image plus nette.",
      shareLabel: "Flou",
    },
    zoomed: {
      label: "Zoom",
      title: "Zoom DLE",
      description:
        "Devinez le personnage à partir d'un gros plan minuscule. Chaque mauvaise réponse dézoome un peu.",
      shareLabel: "Zoom",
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
    unlockNext: "Terminez l'énigme du jour pour débloquer {{label}}.",
    ownStreak: "Chaque difficulté a sa propre énigme et sa propre série.",
    emptyLevel:
      "Aucun personnage de cet univers n'est classé <1>{{label}}</1> : il n'y a donc pas d'énigme à jouer ici.",
  },

  play: {
    giveUp: "Abandonner",
    freeRow: "La réponse d'hier — offerte, non comptée",
    classicHint:
      "Faites votre première proposition — chaque colonne vous apprend quelque chose sur la réponse.",
    classicFreeHint: "La réponse d'hier est sur la grille pour vous lancer.",
    valueHint:
      "Aucun indice ici — seulement celui du dessus. Les mauvaises réponses passent au rouge.",
    clue: "Indice",
    answerWas: "La réponse était <1>{{name}}</1>.",
    mystery: "Personnage mystère",
    noImage: "Aucune image pour ce personnage",
    revealed: "Entièrement révélé",
    reveal:
      "Révélation {{step}}/{{levels}} — une mauvaise réponse en dévoile un peu plus",
    cell: "{{attribute}} : {{value}}",
    cellHigher: "{{attribute}} : {{value}} — la réponse est plus élevée",
    cellLower: "{{attribute}} : {{value}} — la réponse est plus basse",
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
    share: "Partager le résultat",
    copied: "Copié !",
    vivreCard: "Voir la Vivre Card",
    shareHeader:
      "ViviDLE · {{universe}} — {{game}} {{level}} #{{day}} {{score}}",
  },

  vivreCard: {
    title: "Vivre Card",
    subtitle:
      "Tous les personnages du jeu, avec les détails à partir desquels les énigmes sont construites.",
    search: "Rechercher parmi {{count}} personnages…",
    searchAria: "Rechercher un personnage",
    filters: "Filtres",
    count_one: "{{count}} personnage",
    count_other: "{{count}} personnages",
    empty: "Aucun personnage ne correspond à ces filtres.",
    aliases: "alias {{aliases}}",
  },

  stats: {
    title: "Stats",
    empty:
      "Rien de joué dans {{universe}} pour l'instant — l'univers ci-dessous est compté malgré tout.",
    subtitle_one:
      "{{count}} énigme terminée dans {{universe}}, découpée sous tous les angles.",
    subtitle_other:
      "{{count}} énigmes terminées dans {{universe}}, découpées sous tous les angles.",

    winRate: "Taux de réussite",
    winRateScoped: "Taux de réussite · {{scope}}",
    wonOf: "{{wins}} gagnées sur {{played}} terminées",
    playOne: "Jouez-en une pour lancer le compteur",
    currentStreak: "Série en cours",
    currentStreakHint:
      "La plus longue série encore en vie dans cette sélection — un jour manqué y met fin.",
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
    activityEmptyCaption: "Chaque jour des six derniers mois, une case chacun.",
    activityNote:
      "Le journal jour par jour démarre à la première énigme terminée — les résultats antérieurs comptent tout de même dans les totaux ci-dessus.",

    matrix: "Chaque jeu, chaque niveau",
    matrixCaption:
      "Le taux de réussite, et sur combien d'énigmes il repose. Choisissez une case pour y restreindre la page.",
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
    rosterCaption: "Ce dans quoi les énigmes puisent — sans avoir à jouer.",
  },

  roster: {
    across: "personnages répartis sur {{count}} niveaux",
    distinct: "{{count}} valeurs distinctes",
    filled: "{{percent}} % renseigné",
    min: "min",
    median: "médiane",
    mean: "moyenne",
    max: "max",
    levelCount: "{{label}} : {{count}}",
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
