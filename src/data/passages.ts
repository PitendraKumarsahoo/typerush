import type { DifficultyLevel, PracticeCategory } from '../types/game';

export type PassageTopic =
  | 'short-sentence'
  | 'medium-paragraph'
  | 'long-paragraph'
  | 'daily-life'
  | 'technology'
  | 'motivational'
  | 'business'
  | 'general-knowledge'
  | 'racing-sports'
  | 'advanced-vocab'
  | 'numbers-punctuation'
  | 'beginner'
  | 'home-row'
  | 'letters'
  | 'difficult-words'
  | 'common-words'
  | 'coding';

export interface LibraryPassage {
  id: string;
  title: string;
  topic: PassageTopic;
  practiceCategories: (PracticeCategory | 'race')[];
  difficulty: DifficultyLevel;
  lengthTier: 'short' | 'medium' | 'long';
  text: string;
}

export const PASSAGE_LIBRARY: LibraryPassage[] = [
  // --- RACING & SPORTS ---
  {
    id: 'rs-01',
    title: 'Midnight Telemetry',
    topic: 'racing-sports',
    practiceCategories: ['race', 'sentences'],
    difficulty: 'medium',
    lengthTier: 'medium',
    text: 'Every clean keystroke sends another surge of torque through the rear axle while stadium floodlights blur across damp asphalt. Smooth rhythm beats frantic haste when the final chicane approaches.',
  },
  {
    id: 'rs-02',
    title: 'Shinkansen Corridor',
    topic: 'racing-sports',
    practiceCategories: ['race', 'numbers', 'punctuation'],
    difficulty: 'hard',
    lengthTier: 'medium',
    text: 'High-speed rail engineering relies on millimeter tolerances, aerodynamic nose cones, and predictive braking curves. Maintain unbroken focus across commas, numbers like 320, and sudden shifts in tempo.',
  },
  {
    id: 'rs-03',
    title: 'Apex Control',
    topic: 'racing-sports',
    practiceCategories: ['race', 'beginner', 'easy' as never].filter((x) => x !== ('easy' as never)) as ('race' | PracticeCategory)[],
    difficulty: 'easy',
    lengthTier: 'short',
    text: 'Keep your wrists relaxed and your eyes two words ahead of the cursor. Steady accuracy builds real momentum and carries you past rivals before the final straightaway.',
  },
  {
    id: 'rs-04',
    title: 'Grand Prix Strategy',
    topic: 'racing-sports',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'expert',
    lengthTier: 'long',
    text: 'Championship telemetry splits every sector into micro-decisions: brake point modulation, throttle feathering, and thermal tire windows. Precision typing mirrors motorsport discipline with zero wasted motion, deliberate cadence, and relentless composure under pressure across every single lap.',
  },
  {
    id: 'rs-05',
    title: 'Pit Lane Precision',
    topic: 'racing-sports',
    practiceCategories: ['race', 'sentences'],
    difficulty: 'medium',
    lengthTier: 'medium',
    text: 'A two-second pit stop requires twelve mechanics moving in complete synchronization without a single wasted glance. When the green light flashes above the cockpit, clean execution turns preparation into track position.',
  },
  {
    id: 'rs-06',
    title: 'Slipstream Dynamics',
    topic: 'racing-sports',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'hard',
    lengthTier: 'long',
    text: 'Drafting behind a rival reduces aerodynamic drag by nearly thirty percent along high-speed straights, allowing a patient challenger to conserve energy before pulling out to overtake into the braking zone. Timing the move requires calm nerves and exact judgment.',
  },

  // --- SHORT SENTENCES ---
  {
    id: 'ss-01',
    title: 'Morning Warmup',
    topic: 'short-sentence',
    practiceCategories: ['race', 'sentences', 'common-words'],
    difficulty: 'beginner',
    lengthTier: 'short',
    text: 'Fast fingers begin with light keystrokes and relaxed shoulders. Accuracy always sets the ceiling for raw speed.',
  },
  {
    id: 'ss-02',
    title: 'Clean Cadence',
    topic: 'short-sentence',
    practiceCategories: ['race', 'sentences'],
    difficulty: 'easy',
    lengthTier: 'short',
    text: 'Type each word as a smooth unit rather than hammering isolated letters. Calm focus keeps errors near zero.',
  },
  {
    id: 'ss-03',
    title: 'Road Focus',
    topic: 'short-sentence',
    practiceCategories: ['race', 'sentences'],
    difficulty: 'easy',
    lengthTier: 'short',
    text: 'Great drivers read the road three corners before turning the wheel. Your eyes should lead your fingers by two words.',
  },
  {
    id: 'ss-04',
    title: 'Steady Rhythm',
    topic: 'short-sentence',
    practiceCategories: ['race', 'sentences'],
    difficulty: 'medium',
    lengthTier: 'short',
    text: 'Rushing through a difficult phrase almost always costs more time than slowing down briefly to hit every key cleanly.',
  },

  // --- DAILY-LIFE ENGLISH ---
  {
    id: 'dl-01',
    title: 'Neighborhood Coffee Shop',
    topic: 'daily-life',
    practiceCategories: ['race', 'sentences', 'paragraphs'],
    difficulty: 'easy',
    lengthTier: 'medium',
    text: 'The corner bakery opens just before sunrise, filling the quiet street with the warm scent of roasted coffee and fresh sourdough loaves. Early commuters pause at the counter for a quick espresso before catching the morning train downtown.',
  },
  {
    id: 'dl-02',
    title: 'Weekend Market Walk',
    topic: 'daily-life',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'medium',
    lengthTier: 'medium',
    text: 'Saturday mornings at the outdoor market bring neighbors together around wooden tables stacked with ripe tomatoes, crisp apples, and jars of wildflower honey. Musicians play acoustic melodies near the fountain while families plan their evening meals.',
  },
  {
    id: 'dl-03',
    title: 'Rainy Evening Commute',
    topic: 'daily-life',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'medium',
    lengthTier: 'long',
    text: 'When an autumn rainstorm sweeps across the city at dusk, windshield wipers sweep in steady arcs and streetlamps reflect gold across the wet pavement. Inside the bus, passengers read novels, answer messages, and watch raindrops race along the glass.',
  },

  // --- TECHNOLOGY & PROGRAMMING ---
  {
    id: 'tp-01',
    title: 'Distributed Systems',
    topic: 'technology',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'hard',
    lengthTier: 'medium',
    text: 'Resilient cloud services rely on idempotent handlers, clear timeout budgets, and structured observability logs. When a single node slows down under heavy traffic, graceful backpressure prevents cascading failures across the cluster.',
  },
  {
    id: 'tp-02',
    title: 'Browser Rendering Pipeline',
    topic: 'technology',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'hard',
    lengthTier: 'long',
    text: 'Smooth sixty-frame interfaces depend on keeping layout recalculations minimal during animations. Updating compositor properties such as transform and opacity allows the graphics thread to move elements cleanly without stalling JavaScript execution.',
  },
  {
    id: 'tp-03',
    title: 'Clean Code Habits',
    topic: 'technology',
    practiceCategories: ['race', 'sentences'],
    difficulty: 'medium',
    lengthTier: 'medium',
    text: 'Readable software prioritizes clear naming, small composable functions, and explicit error boundaries. Future maintainers spend ten times longer reading code than writing it.',
  },
  {
    id: 'tp-04',
    title: 'TypeScript Telemetry Reducer',
    topic: 'coding',
    practiceCategories: ['coding', 'punctuation'],
    difficulty: 'hard',
    lengthTier: 'medium',
    text: 'const calcNetWpm = (chars: number, errors: number, ms: number): number => { const mins = Math.max(ms / 60000, 0.01); return Math.max(0, Math.round((chars / 5 - errors) / mins)); };',
  },
  {
    id: 'tp-05',
    title: 'Async Event Queue',
    topic: 'coding',
    practiceCategories: ['coding', 'punctuation'],
    difficulty: 'expert',
    lengthTier: 'medium',
    text: 'export async function flushQueue<T>(items: T[], worker: (item: T) => Promise<void>): Promise<number> { let done = 0; for (const item of items) { await worker(item); done += 1; } return done; }',
  },

  // --- MOTIVATIONAL PASSAGES ---
  {
    id: 'mv-01',
    title: 'Compounding Skill',
    topic: 'motivational',
    practiceCategories: ['race', 'sentences'],
    difficulty: 'easy',
    lengthTier: 'medium',
    text: 'Mastery rarely arrives in dramatic leaps. Instead, it grows quietly out of ten focused minutes every day, where honest feedback turns yesterday’s hesitation into effortless motion.',
  },
  {
    id: 'mv-02',
    title: 'Calm Under Pressure',
    topic: 'motivational',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'medium',
    lengthTier: 'medium',
    text: 'Confidence under pressure is built long before race day begins. When you trust your preparation and focus strictly on the next keystroke in front of you, distractions fade and momentum takes over.',
  },
  {
    id: 'mv-03',
    title: 'The Long Horizon',
    topic: 'motivational',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'medium',
    lengthTier: 'long',
    text: 'Every expert once stumbled over simple sequences and wondered if speed would ever feel natural. Progress belongs to those who stay curious about their mistakes, refine their posture, and return to the starting line ready to learn one percent more.',
  },

  // --- BUSINESS & PROFESSIONAL ENGLISH ---
  {
    id: 'bp-01',
    title: 'Quarterly Roadmap Review',
    topic: 'business',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'medium',
    lengthTier: 'medium',
    text: 'Before finalizing the quarterly product roadmap, engineering and design leads reviewed customer retention cohorts and support ticket trends. Clear prioritization ensures the team ships high-impact improvements on schedule.',
  },
  {
    id: 'bp-02',
    title: 'Executive Briefing',
    topic: 'business',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'hard',
    lengthTier: 'long',
    text: 'Concise written communication accelerates decision-making across distributed organizations. Leading every memo with a direct recommendation, supporting metrics, and explicit risks respects your colleagues’ time and eliminates ambiguous follow-up threads.',
  },
  {
    id: 'bp-03',
    title: 'Client Launch Readiness',
    topic: 'business',
    practiceCategories: ['race', 'sentences'],
    difficulty: 'medium',
    lengthTier: 'medium',
    text: 'Our operations team completed final load verification this morning and confirmed zero regressions across checkout endpoints. Stakeholder sign-off is scheduled for two o’clock sharp.',
  },

  // --- GENERAL KNOWLEDGE ---
  {
    id: 'gk-01',
    title: 'Ocean Currents & Climate',
    topic: 'general-knowledge',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'medium',
    lengthTier: 'medium',
    text: 'Deep ocean currents act like a planetary conveyor belt, transporting warm tropical water toward higher latitudes and returning cold, nutrient-rich currents along the seafloor. This slow circulation stabilizes regional climates around the globe.',
  },
  {
    id: 'gk-02',
    title: 'Navigation by Stars',
    topic: 'general-knowledge',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'medium',
    lengthTier: 'long',
    text: 'Long before satellite positioning existed, Polynesian wayfinders crossed thousands of miles of open Pacific Ocean by memorizing star compasses, reading subtle ocean swell patterns, and observing seabird flight paths at dawn and dusk.',
  },
  {
    id: 'gk-03',
    title: 'Architectural Acoustics',
    topic: 'general-knowledge',
    practiceCategories: ['race', 'paragraphs'],
    difficulty: 'hard',
    lengthTier: 'medium',
    text: 'Concert hall architects shape timber balconies and angled ceiling reflectors to balance early sound reflections with warm reverberation. Even a subtle change in wall curvature alters how clearly strings reach the back row.',
  },

  // --- ADVANCED VOCABULARY ---
  {
    id: 'av-01',
    title: 'Precision Lexicon',
    topic: 'advanced-vocab',
    practiceCategories: ['race', 'difficult-words', 'paragraphs'],
    difficulty: 'expert',
    lengthTier: 'medium',
    text: 'Serendipitous breakthroughs frequently emerge from meticulous observation rather than sheer coincidence. Philosophers and physicists alike scrutinize anomalous phenomena until seemingly inscrutable patterns yield lucid explanations.',
  },
  {
    id: 'av-02',
    title: 'Awkward Bigrams & Trigrams',
    topic: 'difficult-words',
    practiceCategories: ['difficult-words', 'letters'],
    difficulty: 'hard',
    lengthTier: 'short',
    text: 'rhythm pneumatic conscience vacuum symmetry bureaucracy kaleidoscope equilibrium labyrinth zephyr silhouette phenomenon psychology',
  },
  {
    id: 'av-03',
    title: 'Lexical Endurance',
    topic: 'advanced-vocab',
    practiceCategories: ['race', 'difficult-words'],
    difficulty: 'expert',
    lengthTier: 'long',
    text: 'Ubiquitous connectivity has transformed ephemeral correspondence into an enduring archive, demanding circumspect articulation and rigorous verification whenever nuanced perspectives are synthesized for discerning audiences.',
  },

  // --- NUMBERS & PUNCTUATION PRACTICE ---
  {
    id: 'np-01',
    title: 'Lap Split Telemetry',
    topic: 'numbers-punctuation',
    practiceCategories: ['numbers', 'race'],
    difficulty: 'medium',
    lengthTier: 'short',
    text: 'Sector 1: 28.419s at 294 km/h. Pit window opens lap 18 through 24. Brake bias set to 56.5%, tire pressure 22.8 PSI front and 21.4 PSI rear across 58 laps.',
  },
  {
    id: 'np-02',
    title: 'Financial Ledger Splits',
    topic: 'numbers-punctuation',
    practiceCategories: ['numbers', 'punctuation'],
    difficulty: 'hard',
    lengthTier: 'medium',
    text: 'Invoice #4829 totaled $1,495.50 (net 30 days) with a 4.25% volume discount applied to items #104, #208, and #319. Confirm delivery by 16:45 UTC.',
  },
  {
    id: 'np-03',
    title: 'Symbol & Clause Mastery',
    topic: 'numbers-punctuation',
    practiceCategories: ['punctuation'],
    difficulty: 'hard',
    lengthTier: 'short',
    text: 'Wait—did the engineer say "push 100% now" or "conserve 8% fuel"? Check the checklist: [1] throttle map, [2] brake ducts, and [3] pit-lane limiter (60 km/h max)!',
  },

  // --- BEGINNER, HOME ROW, LETTERS, COMMON WORDS ---
  {
    id: 'bg-01',
    title: 'Clean Foundations',
    topic: 'beginner',
    practiceCategories: ['beginner'],
    difficulty: 'beginner',
    lengthTier: 'short',
    text: 'all fast cars start slow and build real speed with calm hands and clear eyes on the road ahead each day brings better rhythm and fewer slips',
  },
  {
    id: 'bg-02',
    title: 'Gentle Pace',
    topic: 'beginner',
    practiceCategories: ['beginner'],
    difficulty: 'beginner',
    lengthTier: 'short',
    text: 'keep both thumbs near the space bar and let every finger return home after each light press good habits turn slow practice into clean speed',
  },
  {
    id: 'hr-01',
    title: 'Home Row Anchor',
    topic: 'home-row',
    practiceCategories: ['home-row'],
    difficulty: 'beginner',
    lengthTier: 'short',
    text: 'ask dad a fall salad glass half flask dash glad ask jag lad sad lass fads flags falls asks salads flasks',
  },
  {
    id: 'hr-02',
    title: 'Home Row Cadence',
    topic: 'home-row',
    practiceCategories: ['home-row'],
    difficulty: 'beginner',
    lengthTier: 'short',
    text: 'hall falls flash salsa gala shallallas dash glass half ask sad lad dad jag fads flags salads',
  },
  {
    id: 'lt-01',
    title: 'Rare Letter Reach',
    topic: 'letters',
    practiceCategories: ['letters'],
    difficulty: 'easy',
    lengthTier: 'short',
    text: 'quick zinc box jump vexed wizard cozy glyph fjord nymph quartz brisk kayak proxy squid blitz',
  },
  {
    id: 'lt-02',
    title: 'Full Alphabet Circuit',
    topic: 'letters',
    practiceCategories: ['letters'],
    difficulty: 'medium',
    lengthTier: 'short',
    text: 'sphinx of black quartz judge my vow pack my box with five dozen liquor jugs how vexingly quick daft zebras jump',
  },
  {
    id: 'cw-01',
    title: 'High-Frequency Core',
    topic: 'common-words',
    practiceCategories: ['common-words'],
    difficulty: 'easy',
    lengthTier: 'short',
    text: 'time work people know take good year make think look want give first could after should great right place where system number point group',
  },
  {
    id: 'cw-02',
    title: 'Everyday Verbs & Nouns',
    topic: 'common-words',
    practiceCategories: ['common-words'],
    difficulty: 'easy',
    lengthTier: 'short',
    text: 'world state hand part child eye woman place week case company problem fact turn move live believe hold bring happen write provide sit stand',
  },
];
