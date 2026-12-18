import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type { Key } from 'chessground/types';

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export function pieceNameDefiniteIs(type: PieceSymbol): string {
  switch (type) {
    case 'q':
      return 'drottningin';
    case 'r':
      return 'hrókurinn';
    case 'b':
      return 'biskupinn';
    case 'n':
      return 'riddarinn';
    case 'k':
      return 'kóngurinn';
    case 'p':
      return 'peðið';
  }
}

export function pieceNameCapDefiniteIs(type: PieceSymbol): string {
  const s = pieceNameDefiniteIs(type);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function pieceNameAccusativeDefiniteIs(type: PieceSymbol): string {
  switch (type) {
    case 'q':
      return 'drottninguna';
    case 'r':
      return 'hrókinn';
    case 'b':
      return 'biskupinn';
    case 'n':
      return 'riddarann';
    case 'k':
      return 'kónginn';
    case 'p':
      return 'peðið';
  }
}

export function pieceNameDativeDefiniteIs(type: PieceSymbol): string {
  switch (type) {
    case 'q':
      return 'drottningunni';
    case 'r':
      return 'hróknum';
    case 'b':
      return 'biskupnum';
    case 'n':
      return 'riddaranum';
    case 'k':
      return 'kóngnum';
    case 'p':
      return 'peðinu';
  }
}

export function piecePossessiveNomIs(type: PieceSymbol): string {
  if (type === 'q') return 'drottningin þín';
  if (type === 'p') return 'peðið þitt';
  return `${pieceNameDefiniteIs(type)} þinn`;
}

export function piecePossessiveCapNomIs(type: PieceSymbol): string {
  const s = piecePossessiveNomIs(type);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function piecePossessiveAccIs(type: PieceSymbol): string {
  if (type === 'q') return 'drottninguna þína';
  if (type === 'p') return 'peðið þitt';
  return `${pieceNameAccusativeDefiniteIs(type)} þinn`;
}

export function piecePronounDatIs(type: PieceSymbol): string {
  if (type === 'q') return 'henni';
  if (type === 'p') return 'því';
  return 'honum';
}

export function findOpponentMateIn1(fenAfterMove: string): { from: Key; to: Key } | null {
  const chess = new Chess(fenAfterMove);
  const replies = chess.moves({ verbose: true });
  for (const m of replies) {
    const test = new Chess(fenAfterMove);
    test.move(m);
    if (test.isCheckmate()) {
      return { from: m.from as Key, to: m.to as Key };
    }
  }
  return null;
}

export function hasOpponentMateIn1(fenAfterMove: string): boolean {
  return findOpponentMateIn1(fenAfterMove) !== null;
}

export function pieceNameEn(type: PieceSymbol): string {
  switch (type) {
    case 'q':
      return 'queen';
    case 'r':
      return 'rook';
    case 'b':
      return 'bishop';
    case 'n':
      return 'knight';
    case 'k':
      return 'king';
    case 'p':
      return 'pawn';
  }
}

export function pieceEmoji(type: PieceSymbol): string {
  switch (type) {
    case 'q':
      return '♕';
    case 'r':
      return '♖';
    case 'b':
      return '♗';
    case 'n':
      return '♘';
    case 'k':
      return '♔';
    case 'p':
      return '♙';
  }
}

/**
 * Returns all opponent moves (after White's move) that can capture the square `targetSquare`.
 */
export function findBlackCapturersOfSquare(
  chessAfterWhiteMove: Chess,
  targetSquare: Square,
): Array<{ from: Key; to: Key; piece: PieceSymbol }> {
  const replies = chessAfterWhiteMove.moves({ verbose: true });
  return replies
    .filter((m) => m.to === targetSquare && Boolean(m.captured))
    .map((m) => ({
      from: m.from as Key,
      to: m.to as Key,
      piece: m.piece,
    }));
}

/**
 * Finds the best (highest-value) black capture available right now if it were Black's turn,
 * or returns all black pieces currently attacking a specific White piece square.
 */
export function findBlackAttackersInPosition(
  fen: string,
  targetSquare: Square,
): Array<{ from: Key; piece: PieceSymbol }> {
  // Flip turn to Black cleanly to inspect legal black captures on targetSquare
  const parts = fen.split(' ');
  const blackTurnFen = `${parts[0]} b ${parts[2] ?? '-'} - 0 1`;
  try {
    const test = new Chess(blackTurnFen);
    return test
      .moves({ verbose: true })
      .filter((m) => m.to === targetSquare)
      .map((m) => ({ from: m.from as Key, piece: m.piece }));
  } catch {
    return [];
  }
}

/**
 * Returns true if capturing `to` from `from` wins a completely undefended Black piece
 * (no legal Black recapture on `to`), or cleanly wins material (e.g. pawn/knight takes Rook/Queen).
 */
export function isFreeCaptureMove(
  fen: string,
  from: Square,
  to: Square,
): {
  isCapture: boolean;
  isFree: boolean;
  capturedPiece?: PieceSymbol;
  recapturer?: { from: Key; piece: PieceSymbol };
  allowsMate?: { from: Key; to: Key };
} {
  const chess = new Chess(fen);
  const move = chess.move({ from, to, promotion: 'q' });
  if (!move) return { isCapture: false, isFree: false };
  if (!move.captured) return { isCapture: false, isFree: false };

  const mateReply = findOpponentMateIn1(chess.fen());
  if (mateReply) {
    return {
      isCapture: true,
      isFree: false,
      capturedPiece: move.captured,
      allowsMate: mateReply,
    };
  }

  const recapturers = findBlackCapturersOfSquare(chess, to);
  if (recapturers.length === 0) {
    return {
      isCapture: true,
      isFree: true,
      capturedPiece: move.captured,
    };
  }

  // Also allow winning a clearly much more valuable piece (e.g. taking Queen with Knight/Bishop/Rook)
  const gained = PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
  if (gained >= 2) {
    return {
      isCapture: true,
      isFree: true,
      capturedPiece: move.captured,
    };
  }

  return {
    isCapture: true,
    isFree: false,
    capturedPiece: move.captured,
    recapturer: { from: recapturers[0].from, piece: recapturers[0].piece },
  };
}
