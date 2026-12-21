import { useState } from 'react';
import {
  ALL_ADVENTURE_NODES,
  FIGHT_STORY,
  getFightBot,
  HROLLUR_REACTION,
  type AdventureNode,
} from './adventureData';
import type { KidsProgress } from './kidsStorage';
import { KIDS_LESSON_PUZZLES } from './lessonData';
import { PAWN_ENDING_LEVELS } from './pawnEndingLevels';
import { FREE_FOOD_PUZZLES, MATE_IN_1_PUZZLES, SAVE_PIECE_PUZZLES } from './puzzleData';
import { STAR_HUNT_LEVELS } from './starHuntData';
import './kids.css';

export interface DevStory {
  isText: string;
  enText: string;
  emoji: string;
  reaction?: { isText: string; enText: string };
}

interface DevToolsProps {
  unlockAll: boolean;
  onToggleUnlockAll: () => void;
  updateProgress: (updater: (prev: KidsProgress) => KidsProgress) => void;
  onResetProfile: () => void;
  onPreviewStory: (story: DevStory) => void;
}

function nodeLabel(node: AdventureNode): string {
  return node.type === 'fight' ? `${node.id} · ${getFightBot(node).nameIs} (${node.kind})` : `${node.id} · ${node.nameIs}`;
}

/** Marks every node up to and including `nodeId` as done (training nodes get placeholder ids, fights go into adventureDone). */
function markDoneUpTo(prev: KidsProgress, nodeId: string): KidsProgress {
  const adventureDone = [...prev.adventureDone];
  const adventureSolved = { ...prev.adventureSolved };
  for (const node of ALL_ADVENTURE_NODES) {
    if (node.type === 'fight') {
      if (!adventureDone.includes(node.id)) adventureDone.push(node.id);
    } else {
      const have = adventureSolved[node.id] ?? [];
      if (have.length < node.need) {
        adventureSolved[node.id] = Array.from({ length: node.need }, (_, i) => have[i] ?? `dev-${node.id}-${i}`);
      }
    }
    if (node.id === nodeId) break;
  }
  return { ...prev, adventureDone, adventureSolved };
}

/** Dev-only testing helpers. Rendered only under `import.meta.env.DEV`. */
export function DevTools({ unlockAll, onToggleUnlockAll, updateProgress, onResetProfile, onPreviewStory }: DevToolsProps) {
  const [nodeId, setNodeId] = useState(ALL_ADVENTURE_NODES[0].id);
  const [storyId, setStoryId] = useState(Object.keys(FIGHT_STORY)[0]);

  const completeAllPractice = () => {
    updateProgress((prev) => ({
      ...prev,
      completedStarHunt: STAR_HUNT_LEVELS.map((l) => l.id),
      completedFreeFood: FREE_FOOD_PUZZLES.map((p) => p.id),
      completedSavePiece: SAVE_PIECE_PUZZLES.map((p) => p.id),
      completedMateIn1: MATE_IN_1_PUZZLES.map((p) => p.id),
      completedLessons: KIDS_LESSON_PUZZLES.map((p) => p.id),
      completedPawnEndings: PAWN_ENDING_LEVELS.map((l) => l.id),
      openingCoachWins: Math.max(prev.openingCoachWins, 1),
      mateSchoolWins: { ladder: Math.max(prev.mateSchoolWins.ladder, 1), rook: Math.max(prev.mateSchoolWins.rook, 1), queen: Math.max(prev.mateSchoolWins.queen, 1) },
    }));
  };

  const previewStory = () => {
    const node = ALL_ADVENTURE_NODES.find((n) => n.id === storyId);
    if (!node || node.type !== 'fight') return;
    onPreviewStory({ ...FIGHT_STORY[storyId], emoji: getFightBot(node).emoji, reaction: HROLLUR_REACTION[storyId] });
  };

  return (
    <details className="kids-dev-banner">
      <summary>🛠️ Dev tools</summary>
      <p>
        <button type="button" className="kids-btn kids-btn-soft" onClick={onToggleUnlockAll}>
          {unlockAll ? 'Slökkva á „opna allt“' : 'Opna allt'}
        </button>
      </p>
      <p>
        Ævintýri:{' '}
        <select value={nodeId} onChange={(e) => setNodeId(e.target.value)}>
          {ALL_ADVENTURE_NODES.map((n) => (
            <option key={n.id} value={n.id}>{nodeLabel(n)}</option>
          ))}
        </select>{' '}
        <button type="button" className="kids-btn kids-btn-soft" onClick={() => updateProgress((prev) => markDoneUpTo(prev, nodeId))}>
          Klára allt fram að þessum
        </button>{' '}
        <button type="button" className="kids-btn kids-btn-soft" onClick={() => updateProgress((prev) => ({ ...prev, adventureDone: [], adventureSolved: {}, introSeen: false }))}>
          Núllstilla ævintýri
        </button>
      </p>
      <p>
        Saga:{' '}
        <select value={storyId} onChange={(e) => setStoryId(e.target.value)}>
          {Object.keys(FIGHT_STORY).map((id) => (
            <option key={id} value={id}>{id}</option>
          ))}
        </select>{' '}
        <button type="button" className="kids-btn kids-btn-soft" onClick={previewStory}>
          Forskoða sögu
        </button>{' '}
        <button type="button" className="kids-btn kids-btn-soft" onClick={() => updateProgress((prev) => ({ ...prev, introSeen: false }))}>
          Sýna forsögu aftur
        </button>
      </p>
      <p>
        <button type="button" className="kids-btn kids-btn-soft" onClick={() => updateProgress((prev) => ({ ...prev, stars: prev.stars + 50 }))}>
          +50 ⭐
        </button>{' '}
        <button type="button" className="kids-btn kids-btn-soft" onClick={() => updateProgress((prev) => ({ ...prev, stars: 0 }))}>
          Stjörnur = 0
        </button>{' '}
        <button type="button" className="kids-btn kids-btn-soft" onClick={completeAllPractice}>
          Klára allt í Æfa
        </button>{' '}
        <button type="button" className="kids-btn kids-btn-soft" onClick={onResetProfile}>
          Núllstilla prófíl
        </button>
      </p>
    </details>
  );
}
