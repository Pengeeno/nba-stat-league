import React, { useMemo } from 'react';
import { Award, Trophy } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { TeamLogo } from '../components/TeamLogo';
import { EmptyState } from '../components/UIPrimitives';
import { slugifyId } from '../data/franchises';
import { classifyAwardCategory, isAllRookieAward } from '../lib/formatters';

const MAJOR_AWARDS = [
  'MVP',
  'Finals MVP',
  'Defensive Player of the Year',
  'Clutch Player of the Year',
  'Rookie of the Year',
  'Sixth Man of the Year',
  'Most Improved Player',
];

export const AwardsPage: React.FC = () => {
  const {
    accolades,
    championships,
    seasons,
    selectedSeasonId,
    currentSeason,
    playerById,
    teamById,
    navigate,
  } = useLeague();

  const activeSeasonId =
    selectedSeasonId === 'all' ? '' : selectedSeasonId || currentSeason?.id || '';

  const filteredAccolades = useMemo(() => {
    return accolades.filter(
      (a) => !isAllRookieAward(a.award) && (!activeSeasonId || a.seasonId === activeSeasonId)
    );
  }, [accolades, activeSeasonId]);

  const majorWinners = useMemo(() => {
    return MAJOR_AWARDS.map((cat) => ({
      category: cat,
      entries: filteredAccolades.filter((a) => classifyAwardCategory(a.award) === cat),
    }));
  }, [filteredAccolades]);

  const allNbaTeams = useMemo(() => {
    return [
      { title: 'All-NBA First Team', list: filteredAccolades.filter((a) => classifyAwardCategory(a.award) === 'All-NBA First Team') },
      { title: 'All-NBA Second Team', list: filteredAccolades.filter((a) => classifyAwardCategory(a.award) === 'All-NBA Second Team') },
      { title: 'All-NBA Third Team', list: filteredAccolades.filter((a) => classifyAwardCategory(a.award) === 'All-NBA Third Team') },
    ];
  }, [filteredAccolades]);

  const allDefensiveTeams = useMemo(() => {
    const first = filteredAccolades.filter((a) => classifyAwardCategory(a.award) === 'All-Defensive First Team');
    const second = filteredAccolades.filter((a) => classifyAwardCategory(a.award) === 'All-Defensive Second Team');
    const generic = filteredAccolades.filter((a) => classifyAwardCategory(a.award) === 'All-Defensive Team');
    const groups = [
      { title: 'All-Defensive First Team', list: first },
      { title: 'All-Defensive Second Team', list: second },
    ];
    if (generic.length > 0) {
      groups.push({ title: 'All-Defensive Teams', list: generic });
    }
    return groups;
  }, [filteredAccolades]);

  const allStars = useMemo(
    () => filteredAccolades.filter((a) => classifyAwardCategory(a.award) === 'All-Star'),
    [filteredAccolades]
  );

  const otherAccolades = useMemo(() => {
    const known = new Set([
      ...MAJOR_AWARDS,
      'All-NBA First Team',
      'All-NBA Second Team',
      'All-NBA Third Team',
      'All-Defensive First Team',
      'All-Defensive Second Team',
      'All-Defensive Team',
      'All-Star',
      'NBA Champion',
    ]);
    return filteredAccolades.filter((a) => !known.has(classifyAwardCategory(a.award)));
  }, [filteredAccolades]);

  const seasonChamps = useMemo(
    () => championships.filter((c) => !activeSeasonId || c.seasonId === activeSeasonId),
    [championships, activeSeasonId]
  );

  const seasonTitle =
    selectedSeasonId === 'all'
      ? 'All Seasons'
      : seasons.find((s) => s.id === activeSeasonId)?.label || 'Current Season';

  if (accolades.length === 0 && championships.length === 0) {
    return (
      <EmptyState
        title="No Awards Imported Yet"
        description="Upload your Excel workbook's Accolades sheet in the Admin Dashboard to populate MVP, Finals MVP, DPOY, All-NBA, All-Defensive, and All-Star honors."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">League Honors & Accolades ({seasonTitle})</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {filteredAccolades.length} honors recorded · Use the global season selector to switch seasons
          </p>
        </div>
      </div>

      {/* Championships Banner */}
      {seasonChamps.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {seasonChamps.map((champ) => {
            const team = teamById.get(champ.championTeamId);
            return (
              <div
                key={champ.id}
                className="bg-[#12151C] border border-white/10 rounded-xl p-5 flex items-center gap-4"
              >
                <img
                  src="/src/assets/images/championship_trophy_emblem_1797490234524.jpg"
                  alt="Championship trophy"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-lg object-cover border border-white/10 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs text-amber-400 font-medium">{champ.seasonLabel} NBA Champions</div>
                  <button
                    type="button"
                    onClick={() => navigate({ page: 'teams', teamId: champ.championTeamId, seasonId: champ.seasonId })}
                    className="flex items-center gap-2 mt-1 text-left hover:text-orange-400 transition-colors"
                  >
                    <TeamLogo team={team} size="sm" />
                    <span className="font-display text-2xl font-bold text-white truncate">
                      {champ.championTeamName}
                    </span>
                  </button>
                  <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-x-2">
                    {champ.seriesScore && (
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'playoffs', seasonId: champ.seasonId })}
                        className="hover:text-orange-400 transition-colors"
                      >
                        Series: {champ.seriesScore}
                      </button>
                    )}
                    {champ.seriesScore && champ.finalsMvpPlayerName && <span>·</span>}
                    {champ.finalsMvpPlayerName && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'players',
                            playerId: champ.finalsMvpPlayerId || slugifyId(champ.finalsMvpPlayerName!),
                            tab: 'playoffs',
                          })
                        }
                        className="hover:text-orange-400 transition-colors text-left"
                      >
                        Finals MVP: <span className="text-slate-200 font-medium">{champ.finalsMvpPlayerName}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Major Individual Awards */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <Trophy className="w-4 h-4 text-orange-400" />
          Major Individual Awards
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {majorWinners.map((group) => (
            <div key={group.category} className="bg-[#12151C] border border-white/8 rounded-xl p-4 space-y-3">
              <div className="text-xs font-medium text-slate-400">{group.category}</div>
              {group.entries.length === 0 ? (
                <div className="text-xs text-slate-500">Not awarded / unavailable</div>
              ) : (
                <div className="space-y-2.5">
                  {group.entries.map((entry) => {
                    const p = playerById.get(entry.playerId);
                    const t = entry.teamId ? teamById.get(entry.teamId) : undefined;
                    return (
                      <div
                        key={entry.id}
                        onClick={() => navigate({ page: 'players', playerId: entry.playerId })}
                        className="w-full flex items-center justify-between gap-3 text-left hover:bg-white/5 p-1.5 -m-1.5 rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar player={p} name={entry.playerName} team={t} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white hover:text-orange-400 transition-colors truncate">
                              {entry.playerName}
                            </div>
                            <div className="text-xs text-slate-400 truncate flex items-center gap-1">
                              {entry.teamId ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate({ page: 'teams', teamId: entry.teamId!, seasonId: entry.seasonId });
                                  }}
                                  className="hover:text-orange-400 transition-colors"
                                >
                                  {entry.teamName || t?.name || 'League'}
                                </button>
                              ) : (
                                <span>{entry.teamName || t?.name || 'League'}</span>
                              )}
                              <span>·</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate({ page: 'awards', seasonId: entry.seasonId });
                                }}
                                className="hover:text-orange-400 transition-colors"
                              >
                                {entry.seasonLabel || entry.awardYear}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* All-NBA Teams */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {allNbaTeams.map((group) => (
          <div key={group.title} className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">{group.title}</span>
              <span className="text-[11px] text-slate-500">{group.list.length} selections</span>
            </div>
            {group.list.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 text-center">No selections recorded.</div>
            ) : (
              <div className="divide-y divide-white/5">
                {group.list.map((entry) => {
                  const p = playerById.get(entry.playerId);
                  const t = entry.teamId ? teamById.get(entry.teamId) : undefined;
                  return (
                    <div
                      key={entry.id}
                      onClick={() => navigate({ page: 'players', playerId: entry.playerId })}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/5 transition-colors text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar player={p} name={entry.playerName} team={t} size="sm" />
                        <span className="font-medium text-slate-100 hover:text-orange-400 transition-colors truncate">
                          {entry.playerName}
                        </span>
                      </div>
                      <span className="text-slate-400 shrink-0 flex items-center gap-1">
                        {entry.teamId ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate({ page: 'teams', teamId: entry.teamId!, seasonId: entry.seasonId });
                            }}
                            className="hover:text-orange-400 transition-colors"
                          >
                            {t?.code || entry.teamName}
                          </button>
                        ) : (
                          <span>{t?.code || entry.teamName}</span>
                        )}
                        {selectedSeasonId === 'all' && <span>· {entry.seasonLabel}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </section>

      {/* All-Defensive Teams */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {allDefensiveTeams.map((group) => (
          <div key={group.title} className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">{group.title}</span>
              <span className="text-[11px] text-slate-500">{group.list.length} selections</span>
            </div>
            {group.list.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 text-center">No selections recorded.</div>
            ) : (
              <div className="divide-y divide-white/5">
                {group.list.map((entry) => {
                  const p = playerById.get(entry.playerId);
                  const t = entry.teamId ? teamById.get(entry.teamId) : undefined;
                  return (
                    <div
                      key={entry.id}
                      onClick={() => navigate({ page: 'players', playerId: entry.playerId })}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/5 transition-colors text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar player={p} name={entry.playerName} team={t} size="sm" />
                        <span className="font-medium text-slate-100 hover:text-orange-400 transition-colors truncate">
                          {entry.playerName}
                        </span>
                      </div>
                      <span className="text-slate-400 shrink-0 flex items-center gap-1">
                        {entry.teamId ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate({ page: 'teams', teamId: entry.teamId!, seasonId: entry.seasonId });
                            }}
                            className="hover:text-orange-400 transition-colors"
                          >
                            {t?.code || entry.teamName}
                          </button>
                        ) : (
                          <span>{t?.code || entry.teamName}</span>
                        )}
                        {selectedSeasonId === 'all' && <span>· {entry.seasonLabel}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ))}
      </section>

      {/* All-Star Selections */}
      <section className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-200 flex items-center gap-2">
            <Award className="w-4 h-4 text-orange-400" />
            All-Star Selections ({allStars.length})
          </span>
        </div>
        {allStars.length === 0 ? (
          <div className="p-6 text-xs text-slate-500 text-center">No All-Star selections recorded for {seasonTitle}.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 sm:gap-px bg-white/5">
            {allStars.map((entry) => {
              const p = playerById.get(entry.playerId);
              const t = entry.teamId ? teamById.get(entry.teamId) : undefined;
              return (
                <div
                  key={entry.id}
                  onClick={() => navigate({ page: 'players', playerId: entry.playerId })}
                  className="bg-[#12151C] hover:bg-[#171B24] px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors text-xs cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar player={p} name={entry.playerName} team={t} size="sm" />
                    <div className="min-w-0">
                      <div className="font-medium text-slate-100 hover:text-orange-400 transition-colors truncate">
                        {entry.playerName}
                      </div>
                      {entry.teamId ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate({ page: 'teams', teamId: entry.teamId!, seasonId: entry.seasonId });
                          }}
                          className="text-[11px] text-slate-400 hover:text-orange-400 transition-colors truncate block text-left"
                        >
                          {entry.teamName || t?.name}
                        </button>
                      ) : (
                        <div className="text-[11px] text-slate-400 truncate">{entry.teamName || t?.name}</div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate({ page: 'awards', seasonId: entry.seasonId });
                    }}
                    className="text-[11px] font-mono-num text-slate-500 hover:text-orange-400 transition-colors shrink-0"
                  >
                    {entry.seasonLabel || entry.awardYear}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {otherAccolades.length > 0 && (
        <section className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 text-xs font-semibold text-slate-200">
            Additional Accolades ({otherAccolades.length})
          </div>
          <div className="divide-y divide-white/5">
            {otherAccolades.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => navigate({ page: 'players', playerId: entry.playerId })}
                className="w-full px-4 py-2.5 flex items-center justify-between text-xs text-left hover:bg-white/5 transition-colors"
              >
                <span className="font-medium text-slate-100 hover:text-orange-400">{entry.playerName}</span>
                <span className="text-slate-300">{entry.award}</span>
                <span className="text-slate-500 font-mono-num">{entry.seasonLabel || entry.awardYear}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
