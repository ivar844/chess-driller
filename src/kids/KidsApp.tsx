import { useEffect, useState } from 'react';
import { Users, Volume2, VolumeX } from 'lucide-react';
import { useLanguage, useText } from '../i18n';
import type { Language } from '../../shared/types';
import { AdventureMap } from './AdventureMap';
import { FIGHT_KIND_META, getFightBot, type FightNode, type TrainNode } from './adventureData';
import { BossBattleGame, type BossModeId } from './BossBattleGame';
import { playKidsSound } from './kidsAudio';
import { FriendHelper } from './FriendHelper';
import { KidsLanguageSwitch } from './KidsLanguageSwitch';
import type { KidsProfile } from './kidsProfiles';
import { KidsBotGame, type KidsBotId, type KidsBotResult } from './KidsBotGame';
import { KidsLessonGame } from './KidsLessonGame';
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
  getLessonsForPack,
  LESSON_PACKS,
  type KidsLessonPackId,
} from './lessonData';
import { OpeningCoachGame } from './OpeningCoachGame';
import {
  FREE_FOOD_PUZZLES,
  MATE_IN_1_PUZZLES,
  SAVE_PIECE_PUZZLES,
} from './puzzleData';
import { STAR_HUNT_LEVELS } from './starHuntData';
import { StarHuntGame } from './StarHuntGame';
import './kids.css';

interface KidsAppProps {
  profile: KidsProfile;
  onSwitchProfile: () => void;
  language: Language;
  onChangeLanguage: (language: Language) => void;
}

export function KidsApp({ profile, onSwitchProfile, language, onChangeLanguage }: KidsAppProps) {
  const t = useText();
  const lang = useLanguage();

  const [progress, setProgress] = useState<KidsProgress>(() => loadKidsProgress(profile.id));
  const [activeGame, setActiveGame] = useState<KidsGameId | null>(null);
  const [section, setSection] = useState<'learn' | 'bots' | 'adventure' | null>(null);
  const [fightNode, setFightNode] = useState<FightNode | null>(null);
  const [botStartId, setBotStartId] = useState<KidsBotId>('runa');
  const [unlockedModal, setUnlockedModal] = useState<KidSticker | null>(null);

  useEffect(() => {
    document.title = t('Skákævintýri ⭐', 'Chess Adventure ⭐');
  }, [t]);

  const updateProgress = (updater: (prev: KidsProgress) => KidsProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveKidsProgress(profile.id, next);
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
    _firstTime: boolean,
    streak: number,
  ) => {
    updateProgress((prev) => {
      const nextBest = Math.max(prev.bestStreak, streak);
      if (kind === 'free-food') {
        return {
          ...prev,
          stars: prev.stars + 1,
          bestStreak: nextBest,
          completedFreeFood: prev.completedFreeFood.includes(puzzleId)
            ? prev.completedFreeFood
            : [...prev.completedFreeFood, puzzleId],
        };
      }
      if (kind === 'save-piece') {
        return {
          ...prev,
          stars: prev.stars + 1,
          bestStreak: nextBest,
          completedSavePiece: prev.completedSavePiece.includes(puzzleId)
            ? prev.completedSavePiece
            : [...prev.completedSavePiece, puzzleId],
        };
      }
      return {
        ...prev,
        stars: prev.stars + 1,
        bestStreak: nextBest,
        completedMateIn1: prev.completedMateIn1.includes(puzzleId)
          ? prev.completedMateIn1
          : [...prev.completedMateIn1, puzzleId],
      };
    });
  };

  const handleSolvedLesson = (puzzleId: string, firstTime: boolean, streak: number) => {
    updateProgress((prev) => ({
      ...prev,
      stars: prev.stars + (firstTime ? 2 : 1),
      bestStreak: Math.max(prev.bestStreak, streak),
      completedLessons: prev.completedLessons.includes(puzzleId)
        ? prev.completedLessons
        : [...prev.completedLessons, puzzleId],
    }));
  };

  const handleCompleteOpeningCoach = () => {
    updateProgress((prev) => ({
      ...prev,
      stars: prev.stars + 3,
      openingCoachWins: prev.openingCoachWins + 1,
    }));
  };

  const handleWinBoss = (mode: BossModeId) => {
    updateProgress((prev) => ({
      ...prev,
      stars: prev.stars + 3,
      bossWins: {
        ...prev.bossWins,
        [mode]: (prev.bossWins[mode] ?? 0) + 1,
      },
    }));
  };

  const handleWinBot = (botId: KidsBotId) => {
    updateProgress((prev) => ({
      ...prev,
      stars: prev.stars + 3,
      botWins: {
        ...prev.botWins,
        [botId]: (prev.botWins[botId] ?? 0) + 1,
      },
    }));
  };

  const handleChallengeResult = (botId: KidsBotId, result: KidsBotResult) => {
    updateProgress((prev) => {
      const old = prev.botRecords[botId] ?? { wins: 0, losses: 0, draws: 0 };
      const record = {
        wins: old.wins + (result === 'win' ? 1 : 0),
        losses: old.losses + (result === 'loss' ? 1 : 0),
        draws: old.draws + (result === 'draw' ? 1 : 0),
      };
      const next = {
        ...prev,
        botRecords: { ...prev.botRecords, [botId]: record },
      };
      if (activeGame === 'adventure-boss' && fightNode && result === 'win') {
        if (!prev.adventureDone.includes(fightNode.id)) {
          next.stars = prev.stars + fightNode.stars;
          next.adventureDone = [...prev.adventureDone, fightNode.id];
        }
      }
      return next;
    });
  };

  const startTraining = (node: TrainNode) => {
    setActiveGame(node.game);
  };

  const startFight = (node: FightNode) => {
    setFightNode(node);
    setBotStartId(node.botId);
    setActiveGame('adventure-boss');
  };

  const toggleMute = () => {
    updateProgress((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const selectAvatar = (sticker: KidSticker) => {
    if (progress.stars < sticker.starsRequired) return;
    playKidsSound('star', progress.muted);
    updateProgress((prev) => ({ ...prev, avatarId: sticker.id }));
  };

  const openBots = (startBot: KidsBotId, mode: 'practice' | 'challenge' = 'practice') => {
    setBotStartId(startBot);
    setActiveGame(mode === 'challenge' ? 'bots-challenge' : 'bots');
  };

  const avatar = getAvatarSticker(progress.avatarId);
  const nextSticker = getNextSticker(progress.stars);

  const totalBossWins =
    (progress.bossWins.queenRook ?? 0) +
    (progress.bossWins.ladder ?? 0) +
    (progress.bossWins.queen ?? 0) +
    (progress.bossWins.pawnWar ?? 0);

  const totalBotWins = Object.values(progress.botWins).reduce((a, b) => a + b, 0);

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

  const renderPackCard = (pack: (typeof LESSON_PACKS)[number]) => {
    const packPuzzles = getLessonsForPack(pack.id);
    const doneCount = packPuzzles.filter((p) => progress.completedLessons.includes(p.id)).length;
    return (
      <button
        key={pack.id}
        type="button"
        className={`kids-game-card ${pack.colorClass}`}
        onClick={() => setActiveGame(`lesson:${pack.id}`)}
      >
        <div className="kids-card-emoji">{pack.emoji}</div>
        <div className="kids-card-body">
          <h3>{lang === 'en' ? pack.titleEn : pack.titleIs}</h3>
          <p>{lang === 'en' ? pack.descEn : pack.descIs}</p>
          <span className="kids-card-progress">
            ⭐ {doneCount} / {packPuzzles.length}
          </span>
        </div>
      </button>
    );
  };

  // Resolve active lesson or exam screen
  const activeLessonPackId: KidsLessonPackId | null =
    activeGame && activeGame.startsWith('lesson:')
      ? (activeGame.slice('lesson:'.length) as KidsLessonPackId)
      : null;

  const activeLessonMeta = activeLessonPackId
    ? LESSON_PACKS.find((p) => p.id === activeLessonPackId) ?? null
    : null;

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
          <KidsLanguageSwitch language={language} onChange={onChangeLanguage} />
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
            onClick={onSwitchProfile}
            title={t('Skipta um notanda', 'Switch player')}
          >
            <Users size={16} />
            <span>{profile.emoji} {profile.name}</span>
          </button>
        </div>
      </header>

      <main className="kids-main">
        {activeGame === null && section === null && (
          <div className="kids-hub">
            <div className="kids-hero">
              <h1>
                {t('Skákskóli og ævintýri!', 'Chess School & Adventure!')} {avatar.emoji}
              </h1>
              <p>{t('Hvað viltu gera?', 'What do you want to do?')}</p>
            </div>
            <div className="kids-menu-grid">
              <button type="button" className="kids-menu-card card-gold" onClick={() => setSection('adventure')}>
                <span className="kids-menu-emoji">🗺️</span>
                <strong>{t('Ævintýrið', 'The Adventure')}</strong>
                <span>{t('Sigraðu stjórana og vonda kallinn á kortinu!', 'Beat the bosses and the villain on the map!')}</span>
              </button>
              <button type="button" className="kids-menu-card card-green" onClick={() => setSection('learn')}>
                <span className="kids-menu-emoji">📚</span>
                <strong>{t('Æfa', 'Practise')}</strong>
                <span>{t('Lærðu skák skref fyrir skref og safnaðu stjörnum!', 'Learn chess step by step and collect stars!')}</span>
              </button>
              <button type="button" className="kids-menu-card card-purple" onClick={() => setSection('bots')}>
                <span className="kids-menu-emoji">♟️</span>
                <strong>{t('Tefla gegn tölvunni', 'Play against bots')}</strong>
                <span>{t('45 andstæðingar frá léttustu til þeirra erfiðustu!', '45 opponents from easiest to toughest!')}</span>
              </button>
            </div>
          </div>
        )}

        {activeGame === null && section === 'adventure' && (
          <AdventureMap
            progress={progress}
            avatarEmoji={avatar.emoji}
            onTrain={startTraining}
            onFight={startFight}
            onBack={() => setSection(null)}
          />
        )}

        {activeGame === null && section === 'bots' && (
          <div className="kids-hub">
            <button type="button" className="kids-btn kids-btn-soft" onClick={() => setSection(null)}>
              ← {t('Til baka', 'Back')}
            </button>
            <div className="kids-hero">
              <h1>♟️ {t('Tefla gegn tölvunni', 'Play against bots')}</h1>
              <p>{t('Veldu hvernig þú vilt tefla!', 'Choose how you want to play!')}</p>
            </div>
            <div className="kids-menu-grid">
              <button
                type="button"
                className="kids-menu-card card-sky"
                onClick={() => openBots('palli', 'practice')}
              >
                <span className="kids-menu-emoji">💡</span>
                <strong>{t('Tefla með hjálp', 'Play with help')}</strong>
                <span>
                  {t(
                    'Með þjálfaravörn, hjálp og afturköllun.',
                    'With Coach Guard, hints and take-backs.',
                  )}
                </span>
                <span className="kids-card-progress">
                  🏆 {totalBotWins} {t('sigrar alls', 'total wins')}
                </span>
              </button>
              <button
                type="button"
                className="kids-menu-card card-pink"
                onClick={() => openBots('palli', 'challenge')}
              >
                <span className="kids-menu-emoji">⚔️</span>
                <strong>{t('Alvöru leikur', 'Real game')}</strong>
                <span>{t('Engin hjálp og engin afturköllun!', 'No help and no take-backs!')}</span>
              </button>
            </div>
          </div>
        )}

        {activeGame === null && section === 'learn' && (
          <div className="kids-hub">
            <button type="button" className="kids-btn kids-btn-soft" onClick={() => setSection(null)}>
              ← {t('Til baka', 'Back')}
            </button>
            <div className="kids-hero">
              <h1>
                {t('Skákskóli og ævintýri!', 'Chess School & Adventure!')} {avatar.emoji}
              </h1>
              <p>
                {t(
                  'Veldu hvað þú vilt æfa — allt er opið, taktu það í þeirri röð sem þú vilt!',
                  'Pick what you want to practise — everything is open, in any order you like!',
                )}
              </p>
            </div>

            <h3 className="kids-group-title">{t('Grunnur', 'Basics')}</h3>
              <div className="kids-games-grid">
                <button
                  type="button"
                  className="kids-game-card card-sky"
                  onClick={() => setActiveGame('star-hunt')}
                >
                  <div className="kids-card-emoji">⭐</div>
                  <div className="kids-card-body">
                    <h3>{t('Lærðu alla 6 mennina!', 'Learn All 6 Pieces!')}</h3>
                    <p>
                      {t(
                        'Stjörnuveiði með peði, kóngi, hrók, biskupi, riddara og drottningu!',
                        'Star Hunt with Pawn, King, Rook, Bishop, Knight & Queen!',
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
                  <div className="kids-card-emoji">👸</div>
                  <div className="kids-card-body">
                    <h3>{t('Mát með drottningu & hrókum!', 'Queen & Rook Checkmate Boss!')}</h3>
                    <p>
                      {t(
                        'Æfðu Drottning + Hrók, 2 hróka (Stigamát), Mát með 1 drottningu og Peðastríð!',
                        'Practise Queen + Rook, 2 Rooks (Ladder Mate), Single Queen Mate, and Pawn War!',
                      )}
                    </p>
                    <span className="kids-card-progress">
                      🏆 {totalBossWins} {t('sigrar', 'wins')}
                    </span>
                  </div>
                </button>
              </div>

            <h3 className="kids-group-title">{t('Byrjun og leikáætlun', 'Openings & plans')}</h3>
              <div className="kids-games-grid">
                  <button
                    type="button"
                    className="kids-game-card card-gold kids-card-wide"
                    onClick={() => setActiveGame('opening-coach')}
                  >
                    <div className="kids-card-emoji">🌟</div>
                    <div className="kids-card-body">
                      <h3>{t('Byrjunarþjálfarinn (Gullnu reglurnar)', 'Opening Coach (5 Golden Rules)')}</h3>
                      <p>
                        {t(
                          'Tefldu raunverulega skák með lifandi tékklista: miðjupeð, riddarar/biskupar út, hrókera, hrókar í miðju og loft fyrir kónginn!',
                          'Play a real game with a live checklist: center pawn, Knights & Bishops out, castle, Rooks to center, and King luft!',
                        )}
                      </p>
                      <span className="kids-card-progress">
                        🏆 {progress.openingCoachWins} {t('kláraðar æfingar', 'completed')}
                      </span>
                    </div>
                  </button>
                {LESSON_PACKS.filter((p) => ['golden-rules','king-safety','scholars-mate','good-trades'].includes(p.id)).map(renderPackCard)}
              </div>

            <h3 className="kids-group-title">{t('Taktík', 'Tactics')}</h3>
              <div className="kids-games-grid">
                {LESSON_PACKS.filter((p) => ['forks','pins-skewers','mate-in-2'].includes(p.id)).map(renderPackCard)}
              </div>

            <h3 className="kids-group-title">{t('Meistaraþrautir', 'Master puzzles')}</h3>
              <div className="kids-games-grid">
                {LESSON_PACKS.filter((p) => ['mixed-master'].includes(p.id)).map(renderPackCard)}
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

        {activeGame === 'opening-coach' && (
          <OpeningCoachGame
            wins={progress.openingCoachWins}
            muted={progress.muted}
            onCompleteGoal={handleCompleteOpeningCoach}
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'adventure-boss' && fightNode && (
          <KidsBotGame
            key={`boss-${fightNode.id}`}
            mode="challenge"
            botWins={progress.botWins}
            botRecords={progress.botRecords}
            initialBotId={fightNode.botId}
            muted={progress.muted}
            onWinBot={handleWinBot}
            onChallengeResult={handleChallengeResult}
            onBack={() => setActiveGame(null)}
            fixedBot={{
              kindIs: FIGHT_KIND_META[fightNode.kind].labelIs,
              kindEn: FIGHT_KIND_META[fightNode.kind].labelEn,
              emoji: getFightBot(fightNode).emoji,
            }}
          />
        )}

        {(activeGame === 'bots' || activeGame === 'bots-challenge') && (
          <KidsBotGame
            key={activeGame}
            mode={activeGame === 'bots-challenge' ? 'challenge' : 'practice'}
            botWins={progress.botWins}
            botRecords={progress.botRecords}
            initialBotId={botStartId}
            muted={progress.muted}
            onWinBot={handleWinBot}
            onChallengeResult={handleChallengeResult}
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeLessonMeta && (
          <KidsLessonGame
            key={`lesson-${activeLessonMeta.id}`}
            puzzles={getLessonsForPack(activeLessonMeta.id)}
            packEmoji={activeLessonMeta.emoji}
            packTitleIs={activeLessonMeta.titleIs}
            packTitleEn={activeLessonMeta.titleEn}
            completedIds={progress.completedLessons}
            muted={progress.muted}
            onSolved={handleSolvedLesson}
            onBack={() => setActiveGame(null)}
          />
        )}
      </main>

      {activeGame !== null && activeGame !== 'adventure-boss' && activeGame !== 'bots-challenge' && (
        <FriendHelper emoji={avatar.emoji} stars={progress.stars} />
      )}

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
    </div>
  );
}
