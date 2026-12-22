import React, { useMemo } from 'react';
import { useLeague } from '../context/LeagueContext';
import { EmptyState } from '../components/UIPrimitives';
import { classifyAwardCategory, fmtDiff, fmtPct, fmtStat, isAllRookieAward } from '../lib/formatters';

export const HistoryPage: React.FC = () => {
  const {
    seasons,
    championships,
    accolades,
    careerAverages,
    seasonStats,
    standings,
    playerGameStats,
    playoffSeries,
    games,
    teamById,
    navigate,
  } = useLeague();

  const allTimeLeaders = useMemo(() => {
    const top = (key: 'ppg' | 'rpg' | 'apg' | 'spg' | 'bpg') =>
      [...careerAverages]
        .filter((c) => c[key] != null)
        .sort((a, b) => (b[key] ?? 0) - (a[key] ?? 0))
        .slice(0, 5);
    return {
      ppg: top('ppg'),
      rpg: top('rpg'),
      apg: top('apg'),
      spg: top('spg'),
      bpg: top('bpg'),
    };
  }, [careerAverages]);

  const singleSeasonRecords = useMemo(() => {
    const top = (key: 'ppg' | 'rpg' | 'apg' | 'spg' | 'bpg' | 'fgPct') =>
      [...seasonStats]
        .filter((s) => s[key] != null)
        .sort((a, b) => (b[key] ?? 0) - (a[key] ?? 0))
        .slice(0, 5);
    return {
      ppg: top('ppg'),
      rpg: top('rpg'),
      apg: top('apg'),
      fgPct: top('fgPct'),
    };
  }, [seasonStats]);

  const franchiseBestRecords = useMemo(() => {
    return [...standings]
      .sort((a, b) => (b.wins - a.wins) || ((b.diff ?? 0) - (a.diff ?? 0)))
      .slice(0, 8);
  }, [standings]);

  const singleGameRecords = useMemo(() => {
    if (playerGameStats.length === 0) return null;
    return {
      pts: [...playerGameStats].sort((a, b) => b.pts - a.pts).slice(0, 5),
      reb: [...playerGameStats].sort((a, b) => b.reb - a.reb).slice(0, 5),
      ast: [...playerGameStats].sort((a, b) => b.ast - a.ast).slice(0, 5),
    };
  }, [playerGameStats]);

  const mvpHistory = useMemo(
    () =>
      accolades
        .filter((a) => !isAllRookieAward(a.award) && classifyAwardCategory(a.award) === 'MVP')
        .sort((a, b) => (b.seasonNumber ?? 0) - (a.seasonNumber ?? 0)),
    [accolades]
  );

  if (seasons.length === 0 && careerAverages.length === 0 && standings.length === 0) {
    return (
      <EmptyState
        title="League History Archive Empty"
        description="Import your Excel workbook in the Admin Dashboard to populate season summaries, all-time career leaders, single-season records, and award history."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Season Summaries */}
      <section className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
          Season Archive ({seasons.length} Seasons)
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-white/8 text-slate-400">
                <th className="py-2.5 pl-4 pr-2 text-left font-medium">Season</th>
                <th className="py-2.5 px-2 text-left font-medium">Best Record</th>
                <th className="py-2.5 px-2 text-left font-medium">Scoring Leader</th>
                <th className="py-2.5 px-2 text-left font-medium">MVP</th>
                <th className="py-2.5 pl-2 pr-4 text-left font-medium">Champion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {seasons.map((s) => {
                const topTeam = standings
                  .filter((st) => st.seasonId === s.id)
                  .sort((a, b) => b.wins - a.wins)[0];
                const topScorer = seasonStats
                  .filter((st) => st.seasonId === s.id)
                  .sort((a, b) => (b.ppg ?? 0) - (a.ppg ?? 0))[0];
                const mvp = accolades.find(
                  (a) => a.seasonId === s.id && classifyAwardCategory(a.award) === 'MVP'
                );
                const champ = championships.find((c) => c.seasonId === s.id);
                const finalsSeries = playoffSeries.find(
                  (ps) => ps.seasonId === s.id && (ps.conference === 'Finals' || ps.round === 4)
                );
                return (
                  <tr key={s.id} className="hover:bg-white/5">
                    <td className="py-2.5 pl-4 pr-2 font-semibold text-white">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'standings', seasonId: s.id })}
                        className="hover:text-orange-400 transition-colors text-left"
                      >
                        {s.label}
                      </button>
                    </td>
                    <td className="py-2.5 px-2 text-slate-300">
                      {topTeam ? (
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'teams', teamId: topTeam.teamId, seasonId: s.id })}
                          className="hover:text-orange-400 transition-colors text-left"
                        >
                          {topTeam.teamName} ({topTeam.wins}-{topTeam.losses})
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-slate-200">
                      {topScorer ? (
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'players', playerId: topScorer.playerId, tab: 'regular' })}
                          className="hover:text-orange-400 transition-colors text-left"
                        >
                          {topScorer.playerName} ({fmtStat(topScorer.ppg)} PPG)
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-slate-200">
                      {mvp ? (
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'players', playerId: mvp.playerId, tab: 'awards' })}
                          className="hover:text-orange-400 transition-colors text-left font-medium"
                        >
                          {mvp.playerName}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-amber-400 font-medium">
                      {champ?.championTeamName ? (
                        <button
                          type="button"
                          onClick={() =>
                            finalsSeries
                              ? navigate({ page: 'playoffs', seasonId: s.id, seriesId: finalsSeries.id })
                              : navigate({ page: 'teams', teamId: champ.championTeamId, seasonId: s.id })
                          }
                          className="hover:text-amber-300 transition-colors text-left"
                        >
                          {champ.championTeamName}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* All-Time Career Leaders */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">All-Time Career Average Leaders</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { title: 'Career Scoring (PPG)', key: 'ppg' as const, list: allTimeLeaders.ppg },
            { title: 'Career Rebounding (RPG)', key: 'rpg' as const, list: allTimeLeaders.rpg },
            { title: 'Career Playmaking (APG)', key: 'apg' as const, list: allTimeLeaders.apg },
          ].map((col) => (
            <div key={col.key} className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
                {col.title}
              </div>
              <div className="divide-y divide-white/5">
                {col.list.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => navigate({ page: 'players', playerId: c.playerId })}
                    className="w-full px-4 py-2.5 flex items-center justify-between text-xs hover:bg-white/5 text-left"
                  >
                    <span className="text-slate-100 font-medium">
                      <span className="text-slate-500 font-mono-num mr-2">{idx + 1}.</span>
                      {c.playerName}
                    </span>
                    <span className="font-mono-num font-semibold text-white">{fmtStat(c[col.key])}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Single-Season Records & Franchise Win Records */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
            Highest Single-Season Averages
          </div>
          <div className="divide-y divide-white/5 text-xs">
            {[
              { cat: 'Scoring (PPG)', row: singleSeasonRecords.ppg[0], val: fmtStat(singleSeasonRecords.ppg[0]?.ppg) },
              { cat: 'Rebounds (RPG)', row: singleSeasonRecords.rpg[0], val: fmtStat(singleSeasonRecords.rpg[0]?.rpg) },
              { cat: 'Assists (APG)', row: singleSeasonRecords.apg[0], val: fmtStat(singleSeasonRecords.apg[0]?.apg) },
              { cat: 'Field Goal %', row: singleSeasonRecords.fgPct[0], val: fmtPct(singleSeasonRecords.fgPct[0]?.fgPct) },
            ].map((item) => (
              <div key={item.cat} className="px-4 py-3 flex items-center justify-between">
                <span className="text-slate-400">{item.cat}</span>
                {item.row ? (
                  <div className="text-right flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'players', playerId: item.row.playerId, tab: 'regular' })}
                      className="font-semibold text-white hover:text-orange-400 transition-colors"
                    >
                      {item.row.playerName}
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'standings', seasonId: item.row.seasonId })}
                      className="text-slate-400 hover:text-orange-400 transition-colors"
                    >
                      ({item.row.seasonLabel})
                    </button>
                    <span className="font-mono-num font-bold text-orange-400">{item.val}</span>
                  </div>
                ) : (
                  <span className="text-slate-500">—</span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
            Best Franchise Seasons
          </div>
          <div className="divide-y divide-white/5 text-xs">
            {franchiseBestRecords.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                onClick={() => navigate({ page: 'teams', teamId: st.teamId, seasonId: st.seasonId })}
                className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-white/5 text-left"
              >
                <span className="text-slate-100">
                  <span className="text-slate-500 font-mono-num mr-2">{idx + 1}.</span>
                  {st.teamName} <span className="text-slate-400">({st.seasonLabel})</span>
                </span>
                <span className="font-mono-num font-semibold text-white">
                  {st.wins}-{st.losses} <span className="text-slate-400 ml-1">({fmtDiff(st.diff)})</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* MVP History & Single-Game Records */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
            Most Valuable Player History
          </div>
          {mvpHistory.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 text-center">No MVP recipients recorded yet.</div>
          ) : (
            <div className="divide-y divide-white/5 text-xs">
              {mvpHistory.map((m) => (
                <div
                  key={m.id}
                  onClick={() => navigate({ page: 'players', playerId: m.playerId, tab: 'awards' })}
                  className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-white/5 text-left cursor-pointer"
                >
                  <span className="font-medium text-white hover:text-orange-400 transition-colors">{m.playerName}</span>
                  <span className="text-slate-400 flex items-center gap-1.5">
                    {m.teamId ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate({ page: 'teams', teamId: m.teamId!, seasonId: m.seasonId });
                        }}
                        className="hover:text-orange-400 transition-colors"
                      >
                        {m.teamName}
                      </button>
                    ) : (
                      <span>{m.teamName}</span>
                    )}
                    <span>·</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate({ page: 'awards', seasonId: m.seasonId });
                      }}
                      className="hover:text-orange-400 transition-colors"
                    >
                      {m.seasonLabel || m.awardYear}
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
            Single-Game Records
          </div>
          {!singleGameRecords ? (
            <div className="p-6 text-xs text-slate-500 text-center">
              Single-game records will populate automatically once game box scores are entered.
            </div>
          ) : (
            <div className="divide-y divide-white/5 text-xs">
              {singleGameRecords.pts.map((g) => {
                const matchedGame = games.find((gm) => gm.id === g.gameId);
                const opp = g.opponentTeamId ? teamById.get(g.opponentTeamId) : undefined;
                return (
                  <div key={g.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'players', playerId: g.playerId, tab: 'gamelogs' })}
                        className="text-slate-100 hover:text-orange-400 font-medium transition-colors truncate"
                      >
                        {g.playerName || g.playerId}
                      </button>
                      {matchedGame && matchedGame.gameType === 'playoff' ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate({
                              page: 'playoffs',
                              seasonId: matchedGame.seasonId,
                              seriesId: matchedGame.seriesId || undefined,
                              gameId: matchedGame.id,
                            })
                          }
                          className="text-[11px] font-mono-num text-amber-300 hover:text-amber-200 underline underline-offset-2 shrink-0"
                        >
                          PO {matchedGame.awayScore}–{matchedGame.homeScore}
                        </button>
                      ) : g.opponentTeamId ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigate({ page: 'teams', teamId: g.opponentTeamId!, seasonId: g.seasonId })
                          }
                          className="text-[11px] text-slate-400 hover:text-orange-400 transition-colors shrink-0"
                        >
                          vs {opp?.code || g.opponentTeamId}
                        </button>
                      ) : null}
                    </div>
                    <span className="font-mono-num font-bold text-orange-400 shrink-0">{g.pts} PTS</span>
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
