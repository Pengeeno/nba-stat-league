import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { TeamLogo } from './TeamLogo';
import { PlayerAvatar } from './PlayerAvatar';

export const GlobalSearchModal: React.FC = () => {
  const { searchOpen, setSearchOpen, players, teams, teamById, navigate } = useLeague();
  const [queryText, setQueryText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      setQueryText('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  const results = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) {
      return {
        teams: teams.slice(0, 6),
        players: [...players].sort((a, b) => a.name.localeCompare(b.name)).slice(0, 8),
      };
    }
    const matchedTeams = teams
      .filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.code.toLowerCase().includes(q) ||
          (t.city || '').toLowerCase().includes(q)
      )
      .slice(0, 6);
    const matchedPlayers = players
      .filter((p) => {
        const team = p.currentTeamId ? teamById.get(p.currentTeamId) : undefined;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.primaryPos || '').toLowerCase().includes(q) ||
          (team?.name || '').toLowerCase().includes(q) ||
          (team?.code || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 10);
    return { teams: matchedTeams, players: matchedPlayers };
  }, [queryText, teams, players, teamById]);

  if (!searchOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-start justify-center pt-[10vh] px-4"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-[#12151C] border border-white/15 rounded-xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search players, teams, codes, or positions..."
            className="w-full bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-200 rounded-md hover:bg-white/5 transition-colors"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-white/5">
          {results.teams.length > 0 && (
            <div className="p-3">
              <div className="px-2 pb-2 text-xs font-medium text-slate-400">Franchises</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {results.teams.map((team) => (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => {
                      navigate({ page: 'teams', teamId: team.id });
                      setSearchOpen(false);
                    }}
                    className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/5 text-left transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <TeamLogo team={team} size="sm" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-100 truncate">{team.name}</div>
                        <div className="text-xs text-slate-400">
                          {team.code} · {team.conference}ern Conference
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.players.length > 0 && (
            <div className="p-3">
              <div className="px-2 pb-2 text-xs font-medium text-slate-400">Players</div>
              <div className="space-y-1">
                {results.players.map((player) => {
                  const team = player.currentTeamId ? teamById.get(player.currentTeamId) : undefined;
                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => {
                        navigate({ page: 'players', playerId: player.id });
                        setSearchOpen(false);
                      }}
                      className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg hover:bg-white/5 text-left transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar player={player} team={team} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-100 truncate">{player.name}</div>
                          <div className="text-xs text-slate-400 truncate">
                            {[
                              team?.code || 'FA',
                              player.primaryPos,
                              player.jerseyNumber ? `#${player.jerseyNumber}` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results.teams.length === 0 && results.players.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-400">
              No matching players or teams found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
