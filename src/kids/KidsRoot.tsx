import { useState } from 'react';
import { LanguageContext } from '../i18n';
import { loadSettings, saveSettings } from '../engine/storage';
import type { Language } from '../../shared/types';
import { KidsApp } from './KidsApp';
import {
  createKidsProfile,
  loadKidsProfiles,
  removeKidsProfile,
  saveKidsProfiles,
  type KidsProfileState,
} from './kidsProfiles';
import { KidsProfileScreen } from './KidsProfileScreen';

export function KidsRoot() {
  const [state, setState] = useState<KidsProfileState>(loadKidsProfiles);
  const [language, setLanguage] = useState<Language>(() => (loadSettings().language === 'en' ? 'en' : 'is'));

  const changeLanguage = (next: Language) => {
    setLanguage(next);
    document.documentElement.lang = next;
    saveSettings({ ...loadSettings(), language: next });
  };

  const update = (next: KidsProfileState) => {
    saveKidsProfiles(next);
    setState(next);
  };

  const activeProfile = state.profiles.find((p) => p.id === state.activeId) ?? null;

  return (
    <LanguageContext.Provider value={language}>
      {activeProfile ? (
        <KidsApp
          key={activeProfile.id}
          profile={activeProfile}
          onSwitchProfile={() => update({ ...state, activeId: null })}
          language={language}
          onChangeLanguage={changeLanguage}
        />
      ) : (
        <KidsProfileScreen
          profiles={state.profiles}
          language={language}
          onChangeLanguage={changeLanguage}
          onSelect={(id) => update({ ...state, activeId: id })}
          onCreate={(name, emoji) => update(createKidsProfile(state, name, emoji))}
          onDelete={(id) => update(removeKidsProfile(state, id))}
        />
      )}
    </LanguageContext.Provider>
  );
}
