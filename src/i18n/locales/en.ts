/**
 * The English catalogue, and the shape every other language is typed against.
 *
 * Keys are grouped by the screen they belong to. Anything a player can read
 * lives here — including the share text, which goes out in the language the
 * player is playing in.
 *
 * Plurals use i18next's suffixes (`_one` / `_other`), so a count never has to be
 * assembled in a component.
 */
export const en = {
  common: {
    all: "All",
    clear: "Clear",
    close: "Close",
    found: "Already found",
    level: "Level",
    game: "Game",
    bestStreak: "Best streak",
    finished: "Finished",
  },

  language: {
    label: "Language",
    en: "English",
    fr: "Français",
  },

  theme: {
    toLight: "Switch to light mode",
    toDark: "Switch to dark mode",
  },

  nav: {
    main: "Main",
    vivreCard: "Vivre Card",
    game: "Game",
    stats: "Stats",
    universe: "Universe",
  },

  app: {
    title: "ViviDLE",
    description: "A daily character guessing game driven by a JSON database.",
    footer:
      "A new puzzle for every mini game, every day. Fan project by Vivicaty (GUINET Valentin).",
    loading: "Loading the character database…",
  },

  errors: {
    dataTitle: "Something is wrong with the data",
    noUniverse: "No universe is installed in public/data/.",
    index: "Could not read the dataset index: {{message}}",
    dataset: 'Could not load "{{id}}": {{message}}',
  },

  difficulty: {
    easy: {
      label: "Easy",
      blurb: "The names every fan knows by heart.",
    },
    hard: {
      label: "Hard",
      blurb: "Deep cuts — not every fan remembers the name.",
    },
    tooltip: "{{label}} — {{blurb}}",
  },

  games: {
    aria: "Mini games",
    classic: {
      label: "Character",
      title: "Character DLE",
      description:
        "Guess today's character. Green means an exact match, yellow a partial one, and arrows point towards the answer.",
      shareLabel: "Classic",
    },
    value: {
      label: "Value",
      title: "Value DLE",
      description:
        "One clue, one field. Which character matches today's {{attribute}}?",
      shareLabel: "Value",
    },
    hidden: {
      label: "Blurred",
      title: "Blurred DLE",
      description:
        "Who is behind the blur? Every wrong guess sharpens the picture.",
      shareLabel: "Blurred",
    },
    zoomed: {
      label: "Zoomed",
      title: "Zoomed DLE",
      description:
        "Guess the character from a tiny crop. Every wrong guess zooms out a little.",
      shareLabel: "Zoomed",
    },
  },

  ladder: {
    aria: "Difficulty",
    characters_one: "{{count}} character",
    characters_other: "{{count}} characters",
    locked: "Finish {{label}}",
    done: "Finished today",
    lockedHint: "Finish today's {{previous}} puzzle to unlock {{label}}",
    emptyHint: "No character is rated {{label}}",
    unlockNext: "Finish today's puzzle to unlock {{label}}.",
    ownStreak: "Every difficulty has its own puzzle and its own streak.",
    emptyLevel:
      "No character in this universe is rated <1>{{label}}</1>, so there is no puzzle to play here.",
  },

  play: {
    giveUp: "Give up",
    freeRow: "Yesterday's answer — free, not counted",
    classicHint:
      "Make your first guess — every column tells you something about the answer.",
    classicFreeHint: "Yesterday's answer is on the board to get you started.",
    valueHint: "No hints here — just the clue above. Wrong guesses turn red.",
    clue: "Clue",
    answerWas: "The answer was <1>{{name}}</1>.",
    mystery: "Mystery character",
    noImage: "No image for this character",
    revealed: "Fully revealed",
    reveal: "Reveal {{step}}/{{levels}} — a wrong guess reveals a little more",
    /** Read out for one cell of the Classic grid. */
    cell: "{{attribute}}: {{value}}",
    cellHigher: "{{attribute}}: {{value}} — the answer is higher",
    cellLower: "{{attribute}}: {{value}} — the answer is lower",
  },

  search: {
    placeholder: "Type a character name…",
    aria: "Guess a character",
    submit: "Submit guess",
    guess: "Guess",
  },

  result: {
    won: "Got it!",
    solved_one: "Solved in {{count}} guess.",
    solved_other: "Solved in {{count}} guesses.",
    played: "Played · {{level}}",
    streak: "Streak · {{level}}",
    share: "Share result",
    copied: "Copied!",
    vivreCard: "See the Vivre Card",
    /** `ViviDLE · Naruto — Classic Easy #20658 4` */
    shareHeader:
      "ViviDLE · {{universe}} — {{game}} {{level}} #{{day}} {{score}}",
  },

  vivreCard: {
    title: "Vivre Card",
    subtitle:
      "Every character in the game, with the details the puzzles are built from.",
    search: "Search {{count}} characters…",
    searchAria: "Search characters",
    filters: "Filters",
    count_one: "{{count}} character",
    count_other: "{{count}} characters",
    empty: "Nothing matches those filters.",
    aliases: "a.k.a. {{aliases}}",
  },

  stats: {
    title: "Stats",
    empty:
      "Nothing played in {{universe}} yet — the universe below is counted all the same.",
    subtitle_one:
      "{{count}} puzzle finished in {{universe}}, sliced every way.",
    subtitle_other:
      "{{count}} puzzles finished in {{universe}}, sliced every way.",

    winRate: "Win rate",
    winRateScoped: "Win rate · {{scope}}",
    wonOf: "{{wins}} won of {{played}} finished",
    playOne: "Play one to start counting",
    currentStreak: "Current streak",
    currentStreakHint:
      "The longest streak still alive in this slice — a missed day ends one.",
    averageGuesses: "Avg. guesses",

    distribution: "Guess distribution",
    distributionCaption: "{{average}} guesses per win on average",
    distributionPerfect_one: " · {{count}} solved on the first try",
    distributionPerfect_other: " · {{count}} solved on the first try",
    distributionEmptyCaption: "How many guesses each win took.",
    distributionEmpty: "No finished puzzle in this slice yet.",
    // Pluralised on the guess count — the bar this labels is one guess count,
    // and `solved` is how many wins landed on it.
    solvedIn_one: "{{solved}} solved in {{count}} guess",
    solvedIn_other: "{{solved}} solved in {{count}} guesses",
    givenUpCount_one: "{{count}} given up",
    givenUpCount_other: "{{count}} given up",

    activity: "Activity",
    activityCaption:
      "{{days}} days played · longest daily run {{run}} · first on {{date}}",
    activityEmptyCaption: "Every day of the last six months, one cell each.",
    activityNote:
      "The day-by-day log starts when a puzzle is first finished — results from before it existed still count in the totals above.",

    matrix: "Every game, every level",
    matrixCaption:
      "Win rate, and how many puzzles it is built on. Pick a cell to scope the page to it.",
    matrixCell: "{{game}} · {{level}}: {{wins}} won of {{played}}",
    unplayed: "unplayed",
    playedCount_one: "{{count}} played",
    playedCount_other: "{{count}} played",

    records: "Records",
    allScopes: "All games, all levels",
    won: "Won",
    givenUp: "Given up",
    guessesSpent: "Guesses spent",
    perfect: "First-try wins",
    fastest: "Fastest win",
    slowest: "Slowest win",
    guessesUnit: "guesses",

    roster: "The {{universe}} roster",
    rosterCaption: "What the puzzles are drawn from — no playing required.",
  },

  roster: {
    across: "characters across {{count}} levels",
    distinct: "{{count}} distinct",
    filled: "{{percent}}% filled",
    min: "min",
    median: "median",
    mean: "mean",
    max: "max",
    levelCount: "{{label}}: {{count}}",
  },

  heatmap: {
    mon: "Mon",
    wed: "Wed",
    fri: "Fri",
    less: "Less",
    more: "More",
    nothing: "{{date}} — nothing played",
    played: "{{date}} — {{finished}} finished, {{won}} won",
  },
} as const;

/**
 * `en` is `as const` so its keys can type `t()`, which also pins every value to
 * its exact English wording. A translation has the same shape but its own
 * words, so this widens the leaves back to `string` — leaving a missing or
 * misspelled key as the only thing another catalogue can get wrong.
 */
export type Catalogue = Translated<typeof en>;

type Translated<T> = {
  [K in keyof T]: T[K] extends string ? string : Translated<T[K]>;
};
