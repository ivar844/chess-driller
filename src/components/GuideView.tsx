import {
  ArrowRight,
  BookOpen,
  Compass,
  Cpu,
  Download,
  GitBranch,
  HelpCircle,
  LayoutDashboard,
  Lock,
  RefreshCw,
  Settings as SettingsIcon,
  Sparkles,
  Swords,
  TrendingDown,
  Users,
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
          <div style={{ maxWidth: 760 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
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
              {t(
                'Forritið greinir þínar eigin skákir frá Chess.com og Lichess, hjálpar þér að smíða og æfa byrjanatré með endurtekningum (án tímabiða), finnur hvar þú fórst út af laginu og skannar heilar skákir með Stockfish í vafranum til að búa til taktíkþrautir úr þínum eigin mistökum.',
                'Opening Driller analyses your Chess.com and Lichess games, helps you build and practise an opening repertoire with repetition-based review (no clock timers), spots where you left your repertoire, and scans complete games in your browser with Stockfish to build tactics puzzles from your real mistakes.',
              )}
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
              {t(
                'Sláðu inn opinbert notandanafn á Chess.com, Lichess eða báðum og veldu tímaflokka og tímabil. Forritið sækir heilar skákir og greinir byrjanirnar þínar.',
                'Enter your public Chess.com username, Lichess username or both, and choose the time controls and date range. The app fetches complete games and analyses your openings.',
              )}
            </p>
          </div>

          <div className="guide-step-card">
            <div className="step-num">2</div>
            <h3 className="guide-step-title">{t('Smíðaðu æfingatré', 'Build a repertoire')}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Notaðu Sjálfvirka smíði til að fá hagnýt svör úr skákunum þínum og samfélagstölfræði, eða bættu við vinsælum byrjunum úr Byrjanasafni. Þú getur breytt einstökum leikjum hvenær sem er.',
                'Use Auto-build to pick practical replies from your games and community stats, or add popular openings from the Opening catalogue. You can edit individual moves at any time.',
              )}
            </p>
          </div>

          <div className="guide-step-card">
            <div className="step-num">3</div>
            <h3 className="guide-step-title">{t('Æfðu í stuttum lotum', 'Practise in short sessions')}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Á Æfa má sýna nýjar stöður fyrst með ör áður en þær eru prófaðar úr minni 2 stöðum síðar. Staða sem þú klikkar á kemur aftur eftir 3 stöður þar til þú nærð réttum svörum í röð — engin tímabið.',
                'On Drill, new positions can be shown with an arrow first and tested from memory 2 positions later. Missed positions return after 3 positions until you hit consecutive clean recalls — no clock timers.',
              )}
            </p>
          </div>

          <div className="guide-step-card">
            <div className="step-num">4</div>
            <h3 className="guide-step-title">{t('Lagaðu frávik, leka og taktík', 'Fix deviations, leaks and tactics')}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Sjáðu hvar þú fórst út af laginu í nýlegum skákum, skoðaðu veikar stöður (< 47%) á Yfirliti og skannaðu skákirnar á Taktík til að æfa misst tækifæri og varnartaktíkur.',
                'See where you left your repertoire in recent games, review weak positions (< 47%) on the Dashboard, and scan your games on Tactics to drill missed wins and defensive moves.',
              )}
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
              <strong>{t('Æfingatré og framvinda í byrjunum:', 'Repertoire and opening progress:')}</strong>{' '}
              {t(
                'Sjáðu fjölda vistaðra staða, hvað er tilbúið til upprifjunar, hvað er kunnað og framvindu og hittni fyrir hverja byrjun — með beinni leið í Byrjanasafn, Sjálfvirka smíði og Taktík.',
                'See saved, ready and mastered positions along with per-opening mastery bars and accuracy, plus quick access to the Opening catalogue, Auto-build and Tactics.',
              )}
            </li>
            <li>
              <strong>{t('Hvar fórstu út af laginu?:', 'Where did you leave your repertoire?:')}</strong>{' '}
              {t(
                'Ber síðustu 20, 50 eða 100 skákir saman við æfingatréð, greinir á milli þinna frávika, nýrra leikja andstæðings og skáka í línu, og býður beina æfingu á stakri stöðu eða öllum frávikum.',
                'Compares your last 20, 50 or 100 games against your repertoire, separates your deviations, uncovered opponent replies and in-book games, and lets you drill a single position or all deviations directly.',
              )}
            </li>
            <li>
              <strong>
                <TrendingDown size={13} style={{ color: 'var(--danger)', verticalAlign: '-2px' }} />{' '}
                {t('Stærstu „lekarnir“:', 'Biggest weaknesses:')}
              </strong>{' '}
              {t(
                'Algengar stöður þar sem árangurinn er undir 47%. Smelltu á stöðu til að skoða hana í Kanna og smíða og vista betra svar.',
                'Common positions where you score below 47%. Click a position to open it in Explore & build and save a better reply.',
              )}
            </li>
            <li>
              <strong>{t('Algengustu byrjanir:', 'Most common openings:')}</strong>{' '}
              {t(
                'Sjáðu hlutfall sigra, jafntefla og tapa með hvítu og svörtu og hoppaðu beint í Æfa eða Kanna.',
                'View win, draw and loss rates for White and Black and jump straight to Drill or Explorer.',
              )}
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
              <strong>{t('Upprifjun, Algengustu og Erfiðustu:', 'Review, Most common and Hardest:')}</strong>{' '}
              {t(
                'Upprifjun tekur stöður sem eru ekki enn kunnaðar; Algengustu og Erfiðustu æfa allar vistaðar stöður (raðað eftir tíðni eða villum). Frjáls æfing breytir ekki framvindu.',
                'Review focuses on positions not yet mastered; Most common and Hardest draw from all saved positions (sorted by frequency or lapses). Free practice does not change mastery progress.',
              )}
            </li>
            <li>
              <strong>{t('Læra nýjar fyrst og endurtekning:', 'Learn new positions first & retry queue:')}</strong>{' '}
              {t(
                'Nýjar stöður má fyrst sýna með blárri ör og prófa svo úr minni eftir 2 stöður. Villa eða hjálp núllstillir röðina og skilar stöðunni aftur eftir 3 stöður í sömu lotu.',
                'New positions can be previewed with a blue arrow and tested from memory 2 positions later. A mistake or hint resets the streak and returns the position after 3 positions in the same session.',
              )}
            </li>
            <li>
              <strong>{t('Síur og hegðun:', 'Filters and options:')}</strong>{' '}
              {t(
                'Æfðu allt æfingatréð, eina byrjun, einstök afbrigði, ákveðna grein eða frávik úr nýlegum skákum. Veldu svarhraða andstæðings, „Frá leik 1“ og hvort sýna eigi réttan leik strax eftir villu.',
                'Practise your full repertoire, one opening, specific variations, a branch from Explorer or recent-game deviations. Configure opponent reply speed, “From move 1” and instant reveal after a mistake.',
              )}
            </li>
            <li>
              <strong>{t('Vísbending og Sýna svar:', 'Hint and Show answer:')}</strong>{' '}
              {t(
                'Vísbending merkir manninn; Sýna svar teiknar rétta leikinn. Smelltu á „Skoða eða breyta í Kanna“ til að skoða stöðuna nánar.',
                'Hint marks the piece; Show answer draws the right move. Click “View or edit in Explorer” to inspect or change the saved reply.',
              )}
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
              <strong>{t('Skönnun í vafranum:', 'In-browser scanning:')}</strong>{' '}
              {t(
                'Skannaðu heilar skákir staðbundið með Stockfish WASM og tiltækum Lichess-greiningum. Veldu tímabil (7 dagar til allra skáka) og leitardýpt (10, 12 eða 14), og stöðvaðu eða haltu áfram hvenær sem er.',
                'Scan complete games locally with Stockfish WASM and available Lichess evals. Pick a date range (7 days to all games) and search depth (10, 12 or 14), and stop or resume anytime.',
              )}
            </li>
            <li>
              <strong>{t('Tegundir og þemu:', 'Types and motifs:')}</strong>{' '}
              {t(
                'Greinir á milli misstra tækifæra og varnartaktíka og merkir þemu sjálfkrafa (mát, bakhliðarmát, gaffall, óvarinn maður, binding/spjót, afhjúpuð árás, uppgerð o.fl.). Síaðu eftir stöðu (Óskoðaðar / Með villu / Allar), tegund eða þema og veldu hvort þema sjáist fyrirfram.',
                'Separates missed wins from defensive tactics and tags motifs automatically (checkmate, back-rank mate, fork, hanging piece, pin/skewer, discovered attack, promotion and more). Filter by status (Unseen / Missed / All), type or motif, and optionally show the motif hint upfront.',
              )}
            </li>
            <li>
              <strong>{t('Ein umferð og „Spila lengra“:', 'One-pass drilling & “Play on”:')}</strong>{' '}
              {t(
                'Hver taktík úr þínum skákum birtist aðeins einu sinni — engin óþarfa endurtekning. Eftir að þraut lýkur getur þú smellt á „Spila lengra“ til að halda áfram á móti Stockfish (eða fyrir báðar hliðar) og sjá af hverju leikurinn var sterkur í leik 2–3.',
                'Each tactic from your games is shown once — no unnecessary repeats. Once solved, click “Play on” to continue against Stockfish (or play both sides) and see why the move worked on moves 2–3.',
              )}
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
              {t(
                'Færðu menn á borðinu til að sjá tölfræði úr þínum skákum, algengustu leiki í Lichess samfélaginu og tillögur Stockfish þegar Cloud Eval er í boði.',
                'Play moves on the board to see stats from your own games, the most common replies on Lichess, and Stockfish suggestions when Cloud Eval is available.',
              )}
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
              {t(
                'Opnaðu Byrjanasafn, keyrðu Sjálfvirka smíði fyrir allt tréð eða bara frá núverandi stöðu (veldu heimild andsvara, stíl, líkindamörk og dýpt), smelltu á „Æfa héðan“ eða fluttu PGN inn og út.',
                'Open the Opening catalogue, run Auto-build for the whole tree or just from the current position (choosing opponent source, reply style, likelihood threshold and depth), click “Practise from here”, or import and export PGN.',
              )}
            </li>
          </ul>
        </div>

        <div className="card" style={{ gridColumn: '1 / -1' }}>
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
          <div className="grid-2">
            <ul className="guide-list">
              <li>
                <strong>
                  <Lock size={13} style={{ verticalAlign: '-2px' }} /> {t('Vistast í vafranum:', 'Stored in your browser:')}
                </strong>{' '}
                {t(
                  'Skákir, æfingatré, taktíkur og framvinda vistast staðbundið í vafranum þínum — enginn aðgangur eða lykilorð þarf.',
                  'Your games, repertoire, tactics and progress are stored locally in your browser — no account or password required.',
                )}
              </li>
              <li>
                <strong>
                  <Download size={13} style={{ verticalAlign: '-2px' }} /> {t('Afritun milli tækja:', 'Backups across devices:')}
                </strong>{' '}
                {t(
                  'Sæktu JSON-afrit í Stillingum (inniheldur stillingar, æfingatré og framvindu í byrjunum og taktík) og hladdu því inn í öðru tæki.',
                  'Download a JSON backup in Settings (includes settings, repertoire, opening progress and tactics progress) and import it on another device.',
                )}
              </li>
              <li>
                {t(
                  'Þú getur endurstillt æfingaframvindu sérstaklega án þess að missa æfingatréð, eða hreinsað allt æfingatréð ef þú vilt byrja upp á nýtt.',
                  'You can reset practice progress without touching your repertoire, or clear the entire repertoire to start fresh.',
                )}
              </li>
            </ul>
            <ul className="guide-list">
              <li>
                <strong>{t('Æfingastillingar:', 'Practice settings:')}</strong>{' '}
                {t(
                  'Stilltu hversu oft rétt í röð telst kunnað (2×–30×, sjálfgefið 5×), svarhraða andstæðings, hámarksfjölda staða og nýrra staða í lotu, „Læra nýjar fyrst“, „Sýna réttan leik strax eftir villu“ og „Frá leik 1“.',
                  'Configure consecutive clean recalls for mastery (2×–30×, default 5×), opponent reply speed, max positions and max new positions per session, “Learn new positions first”, “Show the right move immediately after a mistake” and “From move 1”.',
                )}
              </li>
              <li>
                <strong>{t('Skáksíður og samfélagstölfræði:', 'Accounts and community stats:')}</strong>{' '}
                {t(
                  'Tengdu Chess.com, Lichess eða bæði, veldu tímaflokka og tímabil, og stilltu rating-bil (1000–2000) fyrir samfélagstölfræði.',
                  'Connect Chess.com, Lichess or both, pick time controls and date range, and choose rating bands (1000–2000) for community statistics.',
                )}
              </li>
              <li>
                <strong>
                  <Users size={13} style={{ verticalAlign: '-2px' }} /> {t('Fleiri en einn notandi á sama tæki:', 'Multiple profiles on one device:')}
                </strong>{' '}
                {t(
                  'Sjálfgefið er appið fyrir einn notanda, en í Stillingum má bæta við fleiri notendum (t.d. foreldri og barni). Hver fær sínar skákir, æfingatré, stillingar og framvindu og snöggt notendaval birtist sjálfkrafa í hausnum.',
                  'The app stays single-user by default, but you can add extra profiles in Settings (e.g. parent and child). Each gets its own games, repertoire, settings and progress, and a quick profile switcher appears in the header automatically.',
                )}
              </li>
            </ul>
          </div>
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
              {t(
                'Stockfish velur efsta vélleikinn úr Cloud Eval. Hagnýtur leitar að traustum, eðlilegum leik sem er innan um 0,4 frá besta vélleik og hentar vel í raunverulegum skákum.',
                'Stockfish picks the top engine move from Cloud Eval. Practical looks for a solid, natural move within about 0.4 of the top move that works well in real games.',
              )}
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <Sparkles size={15} style={{ color: 'var(--accent)' }} /> {t('Hvernig virkar upprifjun og „kunnað“?', 'How do repetition reviews and mastery work?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Engar tímabiðir eru — byrjanaæfingin keyrir á endurtekningum. Aðeins rétt svar í fyrstu tilraun án hjálpar telur til kunnáttu (sjálfgefið 5× í röð, stillanlegt í Stillingum). Villa eða hjálp núllstillir röðina og skilar stöðunni aftur eftir 3 stöður. Ný staða sýnd með ör kemur aftur úr minni eftir 2 stöður. Í Taktík birtist hver þraut hins vegar aðeins einu sinni.',
                'There are no clock timers — opening drills run on repetitions. Only a clean first try without help counts toward mastery (default 5× in a row, configurable in Settings). A mistake or hint resets the streak and returns the position after 3 positions. New positions previewed with an arrow return from memory after 2 positions. In Tactics, each puzzle is shown once.',
              )}
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <Zap size={15} style={{ color: 'var(--warn)' }} /> {t('Hvernig virkar Stockfish-skönnunin í Taktík?', 'How does Stockfish scanning in Tactics work?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Stockfish WASM keyrir beint í vafranum þínum og nýtir Lichess-greiningar ef þær eru til staðar. Þú getur stöðvað hvenær sem er og haldið áfram síðar — skannaðar skákir vistast jafnóðum. Ef skákir voru sóttar í eldri útgáfu (aðeins 14 fyrstu leikirnir), smelltu einu sinni á „Sækja heilar skákir“.',
                'Stockfish WASM runs locally in your browser and reuses Lichess evals when available. You can stop anytime and resume later — scanned games save as you go. If your games were synced on an older version (first 14 moves only), click “Sync full games” once to scan middlegames and endgames too.',
              )}
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <GitBranch size={15} style={{ color: 'var(--warn)' }} /> {t('Hvað sýnir „Hvar fórstu út af laginu?“?', 'What does “Where did you leave your repertoire?” show?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Spjaldið á Yfirliti ber nýlegar skákir saman við vistaða æfingatréð. Það greinir á milli stöðna þar sem þú vékst frá línu, þar sem andstæðingur lék óþekktu andsvari og skáka sem héldust í bók — með einum smelli í beina æfingu.',
                'The Dashboard panel compares your recent games against your saved repertoire. It separates positions where you deviated from your line, where your opponent played an uncovered reply, and games that stayed in book — with one-click focused drilling.',
              )}
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <RefreshCw size={15} style={{ color: 'var(--accent)' }} /> {t('Hvenær á ég að sækja nýjar skákir?', 'When should I sync new games?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Eftir að þú teflir nýjar skákir. Sæktu þær á Yfirliti til að uppfæra tölfræði og frávik, bæta nýjum stöðum í tréð með Sjálfvirkri smíði og skanna nýju skákirnar á Taktík.',
                'After you play new games. Sync them on the Dashboard to refresh stats and deviations, add new positions with Auto-build, and scan the new games on Tactics.',
              )}
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <Lock size={15} style={{ color: 'var(--warn)' }} /> {t('Þarf ég að gefa upp lykilorð?', 'Do I need to share a password?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Nei. Forritið sækir opinberar skákir og þarf bara opinbert Chess.com eða Lichess notandanafn. Allar greiningar og æfingagögn vistast í vafranum þínum.',
                'No. The app fetches public games and only needs a public Chess.com or Lichess username. All analysis and practice data stays in your browser.',
              )}
            </p>
          </div>

          <div className="faq-item" style={{ gridColumn: '1 / -1' }}>
            <h4>
              <Users size={15} style={{ color: 'var(--accent)' }} /> {t('Getum við verið fleiri en einn notandi á sama tæki?', 'Can more than one person share this device?')}
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              {t(
                'Já. Farðu í Stillingar → Notendur á þessu tæki og smelltu á „Bæta við notanda“. Hver notandi heldur sinni eigin framvindu, æfingatré, skákum og stillingum — og nýr notandi getur líka byrjað án Chess.com eða Lichess reiknings og valið byrjanir beint úr Byrjanasafni. Um leið og fleiri en einn notandi eru skráðir birtist notendaval efst í hausnum til að skipta á einum smelli.',
                'Yes. Go to Settings → Profiles on this device and click “Add profile”. Each profile keeps its own progress, repertoire, games and settings — and a new profile can also start without a Chess.com or Lichess account by picking openings from the Opening catalogue. Once 2 or more profiles exist, a quick switcher appears in the top bar for one-click switching.',
              )}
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
            <button className="btn" onClick={() => onNavigate('tactics')}>
              <Zap size={15} style={{ color: 'var(--warn)' }} /> {t('Taktík', 'Tactics')}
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
