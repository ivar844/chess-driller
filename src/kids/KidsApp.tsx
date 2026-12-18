import { useEffect, useState } from 'react';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import { useLanguage, useText } from '../i18n';
import { BossBattleGame, type BossModeId } from './BossBattleGame';
import { playKidsSound } from './kidsAudio';
import { KidsPuzzleGame } from './KidsPuzzleGame';
import {
  getAvatarSticker,
  getNewlyUnlockedSticker,
  getNextSticker,
  KID_STICKERS,
  loadKidsProgress,
  saveKidsProgress,
  type KidsGameId,
  type KidsProgress,
  type KidSticker,
} from './kidsStorage';
import {
  FREE_FOOD_PUZZLES,
  MATE_IN_1_PUZZLES,
  SAVE_PIECE_PUZZLES,
} from './puzzleData';
import { STAR_HUNT_LEVELS } from './starHuntData';
import { StarHuntGame } from './StarHuntGame';
import './kids.css';

interface KidsAppProps {
  onExitKidsMode: () => void;
}

export function KidsApp({ onExitKidsMode }: KidsAppProps) {
  const t = useText();
  const lang = useLanguage();

  const [progress, setProgress] = useState<KidsProgress>(loadKidsProgress);
  const [activeGame, setActiveGame] = useState<KidsGameId | null>(null);
  const [unlockedModal, setUnlockedModal] = useState<KidSticker | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);

  useEffect(() => {
    document.title = t('Skákævintýri ⭐', 'Chess Adventure ⭐');
  }, [t]);

  const updateProgress = (updater: (prev: KidsProgress) => KidsProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveKidsProgress(next);
      const newlyUnlocked = getNewlyUnlockedSticker(prev.stars, next.stars);
      if (newlyUnlocked) {
        window.setTimeout(() => {
          playKidsSound('chest', next.muted);
          setUnlockedModal(newlyUnlocked);
        }, 420);
      }
      return next;
    });
  };

  const handleCompleteStarHunt = (levelId: string, firstTime: boolean) => {
    updateProgress((prev) => ({
      ...prev,
      stars: prev.stars + (firstTime ? 2 : 1),
      completedStarHunt: prev.completedStarHunt.includes(levelId)
        ? prev.completedStarHunt
        : [...prev.completedStarHunt, levelId],
    }));
  };

  const handleSolvedPuzzle = (
    kind: 'free-food' | 'save-piece' | 'mate-in-1',
    puzzleId: string,
    firstTime: boolean,
    streak: number,
  ) => {
    updateProgress((prev) => {
      const addStars = firstTime ? 1 : 1;
      const nextBest = Math.max(prev.bestStreak, streak);
      if (kind === 'free-food') {
        return {
          ...prev,
          stars: prev.stars + addStars,
          bestStreak: nextBest,
          completedFreeFood: prev.completedFreeFood.includes(puzzleId)
            ? prev.completedFreeFood
            : [...prev.completedFreeFood, puzzleId],
        };
      }
      if (kind === 'save-piece') {
        return {
          ...prev,
          stars: prev.stars + addStars,
          bestStreak: nextBest,
          completedSavePiece: prev.completedSavePiece.includes(puzzleId)
            ? prev.completedSavePiece
            : [...prev.completedSavePiece, puzzleId],
        };
      }
      return {
        ...prev,
        stars: prev.stars + addStars,
        bestStreak: nextBest,
        completedMateIn1: prev.completedMateIn1.includes(puzzleId)
          ? prev.completedMateIn1
          : [...prev.completedMateIn1, puzzleId],
      };
    });
  };

  const handleWinBoss = (mode: BossModeId) => {
    updateProgress((prev) => ({
      ...prev,
      stars: prev.stars + 3,
      bossWins: {
        ...prev.bossWins,
        [mode]: prev.bossWins[mode] + 1,
      },
    }));
  };

  const toggleMute = () => {
    updateProgress((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const selectAvatar = (sticker: KidSticker) => {
    if (progress.stars < sticker.starsRequired) return;
    playKidsSound('star', progress.muted);
    updateProgress((prev) => ({ ...prev, avatarId: sticker.id }));
  };

  const avatar = getAvatarSticker(progress.avatarId);
  const nextSticker = getNextSticker(progress.stars);
  const totalBossWins =
    progress.bossWins.ladder + progress.bossWins.queen + progress.bossWins.pawnWar;

  const nextBarPct = nextSticker
    ? Math.min(
        100,
        Math.round(
          ((progress.stars - (KID_STICKERS[KID_STICKERS.indexOf(nextSticker) - 1]?.starsRequired ?? 0)) /
            Math.max(
              1,
              nextSticker.starsRequired -
                (KID_STICKERS[KID_STICKERS.indexOf(nextSticker) - 1]?.starsRequired ?? 0),
            )) *
            100,
        ),
      )
    : 100;

  return (
    <div className="kids-root">
      <header className="kids-topbar">
        <button
          type="button"
          className="kids-brand"
          onClick={() => setActiveGame(null)}
        >
          <span className="kids-avatar-bubble">{avatar.emoji}</span>
          <span className="kids-brand-text">
            {t('Skákævintýri', 'Chess Adventure')}
          </span>
        </button>

        <div className="kids-topbar-center">
          <div className="kids-star-pill">
            <span className="kids-star-icon">⭐</span>
            <span className="kids-star-num">{progress.stars}</span>
          </div>
          {nextSticker && (
            <div className="kids-next-chest" title={t('Næsti skákvinur', 'Next friend')}>
              <div className="kids-next-bar">
                <div className="kids-next-fill" style={{ width: `${nextBarPct}%` }} />
              </div>
              <span className="kids-next-label">
                {nextSticker.starsRequired - progress.stars} ⭐ → {nextSticker.emoji}
              </span>
            </div>
          )}
        </div>

        <div className="kids-topbar-actions">
          <button
            type="button"
            className="kids-icon-btn"
            onClick={toggleMute}
            title={progress.muted ? t('Kveikja á hljóði', 'Unmute') : t('Slökkva á hljóði', 'Mute')}
            aria-label={progress.muted ? t('Kveikja á hljóði', 'Unmute') : t('Slökkva á hljóði', 'Mute')}
          >
            {progress.muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>

          <button
            type="button"
            className="kids-parent-btn"
            onClick={() => setConfirmExit(true)}
            title={t('Fara aftur í Skákbyrjanir', 'Return to Opening Driller')}
          >
            <LogOut size={16} />
            <span>{t('Foreldrar', 'Parents')}</span>
          </button>
        </div>
      </header>

      <main className="kids-main">
        {activeGame === null && (
          <div className="kids-hub">
            <div className="kids-hero">
              <h1>
                {t('Velkominn í Skákævintýri!', 'Welcome to Chess Adventure!')} {avatar.emoji}
              </h1>
              <p>
                {t(
                  'Veldu leik, safnaðu stjörnum og opnaðu nýja skákvini!',
                  'Pick a game, collect stars, and unlock new chess friends!',
                )}
              </p>
            </div>

            <div className="kids-games-grid">
              <button
                type="button"
                className="kids-game-card card-sky"
                onClick={() => setActiveGame('star-hunt')}
              >
                <div className="kids-card-emoji">⭐</div>
                <div className="kids-card-body">
                  <h3>{t('Stjörnuveiði', 'Star Hunt')}</h3>
                  <p>
                    {t(
                      'Safnaðu stjörnum og passaðu þig á vaktmönnunum!',
                      'Collect stars and dodge the enemy guards!',
                    )}
                  </p>
                  <span className="kids-card-progress">
                    ⭐ {progress.completedStarHunt.length} / {STAR_HUNT_LEVELS.length}
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="kids-game-card card-orange"
                onClick={() => setActiveGame('free-food')}
              >
                <div className="kids-card-emoji">🍕</div>
                <div className="kids-card-body">
                  <h3>{t('Ókeypis matur!', 'Free Food!')}</h3>
                  <p>
                    {t(
                      'Finndu svarta manninn sem enginn ver og éttu hann!',
                      'Spot the undefended Black piece and capture it!',
                    )}
                  </p>
                  <span className="kids-card-progress">
                    ⭐ {progress.completedFreeFood.filter((id) => !id.startsWith('ff-rand-')).length} / {FREE_FOOD_PUZZLES.length}
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="kids-game-card card-green"
                onClick={() => setActiveGame('save-piece')}
              >
                <div className="kids-card-emoji">🛡️</div>
                <div className="kids-card-body">
                  <h3>{t('Bjargaðu manninum!', 'Save Your Piece!')}</h3>
                  <p>
                    {t(
                      'Maðurinn þinn er í hættu — færðu hann á öruggan reit!',
                      'Your piece is in danger — move it to a safe square!',
                    )}
                  </p>
                  <span className="kids-card-progress">
                    ⭐ {progress.completedSavePiece.filter((id) => !id.startsWith('sp-rand-')).length} / {SAVE_PIECE_PUZZLES.length}
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="kids-game-card card-pink"
                onClick={() => setActiveGame('mate-in-1')}
              >
                <div className="kids-card-emoji">👑</div>
                <div className="kids-card-body">
                  <h3>{t('Mát í 1!', 'Mate in 1!')}</h3>
                  <p>
                    {t(
                      'Finndu skákmát í einum leik!',
                      'Find checkmate in one move!',
                    )}
                  </p>
                  <span className="kids-card-progress">
                    ⭐ {progress.completedMateIn1.length} / {MATE_IN_1_PUZZLES.length}
                  </span>
                </div>
              </button>

              <button
                type="button"
                className="kids-game-card card-purple kids-card-wide"
                onClick={() => setActiveGame('boss')}
              >
                <div className="kids-card-emoji">🏰</div>
                <div className="kids-card-body">
                  <h3>{t('Boss-bardagi!', 'Boss Battle!')}</h3>
                  <p>
                    {t(
                      'Stigamát með 2 hrókum, Drottningarmát og Peðastríð á móti vingjarnlegum boss!',
                      'Ladder Mate, Queen Mate, and Pawn War against a friendly boss!',
                    )}
                  </p>
                  <span className="kids-card-progress">
                    🏆 {totalBossWins} {t('sigrar', 'wins')}
                  </span>
                </div>
              </button>
            </div>

            <section className="kids-sticker-shelf">
              <div className="kids-shelf-head">
                <h3>🎁 {t('Skákvinirnir mínir', 'My Chess Friends')}</h3>
                <span className="kids-shelf-hint">
                  {t('Smelltu á vin til að velja hann sem merkið þitt!', 'Tap a friend to wear them as your avatar!')}
                </span>
              </div>
              <div className="kids-sticker-grid">
                {KID_STICKERS.map((sticker) => {
                  const unlocked = progress.stars >= sticker.starsRequired;
                  const equipped = progress.avatarId === sticker.id;
                  return (
                    <button
                      key={sticker.id}
                      type="button"
                      disabled={!unlocked}
                      className={`kids-sticker-tile ${unlocked ? 'unlocked' : 'locked'} ${equipped ? 'equipped' : ''}`}
                      onClick={() => selectAvatar(sticker)}
                    >
                      <span className="kids-sticker-emoji">{unlocked ? sticker.emoji : '🔒'}</span>
                      <span className="kids-sticker-name">
                        {unlocked
                          ? lang === 'en'
                            ? sticker.nameEn
                            : sticker.nameIs
                          : `${sticker.starsRequired} ⭐`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {activeGame === 'star-hunt' && (
          <StarHuntGame
            completedIds={progress.completedStarHunt}
            muted={progress.muted}
            onCompleteLevel={handleCompleteStarHunt}
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'free-food' && (
          <KidsPuzzleGame
            key="free-food"
            kind="free-food"
            completedIds={progress.completedFreeFood}
            muted={progress.muted}
            onSolved={(id, firstTime, streak) =>
              handleSolvedPuzzle('free-food', id, firstTime, streak)
            }
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'save-piece' && (
          <KidsPuzzleGame
            key="save-piece"
            kind="save-piece"
            completedIds={progress.completedSavePiece}
            muted={progress.muted}
            onSolved={(id, firstTime, streak) =>
              handleSolvedPuzzle('save-piece', id, firstTime, streak)
            }
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'mate-in-1' && (
          <KidsPuzzleGame
            key="mate-in-1"
            kind="mate-in-1"
            completedIds={progress.completedMateIn1}
            muted={progress.muted}
            onSolved={(id, firstTime, streak) =>
              handleSolvedPuzzle('mate-in-1', id, firstTime, streak)
            }
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'boss' && (
          <BossBattleGame
            bossWins={progress.bossWins}
            muted={progress.muted}
            onWinBoss={handleWinBoss}
            onBack={() => setActiveGame(null)}
          />
        )}
      </main>

      {unlockedModal && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true">
          <div className="kids-modal-card kids-unlock-modal">
            <div className="kids-unlock-emoji">{unlockedModal.emoji}</div>
            <h2>{t('Nýr skákvinur opnaðist!! 🎉', 'New Chess Friend Unlocked!! 🎉')}</h2>
            <p className="kids-unlock-name">
              {lang === 'en' ? unlockedModal.nameEn : unlockedModal.nameIs}
            </p>
            <div className="kids-modal-actions">
              <button
                type="button"
                className="kids-btn kids-btn-success kids-btn-lg"
                onClick={() => {
                  selectAvatar(unlockedModal);
                  setUnlockedModal(null);
                }}
              >
                {t('Nota sem merkið mitt!', 'Use as my avatar!')} {unlockedModal.emoji}
              </button>
              <button
                type="button"
                className="kids-btn kids-btn-soft"
                onClick={() => setUnlockedModal(null)}
              >
                {t('Áfram!', 'Keep playing!')}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmExit && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true">
          <div className="kids-modal-card">
            <h3>{t('Fara úr Krakkaham?', 'Leave Kids Mode?')}</h3>
            <p>
              {t(
                'Þú ferð aftur yfir í Skákbyrjanir (allar stjörnur og skákvinir vistast).',
                'You will return to Opening Driller (all stars and friends stay saved).',
              )}
            </p>
            <div className="kids-modal-actions">
              <button
                type="button"
                className="kids-btn kids-btn-soft"
                onClick={() => setConfirmExit(false)}
              >
                {t('Vera áfram í leiknum', 'Stay in Kids Mode')}
              </button>
              <button
                type="button"
                className="kids-btn kids-btn-purple"
                onClick={() => {
                  setConfirmExit(false);
                  onExitKidsMode();
                }}
              >
                {t('Fara í Skákbyrjanir', 'Go to Opening Driller')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
