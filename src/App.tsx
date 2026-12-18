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
  UserProfile,
} from '../shared/types';
import { api } from './api';
import { loadSettings, type BackupPayload } from './engine/storage';
import { getTranslator, LanguageContext } from './i18n';
import { DashboardView } from './components/DashboardView';
import { DrillView } from './components/DrillView';
import { ExplorerView } from './components/ExplorerView';
import { GuideView } from './components/GuideView';
import { ProfileSwitcher } from './components/ProfileSwitcher';
import { SettingsView } from './components/SettingsView';
import { TacticsView } from './components/TacticsView';
import { WelcomeScreen } from './components/WelcomeScreen';
import { KidsApp } from './kids/KidsApp';
import { loadKidsMode, saveKidsMode } from './kids/kidsStorage';

type Tab = 'dashboard' | 'drill' | 'tactics' | 'explorer' | 'guide' | 'settings';

export function App() {
  const [kidsMode, setKidsMode] = useState<boolean>(loadKidsMode);
  const [profileState, setProfileState] = useState<{
    profiles: UserProfile[];
    activeProfileId: string;
    activeProfile: UserProfile;
  }>(() => api.getProfiles());
  const { profiles, activeProfile } = profileState;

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
      setLanguage(sett.language === 'en' ? 'en' : 'is');
      setExplorerProxyActive(proxyOk);
      setProfileState(api.getProfiles());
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
    if (!kidsMode) {
      document.title = t('Skákbyrjanir', 'Opening Driller');
    }
  }, [language, t, kidsMode]);

  const toggleKidsMode = (enabled: boolean) => {
    saveKidsMode(enabled);
    setKidsMode(enabled);
  };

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
      setupSkipped: false,
    });
    setSettings(updatedSettings);
    setProfileState(api.getProfiles());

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

  const resetNavigationForProfile = () => {
    setDrillOpening('ALL');
    setDrillPrefixLine(null);
    setDrillFocusRequest(null);
    setExplorerLine([]);
    setShowWelcomeGuide(false);
    setTab('dashboard');
  };

  const handleSkipSetup = async () => {
    const updated = await api.saveSettings({ setupSkipped: true });
    setSettings(updated);
    setProfileState(api.getProfiles());
    await refreshDashboard();
  };

  const handleSwitchProfile = async (profileId: string) => {
    if (syncing || buildingColor !== null) return;
    try {
      const next = api.switchProfile(profileId);
      setProfileState(next);
      resetNavigationForProfile();
      await loadAll();
      const tr = getTranslator(loadSettings().language);
      notify(tr(`Skipt yfir í ${next.activeProfile.name}`, `Switched to ${next.activeProfile.name}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t('Gat ekki skipt um notanda', 'Could not switch profile'));
    }
  };

  const handleCreateProfile = async (
    input: { name: string; icon?: string; color?: string },
    renameCurrentTo?: string,
  ) => {
    if (syncing || buildingColor !== null) return;
    try {
      if (renameCurrentTo) {
        api.updateProfile(activeProfile.id, { name: renameCurrentTo });
      }
      const created = api.createProfile(input);
      setProfileState(api.getProfiles());
      resetNavigationForProfile();
      await loadAll();
      const tr = getTranslator(loadSettings().language);
      notify(tr(`Nýr notandi búinn til: ${created.profile.name}`, `Profile created: ${created.profile.name}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t('Gat ekki búið til notanda', 'Could not create profile'));
    }
  };

  const handleUpdateProfile = (
    profileId: string,
    patch: Partial<Pick<UserProfile, 'name' | 'icon' | 'color'>>,
  ) => {
    try {
      api.updateProfile(profileId, patch);
      setProfileState(api.getProfiles());
      notify(t('Notandi uppfærður', 'Profile updated'));
    } catch (err) {
      notify(err instanceof Error ? err.message : t('Gat ekki uppfært notanda', 'Could not update profile'));
    }
  };

  const handleDeleteProfile = async (profileId: string) => {
    if (syncing || buildingColor !== null) return;
    try {
      const target = profiles.find((p) => p.id === profileId);
      const wasActive = profileId === activeProfile.id;
      await api.deleteProfile(profileId);
      setProfileState(api.getProfiles());
      if (wasActive) {
        resetNavigationForProfile();
        await loadAll();
      }
      const tr = getTranslator(loadSettings().language);
      notify(tr(`Notanda eytt: ${target?.name ?? ''}`, `Profile deleted: ${target?.name ?? ''}`));
    } catch (err) {
      notify(err instanceof Error ? err.message : t('Gat ekki eytt notanda', 'Could not delete profile'));
    }
  };

  const handleManageProfiles = () => {
    setTab('settings');
    window.requestAnimationFrame(() => {
      document.getElementById('profiles-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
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
    !settings?.setupSkipped &&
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
          <nav className="nav-tabs nav-tabs-setup">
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
          <nav className="nav-tabs nav-tabs-main">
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
        <div className="topbar-actions">
          {!needsSetup && (
            <button
              type="button"
              className={`nav-tab mobile-guide-btn ${tab === 'guide' ? 'active' : ''}`}
              onClick={() => setTab('guide')}
              title={t('Hvernig virkar?', 'How it works')}
              aria-label={t('Hvernig virkar?', 'How it works')}
            >
              <BookOpen size={17} />
            </button>
          )}
          <button
            type="button"
            className="kids-mode-launch-btn"
            onClick={() => toggleKidsMode(true)}
            title={t('Opna Skákævintýri (Krakkahamur)', 'Open Chess Adventure (Kids Mode)')}
          >
            <span>⭐</span>
            <span className="kids-mode-launch-label">{t('Krakkahamur', 'Kids Mode')}</span>
          </button>
          <ProfileSwitcher
            profiles={profiles}
            activeProfile={activeProfile}
            disabled={syncing || buildingColor !== null}
            onSwitch={(id) => void handleSwitchProfile(id)}
            onCreate={(input) => void handleCreateProfile(input)}
            onManage={needsSetup ? undefined : handleManageProfiles}
          />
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
              key={activeProfile.id}
              activeProfile={activeProfile}
              showProfileBadge={profiles.length > 1}
              onSetupComplete={handleWelcomeSetup}
              onSkipSetup={handleSkipSetup}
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
                key={activeProfile.id}
                dashboard={dashboard}
                activeProfileName={profiles.length > 1 ? activeProfile.name : undefined}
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
                key={activeProfile.id}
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
                key={activeProfile.id}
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
                key={activeProfile.id}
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
                key={activeProfile.id}
                settings={settings}
                profiles={profiles}
                activeProfile={activeProfile}
                busySwitching={syncing || buildingColor !== null}
                explorerProxyActive={explorerProxyActive}
                onSettingsSaved={async (s) => {
                  setSettings(s);
                  setProfileState(api.getProfiles());
                  setProgress(await api.getProgress());
                  refreshDashboard();
                }}
                onSwitchProfile={(id) => void handleSwitchProfile(id)}
                onCreateProfile={(input, renameCurrent) => void handleCreateProfile(input, renameCurrent)}
                onUpdateProfile={handleUpdateProfile}
                onDeleteProfile={(id) => void handleDeleteProfile(id)}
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

      {!needsSetup && (
        <nav className="mobile-bottom-nav" aria-label={t('Aðalvalmynd', 'Main navigation')}>
          <button
            type="button"
            className={`mobile-nav-item ${tab === 'dashboard' ? 'active' : ''}`}
            onClick={() => {
              setTab('dashboard');
              refreshDashboard();
            }}
          >
            <span className="mobile-nav-icon">
              <LayoutDashboard size={20} />
            </span>
            <span className="mobile-nav-label">{t('Yfirlit', 'Home')}</span>
          </button>

          <button
            type="button"
            className={`mobile-nav-item ${tab === 'drill' ? 'active' : ''}`}
            onClick={() => setTab('drill')}
          >
            <span className="mobile-nav-icon">
              <Swords size={20} />
              {totalDue > 0 && (
                <span className="mobile-nav-badge">{totalDue > 99 ? '99+' : totalDue}</span>
              )}
            </span>
            <span className="mobile-nav-label">{t('Æfa', 'Drill')}</span>
          </button>

          <button
            type="button"
            className={`mobile-nav-item ${tab === 'tactics' ? 'active' : ''}`}
            onClick={() => setTab('tactics')}
          >
            <span className="mobile-nav-icon">
              <Zap size={20} />
              {tacticsSummary.due > 0 && (
                <span className="mobile-nav-badge">
                  {tacticsSummary.due > 99 ? '99+' : tacticsSummary.due}
                </span>
              )}
            </span>
            <span className="mobile-nav-label">{t('Taktík', 'Tactics')}</span>
          </button>

          <button
            type="button"
            className={`mobile-nav-item ${tab === 'explorer' ? 'active' : ''}`}
            onClick={() => setTab('explorer')}
          >
            <span className="mobile-nav-icon">
              <Compass size={20} />
            </span>
            <span className="mobile-nav-label">{t('Kanna', 'Explore')}</span>
          </button>

          <button
            type="button"
            className={`mobile-nav-item ${tab === 'settings' ? 'active' : ''}`}
            onClick={() => setTab('settings')}
          >
            <span className="mobile-nav-icon">
              <SettingsIcon size={20} />
            </span>
            <span className="mobile-nav-label">{t('Stillingar', 'Settings')}</span>
          </button>
        </nav>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );

  if (kidsMode) {
    return (
      <LanguageContext.Provider value={language}>
        <KidsApp onExitKidsMode={() => toggleKidsMode(false)} />
      </LanguageContext.Provider>
    );
  }

  return <LanguageContext.Provider value={language}>{layout}</LanguageContext.Provider>;
}
