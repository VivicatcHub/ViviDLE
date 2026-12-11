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

  /** Small counts in words, for sentences ("four mini games"); larger ones stay digits. */
  numbers: {
    one: "one",
    two: "two",
    three: "three",
    four: "four",
    five: "five",
    six: "six",
    seven: "seven",
    eight: "eight",
  },

  language: {
    label: "Language",
    en: "English",
    fr: "Français",
  },

  menu: {
    label: "Menu: language, feedback, theme",
  },

  theme: {
    toLight: "Switch to light mode",
    toDark: "Switch to dark mode",
  },

  nav: {
    main: "Main",
    game: "Game",
    stats: "Stats",
    /** The header button that opens the universe picker. */
    universe: "Change universe (now: {{universe}})",
    allUniverses: "All universes",
  },

  picker: {
    title: "Pick a universe",
    intro:
      "Same games, same rules everywhere: each universe has its own puzzles of the day, its own progress and its own streaks.",
    back: "Back to {{universe}}",
    list: "Universes",
    current: "Current",
    new: "New",
    allDone: "Everything finished today",
    /** Read out after a level's dots: "Easy: 2 of 4 finished today". */
    progress: "{{level}}: {{over}} of {{total}} finished today",
  },

  app: {
    title: "ViviDLE",
    description: "A daily character guessing game driven by a JSON database.",
    footer: "New puzzles every day. Fan project by Vivicaty.",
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
    /** A game a universe names itself: "Quote DLE". */
    titleFor: "{{label}} DLE",
    classic: {
      label: "Character",
      title: "Character DLE",
      description: "Green: exact. Yellow: partial. Arrows: higher or lower.",
      shareLabel: "Classic",
    },
    value: {
      label: "Value",
      title: "Value DLE",
      description: "Who does this belong to?",
      shareLabel: "Value",
    },
    hidden: {
      label: "Blurred",
      title: "Blurred DLE",
      description: "Each miss sharpens the picture.",
      shareLabel: "Blurred",
    },
    zoomed: {
      label: "Zoomed",
      title: "Zoomed DLE",
      description: "Each miss zooms out.",
      shareLabel: "Zoomed",
    },
    /** A picture game drawn in solid black. */
    silhouette: {
      label: "Silhouette",
      title: "Silhouette DLE",
      description: "Each miss lightens the shadow.",
      shareLabel: "Silhouette",
    },
    /** A picture game shown as it is from the start. */
    picture: {
      label: "Picture",
      title: "Picture DLE",
      description: "Who does this picture belong to?",
      shareLabel: "Picture",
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
    emptyLevel:
      "No character in this universe is rated <1>{{label}}</1>, so there is no puzzle to play here.",
  },

  play: {
    /** Hard's extra Classic column: a field it does not name. */
    surprise: "Surprise",
    giveUp: "Give up",
    freeRow: "Yesterday's answer · free",
    clue: "Clue",
    mystery: "Mystery character",
    noImage: "No image for this character",
    showOriginalBlur: "See the original blur",
    showOriginalZoom: "See the original zoom",
    showOriginalSilhouette: "See the original shadow",
    showCurrent: "Back to the current image",
    revealed: "Fully revealed",
    reveal: "Reveal {{step}}/{{levels}}",
    /** Read out for one cell of the Classic grid. */
    cell: "{{attribute}}: {{value}}",
    cellHigher: "{{attribute}}: {{value}} — the answer is higher",
    cellLower: "{{attribute}}: {{value}} — the answer is lower",
  },

  welcome: {
    aria: "Welcome to ViviDLE",
    kicker: "Welcome to",
    /** `games`: the number of mini games, in words ("four"). */
    intro:
      "Every day, guess {{universe}} characters across {{games}} mini games. The same puzzles for everyone, new ones at midnight.",
    pillGames_one: "{{count}} mini game a day",
    pillGames_other: "{{count}} mini games a day",
    pillLevels: "Easy, then Hard",
    pillDaily: "New at midnight",
    levels:
      "Each game has two levels: finish Easy to unlock Hard. Clear all {{games}} Easy puzzles to open {{theCard}}, the file on every character.",
    /** A universe with a single level. */
    levelsSingle:
      "Clear all {{games}} puzzles of the day to open {{theCard}}, the file on every character.",
    step: "Step {{current}} of {{total}}",
    goTo: "Go to step {{step}}",
    classic:
      "Name any character: each column tells how close they are to the mystery one. Green is right, yellow partly right, red wrong, and an arrow points higher or lower.",
    value:
      "One clue, one character: find who it belongs to. Hints unlock after a few misses, in every game.",
    hidden:
      "The picture starts blurred. Every wrong guess makes it a little sharper.",
    zoomed:
      "The picture starts zoomed right in. Every wrong guess pulls the camera back.",
    silhouette:
      "The picture starts as a black shadow. Every wrong guess lets a little more light in.",
    picture:
      "The whole picture, from the very start: it is hard enough as it is. Hints come after a few misses.",
    mystery: "Mystery character",
    settingsTitle: "Before you play",
    languageTitle: "Your language",
    languageBody:
      "French or English, switch at any time from the top bar (the ☰ menu on a phone). Try it right here.",
    feedbackTitle: "Something wrong?",
    feedbackBody:
      "A missing character, a wrong detail, a bug: the speech-bubble button in the top bar (in the ☰ menu on a phone) opens a short form.",
    universesTitle: "Other universes",
    universesBody:
      "The universe button in the top bar shows them all, with how far you got today in each. Your progress stays with each universe.",
    replay: "Want this tour again? It is always at",
    skip: "Skip",
    back: "Back",
    next: "Next",
    play: "Play",
    replayLink: "Replay the tour",
  },

  notFound: {
    title: "Page not found",
    message: "This page doesn't exist — or not anymore.",
    home: "Back to the game",
  },

  hints: {
    aria: "Hints",
    reveal: "Show",
    in_one: "{{count}} more miss",
    in_other: "{{count}} more misses",
  },

  feedback: {
    title: "Feedback",
    character: "Suggest a character",
    error: "Report a mistake",
    other: "Something else",
    errorOn: "Report a mistake on this card",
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
    /** The same in a universe with a single level. */
    playedSingle: "Played",
    streakSingle: "Streak",
    share: "Share result",
    copied: "Copied!",
    vivreCard: "See {{theCard}}",
    /** `ViviDLE · Naruto — Classic Easy #20658 4` */
    shareHeader:
      "ViviDLE · {{universe}} — {{game}} {{level}} #{{day}} {{score}}",
    /** `ViviDLE · Genshin Impact — Classic #20658 4`, with a single level. */
    shareHeaderSingle: "ViviDLE · {{universe}} — {{game}} #{{day}} {{score}}",
  },

  day: {
    next: "Next game: {{game}}",
    nextLevel: "Next game: {{game}} · {{level}}",
    share: "Share my {{total}} games",
    gaveUp: "gave up",
    /** `ViviDLE · Naruto #20658 — Easy 3/4`, the first line of the day's share. */
    shareHeader:
      "ViviDLE · {{universe}} #{{day}} — {{scope}} {{won}}/{{total}}",
    /** `ViviDLE · Genshin Impact #20658 — 3/4`, with a single level. */
    shareHeaderSingle: "ViviDLE · {{universe}} #{{day}} — {{won}}/{{total}}",
  },

  /**
   * The file on every character, under each universe's own name (One Piece's
   * Vivre Card, the Pokédex): `{{card}}` with its article. French needs the
   * three forms; English repeats itself to keep the catalogues in step.
   */
  card: {
    fallback: "Character File",
    the_masculine: "the {{card}}",
    the_feminine: "the {{card}}",
    the_elided: "the {{card}}",
    The_masculine: "The {{card}}",
    The_feminine: "The {{card}}",
    The_elided: "The {{card}}",
    toThe_masculine: "to the {{card}}",
    toThe_feminine: "to the {{card}}",
    toThe_elided: "to the {{card}}",
  },

  vivreCard: {
    subtitle: "Every character in the game.",
    search: "Search {{count}} characters…",
    searchAria: "Search characters",
    filters: "Filters",
    showMore_one: "Show {{count}} more character ({{left}} left)",
    showMore_other: "Show {{count}} more characters ({{left}} left)",
    count_one: "{{count}} character",
    count_other: "{{count}} characters",
    empty: "Nothing matches those filters.",
    aliases: "a.k.a. {{aliases}}",
    rosterStats: "Cast stats",
    back: "Back {{toTheCard}}",
    locked: {
      /** `{{TheCard}} est verrouillé(e)`: French agrees with the card's gender. */
      title_masculine: "{{TheCard}} is locked",
      title_feminine: "{{TheCard}} is locked",
      body_masculine:
        "Finish today's {{total}} {{level}} games to open it, won or given up: the whole cast in one place would give the answers away. It locks again at midnight.",
      body_feminine:
        "Finish today's {{total}} {{level}} games to open it, won or given up: the whole cast in one place would give the answers away. It locks again at midnight.",
      bodySingle_masculine:
        "Finish today's {{total}} games to open it, won or given up: the whole cast in one place would give the answers away. It locks again at midnight.",
      bodySingle_feminine:
        "Finish today's {{total}} games to open it, won or given up: the whole cast in one place would give the answers away. It locks again at midnight.",
      play: "Play",
      done: "Done",
    },
  },

  backstage: {
    title: "Backstage",
    subtitle_one: "Everything the games know, {{count}} character at a time.",
    subtitle_other:
      "Everything the games know about its {{count}} characters, one at a time. ← → to browse.",
    search: "Name, alias or id…",
    previous: "Previous character",
    next: "Next character",
    fields: "Every field",
    extraFields: "In the data, not in the config",
    valueClues: "{{game}} clues",
    noClue: "Nothing here: never drawn for this game.",
    noPicture: "No picture: never drawn for this game.",
    anchor: "Zoom anchor",
    today: "today",
    revealed: "Revealed",
    afterMisses_one: "{{count}} miss",
    afterMisses_other: "{{count}} misses",
    hints: "Hints per game",
    noHints: "No hint to give.",
    unlocksAt_one: "{{count}} miss",
    unlocksAt_other: "{{count}} misses",
    surprise: "Surprise column today (Hard): {{field}}",
    appearances: "As the answer, {{past}} days back to {{future}} days ahead",
    turns_one: "{{count}} turn",
    turns_other: "{{count}} turns",
    nextTurn_one: "next one tomorrow",
    nextTurn_other: "next one in {{count}} days",
    noTurns: "Never the answer over this span.",
    raw: "Raw JSON",
  },

  stats: {
    title: "Stats",
    empty: "Nothing played in {{universe}} yet.",
    subtitle_one: "{{count}} puzzle finished in {{universe}}.",
    subtitle_other: "{{count}} puzzles finished in {{universe}}.",

    winRate: "Win rate",
    winRateScoped: "Win rate · {{scope}}",
    wonOf: "{{wins}} won of {{played}} finished",
    playOne: "Play one to start counting",
    currentStreak: "Current streak",
    currentStreakHint: "A missed day ends it.",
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
    activityEmptyCaption: "The last six months.",
    activityNote: "Daily log starts at your first finished puzzle.",

    matrix: "Every game, every level",
    matrixCaption: "Tap a cell to filter the page.",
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
    rosterCaption: "What the puzzles are drawn from.",
  },

  roster: {
    across: "characters across {{count}} levels",
    /** A universe with a single level. */
    single: "characters",
    distinct: "{{count}} distinct",
    filled: "{{percent}}% filled",
    min: "min",
    median: "median",
    mean: "mean",
    max: "max",
    levelCount: "{{label}}: {{count}}",
  },

  explain: {
    open: "{{cell}} — open the explanation",
    guess: "Guess: {{name}}",
    translation: "Translation",
    correct: "Right: the mystery character has exactly this.",
    correctEmpty: "Right: the mystery character has none either.",
    not: "It isn't “{{value}}”.",
    otherLadder:
      "It isn't “{{value}}”, nor anything on the same ladder: arrows only compare values of one ladder.",
    hasValue:
      "The mystery character does have one: this field isn't empty for them.",
    noValue: "The mystery character has none.",
    numberMore: "It's more than {{value}}.",
    numberLess: "It's less than {{value}}.",
    ordinalMore: "It's above “{{value}}”.",
    ordinalLess: "It's below “{{value}}”.",
    noneOf_one: "It isn't this one:",
    noneOf_other: "It's none of these {{count}} values:",
    oneOf: "At least one value is right, but not all of it. It's one of these:",
    othersNote: "“+ …”: with at least one more value, not in this guess.",
    more: "and at least one more value",
    someOf:
      "At least one of these {{count}} values is right, but not exactly all of them:",
    allRows: "From all your rows",
    known: "Another row found it, the right answer is:",
    excluded_one: "Ruled out by your guesses:",
    excluded_other: "Ruled out by your guesses ({{count}}):",
    between: "It's between {{above}} and {{below}}.",
    steps_one: "{{count}} possibility left:",
    steps_other: "{{count}} possibilities left:",
    candidates_one: "Only one possibility fits all your rows:",
    candidates_other: "{{count}} possibilities fit all your rows:",
    sure: "Surely in it:",
    maybe: "Maybe in it:",
    timelineHelp: "Your closest guesses on each side of the answer.",
    timelineLater: "Later",
    timelineEarlier: "Earlier",
    timelineGap: "At least one arc in between",
  },

  updates: {
    kicker: "Update of {{date}}",
    kickerNoDate: "Update",
    title: "What's new?",
    nothing: "Nothing new to show for now.",
    close: "Close what's new",
    play: "Play",
    gameplay: "Gameplay",
    gameplayRead_one: "Already read in another universe — see it again",
    gameplayRead_other:
      "Already read in another universe — see the {{count}} changes again",
    characters: "{{universe}} characters",
    noCharacters: "No character changed in this universe.",
    addedCount_one: "{{count}} new",
    addedCount_other: "{{count}} new",
    changedCount_one: "{{count}} updated",
    changedCount_other: "{{count}} updated",
    removedCount_one: "{{count}} removed",
    removedCount_other: "{{count}} removed",
    added: "New arrivals",
    changed: "Corrected profiles",
    removed: "Removed from the game",
    more_one: "Show the other one",
    more_other: "Show the {{count}} others",
    otherUniverses: "Characters changed elsewhere too:",
    otherCount_one: "{{count}} change",
    otherCount_other: "{{count}} changes",
    fields: {
      difficulty: "Difficulty",
      aliases: "Other names",
    },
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
