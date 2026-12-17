import React, { useMemo } from 'react';
import { Award, Trophy } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { TeamLogo } from '../components/TeamLogo';
import { EmptyState } from '../components/UIPrimitives';
import { classifyAwardCategory, isAllRookieAward } from '../lib/formatters';

const MAJOR_AWARDS = [
  'MVP',
  'Finals MVP',
  'Defensive Player of the Year',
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
      { title: 'All-Defensive Teams', list: filteredAccolades.filter((a) => classifyAwardCategory(a.award) === 'All-Defensive Team') },
    ];
  }, [filteredAccolades]);

  const allStars = useMemo(
    () => filteredAccolades.filter((a) => classifyAwardCategory(a.award) === 'All-Star'),
    [filteredAccolades]
  );

  const otherAccolades = useMemo(() => {
    const known = new Set([...MAJOR_AWARDS, 'All-NBA First Team', 'All-NBA Second Team', 'All-NBA Third Team', 'All-Defensive Team', 'All-Star', 'NBA Champion']);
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
                    onClick={() => navigate({ page: 'teams', teamId: champ.championTeamId })}
                    className="flex items-center gap-2 mt-1 text-left hover:text-orange-400 transition-colors"
                  >
                    <TeamLogo team={team} size="sm" />
                    <span className="font-display text-2xl font-bold text-white truncate">
                      {champ.championTeamName}
                    </span>
                  </button>
                  <div className="text-xs text-slate-400 mt-1">
                    {[
                      champ.seriesScore ? `Series: ${champ.seriesScore}` : null,
                      champ.finalsMvpPlayerName ? `Finals MVP: ${champ.finalsMvpPlayerName}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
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
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => navigate({ page: 'players', playerId: entry.playerId })}
                        className="w-full flex items-center justify-between gap-3 text-left hover:bg-white/5 p-1.5 -m-1.5 rounded-lg transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar player={p} name={entry.playerName} team={t} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate">{entry.playerName}</div>
                            <div className="text-xs text-slate-400 truncate">
                              {entry.teamName || t?.name || 'League'} · {entry.seasonLabel || entry.awardYear}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* All-NBA & All-Defensive Teams */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => navigate({ page: 'players', playerId: entry.playerId })}
                      className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/5 transition-colors text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar player={p} name={entry.playerName} team={t} size="sm" />
                        <span className="font-medium text-slate-100 truncate">{entry.playerName}</span>
                      </div>
                      <span className="text-slate-400 shrink-0">
                        {t?.code || entry.teamName} {selectedSeasonId === 'all' ? `· ${entry.seasonLabel}` : ''}
                      </span>
                    </button>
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
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => navigate({ page: 'players', playerId: entry.playerId })}
                  className="bg-[#12151C] hover:bg-[#171B24] px-4 py-3 flex items-center justify-between gap-2 text-left transition-colors text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PlayerAvatar player={p} name={entry.playerName} team={t} size="sm" />
                    <div className="min-w-0">
                      <div className="font-medium text-slate-100 truncate">{entry.playerName}</div>
                      <div className="text-[11px] text-slate-400 truncate">{entry.teamName || t?.name}</div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono-num text-slate-500 shrink-0">
                    {entry.seasonLabel || entry.awardYear}
                  </span>
                </button>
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
              <div key={entry.id} className="px-4 py-2.5 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => navigate({ page: 'players', playerId: entry.playerId })}
                  className="font-medium text-slate-100 hover:text-orange-400"
                >
                  {entry.playerName}
                </button>
                <span className="text-slate-300">{entry.award}</span>
                <span className="text-slate-500 font-mono-num">{entry.seasonLabel || entry.awardYear}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
