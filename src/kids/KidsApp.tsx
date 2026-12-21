import { useEffect, useState } from 'react';
import { Users, Volume2, VolumeX } from 'lucide-react';
import { useLanguage, useText } from '../i18n';
import type { Language } from '../../shared/types';
import { AdventureMap } from './AdventureMap';
import { DevTools } from './DevTools';
import { FIGHT_KIND_META, FIGHT_STORY, fillName, GAME_END_LINES, getFightBot, HROLLUR_REACTION, type FightNode, type TrainNode } from './adventureData';
import { BossBattleGame, type BossModeId } from './BossBattleGame';
import { playKidsSound } from './kidsAudio';
import { FriendHelper } from './FriendHelper';
import { KidsLanguageSwitch } from './KidsLanguageSwitch';
import type { KidsProfile } from './kidsProfiles';
import { KidsBotGame, type KidsBotId, type KidsBotResult } from './KidsBotGame';
import { KIDS_BOTS } from './kidsBots';
import { KidsLessonGame } from './KidsLessonGame';
import { MateSchoolGame } from './MateSchoolGame';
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
  type MateSchoolModeId,
} from './kidsStorage';
import {
  getLessonsForPack,
  LESSON_PACKS,
  type KidsLessonPackId,
} from './lessonData';
import { OpeningCoachGame } from './OpeningCoachGame';
import {
  getGroupProgress,
  getNewPracticeRewards,
  getStarProgress,
  PRACTICE_GROUPS,
  type PracticeGroup,
} from './practiceRewards';
import { PuzzleWorldMap } from './PuzzleWorldMap';
import { PawnEndingGame } from './PawnEndingGame';
import { PAWN_ENDING_LEVELS } from './pawnEndingLevels';
import {
  getEquippedOutfit,
  getNewlyUnlockedOutfit,
  getWorldPlayTarget,
  type WorldPlayTarget,
  type Outfit,
  type PuzzleWorld,
} from './puzzleWorldData';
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
  const [section, setSection] = useState<'learn' | 'bots' | 'adventure' | 'worlds' | null>(null);
  const [activeWorld, setActiveWorld] = useState<PuzzleWorld | null>(null);
  const [worldTarget, setWorldTarget] = useState<WorldPlayTarget | null>(null);
  const [devUnlockAll, setDevUnlockAll] = useState(() => import.meta.env.DEV && window.localStorage.getItem('kids-dev-unlock-all') === '1');
  const [unlockedOutfit, setUnlockedOutfit] = useState<Outfit | null>(null);
  const [fightNode, setFightNode] = useState<FightNode | null>(null);
  const [trainNode, setTrainNode] = useState<TrainNode | null>(null);
  const [botStartId, setBotStartId] = useState<KidsBotId>('runa');
  const [unlockedModal, setUnlockedModal] = useState<KidSticker | null>(null);
  const [rewardModal, setRewardModal] = useState<PracticeGroup | null>(null);
  const [storyModal, setStoryModal] = useState<{ isText: string; enText: string; emoji: string; reaction?: { isText: string; enText: string }; generic?: boolean } | null>(null);

  useEffect(() => {
    document.title = t('Skákævintýri ⭐', 'Chess Adventure ⭐');
  }, [t]);

  useEffect(() => {
    if (activeGame === null) setTrainNode(null);
  }, [activeGame]);

  // Solving something inside the adventure also counts as done in Practice, but not the other way around.
  const withAdventureSolved = (prev: KidsProgress, puzzleId: string): KidsProgress => {
    if (!trainNode) return prev;
    const solved = prev.adventureSolved[trainNode.id] ?? [];
    if (solved.includes(puzzleId)) return prev;
    return { ...prev, adventureSolved: { ...prev.adventureSolved, [trainNode.id]: [...solved, puzzleId] } };
  };

  const adventureIds = (ids: string[]): string[] =>
    trainNode ? (progress.adventureSolved[trainNode.id] ?? []) : ids;

  const updateProgress = (updater: (prev: KidsProgress) => KidsProgress) => {
    setProgress((prev) => {
      let next = updater(prev);
      const newRewards = getNewPracticeRewards(next);
      if (newRewards.length > 0) {
        next = {
          ...next,
          stars: next.stars + newRewards.reduce((a, g) => a + g.bonusStars, 0),
          practiceRewards: [...next.practiceRewards, ...newRewards.map((g) => g.id)],
        };
        window.setTimeout(() => {
          playKidsSound('chest', next.muted);
          setRewardModal(newRewards[newRewards.length - 1]);
        }, 900);
      }
      saveKidsProgress(profile.id, next);
      const newlyUnlocked = getNewlyUnlockedSticker(prev.stars, next.stars);
      const newOutfit = getNewlyUnlockedOutfit(prev, next);
      if (newOutfit) {
        window.setTimeout(() => {
          playKidsSound('chest', next.muted);
          setUnlockedOutfit(newOutfit);
        }, 420);
      }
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
    updateProgress((prev) => withAdventureSolved({
      ...prev,
      stars: prev.stars + (firstTime ? 2 : 1),
      completedStarHunt: prev.completedStarHunt.includes(levelId)
        ? prev.completedStarHunt
        : [...prev.completedStarHunt, levelId],
    }, levelId));
  };

  const handleSolvedPuzzle = (
    kind: 'free-food' | 'save-piece' | 'mate-in-1',
    puzzleId: string,
    _firstTime: boolean,
    streak: number,
  ) => {
    updateProgress((prev) => {
      const nextBest = Math.max(prev.bestStreak, streak);
      let next: KidsProgress;
      if (kind === 'free-food') {
        next = {
          ...prev,
          stars: prev.stars + 1,
          bestStreak: nextBest,
          completedFreeFood: prev.completedFreeFood.includes(puzzleId)
            ? prev.completedFreeFood
            : [...prev.completedFreeFood, puzzleId],
        };
      } else if (kind === 'save-piece') {
        next = {
          ...prev,
          stars: prev.stars + 1,
          bestStreak: nextBest,
          completedSavePiece: prev.completedSavePiece.includes(puzzleId)
            ? prev.completedSavePiece
            : [...prev.completedSavePiece, puzzleId],
        };
      } else {
        next = {
          ...prev,
          stars: prev.stars + 1,
          bestStreak: nextBest,
          completedMateIn1: prev.completedMateIn1.includes(puzzleId)
            ? prev.completedMateIn1
            : [...prev.completedMateIn1, puzzleId],
        };
      }
      return withAdventureSolved(next, puzzleId);
    });
  };

  const handleSolvedLesson = (puzzleId: string, firstTime: boolean, streak: number) => {
    updateProgress((prev) => withAdventureSolved({
      ...prev,
      stars: prev.stars + (firstTime ? 2 : 1),
      bestStreak: Math.max(prev.bestStreak, streak),
      completedLessons: prev.completedLessons.includes(puzzleId)
        ? prev.completedLessons
        : [...prev.completedLessons, puzzleId],
    }, puzzleId));
  };

  const handleSolvedPawnEnding = (levelId: string, firstTime: boolean) => {
    updateProgress((prev) => ({
      ...prev,
      stars: prev.stars + (firstTime ? 2 : 1),
      completedPawnEndings: prev.completedPawnEndings.includes(levelId)
        ? prev.completedPawnEndings
        : [...prev.completedPawnEndings, levelId],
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

  const handleWinMateSchool = (mode: MateSchoolModeId) => {
    updateProgress((prev) => {
      const earlier = prev.mateSchoolWins[mode] ?? 0;
      return {
        ...prev,
        stars: prev.stars + (earlier === 0 ? 5 : 1),
        mateSchoolWins: { ...prev.mateSchoolWins, [mode]: earlier + 1 },
      };
    });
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

    const firstAdventureWin =
      activeGame === 'adventure-boss' && fightNode && result === 'win' && !progress.adventureDone.includes(fightNode.id);
    const story = firstAdventureWin && fightNode ? FIGHT_STORY[fightNode.id] : undefined;
    if (story && fightNode) {
      const reaction = HROLLUR_REACTION[fightNode.id];
      window.setTimeout(() => setStoryModal({ ...story, emoji: getFightBot(fightNode).emoji, reaction }), 1200);
      return;
    }

    const lines = GAME_END_LINES[result];
    const line = lines[Math.floor(Math.random() * lines.length)];
    const botEmoji = KIDS_BOTS.find((b) => b.id === botId)?.emoji ?? '🤖';
    window.setTimeout(() => setStoryModal({ ...line, emoji: botEmoji, generic: true }), 1200);
  };

  const startTraining = (node: TrainNode) => {
    setTrainNode(node);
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

  const equipOutfit = (outfit: Outfit | null) => {
    playKidsSound('star', progress.muted);
    updateProgress((prev) => ({ ...prev, outfitId: outfit ? outfit.id : '' }));
  };

  const openBots = (startBot: KidsBotId, mode: 'practice' | 'challenge' = 'practice') => {
    setBotStartId(startBot);
    setActiveGame(mode === 'challenge' ? 'bots-challenge' : 'bots');
  };

  const avatar = getAvatarSticker(progress.avatarId);
  const outfit = getEquippedOutfit(progress);
  const avatarWithOutfit = `${avatar.emoji}${outfit ? outfit.emoji : ''}`;
  const nextSticker = getNextSticker(progress.stars);
  const starProgress = getStarProgress(progress);
  const starProgressPct = Math.round((starProgress.earned / Math.max(1, starProgress.total)) * 100);

  const renderGroupTitle = (groupId: string) => {
    const group = PRACTICE_GROUPS.find((g) => g.id === groupId);
    if (!group) return null;
    const { done, total } = getGroupProgress(group, progress);
    const rewarded = progress.practiceRewards.includes(group.id);
    return (
      <h3 className="kids-group-title">
        {lang === 'en' ? group.nameEn : group.nameIs}
        <span className={`kids-group-reward ${rewarded ? 'got' : ''}`}>
          {rewarded
            ? `${group.emoji} ${lang === 'en' ? group.rewardEn : group.rewardIs} ✅`
            : `🔒 ${done}/${total} · ${group.emoji} +${group.bonusStars} ⭐`}
        </span>
      </h3>
    );
  };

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
          <span className="kids-avatar-bubble">{avatarWithOutfit}</span>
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
        {import.meta.env.DEV && (
          <DevTools
            unlockAll={devUnlockAll}
            onToggleUnlockAll={() => {
              const next = !devUnlockAll;
              window.localStorage.setItem('kids-dev-unlock-all', next ? '1' : '0');
              setDevUnlockAll(next);
            }}
            updateProgress={updateProgress}
            onResetProfile={() => {
              if (window.confirm('Núllstilla allan prófílinn?')) updateProgress(() => loadKidsProgress('__dev-reset__'));
            }}
            onPreviewStory={setStoryModal}
          />
        )}
        {activeGame === null && section === null && (
          <div className="kids-hub">
            <div className="kids-hero">
              <h1>
                {t(`Hæ, ${profile.name}! Skákskóli og ævintýri!`, `Hi, ${profile.name}! Chess School & Adventure!`)} {avatar.emoji}
              </h1>
              <p>{t(`Hvað viltu gera í dag, ${profile.name}?`, `What do you want to do today, ${profile.name}?`)}</p>
              <div className="kids-total-stars" title={t('Stjörnur sem þú hefur safnað af þeim sem hægt er að fá', 'Stars you collected out of all you can earn')}>
                <strong>
                  ⭐ {starProgress.earned} / {starProgress.total}
                </strong>
                <div className="kids-world-bar">
                  <div className="kids-world-bar-fill" style={{ width: `${starProgressPct}%` }} />
                </div>
                <span>
                  {t(`Eftir að safna: ${starProgress.total - starProgress.earned} ⭐`, `Still to collect: ${starProgress.total - starProgress.earned} ⭐`)}
                </span>
              </div>
            </div>
            <div className="kids-menu-grid">
              <button type="button" className="kids-menu-card card-gold" onClick={() => setSection('adventure')}>
                <span className="kids-menu-emoji">🗺️</span>
                <strong>{t('Ævintýrið', 'The Adventure')}</strong>
                <span>{t('Sigraðu stjórana og vonda kallinn á kortinu!', 'Beat the bosses and the villain on the map!')}</span>
              </button>
              <button type="button" className="kids-menu-card card-sky" onClick={() => setSection('worlds')}>
                <span className="kids-menu-emoji">🧭</span>
                <strong>{t('Þrautaheimar', 'Puzzle Worlds')}</strong>
                <span>{t('Veldu búning og leystu þrautir í heimi með þema!', 'Pick an outfit and solve puzzles in a themed world!')}</span>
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
            unlockAll={devUnlockAll}
            progress={progress}
            avatarEmoji={avatar.emoji}
            onTrain={startTraining}
            onFight={startFight}
            onBack={() => setSection(null)}
            playerName={profile.name}
            onIntroSeen={() => updateProgress((prev) => ({ ...prev, introSeen: true }))}
          />
        )}

        {activeGame === null && section === 'worlds' && activeWorld === null && (
          <PuzzleWorldMap
            progress={progress}
            avatarEmoji={avatar.emoji}
            playerName={profile.name}
            onPlay={(world) => {
              setWorldTarget(getWorldPlayTarget(world, progress));
              setActiveWorld(world);
            }}
            onEquip={equipOutfit}
            onBack={() => setSection(null)}
          />
        )}

        {activeGame === null && section === 'worlds' && activeWorld !== null && worldTarget?.type === 'puzzles' && (
          <KidsLessonGame
            key={`world-${activeWorld.id}`}
            puzzles={worldTarget.puzzles}
            packEmoji={activeWorld.emoji}
            packTitleIs={activeWorld.nameIs}
            packTitleEn={activeWorld.nameEn}
            completedIds={progress.completedLessons}
            playerName={profile.name}
            muted={progress.muted}
            onSolved={handleSolvedLesson}
            onBack={() => setActiveWorld(null)}
          />
        )}

        {activeGame === null && section === 'worlds' && activeWorld !== null && worldTarget?.type === 'mate-school' && (
          <MateSchoolGame
            unlockAll={devUnlockAll}
            key={`world-mate-${activeWorld.id}-${worldTarget.mode}`}
            initialMode={worldTarget.mode}
            playerName={profile.name}
            wins={progress.mateSchoolWins}
            muted={progress.muted}
            onWin={handleWinMateSchool}
            onBack={() => setActiveWorld(null)}
          />
        )}

        {activeGame === null && section === 'bots' && (
          <div className="kids-hub">
            <button type="button" className="kids-btn kids-btn-soft" onClick={() => setSection(null)}>
              ← {t('Til baka', 'Back')}
            </button>
            <div className="kids-hero">
              <h1>♟️ {t('Tefla gegn tölvunni', 'Play against bots')}</h1>
              <p>{t(`Veldu hvernig þú vilt tefla, ${profile.name}!`, `Choose how you want to play, ${profile.name}!`)}</p>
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
                  `Hæ, ${profile.name}! Veldu hvað þú vilt æfa — allt er opið, taktu það í þeirri röð sem þú vilt!`,
                  `Hi, ${profile.name}! Pick what you want to practise — everything is open, in any order you like!`,
                )}
              </p>
            </div>

            {renderGroupTitle('basics')}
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

            {renderGroupTitle('openings')}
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

            {renderGroupTitle('tactics')}
              <div className="kids-games-grid">
                {LESSON_PACKS.filter((p) => ['forks','pins-skewers','mate-in-2'].includes(p.id)).map(renderPackCard)}
              </div>

            {renderGroupTitle('mates')}
              <div className="kids-games-grid">
                <button
                  type="button"
                  className="kids-game-card card-orange kids-card-wide"
                  onClick={() => setActiveGame('mate-school')}
                >
                  <div className="kids-card-emoji">🎓</div>
                  <div className="kids-card-body">
                    <h3>{t('Mátskólinn: 2 hrókar, drottning og 1 hrókur', 'Mate School: 2 Rooks, Queen and 1 Rook')}</h3>
                    <p>
                      {t(
                        'Lærðu skref fyrir skref að máta — hver æfing opnast þegar þú hefur klárað þá á undan!',
                        'Learn to checkmate step by step — each lesson opens when you finish the one before!',
                      )}
                    </p>
                    <span className="kids-card-progress">
                      🏆 {Object.values(progress.mateSchoolWins).reduce((a, b) => a + b, 0)} {t('sigrar', 'wins')}
                    </span>
                  </div>
                </button>
                {LESSON_PACKS.filter((p) => ['basic-mates','mate-patterns'].includes(p.id)).map(renderPackCard)}
              </div>

            {renderGroupTitle('pawns')}
              <div className="kids-games-grid">
                <button
                  type="button"
                  className="kids-game-card card-green kids-card-wide"
                  onClick={() => setActiveGame('pawn-school')}
                >
                  <div className="kids-card-emoji">♟️</div>
                  <div className="kids-card-body">
                    <h3>{t('Peðsendatafl: spilaðu peðið upp!', 'Pawn endings: play the pawn up!')}</h3>
                    <p>
                      {t(
                        'Tefldu þar til peðið verður drottning — og lærðu líka að verjast og halda jafntefli!',
                        'Play until the pawn becomes a Queen — and learn to defend and hold the draw too!',
                      )}
                    </p>
                    <span className="kids-card-progress">
                      ⭐ {progress.completedPawnEndings.length} / {PAWN_ENDING_LEVELS.length}
                    </span>
                  </div>
                </button>
                {LESSON_PACKS.filter((p) => ['pawn-endings'].includes(p.id)).map(renderPackCard)}
              </div>

            {renderGroupTitle('traps')}
              <div className="kids-games-grid">
                {LESSON_PACKS.filter((p) => ['opening-traps'].includes(p.id)).map(renderPackCard)}
              </div>

            {renderGroupTitle('master')}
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
            completedIds={adventureIds(progress.completedStarHunt)}
            muted={progress.muted}
            onCompleteLevel={handleCompleteStarHunt}
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'free-food' && (
          <KidsPuzzleGame
            key="free-food"
            kind="free-food"
            completedIds={adventureIds(progress.completedFreeFood)}
            playerName={profile.name}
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
            completedIds={adventureIds(progress.completedSavePiece)}
            playerName={profile.name}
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
            completedIds={adventureIds(progress.completedMateIn1)}
            playerName={profile.name}
            muted={progress.muted}
            onSolved={(id, firstTime, streak) =>
              handleSolvedPuzzle('mate-in-1', id, firstTime, streak)
            }
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'mate-school' && (
          <MateSchoolGame
            unlockAll={devUnlockAll}
            playerName={profile.name}
            wins={progress.mateSchoolWins}
            muted={progress.muted}
            onWin={handleWinMateSchool}
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'pawn-school' && (
          <PawnEndingGame
            completedIds={progress.completedPawnEndings}
            playerName={profile.name}
            muted={progress.muted}
            onSolved={handleSolvedPawnEnding}
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'boss' && (
          <BossBattleGame
            bossWins={progress.bossWins}
            playerName={profile.name}
            muted={progress.muted}
            onWinBoss={handleWinBoss}
            onBack={() => setActiveGame(null)}
          />
        )}

        {activeGame === 'opening-coach' && (
          <OpeningCoachGame
            wins={progress.openingCoachWins}
            playerName={profile.name}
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
            strengthBotId={fightNode.strengthBotId}
            playerName={profile.name}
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
            playerName={profile.name}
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
            completedIds={adventureIds(progress.completedLessons)}
            playerName={profile.name}
            muted={progress.muted}
            onSolved={handleSolvedLesson}
            onBack={() => setActiveGame(null)}
          />
        )}
      </main>

      {activeGame !== null && activeGame !== 'adventure-boss' && activeGame !== 'bots-challenge' && (
        <FriendHelper emoji={avatar.emoji} stars={progress.stars} playerName={profile.name} />
      )}

      {rewardModal && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true">
          <div className="kids-modal-card kids-unlock-modal">
            <div className="kids-unlock-emoji">{rewardModal.emoji}</div>
            <h2>{t(`Verðlaun, ${profile.name}! Þú kláraðir allt! 🏅`, `Reward, ${profile.name}! You finished everything! 🏅`)}</h2>
            <p className="kids-unlock-name">
              {lang === 'en' ? rewardModal.rewardEn : rewardModal.rewardIs} (+{rewardModal.bonusStars} ⭐)
            </p>
            <p>{lang === 'en' ? rewardModal.nameEn : rewardModal.nameIs}</p>
            <div className="kids-modal-actions">
              <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={() => setRewardModal(null)}>
                {t('Frábært!', 'Awesome!')}
              </button>
            </div>
          </div>
        </div>
      )}

      {storyModal && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true">
          <div className="kids-modal-card kids-unlock-modal">
            <div className="kids-unlock-emoji">{storyModal.emoji}</div>
            <h2>{storyModal.generic ? t('💬 Eftir skákina', '💬 After the game') : `📖 ${t('Sagan heldur áfram...', 'The story continues...')}`}</h2>
            <p>{fillName(lang === 'en' ? storyModal.enText : storyModal.isText, profile.name)}</p>
            {storyModal.reaction && (
              <p className="kids-hrollur-says">😈 {fillName(lang === 'en' ? storyModal.reaction.enText : storyModal.reaction.isText, profile.name)}</p>
            )}
            <div className="kids-modal-actions">
              <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={() => setStoryModal(null)}>
                {t('Áfram!', 'Onward!')}
              </button>
            </div>
          </div>
        </div>
      )}

      {unlockedOutfit && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true">
          <div className="kids-modal-card kids-unlock-modal">
            <div className="kids-unlock-emoji">{unlockedOutfit.emoji}</div>
            <h2>{t(`Nýr búningur fyrir þig, ${profile.name}!! 🎉`, `New outfit unlocked for you, ${profile.name}!! 🎉`)}</h2>
            <p className="kids-unlock-name">
              {lang === 'en' ? unlockedOutfit.nameEn : unlockedOutfit.nameIs}
            </p>
            <div className="kids-modal-actions">
              <button
                type="button"
                className="kids-btn kids-btn-success kids-btn-lg"
                onClick={() => {
                  equipOutfit(unlockedOutfit);
                  setUnlockedOutfit(null);
                }}
              >
                {t('Vera í honum!', 'Wear it!')} {unlockedOutfit.emoji}
              </button>
              <button type="button" className="kids-btn kids-btn-soft" onClick={() => setUnlockedOutfit(null)}>
                {t('Áfram!', 'Keep playing!')}
              </button>
            </div>
          </div>
        </div>
      )}

      {unlockedModal && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true">
          <div className="kids-modal-card kids-unlock-modal">
            <div className="kids-unlock-emoji">{unlockedModal.emoji}</div>
            <h2>{t(`Nýr skákvinur fyrir þig, ${profile.name}!! 🎉`, `New Chess Friend unlocked for you, ${profile.name}!! 🎉`)}</h2>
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
