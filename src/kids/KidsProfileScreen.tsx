import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useText } from '../i18n';
import type { Language } from '../../shared/types';
import { KidsLanguageSwitch } from './KidsLanguageSwitch';
import {
  PROFILE_EMOJIS,
  type KidsProfile,
} from './kidsProfiles';
import './kids.css';

interface KidsProfileScreenProps {
  profiles: KidsProfile[];
  language: Language;
  onChangeLanguage: (language: Language) => void;
  onSelect: (id: string) => void;
  onCreate: (name: string, emoji: string) => void;
  onDelete: (id: string) => void;
}

export function KidsProfileScreen({
  profiles,
  language,
  onChangeLanguage,
  onSelect,
  onCreate,
  onDelete,
}: KidsProfileScreenProps) {
  const t = useText();
  const [creating, setCreating] = useState(profiles.length === 0);
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(PROFILE_EMOJIS[0]);
  const [deleteTarget, setDeleteTarget] = useState<KidsProfile | null>(null);

  const submit = () => {
    if (!name.trim()) return;
    onCreate(name, emoji);
    setName('');
  };

  return (
    <div className="kids-root">
      <div className="kids-profile-corner">
        <KidsLanguageSwitch language={language} onChange={onChangeLanguage} />
      </div>
      <main className="kids-main">
        <div className="kids-hub">
          <div className="kids-hero">
            <h1>{t('Skákævintýri ⭐', 'Chess Adventure ⭐')}</h1>
            <p>{creating ? t('Hvað heitir þú?', 'What is your name?') : t('Hver ert þú?', 'Who is playing?')}</p>
          </div>

          {!creating && (
            <div className="kids-menu-grid">
              {profiles.map((p) => (
                <div key={p.id} className="kids-profile-tile">
                  <button type="button" className="kids-menu-card card-sky" onClick={() => onSelect(p.id)}>
                    <span className="kids-menu-emoji">{p.emoji}</span>
                    <strong>{p.name}</strong>
                  </button>
                  <button
                    type="button"
                    className="kids-icon-btn kids-profile-delete"
                    onClick={() => setDeleteTarget(p)}
                    title={t('Eyða notanda', 'Delete player')}
                    aria-label={t('Eyða notanda', 'Delete player')}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
              <button type="button" className="kids-menu-card card-green" onClick={() => setCreating(true)}>
                <span className="kids-menu-emoji">➕</span>
                <strong>{t('Nýr notandi', 'New player')}</strong>
              </button>
            </div>
          )}

          {creating && (
            <div className="kids-profile-form">
              <input
                className="kids-profile-input"
                value={name}
                maxLength={20}
                autoFocus
                placeholder={t('Nafn', 'Name')}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') submit();
                }}
              />
              <div className="kids-profile-emojis">
                {PROFILE_EMOJIS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    className={`kids-sticker-tile unlocked ${emoji === e ? 'equipped' : ''}`}
                    onClick={() => setEmoji(e)}
                  >
                    <span className="kids-sticker-emoji">{e}</span>
                  </button>
                ))}
              </div>
              <div className="kids-modal-actions">
                <button
                  type="button"
                  className="kids-btn kids-btn-success kids-btn-lg"
                  disabled={!name.trim()}
                  onClick={submit}
                >
                  {t('Byrja!', 'Start!')} {emoji}
                </button>
                {profiles.length > 0 && (
                  <button type="button" className="kids-btn kids-btn-soft" onClick={() => setCreating(false)}>
                    {t('Hætta við', 'Cancel')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {deleteTarget && (
        <div className="kids-modal-backdrop" role="dialog" aria-modal="true">
          <div className="kids-modal-card">
            <h3>
              {t('Eyða', 'Delete')} {deleteTarget.emoji} {deleteTarget.name}?
            </h3>
            <p>{t('Allar stjörnur og framfarir hverfa.', 'All stars and progress will be lost.')}</p>
            <div className="kids-modal-actions">
              <button type="button" className="kids-btn kids-btn-soft" onClick={() => setDeleteTarget(null)}>
                {t('Hætta við', 'Cancel')}
              </button>
              <button
                type="button"
                className="kids-btn kids-btn-purple"
                onClick={() => {
                  onDelete(deleteTarget.id);
                  setDeleteTarget(null);
                }}
              >
                {t('Eyða', 'Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
