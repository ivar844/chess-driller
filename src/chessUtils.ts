import { Chess } from 'chess.js';
import type { Key } from 'chessground/types';
import type { SideColor } from '../shared/types';

export function toPosKey(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

export function getLegalDests(chess: Chess): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>();
  const moves = chess.moves({ verbose: true });
  for (const m of moves) {
    const from = m.from as Key;
    const to = m.to as Key;
    const list = dests.get(from);
    if (list) list.push(to);
    else dests.set(from, [to]);
  }
  return dests;
}

export function formatLine(moves: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < moves.length; i++) {
    if (i % 2 === 0) {
      parts.push(`${Math.floor(i / 2) + 1}. ${moves[i]}`);
    } else {
      parts.push(moves[i]);
    }
  }
  return parts.join(' ');
}

export function sideLabel(color: SideColor): string {
  return color === 'w' ? 'Hvítt' : 'Svart';
}

export function cleanOpeningName(raw: string): string {
  return (raw || 'Byrjun')
    .replace(/^[A-E]\d{2}\s+/, '')
    .replace(/\.\.\..*$/, '')
    .trim();
}

const OPENING_FAMILIES: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /^Caro[\s-]Kann/i, label: 'Caro-Kann' },
  { pattern: /^(Italian|Giuoco Piano)/i, label: 'Italian / Giuoco Piano' },
  { pattern: /^Sicilian/i, label: 'Sicilian' },
  { pattern: /^French/i, label: 'French' },
  { pattern: /^Scandinavian/i, label: 'Scandinavian' },
  { pattern: /^Petrov/i, label: "Petrov's Defense" },
  { pattern: /^Ponziani/i, label: 'Ponziani' },
  { pattern: /^Englund/i, label: 'Englund Gambit' },
  { pattern: /^Ruy Lopez/i, label: 'Ruy Lopez' },
  { pattern: /^Scotch/i, label: 'Scotch' },
  { pattern: /^Vienna/i, label: 'Vienna' },
  { pattern: /^(Pirc|Modern)/i, label: 'Pirc / Modern' },
  { pattern: /^Alekhine/i, label: "Alekhine's Defense" },
  { pattern: /^Philidor/i, label: 'Philidor' },
  { pattern: /^London/i, label: 'London System' },
  { pattern: /^(Queens Pawn|Queen's Pawn|Queens Gambit|Queen's Gambit|Slav)/i, label: "Queen's Pawn / Slav" },
  { pattern: /^English/i, label: 'English Opening' },
  { pattern: /^Kings Indian/i, label: "King's Indian" },
  { pattern: /^Reti/i, label: 'Réti Opening' },
  { pattern: /^(Kings Pawn|King's Pawn)/i, label: "King's Pawn (1.e4)" },
];

export function getOpeningFamily(rawName: string, line?: string[]): string {
  const cleaned = cleanOpeningName(rawName);
  for (const fam of OPENING_FAMILIES) {
    if (fam.pattern.test(cleaned)) {
      return fam.label;
    }
  }
  if (cleaned === 'Byrjun' || cleaned === 'Upphafsstaða' || cleaned === 'Óþekkt byrjun') {
    if (line && line.length >= 2) {
      if (line[0] === 'e4' && line[1] === 'c6') return 'Caro-Kann';
      if (line[0] === 'e4' && line[1] === 'c5') return 'Sicilian';
      if (line[0] === 'e4' && line[1] === 'e6') return 'French';
      if (line[0] === 'e4' && line[1] === 'd5') return 'Scandinavian';
      if (line[0] === 'd4' && line[1] === 'e5') return 'Englund Gambit';
    }
    return 'Upphafsleikir';
  }
  return cleaned.split(' ').slice(0, 2).join(' ');
}

export function getOpeningVariation(rawName: string): string {
  const cleaned = cleanOpeningName(rawName);
  const stripped = cleaned
    .replace(/^(Caro[\s-]Kann Defense|Sicilian Defense|French Defense|Scandinavian Defense|Petrovs Defense|Giuoco Piano Game|Italian Game|Ponziani Opening|Englund Gambit|Queens Pawn Opening|English Opening|Kings Indian Attack|Alekhines Defense|Pirc Defense|Modern Defense)\s*/i, '')
    .trim();
  return stripped || 'Aðallína';
}

export function formatRelativeDue(dueAt: number | undefined, language: 'is' | 'en' = 'is', now = Date.now()): string {
  if (!dueAt) return language === 'en' ? 'New position' : 'Ný staða';
  const diffMs = dueAt - now;
  if (diffMs <= 0) return language === 'en' ? 'Ready now' : 'Tilbúið núna';
  if (diffMs < 60_000) return language === 'en' ? 'in less than a minute' : 'eftir innan við mínútu';
  const minutes = Math.ceil(diffMs / 60_000);
  const formatter = new Intl.RelativeTimeFormat(language, { style: 'short' });
  if (minutes < 60) return formatter.format(minutes, 'minute');
  const hours = Math.ceil(minutes / 60);
  if (hours < 24) return formatter.format(hours, 'hour');
  return formatter.format(Math.ceil(hours / 24), 'day');
}

export function formatTimeAgo(ts: number | null, language: 'is' | 'en' = 'is'): string {
  if (!ts) return language === 'en' ? 'Never synced' : 'Aldrei samstillt';
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return language === 'en' ? 'Just now' : 'Rétt í þessu';
  const formatter = new Intl.RelativeTimeFormat(language, { style: 'short' });
  if (mins < 60) return formatter.format(-mins, 'minute');
  const hours = Math.round(mins / 60);
  if (hours < 24) return formatter.format(-hours, 'hour');
  return formatter.format(-Math.round(hours / 24), 'day');
}

let audioCtx: AudioContext | null = null;
function getAudio(): AudioContext | null {
  try {
    if (!audioCtx) {
      audioCtx = new AudioContext();
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function playTone(kind: 'move' | 'correct' | 'wrong', muted = false): void {
  if (muted) return;
  const ctx = getAudio();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (kind === 'move') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.05);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.start(now);
    osc.stop(now + 0.065);
  } else if (kind === 'correct') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.setValueAtTime(659.25, now + 0.07);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.23);
  } else {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.linearRampToValueAtTime(130, now + 0.16);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.start(now);
    osc.stop(now + 0.19);
  }
}
