import React, { useMemo, useState } from 'react';
import { GitBranch, LayoutGrid, Trophy } from 'lucide-react';
import { useLeague, type PlayoffSeries } from '../context/LeagueContext';
import { TeamLogo } from '../components/TeamLogo';
import { EmptyState } from '../components/UIPrimitives';
import { getHistoricalSpecForSeason } from '../data/historicalPlayoffs';
import { fmtPct, fmtStat } from '../lib/formatters';

function sortSeriesList(list: PlayoffSeries[]): PlayoffSeries[] {
  return [...list].sort(
    (a, b) =>
      a.round - b.round ||
      (a.matchupSlot ?? 99) - (b.matchupSlot ?? 99) ||
      a.id.localeCompare(b.id)
  );
}

const BRACKET_HEIGHT = 460;

export const PlayoffsPage: React.FC = () => {
  const {
    playoffSeries,
    playoffStats,
    games,
    championships,
    seasons,
    selectedSeasonId,
    setSelectedSeasonId,
    currentSeason,
    teamById,
    navigate,
  } = useLeague();

  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'tree' | 'cards'>('tree');

  const activeSeasonId =
    selectedSeasonId === 'all'
      ? currentSeason?.id || seasons[seasons.length - 1]?.id || ''
      : selectedSeasonId;

  const activeSeasonObj = useMemo(
    () => seasons.find((s) => s.id === activeSeasonId) ?? currentSeason ?? null,
    [seasons, activeSeasonId, currentSeason]
  );

  const seasonSpec = useMemo(
    () => getHistoricalSpecForSeason(activeSeasonObj),
    [activeSeasonObj]
  );

  const seasonSeries = useMemo(
    () => sortSeriesList(playoffSeries.filter((s) => !activeSeasonId || s.seasonId === activeSeasonId)),
    [playoffSeries, activeSeasonId]
  );

  const seasonPlayoffGames = useMemo(
    () => games.filter((g) => g.gameType === 'playoff' && (!activeSeasonId || g.seasonId === activeSeasonId)),
    [games, activeSeasonId]
  );

  const seasonPlayoffPlayerStats = useMemo(
    () =>
      playoffStats
        .filter((s) => !activeSeasonId || s.seasonId === activeSeasonId)
        .sort((a, b) => (b.ppg ?? 0) - (a.ppg ?? 0)),
    [playoffStats, activeSeasonId]
  );

  const activeChamp = useMemo(
    () => championships.find((c) => c.seasonId === activeSeasonId) ?? null,
    [championships, activeSeasonId]
  );

  const selectedSeries = seasonSeries.find((s) => s.id === selectedSeriesId) ?? null;
  const seriesGames = selectedSeries
    ? seasonPlayoffGames.filter((g) => g.seriesId === selectedSeries.id)
    : [];

  const bracketByConference = useMemo(() => {
    const west = {
      1: sortSeriesList(seasonSeries.filter((s) => s.conference === 'West' && s.round === 1)),
      2: sortSeriesList(seasonSeries.filter((s) => s.conference === 'West' && s.round === 2)),
      3: sortSeriesList(seasonSeries.filter((s) => s.conference === 'West' && s.round === 3)),
    };
    const east = {
      1: sortSeriesList(seasonSeries.filter((s) => s.conference === 'East' && s.round === 1)),
      2: sortSeriesList(seasonSeries.filter((s) => s.conference === 'East' && s.round === 2)),
      3: sortSeriesList(seasonSeries.filter((s) => s.conference === 'East' && s.round === 3)),
    };
    const finals = sortSeriesList(seasonSeries.filter((s) => s.conference === 'Finals' || s.round === 4));
    return { west, east, finals };
  }, [seasonSeries]);

  const renderBracketNode = (series: PlayoffSeries | undefined, placeholderLabel = 'TBD') => {
    if (!series) {
      return (
        <div className="w-full h-[76px] rounded-lg bg-[#0D0F14]/70 border border-dashed border-white/10 flex items-center justify-center text-[11px] text-slate-600">
          {placeholderLabel}
        </div>
      );
    }

    const high = series.higherSeedTeamId ? teamById.get(series.higherSeedTeamId) : undefined;
    const low = series.lowerSeedTeamId ? teamById.get(series.lowerSeedTeamId) : undefined;
    const selected = selectedSeriesId === series.id;
    const highWon = Boolean(series.winnerTeamId && series.winnerTeamId === series.higherSeedTeamId);
    const lowWon = Boolean(series.winnerTeamId && series.winnerTeamId === series.lowerSeedTeamId);

    const rows = [
      {
        team: high,
        id: series.higherSeedTeamId,
        rank: series.higherSeedRank,
        wins: series.higherSeedWins ?? 0,
        won: highWon,
      },
      {
        team: low,
        id: series.lowerSeedTeamId,
        rank: series.lowerSeedRank,
        wins: series.lowerSeedWins ?? 0,
        won: lowWon,
      },
    ];

    return (
      <button
        type="button"
        onClick={() => setSelectedSeriesId(selected ? null : series.id)}
        title={`${series.roundName}: ${high?.name || 'TBD'} (${series.higherSeedWins ?? 0}) vs ${low?.name || 'TBD'} (${series.lowerSeedWins ?? 0})`}
        className={`w-full h-[76px] text-left bg-[#12151C] border rounded-lg overflow-hidden transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
          selected
            ? 'border-orange-500 bg-[#171C26]'
            : 'border-white/10 hover:border-white/25 hover:bg-[#151922]'
        }`}
      >
        {rows.map((row, idx) => (
          <div
            key={`${series.id}-row-${idx}`}
            className={`h-[37px] px-2.5 flex items-center justify-between gap-1.5 ${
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
                  row.won ? 'font-bold text-white' : 'font-medium text-slate-400'
                }`}
              >
                {row.team?.code || row.id || 'TBD'}
              </span>
            </div>
            <span
              className={`font-mono-num text-xs font-bold shrink-0 ${
                row.won ? 'text-orange-400' : 'text-slate-500'
              }`}
            >
              {row.wins}
            </span>
          </div>
        ))}
      </button>
    );
  };

  const renderSeriesCard = (series: PlayoffSeries) => {
    const high = series.higherSeedTeamId ? teamById.get(series.higherSeedTeamId) : undefined;
    const low = series.lowerSeedTeamId ? teamById.get(series.lowerSeedTeamId) : undefined;
    const selected = selectedSeriesId === series.id;
    const highWon = Boolean(series.winnerTeamId && series.winnerTeamId === series.higherSeedTeamId);
    const lowWon = Boolean(series.winnerTeamId && series.winnerTeamId === series.lowerSeedTeamId);
    const formatLabel = series.bestOf === 1 ? 'Single Elim' : `Best of ${series.bestOf}`;

    return (
      <button
        key={series.id}
        type="button"
        onClick={() => setSelectedSeriesId(selected ? null : series.id)}
        className={`w-full text-left bg-[#12151C] border rounded-xl p-3.5 space-y-2.5 transition-colors ${
          selected ? 'border-orange-500 bg-[#161B25]' : 'border-white/8 hover:border-white/20'
        }`}
      >
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="font-medium text-slate-400">{formatLabel}</span>
          <span className={series.status === 'completed' ? 'text-emerald-400/90' : 'capitalize'}>
            {series.status === 'completed' ? 'Final' : series.status.replace('_', ' ')}
          </span>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <TeamLogo team={high} size="xs" />
              {series.higherSeedRank != null && (
                <span className="text-[11px] font-mono-num text-slate-500 shrink-0">
                  ({series.higherSeedRank})
                </span>
              )}
              <span className={`text-xs truncate ${highWon ? 'font-bold text-white' : 'text-slate-400'}`}>
                {high?.name || series.higherSeedTeamId || 'TBD'}
              </span>
            </div>
            <span className={`font-mono-num text-sm font-bold shrink-0 ${highWon ? 'text-white' : 'text-slate-500'}`}>
              {series.higherSeedWins ?? 0}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <TeamLogo team={low} size="xs" />
              {series.lowerSeedRank != null && (
                <span className="text-[11px] font-mono-num text-slate-500 shrink-0">
                  ({series.lowerSeedRank})
                </span>
              )}
              <span className={`text-xs truncate ${lowWon ? 'font-bold text-white' : 'text-slate-400'}`}>
                {low?.name || series.lowerSeedTeamId || 'TBD'}
              </span>
            </div>
            <span className={`font-mono-num text-sm font-bold shrink-0 ${lowWon ? 'text-white' : 'text-slate-500'}`}>
              {series.lowerSeedWins ?? 0}
            </span>
          </div>
        </div>
      </button>
    );
  };

  const finalsSeries = bracketByConference.finals[0] ?? null;
  const champTeam = activeChamp?.championTeamId ? teamById.get(activeChamp.championTeamId) : undefined;
  const runnerTeam = activeChamp?.runnerUpTeamId ? teamById.get(activeChamp.runnerUpTeamId) : undefined;

  return (
    <div className="space-y-6">
      <div className="relative rounded-xl overflow-hidden border border-white/10">
        <img
          src="/src/assets/images/playoff_bracket_backdrop_1797490232093.jpg"
          alt="Playoff arena tunnel"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090A0D] via-[#090A0D]/85 to-[#090A0D]/60" />
        <div className="relative p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-orange-400">
              Postseason Architecture {activeSeasonObj ? `· ${activeSeasonObj.label}` : ''}
            </div>
            <h2 className="font-display text-3xl font-bold text-white mt-0.5">
              Playoff Bracket & Finals History
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Single-elimination First Round & Semifinals (1–0), best-of-seven Conference Finals & NBA Finals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {seasons.length > 0 && (
              <div className="flex items-center gap-1 p-1 bg-[#12151C]/90 border border-white/10 rounded-lg">
                {seasons.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedSeasonId(s.id);
                      setSelectedSeriesId(null);
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                      activeSeasonId === s.id
                        ? 'bg-orange-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => navigate({ page: 'admin' })}
              className="px-4 py-2 rounded-lg bg-[#141821] hover:bg-[#1E2432] border border-white/10 text-xs font-medium text-slate-100 whitespace-nowrap"
            >
              Manage Playoff Series
            </button>
          </div>
        </div>
      </div>

      {/* Champion & Key Takeaways Banner */}
      {activeChamp && (
        <section className="bg-[#12151C] border border-amber-500/25 rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-6 flex items-center gap-4">
            <TeamLogo team={champTeam} size="lg" />
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-medium text-amber-400 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                <span>{activeChamp.seasonLabel} NBA Champion</span>
              </div>
              <div className="flex flex-wrap items-baseline gap-2">
                <button
                  type="button"
                  onClick={() => navigate({ page: 'teams', teamId: activeChamp.championTeamId })}
                  className="font-display text-2xl font-bold text-white hover:text-orange-400 transition-colors"
                >
                  {seasonSpec ? `(${seasonSpec.championSeed}) ` : ''}
                  {activeChamp.championTeamName}
                </button>
                {activeChamp.runnerUpTeamName && (
                  <span className="text-xs text-slate-300 font-mono-num">
                    def. {seasonSpec ? `(${seasonSpec.runnerUpSeed}) ` : ''}
                    {activeChamp.runnerUpTeamName}
                    {activeChamp.seriesScore ? `, ${activeChamp.seriesScore}` : ''}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                {activeChamp.finalsMvpPlayerName && (
                  <span>
                    Finals MVP:{' '}
                    <strong className="text-slate-100 font-medium">{activeChamp.finalsMvpPlayerName}</strong>
                  </span>
                )}
                {seasonSpec?.closeoutNote && (
                  <span className="text-slate-300">{seasonSpec.closeoutNote}</span>
                )}
              </div>
            </div>
          </div>

          {seasonSpec?.takeaways && (
            <div className="lg:col-span-6 lg:border-l lg:border-white/8 lg:pl-5 space-y-1">
              <div className="text-[11px] font-semibold text-slate-400">
                Postseason Summary
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{seasonSpec.takeaways}</p>
            </div>
          )}
        </section>
      )}

      {/* Interactive Bracket */}
      {seasonSeries.length === 0 ? (
        <EmptyState
          title="Playoff Bracket Not Populated"
          description="No playoff series matchups have been entered for this season yet. Use the Admin Dashboard to create playoff series, update series wins, and log individual playoff games."
        />
      ) : (
        <div className="space-y-4">
          {/* Bracket Header & Layout Switch */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              Click any series matchup to inspect logged game scores.
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#12151C] border border-white/8 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('tree')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'tree'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>Bracket Tree</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors whitespace-nowrap ${
                  viewMode === 'cards'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Round Grid</span>
              </button>
            </div>
          </div>

          {viewMode === 'tree' ? (
            <section className="bg-[#0D0F14] border border-white/8 rounded-xl p-4 sm:p-5 overflow-x-auto">
              <div className="min-w-[1040px] w-full space-y-3">
                {/* Conference & Round Column Headers */}
                <div className="grid grid-cols-[1fr_20px_1fr_20px_1fr_22px_1.15fr_22px_1fr_20px_1fr_20px_1fr] items-end gap-0 text-center">
                  <div className="col-span-5 pb-2 border-b border-white/8 text-xs font-semibold text-slate-200">
                    Western Conference
                  </div>
                  <div />
                  <div className="pb-2 border-b border-amber-500/35 text-xs font-semibold text-amber-400">
                    NBA Finals
                  </div>
                  <div />
                  <div className="col-span-5 pb-2 border-b border-white/8 text-xs font-semibold text-slate-200">
                    Eastern Conference
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_20px_1fr_20px_1fr_22px_1.15fr_22px_1fr_20px_1fr_20px_1fr] items-center text-center text-[11px] text-slate-400">
                  <span>First Round · 1–0</span>
                  <span />
                  <span>Semis · 1–0</span>
                  <span />
                  <span>Conf. Finals · Bo7</span>
                  <span />
                  <span>Best of 7</span>
                  <span />
                  <span>Conf. Finals · Bo7</span>
                  <span />
                  <span>Semis · 1–0</span>
                  <span />
                  <span>First Round · 1–0</span>
                </div>

                {/* 7-Column Mirrored Bracket Tree with Precision SVG Connectors */}
                <div
                  className="grid grid-cols-[1fr_20px_1fr_20px_1fr_22px_1.15fr_22px_1fr_20px_1fr_20px_1fr] items-stretch"
                  style={{ height: `${BRACKET_HEIGHT}px` }}
                >
                  {/* West Round 1 (4 slots) */}
                  <div className="flex flex-col h-full">
                    {[0, 1, 2, 3].map((slotIdx) => (
                      <div key={`west-r1-${slotIdx}`} className="h-1/4 flex items-center">
                        {renderBracketNode(bracketByConference.west[1][slotIdx])}
                      </div>
                    ))}
                  </div>

                  {/* Connector: West R1 -> West R2 */}
                  <svg
                    viewBox="0 0 28 460"
                    preserveAspectRatio="none"
                    className="w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M 0 57.5 H 14 V 172.5 H 0 M 14 115 H 28"
                      fill="none"
                      stroke="rgba(148,163,184,0.32)"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M 0 287.5 H 14 V 402.5 H 0 M 14 345 H 28"
                      fill="none"
                      stroke="rgba(148,163,184,0.32)"
                      strokeWidth="1.5"
                    />
                  </svg>

                  {/* West Round 2 (2 slots) */}
                  <div className="flex flex-col h-full">
                    {[0, 1].map((slotIdx) => (
                      <div key={`west-r2-${slotIdx}`} className="h-1/2 flex items-center">
                        {renderBracketNode(bracketByConference.west[2][slotIdx])}
                      </div>
                    ))}
                  </div>

                  {/* Connector: West R2 -> West R3 */}
                  <svg
                    viewBox="0 0 28 460"
                    preserveAspectRatio="none"
                    className="w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M 0 115 H 14 V 345 H 0 M 14 230 H 28"
                      fill="none"
                      stroke="rgba(148,163,184,0.32)"
                      strokeWidth="1.5"
                    />
                  </svg>

                  {/* West Round 3 (Conf Finals, 1 slot) */}
                  <div className="flex flex-col h-full">
                    <div className="h-full flex items-center">
                      {renderBracketNode(bracketByConference.west[3][0])}
                    </div>
                  </div>

                  {/* Connector: West R3 -> NBA Finals */}
                  <svg
                    viewBox="0 0 28 460"
                    preserveAspectRatio="none"
                    className="w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M 0 230 H 28"
                      fill="none"
                      stroke="rgba(245,158,11,0.5)"
                      strokeWidth="1.75"
                    />
                  </svg>

                  {/* Center: NBA Finals & Champion Callout */}
                  <div className="relative h-full flex flex-col items-center justify-center">
                    {activeChamp && (
                      <div className="absolute top-[74px] inset-x-0 flex flex-col items-center text-center pointer-events-none">
                        <div className="w-9 h-9 rounded-full bg-amber-500/10 border border-amber-500/35 flex items-center justify-center text-amber-400 mb-1.5">
                          <Trophy className="w-4 h-4" />
                        </div>
                        <div className="text-[11px] font-medium text-amber-400">
                          {activeChamp.seasonLabel} Champion
                        </div>
                        <div className="text-xs font-bold text-white truncate max-w-full px-1">
                          {activeChamp.championTeamName}
                        </div>
                      </div>
                    )}

                    <div className="w-full">
                      {finalsSeries ? (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSeriesId(
                              selectedSeriesId === finalsSeries.id ? null : finalsSeries.id
                            )
                          }
                          className={`w-full rounded-xl bg-[#12151C] border p-2.5 text-left transition-colors ${
                            selectedSeriesId === finalsSeries.id
                              ? 'border-orange-500 bg-[#171C26]'
                              : 'border-amber-500/40 hover:border-amber-400/70'
                          }`}
                        >
                          {[
                            {
                              team: finalsSeries.higherSeedTeamId
                                ? teamById.get(finalsSeries.higherSeedTeamId)
                                : champTeam,
                              rank: finalsSeries.higherSeedRank,
                              wins: finalsSeries.higherSeedWins ?? 0,
                              won: finalsSeries.winnerTeamId === finalsSeries.higherSeedTeamId,
                            },
                            {
                              team: finalsSeries.lowerSeedTeamId
                                ? teamById.get(finalsSeries.lowerSeedTeamId)
                                : runnerTeam,
                              rank: finalsSeries.lowerSeedRank,
                              wins: finalsSeries.lowerSeedWins ?? 0,
                              won: finalsSeries.winnerTeamId === finalsSeries.lowerSeedTeamId,
                            },
                          ].map((row, idx) => (
                            <div
                              key={`finals-row-${idx}`}
                              className={`flex items-center justify-between gap-2 py-1.5 ${
                                idx === 0 ? 'border-b border-white/8' : ''
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <TeamLogo team={row.team} size="xs" />
                                {row.rank != null && (
                                  <span className="text-[10px] font-mono-num text-slate-500 shrink-0">
                                    {row.rank}
                                  </span>
                                )}
                                <span
                                  className={`text-xs truncate ${
                                    row.won ? 'font-bold text-white' : 'font-medium text-slate-400'
                                  }`}
                                >
                                  {row.team?.code || 'TBD'}
                                </span>
                              </div>
                              <span
                                className={`font-mono-num text-sm font-bold shrink-0 ${
                                  row.won ? 'text-amber-400' : 'text-slate-500'
                                }`}
                              >
                                {row.wins}
                              </span>
                            </div>
                          ))}
                        </button>
                      ) : (
                        renderBracketNode(undefined, 'Finals TBD')
                      )}
                    </div>

                    {seasonSpec?.closeoutNote && (
                      <div className="absolute bottom-[108px] inset-x-0 text-center text-[11px] text-slate-400 px-1">
                        {seasonSpec.closeoutNote}
                      </div>
                    )}
                  </div>

                  {/* Connector: NBA Finals <- East R3 */}
                  <svg
                    viewBox="0 0 28 460"
                    preserveAspectRatio="none"
                    className="w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M 0 230 H 28"
                      fill="none"
                      stroke="rgba(245,158,11,0.5)"
                      strokeWidth="1.75"
                    />
                  </svg>

                  {/* East Round 3 (Conf Finals, 1 slot) */}
                  <div className="flex flex-col h-full">
                    <div className="h-full flex items-center">
                      {renderBracketNode(bracketByConference.east[3][0])}
                    </div>
                  </div>

                  {/* Connector: East R3 <- East R2 (mirrored) */}
                  <svg
                    viewBox="0 0 28 460"
                    preserveAspectRatio="none"
                    className="w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M 28 115 H 14 V 345 H 28 M 14 230 H 0"
                      fill="none"
                      stroke="rgba(148,163,184,0.32)"
                      strokeWidth="1.5"
                    />
                  </svg>

                  {/* East Round 2 (2 slots) */}
                  <div className="flex flex-col h-full">
                    {[0, 1].map((slotIdx) => (
                      <div key={`east-r2-${slotIdx}`} className="h-1/2 flex items-center">
                        {renderBracketNode(bracketByConference.east[2][slotIdx])}
                      </div>
                    ))}
                  </div>

                  {/* Connector: East R2 <- East R1 (mirrored) */}
                  <svg
                    viewBox="0 0 28 460"
                    preserveAspectRatio="none"
                    className="w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <path
                      d="M 28 57.5 H 14 V 172.5 H 28 M 14 115 H 0"
                      fill="none"
                      stroke="rgba(148,163,184,0.32)"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M 28 287.5 H 14 V 402.5 H 28 M 14 345 H 0"
                      fill="none"
                      stroke="rgba(148,163,184,0.32)"
                      strokeWidth="1.5"
                    />
                  </svg>

                  {/* East Round 1 (4 slots) */}
                  <div className="flex flex-col h-full">
                    {[0, 1, 2, 3].map((slotIdx) => (
                      <div key={`east-r1-${slotIdx}`} className="h-1/4 flex items-center">
                        {renderBracketNode(bracketByConference.east[1][slotIdx])}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <div className="space-y-6">
              {[
                { label: 'Western Conference Bracket', rounds: bracketByConference.west },
                { label: 'Eastern Conference Bracket', rounds: bracketByConference.east },
              ].map((confBlock) => (
                <section key={confBlock.label} className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-sm font-semibold text-white">{confBlock.label}</h3>
                    <span className="text-[11px] text-slate-400">
                      First Round & Semis: Single Elimination · Conf Finals: Best of 7
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    {[
                      { round: 1 as const, title: 'First Round (1–0)' },
                      { round: 2 as const, title: 'Conference Semifinals (1–0)' },
                      { round: 3 as const, title: 'Conference Finals (Best of 7)' },
                    ].map((col) => {
                      const items = confBlock.rounds[col.round];
                      return (
                        <div key={col.round} className="space-y-2.5">
                          <div className="text-xs font-medium text-slate-400 px-1">{col.title}</div>
                          {items.length === 0 ? (
                            <div className="bg-[#12151C] border border-white/8 rounded-xl p-4 text-xs text-slate-500">
                              Round not scheduled yet
                            </div>
                          ) : (
                            items.map((series) => renderSeriesCard(series))
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          {selectedSeries && (
            <div className="bg-[#12151C] border border-white/10 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  {selectedSeries.roundName} —{' '}
                  {selectedSeries.higherSeedTeamId ? teamById.get(selectedSeries.higherSeedTeamId)?.name : 'TBD'} vs{' '}
                  {selectedSeries.lowerSeedTeamId ? teamById.get(selectedSeries.lowerSeedTeamId)?.name : 'TBD'}
                </h3>
                <span className="text-xs text-slate-400">
                  {selectedSeries.bestOf === 1 ? 'Single Elimination (1–0)' : `Best of ${selectedSeries.bestOf}`}
                </span>
              </div>
              {seriesGames.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Final series score:{' '}
                  <span className="font-mono-num text-slate-200">
                    {teamById.get(selectedSeries.higherSeedTeamId || '')?.code || 'TBD'}{' '}
                    {selectedSeries.higherSeedWins ?? 0}–{selectedSeries.lowerSeedWins ?? 0}{' '}
                    {teamById.get(selectedSeries.lowerSeedTeamId || '')?.code || 'TBD'}
                  </span>
                  . No individual box-score games logged for this series yet.
                </p>
              ) : (
                <div className="divide-y divide-white/5">
                  {seriesGames.map((g) => (
                    <div key={g.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <span className="text-slate-300 font-mono-num">
                          Game {g.gameNumber ?? '—'} · {g.date}
                        </span>
                        {g.notes && <div className="text-[11px] text-slate-400">{g.notes}</div>}
                      </div>
                      <span className="font-mono-num font-semibold text-white">
                        {teamById.get(g.awayTeamId)?.code || g.awayTeamId} {g.awayScore} – {g.homeScore}{' '}
                        {teamById.get(g.homeTeamId)?.code || g.homeTeamId}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Playoff Player Statistics */}
      <section className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
          Postseason Player Leaders
        </div>
        {seasonPlayoffPlayerStats.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No playoff player statistics recorded for this season yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono-num">
              <thead>
                <tr className="border-b border-white/8 text-slate-400 font-sans">
                  <th className="py-2.5 pl-4 pr-2 text-left font-medium">Player</th>
                  <th className="py-2.5 px-2 text-left font-medium">Team</th>
                  <th className="py-2.5 px-2 text-right font-medium">PPG</th>
                  <th className="py-2.5 px-2 text-right font-medium">RPG</th>
                  <th className="py-2.5 px-2 text-right font-medium">APG</th>
                  <th className="py-2.5 px-2 text-right font-medium">FG%</th>
                  <th className="py-2.5 pl-2 pr-4 text-right font-medium">3P%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {seasonPlayoffPlayerStats.slice(0, 20).map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => navigate({ page: 'players', playerId: s.playerId })}
                    className="hover:bg-white/5 cursor-pointer"
                  >
                    <td className="py-2 pl-4 pr-2 font-sans font-medium text-slate-100">{s.playerName}</td>
                    <td className="py-2 px-2 font-sans text-slate-400">{s.teamCode || s.teamName}</td>
                    <td className="py-2 px-2 text-right font-semibold text-white">{fmtStat(s.ppg)}</td>
                    <td className="py-2 px-2 text-right text-slate-300">{fmtStat(s.rpg)}</td>
                    <td className="py-2 px-2 text-right text-slate-300">{fmtStat(s.apg)}</td>
                    <td className="py-2 px-2 text-right text-slate-300">{fmtPct(s.fgPct)}</td>
                    <td className="py-2 pl-2 pr-4 text-right text-slate-300">{fmtPct(s.threePct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Finals History */}
      <section className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200 flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          Championship & Finals MVP History
        </div>
        {championships.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            No championship finals records have been entered yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-white/8 text-slate-400">
                  <th className="py-2.5 pl-4 pr-2 text-left font-medium">Season</th>
                  <th className="py-2.5 px-2 text-left font-medium">Champion</th>
                  <th className="py-2.5 px-2 text-left font-medium">Runner-Up</th>
                  <th className="py-2.5 px-2 text-right font-medium">Series</th>
                  <th className="py-2.5 pl-2 pr-4 text-left font-medium">Finals MVP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {championships.map((c) => {
                  const champLogoTeam = teamById.get(c.championTeamId);
                  const runnerLogoTeam = c.runnerUpTeamId ? teamById.get(c.runnerUpTeamId) : undefined;
                  return (
                    <tr key={c.id} className="hover:bg-white/5">
                      <td className="py-2.5 pl-4 pr-2 font-medium text-slate-100">{c.seasonLabel}</td>
                      <td className="py-2.5 px-2">
                        <button
                          type="button"
                          onClick={() => navigate({ page: 'teams', teamId: c.championTeamId })}
                          className="flex items-center gap-2 font-semibold text-amber-400 hover:text-amber-300"
                        >
                          <TeamLogo team={champLogoTeam} size="xs" />
                          <span>{c.championTeamName}</span>
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-slate-300">
                        {c.runnerUpTeamName ? (
                          <div className="flex items-center gap-2">
                            <TeamLogo team={runnerLogoTeam} size="xs" />
                            <span>{c.runnerUpTeamName}</span>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-200">{c.seriesScore || '—'}</td>
                      <td className="py-2.5 pl-2 pr-4 text-slate-200">{c.finalsMvpPlayerName || '—'}</td>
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
