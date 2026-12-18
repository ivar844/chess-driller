import {
  ArrowRight,
  BookOpen,
  Compass,
  Cpu,
  Download,
  HelpCircle,
  LayoutDashboard,
  Lock,
  RefreshCw,
  Settings as SettingsIcon,
  Sparkles,
  Swords,
  TrendingDown,
  Zap,
} from 'lucide-react';
import { useText } from '../i18n';

interface GuideViewProps {
  isConfigured: boolean;
  onNavigate?: (tab: 'dashboard' | 'drill' | 'tactics' | 'explorer' | 'settings') => void;
  onBackToWelcome?: () => void;
}

export function GuideView({ isConfigured, onNavigate, onBackToWelcome }: GuideViewProps) {
  const t = useText();
  const open = t('Opna', 'Open');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 1060, margin: '0 auto' }}>
      {/* Hero */}
      <div className="card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ maxWidth: 740 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span className="tag tag-green">
                <BookOpen size={12} /> {t('Leiðarvísir', 'Guide')}
              </span>
              <span className="tag tag-blue">{t('Vistast í vafranum', 'Stored in your browser')}</span>
              <span className="tag tag-muted">{t('Ekkert lykilorð', 'No password needed')}</span>
            </div>
            <h1 style={{ margin: '4px 0 8px', fontSize: '1.5rem' }}>
              {t('Hvernig virka Skákbyrjanir?', 'How does Opening Driller work?')}
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: '0.94rem', lineHeight: 1.55 }}>
              {t('Forritið greinir þínar eigin skákir frá Chess.com og Lichess, finnur algeng andsvör og veikar stöður og hjálpar þér að muna betri leiki með dreifðri endurtekningu.', 'Opening Driller analyses your Chess.com or Lichess games to find common replies and weak positions, then helps you remember better moves with spaced repetition.')}
            </p>
          </div>

          {!isConfigured && onBackToWelcome && (
            <button className="btn btn-primary" onClick={onBackToWelcome}>
              {t('Til baka í uppsetningu', 'Back to setup')} <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>

      {/* 4 steps */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Sparkles size={18} style={{ color: 'var(--accent)' }} />
            {t('Ferlið í 4 einföldum skrefum', 'Get started in four steps')}
          </h2>
        </div>

        <div className="guide-steps-grid">
          <div className="guide-step-card">
            <div className="step-num">1</div>
            <h3 className="guide-step-title">{t('Tengdu skákirnar þínar', 'Connect your games')}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t('Sláðu inn opinbert notandanafn á Chess.com, Lichess eða báðum. Veldu tímaflokka og tímabil.', 'Enter your public Chess.com username, Lichess username or both, and choose the time controls and date range.')}
            </p>
          </div>

          <div className="guide-step-card">
            <div className="step-num">2</div>
            <h3 className="guide-step-title">{t('Smíðaðu æfingatré', 'Build a repertoire')}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t('Notaðu Sjálfvirka smíði til að fá hagnýt svör, eða veldu byrjun úr Byrjanasafni. Þú getur breytt einstökum leikjum hvenær sem er.', 'Use Auto-build to pick practical replies, or choose an opening from the catalogue. You can edit individual moves at any time.')}
            </p>
          </div>

          <div className="guide-step-card">
            <div className="step-num">3</div>
            <h3 className="guide-step-title">{t('Æfðu í stuttum lotum', 'Practise in short sessions')}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t('Á Æfa svararðu á borðinu. Staða sem þú klikkar á kemur fljótt aftur eftir nokkrar stöður þar til þú nærð réttum endurtekningum í röð.', 'On Drill, play your reply on the board. Missed positions return after a few positions until you hit consecutive clean recalls.')}
            </p>
          </div>

          <div className="guide-step-card">
            <div className="step-num">4</div>
            <h3 className="guide-step-title">{t('Lagaðu „lekana“', 'Work on weak positions')}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t('Á Yfirliti sérðu algengar stöður þar sem árangurinn er undir 47%. Opnaðu stöðu, skoðaðu tillögur og vistaðu betra svar til að æfa.', 'The Dashboard flags common positions where you score below 47%. Open a position, compare suggestions and save a better reply to practise.')}
            </p>
          </div>
        </div>
      </div>

      {/* What each tab does */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <LayoutDashboard size={17} style={{ color: 'var(--accent)' }} />
              {t('Yfirlit', 'Dashboard')}
            </h3>
            {isConfigured && onNavigate && (
              <button className="btn btn-sm" onClick={() => onNavigate('dashboard')}>
                {open} <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ul className="guide-list">
            <li>
              {t('Æfingatré: sjáðu fjölda vistaðra staða, hvað er tilbúið til rifjunar og hvað þú kannt.', 'Repertoire: see how many positions are saved, ready to review or mastered.')}
            </li>
            <li>
              <strong>{t('Hvar fórstu út af laginu?:', 'Where did you leave your repertoire?:')}</strong>{' '}
              {t('Ber nýlegar skákir saman við æfingatréð, sýnir hvar þú vékst frá línu og býður beina æfingu á stöðunni.', 'Compares recent games against your repertoire, highlights where you went off-book and lets you practise the exact position.')}
            </li>
            <li>
              <strong>
                <TrendingDown size={13} style={{ color: 'var(--danger)', verticalAlign: '-2px' }} />{' '}
                {t('Stærstu „lekarnir“:', 'Biggest weaknesses:')}
              </strong>{' '}
              {t('Smelltu á stöðu til að skoða hana í Kanna og smíða.', 'Click a position to open it in Explore & build.')}
            </li>
            <li>
              {t('Algengustu byrjanir: sjáðu hlutfall sigra, jafntefla og tapa og opnaðu æfingu beint.', 'Most common openings: view win, draw and loss rates and go straight to practice.')}
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Swords size={17} style={{ color: 'var(--accent)' }} />
              {t('Æfa', 'Drill')}
            </h3>
            {isConfigured && onNavigate && (
              <button className="btn btn-sm" onClick={() => onNavigate('drill')}>
                {open} <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ul className="guide-list">
            <li>
              {t('Upprifjun, Algengustu og Erfiðustu raða stöðunum sem eru komnar á tíma. Frjáls æfing telur ekki í framvindu.', 'Review, Most common and Hardest change the order of ready positions. Free practice does not count towards mastery.')}
            </li>
            <li>
              {t('Æfðu allt æfingatréð, eina byrjun eða ákveðna grein.', 'Practise your repertoire, one opening or a specific branch.')}
            </li>
            <li>
              {t('Frá leik 1: spilaðu alla línuna frá upphafsstöðu.', 'From move 1: play the entire line from the starting position.')}
            </li>
            <li>
              {t('Vísbending merkir manninn; Sýna svar teiknar rétta leikinn. Þú getur líka valið að sjá rétta leikinn strax eftir villu.', 'Hint marks the piece; Show answer draws the right move. You can also choose to see the right move immediately after a mistake.')}
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Zap size={17} style={{ color: 'var(--warn)' }} />
              {t('Taktík', 'Tactics')}
            </h3>
            {isConfigured && onNavigate && (
              <button className="btn btn-sm" onClick={() => onNavigate('tactics')}>
                {open} <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ul className="guide-list">
            <li>
              {t('Skannaðu heilar skákir beint í vafranum með Stockfish WASM og Lichess-greiningum til að finna misstar taktíkur.', 'Scan complete games right in your browser with Stockfish WASM and Lichess evals to find missed tactics.')}
            </li>
            <li>
              {t('Taktíkur flokkast sjálfkrafa eftir þema (mát, bakhliðarmát, gaffall, óvarinn maður, binding/spjót, afhjúpuð árás o.fl.).', 'Puzzles are tagged by motif (checkmate, back-rank mate, fork, hanging piece, pin/skewer, discovered attack, and more).')}
            </li>
            <li>
              {t('Taktík sem þú klikkar á kemur aftur eftir nokkrar þrautir þar til þú leysir hana án hjálpar — engin tímabið.', 'Missed tactics return after a few puzzles until you solve them cleanly — no clock timers.')}
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Compass size={17} style={{ color: 'var(--accent)' }} />
              {t('Kanna og smíða', 'Explore & build')}
            </h3>
            {isConfigured && onNavigate && (
              <button className="btn btn-sm" onClick={() => onNavigate('explorer')}>
                {open} <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ul className="guide-list">
            <li>
              {t('Færðu menn á borðinu til að sjá algengustu leikina og tillögur Stockfish þegar Cloud Eval er í boði.', 'Play moves on the board to see the most common replies and Stockfish suggestions when Cloud Eval is available.')}
            </li>
            <li>
              <strong>{t('Örvalitir á borðinu:', 'Arrow colours:')}</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                <span className="legend-pill">
                  <span className="legend-dot" style={{ background: '#3ecf8e' }} />
                  {t('Græn: Þinn vistaði leikur', 'Green: Your saved move')}
                </span>
                <span className="legend-pill">
                  <span className="legend-dot" style={{ background: '#5aa9ff' }} />
                  {t('Blá: Hagnýtur', 'Blue: Practical move')}
                </span>
                <span className="legend-pill">
                  <span className="legend-dot" style={{ background: '#f5b942' }} />
                  {t('Gul: Stockfish #1', 'Yellow: Stockfish #1')}
                </span>
              </div>
            </li>
            <li>
              {t('Smíðaðu grein frá núverandi stöðu, veldu Æfa héðan til að æfa hana eða fluttu PGN inn og út.', 'Build a branch from the current position, choose Practise from here to review it, or import and export PGN.')}
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <SettingsIcon size={17} style={{ color: 'var(--accent)' }} />
              {t('Stillingar og persónuvernd', 'Settings and privacy')}
            </h3>
            {isConfigured && onNavigate && (
              <button className="btn btn-sm" onClick={() => onNavigate('settings')}>
                {open} <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ul className="guide-list">
            <li>
              <strong>
                <Lock size={13} style={{ verticalAlign: '-2px' }} /> {t('Vistast í vafranum:', 'Stored in your browser:')}
              </strong>{' '}
              {t('Skákir, æfingatré og framvinda vistast í vafranum.', 'Your games, repertoire and progress are stored in the browser.')}
            </li>
            <li>
              <strong>
                <Download size={13} style={{ verticalAlign: '-2px' }} /> {t('Afritun milli tækja:', 'Backups across devices:')}
              </strong>{' '}
              {t('Sæktu JSON-afrit í Stillingum og hladdu því inn í öðru tæki.', 'Download a JSON backup in Settings and import it on another device.')}
            </li>
            <li>
              {t('Í Stillingum velurðu rating-bil fyrir samfélagstölfræði, lotustærð og fjölda réttra rifjana til að staða teljist kunnuð.', 'In Settings, choose rating bands for community stats, session size and how many correct reviews count as mastery.')}
            </li>
          </ul>
        </div>
      </div>

      {/* FAQ / Concepts */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <HelpCircle size={18} style={{ color: 'var(--blue)' }} />
            {t('Algengar spurningar', 'Frequently asked questions')}
          </h3>
        </div>

        <div className="grid-2">
          <div className="faq-item">
            <h4>
              <Cpu size={15} style={{ color: 'var(--blue)' }} /> {t('Hver er munurinn á „Hagnýtur“ og „Stockfish“?', 'What’s the difference between “Practical” and “Stockfish”?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t('Stockfish velur efsta vélleikinn. Hagnýtur leitar að traustum, eðlilegum leik sem er innan um 0,4 frá besta vélleik.', 'Stockfish picks the top engine move. Practical looks for a solid, natural move within about 0.4 of it.')}
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <Sparkles size={15} style={{ color: 'var(--accent)' }} /> {t('Hvernig virkar dreifð endurtekning?', 'How does spaced repetition work?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t('Sama staða kemur mest einu sinni í lotu. Bilið er stutt fyrst og lengist eftir því sem þú manst stöðuna betur. Villa eða hjálp núllstillir röðina fyrir þá stöðu. Þú getur valið grunnbil, lengsta bil í lærdómi og bið eftir villu í Stillingum.', 'A position appears at most once per session. The gap starts short and grows as you recall it more reliably. A mistake or help resets the streak for that position. Set the starting gap, learning cap and wait after a mistake in Settings.')}
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <RefreshCw size={15} style={{ color: 'var(--accent)' }} /> {t('Hvenær á ég að sækja nýjar skákir?', 'When should I sync new games?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t('Eftir að þú teflir nýjar skákir. Sæktu þær á Yfirliti til að uppfæra tölfræðina. Sjálfvirk smíði getur svo bætt við nýjum stöðum.', 'After you play new games. Sync them on the Dashboard to update statistics, then use Auto-build to add new positions.')}
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <Lock size={15} style={{ color: 'var(--warn)' }} /> {t('Þarf ég að gefa upp lykilorð?', 'Do I need to share a password?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t('Nei. Forritið sækir opinberar skákir og þarf bara opinbert Chess.com eða Lichess notandanafn.', 'No. The app fetches public games and only needs a public Chess.com or Lichess username.')}
            </p>
          </div>
        </div>
      </div>

      {/* Bottom quick-action bar */}
      {isConfigured && onNavigate && (
        <div
          className="card"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <strong>{t('Tilbúin að æfa?', 'Ready to practise?')}</strong>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => onNavigate('dashboard')}>
              <LayoutDashboard size={15} /> {t('Yfirlit', 'Dashboard')}
            </button>
            <button className="btn btn-primary" onClick={() => onNavigate('drill')}>
              <Swords size={15} /> {t('Byrja æfingu', 'Start practice')}
            </button>
            <button className="btn btn-blue" onClick={() => onNavigate('explorer')}>
              <Compass size={15} /> {t('Kanna og smíða', 'Explore & build')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
