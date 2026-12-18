import { Chess } from 'chess.js';
import type {
  AutoBuildRequest,
  AutoBuildResult,
  EngineCandidate,
  PositionAnalysis,
  RepertoireEntry,
  RepertoireStore,
  Settings,
  SideColor,
} from '../../shared/types';
import {
  loadEvalCache,
  loadExplorerCache,
  saveEvalCache,
  saveExplorerCache,
  type CachedCloudEval,
  type CachedLichessExplorer,
} from './storage';
import { getPositionStats, toPosKey, type GameTreeIndex } from './tree';

let evalCacheMem: Record<string, CachedCloudEval> | null = null;
let explorerCacheMem: Record<string, CachedLichessExplorer> | null = null;

async function getEvalCache(): Promise<Record<string, CachedCloudEval>> {
  if (!evalCacheMem) {
    evalCacheMem = await loadEvalCache();
  }
  return evalCacheMem;
}

async function getExplorerCache(): Promise<Record<string, CachedLichessExplorer>> {
  if (!explorerCacheMem) {
    explorerCacheMem = await loadExplorerCache();
  }
  return explorerCacheMem;
}

function formatEvalText(cp: number | undefined, mate: number | undefined, turn: SideColor): string {
  if (mate !== undefined) {
    const whiteMate = turn === 'w' ? mate : -mate;
    return whiteMate > 0 ? `#${whiteMate}` : `-#${Math.abs(whiteMate)}`;
  }
  if (cp === undefined) return '0.0';
  const whiteCp = turn === 'w' ? cp : -cp;
  const val = (whiteCp / 100).toFixed(2);
  return whiteCp >= 0 ? `+${val}` : val;
}

function uciLineToSan(
  fen: string,
  uciMovesStr: string,
  maxMoves = 6,
): { firstSan: string; firstUci: string; pvSan: string[] } | null {
  const chess = new Chess(fen);
  const ucis = uciMovesStr.trim().split(/\s+/).slice(0, maxMoves);
  if (ucis.length === 0) return null;

  const pvSan: string[] = [];
  let firstSan = '';
  let firstUci = ucis[0];

  for (let i = 0; i < ucis.length; i++) {
    const uci = ucis[i];
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const promotion = uci.length > 4 ? uci[4] : undefined;
    try {
      const mv = chess.move({ from, to, promotion });
      if (!mv) break;
      if (i === 0) {
        firstSan = mv.san;
        firstUci = uci;
      }
      pvSan.push(mv.san);
    } catch {
      break;
    }
  }

  if (!firstSan) return null;
  return { firstSan, firstUci, pvSan };
}

function naturalOpeningBonus(san: string, plyCount: number): number {
  if (san === 'O-O') return 14;
  if (san === 'O-O-O') return 6;
  if (plyCount <= 12) {
    if (/^[NB][cdef][3456]$/.test(san)) return 8;
    if (/^[cde][456]$/.test(san)) return 6;
    if (/^[ahg][45]$/.test(san)) return -8;
  }
  return 0;
}

export async function fetchCloudEval(fen: string): Promise<CachedCloudEval> {
  const posKey = toPosKey(fen);
  const cache = await getEvalCache();
  const cached = cache[posKey];
  if (cached) {
    return cached;
  }

  const url = `https://lichess.org/api/cloud-eval?fen=${encodeURIComponent(fen)}&multiPv=5`;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.status === 404) {
      const entry: CachedCloudEval = { fetchedAt: Date.now(), available: false, pvs: [] };
      cache[posKey] = entry;
      void saveEvalCache(cache);
      return entry;
    }
    if (!res.ok) {
      return { fetchedAt: Date.now(), available: false, pvs: [] };
    }
    const data = (await res.json()) as {
      depth?: number;
      pvs?: Array<{ moves: string; cp?: number; mate?: number }>;
    };
    const entry: CachedCloudEval = {
      fetchedAt: Date.now(),
      available: true,
      depth: data.depth,
      pvs: data.pvs ?? [],
    };
    cache[posKey] = entry;
    void saveEvalCache(cache);
    return entry;
  } catch {
    return { fetchedAt: Date.now(), available: false, pvs: [] };
  }
}

export async function fetchLichessExplorer(
  fen: string,
  settings: Settings,
): Promise<{ status: 'ok' | 'no-token' | 'error'; moves: CachedLichessExplorer['moves'] }> {
  const token = settings.lichessToken.trim();
  if (!token) {
    return { status: 'no-token', moves: [] };
  }

  const ratingsStr = (
    settings.lichessRatings.length > 0 ? settings.lichessRatings : [1200, 1400, 1600]
  ).join(',');
  const cacheKey = `${toPosKey(fen)}|${ratingsStr}`;
  const cache = await getExplorerCache();
  const cached = cache[cacheKey];
  if (cached) {
    return { status: 'ok', moves: cached.moves };
  }

  const url =
    `https://explorer.lichess.ovh/lichess?variant=standard&speeds=blitz,rapid&ratings=${ratingsStr}` +
    `&fen=${encodeURIComponent(fen)}`;

  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      return { status: 'error', moves: [] };
    }
    const data = (await res.json()) as {
      moves?: Array<{ uci: string; san: string; white: number; draws: number; black: number }>;
    };
    const moves = data.moves ?? [];
    cache[cacheKey] = { fetchedAt: Date.now(), moves };
    void saveExplorerCache(cache);
    return { status: 'ok', moves };
  } catch {
    return { status: 'error', moves: [] };
  }
}

export async function analyzePosition(
  fen: string,
  userColor: SideColor,
  index: GameTreeIndex,
  settings: Settings,
  plyHint = 6,
): Promise<PositionAnalysis> {
  const posKey = toPosKey(fen);
  const turn = fen.split(' ')[1] as SideColor;

  const [cloudEval, explorer] = await Promise.all([
    fetchCloudEval(fen),
    fetchLichessExplorer(fen, settings),
  ]);

  const myPosStats = getPositionStats(index, userColor, posKey);
  const myMoveMap = new Map(myPosStats?.moves.map((m) => [m.san, m]) ?? []);

  const lichessMoves = explorer.moves.slice(0, 10).map((m) => {
    const total = m.white + m.draws + m.black;
    const whitePct = total > 0 ? Math.round((m.white / total) * 100) : 0;
    const drawPct = total > 0 ? Math.round((m.draws / total) * 100) : 0;
    const blackPct = total > 0 ? Math.max(0, 100 - whitePct - drawPct) : 0;
    const scoreForTurnPct =
      total > 0
        ? Math.round(
            (((turn === 'w' ? m.white : m.black) + 0.5 * m.draws) / total) * 100,
          )
        : 50;
    return {
      san: m.san,
      uci: m.uci,
      games: total,
      whitePct,
      drawPct,
      blackPct,
      scoreForTurnPct,
    };
  });
  const lichessMap = new Map(lichessMoves.map((m) => [m.san, m]));
  const totalLichessGames = lichessMoves.reduce((acc, m) => acc + m.games, 0);

  const rawCandidates: Array<{
    san: string;
    uci: string;
    pvSan: string[];
    cp?: number;
    mate?: number;
    turnScoreCp: number;
  }> = [];

  for (const pv of cloudEval.pvs) {
    const parsed = uciLineToSan(fen, pv.moves, 6);
    if (!parsed) continue;
    const turnCp = pv.cp !== undefined ? (turn === 'w' ? pv.cp : -pv.cp) : undefined;
    const turnMate = pv.mate !== undefined ? (turn === 'w' ? pv.mate : -pv.mate) : undefined;
    const turnScoreCp =
      turnMate !== undefined
        ? turnMate > 0
          ? 10000 - turnMate
          : -10000 - turnMate
        : turnCp ?? 0;

    rawCandidates.push({
      san: parsed.firstSan,
      uci: parsed.firstUci,
      pvSan: parsed.pvSan,
      cp: turnCp,
      mate: turnMate,
      turnScoreCp,
    });
  }

  rawCandidates.sort((a, b) => b.turnScoreCp - a.turnScoreCp);
  const bestScoreCp = rawCandidates[0]?.turnScoreCp ?? 0;

  let bestHumanIdx = 0;
  let bestHumanValue = -Infinity;
  const reasons: string[] = [];

  rawCandidates.forEach((cand, idx) => {
    const gap = bestScoreCp - cand.turnScoreCp;
    const isSound = gap <= 40 || (gap <= 60 && cand.turnScoreCp >= -25);

    const myMove = myMoveMap.get(cand.san);
    const lichessMove = lichessMap.get(cand.san);

    let humanVal = cand.turnScoreCp * 0.7;
    const reasonParts: string[] = [];

    if (!isSound) {
      humanVal -= 500;
    } else {
      if (lichessMove && totalLichessGames > 50) {
        const share = lichessMove.games / totalLichessGames;
        humanVal += share * 35;
        humanVal += (lichessMove.scoreForTurnPct - 50) * 1.4;
        if (share >= 0.25) {
          reasonParts.push(
            `vinsæll á þínu leveli (${Math.round(share * 100)}%, ${lichessMove.scoreForTurnPct}% árangur)`,
          );
        }
      }

      if (myMove && myMove.games >= 3) {
        humanVal += Math.min(20, myMove.games * 1.5);
        humanVal += (myMove.scorePct - 50) * 0.8;
        if (myMove.scorePct >= 55) {
          reasonParts.push(`þú skorar ${myMove.scorePct}% í ${myMove.games} skákum`);
        } else {
          reasonParts.push(`þú þekkir þennan leik (${myMove.games} skákir)`);
        }
      }

      const natBonus = naturalOpeningBonus(cand.san, plyHint);
      humanVal += natBonus;
      if (natBonus >= 8 && reasonParts.length === 0) {
        reasonParts.push('eðlilegur og þægilegur þróunarleikur');
      }
    }

    if (reasonParts.length === 0) {
      reasonParts.push(
        idx === 0 ? 'sterkasti leikur vélarinnar' : 'traustur valkostur innan 0.4 frá besta',
      );
    }
    reasons[idx] = reasonParts.join(' · ');

    if (isSound && humanVal > bestHumanValue) {
      bestHumanValue = humanVal;
      bestHumanIdx = idx;
    }
  });

  const candidates: EngineCandidate[] = rawCandidates.map((cand, idx) => {
    const myMove = myMoveMap.get(cand.san);
    const lichessMove = lichessMap.get(cand.san);
    return {
      san: cand.san,
      uci: cand.uci,
      pvSan: cand.pvSan,
      cp: cand.cp,
      mate: cand.mate,
      evalText: formatEvalText(cand.cp, cand.mate, turn),
      isBest: idx === 0,
      isHumanPick: idx === bestHumanIdx,
      humanReason: idx === bestHumanIdx ? reasons[idx] : undefined,
      myGames: myMove?.games,
      myScorePct: myMove?.scorePct,
      lichessGames: lichessMove?.games,
      lichessScorePct: lichessMove?.scoreForTurnPct,
    };
  });

  return {
    posKey,
    fen,
    turn,
    depth: cloudEval.depth,
    cloudEvalAvailable: cloudEval.available,
    candidates,
    lichessMoves,
    lichessStatus: explorer.status,
  };
}

export async function autoBuildRepertoire(
  req: AutoBuildRequest,
  index: GameTreeIndex,
  repertoire: RepertoireStore,
  settings: Settings,
  onProgress?: (status: string) => void,
): Promise<AutoBuildResult> {
  const repMap = req.color === 'w' ? repertoire.white : repertoire.black;
  const maxEntries = 80;

  interface QueueNode {
    fen: string;
    line: string[];
    ply: number;
    weight: number;
  }

  const startChess = new Chess();
  const initialLine: string[] = [];
  if (req.startLine && req.startLine.length > 0) {
    for (const san of req.startLine) {
      try {
        const mv = startChess.move(san);
        if (!mv) break;
        initialLine.push(mv.san);
      } catch {
        break;
      }
    }
  }
  const rootFen = startChess.fen();
  const rootStats = getPositionStats(index, req.color, toPosKey(rootFen));

  const queue: QueueNode[] = [
    {
      fen: rootFen,
      line: initialLine,
      ply: initialLine.length,
      weight: rootStats?.total ?? 1,
    },
  ];
  const visited = new Set<string>();

  let added = 0;
  let updated = 0;
  let skipped = 0;
  let processedEntries = 0;

  while (queue.length > 0 && processedEntries < maxEntries) {
    queue.sort((a, b) => b.weight - a.weight);
    const node = queue.shift()!;
    if (node.ply > req.maxPly) continue;

    const posKey = toPosKey(node.fen);
    if (visited.has(posKey)) continue;
    visited.add(posKey);

    const turn = node.fen.split(' ')[1] as SideColor;
    const posStats = getPositionStats(index, req.color, posKey);

    if (turn !== req.color) {
      if (!posStats) continue;
      const oppMoves = posStats.moves.filter(
        (m) =>
          m.games >= req.minGames ||
          (node.ply <= 1 && m.games >= Math.max(2, Math.floor(req.minGames / 2))),
      );

      for (const mv of oppMoves) {
        const nextChess = new Chess(node.fen);
        try {
          const played = nextChess.move(mv.san);
          if (!played) continue;
          queue.push({
            fen: nextChess.fen(),
            line: [...node.line, played.san],
            ply: node.ply + 1,
            weight: mv.games,
          });
        } catch {
          // ignore
        }
      }
      continue;
    }

    const existing = repMap[posKey];
    let chosenSan = '';
    let chosenUci = '';
    let evalCp: number | undefined;
    let note = '';
    let altMoves: string[] | undefined;

    if (existing && !req.overwriteExisting) {
      existing.weight = Math.max(existing.weight, node.weight);
      chosenSan = existing.moveSan;
      skipped += 1;
    } else {
      onProgress?.(
        `Smíða ${req.color === 'w' ? 'hvítt' : 'svart'} repertoire (${processedEntries + 1} stöður)...`,
      );
      const openingName = posStats?.openingName ?? (node.ply === 0 ? 'Upphafsstaða' : 'Byrjun');

      if (req.style === 'played') {
        const topPlayed = posStats?.moves[0];
        if (!topPlayed) {
          skipped += 1;
          continue;
        }
        chosenSan = topPlayed.san;
        chosenUci = topPlayed.uci;
        note = `Þinn algengasti leikur (${topPlayed.games} skákir · ${topPlayed.scorePct}% árangur)`;
      } else if (
        node.ply <= 1 &&
        posStats &&
        posStats.moves[0] &&
        posStats.moves[0].games >= posStats.total * 0.5
      ) {
        const analysis = await analyzePosition(node.fen, req.color, index, settings, node.ply);
        const topPlayed = posStats.moves[0];
        const matchingCand = analysis.candidates.find((c) => c.san === topPlayed.san);
        chosenSan = topPlayed.san;
        chosenUci = topPlayed.uci;
        evalCp = matchingCand?.cp;
        note = `Þín aðalbyrjun (${topPlayed.games} skákir · ${topPlayed.scorePct}% árangur)`;
      } else {
        const analysis = await analyzePosition(node.fen, req.color, index, settings, node.ply);
        const picked =
          req.style === 'human'
            ? analysis.candidates.find((c) => c.isHumanPick) ?? analysis.candidates[0]
            : analysis.candidates[0];

        if (picked) {
          chosenSan = picked.san;
          chosenUci = picked.uci;
          evalCp = picked.cp;
          const bestCp = analysis.candidates[0]?.cp ?? 0;
          const alts = analysis.candidates
            .filter((c) => c.san !== picked.san && c.cp !== undefined && bestCp - c.cp <= 35)
            .map((c) => c.san);
          if (alts.length > 0) altMoves = alts;

          note =
            req.style === 'human'
              ? `Hagnýtur (${picked.evalText}): ${picked.humanReason ?? 'traustur leikur'}`
              : `Stockfish best (${picked.evalText}, dýpt ${analysis.depth ?? '?'})`;
        } else if (posStats?.moves[0]) {
          chosenSan = posStats.moves[0].san;
          chosenUci = posStats.moves[0].uci;
          note = `Úr skákunum þínum (${posStats.moves[0].games} skákir · ${posStats.moves[0].scorePct}%)`;
        } else {
          skipped += 1;
          continue;
        }

        await new Promise((r) => setTimeout(r, 60));
      }

      const entry: RepertoireEntry = {
        posKey,
        fen: node.fen,
        color: req.color,
        moveSan: chosenSan,
        moveUci: chosenUci,
        altMoves,
        line: node.line,
        openingName,
        note,
        source: req.style,
        evalCp,
        weight: node.weight,
        addedAt: Date.now(),
      };

      if (existing) {
        updated += 1;
      } else {
        added += 1;
      }
      repMap[posKey] = entry;
      processedEntries += 1;
    }

    if (chosenSan) {
      const nextChess = new Chess(node.fen);
      try {
        const played = nextChess.move(chosenSan);
        if (played) {
          queue.push({
            fen: nextChess.fen(),
            line: [...node.line, played.san],
            ply: node.ply + 1,
            weight: node.weight,
          });
        }
      } catch {
        // ignore
      }
    }
  }

  return {
    added,
    updated,
    skipped,
    totalInRepertoire: Object.keys(repMap).length,
  };
}

export function importPgnToRepertoire(
  pgnText: string,
  color: SideColor,
  repertoire: RepertoireStore,
  index: GameTreeIndex,
): { imported: number } {
  const repMap = color === 'w' ? repertoire.white : repertoire.black;
  const chunks = pgnText
    .split(/\n(?=\[Event\s)/g)
    .map((c) => c.trim())
    .filter(Boolean);

  let imported = 0;

  for (const chunk of chunks) {
    const chess = new Chess();
    try {
      chess.loadPgn(chunk);
    } catch {
      continue;
    }
    const history = chess.history({ verbose: true });
    const replay = new Chess();
    const line: string[] = [];

    for (const mv of history.slice(0, 24)) {
      const fen = replay.fen();
      const turn = replay.turn() as SideColor;
      const posKey = toPosKey(fen);

      if (turn === color) {
        const stats = getPositionStats(index, color, posKey);
        repMap[posKey] = {
          posKey,
          fen,
          color,
          moveSan: mv.san,
          moveUci: `${mv.from}${mv.to}${mv.promotion ?? ''}`,
          line: [...line],
          openingName: stats?.openingName ?? 'Innflutt úr PGN',
          note: 'Innflutt úr PGN',
          source: 'pgn',
          weight: Math.max(1, stats?.total ?? 1),
          addedAt: Date.now(),
        };
        imported += 1;
      }

      replay.move(mv.san);
      line.push(mv.san);
    }
  }

  return { imported };
}

export function exportRepertoireToPgn(color: SideColor, repertoire: RepertoireStore): string {
  const entries = Object.values(color === 'w' ? repertoire.white : repertoire.black);
  if (entries.length === 0) return '';

  const fullLines = entries
    .map((e) => ({
      entry: e,
      moves: [...e.line, e.moveSan],
    }))
    .sort((a, b) => b.moves.length - a.moves.length);

  const kept: typeof fullLines = [];
  for (const item of fullLines) {
    const joined = item.moves.join(' ');
    const isPrefix = kept.some((k) => k.moves.join(' ').startsWith(`${joined} `));
    if (!isPrefix) {
      kept.push(item);
    }
  }

  return kept
    .map((item, idx) => {
      const chess = new Chess();
      for (const m of item.moves) {
        try {
          chess.move(m);
        } catch {
          break;
        }
      }
      const moveText = chess
        .history()
        .map((m, i) => (i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ${m}` : m))
        .join(' ');

      return [
        `[Event "${color === 'w' ? 'White' : 'Black'} Repertoire #${idx + 1}"]`,
        `[Site "Skakbyrjanir Opening Driller"]`,
        `[Opening "${item.entry.openingName || 'Opening'}"]`,
        `[Result "*"]`,
        '',
        `${moveText} *`,
      ].join('\n');
    })
    .join('\n\n');
}
