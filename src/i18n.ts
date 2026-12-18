import { createContext, useContext } from 'react';
import type { Language } from '../shared/types';

export const LanguageContext = createContext<Language>('is');

export function getTranslator(language: Language) {
  return language === 'en' ? english : icelandic;
}

function icelandic(text: string, _translation: string) {
  return text;
}

function english(_text: string, translation: string) {
  return translation;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function useText() {
  return getTranslator(useLanguage());
}

const englishOpeningLabels: Record<string, string> = {
  'Aðallína': 'Main line',
  'Byrjun': 'Opening',
  'Innflutt úr PGN': 'Imported from PGN',
  'Upphafsleikir': 'First moves',
  'Upphafsstaða': 'Starting position',
  'Óþekkt byrjun': 'Unknown opening',
};

export function openingLabel(name: string, language: Language) {
  if (language === 'is') return name;
  if (Object.hasOwn(englishOpeningLabels, name)) return englishOpeningLabels[name];
  return name.replace(' (Spænski leikurinn)', '').replace(' (gegn ', ' (vs ');
}
