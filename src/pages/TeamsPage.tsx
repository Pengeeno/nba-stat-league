import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { TeamLogo } from '../components/TeamLogo';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { EmptyState } from '../components/UIPrimitives';
import { isTeamActiveInSeason } from '../data/franchises';
import { fmtDiff, fmtInt, fmtPct, fmtStat, fmtWinPct } from '../lib/formatters';

export const TeamsPage: React.FC<{ initialTeamId?: string; initialSeasonId?: string }> = ({
  initialTeamId,
  initialSeasonId,
}) => {
  const {
    teams,
    seasons,
    players,
    playerSeasonProfiles,
    seasonStats,
    standings,
    championships,
    playoffSeries,
    games,
    selectedSeasonId,
    currentSeason,
    teamById,
    playerById,
    navigate,
  } = useLeague();

  const [localSeasonId, setLocalSeasonId] = useState<string>(initialSeasonId || '');

  useEffect(() => {
    if (initialSeasonId) {
      setLocalSeasonId(initialSeasonId);
    }
  }, [initialTeamId, initialSeasonId]);

  const activeSeasonId =
    localSeasonId || (selectedSeasonId === 'all' ? currentSeason?.id || seasons[seasons.length - 1]?.id || '' : selectedSeasonId);
  const activeSeasonObj = useMemo(
    () => (activeSeasonId ? seasons.find((s) => s.id === activeSeasonId) ?? null : null),
    [seasons, activeSeasonId]
  );

  const selectedTeam = initialTeamId ? teamById.get(initialTeamId) ?? null : null;

  const standingByTeamSeason = useMemo(() => {
    const map = new Map<string, typeof standings[number]>();
    for (const st of standings) {
      if (!activeSeasonId || st.seasonId === activeSeasonId) {
        map.set(st.teamId, st);
      }
    }
    return map;
  }, [standings, activeSeasonId]);

  const seasonActiveTeamIds = useMemo(() => {
    const ids = new Set<string>();
    if (!activeSeasonId) return ids;
    for (const st of standings) if (st.seasonId === activeSeasonId) ids.add(st.teamId);
    for (const st of seasonStats) if (st.seasonId === activeSeasonId) ids.add(st.teamId);
    for (const sp of playerSeasonProfiles) if (sp.seasonId === activeSeasonId) ids.add(sp.teamId);
    return ids;
  }, [activeSeasonId, standings, seasonStats, playerSeasonProfiles]);

  const visibleTeams = useMemo(
    () =>
      selectedSeasonId === 'all' && !localSeasonId
        ? teams
        : teams.filter((t) => isTeamActiveInSeason(t, activeSeasonObj, seasonActiveTeamIds.has(t.id))),
    [teams, selectedSeasonId, localSeasonId, activeSeasonObj, seasonActiveTeamIds]
  );

  if (selectedTeam) {
    const teamStanding = standings.find(
      (s) => s.teamId === selectedTeam.id && (!activeSeasonId || s.seasonId === activeSeasonId)
    );
    const teamSnapshots = playerSeasonProfiles.filter(
      (sp) => sp.teamId === selectedTeam.id && (!activeSeasonId || sp.seasonId === activeSeasonId)
    );
    const teamStats = seasonStats
      .filter((st) => st.teamId === selectedTeam.id && (!activeSeasonId || st.seasonId === activeSeasonId))
      .sort((a, b) => (b.ppg ?? 0) - (a.ppg ?? 0));

    // Combine roster snapshots with fallback to current players assigned to team if no season snapshot exists
    const rosterRows =
      teamSnapshots.length > 0
        ? teamSnapshots.map((sp) => ({
            playerId: sp.playerId,
            name: sp.playerName,
            jersey: sp.jerseyNumber,
            pos: [sp.primaryPos, sp.secondaryPos].filter(Boolean).join('/'),
            ovr: sp.ovr,
            age: sp.age,
            height: sp.height,
            stat: teamStats.find((s) => s.playerId === sp.playerId),
            player: playerById.get(sp.playerId),
          }))
        : players
            .filter((p) => p.currentTeamId === selectedTeam.id)
            .map((p) => ({
              playerId: p.id,
              name: p.name,
              jersey: p.jerseyNumber,
              pos: [p.primaryPos, p.secondaryPos].filter(Boolean).join('/'),
              ovr: p.ovr,
              age: p.age,
              height: p.height,
              stat: teamStats.find((s) => s.playerId === p.id),
              player: p,
            }));

    rosterRows.sort((a, b) => (b.stat?.ppg ?? -1) - (a.stat?.ppg ?? -1) || a.name.localeCompare(b.name));

    const previousSeasons = standings
      .filter((s) => s.teamId === selectedTeam.id)
      .sort((a, b) => a.seasonId.localeCompare(b.seasonId));

    const teamPlayoffs = playoffSeries.filter(
      (ps) => ps.higherSeedTeamId === selectedTeam.id || ps.lowerSeedTeamId === selectedTeam.id
    );

    const teamTitles = championships.filter((c) => c.championTeamId === selectedTeam.id);

    const teamGames = games
      .filter(
        (g) =>
          (g.homeTeamId === selectedTeam.id || g.awayTeamId === selectedTeam.id) &&
          (!activeSeasonId || g.seasonId === activeSeasonId)
      )
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    const topScorer = teamStats[0];
    const topRebounder = [...teamStats].sort((a, b) => (b.rpg ?? 0) - (a.rpg ?? 0))[0];
    const topPlaymaker = [...teamStats].sort((a, b) => (b.apg ?? 0) - (a.apg ?? 0))[0];

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <button
            type="button"
            onClick={() => navigate({ page: 'teams' })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to All Franchises
          </button>

          {seasons.length > 0 && (
            <select
              aria-label="Select team season"
              value={activeSeasonId}
              onChange={(e) => setLocalSeasonId(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-xs font-medium text-slate-200 focus:outline-none"
            >
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Team Hero Banner */}
        <section
          className="bg-[#12151C] border border-white/10 rounded-xl p-6 relative overflow-hidden"
          style={{
            backgroundImage: `radial-gradient(circle at top right, ${selectedTeam.primaryColor}30, transparent 55%)`,
          }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <TeamLogo team={selectedTeam} size="xl" />
              <div>
                <div className="text-xs text-slate-400">
                  {selectedTeam.code} · {selectedTeam.conference}ern Conference
                  {selectedTeam.division ? ` · ${selectedTeam.division}` : ''}
                </div>
                <h2 className="font-display text-3xl lg:text-4xl font-bold text-white tracking-tight mt-0.5">
                  {selectedTeam.name}
                </h2>
                <div className="text-xs text-slate-400 mt-1">
                  Championships: {teamTitles.length}
                  {selectedTeam.foundedYear != null ? ` · League Debut: ${selectedTeam.foundedYear}–${String(selectedTeam.foundedYear + 1).slice(-2)}` : ''}
                  {teamStanding?.streak ? ` · Streak: ${teamStanding.streak}` : ''}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 shrink-0">
              <div className="bg-[#0D0F14]/80 border border-white/8 rounded-lg px-4 py-2.5 text-center">
                <div className="text-[11px] text-slate-400">Record</div>
                <div className="font-display text-2xl font-bold text-white font-mono-num">
                  {teamStanding ? `${teamStanding.wins}-${teamStanding.losses}` : '—'}
                </div>
              </div>
              <div className="bg-[#0D0F14]/80 border border-white/8 rounded-lg px-4 py-2.5 text-center">
                <div className="text-[11px] text-slate-400">Conf Rank</div>
                <div className="font-display text-2xl font-bold text-orange-400 font-mono-num">
                  {teamStanding ? `#${teamStanding.rank}` : '—'}
                </div>
              </div>
              <div className="bg-[#0D0F14]/80 border border-white/8 rounded-lg px-4 py-2.5 text-center">
                <div className="text-[11px] text-slate-400">Team PPG</div>
                <div className="font-display text-2xl font-bold text-white font-mono-num">
                  {fmtStat(teamStanding?.ppg)}
                </div>
              </div>
              <div className="bg-[#0D0F14]/80 border border-white/8 rounded-lg px-4 py-2.5 text-center">
                <div className="text-[11px] text-slate-400">Point Diff</div>
                <div className="font-display text-2xl font-bold text-white font-mono-num">
                  {fmtDiff(teamStanding?.diff)}
                </div>
              </div>
            </div>
          </div>

          {teamStanding && (
            <div className="mt-5 pt-4 border-t border-white/8 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
              <div><span className="text-slate-500">Home:</span> <span className="font-mono-num text-slate-200">{teamStanding.home || '—'}</span></div>
              <div><span className="text-slate-500">Road:</span> <span className="font-mono-num text-slate-200">{teamStanding.road || '—'}</span></div>
              <div><span className="text-slate-500">Conf:</span> <span className="font-mono-num text-slate-200">{teamStanding.conf || '—'}</span></div>
              <div><span className="text-slate-500">Div:</span> <span className="font-mono-num text-slate-200">{teamStanding.div || '—'}</span></div>
              <div><span className="text-slate-500">Opp PPG:</span> <span className="font-mono-num text-slate-200">{fmtStat(teamStanding.papg)}</span></div>
            </div>
          )}
        </section>

        {/* Team Leaders */}
        {teamStats.length > 0 && (
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: 'Scoring Leader', stat: topScorer, val: fmtStat(topScorer?.ppg), unit: 'PPG' },
              { label: 'Rebounding Leader', stat: topRebounder, val: fmtStat(topRebounder?.rpg), unit: 'RPG' },
              { label: 'Assists Leader', stat: topPlaymaker, val: fmtStat(topPlaymaker?.apg), unit: 'APG' },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => item.stat && navigate({ page: 'players', playerId: item.stat.playerId, tab: 'regular' })}
                className="bg-[#12151C] hover:bg-[#171B24] border border-white/8 rounded-xl p-4 flex items-center justify-between text-left transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-xs text-slate-400">{item.label}</div>
                  <div className="text-sm font-semibold text-white truncate mt-0.5">
                    {item.stat?.playerName || '—'}
                  </div>
                </div>
                <div className="font-mono-num text-xl font-bold text-orange-400 shrink-0">
                  {item.val} <span className="text-[11px] font-normal text-slate-400">{item.unit}</span>
                </div>
              </button>
            ))}
          </section>
        )}

        {/* Roster & Player Stats */}
        <section className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              Season Roster & Individual Statistics ({rosterRows.length})
            </span>
          </div>
          {rosterRows.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {selectedTeam.foundedYear != null &&
              !isTeamActiveInSeason(selectedTeam, activeSeasonObj, false)
                ? `${selectedTeam.name} joins the league in ${selectedTeam.foundedYear}–${String(selectedTeam.foundedYear + 1).slice(-2)}.`
                : 'No roster or player statistics recorded for this season.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-slate-400">
                    <th className="py-2.5 pl-4 pr-2 text-left font-medium">Player</th>
                    <th className="py-2.5 px-2 text-left font-medium">#</th>
                    <th className="py-2.5 px-2 text-left font-medium">POS</th>
                    <th className="py-2.5 px-2 text-right font-medium">GP</th>
                    <th className="py-2.5 px-2 text-right font-medium">MPG</th>
                    <th className="py-2.5 px-2 text-right font-medium">PPG</th>
                    <th className="py-2.5 px-2 text-right font-medium">RPG</th>
                    <th className="py-2.5 px-2 text-right font-medium">APG</th>
                    <th className="py-2.5 px-2 text-right font-medium">FG%</th>
                    <th className="py-2.5 pl-2 pr-4 text-right font-medium">3P%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {rosterRows.map((row) => (
                    <tr
                      key={row.playerId}
                      onClick={() => navigate({ page: 'players', playerId: row.playerId })}
                      className="hover:bg-white/5 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pl-4 pr-2">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar player={row.player} name={row.name} team={selectedTeam} size="sm" />
                          <span className="font-medium text-slate-100">{row.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 font-mono-num text-slate-400">{row.jersey || '—'}</td>
                      <td className="py-2.5 px-2 text-slate-300">{row.pos || '—'}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{fmtInt(row.stat ? (row.stat.gp ?? 82) : null)}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-400">{fmtStat(row.stat?.mpg)}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num font-semibold text-white">{fmtStat(row.stat?.ppg)}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{fmtStat(row.stat?.rpg)}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{fmtStat(row.stat?.apg)}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{fmtPct(row.stat?.fgPct)}</td>
                      <td className="py-2.5 pl-2 pr-4 text-right font-mono-num text-slate-300">{fmtPct(row.stat?.threePct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Franchise History & Playoff History */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
              Season-by-Season Record
            </div>
            {previousSeasons.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">No historical standings available.</div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-slate-400">
                    <th className="py-2 pl-4 pr-2 text-left font-medium">Season</th>
                    <th className="py-2 px-2 text-right font-medium">Rank</th>
                    <th className="py-2 px-2 text-right font-medium">W-L</th>
                    <th className="py-2 px-2 text-right font-medium">Win%</th>
                    <th className="py-2 pl-2 pr-4 text-right font-medium">Diff</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono-num">
                  {previousSeasons.map((ps) => {
                    const isCurrentRow = ps.seasonId === activeSeasonId;
                    return (
                      <tr
                        key={ps.id}
                        onClick={() => setLocalSeasonId(ps.seasonId)}
                        className={`hover:bg-white/5 cursor-pointer transition-colors ${
                          isCurrentRow ? 'bg-orange-500/[0.06]' : ''
                        }`}
                      >
                        <td className="py-2 pl-4 pr-2 font-sans">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate({ page: 'standings', seasonId: ps.seasonId });
                            }}
                            className="text-slate-100 hover:text-orange-400 font-medium transition-colors"
                          >
                            {ps.seasonLabel || ps.seasonId}
                          </button>
                        </td>
                        <td className="py-2 px-2 text-right text-slate-300">#{ps.rank}</td>
                        <td className="py-2 px-2 text-right text-white">{ps.wins}-{ps.losses}</td>
                        <td className="py-2 px-2 text-right text-slate-300">{fmtWinPct(ps.winPct, ps.wins, ps.losses)}</td>
                        <td className="py-2 pl-2 pr-4 text-right text-slate-300">{fmtDiff(ps.diff)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
              Playoff & Championship History
            </div>
            {teamPlayoffs.length === 0 && teamTitles.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                No playoff series or championship history recorded for this franchise yet.
              </div>
            ) : (
              <div className="divide-y divide-white/5 text-xs">
                {teamTitles.map((c) => {
                  const finalsSeries = playoffSeries.find(
                    (ps) => ps.seasonId === c.seasonId && (ps.conference === 'Finals' || ps.round === 4)
                  );
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        navigate({
                          page: 'playoffs',
                          seasonId: c.seasonId,
                          seriesId: finalsSeries?.id,
                        })
                      }
                      className="w-full px-4 py-2.5 text-left text-amber-400 hover:bg-white/5 font-semibold transition-colors flex items-center justify-between gap-2"
                    >
                      <span>{c.seasonLabel} League Champions ({c.seriesScore || 'Finals Winner'})</span>
                      <span className="text-[11px] font-normal text-amber-300/80">View Finals →</span>
                    </button>
                  );
                })}
                {teamPlayoffs.map((ps) => {
                  const oppId = ps.higherSeedTeamId === selectedTeam.id ? ps.lowerSeedTeamId : ps.higherSeedTeamId;
                  const opp = oppId ? teamById.get(oppId) : undefined;
                  const isHigh = ps.higherSeedTeamId === selectedTeam.id;
                  const teamWins = isHigh ? ps.higherSeedWins ?? 0 : ps.lowerSeedWins ?? 0;
                  const oppWins = isHigh ? ps.lowerSeedWins ?? 0 : ps.higherSeedWins ?? 0;
                  return (
                    <div
                      key={ps.id}
                      onClick={() =>
                        navigate({
                          page: 'playoffs',
                          seasonId: ps.seasonId,
                          seriesId: ps.id,
                        })
                      }
                      className="px-4 py-2.5 flex items-center justify-between gap-2 text-slate-300 hover:bg-white/5 cursor-pointer transition-colors"
                    >
                      <span className="min-w-0 truncate">
                        {ps.seasonLabel} · {ps.roundName} vs{' '}
                        {oppId ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate({ page: 'teams', teamId: oppId, seasonId: ps.seasonId });
                            }}
                            className="text-slate-100 hover:text-orange-400 font-medium underline underline-offset-2 decoration-white/20"
                          >
                            {opp?.code || oppId}
                          </button>
                        ) : (
                          'TBD'
                        )}
                      </span>
                      <span
                        className={`font-mono-num shrink-0 font-semibold ${
                          ps.winnerTeamId === selectedTeam.id
                            ? 'text-emerald-400'
                            : ps.winnerTeamId && ps.winnerTeamId !== selectedTeam.id
                              ? 'text-rose-400'
                              : 'text-slate-300'
                        }`}
                      >
                        {teamWins}–{oppWins}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Team Game Results */}
        {teamGames.length > 0 && (
          <section className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">
                Team Game Results ({teamGames.length})
              </span>
              <span className="text-[11px] text-slate-500">Click playoff games to view video &amp; box score</span>
            </div>
            <div className="divide-y divide-white/5">
              {teamGames.map((g) => {
                const isHome = g.homeTeamId === selectedTeam.id;
                const oppId = isHome ? g.awayTeamId : g.homeTeamId;
                const opp = teamById.get(oppId);
                const teamScore = isHome ? g.homeScore : g.awayScore;
                const oppScore = isHome ? g.awayScore : g.homeScore;
                const won = g.winnerTeamId === selectedTeam.id;

                return (
                  <div key={g.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-mono-num text-slate-400">{g.date}</span>
                      <span
                        className={`font-mono-num font-bold ${
                          won ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {won ? 'W' : 'L'}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'teams', teamId: oppId, seasonId: g.seasonId })}
                        className="inline-flex items-center gap-1.5 text-slate-100 hover:text-orange-400 font-medium transition-colors"
                      >
                        <span className="text-slate-500 font-normal">{isHome ? 'vs' : '@'}</span>
                        <TeamLogo team={opp} size="xs" />
                        <span>{opp?.name || oppId}</span>
                      </button>
                    </div>
                    {g.gameType === 'playoff' ? (
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'playoffs',
                            seasonId: g.seasonId,
                            seriesId: g.seriesId || undefined,
                            gameId: g.id,
                          })
                        }
                        className="font-mono-num font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2 decoration-amber-400/40"
                      >
                        {teamScore}–{oppScore} · Video &amp; Box Score →
                      </button>
                    ) : (
                      <span className="font-mono-num font-semibold text-white">
                        {teamScore}–{oppScore}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  if (teams.length === 0) {
    return (
      <EmptyState
        title="No Franchises Imported"
        description="Upload your Excel workbook in the Admin Dashboard to populate all 30 franchises with their conference alignment and rosters."
      />
    );
  }

  const eastTeams = visibleTeams.filter((t) => t.conference === 'East');
  const westTeams = visibleTeams.filter((t) => t.conference === 'West');

  return (
    <div className="space-y-6">
      {[
        { label: 'Eastern Conference', list: eastTeams },
        { label: 'Western Conference', list: westTeams },
      ].map((group) => (
        <section key={group.label} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">
              {group.label} ({group.list.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {group.list.map((team) => {
              const st = standingByTeamSeason.get(team.id);
              return (
                <button
                  key={team.id}
                  type="button"
                  onClick={() => navigate({ page: 'teams', teamId: team.id, seasonId: activeSeasonId || undefined })}
                  className="bg-[#12151C] hover:bg-[#171B24] border border-white/8 rounded-xl p-4 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <TeamLogo team={team} size="md" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{team.name}</div>
                      <div className="text-xs text-slate-400">
                        {team.code} {team.division ? `· ${team.division}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono-num shrink-0">
                    <div className="text-sm font-semibold text-slate-100">
                      {st ? `${st.wins}-${st.losses}` : '—'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {st ? `#${st.rank} ${team.conference}` : team.conference}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
