import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Compass, LayoutDashboard, Settings as SettingsIcon, Swords, Zap } from 'lucide-react';
import type {
  DashboardData,
  DrillFocusRequest,
  Language,
  ProgressStore,
  RepertoireStore,
  Settings,
  SideColor,
  TacticProgressStore,
  TacticsStore,
  TimeClass,
} from '../shared/types';
import { api } from './api';
import { loadSettings, type BackupPayload } from './engine/storage';
import { getTranslator, LanguageContext } from './i18n';
import { DashboardView } from './components/DashboardView';
import { DrillView } from './components/DrillView';
import { ExplorerView } from './components/ExplorerView';
import { GuideView } from './components/GuideView';
import { SettingsView } from './components/SettingsView';
import { TacticsView } from './components/TacticsView';
import { WelcomeScreen } from './components/WelcomeScreen';

type Tab = 'dashboard' | 'drill' | 'tactics' | 'explorer' | 'guide' | 'settings';

export function App() {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [showWelcomeGuide, setShowWelcomeGuide] = useState(false);
  const [ready, setReady] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [repertoire, setRepertoire] = useState<RepertoireStore>({ white: {}, black: {} });
  const [progress, setProgress] = useState<ProgressStore>({});
  const [tacticsStore, setTacticsStore] = useState<TacticsStore>({
    puzzles: [],
    scannedGameIds: [],
    lastScannedAt: null,
  });
  const [tacticProgress, setTacticProgress] = useState<TacticProgressStore>({});
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [language, setLanguage] = useState<Language>(() => settings.language === 'en' ? 'en' : 'is');
  const t = getTranslator(language);
  const [explorerProxyActive, setExplorerProxyActive] = useState(false);

  const [syncing, setSyncing] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [buildingColor, setBuildingColor] = useState<SideColor | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Navigation context
  const [drillColor, setDrillColor] = useState<SideColor>('w');
  const [drillOpening, setDrillOpening] = useState<string>('ALL');
  const [drillPrefixLine, setDrillPrefixLine] = useState<string[] | null>(null);
  const [drillFocusRequest, setDrillFocusRequest] = useState<DrillFocusRequest | null>(null);
  const [explorerColor, setExplorerColor] = useState<SideColor>('w');
  const [explorerLine, setExplorerLine] = useState<string[]>([]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3800);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [dash, rep, prog, tacStore, tacProg, sett, proxyOk] = await Promise.all([
        api.getDashboard(),
        api.getRepertoire(),
        api.getProgress(),
        api.getTacticsStore(),
        api.getTacticProgress(),
        api.getSettings(),
        api.isExplorerProxyAvailable(),
      ]);
      setDashboard(dash);
      setRepertoire(rep);
      setProgress(prog);
      setTacticsStore(tacStore);
      setTacticProgress(tacProg);
      setSettings(sett);
      setLanguage(loadSettings().language === 'en' ? 'en' : 'is');
      setExplorerProxyActive(proxyOk);
    } catch (err) {
      notify(err instanceof Error ? err.message : getTranslator(loadSettings().language)('Villa við að hlaða gögnum', 'Could not load data'));
    } finally {
      setReady(true);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t('Skákbyrjanir', 'Opening Driller');
  }, [language, t]);

  const changeLanguage = (value: Language) => {
    setLanguage(value);
    void api.saveSettings({ language: value });
  };

  const refreshDashboard = useCallback(async () => {
    try {
      const dash = await api.getDashboard();
      setDashboard(dash);
    } catch {
      // ignore
    }
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const dash = await api.syncGames((msg) => setStatusText(msg));
      setDashboard(dash);
      notify(t(`Sótti ${dash.profile.totalGamesCached} skákir!`, `Loaded ${dash.profile.totalGamesCached} games!`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t('Samstilling mistókst', 'Sync failed'));
    } finally {
      setSyncing(false);
      setStatusText(null);
    }
  };

  const handleWelcomeSetup = async (opts: {
    username: string;
    lichessUsername: string;
    timeClasses: TimeClass[];
    monthsToFetch: number;
    autoBuild: boolean;
  }) => {
    const updatedSettings = await api.saveSettings({
      username: opts.username,
      lichessUsername: opts.lichessUsername,
      timeClasses: opts.timeClasses,
      monthsToFetch: opts.monthsToFetch,
    });
    setSettings(updatedSettings);

    const dash = await api.syncGames((msg) => setStatusText(msg));
    setDashboard(dash);

    if (opts.autoBuild && dash.profile.totalGamesCached > 0) {
      const minG = dash.profile.totalGamesCached >= 300 ? 3 : 2;
      const wRes = await api.autoBuildRepertoire(
        {
          color: 'w',
          style: 'human',
          minGames: minG,
          maxPly: 10,
          overwriteExisting: false,
        },
        (msg) => setStatusText(msg),
      );
      setRepertoire(wRes.repertoire);

      const bRes = await api.autoBuildRepertoire(
        {
          color: 'b',
          style: 'human',
          minGames: minG,
          maxPly: 10,
          overwriteExisting: false,
        },
        (msg) => setStatusText(msg),
      );
      setRepertoire(bRes.repertoire);
      await refreshDashboard();
      notify(
        t(`Tilbúið! Sótti ${dash.profile.totalGamesCached} skákir og smíðaði ${wRes.result.totalInRepertoire} hvítar + ${bRes.result.totalInRepertoire} svartar stöður.`,
          `Loaded ${dash.profile.totalGamesCached} games and built ${wRes.result.totalInRepertoire} White and ${bRes.result.totalInRepertoire} Black positions.`),
      );
    } else {
      notify(t(`Sótti ${dash.profile.totalGamesCached} skákir!`, `Loaded ${dash.profile.totalGamesCached} games!`));
    }
    setStatusText(null);
  };

  const handleImportBackup = async (payload: BackupPayload) => {
    api.importBackup(payload);
    await loadAll();
    const s = await api.getSettings();
    if (s.username || s.lichessUsername) {
      await handleSync();
    }
  };

  const handleQuickAutoBuild = async (color: SideColor) => {
    setBuildingColor(color);
    try {
      const minG = (dashboard?.profile.totalGamesCached ?? 0) >= 300 ? 3 : 2;
      const hasCommunity = Boolean(settings?.lichessToken?.trim()) || explorerProxyActive;
      const res = await api.autoBuildRepertoire(
        {
          color,
          style: settings?.defaultBuildStyle ?? 'human',
          minGames: minG,
          maxPly: 14,
          minReachPct: 2,
          opponentSource: hasCommunity ? 'mixed' : 'games',
          overwriteExisting: false,
        },
        (msg) => setStatusText(msg),
      );
      setRepertoire(res.repertoire);
      await refreshDashboard();
      notify(
        t(`Smíðaði ${color === 'w' ? 'hvítt' : 'svart'} repertoire: +${res.result.added} nýjar stöður (${res.result.totalInRepertoire} alls)!`,
          `Built the ${color === 'w' ? 'White' : 'Black'} repertoire: +${res.result.added} new positions (${res.result.totalInRepertoire} total)!`),
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : t('Sjálfvirk smíði mistókst', 'Auto-build failed'));
    } finally {
      setBuildingColor(null);
      setStatusText(null);
    }
  };

  const openInExplorer = (color: SideColor, line: string[]) => {
    setExplorerColor(color);
    setExplorerLine([...line]);
    setTab('explorer');
  };

  const startDrill = (color: SideColor) => {
    setDrillColor(color);
    setDrillOpening('ALL');
    setDrillPrefixLine(null);
    setDrillFocusRequest(null);
    setTab('drill');
  };

  const drillOpeningFamily = (color: SideColor, openingFamily: string) => {
    setDrillColor(color);
    setDrillOpening(openingFamily);
    setDrillPrefixLine(null);
    setDrillFocusRequest(null);
    setTab('drill');
  };

  const drillBranch = (color: SideColor, line: string[]) => {
    setDrillColor(color);
    setDrillOpening('ALL');
    setDrillPrefixLine(line.length > 0 ? [...line] : null);
    setDrillFocusRequest(null);
    setTab('drill');
  };

  const drillFocusedPositions = (req: Omit<DrillFocusRequest, 'id'>) => {
    setDrillColor(req.color);
    setDrillOpening('ALL');
    setDrillPrefixLine(null);
    setDrillFocusRequest({ ...req, id: Date.now() });
    setTab('drill');
  };

  const totalDue =
    (dashboard?.repertoireCounts.whiteDue ?? 0) + (dashboard?.repertoireCounts.blackDue ?? 0);

  const tacticsSummary = useMemo(() => {
    let solved = 0;
    for (const p of tacticsStore.puzzles) {
      if (tacticProgress[p.id]?.lastCorrect) solved += 1;
    }
    const total = tacticsStore.puzzles.length;
    return { total, due: total - solved, solved };
  }, [tacticsStore.puzzles, tacticProgress]);

  const needsSetup =
    ready &&
    !settings?.username &&
    !settings?.lichessUsername &&
    (dashboard?.profile.totalGamesCached ?? 0) === 0 &&
    Object.keys(repertoire.white).length === 0 &&
    Object.keys(repertoire.black).length === 0;

  const layout = (
    <div className="app-layout">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">♞</div>
          <span>{t('Skákbyrjanir', 'Opening Driller')}</span>
        </div>

        {needsSetup ? (
          <nav className="nav-tabs">
            <button
              className={`nav-tab ${!showWelcomeGuide ? 'active' : ''}`}
              onClick={() => setShowWelcomeGuide(false)}
            >
              {t('Uppsetning', 'Setup')}
            </button>
            <button
              className={`nav-tab ${showWelcomeGuide ? 'active' : ''}`}
              onClick={() => setShowWelcomeGuide(true)}
            >
              <BookOpen size={16} /> {t('Hvernig virkar?', 'How it works')}
            </button>
          </nav>
        ) : (
          <nav className="nav-tabs">
            <button
              className={`nav-tab ${tab === 'dashboard' ? 'active' : ''}`}
              onClick={() => {
                setTab('dashboard');
                refreshDashboard();
              }}
            >
              <LayoutDashboard size={16} /> {t('Yfirlit', 'Dashboard')}
            </button>
            <button
              className={`nav-tab ${tab === 'drill' ? 'active' : ''}`}
              onClick={() => setTab('drill')}
            >
              <Swords size={16} /> {t('Æfa', 'Drill')}
              {totalDue > 0 && <span className="nav-badge" title={t('Tilbúnar stöður fyrir báða liti', 'Positions ready for both colours')}>{totalDue}</span>}
            </button>
            <button
              className={`nav-tab ${tab === 'tactics' ? 'active' : ''}`}
              onClick={() => setTab('tactics')}
            >
              <Zap size={16} /> {t('Taktík', 'Tactics')}
              {tacticsSummary.due > 0 && (
                <span className="nav-badge" title={t('Taktíkur tilbúnar til upprifjunar', 'Tactics ready to review')}>
                  {tacticsSummary.due}
                </span>
              )}
            </button>
            <button
              className={`nav-tab ${tab === 'explorer' ? 'active' : ''}`}
              onClick={() => setTab('explorer')}
            >
              <Compass size={16} /> {t('Kanna og smíða', 'Explore & build')}
            </button>
            <button
              className={`nav-tab ${tab === 'guide' ? 'active' : ''}`}
              onClick={() => setTab('guide')}
            >
              <BookOpen size={16} /> {t('Hvernig virkar?', 'How it works')}
            </button>
            <button
              className={`nav-tab ${tab === 'settings' ? 'active' : ''}`}
              onClick={() => setTab('settings')}
            >
              <SettingsIcon size={16} /> {t('Stillingar', 'Settings')}
            </button>
          </nav>
        )}
        <div className="language-switch" role="group" aria-label={t('Tungumál', 'Language')}>
          <button type="button" className="nav-tab language-button" lang="is" title="Íslenska" aria-label="Íslenska" aria-pressed={language === 'is'} onClick={() => changeLanguage('is')}>
            <svg viewBox="0 0 25 18" aria-hidden="true" focusable="false">
              <rect width="25" height="18" fill="#02529c" />
              <path d="M0 9h25M9 0v18" stroke="#fff" strokeWidth="4" />
              <path d="M0 9h25M9 0v18" stroke="#dc1e35" strokeWidth="2" />
            </svg>
          </button>
          <button type="button" className="nav-tab language-button" lang="en" title="English" aria-label="English" aria-pressed={language === 'en'} onClick={() => changeLanguage('en')}>
            <svg viewBox="0 0 25 18" aria-hidden="true" focusable="false">
              <rect width="25" height="18" fill="#012169" />
              <path d="M0 0l25 18M25 0L0 18" stroke="#fff" strokeWidth="3" />
              <path d="M0 0l25 18M25 0L0 18" stroke="#c8102e" strokeWidth="1" />
              <path d="M0 9h25M12.5 0v18" stroke="#fff" strokeWidth="5" />
              <path d="M0 9h25M12.5 0v18" stroke="#c8102e" strokeWidth="3" />
            </svg>
          </button>
        </div>
      </header>

      <main className="main-content">
        {needsSetup ? (
          showWelcomeGuide ? (
            <GuideView
              isConfigured={false}
              onBackToWelcome={() => setShowWelcomeGuide(false)}
            />
          ) : (
            <WelcomeScreen
              onSetupComplete={handleWelcomeSetup}
              onImportBackup={handleImportBackup}
              onOpenGuide={() => setShowWelcomeGuide(true)}
              statusText={statusText}
            />
          )
        ) : (
          <>
            {statusText && (
              <div className="feedback-banner info" style={{ marginBottom: 14 }}>
                <span>{statusText}</span>
              </div>
            )}

            {tab === 'dashboard' && (
              <DashboardView
                dashboard={dashboard}
                repertoire={repertoire}
                progress={progress}
                tacticsSummary={tacticsSummary}
                settings={settings}
                explorerProxyActive={explorerProxyActive}
                syncing={syncing}
                buildingColor={buildingColor}
                onSync={handleSync}
                onStartDrill={startDrill}
                onDrillOpening={drillOpeningFamily}
                onDrillFocus={drillFocusedPositions}
                onOpenTactics={() => setTab('tactics')}
                onQuickAutoBuild={handleQuickAutoBuild}
                onOpenInExplorer={openInExplorer}
                onRepertoireUpdated={(rep) => {
                  setRepertoire(rep);
                  refreshDashboard();
                }}
                onGoSettings={() => setTab('settings')}
                onNotify={notify}
                onStatus={setStatusText}
              />
            )}

            {tab === 'drill' && (
              <DrillView
                initialColor={drillColor}
                initialOpening={drillOpening}
                initialPrefixLine={drillPrefixLine}
                initialFocusRequest={drillFocusRequest}
                repertoire={repertoire}
                progress={progress}
                settings={settings}
                onSettingsUpdated={(s) => {
                  setSettings(s);
                  refreshDashboard();
                }}
                onProgressUpdated={(prog) => {
                  setProgress(prog);
                  refreshDashboard();
                }}
                onOpenInExplorer={openInExplorer}
              />
            )}

            {tab === 'tactics' && (
              <TacticsView
                tacticsStore={tacticsStore}
                tacticProgress={tacticProgress}
                settings={settings}
                syncingGames={syncing}
                onTacticsStoreUpdated={setTacticsStore}
                onTacticProgressUpdated={setTacticProgress}
                onSyncGames={handleSync}
                onNotify={notify}
              />
            )}

            {tab === 'explorer' && (
              <ExplorerView
                initialColor={explorerColor}
                initialLine={explorerLine}
                repertoire={repertoire}
                progress={progress}
                settings={settings}
                explorerProxyActive={explorerProxyActive}
                onRepertoireUpdated={(rep) => {
                  setRepertoire(rep);
                  refreshDashboard();
                }}
                onDrillBranch={drillBranch}
                onDrillOpening={drillOpeningFamily}
                onNotify={notify}
                onStatus={setStatusText}
                onGoSettings={() => setTab('settings')}
              />
            )}

            {tab === 'guide' && (
              <GuideView
                isConfigured
                onNavigate={(nextTab) => {
                  setTab(nextTab);
                  if (nextTab === 'dashboard') refreshDashboard();
                }}
              />
            )}

            {tab === 'settings' && (
              <SettingsView
                settings={settings}
                explorerProxyActive={explorerProxyActive}
                onSettingsSaved={async (s) => {
                  setSettings(s);
                  setProgress(await api.getProgress());
                  refreshDashboard();
                }}
                onSync={handleSync}
                onBackupImported={loadAll}
                onResetProgress={async () => {
                  const res = await api.resetProgress('all');
                  setProgress(res.progress);
                  await refreshDashboard();
                  notify(t('Æfingaframvinda endurstillt', 'Practice progress reset'));
                }}
                onClearRepertoire={async () => {
                  const res = await api.clearRepertoire('all');
                  setRepertoire(res.repertoire);
                  await refreshDashboard();
                  notify(t('Æfingatré hreinsað', 'Repertoire cleared'));
                }}
                onNotify={notify}
              />
            )}
          </>
        )}
      </main>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );

  return <LanguageContext.Provider value={language}>{layout}</LanguageContext.Provider>;
}
