import React, { useMemo, useState } from 'react';
import { useLeague } from '../context/LeagueContext';
import { TeamLogo } from '../components/TeamLogo';
import { EmptyState } from '../components/UIPrimitives';
import { fmtDiff, fmtStat, fmtWinPct } from '../lib/formatters';

export const StandingsPage: React.FC = () => {
  const { standings, seasons, selectedSeasonId, setSelectedSeasonId, currentSeason, teamById, navigate } = useLeague();
  const [confView, setConfView] = useState<'both' | 'East' | 'West'>('both');

  const activeSeasonId =
    selectedSeasonId === 'all' ? currentSeason?.id || seasons[seasons.length - 1]?.id || '' : selectedSeasonId;

  const activeSeasonLabel =
    seasons.find((s) => s.id === activeSeasonId)?.label || 'Current Season';

  const { east, west } = useMemo(() => {
    const filtered = standings.filter((s) => !activeSeasonId || s.seasonId === activeSeasonId);
    return {
      east: filtered.filter((s) => s.conference === 'East').sort((a, b) => a.rank - b.rank),
      west: filtered.filter((s) => s.conference === 'West').sort((a, b) => a.rank - b.rank),
    };
  }, [standings, activeSeasonId]);

  if (standings.length === 0) {
    return (
      <EmptyState
        title="No Standings Recorded"
        description="Upload your Excel workbook's Team Standings sheet in the Admin Dashboard to populate Eastern and Western Conference standings."
      />
    );
  }

  const tables =
    confView === 'East'
      ? [{ title: 'Eastern Conference', rows: east }]
      : confView === 'West'
        ? [{ title: 'Western Conference', rows: west }]
        : [
            { title: 'Eastern Conference', rows: east },
            { title: 'Western Conference', rows: west },
          ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-semibold text-white">{activeSeasonLabel} Conference Standings</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Custom conference alignment · Top 8 qualify for playoffs (7–10 Play-In eligible)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {seasons.length > 0 && (
            <div className="flex items-center gap-1 p-1 bg-[#12151C] border border-white/8 rounded-lg">
              {seasons.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSeasonId(s.id)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    activeSeasonId === s.id
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1 p-1 bg-[#12151C] border border-white/8 rounded-lg">
            {(['both', 'East', 'West'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setConfView(tab)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  confView === tab ? 'bg-orange-600 text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {tab === 'both' ? 'Both Conferences' : `${tab}ern`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tables.map((section) => (
        <div key={section.title} className="bg-[#12151C] border border-white/8 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">{section.title}</span>
            <span className="text-[11px] text-slate-500">{section.rows.length} Franchises</span>
          </div>

          {section.rows.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">
              No standings rows found for {section.title} in {activeSeasonLabel}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/8 text-slate-400">
                    <th className="py-2.5 pl-4 pr-2 text-left font-medium">#</th>
                    <th className="py-2.5 px-2 text-left font-medium">Team</th>
                    <th className="py-2.5 px-2 text-right font-medium">W</th>
                    <th className="py-2.5 px-2 text-right font-medium">L</th>
                    <th className="py-2.5 px-2 text-right font-medium">WIN%</th>
                    <th className="py-2.5 px-2 text-right font-medium">GB</th>
                    <th className="py-2.5 px-2 text-right font-medium">HOME</th>
                    <th className="py-2.5 px-2 text-right font-medium">ROAD</th>
                    <th className="py-2.5 px-2 text-right font-medium">CONF</th>
                    <th className="py-2.5 px-2 text-right font-medium">DIV</th>
                    <th className="py-2.5 px-2 text-right font-medium">PPG</th>
                    <th className="py-2.5 px-2 text-right font-medium">PAPG</th>
                    <th className="py-2.5 px-2 text-right font-medium">DIFF</th>
                    <th className="py-2.5 pl-2 pr-4 text-right font-medium">STRK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {section.rows.map((row) => {
                    const team = teamById.get(row.teamId);
                    const isPlayoffCutoff = row.rank === 6 || row.rank === 10;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => navigate({ page: 'teams', teamId: row.teamId, seasonId: activeSeasonId || undefined })}
                        className={`hover:bg-white/5 cursor-pointer transition-colors ${
                          isPlayoffCutoff ? 'border-b border-dashed border-orange-500/40' : ''
                        }`}
                      >
                        <td className="py-2.5 pl-4 pr-2 font-mono-num text-slate-400">{row.rank}</td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2.5">
                            <TeamLogo team={team} code={row.code || undefined} size="sm" />
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-100 whitespace-nowrap">{row.teamName}</span>
                              {row.code && (
                                <span className="ml-1.5 text-[11px] text-slate-500 font-mono-num">{row.code}</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num font-semibold text-white">{row.wins}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-400">{row.losses}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-200">
                          {fmtWinPct(row.winPct, row.wins, row.losses)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-400">{row.gb || '—'}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{row.home || '—'}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{row.road || '—'}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{row.conf || '—'}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{row.div || '—'}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-200">{fmtStat(row.ppg)}</td>
                        <td className="py-2.5 px-2 text-right font-mono-num text-slate-300">{fmtStat(row.papg)}</td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono-num font-medium ${
                            (row.diff ?? 0) > 0
                              ? 'text-emerald-400'
                              : (row.diff ?? 0) < 0
                                ? 'text-rose-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {fmtDiff(row.diff)}
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right font-mono-num text-slate-300">{row.streak || '—'}</td>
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
  );
};
