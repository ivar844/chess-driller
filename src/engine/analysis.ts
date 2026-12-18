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
import { getTranslator } from '../i18n';

let evalCacheMem: Record<string, CachedCloudEval> | null = null;
let explorerCacheMem: Record<string, CachedLichessExplorer> | null = null;
let explorerProxyAvailableMem: boolean | null = null;

export async function checkExplorerProxy(): Promise<boolean> {
  if (explorerProxyAvailableMem !== null) {
    return explorerProxyAvailableMem;
  }
  try {
    const res = await fetch('/api/explorer?ping=1', {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      explorerProxyAvailableMem = false;
      return false;
    }
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      explorerProxyAvailableMem = false;
      return false;
    }
    const data = (await res.json()) as { configured?: boolean };
    explorerProxyAvailableMem = Boolean(data.configured);
    return explorerProxyAvailableMem;
  } catch {
    explorerProxyAvailableMem = false;
    return false;
  }
}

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

export async function testLichessToken(
  token: string,
  t: ReturnType<typeof getTranslator>,
): Promise<{ ok: boolean; message: string }> {
  const trimmed = token.trim();
  if (!trimmed) {
    return { ok: false, message: t('Enginn lykill sleginn inn.', 'No token entered.') };
  }
  const testFen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const url =
    `https://explorer.lichess.ovh/lichess?variant=standard&speeds=blitz,rapid&ratings=1200,1400,1600` +
    `&fen=${encodeURIComponent(testFen)}`;
  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${trimmed}`,
        Accept: 'application/json',
      },
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, message: t('Lykli hafnað. Athugaðu hvort hann hafi verið afritaður rétt.', 'Token rejected. Check that you copied it correctly.') };
    }
    if (!res.ok) {
      return { ok: false, message: t(`Lichess svaraði með villu (${res.status}).`, `Lichess returned an error (${res.status}).`) };
    }
    const data = (await res.json()) as { moves?: Array<{ san: string }> };
    if (data.moves && data.moves.length > 0) {
      return {
        ok: true,
        message: t(`Lichess Explorer skilaði ${data.moves.length} svörum gegn 1.e4.`, `Lichess Explorer returned ${data.moves.length} replies to 1.e4.`),
      };
    }
    return { ok: true, message: t('Tenging við Lichess Explorer tókst!', 'Connected to Lichess Explorer!') };
  } catch {
    return { ok: false, message: t('Netvilla við tengingu við Lichess Explorer.', 'Network error connecting to Lichess Explorer.') };
  }
}

export async function fetchLichessExplorer(
  fen: string,
  settings: Settings,
): Promise<{ status: 'ok' | 'no-token' | 'error'; moves: CachedLichessExplorer['moves'] }> {
  const token = settings.lichessToken.trim();
  const ratingsStr = (
    settings.lichessRatings.length > 0 ? settings.lichessRatings : [1200, 1400, 1600]
  ).join(',');
  const cacheKey = `${toPosKey(fen)}|${ratingsStr}`;
  const cache = await getExplorerCache();
  const cached = cache[cacheKey];
  if (cached) {
    return { status: 'ok', moves: cached.moves };
  }

  // Prefer user's own personal Lichess token if provided
  if (token) {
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

  // Otherwise use the shared Vercel Edge-cached proxy (/api/explorer) if active
  const proxyActive = await checkExplorerProxy();
  if (!proxyActive) {
    return { status: 'no-token', moves: [] };
  }

  const proxyUrl =
    `/api/explorer?speeds=blitz,rapid&ratings=${encodeURIComponent(ratingsStr)}` +
    `&fen=${encodeURIComponent(fen)}`;

  try {
    const res = await fetch(proxyUrl, { headers: { Accept: 'application/json' } });
    if (res.status === 503 || res.status === 404) {
      explorerProxyAvailableMem = false;
      return { status: 'no-token', moves: [] };
    }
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
  const t = getTranslator(settings.language);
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
            t(`vinsæll á þínu leveli (${Math.round(share * 100)}%, ${lichessMove.scoreForTurnPct}% árangur)`,
              `popular at your rating (${Math.round(share * 100)}%, ${lichessMove.scoreForTurnPct}% score)`),
          );
        }
      }

      if (myMove && myMove.games >= 3) {
        humanVal += Math.min(20, myMove.games * 1.5);
        humanVal += (myMove.scorePct - 50) * 0.8;
        if (myMove.scorePct >= 55) {
          reasonParts.push(t(`þú skorar ${myMove.scorePct}% í ${myMove.games} skákum`, `you score ${myMove.scorePct}% from ${myMove.games} games`));
        } else {
          reasonParts.push(t(`þú þekkir þennan leik (${myMove.games} skákir)`, `you know this move (${myMove.games} games)`));
        }
      }

      const natBonus = naturalOpeningBonus(cand.san, plyHint);
      humanVal += natBonus;
      if (natBonus >= 8 && reasonParts.length === 0) {
        reasonParts.push(t('eðlilegur og þægilegur þróunarleikur', 'a natural developing move'));
      }
    }

    if (reasonParts.length === 0) {
      reasonParts.push(
        idx === 0 ? t('sterkasti leikur vélarinnar', 'strongest engine move') : t('traustur valkostur innan 0.4 frá besta', 'solid alternative within 0.4 of best'),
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
  const t = getTranslator(settings.language);
  const repMap = req.color === 'w' ? repertoire.white : repertoire.black;
  const maxEntries = req.maxEntries ?? 100;
  const hasCommunityAccess =
    Boolean(settings.lichessToken.trim()) || (await checkExplorerProxy());
  const requestedSource = req.opponentSource ?? (hasCommunityAccess ? 'mixed' : 'games');
  const effectiveSource =
    !hasCommunityAccess && requestedSource !== 'games' ? 'games' : requestedSource;
  const minReachPct = req.minReachPct ?? 2;

  interface QueueNode {
    fen: string;
    line: string[];
    ply: number;
    weight: number;
    reachPct: number;
    oppMoveSharePct?: number;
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
      weight: Math.max(1, rootStats?.total ?? 100),
      reachPct: 100,
    },
  ];
  const visited = new Set<string>();

  let added = 0;
  let updated = 0;
  let skipped = 0;
  let processedEntries = 0;

  while (queue.length > 0 && processedEntries < maxEntries) {
    queue.sort((a, b) => {
      const scoreA = a.reachPct * 10 + Math.min(200, a.weight);
      const scoreB = b.reachPct * 10 + Math.min(200, b.weight);
      return scoreB - scoreA;
    });
    const node = queue.shift()!;
    if (node.ply > req.maxPly) continue;

    const posKey = toPosKey(node.fen);
    if (visited.has(posKey)) continue;
    visited.add(posKey);

    const turn = node.fen.split(' ')[1] as SideColor;
    const posStats = getPositionStats(index, req.color, posKey);

    if (turn !== req.color) {
      // Collect opponent replies from games, Lichess Explorer, or a blend of both
      const candidateOppMoves = new Map<
        string,
        { san: string; sharePct: number; myGames: number; lichessGames: number }
      >();

      let lichessTotal = 0;
      if (effectiveSource === 'lichess' || effectiveSource === 'mixed') {
        const explorer = await fetchLichessExplorer(node.fen, settings);
        if (explorer.status === 'ok' && explorer.moves.length > 0) {
          lichessTotal = explorer.moves.reduce(
            (sum, m) => sum + m.white + m.draws + m.black,
            0,
          );
          if (lichessTotal >= 20) {
            for (const lm of explorer.moves.slice(0, 8)) {
              const g = lm.white + lm.draws + lm.black;
              const pct = (g / lichessTotal) * 100;
              candidateOppMoves.set(lm.san, {
                san: lm.san,
                sharePct: pct,
                myGames: 0,
                lichessGames: g,
              });
            }
          }
        }
        await new Promise((r) => setTimeout(r, 45));
      }

      if ((effectiveSource === 'games' || effectiveSource === 'mixed') && posStats && posStats.total > 0) {
        for (const mv of posStats.moves) {
          const myPct = (mv.games / posStats.total) * 100;
          const prev = candidateOppMoves.get(mv.san);
          if (prev) {
            // Blend community + personal frequency when we have enough personal games
            const myWeight = posStats.total >= 8 ? 0.35 : 0.15;
            prev.sharePct = prev.sharePct * (1 - myWeight) + myPct * myWeight;
            prev.myGames = mv.games;
          } else {
            candidateOppMoves.set(mv.san, {
              san: mv.san,
              sharePct: effectiveSource === 'games' ? myPct : myPct * 0.4,
              myGames: mv.games,
              lichessGames: 0,
            });
          }
        }
      }

      const oppCandidates = Array.from(candidateOppMoves.values()).sort(
        (a, b) => b.sharePct - a.sharePct,
      );

      for (const mv of oppCandidates) {
        const roundedShare = Math.max(1, Math.round(mv.sharePct));
        const childReachPct = Number(((node.reachPct * mv.sharePct) / 100).toFixed(1));

        const passesGames =
          effectiveSource !== 'lichess' &&
          (mv.myGames >= req.minGames ||
            (node.ply <= 1 && mv.myGames >= Math.max(2, Math.floor(req.minGames / 2))));
        const passesProbability =
          effectiveSource !== 'games' &&
          mv.sharePct >= 5 &&
          childReachPct >= minReachPct;
        const passesGamesReach =
          effectiveSource === 'games' &&
          passesGames &&
          (node.ply <= 4 || childReachPct >= Math.max(1, minReachPct * 0.5));

        if (!passesProbability && !passesGamesReach && !(effectiveSource === 'mixed' && passesGames)) {
          continue;
        }

        const nextChess = new Chess(node.fen);
        try {
          const played = nextChess.move(mv.san);
          if (!played) continue;
          queue.push({
            fen: nextChess.fen(),
            line: [...node.line, played.san],
            ply: node.ply + 1,
            weight: Math.max(mv.myGames, Math.round(childReachPct * 2)),
            reachPct: childReachPct,
            oppMoveSharePct: roundedShare,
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
      if (node.oppMoveSharePct !== undefined) {
        existing.oppMoveSharePct = node.oppMoveSharePct;
      }
      if (existing.reachPct === undefined || node.reachPct > existing.reachPct) {
        existing.reachPct = node.reachPct;
      }
      chosenSan = existing.moveSan;
      skipped += 1;
    } else {
      onProgress?.(
        t(`Smíða ${req.color === 'w' ? 'hvítt' : 'svart'} æfingatré (${processedEntries + 1} stöður)...`,
          `Building ${req.color === 'w' ? 'White' : 'Black'} repertoire (${processedEntries + 1} positions)...`),
      );
      const openingName =
        req.openingLabel ||
        posStats?.openingName ||
        (node.ply === 0 ? 'Upphafsstaða' : 'Byrjun');

      if (req.style === 'played') {
        const topPlayed = posStats?.moves[0];
        if (!topPlayed) {
          skipped += 1;
          continue;
        }
        chosenSan = topPlayed.san;
        chosenUci = topPlayed.uci;
        note = t(`Þinn algengasti leikur (${topPlayed.games} skákir · ${topPlayed.scorePct}% árangur)`, `Your most played move (${topPlayed.games} games · ${topPlayed.scorePct}% score)`);
      } else if (
        !req.startLine &&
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
        note = t(`Þín aðalbyrjun (${topPlayed.games} skákir · ${topPlayed.scorePct}% árangur)`, `Your main opening (${topPlayed.games} games · ${topPlayed.scorePct}% score)`);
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
              ? `${t('Hagnýtur', 'Practical')} (${picked.evalText}): ${picked.humanReason ?? t('traustur leikur', 'solid move')}`
              : `Stockfish (${picked.evalText}, ${t('dýpt', 'depth')} ${analysis.depth ?? '?'})`;
        } else if (analysis.lichessMoves[0]) {
          // Fallback to most popular strong community move when past Cloud Eval depth
          const topComm = [...analysis.lichessMoves]
            .slice(0, 3)
            .sort((a, b) => b.scoreForTurnPct - a.scoreForTurnPct)[0];
          chosenSan = topComm.san;
          chosenUci = topComm.uci;
          const games = topComm.games.toLocaleString(settings.language);
          note = t(`Vinsæll leikur á þínu leveli (${topComm.scoreForTurnPct}% árangur í ${games} skákum)`, `Popular at your rating (${topComm.scoreForTurnPct}% score from ${games} games)`);
        } else if (posStats?.moves[0]) {
          chosenSan = posStats.moves[0].san;
          chosenUci = posStats.moves[0].uci;
          note = t(`Úr skákunum þínum (${posStats.moves[0].games} skákir · ${posStats.moves[0].scorePct}%)`, `From your games (${posStats.moves[0].games} games · ${posStats.moves[0].scorePct}%)`);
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
        oppMoveSharePct: node.oppMoveSharePct,
        reachPct: node.reachPct,
        statsSource: effectiveSource,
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
            reachPct: node.reachPct,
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
