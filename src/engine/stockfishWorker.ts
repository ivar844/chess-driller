export interface EnginePvLine {
  multipv: number;
  depth: number;
  cp?: number; // side-to-move POV
  mate?: number; // side-to-move POV (>0 means side to move mates)
  pvUci: string[];
}

export interface EngineEvalResult {
  bestMove: string;
  lines: EnginePvLine[];
}

export interface ChessEngine {
  evaluate(
    fen: string,
    opts: { depth: number; multiPv?: number; signal?: AbortSignal },
  ): Promise<EngineEvalResult>;
  newGame(): Promise<void>;
  terminate(): void;
}

export function parseUciInfoLine(line: string): EnginePvLine | null {
  if (!line.startsWith('info ')) return null;
  if (!line.includes(' score ') || !line.includes(' pv ')) return null;
  if (line.includes(' upperbound') || line.includes(' lowerbound')) return null;

  const depthMatch = line.match(/\bdepth\s+(\d+)/);
  const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
  const cpMatch = line.match(/\bscore\s+cp\s+(-?\d+)/);
  const mateMatch = line.match(/\bscore\s+mate\s+(-?\d+)/);
  const pvIdx = line.indexOf(' pv ');
  if (pvIdx < 0) return null;

  const pvUci = line
    .slice(pvIdx + 4)
    .trim()
    .split(/\s+/)
    .filter((tok) => /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(tok));
  if (pvUci.length === 0) return null;

  return {
    multipv: multipvMatch ? Number(multipvMatch[1]) : 1,
    depth: depthMatch ? Number(depthMatch[1]) : 0,
    cp: cpMatch ? Number(cpMatch[1]) : undefined,
    mate: mateMatch ? Number(mateMatch[1]) : undefined,
    pvUci,
  };
}

function makeAbortError(): Error {
  const err = new Error('Scan aborted');
  err.name = 'AbortError';
  return err;
}

export async function createStockfishWorker(): Promise<ChessEngine> {
  if (typeof Worker === 'undefined') {
    throw new Error('Web Workers are not supported in this browser.');
  }

  const worker = new Worker('/stockfish/stockfish.wasm.js');
  let terminated = false;
  let currentMultiPv = 1;
  let needsSync = false;
  let listener: ((line: string) => void) | null = null;

  worker.onmessage = (event: MessageEvent) => {
    const raw = typeof event.data === 'string' ? event.data : String(event.data ?? '');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed && listener) listener(trimmed);
    }
  };

  const waitFor = (predicate: (line: string) => boolean, timeoutMs = 15000): Promise<void> =>
    new Promise((resolve, reject) => {
      if (terminated) {
        reject(new Error('Stockfish worker was terminated'));
        return;
      }
      const timer = window.setTimeout(() => {
        listener = null;
        reject(new Error('Stockfish initialization timed out'));
      }, timeoutMs);

      const onErr = (err: ErrorEvent) => {
        window.clearTimeout(timer);
        listener = null;
        reject(new Error(err.message || 'Stockfish worker error'));
      };
      worker.addEventListener('error', onErr, { once: true });

      listener = (line) => {
        if (predicate(line)) {
          window.clearTimeout(timer);
          worker.removeEventListener('error', onErr);
          listener = null;
          resolve();
        }
      };
    });

  const initReady = waitFor((line) => line === 'uciok');
  worker.postMessage('uci');
  await initReady;

  const readyPromise = waitFor((line) => line === 'readyok');
  worker.postMessage('setoption name Hash value 16');
  worker.postMessage('isready');
  await readyPromise;

  const ensureReady = async (): Promise<void> => {
    const p = waitFor((line) => line === 'readyok');
    worker.postMessage('isready');
    await p;
  };

  return {
    async newGame(): Promise<void> {
      if (terminated) return;
      worker.postMessage('ucinewgame');
      await ensureReady();
    },

    async evaluate(
      fen: string,
      opts: { depth: number; multiPv?: number; signal?: AbortSignal },
    ): Promise<EngineEvalResult> {
      if (terminated) throw new Error('Stockfish worker terminated');
      if (opts.signal?.aborted) throw makeAbortError();

      if (needsSync) {
        await ensureReady();
        needsSync = false;
      }

      if (opts.signal?.aborted) throw makeAbortError();

      const multiPv = Math.max(1, opts.multiPv ?? 1);
      if (multiPv !== currentMultiPv) {
        currentMultiPv = multiPv;
        worker.postMessage(`setoption name MultiPV value ${multiPv}`);
        await ensureReady();
      }

      if (opts.signal?.aborted) throw makeAbortError();

      return new Promise<EngineEvalResult>((resolve, reject) => {
        const linesByMultiPv = new Map<number, EnginePvLine>();

        const cleanup = () => {
          listener = null;
          opts.signal?.removeEventListener('abort', onAbort);
        };

        const onAbort = () => {
          cleanup();
          if (!terminated) {
            needsSync = true;
            worker.postMessage('stop');
          }
          reject(makeAbortError());
        };

        opts.signal?.addEventListener('abort', onAbort, { once: true });

        listener = (line) => {
          const parsed = parseUciInfoLine(line);
          if (parsed) {
            const prev = linesByMultiPv.get(parsed.multipv);
            if (!prev || parsed.depth >= prev.depth) {
              linesByMultiPv.set(parsed.multipv, parsed);
            }
            return;
          }

          if (line.startsWith('bestmove ')) {
            cleanup();
            const bestMove = line.split(/\s+/)[1] ?? '';
            const sortedLines = Array.from(linesByMultiPv.values()).sort(
              (a, b) => a.multipv - b.multipv,
            );
            resolve({ bestMove, lines: sortedLines });
          }
        };

        worker.postMessage(`position fen ${fen}`);
        worker.postMessage(`go depth ${Math.max(1, opts.depth)}`);
      });
    },

    terminate(): void {
      if (terminated) return;
      terminated = true;
      listener = null;
      try {
        worker.postMessage('quit');
      } catch {
        // ignore
      }
      worker.terminate();
    },
  };
}
