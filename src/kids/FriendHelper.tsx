import { useEffect, useRef, useState } from 'react';
import { useText } from '../i18n';

interface FriendHelperProps {
  emoji: string;
  stars: number;
}

const TIPS: Array<[string, string]> = [
  ['Áður en þú færir: athugaðu hvort maðurinn sem þú færir sé óvarinn!', 'Before you move: check if the piece you move is left unprotected!'],
  ['Hugsaðu: hvað er andstæðingurinn að ógna núna?', 'Think: what is your opponent threatening right now?'],
  ['Kóngurinn er mikilvægasti maðurinn — passaðu hann alltaf!', 'The King is your most important piece — always keep him safe!'],
  ['Riddarar og biskupar eiga að koma út áður en drottningin fer á stjá.', 'Bring out Knights and Bishops before the Queen goes out.'],
  ['Mennirnir í miðjunni eru sterkari en mennirnir í hornunum.', 'Pieces in the center are stronger than pieces in the corners.'],
  ['Leitaðu að skákum, árásum og drápum — í þessari röð!', 'Look for checks, captures and attacks — in that order!'],
  ['Hrókun gerir kónginn öruggari og kemur hróknum í leikinn.', 'Castling makes your King safer and brings the Rook into play.'],
  ['Ekki flýta þér. Besti leikurinn finnst oft þegar þú tekur þér tíma.', 'Don’t rush. The best move is often found when you take your time.'],
  ['Gaffall ræðst á tvo menn í einu — riddarar elska gaffla!', 'A fork attacks two pieces at once — Knights love forks!'],
  ['Drottning = 9, hrókur = 5, biskup og riddari = 3, peð = 1.', 'Queen = 9, Rook = 5, Bishop and Knight = 3, Pawn = 1.'],
  ['Ef þú tapar manni, ekki gefast upp. Andstæðingurinn gerir líka mistök!', 'If you lose a piece, don’t give up. Your opponent makes mistakes too!'],
];

const CHEERS: Array<[string, string]> = [
  ['Vel gert! ⭐', 'Well done! ⭐'],
  ['Þú ert snillingur!', 'You’re a genius!'],
  ['Flott! Áfram svona!', 'Great! Keep it up!'],
];

export function FriendHelper({ emoji, stars }: FriendHelperProps) {
  const t = useText();
  const [message, setMessage] = useState<{ text: [string, string]; tip: boolean } | null>(null);
  const prevStars = useRef(stars);
  const timer = useRef<number | null>(null);

  const show = (m: [string, string], tip: boolean) => {
    setMessage({ text: m, tip });
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(null), 6000);
  };

  useEffect(() => {
    if (stars > prevStars.current) {
      show(CHEERS[Math.floor(Math.random() * CHEERS.length)], false);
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
      {message && <div className={`kids-friend-bubble ${message.tip ? 'tip' : ''}`}>{t(message.text[0], message.text[1])}</div>}
      <button
        type="button"
        className="kids-friend-btn"
        title={t('Spyrja vin um ráð', 'Ask your friend for a tip')}
        aria-label={t('Spyrja vin um ráð', 'Ask your friend for a tip')}
        onClick={() => show(TIPS[Math.floor(Math.random() * TIPS.length)], true)}
      >
        {emoji}
      </button>
    </div>
  );
}
