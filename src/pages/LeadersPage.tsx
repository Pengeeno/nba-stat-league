import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { TeamLogo } from '../components/TeamLogo';
import { EmptyState } from '../components/UIPrimitives';
import { calcAstToRatio, fmtAstToRatio, fmtInt, fmtPct, fmtStat } from '../lib/formatters';
import { mergePlayoffStatsWithBoxScores } from '../lib/playoffStats';

type ScopeMode = 'regular' | 'playoffs' | 'career';
type SortKey =
  | 'ppg'
  | 'rpg'
  | 'orpg'
  | 'apg'
  | 'spg'
  | 'bpg'
  | 'topg'
  | 'mpg'
  | 'fgPct'
  | 'threePct'
  | 'ftPct'
  | 'astTo'
  | 'totalPts'
  | 'totalReb'
  | 'totalAst';

interface LeaderRow {
  id: string;
  playerId: string;
  playerName: string;
  teamId?: string | null;
  teamCode?: string | null;
  seasonId?: string | null;
  seasonLabel?: string | null;
  pos?: string | null;
  gp?: number | null;
  mpg?: number | null;
  ppg?: number | null;
  orpg?: number | null;
  rpg?: number | null;
  apg?: number | null;
  spg?: number | null;
  bpg?: number | null;
  topg?: number | null;
  fgPct?: number | null;
  threePct?: number | null;
  ftPct?: number | null;
  astTo: number | null;
  totalPts?: number | null;
  totalReb?: number | null;
  totalAst?: number | null;
}

export const LeadersPage: React.FC = () => {
  const {
    seasonStats,
    playoffStats,
    playerGameStats,
    games,
    seasons,
    careerAverages,
    players,
    teams,
    selectedSeasonId,
    currentSeason,
    teamById,
    playerById,
    navigate,
  } = useLeague();

  const [mode, setMode] = useState<ScopeMode>('regular');
  const [teamFilter, setTeamFilter] = useState('all');
  const [posFilter, setPosFilter] = useState('all');
  const [confFilter, setConfFilter] = useState<'all' | 'East' | 'West'>('all');
  const [sortKey, setSortKey] = useState<SortKey>('ppg');
  const [sortDesc, setSortDesc] = useState(true);

  const activeSeasonId =
    selectedSeasonId === 'all' ? '' : selectedSeasonId || currentSeason?.id || '';

  const rows: LeaderRow[] = useMemo(() => {
    if (mode === 'career') {
      return careerAverages.map((c) => {
        const p = playerById.get(c.playerId);
        const tId = c.currentTeamId || p?.currentTeamId || null;
        const team = tId ? teamById.get(tId) : undefined;
        return {
          id: c.id,
          playerId: c.playerId,
          playerName: c.playerName,
          teamId: tId,
          teamCode: team?.code || c.currentTeamName || null,
          seasonId: null,
          seasonLabel: 'Career',
          pos: p?.primaryPos || null,
          gp: null,
          mpg: c.mpg,
          ppg: c.ppg,
          orpg: c.orpg,
          rpg: c.rpg,
          apg: c.apg,
          spg: c.spg,
          bpg: c.bpg,
          topg: c.topg,
          fgPct: c.fgPct,
          threePct: c.threePct,
          ftPct: c.ftPct,
          astTo: calcAstToRatio(c.apg, c.topg),
          totalPts: null,
          totalReb: null,
          totalAst: null,
        };
      });
    }

    const source =
      mode === 'regular'
        ? seasonStats
        : mergePlayoffStatsWithBoxScores({
            playoffStats,
            seasonStats,
            playerGameStats,
            games,
            seasons,
            teams,
          });
    return source
      .filter((s) => !activeSeasonId || s.seasonId === activeSeasonId)
      .map((s) => {
        const p = playerById.get(s.playerId);
        return {
          id: s.id,
          playerId: s.playerId,
          playerName: s.playerName,
          teamId: s.teamId,
          teamCode: s.teamCode || teamById.get(s.teamId)?.code || null,
          seasonId: s.seasonId,
          seasonLabel: s.seasonLabel || `S${s.seasonNumber}`,
          pos: p?.primaryPos || null,
          gp: mode === 'regular' ? (s.gp ?? 82) : (s.gp ?? null),
          mpg: s.mpg ?? null,
          ppg: s.ppg ?? null,
          orpg: s.orpg ?? null,
          rpg: s.rpg ?? null,
          apg: s.apg ?? null,
          spg: s.spg ?? null,
          bpg: s.bpg ?? null,
          topg: s.topg ?? null,
          fgPct: s.fgPct ?? null,
          threePct: s.threePct ?? null,
          ftPct: s.ftPct ?? null,
          astTo: calcAstToRatio(s.apg, s.topg),
          // Only surface exact totals when recorded; never multiply rounded per-game averages
          totalPts: s.totalPts ?? null,
          totalReb: s.totalReb ?? null,
          totalAst: s.totalAst ?? null,
        };
      });
  }, [
    mode,
    seasonStats,
    playoffStats,
    playerGameStats,
    games,
    seasons,
    teams,
    careerAverages,
    activeSeasonId,
    playerById,
    teamById,
  ]);

  const filteredAndSorted = useMemo(() => {
    return rows
      .filter((r) => {
        if (teamFilter !== 'all' && r.teamId !== teamFilter) return false;
        const p = playerById.get(r.playerId);
        if (posFilter !== 'all' && p?.primaryPos !== posFilter && p?.secondaryPos !== posFilter) return false;
        if (confFilter !== 'all') {
          const team = r.teamId ? teamById.get(r.teamId) : undefined;
          if (team?.conference !== confFilter) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const va = a[sortKey];
        const vb = b[sortKey];
        if (va == null && vb == null) return a.playerName.localeCompare(b.playerName);
        if (va == null) return 1;
        if (vb == null) return -1;
        return sortDesc ? vb - va : va - vb;
      });
  }, [rows, teamFilter, posFilter, confFilter, sortKey, sortDesc, playerById, teamById]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortDesc(key !== 'topg');
    }
  };

  const columns: { key: SortKey; label: string; format: (r: LeaderRow) => string }[] = [
    { key: 'mpg', label: 'MPG', format: (r) => fmtStat(r.mpg) },
    { key: 'ppg', label: 'PPG', format: (r) => fmtStat(r.ppg) },
    { key: 'orpg', label: 'ORPG', format: (r) => fmtStat(r.orpg) },
    { key: 'rpg', label: 'RPG', format: (r) => fmtStat(r.rpg) },
    { key: 'apg', label: 'APG', format: (r) => fmtStat(r.apg) },
    { key: 'spg', label: 'SPG', format: (r) => fmtStat(r.spg) },
    { key: 'bpg', label: 'BPG', format: (r) => fmtStat(r.bpg) },
    { key: 'topg', label: 'TOPG', format: (r) => fmtStat(r.topg) },
    { key: 'astTo', label: 'AST/TO', format: (r) => fmtAstToRatio(r.apg, r.topg) },
    { key: 'fgPct', label: 'FG%', format: (r) => fmtPct(r.fgPct) },
    { key: 'threePct', label: '3P%', format: (r) => fmtPct(r.threePct) },
    { key: 'ftPct', label: 'FT%', format: (r) => fmtPct(r.ftPct) },
    { key: 'totalPts', label: 'TOT PTS', format: (r) => fmtInt(r.totalPts) },
    { key: 'totalReb', label: 'TOT REB', format: (r) => fmtInt(r.totalReb) },
    { key: 'totalAst', label: 'TOT AST', format: (r) => fmtInt(r.totalAst) },
  ];

  if (players.length === 0 && seasonStats.length === 0) {
    return (
      <EmptyState
        title="No Statistical Leaderboards Yet"
        description="Import your Excel workbook in the Admin Dashboard to view regular-season and career statistical leaderboards."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-[#12151C] border border-white/8 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#0D0F14] border border-white/10 rounded-lg">
          {(
            [
              { id: 'regular', label: 'Regular Season' },
              { id: 'playoffs', label: 'Playoffs' },
              { id: 'career', label: 'Career' },
            ] as { id: ScopeMode; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                mode === m.id ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter conference"
            value={confFilter}
            onChange={(e) => setConfFilter(e.target.value as typeof confFilter)}
            className="px-3 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-xs text-slate-200 focus:outline-none"
          >
            <option value="all">All Conferences</option>
            <option value="East">Eastern</option>
            <option value="West">Western</option>
          </select>

          <select
            aria-label="Filter team"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-xs text-slate-200 focus:outline-none"
          >
            <option value="all">All Teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter position"
            value={posFilter}
            onChange={(e) => setPosFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#0D0F14] border border-white/10 text-xs text-slate-200 focus:outline-none"
          >
            <option value="all">All Positions</option>
            {['PG', 'SG', 'SF', 'PF', 'C'].map((pos) => (
              <option key={pos} value={pos}>
                {pos}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between text-xs text-slate-400">
          <span>{filteredAndSorted.length} qualified lines · Click any column header to sort</span>
          <span className="text-[11px] text-slate-500">Totals shown only when exact box-score totals exist</span>
        </div>

        {filteredAndSorted.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No {mode === 'playoffs' ? 'playoff' : mode} statistics match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/8 text-slate-400">
                  <th className="py-2.5 pl-4 pr-2 text-left font-medium">#</th>
                  <th className="py-2.5 px-2 text-left font-medium">Player</th>
                  <th className="py-2.5 px-2 text-left font-medium">Team</th>
                  {selectedSeasonId === 'all' && mode !== 'career' && (
                    <th className="py-2.5 px-2 text-left font-medium">Season</th>
                  )}
                  <th className="py-2.5 px-2 text-right font-medium">GP</th>
                  {columns.map((col) => {
                    const active = sortKey === col.key;
                    return (
                      <th key={col.key} className="py-2.5 px-2 text-right font-medium whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleSort(col.key)}
                          className={`inline-flex items-center gap-1 hover:text-white transition-colors ${
                            active ? 'text-orange-400 font-semibold' : ''
                          }`}
                        >
                          <span>{col.label}</span>
                          {active && (sortDesc ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredAndSorted.map((row, idx) => {
                  const p = playerById.get(row.playerId);
                  const t = row.teamId ? teamById.get(row.teamId) : undefined;
                  return (
                    <tr
                      key={row.id}
                      onClick={() =>
                        navigate({
                          page: 'players',
                          playerId: row.playerId,
                          tab: mode === 'playoffs' ? 'playoffs' : mode === 'career' ? 'career' : 'regular',
                        })
                      }
                      className="hover:bg-white/5 cursor-pointer transition-colors"
                    >
                      <td className="py-2 pl-4 pr-2 font-mono-num text-slate-500">{idx + 1}</td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-2">
                          <PlayerAvatar player={p} name={row.playerName} team={t} size="sm" />
                          <span className="font-medium text-slate-100 whitespace-nowrap hover:text-orange-400 transition-colors">
                            {row.playerName}
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        {row.teamId ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate({
                                page: 'teams',
                                teamId: row.teamId!,
                                seasonId: row.seasonId || activeSeasonId || undefined,
                              });
                            }}
                            className="flex items-center gap-1.5 text-slate-300 hover:text-orange-400 transition-colors whitespace-nowrap"
                          >
                            {t && <TeamLogo team={t} code={row.teamCode || undefined} size="xs" />}
                            <span>{t?.code || row.teamCode || '—'}</span>
                          </button>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                      {selectedSeasonId === 'all' && mode !== 'career' && (
                        <td className="py-2 px-2 whitespace-nowrap">
                          {row.seasonId ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate({
                                  page: mode === 'playoffs' ? 'playoffs' : 'standings',
                                  seasonId: row.seasonId!,
                                });
                              }}
                              className="text-slate-400 hover:text-orange-400 transition-colors"
                            >
                              {row.seasonLabel}
                            </button>
                          ) : (
                            <span className="text-slate-400">{row.seasonLabel}</span>
                          )}
                        </td>
                      )}
                      <td className="py-2 px-2 text-right font-mono-num text-slate-400">{fmtInt(row.gp)}</td>
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`py-2 px-2 text-right font-mono-num whitespace-nowrap ${
                            sortKey === col.key ? 'font-semibold text-white' : 'text-slate-300'
                          }`}
                        >
                          {col.format(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
