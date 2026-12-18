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
} from 'lucide-react';

interface GuideViewProps {
  isConfigured: boolean;
  onNavigate?: (tab: 'dashboard' | 'drill' | 'explorer' | 'settings') => void;
  onBackToWelcome?: () => void;
}

export function GuideView({ isConfigured, onNavigate, onBackToWelcome }: GuideViewProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 1060, margin: '0 auto' }}>
      {/* Hero */}
      <div className="card" style={{ padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ maxWidth: 740 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span className="tag tag-green">
                <BookOpen size={12} /> Leiðarvísir
              </span>
              <span className="tag tag-blue">100% í vafranum</span>
              <span className="tag tag-muted">Ekkert lykilorð</span>
            </div>
            <h1 style={{ margin: '4px 0 8px', fontSize: '1.5rem' }}>
              Hvernig virkar Skákbyrjanir?
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: '0.94rem', lineHeight: 1.55 }}>
              Í stað þess að læra utanbókar langar 20-leikja meistaralínur sem þú sérð aldrei á borðinu,
              greinir þetta tól <strong>þínar eigin skákir</strong> frá Chess.com og/eða Lichess. Það finnur
              nákvæmlega hvað andstæðingar leika oftast á móti þér, bendir á hvar þú tapar stigum („leka“)
              og þjálfar þig í betri svörum með snjallri endurtekningu (Spaced Repetition).
            </p>
          </div>

          {!isConfigured && onBackToWelcome && (
            <button className="btn btn-primary" onClick={onBackToWelcome}>
              Til baka í uppsetningu <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>

      {/* 4 steps */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">
            <Sparkles size={18} style={{ color: 'var(--accent)' }} />
            Ferlið í 4 einföldum skrefum
          </h2>
          <span className="muted">Tekur innan við 2 mínútur að komast af stað</span>
        </div>

        <div className="guide-steps-grid">
          <div className="guide-step-card">
            <div className="step-num">1</div>
            <h3 className="guide-step-title">Tengdu skákirnar þínar</h3>
            <p className="muted" style={{ margin: 0 }}>
              Sláðu inn opinbera notandanafnið þitt á <strong>Chess.com</strong>, <strong>Lichess</strong>{' '}
              eða bæði. Veldu tímaflokka (t.d. Blitz &amp; Rapid) og tímabil. Forritið sækir skákirnar og
              smíðar leikjatré yfir þínar raunverulegu byrjanir.
            </p>
          </div>

          <div className="guide-step-card">
            <div className="step-num">2</div>
            <h3 className="guide-step-title">Smíðaðu æfingatré (Repertoire)</h3>
            <p className="muted" style={{ margin: 0 }}>
              Með <strong>Sjálfvirkri smíði</strong> fer kerfið yfir algengustu stöðurnar úr skákunum þínum
              og velur sterk, hagnýt svör (<em>Hagnýtur / Human</em> eða <em>Stockfish</em>). Þú getur
              svo bætt við eða breytt einstökum leikjum hvenær sem er.
            </p>
          </div>

          <div className="guide-step-card">
            <div className="step-num">3</div>
            <h3 className="guide-step-title">Æfðu í 5–10 mín. á dag</h3>
            <p className="muted" style={{ margin: 0 }}>
              Í <strong>Æfa (Drill)</strong> leikur andstæðingurinn á móti þér og þú svarar á borðinu.
              Rétt svör fara lengra fram í tímann (SM-2) en stöður þar sem þú hikar eða gerir mistök
              koma oftar upp þar til þær sitja fastar.
            </p>
          </div>

          <div className="guide-step-card">
            <div className="step-num">4</div>
            <h3 className="guide-step-title">Lagaðu „lekana“</h3>
            <p className="muted" style={{ margin: 0 }}>
              Á <strong>Yfirliti</strong> sérðu algengar stöður þar sem árangurinn þinn er undir 47%.
              Smelltu á leka → skoðaðu tillögur á borðinu → vistaðu betra svar í repertoire og æfðu
              það beint.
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
              Yfirlit (Dashboard)
            </h3>
            {isConfigured && onNavigate && (
              <button className="btn btn-sm" onClick={() => onNavigate('dashboard')}>
                Opna <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ul className="guide-list">
            <li>
              <strong>Hvítt &amp; Svart Repertoire:</strong> Sýnir fjölda vistaðra staða, hvað er{' '}
              <span className="tag tag-green">Due í dag</span> (tilbúið til upprifjunar) og hvað er{' '}
              <span className="tag tag-blue">Kunnað vel</span>.
            </li>
            <li>
              <strong>
                <TrendingDown size={13} style={{ color: 'var(--danger)', verticalAlign: '-2px' }} />{' '}
                Stærstu „lekarnir“:
              </strong>{' '}
              Stöður sem koma oft upp hjá þér en þú færð undir 47% árangur í. Smelltu á línu til að
              opna hana beint í <em>Kanna &amp; Smíða</em>.
            </li>
            <li>
              <strong>Algengustu byrjanirnar:</strong> Yfirlit yfir sigur/jafntefli/tap-hlutfall í
              helstu byrjunum með beinum <strong>Æfa</strong> hnappi.
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Swords size={17} style={{ color: 'var(--accent)' }} />
              Æfa (Drill)
            </h3>
            {isConfigured && onNavigate && (
              <button className="btn btn-sm" onClick={() => onNavigate('drill')}>
                Opna <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ul className="guide-list">
            <li>
              <strong>3 æfingastillingar:</strong> <em>Spaced Rep</em> (stöður sem eru komnar á tíma í dag),{' '}
              <em>Algengustu</em> (eftir tíðni í þínum skákum) og <em>Erfiðustu</em> (þar sem þú hefur klikkað).
            </li>
            <li>
              <strong>Veldu byrjun eða afbrigði:</strong> Æfðu allt repertoire í einu, eina byrjanafjölskyldu
              (t.d. Caro-Kann, Italian, Sicilian) eða ákveðna grein af borðinu.
            </li>
            <li>
              <strong>Spila frá leik 1:</strong> Hakaðu í þetta ef þú vilt spila alla línuna frá upphafsstöðu
              í stað þess að hoppa beint í æfingastöðuna.
            </li>
            <li>
              <strong>Vísbending &amp; Sýna svar:</strong> Festistu? <em>Vísbending</em> lýsir upp manninn
              sem á að hreyfa og <em>Sýna svar</em> teiknar rétta leikinn.
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Compass size={17} style={{ color: 'var(--accent)' }} />
              Kanna &amp; Smíða (Explorer)
            </h3>
            {isConfigured && onNavigate && (
              <button className="btn btn-sm" onClick={() => onNavigate('explorer')}>
                Opna <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ul className="guide-list">
            <li>
              <strong>Tölfræði &amp; Cloud Eval:</strong> Færðu menn á borðinu til að sjá hvað þú og
              andstæðingar leikið oftast ásamt topp 5 Stockfish tillögum (Lichess Cloud Eval).
            </li>
            <li>
              <strong>Örvalitir á borðinu:</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                <span className="legend-pill">
                  <span className="legend-dot" style={{ background: '#3ecf8e' }} />
                  Græn: Þinn vistaði leikur
                </span>
                <span className="legend-pill">
                  <span className="legend-dot" style={{ background: '#5aa9ff' }} />
                  Blá: Hagnýtur (Human)
                </span>
                <span className="legend-pill">
                  <span className="legend-dot" style={{ background: '#f5b942' }} />
                  Gul: Stockfish #1
                </span>
              </div>
            </li>
            <li>
              <strong>Sjálfvirk smíði &amp; PGN:</strong> Láttu kerfið byggja upp heila grein frá
              núverandi stöðu, smelltu á <strong>Æfa héðan</strong> til að drilla bara þessa grein,
              eða fluttu inn/út PGN úr Lichess Study / Chessable.
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <SettingsIcon size={17} style={{ color: 'var(--accent)' }} />
              Stillingar &amp; Persónuvernd
            </h3>
            {isConfigured && onNavigate && (
              <button className="btn btn-sm" onClick={() => onNavigate('settings')}>
                Opna <ArrowRight size={13} />
              </button>
            )}
          </div>
          <ul className="guide-list">
            <li>
              <strong>
                <Lock size={13} style={{ verticalAlign: '-2px' }} /> 100% staðbundið í vafra:
              </strong>{' '}
              Skákir, repertoire og framvinda vistast bara í þínum vafra (IndexedDB &amp; localStorage).
              Ekkert er sent á neinn bakenda.
            </li>
            <li>
              <strong>
                <Download size={13} style={{ verticalAlign: '-2px' }} /> Afritun milli tækja:
              </strong>{' '}
              Sæktu <code>.json</code> afrit í Stillingum og hladdu því inn í símanum eða annarri tölvu.
            </li>
            <li>
              <strong>Lichess samfélagstölfræði (valfrjálst):</strong> Ef þú setur inn ókeypis Lichess
              API lykil í Stillingum sérðu einnig hvað 1200–1600 leikmenn leika oftast í hverri stöðu.
            </li>
          </ul>
        </div>
      </div>

      {/* FAQ / Concepts */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">
            <HelpCircle size={18} style={{ color: 'var(--blue)' }} />
            Gott að vita &amp; algengar spurningar
          </h3>
        </div>

        <div className="grid-2">
          <div className="faq-item">
            <h4>
              <Cpu size={15} style={{ color: 'var(--blue)' }} /> Hvað er „Hagnýtur (Human)“ vs „Stockfish“?
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              Efsti Stockfish-leikurinn krefst oft mjög skarpra framhaldsleikja sem erfitt er að muna í
              hraðskák. <strong>Hagnýtur (Human)</strong> velur eðlilegan, traustan leik sem er næstum
              jafn sterkur (innan ~0.4 frá besta vélleik) en mun auðveldari í spilun.
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <Sparkles size={15} style={{ color: 'var(--accent)' }} /> Hvernig virkar Spaced Repetition (SM-2)?
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              Sama reiknirit og Anki notar: þegar þú svarar rétt án vísbendingar lengist bilið sjálfkrafa
              (1 dagur → 6 dagar → nokkrar vikur). Ef þú gerir mistök byrjar staðan aftur stutt til að
              þú náir henni örugglega.
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <RefreshCw size={15} style={{ color: 'var(--accent)' }} /> Hvenær á ég að „Sækja nýjar skákir“?
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              Hvenær sem þú ert búinn að tefla nýjar skákir á Chess.com / Lichess. Smelltu á{' '}
              <strong>Sækja nýjar skákir</strong> á Yfirliti til að uppfæra tölfræði og leka. Ef þú keyrir
              svo <em>Sjálfvirka smíði</em> bætir hún bara við nýjum stöðum án þess að yfirskrifa þínar gömlu.
            </p>
          </div>

          <div className="faq-item">
            <h4>
              <Lock size={15} style={{ color: 'var(--warn)' }} /> Þarf ég að gefa upp lykilorð?
            </h4>
            <p className="muted" style={{ margin: 0 }}>
              Nei, aldrei! Forritið notar eingöngu opinberu, lesanlegu vefþjónusturnar (Public API) hjá
              Chess.com og Lichess. Þú getur meira að segja prófað síðuna með hvaða opinbera notandanafni
              sem er.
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
            <strong>Tilbúin(n) að æfa?</strong>
            <div className="muted">Hoppaðu beint í Yfirlit, Drill eða Explorer.</div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn" onClick={() => onNavigate('dashboard')}>
              <LayoutDashboard size={15} /> Yfirlit
            </button>
            <button className="btn btn-primary" onClick={() => onNavigate('drill')}>
              <Swords size={15} /> Byrja æfingu
            </button>
            <button className="btn btn-blue" onClick={() => onNavigate('explorer')}>
              <Compass size={15} /> Kanna &amp; Smíða
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
