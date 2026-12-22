import React, { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLeague } from '../context/LeagueContext';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { EmptyState } from '../components/UIPrimitives';
import { fmtPct, fmtStat, isAllRookieAward } from '../lib/formatters';
import { mergePlayoffStatsWithBoxScores } from '../lib/playoffStats';

const SERIES_COLORS = ['#F97316', '#38BDF8', '#10B981', '#A78BFA'];

export const ComparePage: React.FC = () => {
  const {
    players,
    teams,
    seasonStats,
    playoffStats,
    playerGameStats,
    games,
    careerAverages,
    accolades,
    seasons,
    selectedSeasonId,
    currentSeason,
    playerById,
    teamById,
  } = useLeague();

  const defaultSelected = useMemo(() => {
    const ppgByPlayer = new Map<string, number>();
    for (const c of careerAverages) {
      if (c.ppg != null) ppgByPlayer.set(c.playerId, c.ppg);
    }
    return [...players]
      .sort((a, b) => (ppgByPlayer.get(b.id) ?? -1) - (ppgByPlayer.get(a.id) ?? -1) || a.name.localeCompare(b.name))
      .slice(0, 2)
      .map((p) => p.id);
  }, [players, careerAverages]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const activeIds = selectedIds.length > 0 ? selectedIds : defaultSelected;

  const [scope, setScope] = useState<'career' | 'regular' | 'playoffs'>('career');
  const [seasonPick, setSeasonPick] = useState<string>('');
  const [addSearch, setAddSearch] = useState('');

  const activeSeasonId =
    seasonPick || (selectedSeasonId === 'all' ? currentSeason?.id || seasons[seasons.length - 1]?.id || '' : selectedSeasonId);

  const selectedPlayers = useMemo(
    () => activeIds.map((id) => playerById.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [activeIds, playerById]
  );

  const addCandidates = useMemo(() => {
    const q = addSearch.trim().toLowerCase();
    return players
      .filter((p) => !activeIds.includes(p.id) && (!q || p.name.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [players, activeIds, addSearch]);

  const comparisonRows = useMemo(() => {
    const cleanPlayoffs = mergePlayoffStatsWithBoxScores({
      playoffStats,
      seasonStats,
      playerGameStats,
      games,
      seasons,
      teams,
    });
    return selectedPlayers.map((p, idx) => {
      const career = careerAverages.find((c) => c.playerId === p.id);
      const reg = seasonStats.find((s) => s.playerId === p.id && s.seasonId === activeSeasonId);
      const po = cleanPlayoffs.find((s) => s.playerId === p.id && s.seasonId === activeSeasonId);
      const stat = scope === 'career' ? career : scope === 'regular' ? reg : po;
      const pAcc = accolades.filter((a) => a.playerId === p.id && !isAllRookieAward(a.award));
      const champs = pAcc.filter((a) => a.award.toLowerCase().includes('champion')).length;
      const team = p.currentTeamId ? teamById.get(p.currentTeamId) : undefined;
      return {
        player: p,
        team,
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
        stat,
        awardsCount: pAcc.length,
        championships: champs,
        seasonsHistory: seasonStats
          .filter((s) => s.playerId === p.id)
          .sort((a, b) => a.seasonNumber - b.seasonNumber),
      };
    });
  }, [
    selectedPlayers,
    careerAverages,
    seasonStats,
    playoffStats,
    playerGameStats,
    games,
    seasons,
    teams,
    accolades,
    scope,
    activeSeasonId,
    teamById,
  ]);

  const chartData = useMemo(() => {
    const metrics = [
      { key: 'ppg', label: 'PPG' },
      { key: 'rpg', label: 'RPG' },
      { key: 'apg', label: 'APG' },
      { key: 'spg', label: 'SPG' },
      { key: 'bpg', label: 'BPG' },
    ] as const;

    return metrics.map((m) => {
      const row: Record<string, string | number> = { metric: m.label };
      for (const item of comparisonRows) {
        row[item.player.name] = Number((item.stat?.[m.key] ?? 0).toFixed(1));
      }
      return row;
    });
  }, [comparisonRows]);

  const shootingChartData = useMemo(() => {
    const metrics = [
      { key: 'fgPct', label: 'FG%' },
      { key: 'threePct', label: '3P%' },
      { key: 'ftPct', label: 'FT%' },
    ] as const;

    return metrics.map((m) => {
      const row: Record<string, string | number> = { metric: m.label };
      for (const item of comparisonRows) {
        row[item.player.name] = Number((item.stat?.[m.key] ?? 0).toFixed(1));
      }
      return row;
    });
  }, [comparisonRows]);

  if (players.length === 0) {
    return (
      <EmptyState
        title="No Players Available to Compare"
        description="Import your Excel workbook in the Admin Dashboard to enable side-by-side player comparisons."
      />
    );
  }

  const statRows: { label: string; getValue: (r: typeof comparisonRows[number]) => number | null | undefined; fmt: (v: number | null | undefined) => string }[] = [
    { label: 'PPG', getValue: (r) => r.stat?.ppg, fmt: (v) => fmtStat(v) },
    { label: 'RPG', getValue: (r) => r.stat?.rpg, fmt: (v) => fmtStat(v) },
    { label: 'ORPG', getValue: (r) => r.stat?.orpg, fmt: (v) => fmtStat(v) },
    { label: 'APG', getValue: (r) => r.stat?.apg, fmt: (v) => fmtStat(v) },
    { label: 'SPG', getValue: (r) => r.stat?.spg, fmt: (v) => fmtStat(v) },
    { label: 'BPG', getValue: (r) => r.stat?.bpg, fmt: (v) => fmtStat(v) },
    { label: 'TOPG', getValue: (r) => r.stat?.topg, fmt: (v) => fmtStat(v) },
    { label: 'MPG', getValue: (r) => r.stat?.mpg, fmt: (v) => fmtStat(v) },
    { label: 'FG%', getValue: (r) => r.stat?.fgPct, fmt: (v) => fmtPct(v) },
    { label: '3P%', getValue: (r) => r.stat?.threePct, fmt: (v) => fmtPct(v) },
    { label: 'FT%', getValue: (r) => r.stat?.ftPct, fmt: (v) => fmtPct(v) },
    { label: 'Accolades', getValue: (r) => r.awardsCount, fmt: (v) => String(v ?? 0) },
    { label: 'Championships', getValue: (r) => r.championships, fmt: (v) => String(v ?? 0) },
  ];

  return (
    <div className="space-y-6">
      {/* Controls & Selected Players */}
      <div className="bg-[#12151C] border border-white/8 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#0D0F14] border border-white/10 rounded-lg">
            {(
              [
                { id: 'career', label: 'Career Averages' },
                { id: 'regular', label: 'Regular Season' },
                { id: 'playoffs', label: 'Playoffs' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  scope === tab.id ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {scope !== 'career' && seasons.length > 0 && (
            <select
              aria-label="Comparison season"
              value={activeSeasonId}
              onChange={(e) => setSeasonPick(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-xs text-slate-200"
            >
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {comparisonRows.map((item) => (
            <div
              key={item.player.id}
              className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10"
            >
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <PlayerAvatar player={item.player} team={item.team} size="sm" />
              <div className="text-xs">
                <div className="font-semibold text-white">{item.player.name}</div>
                <div className="text-slate-400">{item.team?.code || 'FA'} · {item.player.primaryPos || '—'}</div>
              </div>
              {comparisonRows.length > 1 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds(activeIds.filter((id) => id !== item.player.id))}
                  className="p-1 text-slate-500 hover:text-white"
                  aria-label={`Remove ${item.player.name}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}

          {activeIds.length < 4 && (
            <div className="relative">
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0D0F14] border border-dashed border-white/20">
                <Plus className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  value={addSearch}
                  onChange={(e) => setAddSearch(e.target.value)}
                  placeholder="Add player (up to 4)..."
                  className="bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none w-40"
                />
              </div>
              {addSearch.trim() && addCandidates.length > 0 && (
                <div className="absolute left-0 top-full mt-1 w-64 bg-[#171B24] border border-white/15 rounded-lg shadow-xl z-20 divide-y divide-white/5">
                  {addCandidates.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => {
                        setSelectedIds([...activeIds, cand.id]);
                        setAddSearch('');
                      }}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-white/5 flex items-center justify-between"
                    >
                      <span className="text-slate-100 font-medium">{cand.name}</span>
                      <span className="text-slate-400">{cand.primaryPos || '—'}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#12151C] border border-white/8 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-200 mb-3">Per-Game Production Comparison</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2430" />
                <XAxis dataKey="metric" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#12151C', borderColor: 'rgba(255,255,255,0.1)', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {comparisonRows.map((item) => (
                  <Bar key={item.player.id} dataKey={item.player.name} fill={item.color} radius={[4, 4, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#12151C] border border-white/8 rounded-xl p-4">
          <div className="text-xs font-semibold text-slate-200 mb-3">Shooting Efficiency Comparison</div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={shootingChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1E2430" />
                <XAxis dataKey="metric" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: '#12151C', borderColor: 'rgba(255,255,255,0.1)', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {comparisonRows.map((item) => (
                  <Bar key={item.player.id} dataKey={item.player.name} fill={item.color} radius={[4, 4, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Side-by-side Table */}
      <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
          Head-to-Head Statistical Breakdown
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/8 text-slate-400">
                <th className="py-2.5 pl-4 pr-2 text-left font-medium">Category</th>
                {comparisonRows.map((item) => (
                  <th key={item.player.id} className="py-2.5 px-3 text-right font-semibold text-white">
                    {item.player.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono-num">
              {statRows.map((row) => {
                const vals = comparisonRows.map((r) => row.getValue(r));
                const validNums = vals.filter((v): v is number => v != null);
                const bestVal =
                  validNums.length > 0
                    ? row.label === 'TOPG'
                      ? Math.min(...validNums)
                      : Math.max(...validNums)
                    : null;
                return (
                  <tr key={row.label} className="hover:bg-white/5">
                    <td className="py-2.5 pl-4 pr-2 font-sans text-slate-300">{row.label}</td>
                    {comparisonRows.map((item) => {
                      const val = row.getValue(item);
                      const isBest = val != null && bestVal != null && val === bestVal && validNums.length > 1;
                      return (
                        <td
                          key={item.player.id}
                          className={`py-2.5 px-3 text-right ${
                            isBest ? 'font-bold text-orange-400' : 'text-slate-200'
                          }`}
                        >
                          {row.fmt(val)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Season-by-season Progression */}
      <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
          Season-by-Season History
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-white/8">
          {comparisonRows.map((item) => (
            <div key={item.player.id} className="p-4 space-y-2">
              <div className="text-xs font-semibold text-white">{item.player.name}</div>
              {item.seasonsHistory.length === 0 ? (
                <div className="text-xs text-slate-500">No regular-season lines recorded.</div>
              ) : (
                <table className="w-full text-[11px] font-mono-num">
                  <thead>
                    <tr className="text-slate-400 border-b border-white/8 font-sans">
                      <th className="py-1.5 text-left">Season</th>
                      <th className="py-1.5 text-left">Team</th>
                      <th className="py-1.5 text-right">PPG</th>
                      <th className="py-1.5 text-right">RPG</th>
                      <th className="py-1.5 text-right">APG</th>
                      <th className="py-1.5 text-right">FG%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {item.seasonsHistory.map((s) => (
                      <tr key={s.id}>
                        <td className="py-1.5 font-sans text-slate-200">{s.seasonLabel || `S${s.seasonNumber}`}</td>
                        <td className="py-1.5 font-sans text-slate-400">{s.teamCode || s.teamName}</td>
                        <td className="py-1.5 text-right text-white">{fmtStat(s.ppg)}</td>
                        <td className="py-1.5 text-right text-slate-300">{fmtStat(s.rpg)}</td>
                        <td className="py-1.5 text-right text-slate-300">{fmtStat(s.apg)}</td>
                        <td className="py-1.5 text-right text-slate-300">{fmtPct(s.fgPct)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
