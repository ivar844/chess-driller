import { useEffect, useRef, useState } from 'react';
import { useText } from '../i18n';

interface FriendHelperProps {
  emoji: string;
  stars: number;
  playerName?: string;
}

const TIPS: Array<[string, string]> = [
  ['Mundu, {name}: áður en þú færir skaltu athuga hvort maðurinn þinn sé óvarinn!', 'Remember, {name}: before you move, check if your piece is left unprotected!'],
  ['Hugsaðu, {name}: hvað er andstæðingurinn að ógna núna?', 'Think, {name}: what is your opponent threatening right now?'],
  ['Kóngurinn er mikilvægasti maðurinn — passaðu hann alltaf!', 'The King is your most important piece — always keep him safe!'],
  ['Riddarar og biskupar eiga að koma út áður en drottningin fer á stjá.', 'Bring out Knights and Bishops before the Queen goes out.'],
  ['Mennirnir í miðjunni eru sterkari en mennirnir í hornunum.', 'Pieces in the center are stronger than pieces in the corners.'],
  ['Leitaðu að skákum, árásum og drápum — í þessari röð, {name}!', 'Look for checks, captures and attacks — in that order, {name}!'],
  ['Hrókering gerir kónginn öruggari og kemur hróknum í leikinn.', 'Castling makes your King safer and brings the Rook into play.'],
  ['Ekki flýta þér, {name}. Besti leikurinn finnst oft þegar þú tekur þér tíma.', 'Don’t rush, {name}. The best move is often found when you take your time.'],
  ['Gaffall ræðst á tvo menn í einu — riddarar elska gaffla!', 'A fork attacks two pieces at once — Knights love forks!'],
  ['Drottning = 9, hrókur = 5, biskup og riddari = 3, peð = 1.', 'Queen = 9, Rook = 5, Bishop and Knight = 3, Pawn = 1.'],
  ['Ef þú tapar manni, ekki gefast upp, {name}. Andstæðingurinn gerir líka mistök!', 'If you lose a piece, don’t give up, {name}. Your opponent makes mistakes too!'],
  ['Horfðu yfir allt borðið, {name} — stundum leynist ókeypis maður í horninu!', 'Scan the whole board, {name} — sometimes a free piece hides in the corner!'],
];

const CHEERS: Array<[string, string]> = [
  ['Vel gert, {name}! ⭐', 'Well done, {name}! ⭐'],
  ['Þú ert skáksnillingur, {name}! 🧠⭐', 'You’re a chess genius, {name}! 🧠⭐'],
  ['Flott, {name}! Áfram svona! 🚀', 'Great, {name}! Keep it up! 🚀'],
  ['Vá hvað þú ert að standa þig vel, {name}! 🌟', 'Wow, you are doing so well, {name}! 🌟'],
  ['Snilld, {name}! Enn fleiri stjörnur! ✨', 'Brilliant, {name}! Even more stars! ✨'],
  ['Glæsilega gert, {name}! 🎉', 'Awesome job, {name}! 🎉'],
  ['Þú ert óstöðvandi, {name}! 🔥⭐', 'You are unstoppable, {name}! 🔥⭐'],
  ['Meistaraverk, {name}! 👑', 'Masterpiece, {name}! 👑'],
  ['Húrra fyrir þér, {name}! 🥳', 'Hooray for you, {name}! 🥳'],
  ['Þú verður betri með hverri skák, {name}! 💪', 'You get stronger with every game, {name}! 💪'],
  ['Búmm! Stjarna í safnið, {name}! ⭐', 'Boom! Another star for your collection, {name}! ⭐'],
  ['Frábært auga fyrir skák, {name}! 👀⭐', 'Great eye for chess, {name}! 👀⭐'],
];

function fillPlayerName(text: string, playerName?: string): string {
  const clean = playerName?.trim();
  if (clean) return text.split('{name}').join(clean);
  return text.replace(', {name}', '').replace('{name}, ', '');
}

export function FriendHelper({ emoji, stars, playerName }: FriendHelperProps) {
  const t = useText();
  const [message, setMessage] = useState<{ text: [string, string]; tip: boolean } | null>(null);
  const prevStars = useRef(stars);
  const lastCheerIdx = useRef(-1);
  const lastTipIdx = useRef(-1);
  const timer = useRef<number | null>(null);

  const show = (m: [string, string], tip: boolean) => {
    setMessage({ text: m, tip });
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 6000);
  };

  const pickDifferent = (length: number, lastRef: { current: number }): number => {
    if (length <= 1) return 0;
    let idx = Math.floor(Math.random() * length);
    if (idx === lastRef.current) idx = (idx + 1) % length;
    lastRef.current = idx;
    return idx;
  };

  useEffect(() => {
    if (stars > prevStars.current) {
      const idx = pickDifferent(CHEERS.length, lastCheerIdx);
      show(CHEERS[idx], false);
    }
    prevStars.current = stars;
  }, [stars]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  return (
    <div className="kids-friend">
      {message && (
        <div className={`kids-friend-bubble ${message.tip ? 'tip' : ''}`}>
          {fillPlayerName(t(message.text[0], message.text[1]), playerName)}
        </div>
      )}
      <button
        type="button"
        className="kids-friend-btn"
        title={t('Spyrja vin um ráð', 'Ask your friend for a tip')}
        aria-label={t('Spyrja vin um ráð', 'Ask your friend for a tip')}
        onClick={() => {
          const idx = pickDifferent(TIPS.length, lastTipIdx);
          show(TIPS[idx], true);
        }}
      >
        {emoji}
      </button>
    </div>
  );
}
