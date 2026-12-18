import { useEffect, useState } from 'react';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import { useLanguage, useText } from '../i18n';
import { BossBattleGame, type BossModeId } from './BossBattleGame';
import { playKidsSound } from './kidsAudio';
import { KidsBotGame, type KidsBotId } from './KidsBotGame';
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
  getBeltTestPuzzles,
  getLessonsForPack,
  LESSON_PACKS,
  type KidsBeltId,
  type KidsLessonPackId,
  type KidsLessonPuzzle,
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
  onExitKidsMode: () => void;
}

interface BeltMeta {
  id: KidsBeltId;
  emoji: string;
  colorClass: string;
  shortIs: string;
  shortEn: string;
  titleIs: string;
  titleEn: string;
  subtitleIs: string;
  subtitleEn: string;
  eloHint: string;
  defaultBotId: KidsBotId;
}

const BELTS: BeltMeta[] = [
  {
    id: 1,
    emoji: '⚪',
    colorClass: 'belt-white',
    shortIs: 'Stig 1',
    shortEn: 'Stage 1',
    titleIs: 'Hvítt belti — Grunnur',
    titleEn: 'White Belt — Basics',
    subtitleIs: 'Lærðu alla 6 leikmennina, ókeypis mat, mát í 1 og drottningarmát!',
    subtitleEn: 'Learn all 6 pieces, free captures, Mate in 1, and Queen & Rook mates!',
    eloHint: '300–500',
    defaultBotId: 'palli',
  },
  {
    id: 2,
    emoji: '🟡',
    colorClass: 'belt-yellow',
    shortIs: 'Stig 2',
    shortEn: 'Stage 2',
    titleIs: 'Gult belti — Gullnu reglurnar',
    titleEn: 'Yellow Belt — Golden Rules',
    subtitleIs: 'Liðsskipan, hrókera, hrókar í miðju, loft fyrir kónginn og góð skipti!',
    subtitleEn: 'Development, castling, rooks to center, king luft, and smart trades!',
    eloHint: '500–750',
    defaultBotId: 'runa',
  },
  {
    id: 3,
    emoji: '🟢',
    colorClass: 'belt-green',
    shortIs: 'Stig 3',
    shortEn: 'Stage 3',
    titleIs: 'Grænt belti — Taktík',
    titleEn: 'Green Belt — Tactics',
    subtitleIs: 'Gafflar, leppun, röntgen-árásir, fjarlægja varnarmann og mát í 2!',
    subtitleEn: 'Forks, pins, skewers, removing defenders, and forced Mate in 2!',
    eloHint: '750–1000',
    defaultBotId: 'benni',
  },
  {
    id: 4,
    emoji: '🔵',
    colorClass: 'belt-blue',
    shortIs: 'Stig 4',
    shortEn: 'Stage 4',
    titleIs: 'Blátt belti — Skákmeistari',
    titleEn: 'Blue Belt — Master',
    subtitleIs: 'Óvæntar meistaraþrautir án vísbendinga og skákbótar upp í 1200!',
    subtitleEn: 'Mystery master puzzles with no theme hints & chess bots up to 1200!',
    eloHint: '1000–1200+',
    defaultBotId: 'halla',
  },
];

export function KidsApp({ onExitKidsMode }: KidsAppProps) {
  const t = useText();
  const lang = useLanguage();

  const [progress, setProgress] = useState<KidsProgress>(loadKidsProgress);
  const [activeGame, setActiveGame] = useState<KidsGameId | null>(null);
  const [examPuzzles, setExamPuzzles] = useState<KidsLessonPuzzle[]>([]);
  const [botStartId, setBotStartId] = useState<KidsBotId>('runa');
  const [unlockedModal, setUnlockedModal] = useState<KidSticker | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);

  const buildStage1ExamPuzzles = (): KidsLessonPuzzle[] => {
    const ffPicks = [FREE_FOOD_PUZZLES[0], FREE_FOOD_PUZZLES[5]].map((p, i) => ({
      id: `exam-b1-ff-${i + 1}`,
      packId: 'good-trades' as KidsLessonPackId,
      belt: 1 as KidsBeltId,
      fen: p.fen,
      solutionUci: [`${p.hintFrom}${p.hintTo}`],
      titleIs: 'Ókeypis matur!',
      titleEn: 'Free Food!',
      promptIs: p.promptIs,
      promptEn: p.promptEn,
      hintIs: 'Finndu svarta manninn sem enginn ver og dreptu hann!',
      hintEn: 'Find the undefended Black piece and capture it!',
      explainIs: 'Glæsilegt! Þú fannst ókeypis manninn!',
      explainEn: 'Awesome! You spotted the free piece!',
    }));
    const m1Picks = [MATE_IN_1_PUZZLES[0], MATE_IN_1_PUZZLES[4], MATE_IN_1_PUZZLES[10]].map(
      (p, i) => ({
        id: `exam-b1-m1-${i + 1}`,
        packId: 'mate-in-2' as KidsLessonPackId,
        belt: 1 as KidsBeltId,
        fen: p.fen,
        solutionUci: [`${p.hintFrom}${p.hintTo}`],
        acceptAnyMate: true,
        titleIs: 'Mát í 1!',
        titleEn: 'Mate in 1!',
        promptIs: p.promptIs,
        promptEn: p.promptEn,
        hintIs: 'Finndu leikinn sem gefur skákmát strax!',
        hintEn: 'Find the move that delivers instant checkmate!',
        explainIs: 'Skákmát!! Frábærlega gert!',
        explainEn: 'Checkmate!! Amazing job!',
      }),
    );
    return [...ffPicks, ...m1Picks];
  };

  const startBeltExam = (belt: KidsBeltId) => {
    const list = belt === 1 ? buildStage1ExamPuzzles() : getBeltTestPuzzles(belt, true);
    setExamPuzzles(list);
    setActiveGame(`exam:${belt}`);
  };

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

  const selectBelt = (belt: KidsBeltId) => {
    updateProgress((prev) => ({ ...prev, selectedBelt: belt }));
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

  const handlePassBeltExam = (belt: KidsBeltId) => {
    updateProgress((prev) => {
      const alreadyEarned = prev.earnedBelts.includes(belt);
      return {
        ...prev,
        stars: prev.stars + (alreadyEarned ? 2 : 5),
        earnedBelts: alreadyEarned ? prev.earnedBelts : [...prev.earnedBelts, belt],
      };
    });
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

  const toggleMute = () => {
    updateProgress((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const selectAvatar = (sticker: KidSticker) => {
    if (progress.stars < sticker.starsRequired) return;
    playKidsSound('star', progress.muted);
    updateProgress((prev) => ({ ...prev, avatarId: sticker.id }));
  };

  const openBots = (startBot: KidsBotId) => {
    setBotStartId(startBot);
    setActiveGame('bots');
  };

  const avatar = getAvatarSticker(progress.avatarId);
  const nextSticker = getNextSticker(progress.stars);
  const activeBelt = BELTS.find((b) => b.id === progress.selectedBelt) ?? BELTS[0];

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

  const activeBeltPacks = LESSON_PACKS.filter((p) => p.belt === activeBelt.id);

  // Resolve active lesson or exam screen
  const activeLessonPackId: KidsLessonPackId | null =
    activeGame && activeGame.startsWith('lesson:')
      ? (activeGame.slice('lesson:'.length) as KidsLessonPackId)
      : null;

  const activeExamBeltId: KidsBeltId | null =
    activeGame && activeGame.startsWith('exam:')
      ? (Number(activeGame.slice('exam:'.length)) as KidsBeltId)
      : null;

  const activeLessonMeta = activeLessonPackId
    ? LESSON_PACKS.find((p) => p.id === activeLessonPackId) ?? null
    : null;

  const activeExamBeltMeta = activeExamBeltId
    ? BELTS.find((b) => b.id === activeExamBeltId) ?? null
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
                {t('Skákskóli og ævintýri!', 'Chess School & Adventure!')} {avatar.emoji}
              </h1>
              <p>
                {t(
                  'Veldu þitt stig — lærðu skák skref fyrir skref og safnaðu beltum og stjörnum!',
                  'Pick your stage — learn real chess step by step and earn belts & stars!',
                )}
              </p>
            </div>

            {/* 4-Belt Stage Switcher */}
            <div className="kids-belt-bar" role="tablist" aria-label={t('Erfiðleikastig', 'Difficulty stages')}>
              {BELTS.map((b) => {
                const earned = progress.earnedBelts.includes(b.id);
                const isSelected = activeBelt.id === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`kids-belt-tab ${b.colorClass} ${isSelected ? 'active' : ''}`}
                    onClick={() => selectBelt(b.id)}
                  >
                    <span className="kids-belt-emoji">{b.emoji}</span>
                    <span className="kids-belt-label">
                      <strong>{lang === 'en' ? b.shortEn : b.shortIs}</strong>
                      <span className="kids-belt-elo">~{b.eloHint}</span>
                    </span>
                    {earned && <span className="kids-belt-check" title={t('Belti unnið!', 'Belt earned!')}>🏅</span>}
                  </button>
                );
              })}
            </div>

            {/* Active Belt Banner */}
            <div className={`kids-belt-banner ${activeBelt.colorClass}`}>
              <div>
                <h2>
                  {activeBelt.emoji} {lang === 'en' ? activeBelt.titleEn : activeBelt.titleIs}
                </h2>
                <p>{lang === 'en' ? activeBelt.subtitleEn : activeBelt.subtitleIs}</p>
              </div>
              <button
                type="button"
                className="kids-btn kids-btn-success"
                onClick={() => startBeltExam(activeBelt.id)}
              >
                🏅{' '}
                {progress.earnedBelts.includes(activeBelt.id)
                  ? t('Endurtaka beltispróf', 'Retake belt test')
                  : t('Taka beltispróf (5 þrautir)', 'Take belt test (5 puzzles)')}
              </button>
            </div>

            {/* Stage 1 Cards */}
            {activeBelt.id === 1 && (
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
            )}

            {/* Stage 2, 3 & 4 Cards */}
            {activeBelt.id >= 2 && (
              <div className="kids-games-grid">
                {/* Featured Opening Coach on Stage 2 */}
                {activeBelt.id === 2 && (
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
                )}

                {activeBeltPacks.map((pack) => {
                  const packPuzzles = getLessonsForPack(pack.id);
                  const doneCount = packPuzzles.filter((p) =>
                    progress.completedLessons.includes(p.id),
                  ).length;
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
                })}

                {/* Tiered Chess Bots card accessible on Stages 2, 3 & 4 */}
                <button
                  type="button"
                  className="kids-game-card card-purple kids-card-wide"
                  onClick={() => openBots(activeBelt.defaultBotId)}
                >
                  <div className="kids-card-emoji">🤖</div>
                  <div className="kids-card-body">
                    <h3>{t('Tefla gegn skákbótum (400 – 1200)', 'Play Tiered Chess Bots (400 – 1200)')}</h3>
                    <p>
                      {t(
                        '5 mismunandi keppinautar (Palli 400 → Meistari Máni 1200) með valfrjálsri þjálfaravörn og hjálp!',
                        '5 fun opponents (Paul 400 → Master Max 1200) with optional Coach Guard and hints!',
                      )}
                    </p>
                    <span className="kids-card-progress">
                      🏆 {totalBotWins} {t('sigrar alls', 'total wins')}
                    </span>
                  </div>
                </button>
              </div>
            )}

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

        {activeGame === 'bots' && (
          <KidsBotGame
            botWins={progress.botWins}
            initialBotId={botStartId}
            muted={progress.muted}
            onWinBot={handleWinBot}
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

        {activeExamBeltMeta && examPuzzles.length > 0 && (
          <KidsLessonGame
            key={`exam-${activeExamBeltMeta.id}-${examPuzzles[0]?.id ?? ''}`}
            puzzles={examPuzzles}
            packEmoji={activeExamBeltMeta.emoji}
            packTitleIs={activeExamBeltMeta.titleIs}
            packTitleEn={activeExamBeltMeta.titleEn}
            completedIds={progress.completedLessons}
            muted={progress.muted}
            examConfig={{
              belt: activeExamBeltMeta.id,
              beltEmoji: activeExamBeltMeta.emoji,
              beltNameIs: activeExamBeltMeta.titleIs,
              beltNameEn: activeExamBeltMeta.titleEn,
              onPassExam: handlePassBeltExam,
            }}
            onSolved={handleSolvedLesson}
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
