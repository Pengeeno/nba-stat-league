import React, { useEffect, useState } from 'react';
import {
  ArrowRightCircle,
  Check,
  Edit3,
  Minus,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useLeague, type Game, type PlayoffSeries, type Team } from '../context/LeagueContext';
import { commitBatchOperations, removeDocument, saveDocument, type BatchWriteOp } from '../lib/firestoreService';
import { slugifyId } from '../data/franchises';

function toSeriesPayload(s: PlayoffSeries): PlayoffSeries {
  return {
    id: s.id,
    seasonId: s.seasonId,
    seasonLabel: s.seasonLabel ?? null,
    conference: s.conference,
    round: s.round,
    roundName: s.roundName,
    matchupSlot: s.matchupSlot ?? null,
    higherSeedTeamId: s.higherSeedTeamId ?? null,
    higherSeedRank: s.higherSeedRank ?? null,
    lowerSeedTeamId: s.lowerSeedTeamId ?? null,
    lowerSeedRank: s.lowerSeedRank ?? null,
    higherSeedWins: s.higherSeedWins ?? 0,
    lowerSeedWins: s.lowerSeedWins ?? 0,
    winnerTeamId: s.winnerTeamId ?? null,
    status: s.status,
    bestOf: s.bestOf,
    videoUrl: s.videoUrl ?? null,
    gameVideos: s.gameVideos ?? null,
  };
}

function getNextRoundTarget(series: PlayoffSeries): {
  conference: PlayoffSeries['conference'];
  round: number;
  roundName: string;
  matchupSlot: number;
  preferredSide: 'higher' | 'lower';
} | null {
  const slot = series.matchupSlot ?? 1;
  if (series.conference === 'Finals' || series.round >= 4) return null;
  if (series.round === 1) {
    return {
      conference: series.conference,
      round: 2,
      roundName: `${series.conference === 'West' ? 'Western' : 'Eastern'} Conference Semifinals`,
      matchupSlot: slot <= 2 ? 1 : 2,
      preferredSide: slot % 2 === 1 ? 'higher' : 'lower',
    };
  }
  if (series.round === 2) {
    return {
      conference: series.conference,
      round: 3,
      roundName: `${series.conference === 'West' ? 'Western' : 'Eastern'} Conference Finals`,
      matchupSlot: 1,
      preferredSide: slot === 1 ? 'higher' : 'lower',
    };
  }
  if (series.round === 3) {
    return {
      conference: 'Finals',
      round: 4,
      roundName: 'NBA Finals',
      matchupSlot: 1,
      preferredSide: series.conference === 'West' ? 'higher' : 'lower',
    };
  }
  return null;
}

interface SeriesQuickEditorProps {
  series: PlayoffSeries;
  seasonSeries: PlayoffSeries[];
  seriesGames: Game[];
  teamById: Map<string, Team>;
  allTeams: Team[];
  onRefresh: () => Promise<void>;
}

export const PlayoffSeriesQuickEditor: React.FC<SeriesQuickEditorProps> = ({
  series,
  seasonSeries,
  seriesGames,
  teamById,
  allTeams,
  onRefresh,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [highId, setHighId] = useState(series.higherSeedTeamId || '');
  const [highRank, setHighRank] = useState(series.higherSeedRank != null ? String(series.higherSeedRank) : '');
  const [lowId, setLowId] = useState(series.lowerSeedTeamId || '');
  const [lowRank, setLowRank] = useState(series.lowerSeedRank != null ? String(series.lowerSeedRank) : '');
  const [bestOf, setBestOf] = useState(String(series.bestOf));
  const [status, setStatus] = useState<PlayoffSeries['status']>(series.status);
  const [highWins, setHighWins] = useState(String(series.higherSeedWins ?? 0));
  const [lowWins, setLowWins] = useState(String(series.lowerSeedWins ?? 0));
  const [winnerId, setWinnerId] = useState(series.winnerTeamId || '');

  useEffect(() => {
    setHighId(series.higherSeedTeamId || '');
    setHighRank(series.higherSeedRank != null ? String(series.higherSeedRank) : '');
    setLowId(series.lowerSeedTeamId || '');
    setLowRank(series.lowerSeedRank != null ? String(series.lowerSeedRank) : '');
    setBestOf(String(series.bestOf));
    setStatus(series.status);
    setHighWins(String(series.higherSeedWins ?? 0));
    setLowWins(String(series.lowerSeedWins ?? 0));
    setWinnerId(series.winnerTeamId || '');
    setMsg(null);
  }, [series.id, series.higherSeedTeamId, series.lowerSeedTeamId, series.higherSeedWins, series.lowerSeedWins, series.winnerTeamId, series.status, series.bestOf, series.higherSeedRank, series.lowerSeedRank]);

  const sortedTeams = [...allTeams].sort((a, b) => a.name.localeCompare(b.name));
  const winsNeeded = Math.ceil(series.bestOf / 2);
  const highTeam = series.higherSeedTeamId ? teamById.get(series.higherSeedTeamId) : undefined;
  const lowTeam = series.lowerSeedTeamId ? teamById.get(series.lowerSeedTeamId) : undefined;
  const nextTarget = getNextRoundTarget(series);

  const commitSeriesUpdate = async (
    next: PlayoffSeries,
    successText: string,
    alsoAdvanceWinner = false
  ) => {
    setBusy(true);
    setMsg(null);
    try {
      const ops: BatchWriteOp[] = [
        {
          collection: 'playoffSeries',
          id: next.id,
          data: { ...toSeriesPayload(next) },
        },
      ];

      let advancedNote = '';
      if (alsoAdvanceWinner && next.winnerTeamId && nextTarget) {
        const winningRank =
          next.winnerTeamId === next.higherSeedTeamId
            ? next.higherSeedRank ?? null
            : next.lowerSeedRank ?? null;

        const existingNext = seasonSeries.find(
          (s) =>
            s.conference === nextTarget.conference &&
            s.round === nextTarget.round &&
            (s.matchupSlot ?? 1) === nextTarget.matchupSlot
        );

        const nextId =
          existingNext?.id ||
          `series-${next.seasonId}-${nextTarget.conference}-r${nextTarget.round}-s${nextTarget.matchupSlot}`;

        let updatedNext: PlayoffSeries;
        if (existingNext) {
          const alreadyHigh = existingNext.higherSeedTeamId === next.winnerTeamId;
          const alreadyLow = existingNext.lowerSeedTeamId === next.winnerTeamId;
          if (alreadyHigh) {
            updatedNext = { ...existingNext, higherSeedRank: winningRank ?? existingNext.higherSeedRank };
          } else if (alreadyLow) {
            updatedNext = { ...existingNext, lowerSeedRank: winningRank ?? existingNext.lowerSeedRank };
          } else {
            const pref = nextTarget.preferredSide;
            const other: 'higher' | 'lower' = pref === 'higher' ? 'lower' : 'higher';
            const prefTaken = pref === 'higher' ? Boolean(existingNext.higherSeedTeamId) : Boolean(existingNext.lowerSeedTeamId);
            const otherEmpty = other === 'higher' ? !existingNext.higherSeedTeamId : !existingNext.lowerSeedTeamId;
            const placeSide = prefTaken && otherEmpty ? other : pref;

            updatedNext =
              placeSide === 'higher'
                ? { ...existingNext, higherSeedTeamId: next.winnerTeamId, higherSeedRank: winningRank }
                : { ...existingNext, lowerSeedTeamId: next.winnerTeamId, lowerSeedRank: winningRank };
          }
          if (updatedNext.higherSeedTeamId && updatedNext.lowerSeedTeamId && updatedNext.status === 'scheduled') {
            updatedNext.status = 'in_progress';
          }
        } else {
          updatedNext = {
            id: nextId,
            seasonId: next.seasonId,
            seasonLabel: next.seasonLabel ?? null,
            conference: nextTarget.conference,
            round: nextTarget.round,
            roundName: nextTarget.roundName,
            matchupSlot: nextTarget.matchupSlot,
            higherSeedTeamId: nextTarget.preferredSide === 'higher' ? next.winnerTeamId : null,
            higherSeedRank: nextTarget.preferredSide === 'higher' ? winningRank : null,
            lowerSeedTeamId: nextTarget.preferredSide === 'lower' ? next.winnerTeamId : null,
            lowerSeedRank: nextTarget.preferredSide === 'lower' ? winningRank : null,
            higherSeedWins: 0,
            lowerSeedWins: 0,
            winnerTeamId: null,
            status: 'scheduled',
            bestOf: nextTarget.round >= 3 ? 7 : 1,
            videoUrl: null,
            gameVideos: null,
          };
        }

        ops.push({
          collection: 'playoffSeries',
          id: updatedNext.id,
          data: { ...toSeriesPayload(updatedNext) },
        });
        const winCode = teamById.get(next.winnerTeamId)?.code || next.winnerTeamId;
        advancedNote = ` Advanced ${winCode} to ${nextTarget.roundName}.`;
      }

      await commitBatchOperations(ops);
      await onRefresh();
      setMsg({ type: 'ok', text: `${successText}${advancedNote}` });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to update series.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustWins = (side: 'higher' | 'lower', delta: number) => {
    const curHigh = series.higherSeedWins ?? 0;
    const curLow = series.lowerSeedWins ?? 0;
    const nextHigh = side === 'higher' ? Math.max(0, Math.min(winsNeeded, curHigh + delta)) : curHigh;
    const nextLow = side === 'lower' ? Math.max(0, Math.min(winsNeeded, curLow + delta)) : curLow;
    if (nextHigh === curHigh && nextLow === curLow) return;

    let nextWinner: string | null = null;
    let nextStatus: PlayoffSeries['status'] = nextHigh === 0 && nextLow === 0 ? 'scheduled' : 'in_progress';
    if (nextHigh >= winsNeeded && series.higherSeedTeamId) {
      nextWinner = series.higherSeedTeamId;
      nextStatus = 'completed';
    } else if (nextLow >= winsNeeded && series.lowerSeedTeamId) {
      nextWinner = series.lowerSeedTeamId;
      nextStatus = 'completed';
    }

    void commitSeriesUpdate(
      {
        ...series,
        higherSeedWins: nextHigh,
        lowerSeedWins: nextLow,
        winnerTeamId: nextWinner,
        status: nextStatus,
      },
      `Updated series score to ${nextHigh}–${nextLow}.`
    );
  };

  const handleQuickWinner = (side: 'higher' | 'lower') => {
    const targetTeamId = side === 'higher' ? series.higherSeedTeamId : series.lowerSeedTeamId;
    if (!targetTeamId) return;
    const curHigh = series.higherSeedWins ?? 0;
    const curLow = series.lowerSeedWins ?? 0;
    const nextHigh = side === 'higher' ? winsNeeded : Math.min(curHigh, winsNeeded - 1);
    const nextLow = side === 'lower' ? winsNeeded : Math.min(curLow, winsNeeded - 1);
    const code = teamById.get(targetTeamId)?.code || targetTeamId;

    void commitSeriesUpdate(
      {
        ...series,
        higherSeedWins: nextHigh,
        lowerSeedWins: nextLow,
        winnerTeamId: targetTeamId,
        status: 'completed',
      },
      `Marked ${code} as series winner (${nextHigh}–${nextLow}).`,
      Boolean(nextTarget)
    );
  };

  const handleSyncFromGames = () => {
    if (!series.higherSeedTeamId || !series.lowerSeedTeamId) return;
    let hWins = 0;
    let lWins = 0;
    for (const g of seriesGames) {
      if (g.awayScore === 0 && g.homeScore === 0) continue;
      if (g.winnerTeamId === series.higherSeedTeamId) hWins++;
      else if (g.winnerTeamId === series.lowerSeedTeamId) lWins++;
    }
    let nextWinner: string | null = null;
    let nextStatus: PlayoffSeries['status'] = hWins === 0 && lWins === 0 ? 'scheduled' : 'in_progress';
    if (hWins >= winsNeeded) {
      nextWinner = series.higherSeedTeamId;
      nextStatus = 'completed';
    } else if (lWins >= winsNeeded) {
      nextWinner = series.lowerSeedTeamId;
      nextStatus = 'completed';
    }
    void commitSeriesUpdate(
      {
        ...series,
        higherSeedWins: hWins,
        lowerSeedWins: lWins,
        winnerTeamId: nextWinner,
        status: nextStatus,
      },
      `Synced series score from ${seriesGames.length} game(s): ${hWins}–${lWins}.`
    );
  };

  const handleSaveFullForm = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBestOf = Math.max(1, Math.min(7, Number(bestOf) || 1));
    const parsedHWins = Math.max(0, Math.min(7, Number(highWins) || 0));
    const parsedLWins = Math.max(0, Math.min(7, Number(lowWins) || 0));
    const parsedHRank = highRank.trim() ? Number(highRank) : null;
    const parsedLRank = lowRank.trim() ? Number(lowRank) : null;

    void commitSeriesUpdate(
      {
        ...series,
        higherSeedTeamId: highId || null,
        higherSeedRank: parsedHRank != null && Number.isFinite(parsedHRank) ? parsedHRank : null,
        lowerSeedTeamId: lowId || null,
        lowerSeedRank: parsedLRank != null && Number.isFinite(parsedLRank) ? parsedLRank : null,
        bestOf: parsedBestOf,
        status,
        higherSeedWins: parsedHWins,
        lowerSeedWins: parsedLWins,
        winnerTeamId: winnerId || null,
      },
      'Saved matchup changes.'
    ).then(() => setExpanded(false));
  };

  return (
    <div className="bg-[#0D0F14] border border-orange-500/25 rounded-xl p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Fast One-Click Steppers */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-400 mr-1">
            Quick Edit
          </span>

          {series.higherSeedTeamId && (
            <div className="inline-flex items-center gap-1 bg-[#12151C] border border-white/10 rounded-lg px-1.5 py-1 text-xs">
              <span className="font-semibold text-white px-1">{highTeam?.code || series.higherSeedTeamId}</span>
              <button
                type="button"
                disabled={busy || (series.higherSeedWins ?? 0) <= 0}
                onClick={() => handleAdjustWins('higher', -1)}
                className="p-1 rounded hover:bg-white/10 disabled:opacity-30 text-slate-300"
                title={`Remove win from ${highTeam?.code || series.higherSeedTeamId}`}
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-mono-num font-bold text-orange-400 min-w-[16px] text-center">
                {series.higherSeedWins ?? 0}
              </span>
              <button
                type="button"
                disabled={busy || (series.higherSeedWins ?? 0) >= winsNeeded}
                onClick={() => handleAdjustWins('higher', 1)}
                className="p-1 rounded hover:bg-white/10 disabled:opacity-30 text-slate-300"
                title={`Add win for ${highTeam?.code || series.higherSeedTeamId}`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )}

          {series.lowerSeedTeamId && (
            <div className="inline-flex items-center gap-1 bg-[#12151C] border border-white/10 rounded-lg px-1.5 py-1 text-xs">
              <span className="font-semibold text-white px-1">{lowTeam?.code || series.lowerSeedTeamId}</span>
              <button
                type="button"
                disabled={busy || (series.lowerSeedWins ?? 0) <= 0}
                onClick={() => handleAdjustWins('lower', -1)}
                className="p-1 rounded hover:bg-white/10 disabled:opacity-30 text-slate-300"
                title={`Remove win from ${lowTeam?.code || series.lowerSeedTeamId}`}
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-mono-num font-bold text-orange-400 min-w-[16px] text-center">
                {series.lowerSeedWins ?? 0}
              </span>
              <button
                type="button"
                disabled={busy || (series.lowerSeedWins ?? 0) >= winsNeeded}
                onClick={() => handleAdjustWins('lower', 1)}
                className="p-1 rounded hover:bg-white/10 disabled:opacity-30 text-slate-300"
                title={`Add win for ${lowTeam?.code || series.lowerSeedTeamId}`}
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )}

          {series.higherSeedTeamId && series.winnerTeamId !== series.higherSeedTeamId && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleQuickWinner('higher')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 disabled:opacity-50"
            >
              <Check className="w-3 h-3" />
              <span>
                {highTeam?.code || series.higherSeedTeamId} Won{nextTarget ? ' & Advance' : ''}
              </span>
            </button>
          )}

          {series.lowerSeedTeamId && series.winnerTeamId !== series.lowerSeedTeamId && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleQuickWinner('lower')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 disabled:opacity-50"
            >
              <Check className="w-3 h-3" />
              <span>
                {lowTeam?.code || series.lowerSeedTeamId} Won{nextTarget ? ' & Advance' : ''}
              </span>
            </button>
          )}

          {series.winnerTeamId && nextTarget && (
            <button
              type="button"
              disabled={busy}
              onClick={() => commitSeriesUpdate(series, 'Winner confirmed.', true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-600/20 hover:bg-orange-600/35 border border-orange-500/35 text-[11px] font-semibold text-orange-300 disabled:opacity-50"
            >
              <ArrowRightCircle className="w-3 h-3" />
              <span>Advance {teamById.get(series.winnerTeamId)?.code || series.winnerTeamId}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {seriesGames.length > 0 && series.higherSeedTeamId && series.lowerSeedTeamId && (
            <button
              type="button"
              disabled={busy}
              onClick={handleSyncFromGames}
              title="Count wins from logged games in this series"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#161B25] hover:bg-[#1F2633] border border-white/10 text-[11px] font-medium text-slate-300 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Sync from Games</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#161B25] hover:bg-[#1F2633] border border-white/10 text-[11px] font-medium text-slate-200"
          >
            {expanded ? <X className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
            <span>{expanded ? 'Close Editor' : 'Edit Teams / Format'}</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className={`text-xs ${msg.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'}`}>
          {msg.text}
        </div>
      )}

      {expanded && (
        <form onSubmit={handleSaveFullForm} className="pt-2.5 border-t border-white/8 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <label className="space-y-1 col-span-2 sm:col-span-1">
            <span className="text-[11px] text-slate-400">Top Team</span>
            <select
              value={highId}
              onChange={(e) => setHighId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">TBD</option>
              {sortedTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Top Seed</span>
            <input
              type="number"
              min={1}
              max={15}
              value={highRank}
              onChange={(e) => setHighRank(e.target.value)}
              placeholder="e.g. 5"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
            />
          </label>
          <label className="space-y-1 col-span-2 sm:col-span-1">
            <span className="text-[11px] text-slate-400">Bottom Team</span>
            <select
              value={lowId}
              onChange={(e) => setLowId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">TBD</option>
              {sortedTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code} — {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Bottom Seed</span>
            <input
              type="number"
              min={1}
              max={15}
              value={lowRank}
              onChange={(e) => setLowRank(e.target.value)}
              placeholder="e.g. 6"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Format</span>
            <select
              value={bestOf}
              onChange={(e) => setBestOf(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-white focus:outline-none focus:border-orange-500"
            >
              <option value="1">Single Elim (1)</option>
              <option value="3">Best of 3</option>
              <option value="5">Best of 5</option>
              <option value="7">Best of 7</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as PlayoffSeries['status'])}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-white focus:outline-none focus:border-orange-500"
            >
              <option value="scheduled">Scheduled</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Wins (Top / Bot)</span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                max={7}
                value={highWins}
                onChange={(e) => setHighWins(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
              />
              <span className="text-slate-500">–</span>
              <input
                type="number"
                min={0}
                max={7}
                value={lowWins}
                onChange={(e) => setLowWins(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
              />
            </div>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Winner</span>
            <select
              value={winnerId}
              onChange={(e) => setWinnerId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">None</option>
              {highId && (
                <option value={highId}>
                  {teamById.get(highId)?.code || highId}
                </option>
              )}
              {lowId && lowId !== highId && (
                <option value={lowId}>
                  {teamById.get(lowId)?.code || lowId}
                </option>
              )}
            </select>
          </label>

          <div className="col-span-2 sm:col-span-4 flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="px-3 py-1.5 rounded-lg bg-[#1A1E28] border border-white/10 text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 font-semibold text-white"
            >
              {busy ? 'Saving...' : 'Save Matchup'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

interface GameQuickEditorProps {
  series: PlayoffSeries;
  game: Game | null;
  defaultGameNumber: number;
  seriesGames: Game[];
  teamById: Map<string, Team>;
  allTeams: Team[];
  onRefresh: () => Promise<void>;
  onGameSaved?: (gameId: string, gameNumber: number) => void;
  onGameDeleted?: () => void;
}

export const PlayoffGameQuickEditor: React.FC<GameQuickEditorProps> = ({
  series,
  game,
  defaultGameNumber,
  seriesGames,
  teamById,
  allTeams,
  onRefresh,
  onGameSaved,
  onGameDeleted,
}) => {
  const { playerGameStats } = useLeague();
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [awayTeamId, setAwayTeamId] = useState('');
  const [homeTeamId, setHomeTeamId] = useState('');
  const [awayScore, setAwayScore] = useState('');
  const [homeScore, setHomeScore] = useState('');
  const [gameNum, setGameNum] = useState('');
  const [date, setDate] = useState('');
  const [ot, setOt] = useState('0');
  const [customId, setCustomId] = useState('');
  const [syncSeries, setSyncSeries] = useState(true);

  useEffect(() => {
    setAwayTeamId(game?.awayTeamId || series.lowerSeedTeamId || '');
    setHomeTeamId(game?.homeTeamId || series.higherSeedTeamId || '');
    setAwayScore(game ? String(game.awayScore) : '');
    setHomeScore(game ? String(game.homeScore) : '');
    setGameNum(String(game?.gameNumber ?? defaultGameNumber));
    setDate(game?.date || new Date().toISOString().slice(0, 10));
    setOt(String(game?.overtimePeriods ?? 0));
    setCustomId(game?.id || '');
    setConfirmDelete(false);
    setMsg(null);
  }, [game?.id, series.id, series.higherSeedTeamId, series.lowerSeedTeamId, defaultGameNumber]);

  const sortedTeams = [...allTeams].sort((a, b) => a.name.localeCompare(b.name));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!awayTeamId || !homeTeamId) {
      setMsg({ type: 'err', text: 'Select both Away and Home teams.' });
      return;
    }
    const aScore = Number(awayScore);
    const hScore = Number(homeScore);
    if (!Number.isFinite(aScore) || !Number.isFinite(hScore) || aScore < 0 || hScore < 0 || aScore > 300 || hScore > 300) {
      setMsg({ type: 'err', text: 'Enter valid scores between 0 and 300.' });
      return;
    }
    if (aScore === hScore) {
      setMsg({ type: 'err', text: 'Scores cannot be tied for a final game result.' });
      return;
    }
    const parsedNum = Math.max(1, Math.min(7, Number(gameNum) || 1));
    const trimmedDate = date.trim().slice(0, 32) || new Date().toISOString().slice(0, 10);
    const idToUse = game
      ? game.id
      : slugifyId(customId.trim() || `${series.seasonId}-${series.conference}-r${series.round}-s${series.matchupSlot ?? 1}-g${parsedNum}-${Date.now().toString(36)}`);
    const winnerTeamId = hScore > aScore ? homeTeamId : awayTeamId;

    const payload: Game = {
      id: idToUse,
      seasonId: series.seasonId,
      seasonLabel: series.seasonLabel ?? null,
      gameType: 'playoff',
      seriesId: series.id,
      gameNumber: parsedNum,
      date: trimmedDate,
      homeTeamId,
      awayTeamId,
      homeScore: hScore,
      awayScore: aScore,
      winnerTeamId,
      overtimePeriods: Math.max(0, Number(ot) || 0),
      notes: game?.notes ?? null,
      videoUrl: game?.videoUrl ?? series.gameVideos?.[String(parsedNum)] ?? null,
    };

    setBusy(true);
    setMsg(null);
    try {
      await saveDocument('games', { ...payload });

      if (syncSeries && series.higherSeedTeamId && series.lowerSeedTeamId) {
        const merged = [...seriesGames.filter((g) => g.id !== payload.id), payload];
        let hWins = 0;
        let lWins = 0;
        for (const g of merged) {
          if (g.awayScore === 0 && g.homeScore === 0) continue;
          if (g.winnerTeamId === series.higherSeedTeamId) hWins++;
          else if (g.winnerTeamId === series.lowerSeedTeamId) lWins++;
        }
        const winsNeeded = Math.ceil(series.bestOf / 2);
        let sWinner: string | null = null;
        let sStatus: PlayoffSeries['status'] = hWins === 0 && lWins === 0 ? 'scheduled' : 'in_progress';
        if (hWins >= winsNeeded) {
          sWinner = series.higherSeedTeamId;
          sStatus = 'completed';
        } else if (lWins >= winsNeeded) {
          sWinner = series.lowerSeedTeamId;
          sStatus = 'completed';
        }
        await saveDocument(
          'playoffSeries',
          toSeriesPayload({
            ...series,
            higherSeedWins: hWins,
            lowerSeedWins: lWins,
            winnerTeamId: sWinner,
            status: sStatus,
          })
        );
      }

      await onRefresh();
      onGameSaved?.(idToUse, parsedNum);
      setOpen(false);
      setMsg({ type: 'ok', text: game ? 'Game updated.' : 'Game added.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save game.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!game) return;
    setBusy(true);
    setMsg(null);
    try {
      const statsForGame = playerGameStats.filter((st) => st.gameId === game.id);
      if (statsForGame.length > 0) {
        await Promise.all(statsForGame.map((st) => removeDocument('playerGameStats', st.id)));
      }
      await removeDocument('games', game.id);
      await onRefresh();
      setConfirmDelete(false);
      setOpen(false);
      onGameDeleted?.();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to delete game.' });
    } finally {
      setBusy(false);
    }
  };

  const gameStatsCount = game ? playerGameStats.filter((st) => st.gameId === game.id).length : 0;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen((prev) => !prev);
            setConfirmDelete(false);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#161B25] hover:bg-[#1F2633] border border-white/10 text-[11px] font-medium text-slate-200"
        >
          {open ? <X className="w-3 h-3" /> : <Edit3 className="w-3 h-3" />}
          <span>{open ? 'Cancel' : game ? 'Edit Game Score' : '+ Add Game Score'}</span>
        </button>

        {game && !confirmDelete && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/30 text-[11px] font-medium text-rose-300"
          >
            <Trash2 className="w-3 h-3" />
            <span>Delete Game</span>
          </button>
        )}
        {game && confirmDelete && (
          <div className="inline-flex items-center gap-1.5 text-[11px]">
            <span className="text-rose-300">
              Delete{gameStatsCount > 0 ? ` game + ${gameStatsCount} stat lines` : ' game'}?
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={handleDelete}
              className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-semibold disabled:opacity-50"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-2 py-1 rounded bg-[#1A1E28] border border-white/10 text-slate-300"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {msg && (
        <div className={`text-xs ${msg.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'}`}>
          {msg.text}
        </div>
      )}

      {open && (
        <form
          onSubmit={handleSave}
          className="bg-[#12151C] border border-orange-500/30 rounded-xl p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs"
        >
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Away Team</span>
            <select
              value={awayTeamId}
              onChange={(e) => setAwayTeamId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">Select</option>
              {sortedTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Away Score</span>
            <input
              type="number"
              min={0}
              max={300}
              required
              value={awayScore}
              onChange={(e) => setAwayScore(e.target.value)}
              placeholder="PTS"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Home Team</span>
            <select
              value={homeTeamId}
              onChange={(e) => setHomeTeamId(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-white focus:outline-none focus:border-orange-500"
            >
              <option value="">Select</option>
              {sortedTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.code}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Home Score</span>
            <input
              type="number"
              min={0}
              max={300}
              required
              value={homeScore}
              onChange={(e) => setHomeScore(e.target.value)}
              placeholder="PTS"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
            />
          </label>

          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Game #</span>
            <input
              type="number"
              min={1}
              max={7}
              value={gameNum}
              onChange={(e) => setGameNum(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Date</span>
            <input
              type="text"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              placeholder="2027-05-10"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">OT</span>
            <input
              type="number"
              min={0}
              max={10}
              value={ot}
              onChange={(e) => setOt(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-slate-400">Game ID</span>
            <input
              type="text"
              disabled={Boolean(game)}
              value={customId}
              onChange={(e) => setCustomId(e.target.value)}
              placeholder="Optional unique ID"
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#0D0F14] disabled:opacity-50 border border-white/10 text-white font-mono-num focus:outline-none focus:border-orange-500"
            />
          </label>

          <div className="col-span-2 sm:col-span-4 flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={syncSeries}
                onChange={(e) => setSyncSeries(e.target.checked)}
                className="accent-orange-500"
              />
              <span>Auto-update series score ({teamById.get(series.higherSeedTeamId || '')?.code || 'TBD'} vs {teamById.get(series.lowerSeedTeamId || '')?.code || 'TBD'})</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-[#1A1E28] border border-white/10 text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 font-semibold text-white"
              >
                {busy ? 'Saving...' : game ? 'Update Game' : 'Save Game'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

interface BulkScoreEditorProps {
  games: Game[];
  seasonSeries: PlayoffSeries[];
  teamById: Map<string, Team>;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}

export const PlayoffBulkScoreEditor: React.FC<BulkScoreEditorProps> = ({
  games,
  seasonSeries,
  teamById,
  onRefresh,
  onClose,
}) => {
  const [drafts, setDrafts] = useState<Record<string, { away: string; home: string }>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const init: Record<string, { away: string; home: string }> = {};
    for (const g of games) {
      init[g.id] = {
        away: g.awayScore > 0 || g.homeScore > 0 ? String(g.awayScore) : '',
        home: g.awayScore > 0 || g.homeScore > 0 ? String(g.homeScore) : '',
      };
    }
    setDrafts(init);
    setMsg(null);
  }, [games]);

  const sortedGames = [...games].sort(
    (a, b) => (a.date || '').localeCompare(b.date || '') || (a.gameNumber ?? 99) - (b.gameNumber ?? 99) || a.id.localeCompare(b.id)
  );

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const ops: BatchWriteOp[] = [];
    const touchedSeriesIds = new Set<string>();
    const updatedGamesById = new Map<string, Game>();

    for (const g of sortedGames) {
      const d = drafts[g.id];
      if (!d) continue;
      if (d.away.trim() === '' && d.home.trim() === '') continue;
      const awayScore = Number(d.away);
      const homeScore = Number(d.home);
      if (
        !Number.isFinite(awayScore) ||
        !Number.isFinite(homeScore) ||
        awayScore < 0 ||
        homeScore < 0 ||
        awayScore > 300 ||
        homeScore > 300
      ) {
        setMsg({ type: 'err', text: `Invalid score for ${g.id}. Enter numbers between 0 and 300.` });
        return;
      }
      if (awayScore === homeScore) {
        setMsg({ type: 'err', text: `Game ${g.id} cannot be tied (${awayScore}–${homeScore}).` });
        return;
      }
      if (awayScore === g.awayScore && homeScore === g.homeScore) continue;

      const updated: Game = {
        ...g,
        awayScore: Math.round(awayScore),
        homeScore: Math.round(homeScore),
        winnerTeamId: homeScore > awayScore ? g.homeTeamId : g.awayTeamId,
      };
      ops.push({ collection: 'games', id: g.id, data: { ...updated } });
      updatedGamesById.set(g.id, updated);
      if (g.seriesId) touchedSeriesIds.add(g.seriesId);
    }

    if (ops.length === 0) {
      setMsg({ type: 'ok', text: 'No score changes to save.' });
      return;
    }

    // Re-sync affected Best-of-7 / series records from updated actual game winners
    for (const sid of touchedSeriesIds) {
      const ser = seasonSeries.find((s) => s.id === sid);
      if (!ser || !ser.higherSeedTeamId || !ser.lowerSeedTeamId) continue;
      const serGames = sortedGames
        .filter((g) => g.seriesId === sid)
        .map((g) => updatedGamesById.get(g.id) ?? g);
      let hWins = 0;
      let lWins = 0;
      for (const g of serGames) {
        if (g.awayScore === 0 && g.homeScore === 0) continue;
        if (g.winnerTeamId === ser.higherSeedTeamId) hWins++;
        else if (g.winnerTeamId === ser.lowerSeedTeamId) lWins++;
      }
      const winsNeeded = Math.ceil(ser.bestOf / 2);
      const nextStatus: PlayoffSeries['status'] =
        hWins >= winsNeeded || lWins >= winsNeeded
          ? 'completed'
          : hWins > 0 || lWins > 0
            ? 'in_progress'
            : 'scheduled';
      const nextWinner =
        hWins >= winsNeeded
          ? ser.higherSeedTeamId
          : lWins >= winsNeeded
            ? ser.lowerSeedTeamId
            : null;
      ops.push({
        collection: 'playoffSeries',
        id: ser.id,
        data: {
          ...toSeriesPayload({
            ...ser,
            higherSeedWins: hWins,
            lowerSeedWins: lWins,
            winnerTeamId: nextWinner,
            status: nextStatus,
          }),
        },
      });
    }

    setBusy(true);
    setMsg(null);
    try {
      await commitBatchOperations(ops);
      await onRefresh();
      setMsg({ type: 'ok', text: `Saved ${updatedGamesById.size} actual game score(s).` });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save game scores.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={handleSaveAll}
      className="bg-[#12151C] border border-orange-500/35 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">Edit All Playoff Game Scores</h3>
          <p className="text-[11px] text-slate-400">
            Enter the actual final score for each game (overrides any old added-up player points).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-[#1A1E28] border border-white/10 text-xs text-slate-300 hover:text-white"
          >
            Close
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white"
          >
            {busy ? 'Saving...' : 'Save All Scores'}
          </button>
        </div>
      </div>

      {msg && (
        <div className={`text-xs ${msg.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'}`}>
          {msg.text}
        </div>
      )}

      {sortedGames.length === 0 ? (
        <div className="text-xs text-slate-500 py-4 text-center">
          No playoff games logged for this season yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/8 text-slate-400 text-[11px]">
                <th className="py-2 pr-3 text-left font-medium">Game ID</th>
                <th className="py-2 px-2 text-left font-medium">Date</th>
                <th className="py-2 px-2 text-left font-medium">Away</th>
                <th className="py-2 px-2 text-right font-medium">Away Score</th>
                <th className="py-2 px-2 text-center font-medium">vs</th>
                <th className="py-2 px-2 text-left font-medium">Home Score</th>
                <th className="py-2 pl-2 text-left font-medium">Home</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedGames.map((g) => {
                const away = teamById.get(g.awayTeamId)?.code || g.awayTeamId;
                const home = teamById.get(g.homeTeamId)?.code || g.homeTeamId;
                const d = drafts[g.id] ?? { away: '', home: '' };
                return (
                  <tr key={g.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 pr-3 font-mono-num text-[11px] text-slate-300 whitespace-nowrap">
                      {g.id}
                      {g.gameNumber != null && (
                        <span className="ml-1.5 text-amber-400">G{g.gameNumber}</span>
                      )}
                    </td>
                    <td className="py-2 px-2 font-mono-num text-[11px] text-slate-400 whitespace-nowrap">
                      {g.date}
                    </td>
                    <td className="py-2 px-2 font-semibold text-white whitespace-nowrap">{away}</td>
                    <td className="py-2 px-2 text-right">
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={d.away}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [g.id]: { ...d, away: e.target.value },
                          }))
                        }
                        placeholder="—"
                        className="w-20 px-2 py-1 rounded bg-[#0D0F14] border border-white/15 text-right font-mono-num text-white focus:outline-none focus:border-orange-500"
                      />
                    </td>
                    <td className="py-2 px-2 text-center text-slate-500">@</td>
                    <td className="py-2 px-2">
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={d.home}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [g.id]: { ...d, home: e.target.value },
                          }))
                        }
                        placeholder="—"
                        className="w-20 px-2 py-1 rounded bg-[#0D0F14] border border-white/15 text-right font-mono-num text-white focus:outline-none focus:border-orange-500"
                      />
                    </td>
                    <td className="py-2 pl-2 font-semibold text-white whitespace-nowrap">{home}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </form>
  );
};

