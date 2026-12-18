import { useEffect, useRef } from 'react';
import { Chessground } from 'chessground';
import type { Api } from 'chessground/api';
import type { Config } from 'chessground/config';
import type { DrawShape } from 'chessground/draw';
import type { Key } from 'chessground/types';

export interface BoardProps {
  fen: string;
  orientation: 'white' | 'black';
  turnColor: 'white' | 'black';
  dests?: Map<Key, Key[]>;
  movableColor?: 'white' | 'black' | 'both' | undefined;
  lastMove?: [Key, Key];
  shapes?: DrawShape[];
  onMove?: (from: Key, to: Key) => void;
  size?: number;
  animationDuration?: number;
}

export function Board({
  fen,
  orientation,
  turnColor,
  dests,
  movableColor,
  lastMove,
  shapes,
  onMove,
  size = 520,
  animationDuration = 110,
}: BoardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<Api | null>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    if (!containerRef.current) return;
    const config: Config = {
      fen,
      orientation,
      turnColor,
      lastMove,
      coordinates: true,
      animation: { enabled: animationDuration > 0, duration: animationDuration },
      movable: {
        free: false,
        color: movableColor,
        dests,
        showDests: true,
        events: {
          after: (orig, dest) => {
            onMoveRef.current?.(orig, dest);
          },
        },
      },
      drawable: {
        enabled: true,
        autoShapes: shapes ?? [],
      },
    };
    const cg = Chessground(containerRef.current, config);
    apiRef.current = cg;
    return () => {
      cg.destroy();
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!apiRef.current) return;
    apiRef.current.set({
      fen,
      orientation,
      turnColor,
      lastMove,
      animation: { enabled: animationDuration > 0, duration: animationDuration },
      movable: {
        free: false,
        color: movableColor,
        dests,
        showDests: true,
      },
      drawable: {
        autoShapes: shapes ?? [],
      },
    });
  }, [fen, orientation, turnColor, dests, movableColor, lastMove, shapes, animationDuration]);

  return (
    <div
      className="board-shell"
      style={{
        width: `min(100%, ${size}px)`,
        aspectRatio: '1 / 1',
      }}
    >
      <div ref={containerRef} className="cg-wrap-inner" />
    </div>
  );
}
