import type { MiniGameId } from './miniGames';

export type KidsVariantId = 'standard' | 'pawns' | 'knights';

export interface KidsVariant {
  id: KidsVariantId;
  emoji: string;
  nameIs: string;
  nameEn: string;
  descIs: string;
  descEn: string;
  fen: string;
  /** Kingless mini game with its own rules (not played with chess.js) */
  mini?: MiniGameId;
}

export const KIDS_VARIANTS: KidsVariant[] = [
  {
    id: 'standard',
    emoji: '♟️',
    nameIs: 'Venjuleg skák',
    nameEn: 'Normal chess',
    descIs: 'Allir mennirnir á sínum stað.',
    descEn: 'All the pieces on their usual squares.',
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  },
  {
    id: 'pawns',
    emoji: '🏃',
    nameIs: 'Peðaskák',
    nameEn: 'Pawn chess',
    descIs: 'Bara peð, engir kóngar. Sá sem kemur peði fyrst alla leið upp vinnur!',
    descEn: 'Only pawns, no kings. The first to get a pawn all the way up wins!',
    fen: '',
    mini: 'pawns',
  },
  {
    id: 'knights',
    emoji: '🐴',
    nameIs: 'Riddaraskák',
    nameEn: 'Knight chess',
    descIs: 'Hvor á fjóra riddara og ekkert annað. Taktu alla riddara andstæðingsins!',
    descEn: 'Each side has four knights and nothing else. Capture all of your opponent’s knights!',
    fen: '',
    mini: 'knights',
  },
];

export function getKidsVariant(id: KidsVariantId): KidsVariant {
  return KIDS_VARIANTS.find((v) => v.id === id) ?? KIDS_VARIANTS[0];
}
