import { Chess } from 'chess.js';
import type { RepertoireStore, SideColor } from '../../shared/types';
import { toPosKey } from './tree';

export interface CatalogStarterBranch {
  label: string;
  moves: string[];
  oppSharePct: number; // typical share at the key branching move
  reachPct: number; // approximate reach % from the opening root
  note: string;
}

export interface OpeningCatalogItem {
  id: string;
  eco: string;
  name: string;
  color: SideColor;
  startLine: string[];
  summary: string;
  summaryEn: string;
  difficulty: 'Byrjandi' | 'Miðstig' | 'Framhald';
  branches: CatalogStarterBranch[];
}

export const OPENINGS_CATALOG: OpeningCatalogItem[] = [
  // ================= WHITE OPENINGS =================
  {
    id: 'w-italian',
    eco: 'C50',
    name: 'Italian Game (Giuoco Piano)',
    color: 'w',
    startLine: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    summary: 'Klassísk, skýr þróun sem beinir biskupnum á veika reitinn f7 og byggir upp sterkt miðborð með c3 og d4.',
    summaryEn: 'Develop naturally, aim the bishop at f7, and build a strong centre with c3 and d4.',
    difficulty: 'Byrjandi',
    branches: [
      {
        label: 'Giuoco Piano (3...Bc5)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O', 'Bb3'],
        oppSharePct: 44,
        reachPct: 32,
        note: 'Giuoco Pianissimo — traust uppsetning með c3, d3 og hrókun áður en þú sækir í miðjuna.',
      },
      {
        label: 'Giuoco Piano (4...d6)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'd6', 'd4', 'exd4', 'cxd4', 'Bb6', 'Nc3'],
        oppSharePct: 24,
        reachPct: 14,
        note: 'Þegar svartur leikur 4...d6 án Nf6 færðu sterkt peðamiðborð með d4.',
      },
      {
        label: 'Two Knights Defense (3...Nf6)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5', 'c3', 'd6', 'O-O', 'O-O', 'Re1'],
        oppSharePct: 34,
        reachPct: 24,
        note: 'Trausta 4.d3 svarið gegn Two Knights — kemst hjá flóknum fórnarlínum og spilar sterka stöðuskák.',
      },
      {
        label: 'Two Knights (4...Be7)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Be7', 'O-O', 'O-O', 'Re1', 'd6', 'c3'],
        oppSharePct: 18,
        reachPct: 9,
        note: 'Hrókar snemma og undirbýr d4 í rólegheitum.',
      },
      {
        label: 'Hungarian Defense (3...Be7)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Be7', 'd4', 'exd4', 'Nxd4', 'Nf6', 'Nc3', 'O-O', 'O-O'],
        oppSharePct: 9,
        reachPct: 7,
        note: 'Svartur er passífur — taktu miðborðið strax með d4.',
      },
      {
        label: 'Semi-Italian (3...d6)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'd6', 'c3', 'Nf6', 'd3', 'Be7', 'O-O', 'O-O', 'Bb3'],
        oppSharePct: 8,
        reachPct: 6,
        note: 'Eðlileg þróun með c3, d3 og O-O.',
      },
    ],
  },
  {
    id: 'w-london',
    eco: 'D02',
    name: 'London System',
    color: 'w',
    startLine: ['d4', 'd5', 'Bf4'],
    summary: 'Mjög traust og auðlærð byrjun með skýrri peðakeðju (e3, c3, d4) sem virkar gegn nánast öllu.',
    summaryEn: 'A solid, easy-to-learn setup based on the e3–c3–d4 pawn structure.',
    difficulty: 'Byrjandi',
    branches: [
      {
        label: 'Aðallína (2...Nf6)',
        moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'e6', 'Nf3', 'Bd6', 'Bg3', 'O-O', 'Bd3', 'c5', 'c3'],
        oppSharePct: 44,
        reachPct: 30,
        note: 'Ef svartur bíður biskupaskipti á d6, hoppaðu á g3 svo h-línan opnist ef hann drepur.',
      },
      {
        label: 'Snemmbúið c5 (2...Nf6 3.e3 c5)',
        moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6', 'Nd2', 'e6', 'Ngf3', 'Bd6', 'Bg3'],
        oppSharePct: 26,
        reachPct: 16,
        note: 'Styrktu d4 með c3 og Nd2 áður en þú lýkur þróun.',
      },
      {
        label: '2...Nc6',
        moves: ['d4', 'd5', 'Bf4', 'Nc6', 'e3', 'Nf6', 'Nf3', 'e6', 'c3', 'Bd6', 'Bg3'],
        oppSharePct: 20,
        reachPct: 14,
        note: 'Svartur lokar fyrir c-peðið sitt — haltu þig við venjulegu London uppsetninguna.',
      },
      {
        label: '2...e6',
        moves: ['d4', 'd5', 'Bf4', 'e6', 'e3', 'Nf6', 'Nf3', 'c5', 'c3', 'Nc6', 'Nbd2'],
        oppSharePct: 16,
        reachPct: 11,
        note: 'Klassískur London þríhyrningur á d4-e3-c3.',
      },
      {
        label: '2...Bf5',
        moves: ['d4', 'd5', 'Bf4', 'Bf5', 'e3', 'e6', 'c4', 'Nf6', 'Nc3', 'c6', 'Qb3'],
        oppSharePct: 9,
        reachPct: 7,
        note: 'Þegar svartur færir c8-biskupinn út er b7 veikt — c4 og Qb3 setja strax þrýsting!',
      },
    ],
  },
  {
    id: 'w-queens-gambit',
    eco: 'D06',
    name: "Queen's Gambit",
    color: 'w',
    startLine: ['d4', 'd5', 'c4'],
    summary: 'Öflug klassísk byrjun sem ræðst strax á miðborð svarts með c4 og gefur virkt tafl.',
    summaryEn: 'An active classical opening that challenges Black’s centre early with c4.',
    difficulty: 'Miðstig',
    branches: [
      {
        label: 'QGD (2...e6)',
        moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7', 'Rc1'],
        oppSharePct: 38,
        reachPct: 28,
        note: 'Klassísk leppun á f6 með Bg5 og þróun á c-línuna.',
      },
      {
        label: 'Slav Defense (2...c6)',
        moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6', 'Bxc4'],
        oppSharePct: 24,
        reachPct: 18,
        note: 'a4 kemur í veg fyrir að svartur haldi peðinu með ...b5.',
      },
      {
        label: 'QGA (2...dxc4)',
        moves: ['d4', 'd5', 'c4', 'dxc4', 'e3', 'Nf6', 'Bxc4', 'e6', 'Nf3', 'c5', 'O-O', 'a6', 'Qe2'],
        oppSharePct: 22,
        reachPct: 16,
        note: '3.e3 vinnur peðið örugglega til baka með biskupnum á c4.',
      },
      {
        label: 'Marshall (2...Nf6)',
        moves: ['d4', 'd5', 'c4', 'Nf6', 'cxd5', 'Nxd5', 'Nf3', 'Bf5', 'Nbd2', 'e6', 'e4'],
        oppSharePct: 12,
        reachPct: 9,
        note: 'Dreptu á d5 og undirbúðu sterkt e4 miðborð.',
      },
    ],
  },
  {
    id: 'w-scotch',
    eco: 'C45',
    name: 'Scotch Game',
    color: 'w',
    startLine: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'],
    summary: 'Beinskeytt og opin byrjun þar sem hvítt sprengir miðborðið strax í 3. leik.',
    summaryEn: 'A direct, open game where White breaks open the centre on move three.',
    difficulty: 'Byrjandi',
    branches: [
      {
        label: 'Classical (4...Bc5)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Bc5', 'Be3', 'Qf6', 'c3', 'Nge7', 'Bc4'],
        oppSharePct: 38,
        reachPct: 28,
        note: 'Be3 ver riddarann og c3 lokar fyrir þrýsting á d4.',
      },
      {
        label: 'Schmidt (4...Nf6)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Nf6', 'Nxc6', 'bxc6', 'e5', 'Qe7', 'Qe2', 'Nd5', 'c4'],
        oppSharePct: 30,
        reachPct: 22,
        note: 'Þegar svartur leikur 4...Nf6, dreptu á c6 og ýttu e5 til að hrekja riddarann!',
      },
      {
        label: '4...Nxd4',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'exd4', 'Nxd4', 'Nxd4', 'Qxd4', 'd6', 'Nc3', 'Nf6', 'Bf4'],
        oppSharePct: 20,
        reachPct: 15,
        note: 'Drottningin á d4 stendur frábærlega og enginn riddari getur hrakið hana af c6.',
      },
      {
        label: '3...d6',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4', 'd6', 'Bb5', 'Bd7', 'Nc3', 'Nf6', 'O-O'],
        oppSharePct: 10,
        reachPct: 8,
        note: 'Sterk leppun með Bb5 og fljót þróun.',
      },
    ],
  },
  {
    id: 'w-vienna',
    eco: 'C25',
    name: 'Vienna Game',
    color: 'w',
    startLine: ['e4', 'e5', 'Nc3'],
    summary: 'Hagnýt sóknarbyrjun sem forðast þungar aðallínur og miðar á fljótt f4 áhlaup.',
    summaryEn: 'A practical attacking opening that avoids some heavy theory and can prepare an early f4.',
    difficulty: 'Byrjandi',
    branches: [
      {
        label: 'Vienna Gambit (2...Nf6 3.f4 d5)',
        moves: ['e4', 'e5', 'Nc3', 'Nf6', 'f4', 'd5', 'fxe5', 'Nxe4', 'Nf3', 'Bc5', 'd4', 'Bb4', 'Bd2'],
        oppSharePct: 38,
        reachPct: 26,
        note: 'Eina góða svarið svarts gegn f4 er d5 — Nf3 og d4 halda góðu taki á miðborðinu.',
      },
      {
        label: 'Vienna Gambit Accepted (3...exf4)',
        moves: ['e4', 'e5', 'Nc3', 'Nf6', 'f4', 'exf4', 'e5', 'Ng8', 'Nf3', 'd6', 'd4'],
        oppSharePct: 24,
        reachPct: 16,
        note: 'Ef svartur þiggur peðið kemur 4.e5! og riddarinn þarf að flýja til baka á g8.',
      },
      {
        label: '2...Nc6',
        moves: ['e4', 'e5', 'Nc3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Bc5', 'f4', 'd6', 'Nf3'],
        oppSharePct: 34,
        reachPct: 24,
        note: 'Biskup á c4, d3 og svo sterkt f4 þegar svartur þróar sér.',
      },
      {
        label: '2...Bc5',
        moves: ['e4', 'e5', 'Nc3', 'Bc5', 'Nf3', 'd6', 'Na4', 'Bb6', 'Nxb6', 'axb6', 'd4'],
        oppSharePct: 10,
        reachPct: 7,
        note: 'Na4 nær sterka biskupapari snemma.',
      },
    ],
  },
  {
    id: 'w-ruy-lopez',
    eco: 'C65',
    name: 'Ruy Lopez (Spænski leikurinn)',
    color: 'w',
    startLine: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    summary: 'Ein sterkasta og dýpsta byrjun skáksögunnar — setur viðvarandi þrýsting á e5 og c6.',
    summaryEn: 'A deep classical opening that puts lasting pressure on e5 and c6.',
    difficulty: 'Framhald',
    branches: [
      {
        label: 'Morphy Defense (3...a6)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3'],
        oppSharePct: 52,
        reachPct: 38,
        note: 'Klassíska Ruy Lopez uppsetningin: O-O, Re1, c3 og svo d4.',
      },
      {
        label: 'Berlin Defense (3...Nf6)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4', 'Re1', 'Nd6', 'Nxe5', 'Be7', 'Bf1'],
        oppSharePct: 22,
        reachPct: 16,
        note: 'Hrókar fyrst og nærð e5-peðinu aftur með frábærri þróun.',
      },
      {
        label: 'Classical (3...Bc5)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Bd2'],
        oppSharePct: 12,
        reachPct: 9,
        note: 'c3 og d4 ná sterku miðborði með tempói á biskupinn.',
      },
      {
        label: 'Steinitz (3...d6)',
        moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'd6', 'd4', 'Bd7', 'Nc3', 'Nf6', 'O-O'],
        oppSharePct: 9,
        reachPct: 7,
        note: 'Opnaðu miðborðið strax með d4.',
      },
    ],
  },
  {
    id: 'w-english',
    eco: 'A10',
    name: 'English Opening',
    color: 'w',
    startLine: ['c4'],
    summary: 'Sveigjanleg hliðarbyrjun sem stjórnar d5 og þróar biskupinn á löngu skálínuna (g3, Bg2).',
    summaryEn: 'A flexible flank opening that controls d5 and often develops the bishop on g2.',
    difficulty: 'Miðstig',
    branches: [
      {
        label: 'Reversed Sicilian (1...e5)',
        moves: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'Bb4', 'Bg2', 'O-O', 'O-O'],
        oppSharePct: 36,
        reachPct: 28,
        note: 'Fjögurra riddara enskur með g3 og Bg2 — mjög þægileg staða fyrir hvítt.',
      },
      {
        label: 'Symmetrical (1...c5)',
        moves: ['c4', 'c5', 'Nc3', 'Nc6', 'Nf3', 'Nf6', 'g3', 'g6', 'Bg2', 'Bg7', 'O-O', 'O-O', 'd3'],
        oppSharePct: 20,
        reachPct: 15,
        note: 'Fianchetto á kóngsvæng og róleg stjórn á d5.',
      },
      {
        label: '1...Nf6',
        moves: ['c4', 'Nf6', 'Nc3', 'e6', 'e4', 'd5', 'e5', 'd4', 'exf6', 'dxc3', 'bxc3', 'Qxf6', 'd4'],
        oppSharePct: 24,
        reachPct: 18,
        note: 'Mikenas-sókn með 3.e4 sem tekur strax miðborðið.',
      },
      {
        label: '1...e6',
        moves: ['c4', 'e6', 'Nc3', 'd5', 'd4', 'Nf6', 'Nf3', 'Be7', 'Bg5'],
        oppSharePct: 14,
        reachPct: 11,
        note: 'Skiptir yfir í gott drottningarbragð.',
      },
    ],
  },

  // ================= BLACK OPENINGS =================
  {
    id: 'b-caro-kann',
    eco: 'B10',
    name: 'Caro-Kann Defense (gegn 1.e4)',
    color: 'b',
    startLine: ['e4', 'c6'],
    summary: 'Ofurtraust vörn gegn 1.e4 með frábærri peðabyggingu og skýrum áætlunum (Bf5, e6, c5).',
    summaryEn: 'A solid defence to 1.e4 with a sound pawn structure and clear plans involving Bf5, e6 and c5.',
    difficulty: 'Byrjandi',
    branches: [
      {
        label: 'Advance (3.e5)',
        moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5', 'O-O', 'Nc6'],
        oppSharePct: 34,
        reachPct: 26,
        note: 'Komdu biskupnum út á f5 áður en þú lokar með e6 — svo ræðstu á miðjuna með c5!',
      },
      {
        label: 'Exchange (3.exd5)',
        moves: ['e4', 'c6', 'd4', 'd5', 'exd5', 'cxd5', 'Bd3', 'Nc6', 'c3', 'Nf6', 'Bf4', 'Bg4'],
        oppSharePct: 28,
        reachPct: 22,
        note: 'Þróaðu alla léttu mennina eðlilega — Nc6, Nf6 og Bg4.',
      },
      {
        label: 'Classical (3.Nc3)',
        moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6', 'Nf3', 'Nd7'],
        oppSharePct: 22,
        reachPct: 17,
        note: 'Klassískur Caro-Kann: dxe4, Bf5, Bg6 og Nd7 (til að vernda e5 og styðja Ngf6).',
      },
      {
        label: 'Two Knights (2.Nc3)',
        moves: ['e4', 'c6', 'Nc3', 'd5', 'Nf3', 'Bg4', 'h3', 'Bxf3', 'Qxf3', 'e6', 'd4', 'Nf6'],
        oppSharePct: 10,
        reachPct: 8,
        note: 'Leppaðu riddarann með Bg4 og skiptu á f3 — þægileg staða fyrir svart.',
      },
      {
        label: '2.Nf3',
        moves: ['e4', 'c6', 'Nf3', 'd5', 'Nc3', 'Bg4', 'h3', 'Bxf3', 'Qxf3', 'e6'],
        oppSharePct: 8,
        reachPct: 6,
        note: 'Sama góða hugmynd: d5 og Bg4.',
      },
    ],
  },
  {
    id: 'b-sicilian',
    eco: 'B20',
    name: 'Sicilian Defense (gegn 1.e4)',
    color: 'b',
    startLine: ['e4', 'c5'],
    summary: 'Beittasta og vinsælasta vörnin gegn 1.e4 — ójafn baráttuskák þar sem svartur teflir til sigurs.',
    summaryEn: 'A sharp, popular defence to 1.e4 that sets up an unbalanced fight.',
    difficulty: 'Miðstig',
    branches: [
      {
        label: 'Open Sicilian (Najdorf 5...a6)',
        moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be2', 'e5', 'Nb3', 'Be7'],
        oppSharePct: 38,
        reachPct: 28,
        note: 'Najdorf uppsetning: a6 kemur í veg fyrir Bb5/Nb5 og undirbýr e5.',
      },
      {
        label: 'Bowdler Attack (2.Bc4)',
        moves: ['e4', 'c5', 'Bc4', 'e6', 'Nc3', 'a6', 'a4', 'Nc6', 'Nf3', 'Nf6', 'O-O', 'd5'],
        oppSharePct: 22,
        reachPct: 17,
        note: 'Gegn 2.Bc4 er e6 frábært — blokkar biskupinn og undirbýr sterkt d5!',
      },
      {
        label: 'Closed Sicilian (2.Nc3)',
        moves: ['e4', 'c5', 'Nc3', 'Nc6', 'g3', 'g6', 'Bg2', 'Bg7', 'd3', 'd6', 'Nf3', 'Nf6'],
        oppSharePct: 18,
        reachPct: 14,
        note: 'Fianchetto með g6 og Bg7 gefur frábæra stjórn á d4.',
      },
      {
        label: 'Alapin (2.c3)',
        moves: ['e4', 'c5', 'c3', 'Nf6', 'e5', 'Nd5', 'd4', 'cxd4', 'Nf3', 'Nc6', 'cxd4', 'd6'],
        oppSharePct: 12,
        reachPct: 9,
        note: 'Ræðst strax á e4-peðið með 2...Nf6 og grefur undan miðborðinu með d6.',
      },
    ],
  },
  {
    id: 'b-french',
    eco: 'C00',
    name: 'French Defense (gegn 1.e4)',
    color: 'b',
    startLine: ['e4', 'e6'],
    summary: 'Sterk gagnsóknarbyrjun þar sem svartur ræðst strax á d4-peð hvíts með c5 og Nc6.',
    summaryEn: 'A counterattacking defence where Black pressures White’s d4 pawn with c5 and Nc6.',
    difficulty: 'Miðstig',
    branches: [
      {
        label: 'Advance (3.e5)',
        moves: ['e4', 'e6', 'd4', 'd5', 'e5', 'c5', 'c3', 'Nc6', 'Nf3', 'Qb6', 'a3', 'Nh6'],
        oppSharePct: 36,
        reachPct: 28,
        note: 'Ræðst beint á undirstöðu keðjunnar (d4) með c5, Nc6 og Qb6!',
      },
      {
        label: 'Exchange (3.exd5)',
        moves: ['e4', 'e6', 'd4', 'd5', 'exd5', 'exd5', 'Nf3', 'Nf6', 'Bd3', 'Bd6', 'O-O', 'O-O'],
        oppSharePct: 30,
        reachPct: 22,
        note: 'Biskupinn losnar strax — hröð og auðveld þróun.',
      },
      {
        label: 'Classical (3.Nc3)',
        moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'e5', 'Nfd7', 'f4', 'c5', 'Nf3', 'Nc6'],
        oppSharePct: 20,
        reachPct: 15,
        note: 'Hoppaðu til baka á d7 og sprengdu miðborðið með c5.',
      },
      {
        label: 'Tarrasch (3.Nd2)',
        moves: ['e4', 'e6', 'd4', 'd5', 'Nd2', 'c5', 'exd5', 'Qxd5', 'Ngf3', 'cxd4', 'Bc4', 'Qd6'],
        oppSharePct: 10,
        reachPct: 8,
        note: '3...c5 er mjög virkt svar gegn 3.Nd2.',
      },
    ],
  },
  {
    id: 'b-scandinavian',
    eco: 'B01',
    name: 'Scandinavian Defense (gegn 1.e4)',
    color: 'b',
    startLine: ['e4', 'd5'],
    summary: 'Einföld, skýr og bein byrjun — forðast 90% af kenningum hvíts eftir 1.e4.',
    summaryEn: 'A straightforward reply to 1.e4 that immediately challenges the centre with d5.',
    difficulty: 'Byrjandi',
    branches: [
      {
        label: 'Aðallína (3.Nc3 Qa5)',
        moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3', 'c6', 'Bc4', 'Bf5'],
        oppSharePct: 58,
        reachPct: 44,
        note: 'Qa5 heldur drottningunni öruggri, svo c6 (flóttaleið á c7), Bf5 og e6.',
      },
      {
        label: '3.Nf3',
        moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nf3', 'Bg4', 'Be2', 'Nc6', 'd4', 'O-O-O'],
        oppSharePct: 18,
        reachPct: 14,
        note: 'Þróaðu hratt og hrókaðu langt með miklum þrýstingi á d4.',
      },
      {
        label: '2.Nc3',
        moves: ['e4', 'd5', 'Nc3', 'd4', 'Nce2', 'e5', 'Ng3', 'Nf6', 'Bc4', 'Nc6'],
        oppSharePct: 10,
        reachPct: 8,
        note: 'Ýttu áfram 2...d4 og taktu pláss í miðborðinu!',
      },
    ],
  },
  {
    id: 'b-petrov',
    eco: 'C42',
    name: "Petrov's Defense (gegn 1.e4)",
    color: 'b',
    startLine: ['e4', 'e5', 'Nf3', 'Nf6'],
    summary: 'Traust og samhverf gagnsókn á e4 sem forðast Italian, Scotch og Ruy Lopez.',
    summaryEn: 'A solid, symmetrical counterattack on e4 that avoids the Italian, Scotch and Ruy Lopez.',
    difficulty: 'Byrjandi',
    branches: [
      {
        label: 'Aðallína (3.Nxe5 d6!)',
        moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4', 'd4', 'd5', 'Bd3', 'Nc6', 'O-O', 'Be7'],
        oppSharePct: 54,
        reachPct: 40,
        note: 'Mundu: ALLTAF 3...d6 fyrst áður en þú tekur e4 (annars 4.Qe2 vinnur mann!).',
      },
      {
        label: 'Three Knights (3.Nc3)',
        moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nc3', 'Nc6', 'Bb5', 'Bb4', 'O-O', 'O-O', 'd3', 'd6'],
        oppSharePct: 28,
        reachPct: 21,
        note: 'Fjögurra riddara tafl — samhverf og örugg staða.',
      },
      {
        label: 'Steinitz (3.d4)',
        moves: ['e4', 'e5', 'Nf3', 'Nf6', 'd4', 'Nxe4', 'Bd3', 'd5', 'Nxe5', 'Nd7'],
        oppSharePct: 10,
        reachPct: 8,
        note: 'Taktu e4-peðið, studdu riddarann með d5 og skoraðu á e5 með Nd7.',
      },
    ],
  },
  {
    id: 'b-qgd',
    eco: 'D30',
    name: "Queen's Gambit Declined (gegn 1.d4)",
    color: 'b',
    startLine: ['d4', 'd5'],
    summary: 'Tímalaus, ofurtraust vörn gegn 1.d4 — virkar bæði gegn Queen\'s Gambit og London System.',
    summaryEn: 'A classic, solid defence to 1.d4, with a setup that also works against the London System.',
    difficulty: 'Byrjandi',
    branches: [
      {
        label: "Gegn Queen's Gambit (2.c4 e6)",
        moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'Nbd7'],
        oppSharePct: 36,
        reachPct: 28,
        note: 'Klassísk vörn: hrókaðu fljótt, Nbd7 og undirbúðu svo ...c5.',
      },
      {
        label: 'Gegn London (2.Bf4)',
        moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6', 'Nd2', 'e6', 'Ngf3', 'Bd6'],
        oppSharePct: 28,
        reachPct: 22,
        note: 'Ræðst á miðborð Londons með c5, Nc6 og Bd6 til að skipta út sterka biskupnum.',
      },
      {
        label: '2.Nf3',
        moves: ['d4', 'd5', 'Nf3', 'Nf6', 'c4', 'e6', 'Nc3', 'Be7', 'Bf4', 'O-O'],
        oppSharePct: 20,
        reachPct: 16,
        note: 'Sama trausta kerfið — Nf6, e6, Be7 og O-O.',
      },
    ],
  },
  {
    id: 'b-kid',
    eco: 'E60',
    name: "King's Indian Defense (gegn 1.d4)",
    color: 'b',
    startLine: ['d4', 'Nf6'],
    summary: 'Kvik sóknarvörn þar sem svartur hrókar snemma með Bg7 og ræðst svo á kóngsvæng hvíts með e5/f5.',
    summaryEn: 'A dynamic defence: develop the bishop to g7, castle early and counter with e5 or f5.',
    difficulty: 'Miðstig',
    branches: [
      {
        label: 'Aðallína (2.c4 g6 3.Nc3)',
        moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O', 'Be2', 'e5'],
        oppSharePct: 44,
        reachPct: 34,
        note: 'Hrókaðu áður en þú slærð til baka í miðborðinu með 6...e5!',
      },
      {
        label: 'Gegn London (2.Bf4)',
        moves: ['d4', 'Nf6', 'Bf4', 'g6', 'e3', 'Bg7', 'Nf3', 'O-O', 'Be2', 'd6', 'O-O', 'Nbd7'],
        oppSharePct: 26,
        reachPct: 20,
        note: 'Byggðu kóngsvængsvörnina og undirbúðu ...e5 með Nbd7 og Re8.',
      },
      {
        label: '2.Nf3',
        moves: ['d4', 'Nf6', 'Nf3', 'g6', 'c4', 'Bg7', 'Nc3', 'O-O', 'e4', 'd6'],
        oppSharePct: 20,
        reachPct: 15,
        note: 'Sama uppsetning: g6, Bg7, O-O, d6 og e5.',
      },
    ],
  },
  {
    id: 'b-slav',
    eco: 'D10',
    name: 'Slav Defense (gegn 1.d4 c4)',
    color: 'b',
    startLine: ['d4', 'd5', 'c4', 'c6'],
    summary: 'Stöðug vörn sem styður d5 með c6 svo c8-biskupinn lokist ekki inni (öfugt við QGD).',
    summaryEn: 'A solid defence that supports d5 with c6 while keeping the c8 bishop free to develop.',
    difficulty: 'Byrjandi',
    branches: [
      {
        label: 'Aðallína (3.Nf3)',
        moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6', 'Bxc4', 'Bb4'],
        oppSharePct: 44,
        reachPct: 32,
        note: 'Dreptu á c4, komdu biskupnum út á f5 og þróaðu Bb4 áður en þú hrókar.',
      },
      {
        label: '3.Nc3',
        moves: ['d4', 'd5', 'c4', 'c6', 'Nc3', 'Nf6', 'Nf3', 'dxc4', 'a4', 'Bf5', 'e3', 'e6'],
        oppSharePct: 32,
        reachPct: 24,
        note: 'Skiptir yfir í sömu aðallínu með Bf5 og e6.',
      },
      {
        label: 'Exchange Slav (3.cxd5)',
        moves: ['d4', 'd5', 'c4', 'c6', 'cxd5', 'cxd5', 'Nc3', 'Nf6', 'Bf4', 'Nc6', 'e3', 'Bf5'],
        oppSharePct: 20,
        reachPct: 15,
        note: 'Jöfn og þægileg staða — þróaðu Nf6, Nc6 og Bf5.',
      },
    ],
  },
];

/**
 * Adds a catalog opening's built-in practical starter lines into the repertoire
 * (works 100% offline / without a Lichess token!).
 */
export function applyCatalogStarterLines(
  item: OpeningCatalogItem,
  repertoire: RepertoireStore,
  overwriteExisting = false,
): { added: number; updated: number; totalInRepertoire: number } {
  const repMap = item.color === 'w' ? repertoire.white : repertoire.black;
  let added = 0;
  let updated = 0;

  for (const branch of item.branches) {
    const chess = new Chess();
    const line: string[] = [];

    for (let ply = 0; ply < branch.moves.length; ply++) {
      const san = branch.moves[ply];
      const fen = chess.fen();
      const turn = chess.turn() as SideColor;
      const posKey = toPosKey(fen);

      let mv;
      try {
        mv = chess.move(san);
      } catch {
        break;
      }
      if (!mv) break;

      if (turn === item.color) {
        const existing = repMap[posKey];
        const isRootMove = ply < item.startLine.length;
        const reach = isRootMove ? 100 : branch.reachPct;
        const oppShare = isRootMove ? undefined : branch.oppSharePct;

        if (!existing || overwriteExisting) {
          repMap[posKey] = {
            posKey,
            fen,
            color: item.color,
            moveSan: mv.san,
            moveUci: `${mv.from}${mv.to}${mv.promotion ?? ''}`,
            line: [...line],
            openingName: `${item.eco} ${item.name} — ${branch.label}`,
            note: branch.note,
            source: 'catalog',
            weight: Math.max(2, Math.round(reach)),
            oppMoveSharePct: oppShare,
            reachPct: reach,
            statsSource: 'lichess',
            addedAt: Date.now(),
          };
          if (existing) updated += 1;
          else added += 1;
        } else {
          // Boost reach if another branch also passes through this position
          if (existing.reachPct === undefined || reach > existing.reachPct) {
            existing.reachPct = reach;
          }
        }
      }

      line.push(mv.san);
    }
  }

  return {
    added,
    updated,
    totalInRepertoire: Object.keys(repMap).length,
  };
}
