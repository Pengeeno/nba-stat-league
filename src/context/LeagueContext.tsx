import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, PRIMARY_ADMIN_EMAIL } from '../lib/firebase';
import { loadLeagueDataset, type LeagueDataset } from '../lib/firestoreService';
import { applyHistoricalPlayoffsFallback } from '../data/historicalPlayoffs';
import { applyPlayoffs2026Fallback } from '../data/playoffs2026_27';
import { applyStandings2026Fallback } from '../data/standings2026_27';
import { applyAwards2026Fallback } from '../data/awards2026_27';
import type {
  Accolade,
  CareerAverage,
  Championship,
  Game,
  MediaAsset,
  NbaCup,
  NbaCupGame,
  PageRoute,
  Player,
  PlayerGameStat,
  PlayerSeasonProfile,
  PlayoffSeries,
  Season,
  SeasonStat,
  Team,
  TeamStanding,
  Transfer,
} from '../types/league';

interface LeagueContextValue extends LeagueDataset {
  loading: boolean;
  error: string | null;
  authReady: boolean;
  authError: string | null;
  signingIn: boolean;
  clearAuthError: () => void;
  user: User | null;
  isAdmin: boolean;
  route: PageRoute;
  selectedSeasonId: string;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  setSelectedSeasonId: (seasonId: string) => void;
  navigate: (route: PageRoute) => void;
  refreshData: () => Promise<void>;
  signInAdmin: () => Promise<void>;
  signOutAdmin: () => Promise<void>;
  teamById: Map<string, Team>;
  playerById: Map<string, Player>;
  seasonById: Map<string, Season>;
  mediaByEntityId: Map<string, MediaAsset>;
  currentSeason: Season | null;
  firestoreDataset: LeagueDataset;
}

const emptyDataset: LeagueDataset = {
  seasons: [],
  teams: [],
  players: [],
  playerSeasonProfiles: [],
  seasonStats: [],
  playoffStats: [],
  careerAverages: [],
  standings: [],
  accolades: [],
  playoffSeries: [],
  games: [],
  playerGameStats: [],
  transfers: [],
  championships: [],
  nbaCups: [],
  nbaCupGames: [],
  mediaAssets: [],
};

const LeagueContext = createContext<LeagueContextValue | null>(null);

export function LeagueProvider({ children }: { children: React.ReactNode }) {
  const [rawDataset, setRawDataset] = useState<LeagueDataset>(emptyDataset);
  const dataset = useMemo(
    () =>
      applyPlayoffs2026Fallback(
        applyAwards2026Fallback(
          applyStandings2026Fallback(applyHistoricalPlayoffsFallback(rawDataset))
        )
      ),
    [rawDataset]
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [route, setRoute] = useState<PageRoute>({ page: 'overview' });
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);

  const isAdmin = Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase()
  );

  const refreshData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadLeagueDataset();
      setRawDataset(data);
      setSelectedSeasonId((prev) => {
        if (prev && (prev === 'all' || data.seasons.some((s) => s.id === prev))) return prev;
        const curr = data.seasons.find((s) => s.isCurrent) ?? data.seasons[data.seasons.length - 1];
        return curr ? curr.id : 'all';
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load league database');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        setUser(firebaseUser);
        setAuthReady(true);
        if (firebaseUser) setAuthError(null);
      },
      (err) => {
        const code = (err as { code?: string })?.code || 'unknown';
        console.error('Firebase Auth state error:', code, err);
        setAuthError(`Authentication service error (${code}): ${err.message}`);
        setAuthReady(true);
      }
    );
    return unsub;
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const navigate = useCallback((next: PageRoute) => {
    if ('seasonId' in next && next.seasonId) {
      setSelectedSeasonId(next.seasonId);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const signInAdmin = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || 'unknown';
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Google Sign-In failed:', code, err);
      const host = window.location.hostname || 'this domain';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          `Your browser blocked the Google Sign-In popup (${code}). Allow popups for ${host} or open the app in a new tab and try again.`
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Domain "${host}" is not authorized for Google Sign-In (${code}). Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, or sign in from an authorized URL.`
        );
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(
          `Sign-in popup was closed before completing (${code}). Please try again and finish selecting your Google account.`
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError(
          `Network error while contacting Google Sign-In (${code}). Check your internet connection or VPN/ad-blocker and try again.`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          `Google Sign-In is currently disabled for this Firebase project (${code}). Enable Google under Firebase Console → Authentication → Sign-in method.`
        );
      } else if (code === 'auth/web-storage-unsupported') {
        setAuthError(
          `Browser storage/cookies are blocked in this window (${code}). Enable cookies or open the app directly in its own browser tab.`
        );
      } else if (code === 'auth/user-disabled') {
        setAuthError(`This Google account has been disabled in Firebase Authentication (${code}).`);
      } else if (code === 'auth/internal-error') {
        setAuthError(
          `Google Sign-In hit an internal error (${code}). Try opening the app in a standalone tab with third-party cookies allowed for accounts.google.com.`
        );
      } else {
        setAuthError(`Unable to sign in with Google (${code}): ${msg}`);
      }
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutAdmin = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const teamById = useMemo(() => {
    const map = new Map<string, Team>();
    for (const t of dataset.teams) map.set(t.id, t);
    return map;
  }, [dataset.teams]);

  const playerById = useMemo(() => {
    const map = new Map<string, Player>();
    for (const p of dataset.players) map.set(p.id, p);
    return map;
  }, [dataset.players]);

  const seasonById = useMemo(() => {
    const map = new Map<string, Season>();
    for (const s of dataset.seasons) map.set(s.id, s);
    return map;
  }, [dataset.seasons]);

  const mediaByEntityId = useMemo(() => {
    const map = new Map<string, MediaAsset>();
    for (const m of dataset.mediaAssets) map.set(m.entityId, m);
    return map;
  }, [dataset.mediaAssets]);

  const currentSeason = useMemo(() => {
    if (dataset.seasons.length === 0) return null;
    if (selectedSeasonId && selectedSeasonId !== 'all') {
      return seasonById.get(selectedSeasonId) ?? dataset.seasons[dataset.seasons.length - 1];
    }
    return dataset.seasons.find((s) => s.isCurrent) ?? dataset.seasons[dataset.seasons.length - 1];
  }, [dataset.seasons, selectedSeasonId, seasonById]);

  const value: LeagueContextValue = {
    ...dataset,
    loading,
    error,
    authReady,
    authError,
    signingIn,
    clearAuthError,
    user,
    isAdmin,
    route,
    selectedSeasonId,
    searchOpen,
    setSearchOpen,
    setSelectedSeasonId,
    navigate,
    refreshData,
    signInAdmin,
    signOutAdmin,
    teamById,
    playerById,
    seasonById,
    mediaByEntityId,
    currentSeason,
    firestoreDataset: rawDataset,
  };

  return <LeagueContext.Provider value={value}>{children}</LeagueContext.Provider>;
}

export function useLeague(): LeagueContextValue {
  const ctx = useContext(LeagueContext);
  if (!ctx) throw new Error('useLeague must be used inside LeagueProvider');
  return ctx;
}

export type {
  Accolade,
  CareerAverage,
  Championship,
  Game,
  MediaAsset,
  NbaCup,
  NbaCupGame,
  Player,
  PlayerGameStat,
  PlayerSeasonProfile,
  PlayoffSeries,
  Season,
  SeasonStat,
  Team,
  TeamStanding,
  Transfer,
};
