import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLanguage, useText } from '../i18n';
import {
  ADVENTURE_WORLDS,
  ALL_ADVENTURE_NODES,
  FIGHT_KIND_META,
  fillName,
  getEarnedGear,
  getHeroRank,
  HERO_GEAR,
  FIGHT_STORY,
  HROLLUR_REACTION,
  INTRO_STORY,
  WORLD_STORY,
  getVisibleNodes,
  getFightBot,
  getTrainingDone,
  getWorldName,
  isNodeDone,
  isNodeOpen,
  type AdventureNode,
  type FightNode,
  type TrainNode,
} from './adventureData';
import type { KidsProgress } from './kidsStorage';
import './kids.css';

interface AdventureMapProps {
  progress: KidsProgress;
  avatarEmoji: string;
  onTrain: (node: TrainNode) => void;
  onFight: (node: FightNode) => void;
  onBack: () => void;
  playerName: string;
  onIntroSeen: () => void;
  unlockAll?: boolean;
}

export function AdventureMap({ progress, avatarEmoji, onTrain, onFight, onBack, playerName, onIntroSeen, unlockAll = false }: AdventureMapProps) {
  const t = useText();
  const lang = useLanguage();
  const [introOpen, setIntroOpen] = useState(!progress.introSeen);
  const story = (text: { isText: string; enText: string }) => fillName(lang === 'en' ? text.enText : text.isText, playerName);

  const pastStories = ALL_ADVENTURE_NODES.filter((node) => node.type === 'fight' && isNodeDone(node, progress) && FIGHT_STORY[node.id]);

  const closeIntro = () => {    setIntroOpen(false);
    if (!progress.introSeen) onIntroSeen();
  };
  const earned = getEarnedGear(progress);
  const rank = getHeroRank(progress);

  const renderNode = (node: AdventureNode) => {
    const done = isNodeDone(node, progress);
    const open = isNodeOpen(node, progress, unlockAll);
    const state = done ? 'done' : open ? 'open' : 'locked';

    if (node.type === 'train') {
      const have = Math.min(getTrainingDone(node, progress), node.need);
      return (
        <button
          key={node.id}
          type="button"
          disabled={!open}
          className={`kids-map-node train ${state}`}
          onClick={() => onTrain(node)}
        >
          <span className="kids-map-emoji">{open || done ? node.emoji : '🔒'}</span>
          <span className="kids-map-name">{lang === 'en' ? node.nameEn : node.nameIs}</span>
          <span className="kids-map-sub">
            {t('Æfing', 'Practice')} {have}/{node.need} {done ? '✅' : ''}
          </span>
        </button>
      );
    }

    const bot = getFightBot(node);
    const meta = FIGHT_KIND_META[node.kind];
    return (
      <button
        key={node.id}
        type="button"
        disabled={!open}
        className={`kids-map-node fight ${node.kind} ${state}`}
        onClick={() => onFight(node)}
      >
        <span className="kids-map-emoji">{open || done ? bot.emoji : '🔒'}</span>
        <span className="kids-map-name">{lang === 'en' ? bot.nameEn : bot.nameIs}</span>
        <span className="kids-map-sub">
          {meta.emoji} {lang === 'en' ? meta.labelEn : meta.labelIs} {done ? '✅' : `· ${node.stars} ⭐`}
        </span>
      </button>
    );
  };

  return (
    <div className="kids-hub">
      <div className="kids-adventure-nav">
        <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
          <ArrowLeft size={18} /> {t('Til baka', 'Back')}
        </button>
        <button type="button" className="kids-btn kids-btn-soft" onClick={() => setIntroOpen(true)}>
          📖 {t('Sagan', 'Story')}
        </button>
      </div>
      {introOpen && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true">
          <div className="kids-modal-card kids-unlock-modal">
            <div className="kids-unlock-emoji">😈</div>
            <h2>📖 {t('Sagan af Hroll', 'The story of Dread')}</h2>
            {INTRO_STORY.map((part) => (
              <p key={part.isText}>{story(part)}</p>
            ))}
            {pastStories.map((node) => (
              <p key={node.id} className="kids-map-story-done">
                📖 {story(FIGHT_STORY[node.id])}
                {HROLLUR_REACTION[node.id] && (
                  <>
                    <br />
                    😈 {story(HROLLUR_REACTION[node.id])}
                  </>
                )}
              </p>
            ))}
            <div className="kids-modal-actions">
              <button type="button" className="kids-btn kids-btn-success kids-btn-lg" onClick={closeIntro}>
                {t('Af stað!', 'Let’s go!')}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="kids-hero">
        <h1>🗺️ {t('Ævintýrakortið', 'Adventure Map')}</h1>
        <p>
          {t(
            `Af stað, ${playerName}! Æfðu þig, sigraðu skúrkana og stjórana — og loks Risastjórann!`,
            `Let’s go, ${playerName}! Practise, beat the henchmen and bosses — and finally the Giant Boss!`,
          )}
        </p>
      </div>

      <div className="kids-hero-panel">
        <span className="kids-hero-avatar">{avatarEmoji}</span>
        <div>
          <strong>{lang === 'en' ? rank.nameEn : rank.nameIs}</strong>
          <div className="kids-hero-gear">
            {HERO_GEAR.map((g) => (
              <span
                key={g.afterNodeId}
                className={earned.includes(g) ? 'got' : 'missing'}
                title={lang === 'en' ? g.nameEn : g.nameIs}
              >
                {earned.includes(g) ? g.emoji : '❔'}
              </span>
            ))}
          </div>
        </div>
      </div>

      {progress.adventureDone.includes('w5-8') && (
        <div className="kids-victory-banner">
          🎉{' '}
          {t(
            `Þú sigraðir Skuggakónginn og bjargaðir ríkinu! Til hamingju, ${playerName}, Skákhetja!`,
            `You defeated the Shadow King and saved the kingdom! Congratulations, ${playerName}, Champion!`,
          )}
        </div>
      )}

      {ADVENTURE_WORLDS.map((world) => {
        const visible = getVisibleNodes(world, progress, unlockAll);
        if (visible.length === 0) return null;
        const realm = getWorldName(world);
        return (
          <section key={world.id} className="kids-map-world">
            <h3>
              {realm.emoji} {lang === 'en' ? realm.nameEn : realm.nameIs}
            </h3>
            <p className="kids-map-story">{story(WORLD_STORY[world.id])}</p>
            <div className="kids-map-path">{visible.map(renderNode)}</div>
          </section>
        );
      })}
    </div>
  );
}
