import { BOT_REALMS, KIDS_BOTS, type KidsBotProfile } from './kidsBots';
import type { KidsGameId, KidsProgress } from './kidsStorage';
import { getLessonsForPack, type KidsLessonPackId } from './lessonData';
import { FREE_FOOD_PUZZLES, MATE_IN_1_PUZZLES, SAVE_PIECE_PUZZLES } from './puzzleData';
import { STAR_HUNT_LEVELS } from './starHuntData';

export type TrainingGame = 'star-hunt' | 'free-food' | 'save-piece' | 'mate-in-1' | `lesson:${KidsLessonPackId}`;
export type FightKind = 'henchman' | 'mini' | 'boss' | 'giant';

export interface TrainNode {
  type: 'train';
  id: string;
  game: TrainingGame;
  /** How many exercises of that game must be solved to pass the node */
  need: number;
  emoji: string;
  nameIs: string;
  nameEn: string;
}

export interface FightNode {
  type: 'fight';
  id: string;
  kind: FightKind;
  botId: string;
  /** Plays with the strength of this bot instead of its own */
  strengthBotId?: string;
  stars: number;
}

export type AdventureNode = TrainNode | FightNode;

export interface AdventureWorld {
  id: string;
  realm: number;
  nodes: AdventureNode[];
}

export const FIGHT_KIND_META: Record<FightKind, { emoji: string; labelIs: string; labelEn: string }> = {
  henchman: { emoji: '⚔️', labelIs: 'Skúrkur', labelEn: 'Henchman' },
  mini: { emoji: '🛡️', labelIs: 'Lítill stjóri', labelEn: 'Mini boss' },
  boss: { emoji: '💀', labelIs: 'Stór stjóri', labelEn: 'Big boss' },
  giant: { emoji: '👹', labelIs: 'RISASTJÓRI', labelEn: 'GIANT BOSS' },
};

const TRAIN_META: Record<string, { emoji: string; nameIs: string; nameEn: string }> = {
  'star-hunt': { emoji: '⭐', nameIs: 'Stjörnuveiði', nameEn: 'Star Hunt' },
  'free-food': { emoji: '🍕', nameIs: 'Ókeypis matur', nameEn: 'Free Food' },
  'save-piece': { emoji: '🛡️', nameIs: 'Bjargaðu manninum', nameEn: 'Save Your Piece' },
  'mate-in-1': { emoji: '👑', nameIs: 'Mát í 1', nameEn: 'Mate in 1' },
  'golden-rules': { emoji: '🌟', nameIs: 'Gullnu reglurnar', nameEn: 'Golden Rules' },
  'king-safety': { emoji: '🏰', nameIs: 'Öryggi kóngsins', nameEn: 'King Safety' },
  'scholars-mate': { emoji: '🎓', nameIs: 'Heimaskítsmát', nameEn: "Scholar's Mate" },
  'good-trades': { emoji: '⚖️', nameIs: 'Góð skipti', nameEn: 'Good Trades' },
  forks: { emoji: '🍴', nameIs: 'Gafflar', nameEn: 'Forks' },
  'pins-skewers': { emoji: '📌', nameIs: 'Leppun og röntgen', nameEn: 'Pins & Skewers' },
  'mate-in-2': { emoji: '🎯', nameIs: 'Mát í 2', nameEn: 'Mate in 2' },
  'mixed-master': { emoji: '🧠', nameIs: 'Meistaraþrautir', nameEn: 'Master Puzzles' },
};

function totalExercises(game: TrainingGame): number {
  if (game.startsWith('lesson:')) return getLessonsForPack(game.slice('lesson:'.length) as KidsLessonPackId).length;
  if (game === 'star-hunt') return STAR_HUNT_LEVELS.length;
  if (game === 'free-food') return FREE_FOOD_PUZZLES.length;
  if (game === 'save-piece') return SAVE_PIECE_PUZZLES.length;
  return MATE_IN_1_PUZZLES.length;
}

// Every exercise of the game must be solved to pass a training node.
function train(id: string, game: TrainingGame): TrainNode {
  const key = game.startsWith('lesson:') ? game.slice('lesson:'.length) : game;
  const meta = TRAIN_META[key];
  return { type: 'train', id, game, need: totalExercises(game), ...meta };
}

function fight(id: string, kind: FightKind, botIndex: number, strengthBotId?: string): FightNode {
  const stars = { henchman: 3, mini: 5, boss: 8, giant: 15 }[kind];
  return { type: 'fight', id, kind, botId: KIDS_BOTS[botIndex].id, strengthBotId, stars };
}

// Bots are ordered easiest to hardest, 9 per realm (see kidsBots.ts).
export const ADVENTURE_WORLDS: AdventureWorld[] = [
  {
    id: 'w1',
    realm: 0,
    nodes: [
      train('w1-1', 'star-hunt'),
      fight('w1-2', 'henchman', 1),
      train('w1-3', 'free-food'),
      fight('w1-4', 'henchman', 3),
      train('w1-5', 'mate-in-1'),
      fight('w1-6', 'mini', 6),
      fight('w1-7', 'boss', 8),
    ],
  },
  {
    id: 'w2',
    realm: 1,
    nodes: [
      train('w2-1', 'save-piece'),
      fight('w2-2', 'henchman', 11),
      train('w2-3', 'lesson:golden-rules'),
      fight('w2-4', 'henchman', 13),
      train('w2-5', 'lesson:good-trades'),
      fight('w2-6', 'mini', 15),
      fight('w2-7', 'boss', 17),
    ],
  },
  {
    id: 'w3',
    realm: 2,
    nodes: [
      train('w3-1', 'lesson:king-safety'),
      fight('w3-2', 'henchman', 20),
      train('w3-3', 'lesson:scholars-mate'),
      fight('w3-4', 'henchman', 22),
      train('w3-5', 'lesson:golden-rules'),
      fight('w3-6', 'mini', 24),
      fight('w3-7', 'boss', 26),
    ],
  },
  {
    id: 'w4',
    realm: 3,
    nodes: [
      train('w4-1', 'lesson:forks'),
      fight('w4-2', 'henchman', 29),
      train('w4-3', 'lesson:pins-skewers'),
      fight('w4-4', 'henchman', 31),
      train('w4-5', 'lesson:mate-in-2'),
      fight('w4-6', 'mini', 33),
      fight('w4-7', 'boss', 34),
    ],
  },
  {
    id: 'w5',
    realm: 4,
    nodes: [
      train('w5-1', 'lesson:mixed-master'),
      fight('w5-2', 'henchman', 35),
      train('w5-3', 'lesson:mate-in-2'),
      fight('w5-4', 'henchman', 36),
      train('w5-5', 'lesson:mixed-master'),
      fight('w5-6', 'mini', 37),
      fight('w5-7', 'boss', 38),
      fight('w5-8', 'giant', 39),
    ],
  },
];

export const ALL_ADVENTURE_NODES: AdventureNode[] = ADVENTURE_WORLDS.flatMap((w) => w.nodes);

export function getTrainingDone(node: TrainNode, progress: KidsProgress): number {
  const solved = progress.adventureSolved[node.id] ?? [];
  return solved.filter((id) => !id.includes('-rand-')).length;
}

export function isNodeDone(node: AdventureNode, progress: KidsProgress): boolean {
  if (node.type === 'fight') return progress.adventureDone.includes(node.id);
  return getTrainingDone(node, progress) >= node.need;
}

/** A node is open when every node before it (in all worlds) is done. `unlockAll` is a dev-only testing aid. */
export function isNodeOpen(node: AdventureNode, progress: KidsProgress, unlockAll = false): boolean {
  if (unlockAll) return true;
  for (const other of ALL_ADVENTURE_NODES) {
    if (other.id === node.id) return true;
    if (!isNodeDone(other, progress)) return false;
  }
  return false;
}

/** Done nodes plus the one that is open right now. Later nodes stay hidden. */
export function getVisibleNodes(world: AdventureWorld, progress: KidsProgress, unlockAll = false): AdventureNode[] {
  if (unlockAll) return world.nodes;
  return world.nodes.filter((node) => isNodeDone(node, progress) || isNodeOpen(node, progress));
}

export function getFightBot(node: FightNode): KidsBotProfile {
  return KIDS_BOTS.find((b) => b.id === node.botId) ?? KIDS_BOTS[0];
}

export function trainingGameId(node: TrainNode): KidsGameId {
  return node.game;
}

export function getWorldName(world: AdventureWorld) {
  return BOT_REALMS[world.realm];
}

export interface HeroGear {
  /** Fight node that must be beaten to earn this gear */
  afterNodeId: string;
  emoji: string;
  nameIs: string;
  nameEn: string;
}

export const HERO_GEAR: HeroGear[] = [
  { afterNodeId: 'w1-7', emoji: '🗡️', nameIs: 'Sverð', nameEn: 'Sword' },
  { afterNodeId: 'w2-7', emoji: '🛡️', nameIs: 'Skjöldur', nameEn: 'Shield' },
  { afterNodeId: 'w3-7', emoji: '⛑️', nameIs: 'Hjálmur', nameEn: 'Helmet' },
  { afterNodeId: 'w4-7', emoji: '🧣', nameIs: 'Skikkja', nameEn: 'Cape' },
  { afterNodeId: 'w5-8', emoji: '👑', nameIs: 'Kóngskóróna', nameEn: 'King’s Crown' },
];

export const HERO_RANKS: Array<{ gearCount: number; nameIs: string; nameEn: string }> = [
  { gearCount: 0, nameIs: 'Nýliði', nameEn: 'Rookie' },
  { gearCount: 1, nameIs: 'Skjaldsveinn', nameEn: 'Squire' },
  { gearCount: 2, nameIs: 'Riddari', nameEn: 'Knight' },
  { gearCount: 3, nameIs: 'Hetja', nameEn: 'Hero' },
  { gearCount: 4, nameIs: 'Stórhetja', nameEn: 'Champion' },
  { gearCount: 5, nameIs: 'Skákhetja ríkisins', nameEn: 'Champion of the Kingdom' },
];

export function getEarnedGear(progress: KidsProgress): HeroGear[] {
  return HERO_GEAR.filter((g) => progress.adventureDone.includes(g.afterNodeId));
}

export function getHeroRank(progress: KidsProgress) {
  const count = getEarnedGear(progress).length;
  return HERO_RANKS.find((r) => r.gearCount === count) ?? HERO_RANKS[0];
}

export const WORLD_STORY: Record<string, { isText: string; enText: string }> = {
  w1: {
    isText: 'Skuggakóngurinn hefur stolið öllum skákmönnum ríkisins! Hans fyrstu skúrkar leynast á túninu.',
    enText: 'The Shadow King has stolen every chess piece in the kingdom! His first henchmen hide in the meadow.',
  },
  w2: {
    isText: 'Skúrkarnir flýja inn í skóginn. Eltu þá!',
    enText: 'The henchmen flee into the forest. Chase them!',
  },
  w3: {
    isText: 'Í Ævintýradal ræður galdur ríkjum. Farðu varlega!',
    enText: 'Magic rules Fairytale Valley. Be careful!',
  },
  w4: {
    isText: 'Kastalinn er fullur af vörðum Skuggakóngsins.',
    enText: 'The castle is full of the Shadow King’s guards.',
  },
  w5: {
    isText: 'Í Drekahellinum bíður Skuggakóngurinn sjálfur — hinn ógurlegi Hrollur! Enginn hefur sigrað hann og komið aftur.',
    enText: 'The Shadow King himself waits in the Dragon Cave — the dreadful Dread! Nobody has beaten him and come back.',
  },
};

/** Story shown after beating a mini boss, boss or the giant boss for the first time */
export const FIGHT_STORY: Record<string, { isText: string; enText: string }> = {
  'w1-2': {
    isText: 'Skúrkurinn dettur á rassinn í grasið: „Ái! Ég átti að stoppa alla sem koma inn á túnið! Hrollur verður reiður...“',
    enText: 'The henchman falls on his bottom in the grass: “Ouch! I was supposed to stop everyone who comes into the meadow! Dread will be angry...”',
  },
  'w1-4': {
    isText: 'Skúrkurinn skjálfandi réttir þér kort: „Hér er leiðin að fjallinu. Ég þoli ekki að tapa, en þú teflir vel, {name}.“',
    enText: 'The henchman trembles and hands you a map: “Here is the way to the mountain. I hate losing, but you play well, {name}.”',
  },
  'w1-6': {
    isText: 'Fróði froskur kvakar: „Skuggakóngurinn skipaði okkur að stela öllum skákmönnunum! Hann geymir þá langt í burtu.“',
    enText: 'Freddy Frog croaks: “The Shadow King ordered us to steal every chess piece! He keeps them far away.”',
  },
  'w1-7': {
    isText: 'Palli peð missir hattinn og stynur: „Skuggakóngurinn heitir réttu nafni Hrollur og hann býr í Drekahellinum. Farðu inn í Skóginn — þar leynast fleiri skúrkar!“',
    enText: 'Paul Pawn drops his hat and groans: “The Shadow King’s real name is Dread and he lives in the Dragon Cave. Go into the Forest — more henchmen hide there!”',
  },
  'w2-2': {
    isText: 'Skúrkurinn í skóginum klórar sér í hausnum: „Ég faldi mig bak við tré, en þú fannst mig samt! Hvernig fórstu að því?“',
    enText: 'The henchman in the forest scratches his head: “I hid behind a tree, but you found me anyway! How did you do that?”',
  },
  'w2-4': {
    isText: 'Skúrkurinn andvarpar: „Hrollur sagði að enginn krakki gæti unnið mig. Ég held að hann hafi rangt fyrir sér, {name}.“',
    enText: 'The henchman sighs: “Dread said no kid could beat me. I think he was wrong, {name}.”',
  },
  'w2-6': {
    isText: 'Bjössi björn urrar lágt: „Hrollur lofaði okkur ótakmörkuðu hunangi ef við hjálpuðum honum. En ég sé núna að hann laug.“',
    enText: 'Bruno Bear growls softly: “Dread promised us endless honey if we helped him. But now I see he lied.”',
  },
  'w2-7': {
    isText: 'Rúna riddari lyftir sverðinu í kveðju: „Vel gert, {name}! Þú ert hugrakkur! Hrollur er hræddur við einn hlut — hugrakka krakka. Haltu áfram í Ævintýradalinn!“',
    enText: 'Ruby Knight salutes with her sword: “Well done, {name}! You are brave! Dread fears only one thing — brave kids. Keep going to Fairytale Valley!”',
  },
  'w3-2': {
    isText: 'Skúrkurinn í dalnum hverfur í glitrandi ský: „Galdurinn minn virkaði ekki á þig! Þú ert öðruvísi en hinir.“',
    enText: 'The henchman in the valley vanishes in a sparkling cloud: “My magic did not work on you! You are different from the others.”',
  },
  'w3-4': {
    isText: 'Skúrkurinn horfir á brotinn sprotann sinn og stynur: „Hann er brotinn! Ég skal viðurkenna það, {name} — þú ert hættulegur andstæðingur.“',
    enText: 'The henchman looks at his broken wand and groans: “It is broken! I will admit it, {name} — you are a dangerous opponent.”',
  },
  'w3-6': {
    isText: 'Steinn Steindór brotnar í sundur og tístir: „Hrollur galdraði mig úr steini svo ég gæti ekki hugsað sjálfur. Takk fyrir að frelsa mig!“',
    enText: 'Rocky Stone crumbles and squeaks: “Dread turned me to stone so I could not think for myself. Thank you for freeing me!”',
  },
  'w3-7': {
    isText: 'Benni biskup hneigir sig: „Galdurinn er rofinn, {name}! Nú sjá allir í dalnum að Hrollur er ekki ósigrandi. Kastalinn er næstur — og hann er fullur af vörðum.“',
    enText: 'Ben Bishop bows: “The spell is broken, {name}! Now everyone in the valley can see that Dread is not unbeatable. The Castle is next — and it is full of guards.”',
  },
  'w4-2': {
    isText: 'Kastalavörðurinn missir spjótið: „Enginn hefur komist framhjá mér áður! Ég hleypi þér inn... en segðu engum.“',
    enText: 'The castle guard drops his spear: “Nobody has ever got past me before! I will let you in... but do not tell anyone.”',
  },
  'w4-4': {
    isText: 'Vörðurinn hvíslar: „Ég hef alltaf verið á móti Hrolli, en ég þorði ekki að segja það. Haltu áfram, {name}!“',
    enText: 'The guard whispers: “I have always been against Dread, but I never dared to say it. Keep going, {name}!”',
  },
  'w4-6': {
    isText: 'Prinsessa Perla réttir þér lykil: „Þetta er lykillinn að kastalahliðinu. Hrollur læsti alla skákmennina inni í kjallaranum!“',
    enText: 'Princess Pearl hands you a key: “This is the key to the castle gate. Dread locked all the chess pieces in the cellar!”',
  },
  'w4-7': {
    isText: 'Halla hrókur skellir sér á ennið: „Ég vaktaði kjallarann í mörg ár! Hrollur bíður ykkar í Drekahellinum, á bakvið eldinn. Nú er komið að stóru stundinni.“',
    enText: 'Hannah Rook slaps her forehead: “I guarded the cellar for years! Dread is waiting for you in the Dragon Cave, behind the fire. The big moment is here.”',
  },
  'w5-2': {
    isText: 'Drekaungi blæs reyk og sest niður: „Ég vil ekki berjast meira. Heitt og dimmt hérna... og Hrollur er alltaf svo leiðinlegur.“',
    enText: 'A baby dragon puffs smoke and sits down: “I do not want to fight any more. It is hot and dark in here... and Dread is always so grumpy.”',
  },
  'w5-4': {
    isText: 'Skuggavörðurinn hverfur í reyk: „Þú ert næstum kominn að Hrolli, {name}. Mundu: vertu rólegur og hugsaðu áður en þú hreyfir.“',
    enText: 'The shadow guard fades into smoke: “You are almost at Dread, {name}. Remember: stay calm and think before you move.”',
  },
  'w5-6': {
    isText: 'Eldur Eiríkur púar og slokknar: „Hrollur er fyrir aftan mig. Hann hlær aldrei, en hann skelfist ef þú teflir vel. Mundu allt sem þú hefur lært!“',
    enText: 'Blaze puffs and fizzles out: “Dread is right behind me. He never laughs, but he trembles when you play well. Remember everything you have learned!”',
  },
  'w5-7': {
    isText: 'Drekadrottning Draumey hnígur niður: „Ég hef varið Hroll lengi. Núna veit ég að þú ert sterkari. Farðu — hann bíður þín í djúpinu og ég segi þér: hann er mun stærri en hann sýnist.“',
    enText: 'Queen Draco sinks down: “I have guarded Dread for a long time. Now I know you are stronger. Go — he waits in the depths, and I warn you: he is much bigger than he looks.”',
  },
  'w5-8': {
    isText: 'Hrollur hinn ógurlegi hrynur saman og skuggarnir hverfa! Allir skákmennirnir losna úr búrinu og dansa um hellinn. Ríkið er frjálst og þú, {name}, ert hetjan sem bjargaði því. 🎉',
    enText: 'Dread the dreadful collapses and the shadows vanish! Every chess piece breaks free of the cage and dances around the cave. The kingdom is free and you, {name}, are the hero who saved it. 🎉',
  },
};

/** Short comment from the opponent after any game against a computer (picked at random) */
export const GAME_END_LINES: Record<'win' | 'loss' | 'draw', Array<{ isText: string; enText: string }>> = {
  win: [
    { isText: 'Vá, þú vannst, {name}! Ég verð að æfa mig meira!', enText: 'Wow, you won, {name}! I need to practise more!' },
    { isText: 'Vel teflt, {name}! Þetta var flott skák.', enText: 'Well played, {name}! That was a great game.' },
    { isText: 'Ég sá þetta ekki koma! Þú ert orðinn snjall skákmaður.', enText: 'I did not see that coming! You are becoming a clever chess player.' },
    { isText: 'Jæja, þú vannst í þetta sinn. Viltu tefla aftur?', enText: 'Well, you won this time. Want to play again?' },
  ],
  loss: [
    { isText: 'Ég vann í þetta sinn! En þetta var góð skák, {name}. Reyndu aftur!', enText: 'I won this time! But it was a good game, {name}. Try again!' },
    { isText: 'Ekki hafa áhyggjur, {name}. Allir tapa stundum — þannig lærum við!', enText: 'Do not worry, {name}. Everyone loses sometimes — that is how we learn!' },
    { isText: 'Næstum því! Hugsaðu um hvar þú misstir mann og reyndu aftur.', enText: 'Almost! Think about where you lost a piece and try again.' },
    { isText: 'Þetta var erfið skák. Ég veit að þú getur unnið mig næst!', enText: 'That was a tough game. I know you can beat me next time!' },
  ],
  draw: [
    { isText: 'Jafntefli! Við erum jafn góð, {name}.', enText: 'A draw! We are equally good, {name}.' },
    { isText: 'Jafntefli — það er ekki slæmt! Hver vinnur næst?', enText: 'A draw — not bad! Who wins next?' },
  ],
};

/** Replaces `{name}` in story texts with the player's name (names are used as-is, no Icelandic declension). */
export function fillName(text: string, name: string): string {
  return text.split('{name}').join(name);
}

export const INTRO_STORY: Array<{ isText: string; enText: string }> = [
  {
    isText: 'Einu sinni var ríki þar sem skákmennirnir lifðu í friði: kóngar, drottningar, hrókar, biskupar, riddarar og peð.',
    enText: 'Once upon a time there was a kingdom where the chess pieces lived in peace: kings, queens, rooks, bishops, knights and pawns.',
  },
  {
    isText: 'Svo kom Hrollur, Skuggakóngurinn. Hann býr í Drekahellinum og stal ÖLLUM skákmönnum ríkisins. Hann vill að enginn kunni að tefla!',
    enText: 'Then came Dread, the Shadow King. He lives in the Dragon Cave and stole ALL the chess pieces of the kingdom. He wants nobody to know how to play!',
  },
  {
    isText: 'Nú er röðin komin að þér, {name}. Æfðu þig, sigraðu skúrkana hans á túninu, í skóginum, í dalnum og í kastalanum — og loks Hroll sjálfan.',
    enText: 'Now it is your turn, {name}. Practise, beat his henchmen in the meadow, the forest, the valley and the castle — and finally Dread himself.',
  },
];

/** Dread's reaction after a mini boss or boss falls: he already knew, and he has a plan */
export const HROLLUR_REACTION: Record<string, { isText: string; enText: string }> = {
  'w1-6': {
    isText: 'Úr fjarlægð heyrist djúp rödd: „Hmm... {name}, Hrollur verður ekki ánægður með þetta. En þetta var bara fyrsta skrefið.“',
    enText: 'A deep voice is heard from far away: “Hmm... {name}, Dread will not be happy about this. But this was only the first step.”',
  },
  'w1-7': {
    isText: 'Hrollur hlær kuldalega: „Jæja, {name}, heldurðu að þú náir að stoppa mig og mína? Ég vissi að þú kæmist svona langt, en ég er með plan!“',
    enText: 'Dread laughs coldly: “Well, {name}, do you think you can stop me and mine? I knew you would get this far, but I have a plan!”',
  },
  'w2-6': {
    isText: 'Hrollur urrar í fjarska: „Björninn var of linur. Ég er með betri verði á leiðinni...“',
    enText: 'Dread growls in the distance: “The bear was too soft. I have better guards on the way...”',
  },
  'w2-7': {
    isText: 'Hrollur skellir hnefanum í borðið: „{name}, Hrollur verður EKKI ánægður! Ég vissi að hetjan væri á leiðinni og ég hef þegar útbúið galdra handa þér í dalnum.“',
    enText: 'Dread slams his fist on the table: “{name}, Dread is NOT happy! I knew the hero was coming and I have already prepared spells for you in the valley.”',
  },
  'w3-6': {
    isText: '„Steinninn var bara upphitun,“ hvíslar Hrollur. „Ég er með plan — og það er miklu verra.“',
    enText: '“The stone was only a warm-up,” whispers Dread. “I have a plan — and it is much worse.”',
  },
  'w3-7': {
    isText: '„Dalurinn var aldrei mikilvægur,“ hrópar Hrollur. „Ég vissi að þú myndir sigra. En heldurðu að þú getir stöðvað það sem bíður í kastalanum?“',
    enText: '“The valley never mattered,” shouts Dread. “I knew you would win. But do you think you can stop what waits in the castle?”',
  },
  'w4-6': {
    isText: 'Hrollur öskrar úr kjallaranum: „Hver gaf prinsessunni lykilinn?! Ég vissi þetta, en ég er með plan B!“',
    enText: 'Dread screams from the cellar: “Who gave the princess the key?! I knew this, but I have a plan B!”',
  },
  'w4-7': {
    isText: 'Eldur blossar í fjarska og Hrollur hlær: „Þú ert kominn alla leið! Hrollur vissi þetta allan tímann — og ég á eitt plan eftir. Þú kemst aldrei framhjá drekunum mínum!“',
    enText: 'Fire flares in the distance and Dread laughs: “You made it all the way! Dread knew this all along — and I have one plan left. You will never get past my dragons!”',
  },
  'w5-6': {
    isText: 'Jörðin skelfur. „Hrollur verður MJÖG óánægður!“ rymur röddin. „En ég er ekki hræddur. Ég er með plan sem enginn hefur nokkurn tímann séð!“',
    enText: 'The ground shakes. “Dread will be VERY unhappy!” the voice rumbles. “But I am not afraid. I have a plan nobody has ever seen!”',
  },
  'w5-7': {
    isText: 'Dyrnar að innsta hellinum opnast sjálfar. Hrollur stendur í skugganum: „Velkominn, {name}. Ég vissi þetta — og nú sérðu planið mitt: ég er risastór! Heldurðu að þú getir stöðvað mig?“',
    enText: 'The doors to the innermost cave open by themselves. Dread stands in the shadows: “Welcome, {name}. I knew this — and now you see my plan: I am huge! Do you think you can stop me?”',
  },
};