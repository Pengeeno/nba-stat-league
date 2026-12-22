import React, { useMemo } from 'react';
import { ArrowRight, Award, BarChart3, Calendar, Shield, Trophy, Users } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { TeamLogo } from '../components/TeamLogo';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { EmptyState } from '../components/UIPrimitives';
import { isTeamActiveInSeason, slugifyId } from '../data/franchises';
import { classifyAwardCategory, fmtDiff, fmtStat, fmtWinPct, isAllRookieAward } from '../lib/formatters';

export const OverviewPage: React.FC = () => {
  const {
    loading,
    seasons,
    teams,
    players,
    seasonStats,
    standings,
    accolades,
    championships,
    games,
    playoffSeries,
    selectedSeasonId,
    currentSeason,
    teamById,
    playerById,
    navigate,
  } = useLeague();

  const activeSeasonId =
    selectedSeasonId === 'all' ? currentSeason?.id || seasons[seasons.length - 1]?.id || '' : selectedSeasonId;

  const activeSeasonLabel =
    selectedSeasonId === 'all'
      ? currentSeason?.label || 'All Seasons'
      : currentSeason?.label || 'League Overview';

  const seasonStandings = useMemo(() => {
    const filtered = standings.filter((s) => !activeSeasonId || s.seasonId === activeSeasonId);
    const east = filtered.filter((s) => s.conference === 'East').sort((a, b) => a.rank - b.rank);
    const west = filtered.filter((s) => s.conference === 'West').sort((a, b) => a.rank - b.rank);
    return { east, west };
  }, [standings, activeSeasonId]);

  const activeStats = useMemo(() => {
    return seasonStats.filter((s) => !activeSeasonId || s.seasonId === activeSeasonId);
  }, [seasonStats, activeSeasonId]);

  const visibleTeams = useMemo(() => {
    if (selectedSeasonId === 'all') return teams;
    const seasonObj = seasons.find((s) => s.id === activeSeasonId) ?? currentSeason;
    const activeIds = new Set<string>();
    for (const s of standings) if (s.seasonId === activeSeasonId) activeIds.add(s.teamId);
    for (const s of activeStats) activeIds.add(s.teamId);
    return teams.filter((t) => isTeamActiveInSeason(t, seasonObj, activeIds.has(t.id)));
  }, [teams, seasons, currentSeason, selectedSeasonId, activeSeasonId, standings, activeStats]);

  const leaders = useMemo(() => {
    const topBy = (key: 'ppg' | 'rpg' | 'apg') =>
      [...activeStats]
        .filter((s) => s[key] != null)
        .sort((a, b) => (b[key] ?? 0) - (a[key] ?? 0))
        .slice(0, 5);
    return {
      ppg: topBy('ppg'),
      rpg: topBy('rpg'),
      apg: topBy('apg'),
    };
  }, [activeStats]);

  const featuredPlayers = useMemo(() => {
    const statByPlayer = new Map(activeStats.map((s) => [s.playerId, s]));
    return [...players]
      .sort((a, b) => {
        const ppgDiff = (statByPlayer.get(b.id)?.ppg ?? -1) - (statByPlayer.get(a.id)?.ppg ?? -1);
        if (ppgDiff !== 0) return ppgDiff;
        return a.name.localeCompare(b.name);
      })
      .slice(0, 6)
      .map((p) => ({
        player: p,
        stat: statByPlayer.get(p.id),
        team: p.currentTeamId ? teamById.get(p.currentTeamId) : undefined,
      }));
  }, [players, activeStats, teamById]);

  const seasonAwards = useMemo(() => {
    const majorOrder = ['MVP', 'Finals MVP', 'Defensive Player of the Year', 'Clutch Player of the Year', 'Rookie of the Year', 'Sixth Man of the Year', 'Most Improved Player'];
    const filtered = accolades.filter(
      (a) => (!activeSeasonId || a.seasonId === activeSeasonId) && !isAllRookieAward(a.award)
    );
    const items: { category: string; playerId: string; playerName: string; teamName?: string | null; teamId?: string | null }[] = [];
    for (const cat of majorOrder) {
      const match = filtered.find((a) => classifyAwardCategory(a.award) === cat);
      if (match) {
        items.push({
          category: cat,
          playerId: match.playerId,
          playerName: match.playerName,
          teamName: match.teamName,
          teamId: match.teamId,
        });
      }
    }
    return items;
  }, [accolades, activeSeasonId]);

  const activeChamp = useMemo(
    () => championships.find((c) => c.seasonId === activeSeasonId) ?? null,
    [championships, activeSeasonId]
  );

  const recentGames = useMemo(
    () => games.filter((g) => !activeSeasonId || g.seasonId === activeSeasonId).slice(0, 6),
    [games, activeSeasonId]
  );

  const activePlayoffs = useMemo(
    () =>
      [...playoffSeries]
        .filter((p) => !activeSeasonId || p.seasonId === activeSeasonId)
        .sort((a, b) => b.round - a.round || (a.matchupSlot ?? 99) - (b.matchupSlot ?? 99))
        .slice(0, 6),
    [playoffSeries, activeSeasonId]
  );

  const hasData = teams.length > 0 || players.length > 0 || seasonStats.length > 0 || standings.length > 0;

  if (!loading && !hasData) {
    return (
      <div className="space-y-6">
        <div className="relative rounded-xl overflow-hidden border border-white/10 min-h-[260px] flex items-end">
          <img
            src="/src/assets/images/hero_arena_court_1797490233790.jpg"
            alt="Basketball arena court"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#090A0D] via-[#090A0D]/75 to-black/30" />
          <div className="relative p-6 lg:p-8 max-w-2xl">
            <p className="text-xs font-medium text-orange-400">Custom MyNBA Reference</p>
            <h2 className="font-display text-3xl lg:text-4xl font-bold text-white tracking-tight mt-1 text-balance">
              League Database Ready for Import
            </h2>
            <p className="text-sm text-slate-300 mt-2 leading-relaxed">
              Import your authoritative Excel workbook in the Admin Dashboard to populate all 30 franchises,
              152 players, 304 regular-season stat lines, career averages, accolades, and standings.
            </p>
          </div>
        </div>
        <EmptyState
          title="No League Records Imported Yet"
          description="Sign in as an administrator and upload your Excel workbook (.xlsx) to populate players, rosters, regular-season statistics, accolades, and Eastern/Western standings."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative rounded-xl overflow-hidden border border-white/10">
        <img
          src="/src/assets/images/hero_arena_court_1797490233790.jpg"
          alt="League arena court"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090A0D] via-[#090A0D]/85 to-[#090A0D]/55" />
        <div className="relative p-6 lg:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-xl">
            <div className="text-xs font-medium text-orange-400">
              {activeSeasonLabel} · Official League Reference
            </div>
            <h2 className="font-display text-3xl lg:text-4xl font-bold text-white tracking-tight mt-1 text-balance">
              MyNBA Analytics & Historical Almanac
            </h2>
            <p className="text-sm text-slate-300 mt-2">
              {visibleTeams.length} franchises · {players.length} players · {seasonStats.length} season lines · {accolades.filter((a) => !isAllRookieAward(a.award)).length} accolades
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate({ page: 'standings' })}
              className="px-3.5 py-2 rounded-lg bg-[#141821]/90 hover:bg-[#1D2330] border border-white/10 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap"
            >
              Standings
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'leaders' })}
              className="px-3.5 py-2 rounded-lg bg-[#141821]/90 hover:bg-[#1D2330] border border-white/10 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap"
            >
              Leaderboards
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'compare' })}
              className="px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white transition-colors whitespace-nowrap"
            >
              Compare Players
            </button>
          </div>
        </div>
      </section>

      {/* Quick Navigation Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Players', count: players.length, icon: Users, page: 'players' as const },
          { label: 'Franchises', count: visibleTeams.length, icon: Shield, page: 'teams' as const },
          { label: 'Season Lines', count: activeStats.length, icon: BarChart3, page: 'leaders' as const },
          { label: 'Honors', count: accolades.filter((a) => (!activeSeasonId || a.seasonId === activeSeasonId) && !isAllRookieAward(a.award)).length, icon: Award, page: 'awards' as const },
        ].map(({ label, count, icon: Icon, page }) => (
          <button
            key={page}
            type="button"
            onClick={() => navigate({ page })}
            className="bg-[#12151C] hover:bg-[#171B24] border border-white/8 rounded-xl p-4 text-left transition-colors flex items-center justify-between"
          >
            <div>
              <div className="text-xs text-slate-400">{label}</div>
              <div className="font-display text-2xl font-bold text-white font-mono-num mt-0.5">{count}</div>
            </div>
            <Icon className="w-5 h-5 text-slate-500" />
          </button>
        ))}
      </section>

      {/* Stat Leaders Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">League Leaders ({activeSeasonLabel})</h3>
          <button
            type="button"
            onClick={() => navigate({ page: 'leaders' })}
            className="inline-flex items-center gap-1 text-xs font-medium text-orange-400 hover:text-orange-300"
          >
            Full Leaderboards <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { title: 'Scoring (PPG)', key: 'ppg' as const, rows: leaders.ppg },
            { title: 'Rebounding (RPG)', key: 'rpg' as const, rows: leaders.rpg },
            { title: 'Playmaking (APG)', key: 'apg' as const, rows: leaders.apg },
          ].map((col) => (
            <div key={col.key} className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">{col.title}</span>
              </div>
              {col.rows.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 text-center">No statistics recorded for this season.</div>
              ) : (
                <div className="divide-y divide-white/5">
                  {col.rows.map((row, idx) => {
                    const team = teamById.get(row.teamId);
                    const player = playerById.get(row.playerId);
                    return (
                      <div
                        key={row.id}
                        onClick={() => navigate({ page: 'players', playerId: row.playerId, tab: 'regular' })}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-xs font-mono-num text-slate-500 w-4">{idx + 1}</span>
                          <PlayerAvatar player={player} name={row.playerName} team={team} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-100 truncate hover:text-orange-400 transition-colors">
                              {row.playerName}
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (row.teamId) navigate({ page: 'teams', teamId: row.teamId, seasonId: row.seasonId });
                              }}
                              className="text-xs text-slate-400 hover:text-orange-400 transition-colors truncate block text-left"
                            >
                              {team?.code || row.teamCode || row.teamName}
                            </button>
                          </div>
                        </div>
                        <span className="text-sm font-mono-num font-semibold text-white shrink-0">
                          {fmtStat(row[col.key])}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Conference Standings Snapshots */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Conference Standings ({activeSeasonLabel})</h3>
          <button
            type="button"
            onClick={() => navigate({ page: 'standings' })}
            className="inline-flex items-center gap-1 text-xs font-medium text-orange-400 hover:text-orange-300"
          >
            Expanded Standings <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[
            { label: 'Eastern Conference', rows: seasonStandings.east },
            { label: 'Western Conference', rows: seasonStandings.west },
          ].map((conf) => (
            <div key={conf.label} className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">{conf.label}</span>
                <span className="text-[11px] text-slate-500">Top 8 Playoff Seeds</span>
              </div>
              {conf.rows.length === 0 ? (
                <div className="p-6 text-xs text-slate-500 text-center">No standings recorded for this season.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-white/8 text-slate-400">
                        <th className="py-2 pl-4 pr-2 text-left font-medium">#</th>
                        <th className="py-2 px-2 text-left font-medium">Team</th>
                        <th className="py-2 px-2 text-right font-medium">W</th>
                        <th className="py-2 px-2 text-right font-medium">L</th>
                        <th className="py-2 px-2 text-right font-medium">PCT</th>
                        <th className="py-2 px-2 text-right font-medium">GB</th>
                        <th className="py-2 pl-2 pr-4 text-right font-medium">DIFF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {conf.rows.slice(0, 8).map((row) => {
                        const team = teamById.get(row.teamId);
                        return (
                          <tr
                            key={row.id}
                            onClick={() => navigate({ page: 'teams', teamId: row.teamId, seasonId: activeSeasonId || undefined })}
                            className="hover:bg-white/5 cursor-pointer transition-colors"
                          >
                            <td className="py-2 pl-4 pr-2 font-mono-num text-slate-400">{row.rank}</td>
                            <td className="py-2 px-2">
                              <div className="flex items-center gap-2">
                                <TeamLogo team={team} code={row.code || undefined} size="xs" />
                                <span className="font-medium text-slate-100 truncate max-w-[160px]">{row.teamName}</span>
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right font-mono-num text-slate-200">{row.wins}</td>
                            <td className="py-2 px-2 text-right font-mono-num text-slate-400">{row.losses}</td>
                            <td className="py-2 px-2 text-right font-mono-num text-slate-300">
                              {fmtWinPct(row.winPct, row.wins, row.losses)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono-num text-slate-400">{row.gb || '—'}</td>
                            <td
                              className={`py-2 pl-2 pr-4 text-right font-mono-num ${
                                (row.diff ?? 0) > 0
                                  ? 'text-emerald-400'
                                  : (row.diff ?? 0) < 0
                                    ? 'text-rose-400'
                                    : 'text-slate-400'
                              }`}
                            >
                              {fmtDiff(row.diff)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Featured Players & Champions / Awards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Featured Players */}
        <div className="lg:col-span-2 bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Featured Players</span>
            <button
              type="button"
              onClick={() => navigate({ page: 'players' })}
              className="text-xs text-orange-400 hover:text-orange-300"
            >
              All Players
            </button>
          </div>
          {featuredPlayers.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">No players available.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-white/5">
              {featuredPlayers.map(({ player, stat, team }) => (
                <button
                  key={player.id}
                  type="button"
                  onClick={() => navigate({ page: 'players', playerId: player.id })}
                  className="bg-[#12151C] hover:bg-[#171B24] p-4 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar player={player} team={team} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{player.name}</div>
                      <div className="text-xs text-slate-400 truncate">
                        {[team?.code || 'FA', player.primaryPos, player.jerseyNumber ? `#${player.jerseyNumber}` : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                  </div>
                  {stat && (
                    <div className="text-right font-mono-num shrink-0">
                      <div className="text-sm font-semibold text-white">{fmtStat(stat.ppg)} PPG</div>
                      <div className="text-[11px] text-slate-400">
                        {fmtStat(stat.rpg)} REB · {fmtStat(stat.apg)} AST
                      </div>
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Champions & Season Awards */}
        <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Champions & Major Honors</span>
            <button
              type="button"
              onClick={() => navigate({ page: 'awards' })}
              className="text-xs text-orange-400 hover:text-orange-300"
            >
              Awards
            </button>
          </div>
          <div className="p-4 space-y-4 flex-1">
            {activeChamp ? (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-[#171B24] border border-white/8">
                <img
                  src="/src/assets/images/championship_trophy_emblem_1797490234524.jpg"
                  alt="Championship trophy"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-lg object-cover shrink-0 border border-white/10"
                />
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      const finalsSeries = playoffSeries.find(
                        (ps) => ps.seasonId === activeChamp.seasonId && (ps.conference === 'Finals' || ps.round === 4)
                      );
                      navigate({ page: 'playoffs', seasonId: activeChamp.seasonId, seriesId: finalsSeries?.id });
                    }}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-medium text-left"
                  >
                    {activeChamp.seasonLabel} Champion
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate({ page: 'teams', teamId: activeChamp.championTeamId, seasonId: activeChamp.seasonId })
                    }
                    className="text-sm font-semibold text-white hover:text-orange-400 transition-colors truncate block text-left"
                  >
                    {activeChamp.championTeamName}
                  </button>
                  {activeChamp.runnerUpTeamName && (
                    <div className="text-xs text-slate-300 truncate">
                      def.{' '}
                      {activeChamp.runnerUpTeamId ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate({
                              page: 'teams',
                              teamId: activeChamp.runnerUpTeamId!,
                              seasonId: activeChamp.seasonId,
                            })
                          }
                          className="hover:text-orange-400 transition-colors underline underline-offset-2 decoration-white/20"
                        >
                          {activeChamp.runnerUpTeamName}
                        </button>
                      ) : (
                        activeChamp.runnerUpTeamName
                      )}
                      {activeChamp.seriesScore ? ` (${activeChamp.seriesScore})` : ''}
                    </div>
                  )}
                  {activeChamp.finalsMvpPlayerName && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate({
                          page: 'players',
                          playerId:
                            activeChamp.finalsMvpPlayerId || slugifyId(activeChamp.finalsMvpPlayerName!),
                          tab: 'playoffs',
                        })
                      }
                      className="text-xs text-slate-400 hover:text-orange-400 transition-colors truncate block text-left"
                    >
                      Finals MVP: {activeChamp.finalsMvpPlayerName}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-[#171B24] border border-white/8 text-xs text-slate-400">
                Championship result not yet recorded for {activeSeasonLabel}.
              </div>
            )}

            {seasonAwards.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">
                No individual award winners recorded for {activeSeasonLabel}.
              </div>
            ) : (
              <div className="divide-y divide-white/5">
                {seasonAwards.map((item) => (
                  <button
                    key={`${item.category}-${item.playerId}`}
                    type="button"
                    onClick={() => navigate({ page: 'players', playerId: item.playerId })}
                    className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-white/5 px-1 rounded transition-colors"
                  >
                    <span className="text-xs text-slate-400">{item.category}</span>
                    <span className="text-xs font-semibold text-slate-100 truncate max-w-[170px]">
                      {item.playerName}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recent Games & Playoff Bracket Preview (shown cleanly when populated or unavailable) */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              Recent Game Results
            </span>
          </div>
          {recentGames.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">
              No individual game box scores recorded for {activeSeasonLabel} yet.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {recentGames.map((game) => {
                const away = teamById.get(game.awayTeamId);
                const home = teamById.get(game.homeTeamId);
                const isPlayoff = game.gameType === 'playoff';
                return (
                  <div
                    key={game.id}
                    onClick={() => {
                      if (isPlayoff) {
                        navigate({
                          page: 'playoffs',
                          seasonId: game.seasonId,
                          seriesId: game.seriesId || undefined,
                          gameId: game.id,
                        });
                      }
                    }}
                    className={`px-4 py-3 flex items-center justify-between gap-3 text-xs ${
                      isPlayoff ? 'hover:bg-white/5 cursor-pointer transition-colors' : ''
                    }`}
                  >
                    <span className="text-slate-500 font-mono-num shrink-0">
                      {game.date}
                      {isPlayoff ? ' · PO' : ''}
                    </span>
                    <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate({ page: 'teams', teamId: game.awayTeamId, seasonId: game.seasonId });
                        }}
                        className={`hover:text-orange-400 transition-colors ${
                          game.winnerTeamId === game.awayTeamId ? 'font-semibold text-white' : 'text-slate-400'
                        }`}
                      >
                        {away?.code || game.awayTeamId}
                      </button>
                      <span
                        className={`font-mono-num text-sm font-semibold ${
                          isPlayoff ? 'text-amber-300' : 'text-slate-100'
                        }`}
                      >
                        {game.awayScore} - {game.homeScore}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate({ page: 'teams', teamId: game.homeTeamId, seasonId: game.seasonId });
                        }}
                        className={`hover:text-orange-400 transition-colors ${
                          game.winnerTeamId === game.homeTeamId ? 'font-semibold text-white' : 'text-slate-400'
                        }`}
                      >
                        {home?.code || game.homeTeamId}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
              <Trophy className="w-3.5 h-3.5 text-slate-400" />
              Playoff Bracket Preview
            </span>
            <button
              type="button"
              onClick={() => navigate({ page: 'playoffs', seasonId: activeSeasonId || undefined })}
              className="text-xs text-orange-400 hover:text-orange-300"
            >
              Open Bracket
            </button>
          </div>
          {activePlayoffs.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">
              Playoff series matchups have not been populated for {activeSeasonLabel}.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {activePlayoffs.map((series) => {
                const high = series.higherSeedTeamId ? teamById.get(series.higherSeedTeamId) : undefined;
                const low = series.lowerSeedTeamId ? teamById.get(series.lowerSeedTeamId) : undefined;
                return (
                  <div
                    key={series.id}
                    onClick={() =>
                      navigate({ page: 'playoffs', seasonId: series.seasonId, seriesId: series.id })
                    }
                    className="px-4 py-3 flex items-center justify-between gap-3 text-xs hover:bg-white/5 cursor-pointer transition-colors"
                  >
                    <span className="text-slate-400 truncate">{series.roundName}</span>
                    <div className="font-mono-num font-medium text-slate-100 shrink-0 flex items-center gap-1.5">
                      {series.higherSeedTeamId ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate({
                              page: 'teams',
                              teamId: series.higherSeedTeamId!,
                              seasonId: series.seasonId,
                            });
                          }}
                          className="hover:text-orange-400 transition-colors"
                        >
                          {high?.code || series.higherSeedTeamId}
                        </button>
                      ) : (
                        <span className="text-slate-500">TBD</span>
                      )}
                      <span className="text-slate-300">
                        {series.higherSeedWins ?? 0}–{series.lowerSeedWins ?? 0}
                      </span>
                      {series.lowerSeedTeamId ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate({
                              page: 'teams',
                              teamId: series.lowerSeedTeamId!,
                              seasonId: series.seasonId,
                            });
                          }}
                          className="hover:text-orange-400 transition-colors"
                        >
                          {low?.code || series.lowerSeedTeamId}
                        </button>
                      ) : (
                        <span className="text-slate-500">TBD</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
