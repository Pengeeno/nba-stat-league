import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  GitCompare,
  Home,
  ListOrdered,
  Medal,
  Menu,
  Search,
  Settings,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import type { PageRoute } from '../types/league';
import { GlobalSearchModal } from './GlobalSearchModal';

const NAV_ITEMS: { page: PageRoute['page']; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { page: 'overview', label: 'Overview', icon: Home },
  { page: 'standings', label: 'Standings', icon: ListOrdered },
  { page: 'players', label: 'Players', icon: Users },
  { page: 'teams', label: 'Teams', icon: Shield },
  { page: 'leaders', label: 'Leaderboards', icon: BarChart3 },
  { page: 'awards', label: 'Awards', icon: Award },
  { page: 'playoffs', label: 'Playoffs', icon: Trophy },
  { page: 'nbacup', label: 'NBA Cup', icon: Medal },
  { page: 'compare', label: 'Compare', icon: GitCompare },
  { page: 'history', label: 'History & Records', icon: BookOpen },
];

const PAGE_TITLES: Record<PageRoute['page'], string> = {
  overview: 'League Overview',
  players: 'Player Directory',
  teams: 'Franchises',
  standings: 'Conference Standings',
  leaders: 'Statistical Leaderboards',
  awards: 'Awards & Honors',
  playoffs: 'Playoffs & Bracket',
  nbacup: 'NBA Cup',
  compare: 'Player Comparison',
  history: 'League History & Records',
  admin: 'Admin Dashboard',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    route,
    navigate,
    seasons,
    selectedSeasonId,
    setSelectedSeasonId,
    setSearchOpen,
    isAdmin,
    user,
    signInAdmin,
    authError,
    signingIn,
    clearAuthError,
  } = useLeague();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (page: PageRoute['page']) => {
    navigate({ page } as PageRoute);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#090A0D] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:fixed lg:inset-y-0 bg-[#0D0F14] border-r border-white/8 z-30">
        <div className="h-14 px-5 flex items-center border-b border-white/8">
          <button
            type="button"
            onClick={() => handleNav('overview')}
            className="font-display text-xl font-bold tracking-wide text-white whitespace-nowrap shrink-0 hover:text-orange-400 transition-colors"
          >
            BASELINE
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map(({ page, label, icon: Icon }) => {
            const active = route.page === page;
            return (
              <button
                key={page}
                type="button"
                onClick={() => handleNav(page)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-orange-600/15 text-orange-400'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/8">
          <button
            type="button"
            onClick={() => handleNav('admin')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              route.page === 'admin'
                ? 'bg-orange-600 text-white'
                : 'text-slate-300 bg-[#141821] hover:bg-[#1C212E] border border-white/8'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Admin Dashboard</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 h-full bg-[#0D0F14] border-r border-white/10 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-white/8">
              <span className="font-display text-xl font-bold tracking-wide text-white">
                BASELINE
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-400 hover:text-white"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map(({ page, label, icon: Icon }) => {
                const active = route.page === page;
                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => handleNav(page)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-orange-600/15 text-orange-400'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
              <div className="pt-3 mt-3 border-t border-white/8">
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    route.page === 'admin'
                      ? 'bg-orange-600 text-white'
                      : 'text-slate-200 bg-[#141821] hover:bg-[#1C212E]'
                  }`}
                >
                  <Settings className="w-4 h-4 shrink-0" />
                  <span>Admin Dashboard</span>
                </button>
              </div>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-14 bg-[#090A0D]/90 backdrop-blur-md border-b border-white/8 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-300 hover:text-white rounded-lg hover:bg-white/5"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-semibold text-slate-100 truncate">
              {PAGE_TITLES[route.page]}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#12151C] hover:bg-[#181C26] border border-white/10 text-xs text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Search players & teams</span>
              <span className="hidden md:inline text-[11px] font-mono-num text-slate-500">⌘K</span>
            </button>

            <select
              aria-label="Season selector"
              value={selectedSeasonId}
              onChange={(e) => setSelectedSeasonId(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-[#12151C] border border-white/10 text-xs font-medium text-slate-200 focus:outline-none focus:border-orange-500 whitespace-nowrap shrink-0"
            >
              {seasons.length === 0 ? (
                <option value="all">No Seasons</option>
              ) : (
                <>
                  {seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} {s.isCurrent ? '(Current)' : ''}
                    </option>
                  ))}
                  <option value="all">All Seasons</option>
                </>
              )}
            </select>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className="px-3 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                Admin
              </button>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => (user ? handleNav('admin') : signInAdmin())}
                className="hidden sm:inline-flex px-3 py-1.5 rounded-lg bg-[#12151C] hover:bg-[#181C26] disabled:opacity-60 border border-white/10 text-xs font-medium text-slate-300 transition-colors whitespace-nowrap shrink-0"
              >
                {user ? 'Account' : signingIn ? 'Signing in...' : 'Admin Sign In'}
              </button>
            )}
          </div>
        </header>

        {authError && (
          <div className="sticky top-14 z-20 mx-4 lg:mx-6 mt-3 bg-rose-950/95 backdrop-blur-sm border border-rose-500/45 rounded-lg px-4 py-2.5 flex items-start justify-between gap-3 text-xs text-rose-100 shadow-lg">
            <span className="leading-relaxed break-words">{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="text-rose-200 hover:text-white shrink-0 font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 px-4 lg:px-6 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <GlobalSearchModal />
    </div>
  );
};
