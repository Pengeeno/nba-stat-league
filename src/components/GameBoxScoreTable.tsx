import React from 'react';
import { useLeague, type Game, type PlayerGameStat } from '../context/LeagueContext';
import { TeamLogo } from './TeamLogo';
import { fmtInt } from '../lib/formatters';

interface GameBoxScoreTableProps {
  game: Game;
  stats: PlayerGameStat[];
  compact?: boolean;
}

export const GameBoxScoreTable: React.FC<GameBoxScoreTableProps> = ({ game, stats, compact = false }) => {
  const { teamById, playerById, navigate } = useLeague();
  const awayTeam = teamById.get(game.awayTeamId);
  const homeTeam = teamById.get(game.homeTeamId);

  const awayStats = stats
    .filter((s) => s.teamId === game.awayTeamId)
    .sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0));
  const homeStats = stats
    .filter((s) => s.teamId === game.homeTeamId)
    .sort((a, b) => (b.pts ?? 0) - (a.pts ?? 0));

  if (stats.length === 0) {
    return (
      <div className="px-3 py-4 text-xs text-slate-500 text-center bg-[#0D0F14] rounded-lg border border-white/6">
        No individual box-score lines entered for this game yet.
      </div>
    );
  }

  const sections = [
    { team: awayTeam, teamId: game.awayTeamId, score: game.awayScore, rows: awayStats },
    { team: homeTeam, teamId: game.homeTeamId, score: game.homeScore, rows: homeStats },
  ].filter((sec) => sec.rows.length > 0);

  return (
    <div className={`grid grid-cols-1 ${sections.length > 1 && !compact ? 'xl:grid-cols-2' : ''} gap-3`}>
      {sections.map((sec) => (
        <div
          key={sec.teamId}
          className="bg-[#0D0F14] border border-white/8 rounded-lg overflow-hidden"
        >
          <div className="px-3 py-2 border-b border-white/8 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => navigate({ page: 'teams', teamId: sec.teamId, seasonId: game.seasonId })}
              className="inline-flex items-center gap-2 text-xs font-semibold text-white hover:text-orange-400 transition-colors"
            >
              <TeamLogo team={sec.team} size="xs" />
              <span>{sec.team?.name || sec.teamId}</span>
            </button>
            <span className="font-mono-num text-xs font-bold text-slate-200">
              {game.awayScore > 0 || game.homeScore > 0 ? `${sec.score} PTS` : 'Score TBD'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] font-mono-num">
              <thead>
                <tr className="border-b border-white/6 text-slate-400 font-sans">
                  <th className="py-1.5 pl-3 pr-2 text-left font-medium">Player</th>
                  <th className="py-1.5 px-1.5 text-right font-medium">MIN</th>
                  <th className="py-1.5 px-1.5 text-right font-medium">PTS</th>
                  <th className="py-1.5 px-1.5 text-right font-medium">REB</th>
                  <th className="py-1.5 px-1.5 text-right font-medium">AST</th>
                  <th className="py-1.5 px-1.5 text-right font-medium">STL</th>
                  <th className="py-1.5 pl-1.5 pr-3 text-right font-medium">BLK</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sec.rows.map((row) => {
                  const player = playerById.get(row.playerId);
                  return (
                    <tr key={row.id} className="hover:bg-white/5 transition-colors">
                      <td className="py-1.5 pl-3 pr-2 font-sans">
                        <button
                          type="button"
                          onClick={() =>
                            navigate({ page: 'players', playerId: row.playerId, tab: 'gamelogs' })
                          }
                          className="text-slate-100 hover:text-orange-400 font-medium transition-colors text-left whitespace-nowrap"
                        >
                          {row.playerName || player?.name || row.playerId}
                        </button>
                      </td>
                      <td className="py-1.5 px-1.5 text-right text-slate-400">{fmtInt(row.min)}</td>
                      <td className="py-1.5 px-1.5 text-right font-semibold text-white">{row.pts}</td>
                      <td className="py-1.5 px-1.5 text-right text-slate-200">{row.reb}</td>
                      <td className="py-1.5 px-1.5 text-right text-slate-200">{row.ast}</td>
                      <td className="py-1.5 px-1.5 text-right text-slate-300">{fmtInt(row.stl)}</td>
                      <td className="py-1.5 pl-1.5 pr-3 text-right text-slate-300">{fmtInt(row.blk)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
};
