import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  GitBranch,
  Link2,
  Medal,
  Play,
  Plus,
  Trash2,
  Trophy,
  Video,
} from 'lucide-react';
import { useLeague, type NbaCupGame } from '../context/LeagueContext';
import { TeamLogo } from '../components/TeamLogo';
import { removeDocument, saveDocument } from '../lib/firestoreService';
import { slugifyId } from '../data/franchises';
import { parseOptionalNumber } from '../lib/formatters';
import { parseYouTubeUrl } from '../lib/youtube';
import type { NbaCup } from '../types/league';

const CUP_GROUPS = ['West A', 'West B', 'West C', 'East A', 'East B', 'East C'] as const;

interface KnockoutSlotSpec {
  slotKey: string;
  stage: 'quarterfinal' | 'semifinal' | 'championship';
  conference: 'West' | 'East' | 'Final';
  matchupSlot: number;
  label: string;
}

const KNOCKOUT_SLOTS: KnockoutSlotSpec[] = [
  { slotKey: 'West-qf-1', stage: 'quarterfinal', conference: 'West', matchupSlot: 1, label: 'West Quarterfinal 1' },
  { slotKey: 'West-qf-2', stage: 'quarterfinal', conference: 'West', matchupSlot: 2, label: 'West Quarterfinal 2' },
  { slotKey: 'West-sf-1', stage: 'semifinal', conference: 'West', matchupSlot: 1, label: 'West Semifinal' },
  { slotKey: 'Final-champ-1', stage: 'championship', conference: 'Final', matchupSlot: 1, label: 'NBA Cup Championship' },
  { slotKey: 'East-sf-1', stage: 'semifinal', conference: 'East', matchupSlot: 1, label: 'East Semifinal' },
  { slotKey: 'East-qf-1', stage: 'quarterfinal', conference: 'East', matchupSlot: 1, label: 'East Quarterfinal 1' },
  { slotKey: 'East-qf-2', stage: 'quarterfinal', conference: 'East', matchupSlot: 2, label: 'East Quarterfinal 2' },
];

const BRACKET_HEIGHT = 260;

export const NbaCupPage: React.FC = () => {
  const {
    seasons,
    teams,
    players,
    nbaCups,
    nbaCupGames,
    selectedSeasonId,
    setSelectedSeasonId,
    currentSeason,
    teamById,
    isAdmin,
    signInAdmin,
    refreshData,
    navigate,
  } = useLeague();

  const activeSeasonId =
    selectedSeasonId === 'all'
      ? currentSeason?.id || seasons[seasons.length - 1]?.id || ''
      : selectedSeasonId;

  const activeSeasonObj = useMemo(
    () => seasons.find((s) => s.id === activeSeasonId) ?? currentSeason ?? null,
    [seasons, activeSeasonId, currentSeason]
  );

  const activeCup = useMemo(
    () => nbaCups.find((c) => c.seasonId === activeSeasonId) ?? null,
    [nbaCups, activeSeasonId]
  );

  const seasonCupGames = useMemo(
    () => nbaCupGames.filter((g) => !activeSeasonId || g.seasonId === activeSeasonId),
    [nbaCupGames, activeSeasonId]
  );

  const knockoutGames = useMemo(
    () => seasonCupGames.filter((g) => g.stage !== 'group'),
    [seasonCupGames]
  );

  const groupGames = useMemo(
    () =>
      seasonCupGames
        .filter((g) => g.stage === 'group')
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [seasonCupGames]
  );

  const [selectedSlotKey, setSelectedSlotKey] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<string>('All');
  const [showCupEditor, setShowCupEditor] = useState(false);
  const [showGroupForm, setShowGroupForm] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const inspectorRef = useRef<HTMLDivElement | null>(null);

  // Cup Champion / MVP form state
  const [cupStatus, setCupStatus] = useState<NbaCup['status']>('completed');
  const [cupChampId, setCupChampId] = useState('');
  const [cupRunnerId, setCupRunnerId] = useState('');
  const [cupScore, setCupScore] = useState('');
  const [cupMvpId, setCupMvpId] = useState('');
  const [cupMvpText, setCupMvpText] = useState('');
  const [cupLocation, setCupLocation] = useState('Las Vegas, NV');
  const [cupNotes, setCupNotes] = useState('');
  const [cupVideoUrl, setCupVideoUrl] = useState('');
  const [savingCup, setSavingCup] = useState(false);

  // Selected Knockout Slot editor state
  const [koTeamAId, setKoTeamAId] = useState('');
  const [koRankA, setKoRankA] = useState('');
  const [koScoreA, setKoScoreA] = useState('');
  const [koTeamBId, setKoTeamBId] = useState('');
  const [koRankB, setKoRankB] = useState('');
  const [koScoreB, setKoScoreB] = useState('');
  const [koDate, setKoDate] = useState('');
  const [koNotes, setKoNotes] = useState('');
  const [koVideoUrl, setKoVideoUrl] = useState('');
  const [savingKo, setSavingKo] = useState(false);

  // Group Play game form state
  const [grpName, setGrpName] = useState<string>('West A');
  const [grpTeamAId, setGrpTeamAId] = useState('');
  const [grpScoreA, setGrpScoreA] = useState('');
  const [grpTeamBId, setGrpTeamBId] = useState('');
  const [grpScoreB, setGrpScoreB] = useState('');
  const [grpDate, setGrpDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [grpNotes, setGrpNotes] = useState('');
  const [grpVideoUrl, setGrpVideoUrl] = useState('');
  const [activeGroupVideoId, setActiveGroupVideoId] = useState<string | null>(null);
  const [savingGrp, setSavingGrp] = useState(false);

  const findKnockoutGame = (spec: KnockoutSlotSpec): NbaCupGame | undefined =>
    knockoutGames.find(
      (g) =>
        g.stage === spec.stage &&
        g.conference === spec.conference &&
        (g.matchupSlot ?? 1) === spec.matchupSlot
    );

  const selectedSlotSpec = useMemo(
    () => KNOCKOUT_SLOTS.find((s) => s.slotKey === selectedSlotKey) ?? null,
    [selectedSlotKey]
  );

  const selectedKnockoutGame = useMemo(
    () => (selectedSlotSpec ? findKnockoutGame(selectedSlotSpec) ?? null : null),
    [selectedSlotSpec, knockoutGames]
  );

  useEffect(() => {
    setCupStatus(activeCup?.status || 'completed');
    setCupChampId(activeCup?.championTeamId || '');
    setCupRunnerId(activeCup?.runnerUpTeamId || '');
    setCupScore(activeCup?.championshipScore || '');
    setCupMvpId(activeCup?.mvpPlayerId || '');
    setCupMvpText(activeCup?.mvpPlayerName || '');
    setCupLocation(activeCup?.location || 'Las Vegas, NV');
    setCupNotes(activeCup?.notes || '');
    setCupVideoUrl(activeCup?.videoUrl || '');
    setShowCupEditor(false);
    setSelectedSlotKey(null);
    setActiveGroupVideoId(null);
    setStatusMsg(null);
  }, [activeSeasonId, activeCup]);

  useEffect(() => {
    if (!selectedSlotSpec) return;
    const g = selectedKnockoutGame;
    setKoTeamAId(g?.teamAId || '');
    setKoRankA(g?.teamARank != null ? String(g.teamARank) : '');
    setKoScoreA(g?.scoreA != null ? String(g.scoreA) : '');
    setKoTeamBId(g?.teamBId || '');
    setKoRankB(g?.teamBRank != null ? String(g.teamBRank) : '');
    setKoScoreB(g?.scoreB != null ? String(g.scoreB) : '');
    setKoDate(g?.date || '');
    setKoNotes(g?.notes || '');
    setKoVideoUrl(g?.videoUrl || '');
    if (inspectorRef.current) {
      inspectorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedSlotSpec, selectedKnockoutGame]);

  const champTeam = activeCup?.championTeamId ? teamById.get(activeCup.championTeamId) : undefined;
  const cupFinalParsedVideo = useMemo(
    () => parseYouTubeUrl(activeCup?.videoUrl),
    [activeCup?.videoUrl]
  );

  const selectedKnockoutParsedVideo = useMemo(() => {
    const raw =
      selectedKnockoutGame?.videoUrl ||
      (selectedSlotSpec?.stage === 'championship' ? activeCup?.videoUrl : undefined);
    return parseYouTubeUrl(raw);
  }, [selectedKnockoutGame?.videoUrl, selectedSlotSpec?.stage, activeCup?.videoUrl]);

  // Group Play Standings aggregated directly from logged group games
  const groupStandingsMap = useMemo(() => {
    const byGroup = new Map<
      string,
      Map<
        string,
        { teamId: string; wins: number; losses: number; pf: number; pa: number }
      >
    >();

    for (const g of groupGames) {
      const group = g.groupName || `${g.conference} A`;
      if (!byGroup.has(group)) byGroup.set(group, new Map());
      const table = byGroup.get(group)!;

      const ensure = (teamId: string) => {
        if (!table.has(teamId)) {
          table.set(teamId, { teamId, wins: 0, losses: 0, pf: 0, pa: 0 });
        }
        return table.get(teamId)!;
      };

      if (g.teamAId && g.teamBId && g.scoreA != null && g.scoreB != null) {
        const rowA = ensure(g.teamAId);
        const rowB = ensure(g.teamBId);
        rowA.pf += g.scoreA;
        rowA.pa += g.scoreB;
        rowB.pf += g.scoreB;
        rowB.pa += g.scoreA;
        if (g.scoreA > g.scoreB) {
          rowA.wins += 1;
          rowB.losses += 1;
        } else if (g.scoreB > g.scoreA) {
          rowB.wins += 1;
          rowA.losses += 1;
        }
      }
    }

    const result: {
      groupName: string;
      rows: {
        teamId: string;
        wins: number;
        losses: number;
        pf: number;
        pa: number;
        diff: number;
      }[];
    }[] = [];

    for (const gName of CUP_GROUPS) {
      const map = byGroup.get(gName);
      if (!map || map.size === 0) continue;
      const rows = Array.from(map.values())
        .map((r) => ({ ...r, diff: r.pf - r.pa }))
        .sort((a, b) => b.wins - a.wins || a.losses - b.losses || b.diff - a.diff || b.pf - a.pf);
      result.push({ groupName: gName, rows });
    }
    return result;
  }, [groupGames]);

  const filteredGroupGames = useMemo(() => {
    if (groupFilter === 'All') return groupGames;
    return groupGames.filter((g) => g.groupName === groupFilter);
  }, [groupGames, groupFilter]);

  const handleSaveCupSummary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeasonObj) return;

    const rawVideo = cupVideoUrl.trim();
    let normalizedVideoUrl: string | null = null;
    if (rawVideo) {
      const parsed = parseYouTubeUrl(rawVideo);
      if (!parsed) {
        setStatusMsg({
          type: 'err',
          text: 'Enter a valid YouTube link for the Cup Championship video.',
        });
        return;
      }
      normalizedVideoUrl = parsed.watchUrl;
    }

    const champ = cupChampId ? teamById.get(cupChampId) : undefined;
    const runner = cupRunnerId ? teamById.get(cupRunnerId) : undefined;
    const mvpPlayer = cupMvpId ? players.find((p) => p.id === cupMvpId) : undefined;

    setSavingCup(true);
    setStatusMsg(null);
    try {
      await saveDocument<NbaCup>('nbaCups', {
        id: activeCup?.id || `nbacup-${activeSeasonObj.id}`,
        seasonId: activeSeasonObj.id,
        seasonLabel: activeSeasonObj.label,
        seasonNumber: activeSeasonObj.seasonNumber,
        status: cupStatus,
        championTeamId: champ?.id ?? null,
        championTeamName: champ?.name ?? null,
        runnerUpTeamId: runner?.id ?? null,
        runnerUpTeamName: runner?.name ?? null,
        championshipScore: cupScore.trim() || null,
        mvpPlayerId: mvpPlayer?.id ?? null,
        mvpPlayerName: mvpPlayer?.name || cupMvpText.trim() || null,
        location: cupLocation.trim() || null,
        notes: cupNotes.trim() || null,
        videoUrl: normalizedVideoUrl,
      });
      await refreshData();
      setShowCupEditor(false);
      setStatusMsg({ type: 'ok', text: `${activeSeasonObj.label} NBA Cup details saved.` });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save NBA Cup details.',
      });
    } finally {
      setSavingCup(false);
    }
  };

  const handleSaveKnockoutMatchup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeasonObj || !selectedSlotSpec) return;

    const rawVideo = koVideoUrl.trim();
    let normalizedVideoUrl: string | null = null;
    if (rawVideo) {
      const parsed = parseYouTubeUrl(rawVideo);
      if (!parsed) {
        setStatusMsg({
          type: 'err',
          text: 'Enter a valid YouTube link (e.g. https://www.youtube.com/watch?v=... or https://youtu.be/...).',
        });
        return;
      }
      normalizedVideoUrl = parsed.watchUrl;
    }

    const scoreANum = parseOptionalNumber(koScoreA);
    const scoreBNum = parseOptionalNumber(koScoreB);
    let winnerId: string | null = null;
    if (koTeamAId && koTeamBId && scoreANum != null && scoreBNum != null && scoreANum !== scoreBNum) {
      winnerId = scoreANum > scoreBNum ? koTeamAId : koTeamBId;
    }

    setSavingKo(true);
    setStatusMsg(null);
    try {
      await saveDocument<NbaCupGame>('nbaCupGames', {
        id:
          selectedKnockoutGame?.id ||
          `nbacup-${activeSeasonObj.id}-${selectedSlotSpec.slotKey}`,
        seasonId: activeSeasonObj.id,
        seasonLabel: activeSeasonObj.label,
        stage: selectedSlotSpec.stage,
        conference: selectedSlotSpec.conference,
        groupName: null,
        matchupSlot: selectedSlotSpec.matchupSlot,
        teamAId: koTeamAId || null,
        teamARank: parseOptionalNumber(koRankA),
        teamBId: koTeamBId || null,
        teamBRank: parseOptionalNumber(koRankB),
        scoreA: scoreANum,
        scoreB: scoreBNum,
        winnerTeamId: winnerId,
        date: koDate.trim() || null,
        notes: koNotes.trim() || null,
        videoUrl: normalizedVideoUrl,
      });
      await refreshData();
      setStatusMsg({ type: 'ok', text: `Saved ${selectedSlotSpec.label}.` });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save NBA Cup matchup.',
      });
    } finally {
      setSavingKo(false);
    }
  };

  const handleDeleteCupGame = async (gameId: string, label: string) => {
    try {
      await removeDocument('nbaCupGames', gameId);
      await refreshData();
      setStatusMsg({ type: 'ok', text: `Removed ${label}.` });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to delete game.',
      });
    }
  };

  const handleSaveGroupGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeasonObj) return;
    if (!grpTeamAId || !grpTeamBId || grpTeamAId === grpTeamBId) {
      setStatusMsg({ type: 'err', text: 'Select two different teams for the group game.' });
      return;
    }
    const scoreANum = Number(grpScoreA);
    const scoreBNum = Number(grpScoreB);
    if (!Number.isFinite(scoreANum) || !Number.isFinite(scoreBNum)) {
      setStatusMsg({ type: 'err', text: 'Enter valid scores for both teams.' });
      return;
    }

    const rawVideo = grpVideoUrl.trim();
    let normalizedVideoUrl: string | null = null;
    if (rawVideo) {
      const parsed = parseYouTubeUrl(rawVideo);
      if (!parsed) {
        setStatusMsg({ type: 'err', text: 'Enter a valid YouTube link for the group game.' });
        return;
      }
      normalizedVideoUrl = parsed.watchUrl;
    }

    const conf = grpName.startsWith('East') ? 'East' : 'West';
    const winnerId = scoreANum >= scoreBNum ? grpTeamAId : grpTeamBId;

    setSavingGrp(true);
    setStatusMsg(null);
    try {
      await saveDocument<NbaCupGame>('nbaCupGames', {
        id: `nbacup-grp-${activeSeasonObj.id}-${Date.now()}`,
        seasonId: activeSeasonObj.id,
        seasonLabel: activeSeasonObj.label,
        stage: 'group',
        conference: conf,
        groupName: grpName,
        matchupSlot: null,
        teamAId: grpTeamAId,
        teamARank: null,
        teamBId: grpTeamBId,
        teamBRank: null,
        scoreA: scoreANum,
        scoreB: scoreBNum,
        winnerTeamId: winnerId,
        date: grpDate || null,
        notes: grpNotes.trim() || null,
        videoUrl: normalizedVideoUrl,
      });
      await refreshData();
      setGrpScoreA('');
      setGrpScoreB('');
      setGrpNotes('');
      setGrpVideoUrl('');
      setShowGroupForm(false);
      setStatusMsg({ type: 'ok', text: `Logged ${grpName} Cup game.` });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to log group game.',
      });
    } finally {
      setSavingGrp(false);
    }
  };

  const renderBracketNode = (slotKey: string) => {
    const spec = KNOCKOUT_SLOTS.find((s) => s.slotKey === slotKey)!;
    const game = findKnockoutGame(spec);
    const teamA = game?.teamAId ? teamById.get(game.teamAId) : undefined;
    const teamB = game?.teamBId ? teamById.get(game.teamBId) : undefined;
    const selected = selectedSlotKey === slotKey;
    const hasVideo = Boolean(
      parseYouTubeUrl(game?.videoUrl) ||
        (spec.stage === 'championship' && parseYouTubeUrl(activeCup?.videoUrl))
    );
    const wonA = Boolean(game?.winnerTeamId && game.winnerTeamId === game.teamAId);
    const wonB = Boolean(game?.winnerTeamId && game.winnerTeamId === game.teamBId);

    const rows = [
      {
        team: teamA,
        id: game?.teamAId,
        rank: game?.teamARank,
        score: game?.scoreA,
        won: wonA,
      },
      {
        team: teamB,
        id: game?.teamBId,
        rank: game?.teamBRank,
        score: game?.scoreB,
        won: wonB,
      },
    ];

    const isChampSlot = spec.stage === 'championship';

    return (
      <button
        type="button"
        onClick={() => setSelectedSlotKey(selected ? null : slotKey)}
        className={`relative w-full h-[78px] text-left rounded-lg overflow-hidden border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          selected
            ? 'border-amber-400 bg-[#181D28]'
            : isChampSlot
              ? 'border-amber-500/40 bg-[#13161F] hover:border-amber-400/75'
              : 'border-white/10 bg-[#12151C] hover:border-white/25 hover:bg-[#161A23]'
        }`}
      >
        {hasVideo && (
          <span
            title="YouTube video linked"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none"
          >
            <Play className="w-2.5 h-2.5 fill-current" />
          </span>
        )}
        {rows.map((row, idx) => (
          <div
            key={`${slotKey}-r-${idx}`}
            className={`h-[38px] px-2.5 flex items-center justify-between gap-1.5 ${
              idx === 0 ? 'border-b border-white/6' : ''
            } ${row.won ? 'bg-white/[0.03]' : ''}`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <TeamLogo team={row.team} size="xs" />
              {row.rank != null && (
                <span className="text-[10px] font-mono-num text-slate-500 shrink-0">
                  {row.rank}
                </span>
              )}
              <span
                className={`text-xs truncate ${
                  row.won ? 'font-bold text-white' : row.team ? 'font-medium text-slate-300' : 'text-slate-500'
                }`}
              >
                {row.team?.code || row.id || 'TBD'}
              </span>
            </div>
            <span
              className={`font-mono-num text-xs font-bold shrink-0 ${hasVideo ? 'pr-3' : ''} ${
                row.won ? 'text-amber-400' : 'text-slate-400'
              }`}
            >
              {row.score != null ? row.score : '—'}
            </span>
          </div>
        ))}
      </button>
    );
  };

  const activeGroupVideoGame = useMemo(
    () => groupGames.find((g) => g.id === activeGroupVideoId) ?? null,
    [groupGames, activeGroupVideoId]
  );
  const activeGroupParsedVideo = useMemo(
    () => parseYouTubeUrl(activeGroupVideoGame?.videoUrl),
    [activeGroupVideoGame?.videoUrl]
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative rounded-xl overflow-hidden border border-white/10">
        <img
          src="/src/assets/images/nba_cup_court_backdrop_1797509463687.jpg"
          alt="NBA Cup tournament court"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090A0D] via-[#090A0D]/85 to-[#090A0D]/55" />
        <div className="relative p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-amber-400">
              In-Season Tournament {activeSeasonObj ? `· ${activeSeasonObj.label}` : ''}
            </div>
            <h2 className="font-display text-3xl font-bold text-white mt-0.5">
              NBA Cup
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Group Play standings, 8-team single-elimination knockout bracket, Cup MVP, and game highlights.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {seasons.length > 0 && (
              <div className="flex items-center gap-1 p-1 bg-[#12151C]/90 border border-white/10 rounded-lg">
                {seasons.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSeasonId(s.id)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      activeSeasonId === s.id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowCupEditor((prev) => !prev)}
                className="px-4 py-2 rounded-lg bg-[#141821] hover:bg-[#1E2432] border border-white/10 text-xs font-medium text-slate-100 whitespace-nowrap"
              >
                {showCupEditor ? 'Close Cup Setup' : activeCup ? 'Edit Cup Champion' : 'Set Cup Champion'}
              </button>
            )}
          </div>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs border ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Admin Cup Champion & MVP Setup Form */}
      {isAdmin && showCupEditor && (
        <form
          onSubmit={handleSaveCupSummary}
          className="bg-[#12151C] border border-amber-500/30 rounded-xl p-5 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">
              {activeSeasonObj?.label} NBA Cup Summary &amp; MVP
            </h3>
            <button
              type="button"
              onClick={() => setShowCupEditor(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <select
              value={cupStatus}
              onChange={(e) => setCupStatus(e.target.value as NbaCup['status'])}
              className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
            >
              <option value="completed">Completed</option>
              <option value="in_progress">In Progress</option>
              <option value="upcoming">Upcoming</option>
            </select>
            <select
              value={cupChampId}
              onChange={(e) => setCupChampId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
            >
              <option value="">Cup Champion Team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <select
              value={cupRunnerId}
              onChange={(e) => setCupRunnerId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
            >
              <option value="">Runner-Up Team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Championship Score (e.g. 118–112)"
              value={cupScore}
              onChange={(e) => setCupScore(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
            />
            <select
              value={cupMvpId}
              onChange={(e) => setCupMvpId(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
            >
              <option value="">Cup MVP (Select Player)</option>
              {players.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Or type Cup MVP name"
              value={cupMvpText}
              onChange={(e) => setCupMvpText(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
            />
            <input
              type="text"
              placeholder="Host City (e.g. Las Vegas, NV)"
              value={cupLocation}
              onChange={(e) => setCupLocation(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
            />
            <input
              type="text"
              placeholder="Notes / Highlight Summary"
              value={cupNotes}
              onChange={(e) => setCupNotes(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
            />
            <input
              type="url"
              placeholder="Championship YouTube URL (Optional)"
              value={cupVideoUrl}
              onChange={(e) => setCupVideoUrl(e.target.value)}
              className="sm:col-span-3 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingCup}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-xs font-semibold text-slate-950"
          >
            {savingCup ? 'Saving...' : 'Save NBA Cup Summary'}
          </button>
        </form>
      )}

      {/* Active Season NBA Cup Champion Banner */}
      {activeCup ? (
        <section className="bg-[#12151C] border border-amber-500/25 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 flex items-center gap-4">
            <TeamLogo team={champTeam} size="lg" />
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-medium text-amber-400 flex items-center gap-1.5">
                <Medal className="w-3.5 h-3.5" />
                <span>
                  {activeCup.seasonLabel} NBA Cup{' '}
                  {activeCup.status === 'completed'
                    ? 'Champion'
                    : activeCup.status === 'in_progress'
                      ? 'In Progress'
                      : 'Upcoming'}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline gap-2">
                {activeCup.championTeamId ? (
                  <button
                    type="button"
                    onClick={() =>
                      navigate({ page: 'teams', teamId: activeCup.championTeamId!, seasonId: activeCup.seasonId })
                    }
                    className="font-display text-2xl font-bold text-white hover:text-amber-400 transition-colors"
                  >
                    {activeCup.championTeamName}
                  </button>
                ) : (
                  <span className="font-display text-2xl font-bold text-slate-300">Champion TBD</span>
                )}
                {activeCup.runnerUpTeamName && (
                  <span className="text-xs text-slate-300 font-mono-num">
                    def.{' '}
                    {activeCup.runnerUpTeamId ? (
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'teams',
                            teamId: activeCup.runnerUpTeamId!,
                            seasonId: activeCup.seasonId,
                          })
                        }
                        className="hover:text-amber-400 transition-colors underline underline-offset-2 decoration-white/20"
                      >
                        {activeCup.runnerUpTeamName}
                      </button>
                    ) : (
                      activeCup.runnerUpTeamName
                    )}
                    {activeCup.championshipScore ? `, ${activeCup.championshipScore}` : ''}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                {activeCup.mvpPlayerName && (
                  <span>
                    Cup MVP:{' '}
                    <button
                      type="button"
                      onClick={() =>
                        navigate({
                          page: 'players',
                          playerId: activeCup.mvpPlayerId || slugifyId(activeCup.mvpPlayerName!),
                        })
                      }
                      className="text-slate-100 font-medium hover:text-amber-400 transition-colors"
                    >
                      {activeCup.mvpPlayerName}
                    </button>
                  </span>
                )}
                {activeCup.location && <span>{activeCup.location}</span>}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 lg:border-l lg:border-white/8 lg:pl-5 space-y-2">
            {activeCup.notes && (
              <p className="text-xs text-slate-300 leading-relaxed">{activeCup.notes}</p>
            )}
            {cupFinalParsedVideo && (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedSlotKey('Final-champ-1')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 hover:bg-amber-500/25 font-medium"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Watch Championship</span>
                </button>
                <a
                  href={cupFinalParsedVideo.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 underline underline-offset-2"
                >
                  <span>Open on YouTube</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        </section>
      ) : (
        <div className="bg-[#12151C] border border-white/8 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-white">
              {activeSeasonObj?.label || 'Selected Season'} NBA Cup
            </div>
            <p className="text-xs text-slate-400">
              No Cup champion or MVP recorded for this season yet. Click any bracket slot below or set the Cup winner.
            </p>
          </div>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => setShowCupEditor(true)}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 shrink-0"
            >
              Set Cup Champion &amp; MVP
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signInAdmin()}
              className="px-3 py-1.5 rounded-lg bg-[#171B24] hover:bg-[#1F2533] border border-white/10 text-xs font-medium text-slate-200 shrink-0"
            >
              Sign in as Admin to record Cup
            </button>
          )}
        </div>
      )}

      {/* 8-Team Single-Elimination Knockout Bracket */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <GitBranch className="w-4 h-4 text-amber-400" />
            <span>Knockout Rounds (Single Elimination)</span>
          </div>
          <span className="text-xs text-slate-400">
            Click any matchup to watch linked YouTube highlights{isAdmin ? ' or edit teams, scores & links' : ''}.
          </span>
        </div>

        <div className="bg-[#0D0F14] border border-white/8 rounded-xl p-4 sm:p-5 overflow-x-auto">
          <div className="min-w-[880px] w-full space-y-3">
            <div className="grid grid-cols-[1fr_20px_1fr_22px_1.1fr_22px_1fr_20px_1fr] items-end text-center">
              <div className="col-span-3 pb-2 border-b border-white/8 text-xs font-semibold text-slate-200">
                Western Conference
              </div>
              <div />
              <div className="pb-2 border-b border-amber-500/35 text-xs font-semibold text-amber-400">
                Cup Final
              </div>
              <div />
              <div className="col-span-3 pb-2 border-b border-white/8 text-xs font-semibold text-slate-200">
                Eastern Conference
              </div>
            </div>

            <div className="grid grid-cols-[1fr_20px_1fr_22px_1.1fr_22px_1fr_20px_1fr] items-center text-center text-[11px] text-slate-400">
              <span>Quarterfinals</span>
              <span />
              <span>Semifinal</span>
              <span />
              <span>Championship</span>
              <span />
              <span>Semifinal</span>
              <span />
              <span>Quarterfinals</span>
            </div>

            <div
              className="grid grid-cols-[1fr_20px_1fr_22px_1.1fr_22px_1fr_20px_1fr] items-stretch"
              style={{ height: `${BRACKET_HEIGHT}px` }}
            >
              {/* West Quarterfinals */}
              <div className="flex flex-col h-full">
                <div className="h-1/2 flex items-center">{renderBracketNode('West-qf-1')}</div>
                <div className="h-1/2 flex items-center">{renderBracketNode('West-qf-2')}</div>
              </div>

              {/* West QF -> West SF */}
              <svg viewBox="0 0 28 260" preserveAspectRatio="none" className="w-full h-full pointer-events-none" aria-hidden="true">
                <path d="M 0 65 H 14 V 195 H 0 M 14 130 H 28" fill="none" stroke="rgba(148,163,184,0.35)" strokeWidth="1.5" />
              </svg>

              {/* West Semifinal */}
              <div className="flex items-center h-full">{renderBracketNode('West-sf-1')}</div>

              {/* West SF -> Cup Final */}
              <svg viewBox="0 0 28 260" preserveAspectRatio="none" className="w-full h-full pointer-events-none" aria-hidden="true">
                <path d="M 0 130 H 28" fill="none" stroke="rgba(245,158,11,0.5)" strokeWidth="1.75" />
              </svg>

              {/* Center: NBA Cup Championship */}
              <div className="relative flex flex-col items-center justify-center h-full">
                <div className="absolute top-3 inset-x-0 flex flex-col items-center text-center pointer-events-none">
                  <div className="w-8 h-8 rounded-full bg-amber-500/10 border border-amber-500/35 flex items-center justify-center text-amber-400">
                    <Medal className="w-4 h-4" />
                  </div>
                </div>
                <div className="w-full">{renderBracketNode('Final-champ-1')}</div>
              </div>

              {/* Cup Final <- East SF */}
              <svg viewBox="0 0 28 260" preserveAspectRatio="none" className="w-full h-full pointer-events-none" aria-hidden="true">
                <path d="M 0 130 H 28" fill="none" stroke="rgba(245,158,11,0.5)" strokeWidth="1.75" />
              </svg>

              {/* East Semifinal */}
              <div className="flex items-center h-full">{renderBracketNode('East-sf-1')}</div>

              {/* East SF <- East QF */}
              <svg viewBox="0 0 28 260" preserveAspectRatio="none" className="w-full h-full pointer-events-none" aria-hidden="true">
                <path d="M 28 65 H 14 V 195 H 28 M 14 130 H 0" fill="none" stroke="rgba(148,163,184,0.35)" strokeWidth="1.5" />
              </svg>

              {/* East Quarterfinals */}
              <div className="flex flex-col h-full">
                <div className="h-1/2 flex items-center">{renderBracketNode('East-qf-1')}</div>
                <div className="h-1/2 flex items-center">{renderBracketNode('East-qf-2')}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Selected Knockout Matchup Inspector & Video / Editor */}
        {selectedSlotSpec && (
          <div
            ref={inspectorRef}
            className="bg-[#12151C] border border-amber-500/35 rounded-xl p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  {selectedSlotSpec.label}
                  {selectedKnockoutGame?.teamAId && selectedKnockoutGame?.teamBId && (
                    <span className="text-slate-300 font-normal">
                      {' '}
                      —{' '}
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'teams',
                            teamId: selectedKnockoutGame.teamAId!,
                            seasonId: activeSeasonId || undefined,
                          })
                        }
                        className="hover:text-amber-400 transition-colors underline underline-offset-2 decoration-white/20"
                      >
                        {teamById.get(selectedKnockoutGame.teamAId)?.name || selectedKnockoutGame.teamAId}
                      </button>{' '}
                      vs{' '}
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'teams',
                            teamId: selectedKnockoutGame.teamBId!,
                            seasonId: activeSeasonId || undefined,
                          })
                        }
                        className="hover:text-amber-400 transition-colors underline underline-offset-2 decoration-white/20"
                      >
                        {teamById.get(selectedKnockoutGame.teamBId)?.name || selectedKnockoutGame.teamBId}
                      </button>
                    </span>
                  )}
                </h3>
                {selectedKnockoutGame?.date && (
                  <div className="text-xs text-slate-400 font-mono-num">{selectedKnockoutGame.date}</div>
                )}
              </div>
              <div className="flex items-center gap-3">
                {isAdmin && selectedKnockoutGame && (
                  <button
                    type="button"
                    onClick={() => handleDeleteCupGame(selectedKnockoutGame.id, selectedSlotSpec.label)}
                    className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Slot</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedSlotKey(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>

            {/* YouTube Video Block */}
            <div className="bg-[#0D0F14] border border-white/8 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-amber-400" />
                  <span>YouTube Game Video</span>
                </div>
                {selectedKnockoutParsedVideo && (
                  <a
                    href={selectedKnockoutParsedVideo.watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300"
                  >
                    <span>Open on YouTube</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              {selectedKnockoutParsedVideo ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#12151C] border border-white/8 text-xs">
                    <Link2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <a
                      href={selectedKnockoutParsedVideo.watchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-amber-300 hover:text-amber-200 underline underline-offset-2 truncate font-mono-num"
                    >
                      {selectedKnockoutParsedVideo.watchUrl}
                    </a>
                  </div>
                  <div className="aspect-video w-full max-w-3xl rounded-xl overflow-hidden border border-white/10 bg-black">
                    <iframe
                      src={selectedKnockoutParsedVideo.embedUrl}
                      title={`${selectedSlotSpec.label} YouTube Video`}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>No YouTube video linked to this matchup yet.</span>
                  {!isAdmin && (
                    <button
                      type="button"
                      onClick={() => signInAdmin()}
                      className="px-3 py-1.5 rounded-lg bg-[#171B24] hover:bg-[#1F2533] border border-white/10 text-xs font-medium text-slate-200"
                    >
                      Sign in as Admin to attach link
                    </button>
                  )}
                </div>
              )}
            </div>

            {selectedKnockoutGame?.notes && (
              <p className="text-xs text-slate-300">{selectedKnockoutGame.notes}</p>
            )}

            {/* Admin Knockout Matchup Editor */}
            {isAdmin && (
              <form
                onSubmit={handleSaveKnockoutMatchup}
                className="pt-3 border-t border-white/8 space-y-2.5"
              >
                <div className="text-xs font-semibold text-white">
                  Edit {selectedSlotSpec.label}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <select
                    value={koTeamAId}
                    onChange={(e) => setKoTeamAId(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  >
                    <option value="">Top / Away Team (TBD)</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    placeholder="Seed #"
                    value={koRankA}
                    onChange={(e) => setKoRankA(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  />
                  <input
                    type="number"
                    placeholder="Score"
                    value={koScoreA}
                    onChange={(e) => setKoScoreA(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  />
                  <select
                    value={koTeamBId}
                    onChange={(e) => setKoTeamBId(e.target.value)}
                    className="sm:col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  >
                    <option value="">Bottom / Home Team (TBD)</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    placeholder="Seed #"
                    value={koRankB}
                    onChange={(e) => setKoRankB(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  />
                  <input
                    type="number"
                    placeholder="Score"
                    value={koScoreB}
                    onChange={(e) => setKoScoreB(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  />
                  <input
                    type="date"
                    value={koDate}
                    onChange={(e) => setKoDate(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  />
                  <input
                    type="text"
                    placeholder="Notes (e.g. Cup Semifinal in Vegas)"
                    value={koNotes}
                    onChange={(e) => setKoNotes(e.target.value)}
                    className="sm:col-span-3 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  />
                  <input
                    type="url"
                    placeholder="YouTube Video URL (https://www.youtube.com/watch?v=...)"
                    value={koVideoUrl}
                    onChange={(e) => setKoVideoUrl(e.target.value)}
                    className="col-span-2 sm:col-span-4 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingKo}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-xs font-semibold text-slate-950"
                >
                  {savingKo ? 'Saving...' : 'Save Matchup'}
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      {/* Group Play Standings & Logged Group Games */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Group Play Standings &amp; Games</h3>
            <p className="text-xs text-slate-400">
              Standings and point differentials calculate automatically from logged Cup Group Play games.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter Cup group"
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-xs text-slate-200"
            >
              <option value="All">All Groups</option>
              {CUP_GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowGroupForm((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{showGroupForm ? 'Close Form' : 'Log Group Game'}</span>
              </button>
            )}
          </div>
        </div>

        {isAdmin && showGroupForm && (
          <form
            onSubmit={handleSaveGroupGame}
            className="bg-[#12151C] border border-amber-500/30 rounded-xl p-5 space-y-3"
          >
            <h4 className="text-xs font-semibold text-white">Log NBA Cup Group Play Game</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <select
                value={grpName}
                onChange={(e) => setGrpName(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              >
                {CUP_GROUPS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={grpDate}
                onChange={(e) => setGrpDate(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              />
              <input
                type="text"
                placeholder="Notes (Optional)"
                value={grpNotes}
                onChange={(e) => setGrpNotes(e.target.value)}
                className="col-span-2 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              />
              <select
                value={grpTeamAId}
                onChange={(e) => setGrpTeamAId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                required
              >
                <option value="">Away Team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Away Score"
                value={grpScoreA}
                onChange={(e) => setGrpScoreA(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                required
              />
              <select
                value={grpTeamBId}
                onChange={(e) => setGrpTeamBId(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                required
              >
                <option value="">Home Team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Home Score"
                value={grpScoreB}
                onChange={(e) => setGrpScoreB(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
                required
              />
              <input
                type="url"
                placeholder="YouTube Video URL (Optional)"
                value={grpVideoUrl}
                onChange={(e) => setGrpVideoUrl(e.target.value)}
                className="col-span-2 sm:col-span-4 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-white"
              />
            </div>
            <button
              type="submit"
              disabled={savingGrp}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-xs font-semibold text-slate-950"
            >
              {savingGrp ? 'Saving...' : 'Save Group Game'}
            </button>
          </form>
        )}

        {groupStandingsMap.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {groupStandingsMap
              .filter((grp) => groupFilter === 'All' || grp.groupName === groupFilter)
              .map((grp) => (
                <div
                  key={grp.groupName}
                  className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-2.5 border-b border-white/8 text-xs font-semibold text-amber-400">
                    {grp.groupName}
                  </div>
                  <table className="w-full text-xs font-mono-num">
                    <thead>
                      <tr className="border-b border-white/6 text-slate-400 font-sans">
                        <th className="py-2 pl-4 pr-2 text-left font-medium">Team</th>
                        <th className="py-2 px-2 text-right font-medium">W-L</th>
                        <th className="py-2 pl-2 pr-4 text-right font-medium">Diff</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {grp.rows.map((r, idx) => {
                        const team = teamById.get(r.teamId);
                        return (
                          <tr
                            key={r.teamId}
                            onClick={() =>
                              navigate({ page: 'teams', teamId: r.teamId, seasonId: activeSeasonId || undefined })
                            }
                            className="hover:bg-white/5 cursor-pointer"
                          >
                            <td className="py-2 pl-4 pr-2 font-sans">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-mono-num text-slate-500 w-3">
                                  {idx + 1}
                                </span>
                                <TeamLogo team={team} size="xs" />
                                <span className="font-medium text-slate-100 truncate">
                                  {team?.code || r.teamId}
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right text-slate-200">
                              {r.wins}-{r.losses}
                            </td>
                            <td
                              className={`py-2 pl-2 pr-4 text-right font-semibold ${
                                r.diff > 0
                                  ? 'text-emerald-400'
                                  : r.diff < 0
                                    ? 'text-rose-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {r.diff > 0 ? `+${r.diff}` : r.diff}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
          </div>
        )}

        {activeGroupParsedVideo && activeGroupVideoGame && (
          <div className="bg-[#12151C] border border-amber-500/30 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white">
                {activeGroupVideoGame.groupName} ·{' '}
                {teamById.get(activeGroupVideoGame.teamAId || '')?.code || 'TBD'}{' '}
                {activeGroupVideoGame.scoreA}–{activeGroupVideoGame.scoreB}{' '}
                {teamById.get(activeGroupVideoGame.teamBId || '')?.code || 'TBD'}
              </span>
              <button
                type="button"
                onClick={() => setActiveGroupVideoId(null)}
                className="text-slate-400 hover:text-white"
              >
                Close Video
              </button>
            </div>
            <div className="aspect-video w-full max-w-3xl rounded-xl overflow-hidden border border-white/10 bg-black">
              <iframe
                src={activeGroupParsedVideo.embedUrl}
                title="NBA Cup Group Game Video"
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}

        <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
            Group Play Game Log ({filteredGroupGames.length})
          </div>
          {filteredGroupGames.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No Cup Group Play games logged for this season yet.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {filteredGroupGames.map((g) => {
                const parsed = parseYouTubeUrl(g.videoUrl);
                return (
                  <div
                    key={g.id}
                    className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-slate-300 font-mono-num">
                        {g.groupName} {g.date ? `· ${g.date}` : ''}
                      </div>
                      {g.notes && <div className="text-[11px] text-slate-400">{g.notes}</div>}
                      {parsed && (
                        <a
                          href={parsed.watchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-[11px] text-amber-400 hover:text-amber-300 underline underline-offset-2 truncate font-mono-num"
                        >
                          {parsed.watchUrl}
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {parsed && (
                        <button
                          type="button"
                          onClick={() => setActiveGroupVideoId(g.id)}
                          className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-medium"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Watch</span>
                        </button>
                      )}
                      <span className="font-mono-num font-semibold text-white flex items-center gap-1.5">
                        {g.teamAId ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate({ page: 'teams', teamId: g.teamAId!, seasonId: g.seasonId })
                            }
                            className="hover:text-amber-400 transition-colors"
                          >
                            {teamById.get(g.teamAId)?.code || g.teamAId}
                          </button>
                        ) : (
                          <span>TBD</span>
                        )}
                        <span>
                          {g.scoreA ?? '—'} – {g.scoreB ?? '—'}
                        </span>
                        {g.teamBId ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate({ page: 'teams', teamId: g.teamBId!, seasonId: g.seasonId })
                            }
                            className="hover:text-amber-400 transition-colors"
                          >
                            {teamById.get(g.teamBId)?.code || g.teamBId}
                          </button>
                        ) : (
                          <span>TBD</span>
                        )}
                      </span>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCupGame(g.id, `${g.groupName} game`)}
                          className="text-slate-500 hover:text-rose-400"
                          title="Delete game"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* NBA Cup Champions History */}
      <section className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200 flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          <span>NBA Cup Champions &amp; MVP History</span>
        </div>
        {nbaCups.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No NBA Cup champions have been recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/8 text-slate-400">
                  <th className="py-2.5 pl-4 pr-2 text-left font-medium">Season</th>
                  <th className="py-2.5 px-2 text-left font-medium">Cup Champion</th>
                  <th className="py-2.5 px-2 text-left font-medium">Runner-Up</th>
                  <th className="py-2.5 px-2 text-right font-medium">Score</th>
                  <th className="py-2.5 px-2 text-left font-medium">Cup MVP</th>
                  <th className="py-2.5 pl-2 pr-4 text-right font-medium">Video</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {nbaCups.map((cup) => {
                  const cTeam = cup.championTeamId ? teamById.get(cup.championTeamId) : undefined;
                  const rTeam = cup.runnerUpTeamId ? teamById.get(cup.runnerUpTeamId) : undefined;
                  const parsed = parseYouTubeUrl(cup.videoUrl);
                  return (
                    <tr
                      key={cup.id}
                      onClick={() => setSelectedSeasonId(cup.seasonId)}
                      className="hover:bg-white/5 cursor-pointer"
                    >
                      <td className="py-2.5 pl-4 pr-2 font-medium text-slate-100">{cup.seasonLabel}</td>
                      <td className="py-2.5 px-2">
                        {cup.championTeamId ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate({
                                page: 'teams',
                                teamId: cup.championTeamId!,
                                seasonId: cup.seasonId,
                              });
                            }}
                            className="flex items-center gap-2 font-semibold text-amber-400 hover:text-amber-300 transition-colors text-left"
                          >
                            <TeamLogo team={cTeam} size="xs" />
                            <span>{cup.championTeamName}</span>
                          </button>
                        ) : (
                          'TBD'
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-slate-300">
                        {cup.runnerUpTeamName ? (
                          cup.runnerUpTeamId ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate({
                                  page: 'teams',
                                  teamId: cup.runnerUpTeamId!,
                                  seasonId: cup.seasonId,
                                });
                              }}
                              className="flex items-center gap-2 hover:text-amber-400 transition-colors text-left"
                            >
                              <TeamLogo team={rTeam} size="xs" />
                              <span>{cup.runnerUpTeamName}</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-2">
                              <TeamLogo team={rTeam} size="xs" />
                              <span>{cup.runnerUpTeamName}</span>
                            </div>
                          )
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-200">
                        {cup.championshipScore || '—'}
                      </td>
                      <td className="py-2.5 px-2 text-slate-200">
                        {cup.mvpPlayerName ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate({
                                page: 'players',
                                playerId: cup.mvpPlayerId || slugifyId(cup.mvpPlayerName!),
                              });
                            }}
                            className="hover:text-amber-400 transition-colors text-left"
                          >
                            {cup.mvpPlayerName}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right">
                        {parsed ? (
                          <a
                            href={parsed.watchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300"
                          >
                            <span>Watch</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
