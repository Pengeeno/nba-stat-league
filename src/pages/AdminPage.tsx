import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GitMerge,
  LogOut,
  ShieldCheck,
  Trash2,
  Trophy,
  Upload,
  Video,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  downloadPlayoffBoxScoreTemplate,
  parseLeagueWorkbook,
  type ParsedWorkbookPreview,
} from '../lib/excelImporter';
import {
  commitBatchOperations,
  fetchImportLogs,
  logImportEvent,
  removeDocument,
  saveDocument,
  type BatchWriteOp,
} from '../lib/firestoreService';
import { compressImageToDataUrl } from '../lib/mediaUpload';
import { buildTeamFromImport, FRANCHISE_CATALOG, slugifyId } from '../data/franchises';
import { parseOptionalNumber } from '../lib/formatters';
import { parseYouTubeUrl } from '../lib/youtube';
import { buildMergeTeamBatchOps, detectDuplicateTeamGroups } from '../lib/mergeDuplicateTeams';
import { findDuplicatePlayoffStatIds } from '../lib/playoffStats';
import {
  buildHistoricalPlayoffBatchOps,
  getMissingHistoricalPlayoffSeasonLabels,
} from '../data/historicalPlayoffs';
import {
  build2026PlayoffsBatchOps,
  is2026PlayoffsMissingInFirestore,
} from '../data/playoffs2026_27';
import {
  build2026StandingsBatchOps,
  is2026StandingsMissingInFirestore,
} from '../data/standings2026_27';
import {
  build2026AwardsBatchOps,
  is2026AwardsMissingInFirestore,
} from '../data/awards2026_27';
import type { ImportLog, Season, SeasonStat, TeamStanding } from '../types/league';

type AdminTab =
  | 'import'
  | 'seasons'
  | 'players'
  | 'teams'
  | 'stats'
  | 'playoffs'
  | 'accolades'
  | 'backups';

export const AdminPage: React.FC = () => {
  const {
    user,
    isAdmin,
    signInAdmin,
    signOutAdmin,
    authError,
    signingIn,
    refreshData,
    seasons,
    teams,
    players,
    playerSeasonProfiles,
    seasonStats,
    playoffStats,
    careerAverages,
    standings,
    accolades,
    playoffSeries,
    games,
    playerGameStats,
    transfers,
    championships,
    nbaCups,
    nbaCupGames,
    mediaAssets,
    teamById,
    playerById,
    firestoreDataset,
  } = useLeague();

  const [tab, setTab] = useState<AdminTab>('import');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Importer state
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importMode, setImportMode] = useState<'auto' | 'playoff_stats' | 'box_scores'>('auto');
  const [importDefaultSeasonId, setImportDefaultSeasonId] = useState<string>('');
  const [importDefaultGameType, setImportDefaultGameType] = useState<'playoff' | 'regular'>('playoff');
  const [rosterSeasonOverride, setRosterSeasonOverride] = useState<string>('');
  const [preview, setPreview] = useState<ParsedWorkbookPreview | null>(null);
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [commitProgress, setCommitProgress] = useState<{ done: number; total: number } | null>(null);
  const [importLogs, setImportLogs] = useState<ImportLog[]>([]);

  // Season form
  const [seasonLabel, setSeasonLabel] = useState('');
  const [seasonNumber, setSeasonNumber] = useState('3');
  const [seasonStatus, setSeasonStatus] = useState<Season['status']>('active');
  const [seasonIsCurrent, setSeasonIsCurrent] = useState(true);

  // Championship form
  const [champSeasonId, setChampSeasonId] = useState('');
  const [champTeamId, setChampTeamId] = useState('');
  const [runnerUpTeamId, setRunnerUpTeamId] = useState('');
  const [seriesScore, setSeriesScore] = useState('');
  const [finalsMvpId, setFinalsMvpId] = useState('');

  // Player form
  const [editPlayerId, setEditPlayerId] = useState('');
  const [pName, setPName] = useState('');
  const [pTeamId, setPTeamId] = useState('');
  const [pJersey, setPJersey] = useState('');
  const [pPos1, setPPos1] = useState('PG');
  const [pPos2, setPPos2] = useState('');
  const [pOvr, setPOvr] = useState('80');
  const [pAge, setPAge] = useState('24');
  const [pHeight, setPHeight] = useState("6'5\"");
  const [pWeight, setPWeight] = useState('210');
  const [pFrom, setPFrom] = useState('');
  const [pYearsPro, setPYearsPro] = useState('1');
  const [pDraft, setPDraft] = useState('');
  const [pPersonality, setPPersonality] = useState('');

  // Transfer form
  const [trPlayerId, setTrPlayerId] = useState('');
  const [trToTeamId, setTrToTeamId] = useState('');
  const [trSeasonId, setTrSeasonId] = useState('');
  const [trType, setTrType] = useState<'Trade' | 'Free Agency' | 'Draft' | 'Waiver' | 'Extension'>('Trade');
  const [trDate, setTrDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [trNotes, setTrNotes] = useState('');

  // Team form
  const [tName, setTName] = useState('');
  const [tCode, setTCode] = useState('');
  const [tConf, setTConf] = useState<'East' | 'West'>('East');
  const [tDiv, setTDiv] = useState('');
  const [tFoundedYear, setTFoundedYear] = useState('');
  const [tPrimary, setTPrimary] = useState('#E86A24');
  const [tSecondary, setTSecondary] = useState('#1E293B');

  // Stat form
  const [stTarget, setStTarget] = useState<'regular' | 'playoff'>('regular');
  const [stSeasonId, setStSeasonId] = useState('');
  const [stPlayerId, setStPlayerId] = useState('');
  const [stTeamId, setStTeamId] = useState('');
  const [stGp, setStGp] = useState('');
  const [stGs, setStGs] = useState('');
  const [stMpg, setStMpg] = useState('');
  const [stPpg, setStPpg] = useState('');
  const [stOrpg, setStOrpg] = useState('');
  const [stRpg, setStRpg] = useState('');
  const [stApg, setStApg] = useState('');
  const [stSpg, setStSpg] = useState('');
  const [stBpg, setStBpg] = useState('');
  const [stTopg, setStTopg] = useState('');
  const [stFg, setStFg] = useState('');
  const [st3p, setSt3p] = useState('');
  const [stFt, setStFt] = useState('');

  // Standing form
  const [sdSeasonId, setSdSeasonId] = useState('');
  const [sdTeamId, setSdTeamId] = useState('');
  const [sdRank, setSdRank] = useState('1');
  const [sdWins, setSdWins] = useState('0');
  const [sdLosses, setSdLosses] = useState('0');
  const [sdGb, setSdGb] = useState('0');
  const [sdPpg, setSdPpg] = useState('');
  const [sdPapg, setSdPapg] = useState('');
  const [sdStreak, setSdStreak] = useState('');

  // Playoff Series form
  const [psEditId, setPsEditId] = useState('');
  const [psSeasonId, setPsSeasonId] = useState('');
  const [psConf, setPsConf] = useState<'East' | 'West' | 'Finals'>('East');
  const [psRound, setPsRound] = useState('1');
  const [psRoundName, setPsRoundName] = useState('First Round');
  const [psMatchupSlot, setPsMatchupSlot] = useState<number | null>(null);
  const [psHighTeamId, setPsHighTeamId] = useState('');
  const [psHighRank, setPsHighRank] = useState('1');
  const [psLowTeamId, setPsLowTeamId] = useState('');
  const [psLowRank, setPsLowRank] = useState('8');
  const [psHighWins, setPsHighWins] = useState('0');
  const [psLowWins, setPsLowWins] = useState('0');
  const [psBestOf, setPsBestOf] = useState('1');
  const [psVideoUrl, setPsVideoUrl] = useState('');

  // Game form
  const [gmEditId, setGmEditId] = useState('');
  const [gmCustomId, setGmCustomId] = useState('');
  const [gmSeasonId, setGmSeasonId] = useState('');
  const [gmType, setGmType] = useState<'regular' | 'playoff'>('playoff');
  const [gmSeriesId, setGmSeriesId] = useState('');
  const [gmGameNumber, setGmGameNumber] = useState('');
  const [gmDate, setGmDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [gmAwayTeamId, setGmAwayTeamId] = useState('');
  const [gmHomeTeamId, setGmHomeTeamId] = useState('');
  const [gmAwayScore, setGmAwayScore] = useState('');
  const [gmHomeScore, setGmHomeScore] = useState('');
  const [gmNotes, setGmNotes] = useState('');
  const [gmVideoUrl, setGmVideoUrl] = useState('');

  // Accolade form
  const [acSeasonId, setAcSeasonId] = useState('');
  const [acPlayerId, setAcPlayerId] = useState('');
  const [acAward, setAcAward] = useState('MVP');
  const [acYear, setAcYear] = useState('2026');

  // Media upload
  const [mediaKind, setMediaKind] = useState<'player_portrait' | 'team_logo'>('player_portrait');
  const [mediaEntityId, setMediaEntityId] = useState('');

  // Duplicate team merge state
  const [mergingTeams, setMergingTeams] = useState(false);
  const [mergeSourceId, setMergeSourceId] = useState('');
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [addingPresetTeam, setAddingPresetTeam] = useState<string | null>(null);
  const [syncingPlayoffs, setSyncingPlayoffs] = useState(false);
  const [syncingPlayoffs2026, setSyncingPlayoffs2026] = useState(false);
  const [syncingStandings2026, setSyncingStandings2026] = useState(false);
  const [syncingAwards2026, setSyncingAwards2026] = useState(false);

  const duplicatePlans = useMemo(() => detectDuplicateTeamGroups(teams), [teams]);
  const missingHistoricalPlayoffs = useMemo(
    () => getMissingHistoricalPlayoffSeasonLabels(firestoreDataset),
    [firestoreDataset]
  );
  const missing2026Playoffs = useMemo(
    () => is2026PlayoffsMissingInFirestore(firestoreDataset),
    [firestoreDataset]
  );
  const missing2026Standings = useMemo(
    () => is2026StandingsMissingInFirestore(firestoreDataset),
    [firestoreDataset]
  );
  const missing2026Awards = useMemo(
    () => is2026AwardsMissingInFirestore(firestoreDataset),
    [firestoreDataset]
  );
  const missingCatalogFranchises = useMemo(() => {
    const existingCodes = new Set(teams.map((t) => t.code.toUpperCase()));
    const existingIds = new Set(teams.map((t) => t.id.toLowerCase()));
    return FRANCHISE_CATALOG.filter(
      (f) => !existingCodes.has(f.code.toUpperCase()) && !existingIds.has(slugifyId(f.code))
    );
  }, [teams]);

  useEffect(() => {
    if (isAdmin) {
      fetchImportLogs().then(setImportLogs).catch(() => {});
    }
  }, [isAdmin]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto my-12 bg-[#12151C] border border-white/10 rounded-xl p-6 text-center space-y-4">
        <div className="w-11 h-11 rounded-lg bg-[#1A1E28] border border-white/10 flex items-center justify-center mx-auto text-orange-400">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-white">Administrator Sign-In Required</h2>
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
            Public visitors can browse all league statistics, standings, and profiles. Sign in with your
            authorized Google administrator account to import workbooks or manage league records.
          </p>
        </div>
        {authError && (
          <div className="bg-rose-950/40 border border-rose-500/35 rounded-lg p-3 text-xs text-rose-200 text-left leading-relaxed">
            {authError}
          </div>
        )}
        <button
          type="button"
          disabled={signingIn}
          onClick={() => signInAdmin()}
          className="w-full py-2.5 px-4 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-xs font-semibold text-white transition-colors"
        >
          {signingIn ? 'Opening Google Sign-In...' : 'Sign In with Google'}
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto my-12 bg-[#12151C] border border-white/10 rounded-xl p-6 text-center space-y-4">
        <h2 className="text-lg font-semibold text-white">Access Restricted</h2>
        <p className="text-xs text-slate-400 leading-relaxed">
          Signed in as <span className="text-slate-200">{user.email}</span>
          {!user.emailVerified ? ' (email not verified)' : ''}. This account is not authorized
          to modify league database records.
        </p>
        {authError && (
          <div className="bg-rose-950/40 border border-rose-500/35 rounded-lg p-3 text-xs text-rose-200 text-left leading-relaxed">
            {authError}
          </div>
        )}
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={signingIn}
            onClick={() => signInAdmin()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-xs font-semibold text-white"
          >
            {signingIn ? 'Opening Google Sign-In...' : 'Switch Google Account'}
          </button>
          <button
            type="button"
            onClick={() => signOutAdmin()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1E28] border border-white/10 text-xs text-slate-200 hover:bg-[#242A38]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const notify = (type: 'ok' | 'err', text: string) => {
    setStatusMsg({ type, text });
  };

  const handleFileSelect = async (
    file: File,
    opts?: {
      targetSeasonOverride?: string;
      mode?: 'auto' | 'playoff_stats' | 'box_scores';
      defaultSeasonId?: string;
      defaultGameType?: 'playoff' | 'regular';
    }
  ) => {
    setImportFile(file);
    setParsing(true);
    setStatusMsg(null);
    try {
      const parsed = await parseLeagueWorkbook(file, {
        rosterSeasonOverride: opts?.targetSeasonOverride ?? (rosterSeasonOverride || undefined),
        importMode: opts?.mode ?? importMode,
        defaultSeasonId: opts?.defaultSeasonId ?? (importDefaultSeasonId || seasons[seasons.length - 1]?.id || undefined),
        defaultGameType: opts?.defaultGameType ?? importDefaultGameType,
        existing: { seasons, teams, players, playoffSeries, games },
      });
      setPreview(parsed);
      if (parsed.rosterTargetSeasonId) {
        setRosterSeasonOverride(parsed.rosterTargetSeasonId);
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to parse workbook');
      setPreview(null);
    } finally {
      setParsing(false);
    }
  };

  const handleCommitImport = async () => {
    if (!preview || !user) return;
    setCommitting(true);
    setStatusMsg(null);
    try {
      const ops: BatchWriteOp[] = [];
      for (const s of preview.seasons) ops.push({ collection: 'seasons', id: s.id, data: { ...s } });
      for (const t of preview.teams) ops.push({ collection: 'teams', id: t.id, data: { ...t } });
      for (const p of preview.players) {
        // Preserve existing portraitUrl if already uploaded
        const existingP = playerById.get(p.id);
        ops.push({
          collection: 'players',
          id: p.id,
          data: { ...p, portraitUrl: existingP?.portraitUrl ?? p.portraitUrl ?? null },
        });
      }
      for (const sp of preview.playerSeasonProfiles) {
        ops.push({ collection: 'playerSeasonProfiles', id: sp.id, data: { ...sp } });
      }
      for (const st of preview.seasonStats) {
        ops.push({ collection: 'seasonStats', id: st.id, data: { ...st } });
      }
      for (const pst of preview.playoffStats) {
        ops.push({ collection: 'playoffStats', id: pst.id, data: { ...pst } });
      }
      for (const ca of preview.careerAverages) {
        ops.push({ collection: 'careerAverages', id: ca.id, data: { ...ca } });
      }
      for (const sd of preview.standings) {
        ops.push({ collection: 'standings', id: sd.id, data: { ...sd } });
      }
      for (const ac of preview.accolades) {
        ops.push({ collection: 'accolades', id: ac.id, data: { ...ac } });
      }
      for (const ch of preview.championships) {
        ops.push({ collection: 'championships', id: ch.id, data: { ...ch } });
      }
      for (const gm of preview.games) {
        ops.push({ collection: 'games', id: gm.id, data: { ...gm } });
      }
      for (const pgs of preview.playerGameStats) {
        ops.push({ collection: 'playerGameStats', id: pgs.id, data: { ...pgs } });
      }

      setCommitProgress({ done: 0, total: ops.length });
      await commitBatchOperations(ops, (done, total) => setCommitProgress({ done, total }));

      const parts = [
        preview.teams.length > 0 ? `${preview.teams.length} teams` : null,
        preview.players.length > 0 ? `${preview.players.length} players` : null,
        preview.seasonStats.length > 0 ? `${preview.seasonStats.length} season stats` : null,
        preview.playoffStats.length > 0 ? `${preview.playoffStats.length} playoff stats` : null,
        preview.careerAverages.length > 0 ? `${preview.careerAverages.length} career` : null,
        preview.accolades.length > 0 ? `${preview.accolades.length} accolades` : null,
        preview.standings.length > 0 ? `${preview.standings.length} standings` : null,
        preview.games.length > 0 ? `${preview.games.length} games` : null,
        preview.playerGameStats.length > 0 ? `${preview.playerGameStats.length} box score lines` : null,
      ].filter(Boolean);
      const summary = (parts.length > 0 ? parts.join(', ') : `${ops.length} records`).slice(0, 500);
      await logImportEvent({
        id: `import-${Date.now()}`,
        fileName: preview.fileName,
        importedAt: new Date().toISOString(),
        importedByUid: user.uid,
        summary,
      });

      await refreshData();
      const logs = await fetchImportLogs();
      setImportLogs(logs);
      notify('ok', `Successfully imported ${ops.length} records (${summary}).`);
      setPreview(null);
      setImportFile(null);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Database import failed');
    } finally {
      setCommitting(false);
      setCommitProgress(null);
    }
  };

  const handleSaveSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(seasonNumber) || seasons.length + 1;
    const id = `season-${num}`;
    try {
      await saveDocument('seasons', {
        id,
        label: seasonLabel.trim() || `Season ${num}`,
        seasonNumber: num,
        isCurrent: seasonIsCurrent,
        status: seasonStatus,
        championTeamId: null,
        finalsMvpPlayerId: null,
        notes: null,
        updatedAt: new Date().toISOString(),
      });
      await refreshData();
      setSeasonLabel('');
      notify('ok', `Saved season ${seasonLabel || num}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save season');
    }
  };

  const handleSaveChampionship = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = seasons.find((x) => x.id === champSeasonId);
    const champ = teamById.get(champTeamId);
    if (!s || !champ) return notify('err', 'Select both a season and a champion franchise.');
    const runner = runnerUpTeamId ? teamById.get(runnerUpTeamId) : undefined;
    const fmvp = finalsMvpId ? playerById.get(finalsMvpId) : undefined;
    try {
      await saveDocument('championships', {
        id: s.id,
        seasonId: s.id,
        seasonLabel: s.label,
        seasonNumber: s.seasonNumber,
        championTeamId: champ.id,
        championTeamName: champ.name,
        runnerUpTeamId: runner?.id ?? null,
        runnerUpTeamName: runner?.name ?? null,
        seriesScore: seriesScore.trim() || null,
        finalsMvpPlayerId: fmvp?.id ?? null,
        finalsMvpPlayerName: fmvp?.name ?? null,
      });
      await refreshData();
      notify('ok', `Saved ${s.label} championship record.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save championship');
    }
  };

  const loadPlayerIntoForm = (id: string) => {
    setEditPlayerId(id);
    const p = playerById.get(id);
    if (!p) return;
    setPName(p.name);
    setPTeamId(p.currentTeamId || '');
    setPJersey(p.jerseyNumber || '');
    setPPos1(p.primaryPos || 'PG');
    setPPos2(p.secondaryPos || '');
    setPOvr(p.ovr != null ? String(p.ovr) : '');
    setPAge(p.age != null ? String(p.age) : '');
    setPHeight(p.height || '');
    setPWeight(p.weightLb != null ? String(p.weightLb) : '');
    setPFrom(p.from || '');
    setPYearsPro(p.yearsPro != null ? String(p.yearsPro) : '');
    setPDraft(p.draft || '');
    setPPersonality(p.personality || '');
  };

  const handleSavePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) return notify('err', 'Player name is required.');
    const id = editPlayerId || slugifyId(pName);
    const existing = playerById.get(id);
    try {
      await saveDocument('players', {
        id,
        name: pName.trim(),
        currentTeamId: pTeamId || null,
        jerseyNumber: pJersey.trim() || null,
        primaryPos: pPos1.trim() || null,
        secondaryPos: pPos2.trim() || null,
        ovr: parseOptionalNumber(pOvr),
        age: parseOptionalNumber(pAge),
        height: pHeight.trim() || null,
        weightLb: parseOptionalNumber(pWeight),
        from: pFrom.trim() || null,
        yearsPro: parseOptionalNumber(pYearsPro),
        draft: pDraft.trim() || null,
        personality: pPersonality.trim() || null,
        portraitUrl: existing?.portraitUrl ?? null,
        isActive: true,
      });
      await refreshData();
      notify('ok', `Saved player ${pName.trim()}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save player');
    }
  };

  const handleTransferPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = playerById.get(trPlayerId);
    const toTeam = teamById.get(trToTeamId);
    const s = seasons.find((x) => x.id === trSeasonId) ?? seasons[seasons.length - 1];
    if (!p || !toTeam || !s) return notify('err', 'Select player, destination team, and season.');

    try {
      await saveDocument('transfers', {
        id: `tr-${Date.now()}-${p.id}`,
        playerId: p.id,
        playerName: p.name,
        fromTeamId: p.currentTeamId ?? null,
        toTeamId: toTeam.id,
        seasonId: s.id,
        seasonLabel: s.label,
        date: trDate,
        transactionType: trType,
        notes: trNotes.trim() || null,
      });
      await saveDocument('players', {
        ...p,
        currentTeamId: toTeam.id,
      });
      await refreshData();
      setTrNotes('');
      notify('ok', `Transferred ${p.name} to ${toTeam.name}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Transfer failed');
    }
  };

  const handleSaveTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim() || !tCode.trim()) return notify('err', 'Team name and code are required.');
    const built = buildTeamFromImport(tName.trim(), tCode.trim().toUpperCase(), tConf);
    built.division = tDiv.trim() || built.division;
    built.foundedYear = parseOptionalNumber(tFoundedYear) ?? built.foundedYear ?? null;
    built.primaryColor = tPrimary;
    built.secondaryColor = tSecondary;
    try {
      await saveDocument('teams', built);
      await refreshData();
      notify('ok', `Saved franchise ${built.name} (${built.code}).`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save team');
    }
  };

  const handleQuickAddFranchise = async (code: string) => {
    const preset = FRANCHISE_CATALOG.find((f) => f.code === code);
    if (!preset) return;
    setAddingPresetTeam(code);
    setStatusMsg(null);
    try {
      const built = buildTeamFromImport(preset.name, preset.code, preset.defaultConference);
      await saveDocument('teams', built);
      await refreshData();
      const debutNote = built.foundedYear ? ` (debut ${built.foundedYear}–${String(built.foundedYear + 1).slice(-2)})` : '';
      notify('ok', `Added ${built.name} (${built.code})${debutNote} to the league with its official logo and branding.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : `Failed to add ${preset.name}`);
    } finally {
      setAddingPresetTeam(null);
    }
  };

  const handleSetBknDebut2026 = async () => {
    const bkn = teamById.get('bkn');
    if (!bkn) return;
    setAddingPresetTeam('BKN');
    setStatusMsg(null);
    try {
      await saveDocument('teams', { ...bkn, foundedYear: 2026 });
      await refreshData();
      notify('ok', 'Set Brooklyn Nets (BKN) league arrival to 2026–27. Prior seasons (2024–25 and 2025–26) now exclude BKN.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to update Brooklyn Nets debut year');
    } finally {
      setAddingPresetTeam(null);
    }
  };

  const datasetSnapshot = {
    seasons,
    teams,
    players,
    playerSeasonProfiles,
    seasonStats,
    playoffStats,
    careerAverages,
    standings,
    accolades,
    playoffSeries,
    games,
    playerGameStats,
    transfers,
    championships,
    nbaCups,
    nbaCupGames,
    mediaAssets,
  };

  const handleAutoMergeDuplicates = async () => {
    if (duplicatePlans.length === 0) return;
    setMergingTeams(true);
    setStatusMsg(null);
    try {
      const ops = buildMergeTeamBatchOps(duplicatePlans, datasetSnapshot);
      await commitBatchOperations(ops);
      await refreshData();
      const mergedCodes = duplicatePlans
        .flatMap((p) => p.duplicates.map((d) => `${d.code} -> ${p.canonicalTeam.code}`))
        .join(', ');
      notify('ok', `Merged duplicate franchises (${mergedCodes}) and updated ${ops.length} database records.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to merge duplicate teams');
    } finally {
      setMergingTeams(false);
    }
  };

  const handleManualMergeTeams = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeSourceId || !mergeTargetId) return notify('err', 'Select both a duplicate team and a target franchise.');
    if (mergeSourceId === mergeTargetId) return notify('err', 'Source and target franchises must be different.');
    const source = teamById.get(mergeSourceId);
    const target = teamById.get(mergeTargetId);
    if (!source || !target) return notify('err', 'Selected teams could not be found.');

    setMergingTeams(true);
    setStatusMsg(null);
    try {
      const ops = buildMergeTeamBatchOps(
        [
          {
            canonicalTeam: {
              ...target,
              logoUrl: target.logoUrl ?? source.logoUrl ?? null,
              foundedYear: target.foundedYear ?? source.foundedYear ?? null,
            },
            duplicates: [source],
          },
        ],
        datasetSnapshot
      );
      await commitBatchOperations(ops);
      await refreshData();
      setMergeSourceId('');
      notify('ok', `Merged ${source.name} (${source.code}) into ${target.name} (${target.code}) across ${ops.length} records.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Manual team merge failed');
    } finally {
      setMergingTeams(false);
    }
  };

  const handleSaveStat = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = seasons.find((x) => x.id === stSeasonId);
    const p = playerById.get(stPlayerId);
    const t = teamById.get(stTeamId || p?.currentTeamId || '');
    if (!s || !p || !t) return notify('err', 'Select season, player, and team.');

    const record: SeasonStat = {
      id: `${s.id}_${p.id}_${t.id}`,
      seasonId: s.id,
      seasonLabel: s.label,
      seasonNumber: s.seasonNumber,
      playerId: p.id,
      playerName: p.name,
      teamId: t.id,
      teamCode: t.code,
      teamName: t.name,
      gp: parseOptionalNumber(stGp),
      gs: parseOptionalNumber(stGs),
      mpg: parseOptionalNumber(stMpg),
      ppg: parseOptionalNumber(stPpg),
      orpg: parseOptionalNumber(stOrpg),
      rpg: parseOptionalNumber(stRpg),
      apg: parseOptionalNumber(stApg),
      spg: parseOptionalNumber(stSpg),
      bpg: parseOptionalNumber(stBpg),
      topg: parseOptionalNumber(stTopg),
      fgPct: parseOptionalNumber(stFg),
      threePct: parseOptionalNumber(st3p),
      ftPct: parseOptionalNumber(stFt),
      totalPts: null,
      totalReb: null,
      totalAst: null,
      totalStl: null,
      totalBlk: null,
      totalTov: null,
    };
    try {
      await saveDocument(stTarget === 'regular' ? 'seasonStats' : 'playoffStats', record);
      await refreshData();
      notify('ok', `Saved ${stTarget} stat line for ${p.name} (${s.label}).`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save stat line');
    }
  };

  const handleSaveStanding = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = seasons.find((x) => x.id === sdSeasonId);
    const t = teamById.get(sdTeamId);
    if (!s || !t) return notify('err', 'Select season and team.');
    const wins = Number(sdWins) || 0;
    const losses = Number(sdLosses) || 0;
    const winPct = wins + losses > 0 ? Number((wins / (wins + losses)).toFixed(3)) : null;
    const ppg = parseOptionalNumber(sdPpg);
    const papg = parseOptionalNumber(sdPapg);
    const standing: TeamStanding = {
      id: `${s.id}_${t.id}`,
      seasonId: s.id,
      seasonLabel: s.label,
      conference: t.conference,
      rank: Number(sdRank) || 1,
      teamId: t.id,
      teamName: t.name,
      code: t.code,
      wins,
      losses,
      winPct,
      gb: sdGb.trim() || null,
      home: null,
      road: null,
      conf: null,
      div: null,
      ppg,
      papg,
      diff: ppg != null && papg != null ? Number((ppg - papg).toFixed(1)) : null,
      streak: sdStreak.trim() || null,
    };
    try {
      await saveDocument('standings', standing);
      await refreshData();
      notify('ok', `Saved standing for ${t.name} (${s.label}).`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save standing');
    }
  };

  const handleSyncHistoricalPlayoffs = async () => {
    setSyncingPlayoffs(true);
    setStatusMsg(null);
    try {
      const ops = buildHistoricalPlayoffBatchOps(firestoreDataset);
      await commitBatchOperations(ops);
      await refreshData();
      notify(
        'ok',
        `Saved 2024–25 and 2025–26 playoff brackets, championship records, and Finals closeout details (${ops.length} database records).`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to sync playoff brackets');
    } finally {
      setSyncingPlayoffs(false);
    }
  };

  const handleSync2026Playoffs = async () => {
    setSyncingPlayoffs2026(true);
    setStatusMsg(null);
    try {
      const ops = build2026PlayoffsBatchOps(firestoreDataset);
      await commitBatchOperations(ops);
      await refreshData();
      notify(
        'ok',
        `Saved 2026–27 playoff bracket to Firestore (${ops.length} database records). Existing results and video links were preserved.`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save 2026–27 playoff bracket');
    } finally {
      setSyncingPlayoffs2026(false);
    }
  };

  const handleSync2026Standings = async () => {
    setSyncingStandings2026(true);
    setStatusMsg(null);
    try {
      const ops = build2026StandingsBatchOps(firestoreDataset);
      await commitBatchOperations(ops);
      await refreshData();
      notify('ok', `Saved 2026–27 Eastern and Western Conference standings (${ops.length} database records).`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to sync 2026–27 standings');
    } finally {
      setSyncingStandings2026(false);
    }
  };

  const handleSync2026Awards = async () => {
    setSyncingAwards2026(true);
    setStatusMsg(null);
    try {
      const ops = build2026AwardsBatchOps(firestoreDataset);
      await commitBatchOperations(ops);
      await refreshData();
      notify('ok', `Saved 2026–27 major awards, All-NBA First/Second/Third Teams, and All-Defensive First/Second Teams (${ops.length} database records).`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to sync 2026–27 awards');
    } finally {
      setSyncingAwards2026(false);
    }
  };

  const handleSelectSeriesToEdit = (seriesId: string) => {
    setPsEditId(seriesId);
    if (!seriesId) {
      setPsMatchupSlot(null);
      setPsVideoUrl('');
      return;
    }
    const found = playoffSeries.find((ps) => ps.id === seriesId);
    if (!found) return;
    setPsSeasonId(found.seasonId);
    setPsConf(found.conference);
    setPsRound(String(found.round));
    setPsRoundName(found.roundName);
    setPsMatchupSlot(found.matchupSlot ?? null);
    setPsHighTeamId(found.higherSeedTeamId || '');
    setPsHighRank(found.higherSeedRank != null ? String(found.higherSeedRank) : '');
    setPsLowTeamId(found.lowerSeedTeamId || '');
    setPsLowRank(found.lowerSeedRank != null ? String(found.lowerSeedRank) : '');
    setPsHighWins(String(found.higherSeedWins ?? 0));
    setPsLowWins(String(found.lowerSeedWins ?? 0));
    setPsBestOf(String(found.bestOf));
    setPsVideoUrl(found.videoUrl || '');
  };

  const handleSelectGameToEdit = (gameId: string) => {
    setGmEditId(gameId);
    setGmCustomId(gameId);
    if (!gameId) {
      setGmGameNumber('');
      setGmNotes('');
      setGmVideoUrl('');
      setGmAwayScore('');
      setGmHomeScore('');
      return;
    }
    const found = games.find((g) => g.id === gameId);
    if (!found) return;
    setGmSeasonId(found.seasonId);
    setGmType(found.gameType);
    setGmSeriesId(found.seriesId || '');
    setGmGameNumber(found.gameNumber != null ? String(found.gameNumber) : '');
    setGmDate(found.date);
    setGmAwayTeamId(found.awayTeamId);
    setGmHomeTeamId(found.homeTeamId);
    setGmAwayScore(String(found.awayScore));
    setGmHomeScore(String(found.homeScore));
    setGmNotes(found.notes || '');
    setGmVideoUrl(found.videoUrl || '');
  };

  const handleSavePlayoffSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = seasons.find((x) => x.id === psSeasonId);
    if (!s) return notify('err', 'Select a season.');
    const rawVideo = psVideoUrl.trim();
    let normalizedVideoUrl: string | null = null;
    if (rawVideo) {
      const parsed = parseYouTubeUrl(rawVideo);
      if (!parsed) {
        return notify(
          'err',
          'Enter a valid YouTube link (e.g. https://www.youtube.com/watch?v=... or https://youtu.be/...).'
        );
      }
      normalizedVideoUrl = parsed.watchUrl;
    }
    const bestOfNum = Math.min(7, Math.max(1, Number(psBestOf) || 7));
    const winsNeeded = Math.ceil(bestOfNum / 2);
    const hw = Number(psHighWins) || 0;
    const lw = Number(psLowWins) || 0;
    const winnerId = hw >= winsNeeded ? psHighTeamId : lw >= winsNeeded ? psLowTeamId : null;
    const status = winnerId ? 'completed' : hw > 0 || lw > 0 ? 'in_progress' : 'scheduled';
    const existing = psEditId ? playoffSeries.find((ps) => ps.id === psEditId) : undefined;
    const id =
      psEditId || `series-${s.id}-${psConf}-${psRound}-${psHighTeamId || 'tbd'}-${psLowTeamId || 'tbd'}`;
    try {
      await saveDocument('playoffSeries', {
        id,
        seasonId: s.id,
        seasonLabel: s.label,
        conference: psConf,
        round: Number(psRound) || 1,
        roundName: psRoundName,
        matchupSlot: psMatchupSlot ?? existing?.matchupSlot ?? null,
        higherSeedTeamId: psHighTeamId || null,
        higherSeedRank: parseOptionalNumber(psHighRank),
        lowerSeedTeamId: psLowTeamId || null,
        lowerSeedRank: parseOptionalNumber(psLowRank),
        higherSeedWins: hw,
        lowerSeedWins: lw,
        winnerTeamId: winnerId,
        status,
        bestOf: bestOfNum,
        videoUrl: normalizedVideoUrl,
        gameVideos: existing?.gameVideos ?? null,
      });
      await refreshData();
      setPsVideoUrl(normalizedVideoUrl || '');
      notify('ok', `Saved playoff series (${psRoundName})${normalizedVideoUrl ? ' with YouTube video' : ''}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save playoff series');
    }
  };

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = seasons.find((x) => x.id === gmSeasonId);
    if (!s || !gmAwayTeamId || !gmHomeTeamId) return notify('err', 'Select season, away team, and home team.');
    const awayScore = Number(gmAwayScore);
    const homeScore = Number(gmHomeScore);
    if (!Number.isFinite(awayScore) || !Number.isFinite(homeScore)) return notify('err', 'Enter valid scores.');
    const rawVideo = gmVideoUrl.trim();
    let normalizedVideoUrl: string | null = null;
    if (rawVideo) {
      const parsed = parseYouTubeUrl(rawVideo);
      if (!parsed) {
        return notify(
          'err',
          'Enter a valid YouTube link for the game (e.g. https://www.youtube.com/watch?v=... or https://youtu.be/...).'
        );
      }
      normalizedVideoUrl = parsed.watchUrl;
    }
    const winnerTeamId = homeScore >= awayScore ? gmHomeTeamId : gmAwayTeamId;
    const isEditing = Boolean(gmEditId);
    const sanitizedCustomId = gmCustomId
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '')
      .slice(0, 140);
    const finalGameId = gmEditId || sanitizedCustomId || `game-${Date.now()}`;
    try {
      await saveDocument('games', {
        id: finalGameId,
        seasonId: s.id,
        seasonLabel: s.label,
        gameType: gmType,
        seriesId: gmType === 'playoff' && gmSeriesId ? gmSeriesId : null,
        gameNumber: parseOptionalNumber(gmGameNumber),
        date: gmDate,
        homeTeamId: gmHomeTeamId,
        awayTeamId: gmAwayTeamId,
        homeScore,
        awayScore,
        winnerTeamId,
        overtimePeriods: 0,
        notes: gmNotes.trim() || null,
        videoUrl: normalizedVideoUrl,
      });
      await refreshData();
      if (!isEditing) {
        setGmCustomId('');
        setGmAwayScore('');
        setGmHomeScore('');
        setGmGameNumber('');
        setGmNotes('');
        setGmVideoUrl('');
      } else {
        setGmVideoUrl(normalizedVideoUrl || '');
      }
      notify('ok', isEditing ? 'Updated game result.' : 'Logged game result.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save game');
    }
  };

  const handleSaveAccolade = async (e: React.FormEvent) => {
    e.preventDefault();
    const s = seasons.find((x) => x.id === acSeasonId);
    const p = playerById.get(acPlayerId);
    if (!s || !p || !acAward.trim()) return notify('err', 'Select season, player, and award.');
    const t = p.currentTeamId ? teamById.get(p.currentTeamId) : undefined;
    const id = slugifyId(`${s.id}_${p.id}_${acAward}_${acYear}`);
    try {
      await saveDocument('accolades', {
        id,
        playerId: p.id,
        playerName: p.name,
        teamId: t?.id ?? null,
        teamName: t?.name ?? null,
        award: acAward.trim(),
        awardYear: parseOptionalNumber(acYear),
        seasonId: s.id,
        seasonLabel: s.label,
        seasonNumber: s.seasonNumber,
      });
      await refreshData();
      notify('ok', `Assigned ${acAward.trim()} to ${p.name}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Failed to save accolade');
    }
  };

  const handleMediaUpload = async (file: File) => {
    if (!mediaEntityId) return notify('err', 'Select a player or team first.');
    try {
      const dataUrl = await compressImageToDataUrl(file, 256);
      await saveDocument('mediaAssets', {
        id: `${mediaKind}_${mediaEntityId}`,
        kind: mediaKind,
        entityId: mediaEntityId,
        dataUrl,
        updatedAt: new Date().toISOString(),
      });
      await refreshData();
      notify('ok', 'Uploaded and linked custom image asset.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Image upload failed');
    }
  };

  const handleExportJsonBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      seasons,
      teams,
      players,
      playerSeasonProfiles,
      seasonStats,
      playoffStats,
      careerAverages,
      standings,
      accolades,
      playoffSeries,
      games,
      playerGameStats,
      transfers,
      championships,
      nbaCups,
      nbaCupGames,
      mediaAssets,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `baseline-league-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    const wb = XLSX.utils.book_new();
    const padRows = (rows: Record<string, unknown>[]) => {
      const ws = XLSX.utils.aoa_to_sheet([]);
      XLSX.utils.sheet_add_json(ws, rows, { origin: 'A6' });
      return ws;
    };

    XLSX.utils.book_append_sheet(
      wb,
      padRows(
        seasonStats.map((s) => ({
          Season: s.seasonLabel,
          'Season #': s.seasonNumber,
          Team: s.teamName,
          Player: s.playerName,
          PPG: s.ppg,
          ORPG: s.orpg,
          RPG: s.rpg,
          APG: s.apg,
          SPG: s.spg,
          BPG: s.bpg,
          TOPG: s.topg,
          'FG%': s.fgPct,
          '3P%': s.threePct,
          'FT%': s.ftPct,
          MPG: s.mpg,
          GP: s.gp,
          GS: s.gs,
        }))
      ),
      'Season Stats'
    );

    XLSX.utils.book_append_sheet(
      wb,
      padRows(
        careerAverages.map((c) => ({
          Player: c.playerName,
          'Current team': c.currentTeamName,
          PPG: c.ppg,
          ORPG: c.orpg,
          RPG: c.rpg,
          APG: c.apg,
          SPG: c.spg,
          BPG: c.bpg,
          TOPG: c.topg,
          'FG%': c.fgPct,
          '3P%': c.threePct,
          'FT%': c.ftPct,
          MPG: c.mpg,
        }))
      ),
      'Career Averages'
    );

    XLSX.utils.book_append_sheet(
      wb,
      padRows(
        players.map((p) => ({
          Team: p.currentTeamId ? teamById.get(p.currentTeamId)?.name || p.currentTeamId : '',
          Player: p.name,
          'Jersey #': p.jerseyNumber,
          'Primary POS': p.primaryPos,
          'Secondary POS': p.secondaryPos,
          OVR: p.ovr,
          Age: p.age,
          Height: p.height,
          'Weight (lb)': p.weightLb,
          From: p.from,
          'Years pro': p.yearsPro,
          Draft: p.draft,
          Personality: p.personality,
          'Award history': '',
        }))
      ),
      'Team Rosters'
    );

    XLSX.utils.book_append_sheet(
      wb,
      padRows(
        accolades.map((a) => ({
          Player: a.playerName,
          Team: a.teamName,
          Award: a.award,
          'Award year': a.awardYear,
          Season: a.seasonLabel,
          'Season #': a.seasonNumber,
        }))
      ),
      'Accolades'
    );

    XLSX.utils.book_append_sheet(
      wb,
      padRows(
        standings.map((sd) => ({
          Season: sd.seasonLabel,
          Conference: sd.conference,
          Rank: sd.rank,
          Team: sd.teamName,
          Code: sd.code,
          Wins: sd.wins,
          Losses: sd.losses,
          'Win %': sd.winPct,
          GB: sd.gb,
          Home: sd.home,
          Road: sd.road,
          Conf: sd.conf,
          Div: sd.div,
          PPG: sd.ppg,
          PAPG: sd.papg,
          Diff: sd.diff,
          Streak: sd.streak,
        }))
      ),
      'Team Standings'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        playoffStats.map((s) => ({
          Season: s.seasonLabel,
          'Season #': s.seasonNumber,
          Team: s.teamCode || s.teamName,
          Player: s.playerName,
          GP: s.gp,
          GS: s.gs,
          MPG: s.mpg,
          PPG: s.ppg,
          ORPG: s.orpg,
          RPG: s.rpg,
          APG: s.apg,
          SPG: s.spg,
          BPG: s.bpg,
          TOPG: s.topg,
          'FG%': s.fgPct,
          '3P%': s.threePct,
          'FT%': s.ftPct,
          'TOT PTS': s.totalPts,
          'TOT REB': s.totalReb,
          'TOT AST': s.totalAst,
        }))
      ),
      'Playoff Stats'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        games.map((g) => ({
          'Game ID': g.id,
          Season: g.seasonLabel || g.seasonId,
          'Game Type': g.gameType,
          'Series ID': g.seriesId || '',
          'Game #': g.gameNumber ?? '',
          Date: g.date,
          'Away Team': teamById.get(g.awayTeamId)?.code || g.awayTeamId,
          'Away Score': g.awayScore,
          'Home Team': teamById.get(g.homeTeamId)?.code || g.homeTeamId,
          'Home Score': g.homeScore,
          Notes: g.notes || '',
          'YouTube URL': g.videoUrl || '',
        }))
      ),
      'Games'
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        playerGameStats.map((pgs) => ({
          'Game ID': pgs.gameId,
          Season: seasons.find((s) => s.id === pgs.seasonId)?.label || pgs.seasonId,
          'Game Type': pgs.gameType,
          Date: pgs.date || '',
          Team: teamById.get(pgs.teamId)?.code || pgs.teamId,
          Opponent: pgs.opponentTeamId ? teamById.get(pgs.opponentTeamId)?.code || pgs.opponentTeamId : '',
          Player: pgs.playerName || playerById.get(pgs.playerId)?.name || pgs.playerId,
          Starter: pgs.isStarter == null ? '' : pgs.isStarter ? 'Yes' : 'No',
          MIN: pgs.min ?? '',
          PTS: pgs.pts,
          OREB: pgs.oreb ?? '',
          DREB: pgs.dreb ?? '',
          REB: pgs.reb,
          AST: pgs.ast,
          STL: pgs.stl ?? '',
          BLK: pgs.blk ?? '',
          TOV: pgs.tov ?? '',
          PF: pgs.pf ?? '',
          FGM: pgs.fgm ?? '',
          FGA: pgs.fga ?? '',
          '3PM': pgs.tpm ?? '',
          '3PA': pgs.tpa ?? '',
          FTM: pgs.ftm ?? '',
          FTA: pgs.fta ?? '',
          '+/-': pgs.plusMinus ?? '',
        }))
      ),
      'Box Scores'
    );

    XLSX.writeFile(wb, `baseline-league-export-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-white">League Administrator Dashboard</h2>
          <p className="text-xs text-slate-400">
            Authenticated as {user.email} · Database writes enforced by server security rules
          </p>
        </div>
        <button
          type="button"
          onClick={() => signOutAdmin()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#12151C] hover:bg-[#191E29] border border-white/10 text-xs text-slate-300"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs flex items-center gap-2.5 border ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
          }`}
        >
          {statusMsg.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {duplicatePlans.length > 0 && (
        <div className="bg-amber-950/30 border border-amber-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-amber-200 flex items-center gap-2">
              <GitMerge className="w-4 h-4 text-amber-400" />
              <span>
                {duplicatePlans.reduce((acc, p) => acc + p.duplicates.length, 0)} Duplicate Franchise Record(s) Detected ({teams.length} total teams)
              </span>
            </div>
            <div className="text-xs text-amber-100/80">
              {duplicatePlans.map((p) => (
                <span key={p.canonicalTeam.id} className="inline-block mr-3">
                  {p.duplicates.map((d) => `${d.name} (${d.code})`).join(', ')} →{' '}
                  <strong className="text-white">{p.canonicalTeam.name} ({p.canonicalTeam.code})</strong>
                </span>
              ))}
            </div>
          </div>
          <button
            type="button"
            disabled={mergingTeams}
            onClick={handleAutoMergeDuplicates}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors shrink-0"
          >
            <GitMerge className="w-3.5 h-3.5" />
            {mergingTeams ? 'Merging Teams...' : 'Merge Duplicate Teams'}
          </button>
        </div>
      )}

      {missingHistoricalPlayoffs.length > 0 && (
        <div className="bg-[#12151C] border border-orange-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Save 2024–25 & 2025–26 Playoff Brackets to Database</span>
            </div>
            <p className="text-xs text-slate-400">
              Commits all 30 playoff series (1–0 single-elimination opening rounds and best-of-7 Finals), both championships (Atlanta Hawks 4–2; Boston Celtics 4–3), and the 79–76 Game 6 closeout for{' '}
              {missingHistoricalPlayoffs.join(' and ')}.
            </p>
          </div>
          <button
            type="button"
            disabled={syncingPlayoffs}
            onClick={handleSyncHistoricalPlayoffs}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors shrink-0"
          >
            <Trophy className="w-3.5 h-3.5" />
            {syncingPlayoffs ? 'Saving Playoffs...' : 'Save Playoff Brackets to Firestore'}
          </button>
        </div>
      )}

      {missing2026Playoffs && (
        <div className="bg-[#12151C] border border-orange-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-orange-400" />
              <span>Save 2026–27 Playoff Bracket to Database</span>
            </div>
            <p className="text-xs text-slate-400">
              Commits all 15 2026–27 playoff series (West Finals SAS vs LAL, East Semifinal DET vs CHA, and East Finals CHI vs TBD) while preserving any existing videos or series updates.
            </p>
          </div>
          <button
            type="button"
            disabled={syncingPlayoffs2026}
            onClick={handleSync2026Playoffs}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors shrink-0"
          >
            <Trophy className="w-3.5 h-3.5" />
            {syncingPlayoffs2026 ? 'Saving Bracket...' : 'Save 2026–27 Bracket'}
          </button>
        </div>
      )}

      {missing2026Standings && (
        <div className="bg-[#12151C] border border-orange-500/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-white">
              Save 2026–27 Conference Standings to Database
            </div>
            <p className="text-xs text-slate-400">
              Commits all 30 Eastern and Western Conference standings rows for 2026–27 (including Cleveland 56-26, Brooklyn 51-31, and Golden State 61-21) to Firestore.
            </p>
          </div>
          <button
            type="button"
            disabled={syncingStandings2026}
            onClick={handleSync2026Standings}
            className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors shrink-0"
          >
            {syncingStandings2026 ? 'Saving Standings...' : 'Save 2026–27 Standings'}
          </button>
        </div>
      )}

      {/* Admin Section Tabs */}
      <div className="flex items-center gap-1 p-1 bg-[#12151C] border border-white/8 rounded-xl overflow-x-auto">
        {(
          [
            { id: 'import', label: 'Excel Importer' },
            { id: 'seasons', label: 'Seasons & Titles' },
            { id: 'players', label: 'Players & Transfers' },
            { id: 'teams', label: 'Teams & Logos' },
            { id: 'stats', label: 'Stats & Standings' },
            { id: 'playoffs', label: 'Playoffs & Games' },
            { id: 'accolades', label: 'Accolades' },
            { id: 'backups', label: 'Export & Backups' },
          ] as { id: AdminTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: EXCEL IMPORTER */}
      {tab === 'import' && (
        <div className="space-y-4">
          {(() => {
            const dupIds = findDuplicatePlayoffStatIds(playoffStats, seasonStats);
            if (dupIds.length === 0) return null;
            return (
              <div className="bg-amber-950/35 border border-amber-500/35 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="text-amber-100">
                  Detected <strong className="font-mono-num">{dupIds.length}</strong> regular-season duplicate rows inside{' '}
                  <strong>Playoff Stats</strong> (e.g. 82-game lines). They are already hidden from player Playoffs tabs—click to permanently clean them from the database.
                </div>
                <button
                  type="button"
                  disabled={committing}
                  onClick={async () => {
                    setCommitting(true);
                    try {
                      const ops: BatchWriteOp[] = dupIds.map((id) => ({
                        action: 'delete',
                        collection: 'playoffStats',
                        id,
                      }));
                      await commitBatchOperations(ops);
                      await refreshData();
                      notify('ok', `Removed ${dupIds.length} regular-season duplicate rows from Playoff Stats.`);
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Failed to clean duplicate playoff stats');
                    } finally {
                      setCommitting(false);
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-semibold whitespace-nowrap shrink-0"
                >
                  Clean {dupIds.length} Duplicates
                </button>
              </div>
            );
          })()}
          <div className="bg-[#12151C] border border-white/8 rounded-xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="max-w-2xl">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-orange-400" />
                  Excel / CSV Bulk Importer
                </h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Upload your multi-sheet workbook (<strong className="text-slate-200">Season Stats</strong>,{' '}
                  <strong className="text-slate-200">Playoff Stats</strong>, <strong className="text-slate-200">Box Scores</strong>,{' '}
                  <strong className="text-slate-200">Games</strong>, Career Averages, Team Rosters, Accolades, Team Standings)
                  or a single-sheet CSV/XLSX. Headers are auto-detected on Row 1 or Row 6 with duplicate protection and preview.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => downloadPlayoffBoxScoreTemplate()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/10 text-xs font-medium text-slate-200 transition-colors"
                >
                  <Download className="w-3.5 h-3.5 text-orange-400" />
                  <span>Download Template (.xlsx)</span>
                </button>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{parsing ? 'Parsing Workbook...' : 'Select .xlsx / .csv File'}</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileSelect(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {/* Import Mode & Defaults */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-white/8 text-xs">
              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400">Import Mode</div>
                <div className="flex items-center gap-1 p-1 bg-[#0D0F14] border border-white/10 rounded-lg">
                  {(
                    [
                      { id: 'auto', label: 'All Sheets' },
                      { id: 'playoff_stats', label: 'Playoff Stats' },
                      { id: 'box_scores', label: 'Box Scores' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setImportMode(m.id);
                        if (importFile) handleFileSelect(importFile, { mode: m.id });
                      }}
                      className={`flex-1 px-2 py-1.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                        importMode === m.id ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400">Default Season (if blank in file)</div>
                <select
                  aria-label="Default import season"
                  value={importDefaultSeasonId || seasons[seasons.length - 1]?.id || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setImportDefaultSeasonId(val);
                    if (importFile) handleFileSelect(importFile, { defaultSeasonId: val });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-slate-100"
                >
                  {seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-slate-400">Default Game Type (for Box Scores)</div>
                <select
                  aria-label="Default box score game type"
                  value={importDefaultGameType}
                  onChange={(e) => {
                    const val = e.target.value as 'playoff' | 'regular';
                    setImportDefaultGameType(val);
                    if (importFile) handleFileSelect(importFile, { defaultGameType: val });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-slate-100"
                >
                  <option value="playoff">Playoff Game</option>
                  <option value="regular">Regular Season Game</option>
                </select>
              </div>
            </div>

            {preview && (
              <div className="border-t border-white/10 pt-4 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="text-xs text-slate-200 font-medium">
                    Previewing <span className="text-orange-400">{preview.fileName}</span> · Sheets detected:{' '}
                    {preview.sheetsFound.join(', ')}
                  </div>
                  {preview.playerSeasonProfiles.length > 0 && preview.seasons.length > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-400">Roster Snapshot Season:</span>
                      <select
                        value={rosterSeasonOverride}
                        onChange={(e) => {
                          setRosterSeasonOverride(e.target.value);
                          if (importFile) handleFileSelect(importFile, { targetSeasonOverride: e.target.value });
                        }}
                        className="px-2.5 py-1 rounded bg-[#0D0F14] border border-white/10 text-slate-100"
                      >
                        {preview.seasons.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
                  {[
                    { k: 'Seasons', v: preview.seasons.length },
                    { k: 'Teams', v: preview.teams.length },
                    { k: 'Players', v: preview.players.length },
                    { k: 'Season Stats', v: preview.seasonStats.length },
                    { k: 'Playoff Stats', v: preview.playoffStats.length },
                    { k: 'Games', v: preview.games.length },
                    { k: 'Box Score Lines', v: preview.playerGameStats.length },
                    { k: 'Career Averages', v: preview.careerAverages.length },
                    { k: 'Roster Snapshots', v: preview.playerSeasonProfiles.length },
                    { k: 'Standings', v: preview.standings.length },
                    { k: 'Accolades', v: preview.accolades.length },
                    { k: 'Duplicates Skipped', v: preview.duplicatesSkipped },
                  ].map((item) => (
                    <div
                      key={item.k}
                      className={`bg-[#0D0F14] border rounded-lg p-3 ${
                        item.v > 0 && ['Playoff Stats', 'Games', 'Box Score Lines'].includes(item.k)
                          ? 'border-amber-500/40'
                          : 'border-white/8'
                      }`}
                    >
                      <div className="text-slate-400">{item.k}</div>
                      <div className="font-mono-num text-lg font-bold text-white mt-0.5">{item.v}</div>
                    </div>
                  ))}
                </div>

                {preview.warnings.length > 0 && (
                  <div className="bg-amber-950/30 border border-amber-500/30 rounded-lg p-3 text-xs text-amber-200 space-y-1">
                    {preview.warnings.map((w, i) => (
                      <div key={i}>{w}</div>
                    ))}
                  </div>
                )}

                {commitProgress && (
                  <div className="space-y-1.5">
                    <div className="text-xs text-slate-300 font-mono-num">
                      Writing to Firestore: {commitProgress.done} / {commitProgress.total} records
                    </div>
                    <div className="h-2 bg-[#0D0F14] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-orange-500 transition-all"
                        style={{
                          width: `${Math.round((commitProgress.done / Math.max(1, commitProgress.total)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={committing}
                    onClick={handleCommitImport}
                    className="px-5 py-2.5 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors"
                  >
                    {committing ? 'Importing to Database...' : 'Confirm & Commit to Database'}
                  </button>
                  <button
                    type="button"
                    disabled={committing}
                    onClick={() => {
                      setPreview(null);
                      setImportFile(null);
                    }}
                    className="px-4 py-2.5 rounded-lg bg-[#1A1E28] border border-white/10 text-xs text-slate-300 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-[#12151C] border border-white/8 rounded-xl p-4 space-y-1.5">
              <div className="font-semibold text-white">Playoff Stats Sheet Columns</div>
              <p className="text-slate-400 leading-relaxed">
                <span className="text-slate-200">Required:</span> Player, Team (code or name).{' '}
                <span className="text-slate-200">Optional:</span> Season, Season #, GP, GS, MPG, PPG, ORPG, RPG, APG, SPG, BPG, TOPG, FG%, 3P%, FT%, TOT PTS, TOT REB, TOT AST.
              </p>
            </div>
            <div className="bg-[#12151C] border border-white/8 rounded-xl p-4 space-y-1.5">
              <div className="font-semibold text-white">Box Scores Sheet Columns</div>
              <p className="text-slate-400 leading-relaxed">
                <span className="text-slate-200">Primary Key:</span> Game ID (matches the Games sheet — automatically inherits Season, Game Type, Date, Opponent, and Game #).{' '}
                <span className="text-slate-200">Required:</span> Player, Team, PTS, REB (or OREB+DREB), AST.{' '}
                <span className="text-slate-200">Optional:</span> MIN, STL, BLK, TOV, PF, FGM/FGA, 3PM/3PA, FTM/FTA, Starter.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SEASONS & CHAMPIONSHIPS */}
      {tab === 'seasons' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleSaveSeason} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Create or Update Season</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                placeholder="Season Label (e.g. 2026–27)"
                value={seasonLabel}
                onChange={(e) => setSeasonLabel(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                required
              />
              <input
                type="number"
                placeholder="Season #"
                value={seasonNumber}
                onChange={(e) => setSeasonNumber(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                required
              />
              <select
                value={seasonStatus}
                onChange={(e) => setSeasonStatus(e.target.value as Season['status'])}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="upcoming">Upcoming</option>
              </select>
              <label className="flex items-center gap-2 px-3 py-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={seasonIsCurrent}
                  onChange={(e) => setSeasonIsCurrent(e.target.checked)}
                />
                Set as Current Season
              </label>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
              Save Season
            </button>
          </form>

          <form onSubmit={handleSaveChampionship} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Record League Championship</h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <select value={champSeasonId} onChange={(e) => setChampSeasonId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="">Select Season</option>
                {seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <select value={champTeamId} onChange={(e) => setChampTeamId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="">Champion Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select value={runnerUpTeamId} onChange={(e) => setRunnerUpTeamId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="">Runner-Up Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <input
                type="text"
                placeholder="Series Score (e.g. 4-2)"
                value={seriesScore}
                onChange={(e) => setSeriesScore(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              />
              <select value={finalsMvpId} onChange={(e) => setFinalsMvpId(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="">Finals MVP (Optional)</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
              Save Championship
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: PLAYERS & TRANSFERS */}
      {tab === 'players' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleSavePlayer} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Add or Edit Player</h3>
              <select
                value={editPlayerId}
                onChange={(e) => loadPlayerIntoForm(e.target.value)}
                className="px-2.5 py-1 rounded bg-[#0D0F14] border border-white/10 text-xs text-slate-200 max-w-[200px]"
              >
                <option value="">+ New Player</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input type="text" placeholder="Full Name" value={pName} onChange={(e) => setPName(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required />
              <select value={pTeamId} onChange={(e) => setPTeamId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="">Free Agent</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <input type="text" placeholder="Jersey #" value={pJersey} onChange={(e) => setPJersey(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="text" placeholder="Primary POS" value={pPos1} onChange={(e) => setPPos1(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="text" placeholder="Secondary POS" value={pPos2} onChange={(e) => setPPos2(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" placeholder="OVR" value={pOvr} onChange={(e) => setPOvr(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" placeholder="Age" value={pAge} onChange={(e) => setPAge(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="text" placeholder="Height" value={pHeight} onChange={(e) => setPHeight(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" placeholder="Weight (lb)" value={pWeight} onChange={(e) => setPWeight(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="text" placeholder="From (College/Country)" value={pFrom} onChange={(e) => setPFrom(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" placeholder="Years Pro" value={pYearsPro} onChange={(e) => setPYearsPro(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="text" placeholder="Draft" value={pDraft} onChange={(e) => setPDraft(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="text" placeholder="Personality" value={pPersonality} onChange={(e) => setPPersonality(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
            </div>
            <div className="flex items-center gap-2">
              <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
                Save Player
              </button>
              {editPlayerId && (
                <button
                  type="button"
                  onClick={async () => {
                    await removeDocument('players', editPlayerId);
                    await refreshData();
                    setEditPlayerId('');
                    setPName('');
                    notify('ok', 'Removed player.');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/30 text-xs text-rose-300 hover:bg-rose-900/60"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              )}
            </div>
          </form>

          <form onSubmit={handleTransferPlayer} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Transfer Player Between Teams</h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <select value={trPlayerId} onChange={(e) => setTrPlayerId(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Select Player</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <select value={trToTeamId} onChange={(e) => setTrToTeamId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Destination Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <select value={trSeasonId} onChange={(e) => setTrSeasonId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="">Current Season</option>
                {seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <select value={trType} onChange={(e) => setTrType(e.target.value as typeof trType)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                {['Trade', 'Free Agency', 'Draft', 'Waiver', 'Extension'].map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
              <input type="date" value={trDate} onChange={(e) => setTrDate(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required />
              <input type="text" placeholder="Transaction notes" value={trNotes} onChange={(e) => setTrNotes(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
              Execute Transfer
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: TEAMS & LOGOS */}
      {tab === 'teams' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleSaveTeam} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Add or Update Franchise</h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input type="text" placeholder="Team Name (e.g. Seattle SuperSonics)" value={tName} onChange={(e) => setTName(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required />
              <input type="text" placeholder="Code (e.g. SEA)" value={tCode} onChange={(e) => setTCode(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required />
              <select value={tConf} onChange={(e) => setTConf(e.target.value as 'East' | 'West')} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="East">Eastern Conference</option>
                <option value="West">Western Conference</option>
              </select>
              <input type="text" placeholder="Division" value={tDiv} onChange={(e) => setTDiv(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" placeholder="Debut Year (e.g. 2026)" value={tFoundedYear} onChange={(e) => setTFoundedYear(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-slate-300">
                <span>Primary Color</span>
                <input type="color" value={tPrimary} onChange={(e) => setTPrimary(e.target.value)} />
              </label>
              <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-slate-300">
                <span>Secondary Color</span>
                <input type="color" value={tSecondary} onChange={(e) => setTSecondary(e.target.value)} />
              </label>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
              Save Franchise
            </button>
          </form>

          <div className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Upload Player Portrait or Team Logo</h3>
            <p className="text-xs text-slate-400">
              Uploaded images are automatically resized and stored securely in the database.
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <select
                value={mediaKind}
                onChange={(e) => {
                  setMediaKind(e.target.value as typeof mediaKind);
                  setMediaEntityId('');
                }}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              >
                <option value="player_portrait">Player Portrait</option>
                <option value="team_logo">Team Logo</option>
              </select>
              <select
                value={mediaEntityId}
                onChange={(e) => setMediaEntityId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              >
                <option value="">Select Target...</option>
                {mediaKind === 'player_portrait'
                  ? players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)
                  : teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1E28] hover:bg-[#242A38] border border-white/10 text-xs font-medium text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Choose Image File</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleMediaUpload(f);
                }}
              />
            </label>
          </div>

          <div className="lg:col-span-2 bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">Quick-Add League Franchises</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Add any NBA franchise (such as the Brooklyn Nets) with its preconfigured logo, conference alignment, and team colors in one click.
                </p>
              </div>
              <span className="text-xs text-slate-400 font-mono-num">
                {teams.length} Active Franchises
              </span>
            </div>
            {missingCatalogFranchises.length === 0 ? (
              <div className="text-xs text-emerald-300">
                All 31 catalog franchises (30 NBA teams + Seattle SuperSonics) are currently in your league database.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {missingCatalogFranchises.map((f) => (
                  <button
                    key={f.code}
                    type="button"
                    disabled={addingPresetTeam === f.code}
                    onClick={() => handleQuickAddFranchise(f.code)}
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1A1E28] hover:bg-orange-600 border border-white/10 hover:border-orange-500 text-xs font-medium text-white transition-colors disabled:opacity-50"
                  >
                    <span>
                      + Add {f.name} ({f.code}
                      {f.defaultFoundedYear ? ` · ${f.defaultFoundedYear}–${String(f.defaultFoundedYear + 1).slice(-2)}` : ''})
                    </span>
                  </button>
                ))}
              </div>
            )}
            {teamById.get('bkn') && teamById.get('bkn')?.foundedYear == null && (
              <div className="pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-amber-200">
                  Brooklyn Nets (BKN) currently has no debut season set, so it appears in 2024–25 and 2025–26.
                </span>
                <button
                  type="button"
                  disabled={addingPresetTeam === 'BKN'}
                  onClick={handleSetBknDebut2026}
                  className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                >
                  Set BKN Arrival to 2026–27
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleManualMergeTeams} className="lg:col-span-2 bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <GitMerge className="w-4 h-4 text-orange-400" />
              Merge Duplicate Teams
            </h3>
            <p className="text-xs text-slate-400">
              Reassigns all players, rosters, season stats, standings, accolades, games, and series from a duplicate team into the canonical franchise and deletes the duplicate team record.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <select
                value={mergeSourceId}
                onChange={(e) => setMergeSourceId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                required
              >
                <option value="">Duplicate Team to Remove...</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.code}) [{t.id}]
                  </option>
                ))}
              </select>
              <select
                value={mergeTargetId}
                onChange={(e) => setMergeTargetId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                required
              >
                <option value="">Target Canonical Team to Keep...</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.code}) [{t.id}]
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={mergingTeams}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white"
            >
              <GitMerge className="w-3.5 h-3.5" />
              {mergingTeams ? 'Merging Teams...' : 'Merge Selected Teams'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: STATS & STANDINGS */}
      {tab === 'stats' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="lg:col-span-2 bg-[#12151C] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white">2026–27 Conference Standings Sync</h3>
              <p className="text-xs text-slate-400">
                Saves all 15 Eastern and 15 Western Conference standings rows for 2026–27 (with W-L calculated from Home + Road splits) into Firestore.
              </p>
            </div>
            <button
              type="button"
              disabled={syncingStandings2026}
              onClick={handleSync2026Standings}
              className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors shrink-0"
            >
              {syncingStandings2026
                ? 'Saving...'
                : missing2026Standings
                  ? 'Commit 2026–27 Standings'
                  : 'Re-Sync 2026–27 Standings'}
            </button>
          </div>
          <form onSubmit={handleSaveStat} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Enter Regular / Playoff Player Stats</h3>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <select value={stTarget} onChange={(e) => setStTarget(e.target.value as 'regular' | 'playoff')} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white">
                <option value="regular">Regular Season</option>
                <option value="playoff">Playoffs</option>
              </select>
              <select value={stSeasonId} onChange={(e) => setStSeasonId(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Season</option>
                {seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <select value={stTeamId} onChange={(e) => setStTeamId(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white">
                <option value="">Player Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.code}</option>)}
              </select>
              <select value={stPlayerId} onChange={(e) => setStPlayerId(e.target.value)} className="col-span-3 px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Select Player</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input type="number" step="1" placeholder="GP" value={stGp} onChange={(e) => setStGp(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="1" placeholder="GS" value={stGs} onChange={(e) => setStGs(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="MPG" value={stMpg} onChange={(e) => setStMpg(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="PPG" value={stPpg} onChange={(e) => setStPpg(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="ORPG" value={stOrpg} onChange={(e) => setStOrpg(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="RPG" value={stRpg} onChange={(e) => setStRpg(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="APG" value={stApg} onChange={(e) => setStApg(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="SPG" value={stSpg} onChange={(e) => setStSpg(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="BPG" value={stBpg} onChange={(e) => setStBpg(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="TOPG" value={stTopg} onChange={(e) => setStTopg(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="FG%" value={stFg} onChange={(e) => setStFg(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="3P%" value={st3p} onChange={(e) => setSt3p(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="FT%" value={stFt} onChange={(e) => setStFt(e.target.value)} className="px-2.5 py-2 rounded bg-[#0D0F14] border border-white/10 text-white" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
              Save Stat Line
            </button>
          </form>

          <form onSubmit={handleSaveStanding} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-white">Enter or Update Team Standing</h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <select value={sdSeasonId} onChange={(e) => setSdSeasonId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Select Season</option>
                {seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <select value={sdTeamId} onChange={(e) => setSdTeamId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Select Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <input type="number" placeholder="Conf Rank" value={sdRank} onChange={(e) => setSdRank(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="text" placeholder="GB" value={sdGb} onChange={(e) => setSdGb(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" placeholder="Wins" value={sdWins} onChange={(e) => setSdWins(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" placeholder="Losses" value={sdLosses} onChange={(e) => setSdLosses(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="PPG" value={sdPpg} onChange={(e) => setSdPpg(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" step="0.1" placeholder="PAPG" value={sdPapg} onChange={(e) => setSdPapg(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="text" placeholder="Streak (e.g. W4)" value={sdStreak} onChange={(e) => setSdStreak(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
              Save Standing
            </button>
          </form>
        </div>
      )}

      {/* TAB 6: PLAYOFFS & GAMES */}
      {tab === 'playoffs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="lg:col-span-2 bg-[#12151C] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>Authoritative 2024–25 & 2025–26 Playoff Brackets</span>
              </h3>
              <p className="text-xs text-slate-400">
                Single-elimination First Round & Semifinals (1–0) and Best-of-7 Conference Finals & NBA Finals. Preserves existing Finals MVP records.
              </p>
            </div>
            <button
              type="button"
              disabled={syncingPlayoffs}
              onClick={handleSyncHistoricalPlayoffs}
              className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors shrink-0"
            >
              {syncingPlayoffs
                ? 'Syncing...'
                : missingHistoricalPlayoffs.length > 0
                  ? 'Commit 2024–26 Playoffs to Firestore'
                  : 'Re-Sync 2024–26 Playoffs'}
            </button>
          </div>

          <div className="bg-[#12151C] border border-orange-500/25 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-orange-400" />
                <span>2026–27 Playoff Bracket</span>
              </h3>
              <p className="text-xs text-slate-400">
                Single-elimination First Round & Semifinals, Best-of-7 Conference Finals (SAS vs LAL, CHI vs TBD), and Finals. Preserves existing game results and videos.
              </p>
            </div>
            <button
              type="button"
              disabled={syncingPlayoffs2026}
              onClick={handleSync2026Playoffs}
              className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors shrink-0"
            >
              {syncingPlayoffs2026
                ? 'Syncing...'
                : missing2026Playoffs
                  ? 'Save 2026–27 Bracket to Firestore'
                  : 'Re-Sync 2026–27 Bracket'}
            </button>
          </div>

          <form onSubmit={handleSavePlayoffSeries} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Create / Update Playoff Series</h3>
              {psEditId && (
                <button
                  type="button"
                  onClick={() => handleSelectSeriesToEdit('')}
                  className="text-[11px] text-slate-400 hover:text-white"
                >
                  Clear selection
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <select
                value={psEditId}
                onChange={(e) => handleSelectSeriesToEdit(e.target.value)}
                className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              >
                <option value="">Edit Existing Series (Optional — pick one to attach YouTube link)</option>
                {playoffSeries.map((ps) => {
                  const hi = ps.higherSeedTeamId ? teamById.get(ps.higherSeedTeamId)?.code || ps.higherSeedTeamId : 'TBD';
                  const lo = ps.lowerSeedTeamId ? teamById.get(ps.lowerSeedTeamId)?.code || ps.lowerSeedTeamId : 'TBD';
                  return (
                    <option key={ps.id} value={ps.id}>
                      {ps.seasonLabel || ps.seasonId} · {ps.conference} {ps.roundName} · {hi} vs {lo}
                      {ps.videoUrl ? ' [Video]' : ''}
                    </option>
                  );
                })}
              </select>
              <select value={psSeasonId} onChange={(e) => setPsSeasonId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Season</option>
                {seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <select value={psConf} onChange={(e) => setPsConf(e.target.value as typeof psConf)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="East">Eastern</option>
                <option value="West">Western</option>
                <option value="Finals">NBA Finals</option>
              </select>
              <select
                value={psRound}
                onChange={(e) => {
                  const r = e.target.value;
                  setPsRound(r);
                  setPsBestOf(r === '1' || r === '2' ? '1' : '7');
                }}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              >
                <option value="1">Round 1</option>
                <option value="2">Round 2 (Conf Semis)</option>
                <option value="3">Round 3 (Conf Finals)</option>
                <option value="4">Round 4 (Finals)</option>
              </select>
              <select
                value={psBestOf}
                onChange={(e) => setPsBestOf(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              >
                <option value="1">Best of 1 (Single Elim)</option>
                <option value="3">Best of 3</option>
                <option value="5">Best of 5</option>
                <option value="7">Best of 7</option>
              </select>
              <input type="text" placeholder="Round Name" value={psRoundName} onChange={(e) => setPsRoundName(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <select value={psHighTeamId} onChange={(e) => setPsHighTeamId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="">Higher Seed Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <input type="number" placeholder="Higher Seed #" value={psHighRank} onChange={(e) => setPsHighRank(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <select value={psLowTeamId} onChange={(e) => setPsLowTeamId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="">Lower Seed Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <input type="number" placeholder="Lower Seed #" value={psLowRank} onChange={(e) => setPsLowRank(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" placeholder="High Seed Wins" value={psHighWins} onChange={(e) => setPsHighWins(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <input type="number" placeholder="Low Seed Wins" value={psLowWins} onChange={(e) => setPsLowWins(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-orange-400" />
                  <span>YouTube Video URL (Series Highlights or Single-Game Link)</span>
                </label>
                <input
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  value={psVideoUrl}
                  onChange={(e) => setPsVideoUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                />
              </div>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
              {psEditId ? 'Update Playoff Series' : 'Save Playoff Series'}
            </button>
          </form>

          <form onSubmit={handleSaveGame} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">Log / Update Individual Game</h3>
              {gmEditId && (
                <button
                  type="button"
                  onClick={() => handleSelectGameToEdit('')}
                  className="text-[11px] text-slate-400 hover:text-white"
                >
                  Clear selection
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <select
                value={gmEditId}
                onChange={(e) => handleSelectGameToEdit(e.target.value)}
                className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              >
                <option value="">Edit Existing Game (Optional — attach Game-by-Game YouTube video)</option>
                {games.map((g) => {
                  const away = teamById.get(g.awayTeamId)?.code || g.awayTeamId;
                  const home = teamById.get(g.homeTeamId)?.code || g.homeTeamId;
                  return (
                    <option key={g.id} value={g.id}>
                      [{g.id}] {g.seasonLabel || g.seasonId} · {g.gameType === 'playoff' ? `Playoff G${g.gameNumber ?? '?'}` : 'Regular'} · {away} {g.awayScore}–{g.homeScore} {home}
                      {g.videoUrl ? ' [Video]' : ''}
                    </option>
                  );
                })}
              </select>
              <input
                type="text"
                placeholder="Game ID (e.g. 2027-finals-g1 — optional)"
                value={gmCustomId}
                onChange={(e) => setGmCustomId(e.target.value)}
                disabled={Boolean(gmEditId)}
                className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white font-mono-num disabled:opacity-60"
              />
              <select value={gmSeasonId} onChange={(e) => setGmSeasonId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Season</option>
                {seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <select value={gmType} onChange={(e) => setGmType(e.target.value as 'regular' | 'playoff')} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                <option value="playoff">Playoff Game</option>
                <option value="regular">Regular Season</option>
              </select>
              {gmType === 'playoff' && (
                <>
                  <select value={gmSeriesId} onChange={(e) => setGmSeriesId(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white">
                    <option value="">Link to Playoff Series (Optional)</option>
                    {playoffSeries
                      .filter((ps) => !gmSeasonId || ps.seasonId === gmSeasonId)
                      .map((ps) => {
                        const hi = ps.higherSeedTeamId ? teamById.get(ps.higherSeedTeamId)?.code || ps.higherSeedTeamId : 'TBD';
                        const lo = ps.lowerSeedTeamId ? teamById.get(ps.lowerSeedTeamId)?.code || ps.lowerSeedTeamId : 'TBD';
                        return (
                          <option key={ps.id} value={ps.id}>
                            {ps.seasonLabel} · {ps.conference} {ps.roundName} · {hi} vs {lo}
                          </option>
                        );
                      })}
                  </select>
                  <input
                    type="number"
                    min="1"
                    max="7"
                    placeholder="Game # (e.g. 6)"
                    value={gmGameNumber}
                    onChange={(e) => setGmGameNumber(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  />
                </>
              )}
              <input
                type="date"
                value={gmDate}
                onChange={(e) => setGmDate(e.target.value)}
                className={`${gmType === 'playoff' ? '' : 'col-span-2'} px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white`}
                required
              />
              <select value={gmAwayTeamId} onChange={(e) => setGmAwayTeamId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Away Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <input type="number" placeholder="Away Score" value={gmAwayScore} onChange={(e) => setGmAwayScore(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required />
              <select value={gmHomeTeamId} onChange={(e) => setGmHomeTeamId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Home Team</option>
                {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <input type="number" placeholder="Home Score" value={gmHomeScore} onChange={(e) => setGmHomeScore(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required />
              <input
                type="text"
                placeholder="Notes (e.g. Finals Game 6 Closeout)"
                value={gmNotes}
                onChange={(e) => setGmNotes(e.target.value)}
                className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              />
              <div className="col-span-2 space-y-1">
                <label className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-orange-400" />
                  <span>YouTube Video URL (Optional)</span>
                </label>
                <input
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                  value={gmVideoUrl}
                  onChange={(e) => setGmVideoUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                />
              </div>
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
              {gmEditId ? 'Update Game' : 'Log Game'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 7: ACCOLADES */}
      {tab === 'accolades' && (
        <div className="space-y-4">
          <div className="bg-[#12151C] border border-white/10 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>2026–27 Regular-Season Awards Sync</span>
              </h3>
              <p className="text-xs text-slate-400">
                Saves 2026–27 MVP (De&apos;Andre Pearloski), CPOY (Pierre Wesley), MIP (Louzada), 6MOY (Harry The Hawk), DPOY, plus all 15 All-NBA and 10 All-Defensive selections to Firestore.
              </p>
            </div>
            <button
              type="button"
              disabled={syncingAwards2026}
              onClick={handleSync2026Awards}
              className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white transition-colors shrink-0"
            >
              {syncingAwards2026
                ? 'Saving...'
                : missing2026Awards
                  ? 'Commit 2026–27 Awards'
                  : 'Re-Sync 2026–27 Awards'}
            </button>
          </div>

          <form onSubmit={handleSaveAccolade} className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-3 max-w-xl">
            <h3 className="text-sm font-semibold text-white">Assign Award or All-Star Selection</h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <select value={acSeasonId} onChange={(e) => setAcSeasonId(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Select Season</option>
                {seasons.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              <input type="number" placeholder="Award Year" value={acYear} onChange={(e) => setAcYear(e.target.value)} className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" />
              <select value={acPlayerId} onChange={(e) => setAcPlayerId(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required>
                <option value="">Select Player</option>
                {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input type="text" placeholder="Award (e.g. MVP, Clutch Player of the Year, All-Star)" value={acAward} onChange={(e) => setAcAward(e.target.value)} className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white" required />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white">
              Assign Accolade
            </button>
          </form>
        </div>
      )}

      {/* TAB 8: BACKUPS & LOGS */}
      {tab === 'backups' && (
        <div className="space-y-4">
          <div className="bg-[#12151C] border border-white/8 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-white">Export Database & Backups</h3>
            <p className="text-xs text-slate-400">
              Download a full JSON archive of all Firestore collections or export a multi-sheet Excel workbook formatted for your league.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExportJsonBackup}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white"
              >
                <Download className="w-3.5 h-3.5" />
                Download Full JSON Backup
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1A1E28] hover:bg-[#232836] border border-white/10 text-xs font-medium text-white"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Export Excel Workbook (.xlsx)
              </button>
            </div>
          </div>

          <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
              Import Audit History ({importLogs.length})
            </div>
            {importLogs.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 text-center">No imports logged yet.</div>
            ) : (
              <div className="divide-y divide-white/5 text-xs">
                {importLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium text-white">{log.fileName}</div>
                      <div className="text-slate-400 mt-0.5">{log.summary}</div>
                    </div>
                    <span className="text-slate-500 font-mono-num shrink-0">
                      {log.importedAt.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
