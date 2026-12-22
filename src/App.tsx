import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { TableSkeleton } from './components/UIPrimitives';
import { LeagueProvider, useLeague } from './context/LeagueContext';
import { OverviewPage } from './pages/OverviewPage';
import { PlayersPage } from './pages/PlayersPage';
import { TeamsPage } from './pages/TeamsPage';
import { StandingsPage } from './pages/StandingsPage';
import { LeadersPage } from './pages/LeadersPage';
import { AwardsPage } from './pages/AwardsPage';
import { PlayoffsPage } from './pages/PlayoffsPage';
import { NbaCupPage } from './pages/NbaCupPage';
import { ComparePage } from './pages/ComparePage';
import { HistoryPage } from './pages/HistoryPage';
import { AdminPage } from './pages/AdminPage';

function LeagueRouter() {
  const { route, loading, error, refreshData } = useLeague();

  if (loading) {
    return (
      <div className="space-y-4">
        <TableSkeleton rows={8} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[#12151C] border border-rose-500/30 rounded-xl p-6 max-w-xl mx-auto my-8 space-y-3">
        <h2 className="text-base font-semibold text-rose-300">Unable to Load League Database</h2>
        <p className="text-xs text-slate-400 leading-relaxed">{error}</p>
        <button
          type="button"
          onClick={() => refreshData()}
          className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  switch (route.page) {
    case 'overview':
      return <OverviewPage />;
    case 'players':
      return <PlayersPage initialPlayerId={route.playerId} initialTab={route.tab} />;
    case 'teams':
      return <TeamsPage initialTeamId={route.teamId} initialSeasonId={route.seasonId} />;
    case 'standings':
      return <StandingsPage />;
    case 'leaders':
      return <LeadersPage />;
    case 'awards':
      return <AwardsPage />;
    case 'playoffs':
      return (
        <PlayoffsPage
          initialSeasonId={route.seasonId}
          initialSeriesId={route.seriesId}
          initialGameId={route.gameId}
        />
      );
    case 'nbacup':
      return <NbaCupPage />;
    case 'compare':
      return <ComparePage />;
    case 'history':
      return <HistoryPage />;
    case 'admin':
      return <AdminPage />;
    default:
      return <OverviewPage />;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <LeagueProvider>
        <AppShell>
          <LeagueRouter />
        </AppShell>
      </LeagueProvider>
    </ErrorBoundary>
  );
}
