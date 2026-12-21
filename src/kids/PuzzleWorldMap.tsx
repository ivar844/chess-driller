import { ArrowLeft } from 'lucide-react';
import { useLanguage, useText } from '../i18n';
import type { KidsProgress } from './kidsStorage';
import {
  getEquippedOutfit,
  getWorldSteps,
  isOutfitUnlocked,
  isStepDone,
  OUTFITS,
  PUZZLE_WORLDS,
  type Outfit,
  type PuzzleWorld,
} from './puzzleWorldData';
import './kids.css';

interface PuzzleWorldMapProps {
  progress: KidsProgress;
  avatarEmoji: string;
  playerName?: string;
  onPlay: (world: PuzzleWorld) => void;
  onEquip: (outfit: Outfit | null) => void;
  onBack: () => void;
}

export function PuzzleWorldMap({ progress, avatarEmoji, playerName, onPlay, onEquip, onBack }: PuzzleWorldMapProps) {
  const t = useText();
  const lang = useLanguage();
  const equipped = getEquippedOutfit(progress);
  const nameSuffix = playerName?.trim() ? `, ${playerName.trim()}` : '';

  return (
    <div className="kids-hub">
      <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
        <ArrowLeft size={18} /> {t('Til baka', 'Back')}
      </button>
      <div className="kids-hero">
        <h1>🧭 {t('Þrautaheimar', 'Puzzle Worlds')}</h1>
        <p>{t(`Veldu búning${nameSuffix}, farðu inn í heim og leystu þrautirnar skref fyrir skref!`, `Pick an outfit${nameSuffix}, step into a world and solve the puzzles one step at a time!`)}</p>
      </div>

      <div className="kids-hero-panel">
        <span className="kids-hero-avatar">
          {avatarEmoji}
          {equipped ? equipped.emoji : ''}
        </span>
        <div>
          <strong>{t('Búningarnir mínir', 'My outfits')}</strong>
          <div className="kids-outfit-row">
            <button
              type="button"
              className={`kids-outfit-tile ${equipped === null ? 'equipped' : ''}`}
              onClick={() => onEquip(null)}
              title={t('Enginn búningur', 'No outfit')}
            >
              ➖
            </button>
            {OUTFITS.map((outfit) => {
              const unlocked = isOutfitUnlocked(outfit, progress);
              return (
                <button
                  key={outfit.id}
                  type="button"
                  disabled={!unlocked}
                  className={`kids-outfit-tile ${unlocked ? 'unlocked' : 'locked'} ${equipped?.id === outfit.id ? 'equipped' : ''}`}
                  onClick={() => onEquip(outfit)}
                  title={lang === 'en' ? outfit.nameEn : outfit.nameIs}
                >
                  {unlocked ? outfit.emoji : '🔒'}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {PUZZLE_WORLDS.map((world) => {
        const steps = getWorldSteps(world, progress);
        const total = world.steps.length;
        const pct = Math.round((steps / total) * 100);
        const finished = steps >= total;
        const firstOpen = world.steps.findIndex((step) => !isStepDone(step, progress));
        const worldOutfits = OUTFITS.filter((o) => o.worldId === world.id);
        return (
          <section key={world.id} className={`kids-world ${world.colorClass}`}>
            <h3>
              {world.emoji} {lang === 'en' ? world.nameEn : world.nameIs}
            </h3>
            <p className="kids-map-story">{lang === 'en' ? world.storyEn : world.storyIs}</p>

            <div className="kids-world-bar">
              <div className="kids-world-bar-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="kids-world-pct">
              {steps} / {total} · {pct}%
            </div>

            <div className="kids-world-path">
              {world.steps.map((step, i) => {
                const done = isStepDone(step, progress);
                const here = i === firstOpen;
                const reward = worldOutfits.find((o) => o.stepsRequired === i + 1);
                return (
                  <div key={i} className={`kids-world-step ${done ? 'done' : ''} ${here ? 'here' : ''}`}>
                    <span className="kids-world-step-icon">
                      {here ? avatarEmoji : done ? '✅' : reward ? reward.emoji : step.type === 'mate-school' ? '♚' : i + 1}
                    </span>
                    {reward && done && <span className="kids-world-step-reward">{reward.emoji}</span>}
                  </div>
                );
              })}
            </div>

            <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={() => onPlay(world)}>
              {finished
                ? t('Æfa aftur!', 'Play again!')
                : steps === 0
                  ? t('Leggja af stað!', "Let's go!")
                  : t('Halda áfram!', 'Keep going!')}
            </button>
          </section>
        );
      })}
    </div>
  );
}
