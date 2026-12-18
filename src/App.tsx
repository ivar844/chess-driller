import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Compass, LayoutDashboard, Settings as SettingsIcon, Swords } from 'lucide-react';
import type {
  DashboardData,
  ProgressStore,
  RepertoireStore,
  Settings,
  SideColor,
  TimeClass,
} from '../shared/types';
import { api } from './api';
import type { BackupPayload } from './engine/storage';
import { DashboardView } from './components/DashboardView';
import { DrillView } from './components/DrillView';
import { ExplorerView } from './components/ExplorerView';
import { GuideView } from './components/GuideView';
import { SettingsView } from './components/SettingsView';
import { WelcomeScreen } from './components/WelcomeScreen';

type Tab = 'dashboard' | 'drill' | 'explorer' | 'guide' | 'settings';

export function App() {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [showWelcomeGuide, setShowWelcomeGuide] = useState(false);
  const [ready, setReady] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [repertoire, setRepertoire] = useState<RepertoireStore>({ white: {}, black: {} });
  const [progress, setProgress] = useState<ProgressStore>({});
  const [settings, setSettings] = useState<Settings | null>(null);

  const [syncing, setSyncing] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [buildingColor, setBuildingColor] = useState<SideColor | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Navigation context
  const [drillColor, setDrillColor] = useState<SideColor>('w');
  const [drillOpening, setDrillOpening] = useState<string>('ALL');
  const [drillPrefixLine, setDrillPrefixLine] = useState<string[] | null>(null);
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
      const [dash, rep, prog, sett] = await Promise.all([
        api.getDashboard(),
        api.getRepertoire(),
        api.getProgress(),
        api.getSettings(),
      ]);
      setDashboard(dash);
      setRepertoire(rep);
      setProgress(prog);
      setSettings(sett);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Villa við að hlaða gögnum');
    } finally {
      setReady(true);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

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
      notify(`Sótti ${dash.profile.totalGamesCached} skákir!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Samstilling mistókst');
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
        `Tilbúið! Sótti ${dash.profile.totalGamesCached} skákir og smíðaði ${wRes.result.totalInRepertoire} hvítar + ${bRes.result.totalInRepertoire} svartar stöður.`,
      );
    } else {
      notify(`Sótti ${dash.profile.totalGamesCached} skákir!`);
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
      const res = await api.autoBuildRepertoire(
        {
          color,
          style: settings?.defaultBuildStyle ?? 'human',
          minGames: minG,
          maxPly: 10,
          overwriteExisting: false,
        },
        (msg) => setStatusText(msg),
      );
      setRepertoire(res.repertoire);
      await refreshDashboard();
      notify(
        `Smíðaði ${color === 'w' ? 'hvítt' : 'svart'} repertoire: +${res.result.added} nýjar stöður (${res.result.totalInRepertoire} alls)!`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sjálfvirk smíði mistókst');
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
    setTab('drill');
  };

  const drillOpeningFamily = (color: SideColor, openingFamily: string) => {
    setDrillColor(color);
    setDrillOpening(openingFamily);
    setDrillPrefixLine(null);
    setTab('drill');
  };

  const drillBranch = (color: SideColor, line: string[]) => {
    setDrillColor(color);
    setDrillOpening('ALL');
    setDrillPrefixLine(line.length > 0 ? [...line] : null);
    setTab('drill');
  };

  const totalDue =
    (dashboard?.repertoireCounts.whiteDue ?? 0) + (dashboard?.repertoireCounts.blackDue ?? 0);

  const needsSetup =
    ready &&
    !settings?.username &&
    !settings?.lichessUsername &&
    (dashboard?.profile.totalGamesCached ?? 0) === 0 &&
    Object.keys(repertoire.white).length === 0 &&
    Object.keys(repertoire.black).length === 0;

  return (
    <div className="app-layout">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">♞</div>
          <span>Skákbyrjanir</span>
        </div>

        {needsSetup ? (
          <nav className="nav-tabs">
            <button
              className={`nav-tab ${!showWelcomeGuide ? 'active' : ''}`}
              onClick={() => setShowWelcomeGuide(false)}
            >
              Uppsetning
            </button>
            <button
              className={`nav-tab ${showWelcomeGuide ? 'active' : ''}`}
              onClick={() => setShowWelcomeGuide(true)}
            >
              <BookOpen size={16} /> Hvernig virkar?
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
              <LayoutDashboard size={16} /> Yfirlit
            </button>
            <button
              className={`nav-tab ${tab === 'drill' ? 'active' : ''}`}
              onClick={() => setTab('drill')}
            >
              <Swords size={16} /> Æfa (Drill)
              {totalDue > 0 && <span className="nav-badge">{totalDue}</span>}
            </button>
            <button
              className={`nav-tab ${tab === 'explorer' ? 'active' : ''}`}
              onClick={() => setTab('explorer')}
            >
              <Compass size={16} /> Kanna &amp; Smíða
            </button>
            <button
              className={`nav-tab ${tab === 'guide' ? 'active' : ''}`}
              onClick={() => setTab('guide')}
            >
              <BookOpen size={16} /> Hvernig virkar?
            </button>
            <button
              className={`nav-tab ${tab === 'settings' ? 'active' : ''}`}
              onClick={() => setTab('settings')}
            >
              <SettingsIcon size={16} /> Stillingar
            </button>
          </nav>
        )}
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
                syncing={syncing}
                buildingColor={buildingColor}
                onSync={handleSync}
                onStartDrill={startDrill}
                onDrillOpening={drillOpeningFamily}
                onQuickAutoBuild={handleQuickAutoBuild}
                onOpenInExplorer={openInExplorer}
              />
            )}

            {tab === 'drill' && (
              <DrillView
                initialColor={drillColor}
                initialOpening={drillOpening}
                initialPrefixLine={drillPrefixLine}
                repertoire={repertoire}
                progress={progress}
                onProgressUpdated={(prog) => {
                  setProgress(prog);
                  refreshDashboard();
                }}
                onOpenInExplorer={openInExplorer}
              />
            )}

            {tab === 'explorer' && (
              <ExplorerView
                initialColor={explorerColor}
                initialLine={explorerLine}
                repertoire={repertoire}
                onRepertoireUpdated={(rep) => {
                  setRepertoire(rep);
                  refreshDashboard();
                }}
                onDrillBranch={drillBranch}
                onNotify={notify}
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
                onSettingsSaved={setSettings}
                onSync={handleSync}
                onBackupImported={loadAll}
                onResetProgress={async () => {
                  const res = await api.resetProgress('all');
                  setProgress(res.progress);
                  await refreshDashboard();
                  notify('Æfingaframvinda endurstillt');
                }}
                onClearRepertoire={async () => {
                  const res = await api.clearRepertoire('all');
                  setRepertoire(res.repertoire);
                  await refreshDashboard();
                  notify('Repertoire hreinsað');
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
}
