import type { Language } from '../../shared/types';

interface KidsLanguageSwitchProps {
  language: Language;
  onChange: (language: Language) => void;
}

export function KidsLanguageSwitch({ language, onChange }: KidsLanguageSwitchProps) {
  return (
    <div className="kids-lang-switch" role="group" aria-label="Language">
      <button
        type="button"
        className={language === 'is' ? 'active' : ''}
        aria-pressed={language === 'is'}
        onClick={() => onChange('is')}
      >
        IS
      </button>
      <button
        type="button"
        className={language === 'en' ? 'active' : ''}
        aria-pressed={language === 'en'}
        onClick={() => onChange('en')}
      >
        EN
      </button>
    </div>
  );
}
