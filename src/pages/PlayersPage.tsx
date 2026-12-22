import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLeague } from '../context/LeagueContext';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { TeamLogo } from '../components/TeamLogo';
import { EmptyState } from '../components/UIPrimitives';
import { slugifyId } from '../data/franchises';
import { fmtInt, fmtPct, fmtStat, isAllRookieAward } from '../lib/formatters';
import { mergePlayoffStatsWithBoxScores } from '../lib/playoffStats';

import type { PlayerProfileTab } from '../types/league';

export const PlayersPage: React.FC<{ initialPlayerId?: string; initialTab?: PlayerProfileTab }> = ({
  initialPlayerId,
  initialTab,
}) => {
  const {
    players,
    teams,
    seasonStats,
    playoffStats,
    playoffSeries,
    games,
    careerAverages,
    playerSeasonProfiles,
    accolades,
    playerGameStats,
    transfers,
    seasons,
    selectedSeasonId,
    currentSeason,
    teamById,
    playerById,
    navigate,
  } = useLeague();

  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('all');
  const [posFilter, setPosFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'ppg' | 'rpg' | 'apg' | 'name'>('ppg');
  const [directoryScope, setDirectoryScope] = useState<'regular' | 'playoffs'>('regular');
  const [activeTab, setActiveTab] = useState<PlayerProfileTab>(initialTab || 'overview');

  useEffect(() => {
    setActiveTab(initialTab || 'overview');
  }, [initialPlayerId, initialTab]);

  const selectedPlayer = useMemo(() => {
    if (!initialPlayerId) return null;
    const direct = playerById.get(initialPlayerId);
    if (direct) return direct;

    const targetSlug = slugifyId(initialPlayerId);
    const bySlug = players.find(
      (p) => slugifyId(p.id) === targetSlug || slugifyId(p.name) === targetSlug
    );
    if (bySlug) return bySlug;

    const accMatch = accolades.find((a) => a.playerId === initialPlayerId);
    const statMatch =
      seasonStats.find((s) => s.playerId === initialPlayerId) ||
      playoffStats.find((s) => s.playerId === initialPlayerId);
    const careerMatch = careerAverages.find((c) => c.playerId === initialPlayerId);
    const candidateName = accMatch?.playerName || statMatch?.playerName || careerMatch?.playerName;

    if (candidateName) {
      const nameSlug = slugifyId(candidateName);
      const byName = players.find((p) => slugifyId(p.name) === nameSlug);
      if (byName) return byName;
    }

    if (accMatch || statMatch || careerMatch) {
      return {
        id: initialPlayerId,
        name: candidateName || initialPlayerId,
        currentTeamId: accMatch?.teamId ?? statMatch?.teamId ?? careerMatch?.currentTeamId ?? null,
        isActive: true,
      };
    }

    return null;
  }, [initialPlayerId, playerById, players, accolades, seasonStats, playoffStats, careerAverages]);

  const activeSeasonId =
    selectedSeasonId === 'all' ? currentSeason?.id || '' : selectedSeasonId;

  const mergedPlayoffStats = useMemo(
    () =>
      mergePlayoffStatsWithBoxScores({
        playoffStats,
        seasonStats,
        playerGameStats,
        games,
        seasons,
        teams,
      }),
    [playoffStats, seasonStats, playerGameStats, games, seasons, teams]
  );

  const latestStatsByPlayer = useMemo(() => {
    const map = new Map<string, typeof seasonStats[number]>();
    for (const st of seasonStats) {
      if (activeSeasonId && st.seasonId !== activeSeasonId) continue;
      map.set(st.playerId, st);
    }
    return map;
  }, [seasonStats, activeSeasonId]);

  const latestPlayoffStatsByPlayer = useMemo(() => {
    const map = new Map<string, typeof seasonStats[number]>();
    for (const st of mergedPlayoffStats) {
      if (activeSeasonId && st.seasonId !== activeSeasonId) continue;
      map.set(st.playerId, st);
    }
    return map;
  }, [mergedPlayoffStats, activeSeasonId]);

  const careerByPlayer = useMemo(() => {
    const map = new Map<string, typeof careerAverages[number]>();
    for (const c of careerAverages) map.set(c.playerId, c);
    return map;
  }, [careerAverages]);

  const getDirectoryStat = (playerId: string) =>
    directoryScope === 'playoffs'
      ? latestPlayoffStatsByPlayer.get(playerId)
      : latestStatsByPlayer.get(playerId) ?? careerByPlayer.get(playerId);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...players]
      .filter((p) => {
        if (teamFilter !== 'all' && p.currentTeamId !== teamFilter) return false;
        if (posFilter !== 'all' && p.primaryPos !== posFilter && p.secondaryPos !== posFilter) return false;
        if (directoryScope === 'playoffs' && !latestPlayoffStatsByPlayer.has(p.id)) return false;
        if (!q) return true;
        const team = p.currentTeamId ? teamById.get(p.currentTeamId) : undefined;
        return (
          p.name.toLowerCase().includes(q) ||
          (team?.name || '').toLowerCase().includes(q) ||
          (team?.code || '').toLowerCase().includes(q) ||
          (p.from || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        const sa =
          directoryScope === 'playoffs'
            ? latestPlayoffStatsByPlayer.get(a.id)
            : latestStatsByPlayer.get(a.id) ?? careerByPlayer.get(a.id);
        const sb =
          directoryScope === 'playoffs'
            ? latestPlayoffStatsByPlayer.get(b.id)
            : latestStatsByPlayer.get(b.id) ?? careerByPlayer.get(b.id);
        return (sb?.[sortBy] ?? -1) - (sa?.[sortBy] ?? -1);
      });
  }, [
    players,
    search,
    teamFilter,
    posFilter,
    sortBy,
    directoryScope,
    teamById,
    latestStatsByPlayer,
    latestPlayoffStatsByPlayer,
    careerByPlayer,
  ]);

  if (selectedPlayer) {
    const selectedNameSlug = slugifyId(selectedPlayer.name);
    const matchesSelectedPlayer = (pid: string, pName?: string | null) =>
      pid === selectedPlayer.id ||
      (initialPlayerId ? pid === initialPlayerId : false) ||
      (pName ? slugifyId(pName) === selectedNameSlug : false);

    const currentTeam = selectedPlayer.currentTeamId ? teamById.get(selectedPlayer.currentTeamId) : undefined;
    const pRegularStats = seasonStats
      .filter((s) => matchesSelectedPlayer(s.playerId, s.playerName))
      .sort((a, b) => a.seasonNumber - b.seasonNumber);
    const pPlayoffStats = mergedPlayoffStats
      .filter((s) => matchesSelectedPlayer(s.playerId, s.playerName))
      .sort((a, b) => a.seasonNumber - b.seasonNumber);
    const pCareer =
      careerByPlayer.get(selectedPlayer.id) ??
      careerAverages.find((c) => matchesSelectedPlayer(c.playerId, c.playerName));
    const pSnapshots = playerSeasonProfiles
      .filter((sp) => matchesSelectedPlayer(sp.playerId, sp.playerName))
      .sort((a, b) => (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0));
    const pAccolades = accolades
      .filter((a) => matchesSelectedPlayer(a.playerId, a.playerName) && !isAllRookieAward(a.award))
      .sort((a, b) => (b.seasonNumber ?? 0) - (a.seasonNumber ?? 0));
    const pGames = playerGameStats
      .filter((g) => matchesSelectedPlayer(g.playerId, g.playerName))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const pPlayoffGames = pGames.filter((g) => {
      const fullGame = games.find((gm) => gm.id === g.gameId);
      return g.gameType === 'playoff' || fullGame?.gameType === 'playoff' || Boolean(fullGame?.seriesId);
    });
    const findSeriesIdForGame = (fullGame: (typeof games)[number] | undefined): string | null => {
      if (!fullGame) return null;
      if (fullGame.seriesId) return fullGame.seriesId;
      const match = playoffSeries.find(
        (ps) =>
          ps.seasonId === fullGame.seasonId &&
          ((ps.higherSeedTeamId === fullGame.homeTeamId && ps.lowerSeedTeamId === fullGame.awayTeamId) ||
            (ps.higherSeedTeamId === fullGame.awayTeamId && ps.lowerSeedTeamId === fullGame.homeTeamId))
      );
      return match?.id ?? null;
    };
    const pTransfers = transfers.filter((t) => matchesSelectedPlayer(t.playerId, t.playerName));

    // Match player's teams by season to show every playoff series appearance
    const teamIdsBySeason = new Map<string, Set<string>>();
    const registerTeamSeason = (seasonId: string, teamId?: string | null) => {
      if (!seasonId || !teamId) return;
      if (!teamIdsBySeason.has(seasonId)) teamIdsBySeason.set(seasonId, new Set());
      teamIdsBySeason.get(seasonId)!.add(teamId);
    };
    for (const sp of pSnapshots) registerTeamSeason(sp.seasonId, sp.teamId);
    for (const st of pRegularStats) registerTeamSeason(st.seasonId, st.teamId);
    for (const st of pPlayoffStats) registerTeamSeason(st.seasonId, st.teamId);
    for (const g of pPlayoffGames) registerTeamSeason(g.seasonId, g.teamId);
    if (teamIdsBySeason.size === 0 && selectedPlayer.currentTeamId) {
      for (const ps of playoffSeries) {
        if (
          ps.higherSeedTeamId === selectedPlayer.currentTeamId ||
          ps.lowerSeedTeamId === selectedPlayer.currentTeamId
        ) {
          registerTeamSeason(ps.seasonId, selectedPlayer.currentTeamId);
        }
      }
    }
    const pPlayoffSeries = playoffSeries
      .filter((ps) => {
        const sTeams = teamIdsBySeason.get(ps.seasonId);
        if (!sTeams) return false;
        return Boolean(
          (ps.higherSeedTeamId && sTeams.has(ps.higherSeedTeamId)) ||
            (ps.lowerSeedTeamId && sTeams.has(ps.lowerSeedTeamId))
        );
      })
      .sort((a, b) => b.seasonId.localeCompare(a.seasonId) || b.round - a.round);

    // Career Accolade counts grouped by award
    const accoladeCounts = new Map<string, number>();
    for (const acc of pAccolades) {
      accoladeCounts.set(acc.award, (accoladeCounts.get(acc.award) || 0) + 1);
    }

    const chartData = pRegularStats.map((s) => ({
      season: s.seasonLabel || `S${s.seasonNumber}`,
      PPG: s.ppg ?? 0,
      RPG: s.rpg ?? 0,
      APG: s.apg ?? 0,
      SPG: s.spg ?? 0,
      BPG: s.bpg ?? 0,
      'FG%': s.fgPct ?? 0,
      '3P%': s.threePct ?? 0,
      'FT%': s.ftPct ?? 0,
    }));

    const seasonHighs = {
      ppg: pRegularStats.reduce<number | null>((m, s) => (s.ppg != null && (m == null || s.ppg > m) ? s.ppg : m), null),
      rpg: pRegularStats.reduce<number | null>((m, s) => (s.rpg != null && (m == null || s.rpg > m) ? s.rpg : m), null),
      apg: pRegularStats.reduce<number | null>((m, s) => (s.apg != null && (m == null || s.apg > m) ? s.apg : m), null),
      spg: pRegularStats.reduce<number | null>((m, s) => (s.spg != null && (m == null || s.spg > m) ? s.spg : m), null),
      bpg: pRegularStats.reduce<number | null>((m, s) => (s.bpg != null && (m == null || s.bpg > m) ? s.bpg : m), null),
      fgPct: pRegularStats.reduce<number | null>((m, s) => (s.fgPct != null && (m == null || s.fgPct > m) ? s.fgPct : m), null),
    };

    const gameHighs = pGames.length > 0
      ? {
          pts: Math.max(...pGames.map((g) => g.pts)),
          reb: Math.max(...pGames.map((g) => g.reb)),
          ast: Math.max(...pGames.map((g) => g.ast)),
          stl: Math.max(...pGames.map((g) => g.stl ?? 0)),
          blk: Math.max(...pGames.map((g) => g.blk ?? 0)),
        }
      : null;

    return (
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigate({ page: 'players' })}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Player Directory
        </button>

        {/* Player Header */}
        <section className="bg-[#12151C] border border-white/8 rounded-xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-5 min-w-0">
              <PlayerAvatar player={selectedPlayer} team={currentTeam} size="xl" />
              <div className="min-w-0 space-y-1.5">
                <div className="flex items-center gap-2.5 flex-wrap text-xs text-slate-400">
                  {currentTeam ? (
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'teams', teamId: currentTeam.id })}
                      className="inline-flex items-center gap-2 hover:text-orange-400 transition-colors"
                    >
                      <TeamLogo team={currentTeam} size="sm" />
                      <span className="font-medium text-slate-200 hover:text-orange-400">
                        {currentTeam.name}
                      </span>
                    </button>
                  ) : (
                    <span>Free Agent</span>
                  )}
                  {selectedPlayer.jerseyNumber && <span>· #{selectedPlayer.jerseyNumber}</span>}
                  {[selectedPlayer.primaryPos, selectedPlayer.secondaryPos].filter(Boolean).length > 0 && (
                    <span>
                      · {[selectedPlayer.primaryPos, selectedPlayer.secondaryPos].filter(Boolean).join(' / ')}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-3xl lg:text-4xl font-bold text-white tracking-tight truncate">
                  {selectedPlayer.name}
                </h2>
                <div className="text-xs text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                  <span>Age: {selectedPlayer.age ?? '—'}</span>
                  <span>Height: {selectedPlayer.height || '—'}</span>
                  <span>Weight: {selectedPlayer.weightLb != null ? `${selectedPlayer.weightLb} lb` : '—'}</span>
                  <span>From: {selectedPlayer.from || '—'}</span>
                  <span>Experience: {selectedPlayer.yearsPro != null ? `${selectedPlayer.yearsPro} yrs` : '—'}</span>
                  <span>Draft: {selectedPlayer.draft || '—'}</span>
                  <span>Personality: {selectedPlayer.personality || '—'}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-6 shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-white/8">
              <div className="text-center">
                <div className="text-[11px] text-slate-400">Career PPG</div>
                <div className="font-display text-3xl font-bold text-white font-mono-num">
                  {fmtStat(pCareer?.ppg)}
                </div>
              </div>
              <div className="text-center">
                <div className="text-[11px] text-slate-400">Honors</div>
                <div className="font-display text-3xl font-bold text-white font-mono-num">
                  {pAccolades.length}
                </div>
              </div>
            </div>
          </div>

          {accoladeCounts.size > 0 && (
            <div className="mt-4 pt-4 border-t border-white/8 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
              {Array.from(accoladeCounts.entries()).map(([award, count]) => (
                <button
                  key={award}
                  type="button"
                  onClick={() => setActiveTab('awards')}
                  className="hover:text-orange-400 transition-colors text-left"
                >
                  {count > 1 ? `${count}× ` : ''}{award}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-1 bg-[#12151C] border border-white/8 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'overview', label: 'Overview' },
              { id: 'regular', label: 'Regular Season' },
              { id: 'playoffs', label: 'Playoffs' },
              { id: 'career', label: 'Career History' },
              { id: 'awards', label: 'Awards & Honors' },
              { id: 'gamelogs', label: 'Game Logs' },
              { id: 'highs', label: 'Career Highs' },
            ] as { id: PlayerProfileTab; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
                Official Career Averages
              </div>
              {!pCareer ? (
                <div className="p-6 text-xs text-slate-500">Career averages not yet supplied for this player.</div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-11 divide-x divide-white/5 text-center">
                  {[
                    { k: 'PPG', v: fmtStat(pCareer.ppg) },
                    { k: 'RPG', v: fmtStat(pCareer.rpg) },
                    { k: 'ORPG', v: fmtStat(pCareer.orpg) },
                    { k: 'APG', v: fmtStat(pCareer.apg) },
                    { k: 'SPG', v: fmtStat(pCareer.spg) },
                    { k: 'BPG', v: fmtStat(pCareer.bpg) },
                    { k: 'TOPG', v: fmtStat(pCareer.topg) },
                    { k: 'MPG', v: fmtStat(pCareer.mpg) },
                    { k: 'FG%', v: fmtPct(pCareer.fgPct) },
                    { k: '3P%', v: fmtPct(pCareer.threePct) },
                    { k: 'FT%', v: fmtPct(pCareer.ftPct) },
                  ].map((item) => (
                    <div key={item.k} className="p-3">
                      <div className="text-[11px] text-slate-400">{item.k}</div>
                      <div className="text-sm font-mono-num font-semibold text-white mt-0.5">{item.v}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {pRegularStats.length > 0 && (
              <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Regular Season Stats Summary</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('regular')}
                    className="text-xs text-orange-400 hover:text-orange-300"
                  >
                    Full Splits
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-white/8 text-slate-400">
                        <th className="py-2 pl-4 pr-2 text-left font-medium">Season</th>
                        <th className="py-2 px-2 text-left font-medium">Team</th>
                        <th className="py-2 px-2 text-right font-medium">GP</th>
                        <th className="py-2 px-2 text-right font-medium">MPG</th>
                        <th className="py-2 px-2 text-right font-medium">PPG</th>
                        <th className="py-2 px-2 text-right font-medium">RPG</th>
                        <th className="py-2 px-2 text-right font-medium">APG</th>
                        <th className="py-2 px-2 text-right font-medium">SPG</th>
                        <th className="py-2 px-2 text-right font-medium">BPG</th>
                        <th className="py-2 px-2 text-right font-medium">FG%</th>
                        <th className="py-2 px-2 text-right font-medium">3P%</th>
                        <th className="py-2 pl-2 pr-4 text-right font-medium">FT%</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono-num">
                      {pRegularStats.map((s) => {
                        const t = teamById.get(s.teamId);
                        return (
                          <tr key={s.id} className="hover:bg-white/5">
                            <td className="py-2 pl-4 pr-2 font-sans font-medium text-slate-100 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => navigate({ page: 'standings', seasonId: s.seasonId })}
                                className="hover:text-orange-400 transition-colors"
                              >
                                {s.seasonLabel || `Season ${s.seasonNumber}`}
                              </button>
                            </td>
                            <td className="py-2 px-2 font-sans text-slate-300">
                              <button
                                type="button"
                                onClick={() => navigate({ page: 'teams', teamId: s.teamId, seasonId: s.seasonId })}
                                className="hover:text-orange-400 transition-colors"
                              >
                                {t?.code || s.teamCode || s.teamName}
                              </button>
                            </td>
                            <td className="py-2 px-2 text-right text-slate-300">{fmtInt(s.gp ?? 82)}</td>
                            <td className="py-2 px-2 text-right text-slate-300">{fmtStat(s.mpg)}</td>
                            <td className="py-2 px-2 text-right font-semibold text-white">{fmtStat(s.ppg)}</td>
                            <td className="py-2 px-2 text-right text-slate-200">{fmtStat(s.rpg)}</td>
                            <td className="py-2 px-2 text-right text-slate-200">{fmtStat(s.apg)}</td>
                            <td className="py-2 px-2 text-right text-slate-300">{fmtStat(s.spg)}</td>
                            <td className="py-2 px-2 text-right text-slate-300">{fmtStat(s.bpg)}</td>
                            <td className="py-2 px-2 text-right text-slate-200">{fmtPct(s.fgPct)}</td>
                            <td className="py-2 px-2 text-right text-slate-300">{fmtPct(s.threePct)}</td>
                            <td className="py-2 pl-2 pr-4 text-right text-slate-300">{fmtPct(s.ftPct)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {chartData.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#12151C] border border-white/8 rounded-xl p-4">
                  <div className="text-xs font-semibold text-slate-200 mb-3">
                    Scoring, Rebounding & Playmaking Progression
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E2430" />
                        <XAxis dataKey="season" stroke="#94A3B8" fontSize={11} />
                        <YAxis stroke="#94A3B8" fontSize={11} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#12151C', borderColor: 'rgba(255,255,255,0.1)', fontSize: 12 }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line type="monotone" dataKey="PPG" stroke="#F97316" strokeWidth={2} dot={{ r: 4 }} />
                        <Line type="monotone" dataKey="RPG" stroke="#38BDF8" strokeWidth={2} dot={{ r: 4 }} />
                        <Line type="monotone" dataKey="APG" stroke="#10B981" strokeWidth={2} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-[#12151C] border border-white/8 rounded-xl p-4">
                  <div className="text-xs font-semibold text-slate-200 mb-3">
                    Defense & Shooting Efficiency Progression
                  </div>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E2430" />
                        <XAxis dataKey="season" stroke="#94A3B8" fontSize={11} />
                        <YAxis stroke="#94A3B8" fontSize={11} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#12151C', borderColor: 'rgba(255,255,255,0.1)', fontSize: 12 }}
                        />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Line type="monotone" dataKey="FG%" stroke="#F59E0B" strokeWidth={2} dot={{ r: 4 }} />
                        <Line type="monotone" dataKey="3P%" stroke="#A78BFA" strokeWidth={2} dot={{ r: 4 }} />
                        <Line type="monotone" dataKey="FT%" stroke="#34D399" strokeWidth={2} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {(activeTab === 'regular' || activeTab === 'playoffs') && (
          <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
              {activeTab === 'regular' ? 'Regular Season Statistics' : 'Playoff Statistics'}
            </div>
            {(activeTab === 'regular' ? pRegularStats : pPlayoffStats).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No {activeTab === 'regular' ? 'regular-season' : 'playoff'} statistics recorded for {selectedPlayer.name}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-white/8 text-slate-400">
                      <th className="py-2.5 pl-4 pr-2 text-left font-medium">Season</th>
                      <th className="py-2.5 px-2 text-left font-medium">Team</th>
                      <th className="py-2.5 px-2 text-right font-medium">GP</th>
                      <th className="py-2.5 px-2 text-right font-medium">GS</th>
                      <th className="py-2.5 px-2 text-right font-medium">MPG</th>
                      <th className="py-2.5 px-2 text-right font-medium">PPG</th>
                      <th className="py-2.5 px-2 text-right font-medium">ORPG</th>
                      <th className="py-2.5 px-2 text-right font-medium">RPG</th>
                      <th className="py-2.5 px-2 text-right font-medium">APG</th>
                      <th className="py-2.5 px-2 text-right font-medium">SPG</th>
                      <th className="py-2.5 px-2 text-right font-medium">BPG</th>
                      <th className="py-2.5 px-2 text-right font-medium">TOPG</th>
                      <th className="py-2.5 px-2 text-right font-medium">FG%</th>
                      <th className="py-2.5 px-2 text-right font-medium">3P%</th>
                      <th className="py-2.5 pl-2 pr-4 text-right font-medium">FT%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono-num">
                    {(activeTab === 'regular' ? pRegularStats : pPlayoffStats).map((s) => {
                      const t = teamById.get(s.teamId);
                      return (
                        <tr key={s.id} className="hover:bg-white/5">
                          <td className="py-2.5 pl-4 pr-2 font-sans font-medium text-slate-100 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() =>
                                navigate({
                                  page: activeTab === 'playoffs' ? 'playoffs' : 'standings',
                                  seasonId: s.seasonId,
                                })
                              }
                              className="hover:text-orange-400 transition-colors"
                            >
                              {s.seasonLabel || `Season ${s.seasonNumber}`}
                            </button>
                          </td>
                          <td className="py-2.5 px-2 font-sans">
                            <button
                              type="button"
                              onClick={() => navigate({ page: 'teams', teamId: s.teamId, seasonId: s.seasonId })}
                              className="inline-flex items-center gap-1.5 text-slate-200 hover:text-orange-400"
                            >
                              <TeamLogo team={t} code={s.teamCode || undefined} size="xs" />
                              <span>{t?.code || s.teamCode || s.teamName}</span>
                            </button>
                          </td>
                          <td className="py-2.5 px-2 text-right text-slate-300">
                            {fmtInt(activeTab === 'regular' ? (s.gp ?? 82) : (s.gp ?? s.gs))}
                          </td>
                          <td className="py-2.5 px-2 text-right text-slate-400">
                            {fmtInt(activeTab === 'regular' ? (s.gs ?? 82) : (s.gs ?? s.gp))}
                          </td>
                          <td className="py-2.5 px-2 text-right text-slate-300">{fmtStat(s.mpg)}</td>
                          <td className="py-2.5 px-2 text-right font-semibold text-white">{fmtStat(s.ppg)}</td>
                          <td className="py-2.5 px-2 text-right text-slate-400">{fmtStat(s.orpg)}</td>
                          <td className="py-2.5 px-2 text-right text-slate-200">{fmtStat(s.rpg)}</td>
                          <td className="py-2.5 px-2 text-right text-slate-200">{fmtStat(s.apg)}</td>
                          <td className="py-2.5 px-2 text-right text-slate-300">{fmtStat(s.spg)}</td>
                          <td className="py-2.5 px-2 text-right text-slate-300">{fmtStat(s.bpg)}</td>
                          <td className="py-2.5 px-2 text-right text-slate-400">{fmtStat(s.topg)}</td>
                          <td className="py-2.5 px-2 text-right text-slate-200">{fmtPct(s.fgPct)}</td>
                          <td className="py-2.5 px-2 text-right text-slate-300">{fmtPct(s.threePct)}</td>
                          <td className="py-2.5 pl-2 pr-4 text-right text-slate-300">{fmtPct(s.ftPct)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'playoffs' && pPlayoffSeries.length > 0 && (
          <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
              Playoff Series Appearances ({pPlayoffSeries.length})
            </div>
            <div className="divide-y divide-white/5 text-xs">
              {pPlayoffSeries.map((ps) => {
                const sTeams = teamIdsBySeason.get(ps.seasonId);
                const playerOnHigh = Boolean(ps.higherSeedTeamId && sTeams?.has(ps.higherSeedTeamId));
                const teamId = playerOnHigh ? ps.higherSeedTeamId : ps.lowerSeedTeamId;
                const oppId = playerOnHigh ? ps.lowerSeedTeamId : ps.higherSeedTeamId;
                const opp = oppId ? teamById.get(oppId) : undefined;
                const teamWins = playerOnHigh ? (ps.higherSeedWins ?? 0) : (ps.lowerSeedWins ?? 0);
                const oppWins = playerOnHigh ? (ps.lowerSeedWins ?? 0) : (ps.higherSeedWins ?? 0);
                const won = ps.winnerTeamId && teamId && ps.winnerTeamId === teamId;
                return (
                  <div
                    key={ps.id}
                    onClick={() => navigate({ page: 'playoffs', seasonId: ps.seasonId, seriesId: ps.id })}
                    className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 hover:bg-white/5 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-slate-400 font-mono-num shrink-0">{ps.seasonLabel || ps.seasonId}</span>
                      <span className="text-slate-200 font-medium truncate">{ps.roundName}</span>
                      <span className="text-slate-500">vs</span>
                      {oppId ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate({ page: 'teams', teamId: oppId, seasonId: ps.seasonId });
                          }}
                          className="inline-flex items-center gap-1.5 text-slate-200 hover:text-orange-400"
                        >
                          <TeamLogo team={opp} size="xs" />
                          <span>{opp?.code || oppId}</span>
                        </button>
                      ) : (
                        <span className="text-slate-500">TBD</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 font-mono-num shrink-0">
                      <span className={won ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                        {ps.status === 'completed' ? (won ? 'W' : 'L') : ''} {teamWins}–{oppWins}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'playoffs' && pPlayoffGames.length > 0 && (
          <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
              Playoff Game Box Scores ({pPlayoffGames.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono-num">
                <thead>
                  <tr className="border-b border-white/8 text-slate-400 font-sans">
                    <th className="py-2.5 pl-4 pr-2 text-left font-medium">Date</th>
                    <th className="py-2.5 px-2 text-left font-medium">Opp</th>
                    <th className="py-2.5 px-2 text-left font-medium">Score</th>
                    <th className="py-2.5 px-2 text-right font-medium">MIN</th>
                    <th className="py-2.5 px-2 text-right font-medium">PTS</th>
                    <th className="py-2.5 px-2 text-right font-medium">REB</th>
                    <th className="py-2.5 px-2 text-right font-medium">AST</th>
                    <th className="py-2.5 px-2 text-right font-medium">STL</th>
                    <th className="py-2.5 pl-2 pr-4 text-right font-medium">BLK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {pPlayoffGames.map((g) => {
                    const fullGame = games.find((gm) => gm.id === g.gameId);
                    const targetSeriesId = findSeriesIdForGame(fullGame);
                    const wonGame = fullGame ? fullGame.winnerTeamId === g.teamId : null;
                    return (
                      <tr key={g.id} className="hover:bg-white/5">
                        <td className="py-2 pl-4 pr-2 text-slate-300 whitespace-nowrap">
                          {fullGame?.gameNumber != null ? `G${fullGame.gameNumber} · ` : ''}
                          {g.date || fullGame?.date || '—'}
                        </td>
                        <td className="py-2 px-2 font-sans text-slate-200">
                          {g.opponentTeamId ? (
                            <button
                              type="button"
                              onClick={() => navigate({ page: 'teams', teamId: g.opponentTeamId!, seasonId: g.seasonId })}
                              className="hover:text-orange-400 transition-colors"
                            >
                              {teamById.get(g.opponentTeamId)?.code || g.opponentTeamId}
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-2 px-2 font-sans whitespace-nowrap">
                          {fullGame && targetSeriesId ? (
                            <button
                              type="button"
                              onClick={() =>
                                navigate({
                                  page: 'playoffs',
                                  seasonId: fullGame.seasonId,
                                  seriesId: targetSeriesId,
                                  gameId: fullGame.id,
                                })
                              }
                              className="text-orange-400 hover:text-orange-300 transition-colors"
                            >
                              {wonGame ? 'W' : 'L'} {fullGame.awayScore}–{fullGame.homeScore} · Video &amp; Box Score →
                            </button>
                          ) : fullGame ? (
                            <span className={wonGame ? 'text-emerald-400' : 'text-slate-300'}>
                              {wonGame ? 'W' : 'L'} {fullGame.awayScore}–{fullGame.homeScore}
                            </span>
                          ) : (
                            <span className="text-slate-500">Playoff</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right text-slate-400">{fmtInt(g.min)}</td>
                        <td className="py-2 px-2 text-right font-semibold text-white">{g.pts}</td>
                        <td className="py-2 px-2 text-right text-slate-200">{g.reb}</td>
                        <td className="py-2 px-2 text-right text-slate-200">{g.ast}</td>
                        <td className="py-2 px-2 text-right text-slate-300">{fmtInt(g.stl)}</td>
                        <td className="py-2 pl-2 pr-4 text-right text-slate-300">{fmtInt(g.blk)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'career' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
                Season Roster Snapshots
              </div>
              {pSnapshots.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">No season roster snapshots recorded.</div>
              ) : (
                <div className="divide-y divide-white/5">
                  {pSnapshots.map((snap) => {
                    const t = teamById.get(snap.teamId);
                    return (
                      <div key={snap.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5">
                          <TeamLogo team={t} code={snap.teamCode || undefined} size="sm" />
                          <div>
                            <div className="font-medium text-slate-100">
                              <button
                                type="button"
                                onClick={() => navigate({ page: 'standings', seasonId: snap.seasonId })}
                                className="hover:text-orange-400 transition-colors"
                              >
                                {snap.seasonLabel || `Season ${snap.seasonNumber}`}
                              </button>
                              {' · '}
                              <button
                                type="button"
                                onClick={() => navigate({ page: 'teams', teamId: snap.teamId, seasonId: snap.seasonId })}
                                className="hover:text-orange-400 transition-colors"
                              >
                                {snap.teamName || t?.name}
                              </button>
                            </div>
                            <div className="text-slate-400">
                              {[snap.jerseyNumber ? `#${snap.jerseyNumber}` : null, snap.primaryPos, snap.age != null ? `Age ${snap.age}` : null]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
                Transactions & Transfers
              </div>
              {pTransfers.length === 0 ? (
                <div className="p-6 text-xs text-slate-500">No player transfers recorded yet.</div>
              ) : (
                <div className="divide-y divide-white/5">
                  {pTransfers.map((tr) => {
                    const fromT = tr.fromTeamId ? teamById.get(tr.fromTeamId) : undefined;
                    const toT = teamById.get(tr.toTeamId);
                    return (
                      <div key={tr.id} className="px-4 py-3 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-100">{tr.transactionType}</span>
                          <span className="text-slate-400 font-mono-num">{tr.date}</span>
                        </div>
                        <div className="text-slate-300 flex flex-wrap items-center gap-1">
                          {fromT && (
                            <>
                              <button
                                type="button"
                                onClick={() => navigate({ page: 'teams', teamId: fromT.id, seasonId: tr.seasonId })}
                                className="hover:text-orange-400 transition-colors"
                              >
                                {fromT.code}
                              </button>
                              <span>→</span>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate({ page: 'teams', teamId: tr.toTeamId, seasonId: tr.seasonId })}
                            className="hover:text-orange-400 transition-colors"
                          >
                            {toT?.name || tr.toTeamId}
                          </button>
                        </div>
                        {tr.notes && <div className="text-slate-500">{tr.notes}</div>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'awards' && (
          <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
              Awards & Honors History
            </div>
            {pAccolades.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">No accolades recorded for {selectedPlayer.name}.</div>
            ) : (
              <div className="divide-y divide-white/5">
                {pAccolades.map((acc) => (
                  <div key={acc.id} className="px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-slate-100">{acc.award}</div>
                      {acc.teamId ? (
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'teams', teamId: acc.teamId!, seasonId: acc.seasonId })}
                          className="text-slate-400 hover:text-orange-400 transition-colors"
                        >
                          {acc.teamName || teamById.get(acc.teamId)?.name || 'League'}
                        </button>
                      ) : (
                        <div className="text-slate-400">{acc.teamName || 'League'}</div>
                      )}
                    </div>
                    <div className="text-right font-mono-num text-slate-300">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'awards', seasonId: acc.seasonId })}
                        className="hover:text-orange-400 transition-colors"
                      >
                        {acc.seasonLabel || `Season ${acc.seasonNumber}`}
                      </button>
                      {acc.awardYear && <div className="text-slate-500">{acc.awardYear}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'gamelogs' && (
          <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
              Individual Game Logs
            </div>
            {pGames.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No individual game box scores have been entered for {selectedPlayer.name} yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono-num">
                  <thead>
                    <tr className="border-b border-white/8 text-slate-400 font-sans">
                      <th className="py-2.5 pl-4 pr-2 text-left font-medium">Date</th>
                      <th className="py-2.5 px-2 text-left font-medium">Opp</th>
                      <th className="py-2.5 px-2 text-left font-medium">Matchup / Score</th>
                      <th className="py-2.5 px-2 text-right font-medium">MIN</th>
                      <th className="py-2.5 px-2 text-right font-medium">PTS</th>
                      <th className="py-2.5 px-2 text-right font-medium">REB</th>
                      <th className="py-2.5 px-2 text-right font-medium">AST</th>
                      <th className="py-2.5 px-2 text-right font-medium">STL</th>
                      <th className="py-2.5 pl-2 pr-4 text-right font-medium">BLK</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {pGames.map((g) => {
                      const fullGame = games.find((gm) => gm.id === g.gameId);
                      const isPlayoff =
                        fullGame?.gameType === 'playoff' || g.gameType === 'playoff' || Boolean(fullGame?.seriesId);
                      const targetSeriesId = isPlayoff ? findSeriesIdForGame(fullGame) : null;
                      const wonGame = fullGame ? fullGame.winnerTeamId === g.teamId : null;
                      return (
                        <tr key={g.id} className="hover:bg-white/5">
                          <td className="py-2 pl-4 pr-2 text-slate-300 whitespace-nowrap">{g.date || fullGame?.date || '—'}</td>
                          <td className="py-2 px-2 font-sans text-slate-200">
                            {g.opponentTeamId ? (
                              <button
                                type="button"
                                onClick={() => navigate({ page: 'teams', teamId: g.opponentTeamId!, seasonId: g.seasonId })}
                                className="hover:text-orange-400 transition-colors"
                              >
                                {teamById.get(g.opponentTeamId)?.code || g.opponentTeamId}
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2 px-2 font-sans whitespace-nowrap">
                            {fullGame ? (
                              isPlayoff && targetSeriesId ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate({
                                      page: 'playoffs',
                                      seasonId: fullGame.seasonId,
                                      seriesId: targetSeriesId,
                                      gameId: fullGame.id,
                                    })
                                  }
                                  className="text-orange-400 hover:text-orange-300 transition-colors"
                                >
                                  {wonGame ? 'W' : 'L'} {fullGame.awayScore}–{fullGame.homeScore} · Playoff
                                </button>
                              ) : (
                                <span className={wonGame ? 'text-emerald-400' : 'text-slate-300'}>
                                  {wonGame ? 'W' : 'L'} {fullGame.awayScore}–{fullGame.homeScore}
                                </span>
                              )
                            ) : (
                              <span className="text-slate-500">{isPlayoff ? 'Playoff' : 'Regular'}</span>
                            )}
                          </td>
                          <td className="py-2 px-2 text-right text-slate-400">{fmtInt(g.min)}</td>
                          <td className="py-2 px-2 text-right font-semibold text-white">{g.pts}</td>
                          <td className="py-2 px-2 text-right text-slate-200">{g.reb}</td>
                          <td className="py-2 px-2 text-right text-slate-200">{g.ast}</td>
                          <td className="py-2 px-2 text-right text-slate-300">{fmtInt(g.stl)}</td>
                          <td className="py-2 pl-2 pr-4 text-right text-slate-300">{fmtInt(g.blk)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'highs' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#12151C] border border-white/8 rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-200">Single-Season Per-Game Highs</div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { k: 'PPG', v: fmtStat(seasonHighs.ppg) },
                  { k: 'RPG', v: fmtStat(seasonHighs.rpg) },
                  { k: 'APG', v: fmtStat(seasonHighs.apg) },
                  { k: 'SPG', v: fmtStat(seasonHighs.spg) },
                  { k: 'BPG', v: fmtStat(seasonHighs.bpg) },
                  { k: 'FG%', v: fmtPct(seasonHighs.fgPct) },
                ].map((h) => (
                  <div key={h.k} className="bg-[#171B24] border border-white/8 rounded-lg p-3">
                    <div className="text-[11px] text-slate-400">{h.k}</div>
                    <div className="text-lg font-mono-num font-bold text-white mt-0.5">{h.v}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#12151C] border border-white/8 rounded-xl p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-200">Single-Game Career Highs</div>
              {!gameHighs ? (
                <div className="text-xs text-slate-500 py-8 text-center">
                  Single-game career highs will populate automatically once game box scores are entered.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { k: 'Points', v: String(gameHighs.pts) },
                    { k: 'Rebounds', v: String(gameHighs.reb) },
                    { k: 'Assists', v: String(gameHighs.ast) },
                    { k: 'Steals', v: String(gameHighs.stl) },
                    { k: 'Blocks', v: String(gameHighs.blk) },
                  ].map((h) => (
                    <div key={h.k} className="bg-[#171B24] border border-white/8 rounded-lg p-3">
                      <div className="text-[11px] text-slate-400">{h.k}</div>
                      <div className="text-lg font-mono-num font-bold text-white mt-0.5">{h.v}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (players.length === 0) {
    return (
      <EmptyState
        title="No Players Found"
        description="Upload your Excel workbook in the Admin Dashboard to populate all 152 players, rosters, and career averages."
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="bg-[#12151C] border border-white/8 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by player, team, or origin..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-orange-500"
          />
        </div>

        <select
          aria-label="Filter by team"
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-xs text-slate-200 focus:outline-none"
        >
          <option value="all">All Franchises</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by position"
          value={posFilter}
          onChange={(e) => setPosFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-xs text-slate-200 focus:outline-none"
        >
          <option value="all">All Positions</option>
          {['PG', 'SG', 'SF', 'PF', 'C'].map((pos) => (
            <option key={pos} value={pos}>
              {pos}
            </option>
          ))}
        </select>

        <div className="inline-flex items-center p-1 bg-[#0D0F14] border border-white/10 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setDirectoryScope('regular')}
            className={`px-3 py-1 rounded transition-colors ${
              directoryScope === 'regular'
                ? 'bg-orange-600 text-white font-medium'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Regular
          </button>
          <button
            type="button"
            onClick={() => setDirectoryScope('playoffs')}
            className={`px-3 py-1 rounded transition-colors ${
              directoryScope === 'playoffs'
                ? 'bg-orange-600 text-white font-medium'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Playoffs
          </button>
        </div>

        <select
          aria-label="Sort players"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="px-3 py-2 rounded-lg bg-[#0D0F14] border border-white/10 text-xs text-slate-200 focus:outline-none"
        >
          <option value="ppg">Sort: PPG</option>
          <option value="rpg">Sort: RPG</option>
          <option value="apg">Sort: APG</option>
          <option value="name">Sort: Name</option>
        </select>
      </div>

      {/* Directory Table */}
      <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between text-xs text-slate-400">
          <span>
            Showing {filteredPlayers.length} {directoryScope === 'playoffs' ? 'playoff players' : 'players'}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/8 text-slate-400">
                <th className="py-2.5 pl-4 pr-2 text-left font-medium">Player</th>
                <th className="py-2.5 px-2 text-left font-medium">Team</th>
                <th className="py-2.5 px-2 text-left font-medium">POS</th>
                <th className="py-2.5 px-2 text-right font-medium">Age</th>
                <th className="py-2.5 px-2 text-right font-medium">HT</th>
                <th className="py-2.5 px-2 text-right font-medium">PPG</th>
                <th className="py-2.5 px-2 text-right font-medium">RPG</th>
                <th className="py-2.5 pl-2 pr-4 text-right font-medium">APG</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredPlayers.map((p) => {
                const team = p.currentTeamId ? teamById.get(p.currentTeamId) : undefined;
                const st = getDirectoryStat(p.id);
                return (
                  <tr
                    key={p.id}
                    onClick={() =>
                      navigate({
                        page: 'players',
                        playerId: p.id,
                        tab: directoryScope === 'playoffs' ? 'playoffs' : 'overview',
                      })
                    }
                    className="hover:bg-white/5 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 pl-4 pr-2">
                      <div className="flex items-center gap-2.5">
                        <PlayerAvatar player={p} team={team} size="sm" />
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate">{p.name}</div>
                          {p.from && <div className="text-[11px] text-slate-500 truncate">{p.from}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2">
                      {team ? (
                        <div className="flex items-center gap-1.5 text-slate-200">
                          <TeamLogo team={team} size="xs" />
                          <span>{team.code}</span>
                        </div>
                      ) : (
                        <span className="text-slate-500">FA</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-slate-300">
                      {[p.primaryPos, p.secondaryPos].filter(Boolean).join('/') || '—'}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono-num text-slate-400">{p.age ?? '—'}</td>
                    <td className="py-2.5 px-2 text-right font-mono-num text-slate-400">{p.height || '—'}</td>
                    <td className="py-2.5 px-2 text-right font-mono-num font-medium text-white">{fmtStat(st?.ppg)}</td>
                    <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{fmtStat(st?.rpg)}</td>
                    <td className="py-2.5 pl-2 pr-4 text-right font-mono-num text-slate-300">{fmtStat(st?.apg)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
