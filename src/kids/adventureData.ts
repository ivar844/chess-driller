import { BOT_REALMS, KIDS_BOTS, type KidsBotProfile } from './kidsBots';
import type { KidsGameId, KidsProgress } from './kidsStorage';
import { getLessonsForPack, type KidsLessonPackId } from './lessonData';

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
  'scholars-mate': { emoji: '🎓', nameIs: 'Skólamát', nameEn: "Scholar's Mate" },
  'good-trades': { emoji: '⚖️', nameIs: 'Góð skipti', nameEn: 'Good Trades' },
  forks: { emoji: '🍴', nameIs: 'Gafflar', nameEn: 'Forks' },
  'pins-skewers': { emoji: '📌', nameIs: 'Leppun og röntgen', nameEn: 'Pins & Skewers' },
  'mate-in-2': { emoji: '🎯', nameIs: 'Mát í 2', nameEn: 'Mate in 2' },
  'mixed-master': { emoji: '🧠', nameIs: 'Meistaraþrautir', nameEn: 'Master Puzzles' },
};

function train(id: string, game: TrainingGame, need: number): TrainNode {
  const key = game.startsWith('lesson:') ? game.slice('lesson:'.length) : game;
  const meta = TRAIN_META[key];
  return { type: 'train', id, game, need, ...meta };
}

function fight(id: string, kind: FightKind, botIndex: number): FightNode {
  const stars = { henchman: 3, mini: 5, boss: 8, giant: 15 }[kind];
  return { type: 'fight', id, kind, botId: KIDS_BOTS[botIndex].id, stars };
}

// Bots are ordered easiest to hardest, 9 per realm (see kidsBots.ts).
export const ADVENTURE_WORLDS: AdventureWorld[] = [
  {
    id: 'w1',
    realm: 0,
    nodes: [
      train('w1-1', 'star-hunt', 3),
      fight('w1-2', 'henchman', 1),
      train('w1-3', 'free-food', 3),
      fight('w1-4', 'henchman', 3),
      train('w1-5', 'mate-in-1', 4),
      fight('w1-6', 'mini', 6),
      fight('w1-7', 'boss', 8),
    ],
  },
  {
    id: 'w2',
    realm: 1,
    nodes: [
      train('w2-1', 'save-piece', 3),
      fight('w2-2', 'henchman', 11),
      train('w2-3', 'lesson:golden-rules', 3),
      fight('w2-4', 'henchman', 13),
      train('w2-5', 'lesson:good-trades', 3),
      fight('w2-6', 'mini', 15),
      fight('w2-7', 'boss', 17),
    ],
  },
  {
    id: 'w3',
    realm: 2,
    nodes: [
      train('w3-1', 'lesson:king-safety', 3),
      fight('w3-2', 'henchman', 20),
      train('w3-3', 'lesson:scholars-mate', 2),
      fight('w3-4', 'henchman', 22),
      train('w3-5', 'lesson:golden-rules', 6),
      fight('w3-6', 'mini', 24),
      fight('w3-7', 'boss', 26),
    ],
  },
  {
    id: 'w4',
    realm: 3,
    nodes: [
      train('w4-1', 'lesson:forks', 3),
      fight('w4-2', 'henchman', 29),
      train('w4-3', 'lesson:pins-skewers', 3),
      fight('w4-4', 'henchman', 31),
      train('w4-5', 'lesson:mate-in-2', 3),
      fight('w4-6', 'mini', 33),
      fight('w4-7', 'boss', 35),
    ],
  },
  {
    id: 'w5',
    realm: 4,
    nodes: [
      train('w5-1', 'lesson:mixed-master', 3),
      fight('w5-2', 'henchman', 38),
      train('w5-3', 'lesson:mate-in-2', 6),
      fight('w5-4', 'henchman', 40),
      train('w5-5', 'lesson:mixed-master', 6),
      fight('w5-6', 'mini', 42),
      fight('w5-7', 'boss', 43),
      fight('w5-8', 'giant', 44),
    ],
  },
];

export const ALL_ADVENTURE_NODES: AdventureNode[] = ADVENTURE_WORLDS.flatMap((w) => w.nodes);

export function getTrainingDone(node: TrainNode, progress: KidsProgress): number {
  switch (node.game) {
    case 'star-hunt':
      return progress.completedStarHunt.length;
    case 'free-food':
      return progress.completedFreeFood.filter((id) => !id.startsWith('ff-rand-')).length;
    case 'save-piece':
      return progress.completedSavePiece.filter((id) => !id.startsWith('sp-rand-')).length;
    case 'mate-in-1':
      return progress.completedMateIn1.length;
    default: {
      const packId = node.game.slice('lesson:'.length) as KidsLessonPackId;
      return getLessonsForPack(packId).filter((p) => progress.completedLessons.includes(p.id)).length;
    }
  }
}

export function isNodeDone(node: AdventureNode, progress: KidsProgress): boolean {
  if (node.type === 'fight') return progress.adventureDone.includes(node.id);
  return getTrainingDone(node, progress) >= node.need;
}

/** A node is open when every node before it (in all worlds) is done. Everything is open in `npm run dev`. */
export const ADVENTURE_ALL_OPEN = import.meta.env.DEV;

export function isNodeOpen(node: AdventureNode, progress: KidsProgress): boolean {
  if (ADVENTURE_ALL_OPEN) return true;
  for (const other of ALL_ADVENTURE_NODES) {
    if (other.id === node.id) return true;
    if (!isNodeDone(other, progress)) return false;
  }
  return false;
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
    isText: 'Í Drekahellinum bíður Skuggakóngurinn sjálfur — Meistari Máni!',
    enText: 'The Shadow King himself waits in the Dragon Cave — Master Max!',
  },
};
