export type KidsBotId = string;

export type BotTemperament = 'cheerful' | 'grumpy' | 'dramatic' | 'cocky' | 'shy';

export interface KidsBotProfile {
  id: KidsBotId;
  emoji: string;
  /** Rough, uncalibrated "kid scale" rating (about 100 - 1200) */
  elo: number;
  realm: number;
  temperament: BotTemperament;
  nameIs: string;
  nameEn: string;
  descIs: string;
  descEn: string;
  /** false = fast heuristic bot (no Stockfish), true = Stockfish with mistakes */
  useEngine: boolean;
  /** Chance per move to play a random legal move */
  randomChance: number;
  /** Heuristic bots: 0..1, how often the bot notices captures, mates and danger */
  skill: number;
  /** Engine bots: Stockfish depth */
  depth: number;
  /** Engine bots: number of candidate lines to choose among */
  multiPv: number;
  /** Engine bots: probability weights for the candidate lines */
  lineWeights: number[];
}

export interface BotRealm {
  nameIs: string;
  nameEn: string;
  emoji: string;
}

export const BOT_REALMS: BotRealm[] = [
  { nameIs: 'Túnið', nameEn: 'The Meadow', emoji: '🌼' },
  { nameIs: 'Skógurinn', nameEn: 'The Forest', emoji: '🌲' },
  { nameIs: 'Ævintýradalur', nameEn: 'Fairytale Valley', emoji: '✨' },
  { nameIs: 'Kastalinn', nameEn: 'The Castle', emoji: '🏰' },
  { nameIs: 'Drekahellirinn', nameEn: 'Dragon Cave', emoji: '🐉' },
];

const BOTS_PER_REALM = 9;
const FIRST_ENGINE_INDEX = 30;

/** [id, emoji, nameIs, nameEn] ordered from easiest to hardest */
const BOT_ROSTER: Array<[string, string, string, string]> = [
  ['lulli', '🐛', 'Lúlli lirfa', 'Larry Larva'],
  ['siggi', '🐌', 'Snigill Siggi', 'Sammy Snail'],
  ['moa', '🐞', 'Maríuhæna Móa', 'Molly Ladybug'],
  ['bina', '🐝', 'Býfluga Bína', 'Bea Bee'],
  ['kalli', '🐇', 'Kalli kanína', 'Casey Bunny'],
  ['duna', '🐥', 'Dúna dúnungi', 'Daisy Duckling'],
  ['frodi', '🐸', 'Fróði froskur', 'Freddy Frog'],
  ['loa', '🐑', 'Lóa lamb', 'Lucy Lamb'],
  ['palli', '🐣', 'Palli peð', 'Paul Pawn'],
  ['bjossi', '🦔', 'Broddi broddgöltur', 'Spike Hedgehog'],
  ['ingi', '🐿️', 'Íkorna-Ingi', 'Nutty Nick'],
  ['ulfar', '🦉', 'Uglu-Úlfar', 'Oliver Owl'],
  ['dori', '🦌', 'Dóri dádýr', 'Danny Deer'],
  ['villi', '🐗', 'Villi villisvín', 'Wally Boar'],
  ['ivar', '🐺', 'Úlfur Ívar', 'Wolf Walter'],
  ['bruni', '🐻', 'Bjössi björn', 'Bruno Bear'],
  ['arni', '🦅', 'Örn Árni', 'Eddie Eagle'],
  ['runa', '🦊', 'Rúna riddari', 'Ruby Knight'],
  ['gunna', '🧙', 'Galdra-Gunna', 'Wendy Wizard'],
  ['tryggvi', '🧌', 'Tröllið Tryggvi', 'Tommy Troll'],
  ['alli', '🧝', 'Álfur Alli', 'Eli Elf'],
  ['hanna', '🧚', 'Huldu-Hanna', 'Hazel Fairy'],
  ['lilja', '🦇', 'Leðurblaka Lilja', 'Lily Bat'],
  ['doi', '👻', 'Draugurinn Dói', 'Gus Ghost'],
  ['steindor', '🗿', 'Steinn Steindór', 'Rocky Stone'],
  ['skuli', '🥷', 'Skuggi Skúli', 'Shadow Sam'],
  ['benni', '🛡️', 'Benni biskup', 'Ben Bishop'],
  ['solvi', '🤺', 'Sverð-Sölvi', 'Sam Swordsman'],
  ['birna', '🏹', 'Bogmaðurinn Birna', 'Robin Archer'],
  ['reynir', '🏇', 'Riddarinn Reynir', 'Sir Rex'],
  ['haukur', '💂', 'Hermaðurinn Haukur', 'Harry Guard'],
  ['tomas', '🗼', 'Turn-Tómas', 'Tower Tim'],
  ['petur', '🤴', 'Prins Pétur', 'Prince Peter'],
  ['perla', '👸', 'Prinsessa Perla', 'Princess Pearl'],
  ['halla', '🏰', 'Halla hrókur', 'Hannah Rook'],
  ['soley', '🦂', 'Sporðdreka-Sóley', 'Sally Scorpion'],
  ['hrafn', '🦈', 'Hákarla-Hrafn', 'Shane Shark'],
  ['eirikur', '🔥', 'Eldur Eiríkur', 'Blaze'],
  ['draumey', '🐉', 'Drekadrottning Draumey', 'Queen Draco'],
  ['mani', '👹', 'Hrollur hinn ógurlegi', 'Dread the Dreadful'],
  ['hjalti', '🎖️', 'Hershöfðinginn Hjalti', 'General Gus'],
  ['elmar', '🦎', 'Eðlu-Elmar', 'Elmo Lizard'],
  ['kari', '🐊', 'Krókó-Kári', 'Cory Croc'],
  ['dagur', '🐲', 'Dreki Dagur', 'Drake Dragon'],
  ['snorri', '🐍', 'Snákurinn Snorri', 'Sid Snake'],
];

const TIER_DESCRIPTIONS: Array<[string, string]> = [
  ['Er alveg nýbyrjaður — leikur út og suður!', 'Brand new — moves all over the place!'],
  ['Er að læra mannganginn og gleymir oft mönnunum sínum.', 'Still learning how the pieces move and often forgets them.'],
  ['Skilur oft menn eftir óvarða — taktu þá!', 'Often leaves pieces undefended — grab them!'],
  ['Tekur ókeypis menn en sér ekki alltaf hættuna.', 'Grabs free pieces but does not always see danger.'],
  ['Passar sig stundum — og stundum ekki!', 'Sometimes careful — sometimes not!'],
  ['Spilar nokkuð varlega og sér einföld mát.', 'Plays fairly carefully and spots simple mates.'],
  ['Sér flestar hótanir — þú þarft að hugsa!', 'Spots most threats — you need to think!'],
  ['Sterkur andstæðingur sem gerir fá mistök.', 'A strong opponent who makes few mistakes.'],
  ['Erfiðasti kallinn! Taktu fram bestu skákina þína!', 'The toughest of all! Bring your best chess!'],
];

const TEMPERAMENTS: BotTemperament[] = ['cheerful', 'grumpy', 'cocky', 'shy', 'dramatic'];

function buildBot(index: number): KidsBotProfile {
  const [id, emoji, nameIs, nameEn] = BOT_ROSTER[index];
  const last = BOT_ROSTER.length - 1;
  const tier = index === last ? TIER_DESCRIPTIONS.length - 1 : Math.min(TIER_DESCRIPTIONS.length - 2, Math.floor(index / 5));
  const useEngine = index >= FIRST_ENGINE_INDEX;
  let elo = Math.round(100 + (index / FIRST_ENGINE_INDEX) * 500);

  const skill = Math.min(1, index / FIRST_ENGINE_INDEX);
  let randomChance = 0.05 + 0.85 * Math.pow(1 - skill, 1.5);
  let depth = 1;
  let multiPv = 1;
  let lineWeights = [1];

  if (useEngine) {
    const u = (index - FIRST_ENGINE_INDEX) / (last - FIRST_ENGINE_INDEX);
    elo = Math.round(600 + u * 600);
    randomChance = 0.12 * (1 - u);
    depth = 1 + Math.round(u * 7);
    if (u < 0.4) {
      multiPv = 4;
      lineWeights = [0.4, 0.3, 0.2, 0.1];
    } else if (u < 0.75) {
      multiPv = 3;
      lineWeights = [0.6, 0.3, 0.1];
    } else {
      multiPv = 2;
      lineWeights = [0.85, 0.15];
    }
  }

  return {
    id,
    emoji,
    elo,
    realm: Math.floor(index / BOTS_PER_REALM),
    temperament: TEMPERAMENTS[index % TEMPERAMENTS.length],
    nameIs,
    nameEn,
    descIs: TIER_DESCRIPTIONS[tier][0],
    descEn: TIER_DESCRIPTIONS[tier][1],
    useEngine,
    randomChance,
    skill,
    depth,
    multiPv,
    lineWeights,
  };
}

export const KIDS_BOTS: KidsBotProfile[] = BOT_ROSTER.map((_, i) => buildBot(i));

export function getKidsBot(id: KidsBotId): KidsBotProfile {
  return KIDS_BOTS.find((b) => b.id === id) ?? KIDS_BOTS[0];
}

/** Keeps the look and name of `bot` but plays with the strength of another bot (e.g. an easier final boss). */
export function withStrengthOf(bot: KidsBotProfile, strengthBotId?: KidsBotId): KidsBotProfile {
  if (!strengthBotId) return bot;
  const s = getKidsBot(strengthBotId);
  return {
    ...bot,
    elo: s.elo,
    useEngine: s.useEngine,
    randomChance: s.randomChance,
    skill: s.skill,
    depth: s.depth,
    multiPv: s.multiPv,
    lineWeights: s.lineWeights,
  };
}

export interface KidsBotRecord {
  wins: number;
  losses: number;
  draws: number;
}

export const EMPTY_BOT_RECORD: KidsBotRecord = { wins: 0, losses: 0, draws: 0 };
