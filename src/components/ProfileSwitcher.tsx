import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Settings2, UserPlus } from 'lucide-react';
import type { UserProfile } from '../../shared/types';
import { PROFILE_COLORS, PROFILE_ICONS } from '../engine/storage';
import { useText } from '../i18n';

interface ProfileSwitcherProps {
  profiles: UserProfile[];
  activeProfile: UserProfile;
  disabled?: boolean;
  onSwitch: (profileId: string) => void;
  onCreate: (input: { name: string; icon: string; color: string }) => void;
  onManage?: () => void;
}

export function ProfileSwitcher({
  profiles,
  activeProfile,
  disabled = false,
  onSwitch,
  onCreate,
  onManage,
}: ProfileSwitcherProps) {
  const t = useText();
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState<string>(PROFILE_ICONS[1]);
  const [newColor, setNewColor] = useState<string>(PROFILE_COLORS[1]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setAdding(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setAdding(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // Single-user default: stay completely invisible until 2+ profiles exist
  if (profiles.length <= 1) {
    return null;
  }

  const startAdding = () => {
    const usedColors = new Set(profiles.map((p) => p.color));
    const usedIcons = new Set(profiles.map((p) => p.icon));
    setNewColor(
      PROFILE_COLORS.find((c) => !usedColors.has(c)) ??
        PROFILE_COLORS[profiles.length % PROFILE_COLORS.length],
    );
    setNewIcon(
      PROFILE_ICONS.find((ic) => !usedIcons.has(ic)) ??
        PROFILE_ICONS[profiles.length % PROFILE_ICONS.length],
    );
    setNewName('');
    setAdding(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreate({ name: trimmed, icon: newIcon, color: newColor });
    setAdding(false);
    setOpen(false);
    setNewName('');
  };

  return (
    <div className="profile-switcher" ref={containerRef}>
      <button
        type="button"
        className={`nav-tab profile-trigger ${open ? 'active' : ''}`}
        disabled={disabled}
        title={
          disabled
            ? t('Bíddu þar til samstillingu lýkur áður en skipt er um notanda', 'Wait until sync finishes before switching profiles')
            : t('Skipta um notanda', 'Switch profile')
        }
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setAdding(false);
        }}
      >
        <span
          className="profile-avatar"
          style={{
            background: `${activeProfile.color}24`,
            borderColor: `${activeProfile.color}88`,
            color: activeProfile.color,
          }}
          aria-hidden="true"
        >
          {activeProfile.icon}
        </span>
        <span className="profile-trigger-name">{activeProfile.name}</span>
        <ChevronDown size={14} className="profile-chevron" />
      </button>

      {open && (
        <div className="profile-menu" role="menu">
          <div className="profile-menu-label">{t('Skipta um notanda', 'Switch profile')}</div>

          <div className="profile-menu-list">
            {profiles.map((p) => {
              const isActive = p.id === activeProfile.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isActive}
                  className={`profile-menu-item ${isActive ? 'active' : ''}`}
                  onClick={() => {
                    setOpen(false);
                    setAdding(false);
                    if (!isActive) onSwitch(p.id);
                  }}
                >
                  <span
                    className="profile-avatar"
                    style={{
                      background: `${p.color}24`,
                      borderColor: `${p.color}88`,
                      color: p.color,
                    }}
                    aria-hidden="true"
                  >
                    {p.icon}
                  </span>
                  <span className="profile-menu-name">{p.name}</span>
                  {isActive && <Check size={15} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
                </button>
              );
            })}
          </div>

          <div className="profile-menu-divider" />

          {adding ? (
            <form className="profile-quick-add" onSubmit={handleCreateSubmit}>
              <input
                className="input"
                style={{ padding: '7px 10px', fontSize: '0.86rem' }}
                placeholder={t('Nafn notanda...', 'Profile name...')}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                maxLength={32}
                autoFocus
              />
              <div className="profile-picker-row">
                {PROFILE_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    className={`profile-icon-opt ${newIcon === ic ? 'selected' : ''}`}
                    onClick={() => setNewIcon(ic)}
                  >
                    {ic}
                  </button>
                ))}
              </div>
              <div className="profile-picker-row">
                {PROFILE_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    className={`profile-color-opt ${newColor === col ? 'selected' : ''}`}
                    style={{ background: col }}
                    onClick={() => setNewColor(col)}
                    aria-label={col}
                  />
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  disabled={!newName.trim()}
                >
                  {t('Búa til', 'Create')}
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setAdding(false)}
                >
                  {t('Hætta við', 'Cancel')}
                </button>
              </div>
            </form>
          ) : (
            <div className="profile-menu-actions">
              <button
                type="button"
                role="menuitem"
                className="profile-menu-item"
                onClick={startAdding}
              >
                <UserPlus size={15} />
                <span>{t('Bæta við notanda', 'Add profile')}</span>
              </button>
              {onManage && (
                <button
                  type="button"
                  role="menuitem"
                  className="profile-menu-item"
                  onClick={() => {
                    setOpen(false);
                    onManage();
                  }}
                >
                  <Settings2 size={15} />
                  <span>{t('Stjórna notendum', 'Manage profiles')}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
