import { ArrowLeft } from 'lucide-react';
import { useLanguage, useText } from '../i18n';
import {
  ADVENTURE_ALL_OPEN,
  ADVENTURE_WORLDS,
  FIGHT_KIND_META,
  getEarnedGear,
  getHeroRank,
  HERO_GEAR,
  WORLD_STORY,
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
}

export function AdventureMap({ progress, avatarEmoji, onTrain, onFight, onBack }: AdventureMapProps) {
  const t = useText();
  const lang = useLanguage();
  const earned = getEarnedGear(progress);
  const rank = getHeroRank(progress);

  const renderNode = (node: AdventureNode) => {
    const done = isNodeDone(node, progress);
    const open = isNodeOpen(node, progress);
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
      <button type="button" className="kids-btn kids-btn-soft" onClick={onBack}>
        <ArrowLeft size={18} /> {t('Til baka', 'Back')}
      </button>
      <div className="kids-hero">
        <h1>🗺️ {t('Ævintýrakortið', 'Adventure Map')}</h1>
        <p>
          {t(
            'Æfðu þig, sigraðu skúrkana og stjórana — og loks Risastjórann!',
            'Practise, beat the henchmen and bosses — and finally the Giant Boss!',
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
            'Þú sigraðir Skuggakónginn og bjargaðir ríkinu! Til hamingju, Skákhetja!',
            'You defeated the Shadow King and saved the kingdom! Congratulations, Champion!',
          )}
        </div>
      )}

      {ADVENTURE_ALL_OPEN && (
        <div className="kids-dev-banner">
          🛠️ {t('Þróunarhamur: öll borð eru opin (læsist í raunverulegri útgáfu).', 'Dev mode: every level is open (locked in the real build).')}
        </div>
      )}

      {ADVENTURE_WORLDS.map((world) => {
        const realm = getWorldName(world);
        return (
          <section key={world.id} className="kids-map-world">
            <h3>
              {realm.emoji} {lang === 'en' ? realm.nameEn : realm.nameIs}
            </h3>
            <p className="kids-map-story">{lang === 'en' ? WORLD_STORY[world.id].enText : WORLD_STORY[world.id].isText}</p>
            <div className="kids-map-path">{world.nodes.map(renderNode)}</div>
          </section>
        );
      })}
    </div>
  );
}
