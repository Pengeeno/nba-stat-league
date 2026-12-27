import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ExternalLink,
  GitBranch,
  LayoutGrid,
  Link2,
  Play,
  Trophy,
  Video,
} from 'lucide-react';
import { useLeague, type PlayoffSeries } from '../context/LeagueContext';
import { TeamLogo } from '../components/TeamLogo';
import { GameBoxScoreTable } from '../components/GameBoxScoreTable';
import {
  PlayoffBulkScoreEditor,
  PlayoffGameQuickEditor,
  PlayoffSeriesQuickEditor,
} from '../components/PlayoffQuickEditor';
import { EmptyState } from '../components/UIPrimitives';
import { getHistoricalSpecForSeason } from '../data/historicalPlayoffs';
import { slugifyId } from '../data/franchises';
import { saveDocument } from '../lib/firestoreService';
import { parseYouTubeUrl } from '../lib/youtube';
import { fmtPct, fmtStat } from '../lib/formatters';
import { mergePlayoffStatsWithBoxScores } from '../lib/playoffStats';

function sortSeriesList(list: PlayoffSeries[]): PlayoffSeries[] {
  return [...list].sort(
    (a, b) =>
      a.round - b.round ||
      (a.matchupSlot ?? 99) - (b.matchupSlot ?? 99) ||
      a.id.localeCompare(b.id)
  );
}

const BRACKET_HEIGHT = 460;

interface PlayoffsPageProps {
  initialSeasonId?: string;
  initialSeriesId?: string;
  initialGameId?: string;
}

export const PlayoffsPage: React.FC<PlayoffsPageProps> = ({
  initialSeasonId,
  initialSeriesId,
  initialGameId,
}) => {
  const {
    playoffSeries,
    playoffStats,
    seasonStats,
    games,
    playerGameStats,
    championships,
    seasons,
    teams,
    selectedSeasonId,
    setSelectedSeasonId,
    currentSeason,
    teamById,
    isAdmin,
    signInAdmin,
    refreshData,
    navigate,
  } = useLeague();

  const [selectedSeriesId, setSelectedSeriesId] = useState<string | null>(initialSeriesId ?? null);
  const [expandedGameId, setExpandedGameId] = useState<string | null>(initialGameId ?? null);
  const [viewMode, setViewMode] = useState<'tree' | 'cards'>('tree');
  const [activeVideoKey, setActiveVideoKey] = useState<string>('');
  const [gameSortOrder, setGameSortOrder] = useState<'asc' | 'desc' | 'high'>('asc');
  const [activeGameNumber, setActiveGameNumber] = useState<number | null>(null);
  const [showBoxScore, setShowBoxScore] = useState<boolean>(true);
  const [seriesVideoInput, setSeriesVideoInput] = useState<string>('');
  const [gameVideoInputs, setGameVideoInputs] = useState<Record<string, string>>({});
  const [savingVideo, setSavingVideo] = useState(false);
  const [savingGameKey, setSavingGameKey] = useState<string | null>(null);
  const [bulkScoresOpen, setBulkScoresOpen] = useState(false);
  const [videoStatus, setVideoStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const inspectorRef = useRef<HTMLDivElement | null>(null);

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

  const seasonPlayoffPlayerStats = useMemo(() => {
    const merged = mergePlayoffStatsWithBoxScores({
      playoffStats,
      seasonStats,
      playerGameStats,
      games,
      seasons,
      teams,
    });
    return merged
      .filter((s) => !activeSeasonId || s.seasonId === activeSeasonId)
      .sort((a, b) => (b.ppg ?? 0) - (a.ppg ?? 0));
  }, [playoffStats, seasonStats, playerGameStats, games, seasons, teams, activeSeasonId]);

  const activeChamp = useMemo(
    () => championships.find((c) => c.seasonId === activeSeasonId) ?? null,
    [championships, activeSeasonId]
  );

  const selectedSeries = seasonSeries.find((s) => s.id === selectedSeriesId) ?? null;
  const seriesGames = useMemo(() => {
    if (!selectedSeries) return [];
    const hi = selectedSeries.higherSeedTeamId;
    const lo = selectedSeries.lowerSeedTeamId;
    const matchingTeamPair = (g: (typeof games)[number]) =>
      Boolean(
        hi &&
          lo &&
          ((g.homeTeamId === hi && g.awayTeamId === lo) ||
            (g.homeTeamId === lo && g.awayTeamId === hi))
      );
    return games
      .filter((g) => {
        if (g.seriesId === selectedSeries.id) return true;
        if (
          g.gameType === 'playoff' &&
          (!activeSeasonId || g.seasonId === activeSeasonId) &&
          matchingTeamPair(g)
        ) {
          return true;
        }
        return false;
      })
      .sort((a, b) => {
        const numA = a.gameNumber ?? 99;
        const numB = b.gameNumber ?? 99;
        if (numA !== numB) return numA - numB;
        return (a.date || '').localeCompare(b.date || '') || a.id.localeCompare(b.id);
      });
  }, [selectedSeries, games, activeSeasonId]);

  const isMultiGameSeries = Boolean(selectedSeries && selectedSeries.bestOf > 1);

  const gamesLasted = useMemo(() => {
    if (!selectedSeries) return 0;
    if (selectedSeries.bestOf <= 1) return 1;
    const playedCount =
      (selectedSeries.higherSeedWins ?? 0) + (selectedSeries.lowerSeedWins ?? 0);
    const maxLoggedGame = seriesGames.reduce((m, g) => Math.max(m, g.gameNumber ?? 0), 0);
    const maxKeyedGame = Object.keys(selectedSeries.gameVideos || {}).reduce(
      (m, k) => Math.max(m, Number(k) || 0),
      0
    );
    return Math.min(
      selectedSeries.bestOf,
      Math.max(playedCount, maxLoggedGame, maxKeyedGame, seriesGames.length, 1)
    );
  }, [selectedSeries, seriesGames]);

  const multiGameSlots = useMemo(() => {
    if (!selectedSeries || selectedSeries.bestOf <= 1) return [];
    const usedGameIds = new Set<string>();
    const assignedByNum = new Map<number, (typeof seriesGames)[number]>();

    // Pass 1: Place games with explicit gameNumber (1..gamesLasted)
    for (const g of seriesGames) {
      if (
        g.gameNumber != null &&
        g.gameNumber >= 1 &&
        g.gameNumber <= gamesLasted &&
        !assignedByNum.has(g.gameNumber)
      ) {
        assignedByNum.set(g.gameNumber, g);
        usedGameIds.add(g.id);
      }
    }

    // Pass 2: Place any unnumbered/duplicate-numbered games into remaining open slots so no box score is hidden
    const remainingGames = seriesGames.filter((g) => !usedGameIds.has(g.id));
    for (let num = 1; num <= gamesLasted && remainingGames.length > 0; num++) {
      if (!assignedByNum.has(num)) {
        const nextGame = remainingGames.shift()!;
        assignedByNum.set(num, nextGame);
        usedGameIds.add(nextGame.id);
      }
    }

    const slots: {
      gameNumber: number;
      key: string;
      loggedGame: (typeof seriesGames)[number] | undefined;
      url: string;
      parsed: ReturnType<typeof parseYouTubeUrl>;
      boxScoreCount: number;
    }[] = [];
    for (let num = 1; num <= gamesLasted; num++) {
      const k = String(num);
      const loggedGame = assignedByNum.get(num);
      const url = selectedSeries.gameVideos?.[k] || loggedGame?.videoUrl || '';
      const boxScoreCount = loggedGame
        ? playerGameStats.filter((st) => st.gameId === loggedGame.id).length
        : 0;
      slots.push({
        gameNumber: num,
        key: `game-slot:${num}`,
        loggedGame,
        url,
        parsed: parseYouTubeUrl(url),
        boxScoreCount,
      });
    }
    return slots;
  }, [selectedSeries, gamesLasted, seriesGames, playerGameStats]);

  const sortedMultiGameSlots = useMemo(() => {
    const copy = [...multiGameSlots];
    if (gameSortOrder === 'desc') {
      return copy.sort((a, b) => b.gameNumber - a.gameNumber);
    }
    if (gameSortOrder === 'high') {
      return copy.sort((a, b) => {
        const totA = a.loggedGame ? a.loggedGame.awayScore + a.loggedGame.homeScore : -1;
        const totB = b.loggedGame ? b.loggedGame.awayScore + b.loggedGame.homeScore : -1;
        if (totB !== totA) return totB - totA;
        return a.gameNumber - b.gameNumber;
      });
    }
    return copy.sort((a, b) => a.gameNumber - b.gameNumber);
  }, [multiGameSlots, gameSortOrder]);

  const seriesVideos = useMemo(() => {
    if (!selectedSeries) return [];
    const items: { key: string; label: string; parsed: NonNullable<ReturnType<typeof parseYouTubeUrl>> }[] = [];
    if (selectedSeries.bestOf > 1) {
      for (const slot of multiGameSlots) {
        if (slot.parsed) {
          let label = `Game ${slot.gameNumber}`;
          if (slot.loggedGame) {
            const awayCode = teamById.get(slot.loggedGame.awayTeamId)?.code || slot.loggedGame.awayTeamId;
            const homeCode = teamById.get(slot.loggedGame.homeTeamId)?.code || slot.loggedGame.homeTeamId;
            const hasScore = slot.loggedGame.awayScore > 0 || slot.loggedGame.homeScore > 0;
            label = hasScore
              ? `Game ${slot.gameNumber} (${awayCode} ${slot.loggedGame.awayScore}–${slot.loggedGame.homeScore} ${homeCode})`
              : `Game ${slot.gameNumber} (${awayCode} vs ${homeCode})`;
          }
          items.push({
            key: slot.key,
            label,
            parsed: slot.parsed,
          });
        }
      }
      const seriesParsed = parseYouTubeUrl(selectedSeries.videoUrl);
      if (seriesParsed) {
        items.push({
          key: `series:${selectedSeries.id}`,
          label: 'Series Highlights',
          parsed: seriesParsed,
        });
      }
      return items;
    }

    const seriesParsed = parseYouTubeUrl(selectedSeries.videoUrl);
    if (seriesParsed) {
      items.push({
        key: `series:${selectedSeries.id}`,
        label: 'Full Game / Highlights',
        parsed: seriesParsed,
      });
    }
    for (const g of seriesGames) {
      const gameParsed = parseYouTubeUrl(g.videoUrl);
      if (gameParsed) {
        const awayCode = teamById.get(g.awayTeamId)?.code || g.awayTeamId;
        const homeCode = teamById.get(g.homeTeamId)?.code || g.homeTeamId;
        const hasScore = g.awayScore > 0 || g.homeScore > 0;
        items.push({
          key: `game:${g.id}`,
          label: hasScore
            ? `Game ${g.gameNumber ?? '—'} (${awayCode} ${g.awayScore}–${g.homeScore} ${homeCode})`
            : `Game ${g.gameNumber ?? '—'} (${awayCode} vs ${homeCode})`,
          parsed: gameParsed,
        });
      }
    }
    return items;
  }, [selectedSeries, multiGameSlots, seriesGames, teamById]);

  useEffect(() => {
    setSeriesVideoInput(selectedSeries?.videoUrl || '');
    const nextGameInputs: Record<string, string> = {};
    if (selectedSeries && selectedSeries.bestOf > 1) {
      for (let num = 1; num <= gamesLasted; num++) {
        const k = String(num);
        const logged = seriesGames.find((g) => g.gameNumber === num);
        nextGameInputs[k] = selectedSeries.gameVideos?.[k] || logged?.videoUrl || '';
      }
    }
    setGameVideoInputs(nextGameInputs);
    setVideoStatus(null);
  }, [selectedSeries?.id, selectedSeries?.videoUrl, selectedSeries?.gameVideos, gamesLasted, seriesGames]);

  useEffect(() => {
    if (initialSeasonId && initialSeasonId !== selectedSeasonId) {
      setSelectedSeasonId(initialSeasonId);
    }
    if (initialSeriesId) {
      setSelectedSeriesId(initialSeriesId);
    }
    if (initialGameId) {
      setExpandedGameId(initialGameId);
      setShowBoxScore(true);
      const g = games.find((item) => item.id === initialGameId);
      if (g?.seriesId && !initialSeriesId) {
        setSelectedSeriesId(g.seriesId);
      }
      if (g?.gameNumber != null) {
        setActiveGameNumber(g.gameNumber);
        setActiveVideoKey(`game-slot:${g.gameNumber}`);
      } else if (g) {
        setActiveVideoKey(`game:${g.id}`);
      }
    }
  }, [initialSeasonId, initialSeriesId, initialGameId, games, selectedSeasonId, setSelectedSeasonId]);

  useEffect(() => {
    setShowBoxScore(true);
    if (!initialGameId) {
      setExpandedGameId(null);
      setActiveGameNumber(null);
    }
    if (selectedSeriesId && inspectorRef.current) {
      inspectorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedSeriesId, initialGameId]);

  useEffect(() => {
    if (seriesVideos.length > 0 && !seriesVideos.some((v) => v.key === activeVideoKey)) {
      setActiveVideoKey(seriesVideos[0].key);
    } else if (seriesVideos.length === 0 && activeVideoKey) {
      setActiveVideoKey('');
    }
  }, [seriesVideos, activeVideoKey]);

  const seriesHasVideoIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of seasonSeries) {
      if (parseYouTubeUrl(s.videoUrl)) {
        ids.add(s.id);
        continue;
      }
      if (s.gameVideos && Object.values(s.gameVideos).some((u) => Boolean(parseYouTubeUrl(u)))) {
        ids.add(s.id);
      }
    }
    for (const g of seasonPlayoffGames) {
      if (g.seriesId && parseYouTubeUrl(g.videoUrl)) ids.add(g.seriesId);
    }
    return ids;
  }, [seasonSeries, seasonPlayoffGames]);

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

  const handleSaveSeriesVideo = async (e: React.FormEvent, clear = false) => {
    e.preventDefault();
    if (!selectedSeries) return;
    const raw = clear ? '' : seriesVideoInput.trim();
    let normalizedUrl: string | null = null;
    if (raw) {
      const parsed = parseYouTubeUrl(raw);
      if (!parsed) {
        setVideoStatus({
          type: 'err',
          text: 'Enter a valid YouTube link (e.g. https://www.youtube.com/watch?v=... or https://youtu.be/...).',
        });
        return;
      }
      normalizedUrl = parsed.watchUrl;
    }

    setSavingVideo(true);
    setVideoStatus(null);
    try {
      await saveDocument('playoffSeries', {
        id: selectedSeries.id,
        seasonId: selectedSeries.seasonId,
        seasonLabel: selectedSeries.seasonLabel ?? null,
        conference: selectedSeries.conference,
        round: selectedSeries.round,
        roundName: selectedSeries.roundName,
        matchupSlot: selectedSeries.matchupSlot ?? null,
        higherSeedTeamId: selectedSeries.higherSeedTeamId ?? null,
        higherSeedRank: selectedSeries.higherSeedRank ?? null,
        lowerSeedTeamId: selectedSeries.lowerSeedTeamId ?? null,
        lowerSeedRank: selectedSeries.lowerSeedRank ?? null,
        higherSeedWins: selectedSeries.higherSeedWins ?? 0,
        lowerSeedWins: selectedSeries.lowerSeedWins ?? 0,
        winnerTeamId: selectedSeries.winnerTeamId ?? null,
        status: selectedSeries.status,
        bestOf: selectedSeries.bestOf,
        videoUrl: normalizedUrl,
        gameVideos: selectedSeries.gameVideos ?? null,
      });
      await refreshData();
      setSeriesVideoInput(normalizedUrl || '');
      if (normalizedUrl) {
        setActiveVideoKey(`series:${selectedSeries.id}`);
      }
      setVideoStatus({
        type: 'ok',
        text: normalizedUrl ? 'YouTube video linked to this matchup.' : 'Removed YouTube video link.',
      });
    } catch (err) {
      setVideoStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save YouTube link.',
      });
    } finally {
      setSavingVideo(false);
    }
  };

  const handleSaveGameSlotVideo = async (gameNumber: number, clear = false) => {
    if (!selectedSeries) return;
    const key = String(gameNumber);
    const raw = clear ? '' : (gameVideoInputs[key] || '').trim();
    let normalizedUrl: string | null = null;
    if (raw) {
      const parsed = parseYouTubeUrl(raw);
      if (!parsed) {
        setVideoStatus({
          type: 'err',
          text: `Game ${gameNumber}: enter a valid YouTube link (e.g. https://www.youtube.com/watch?v=... or https://youtu.be/...).`,
        });
        return;
      }
      normalizedUrl = parsed.watchUrl;
    }

    const nextGameVideos: Record<string, string> = {};
    for (const [k, v] of Object.entries(selectedSeries.gameVideos || {})) {
      if (v && k !== key) nextGameVideos[k] = v;
    }
    if (normalizedUrl) {
      nextGameVideos[key] = normalizedUrl;
    }

    setSavingGameKey(key);
    setVideoStatus(null);
    try {
      await saveDocument('playoffSeries', {
        id: selectedSeries.id,
        seasonId: selectedSeries.seasonId,
        seasonLabel: selectedSeries.seasonLabel ?? null,
        conference: selectedSeries.conference,
        round: selectedSeries.round,
        roundName: selectedSeries.roundName,
        matchupSlot: selectedSeries.matchupSlot ?? null,
        higherSeedTeamId: selectedSeries.higherSeedTeamId ?? null,
        higherSeedRank: selectedSeries.higherSeedRank ?? null,
        lowerSeedTeamId: selectedSeries.lowerSeedTeamId ?? null,
        lowerSeedRank: selectedSeries.lowerSeedRank ?? null,
        higherSeedWins: selectedSeries.higherSeedWins ?? 0,
        lowerSeedWins: selectedSeries.lowerSeedWins ?? 0,
        winnerTeamId: selectedSeries.winnerTeamId ?? null,
        status: selectedSeries.status,
        bestOf: selectedSeries.bestOf,
        videoUrl: selectedSeries.videoUrl ?? null,
        gameVideos: Object.keys(nextGameVideos).length > 0 ? nextGameVideos : null,
      });

      const loggedGame = seriesGames.find((g) => g.gameNumber === gameNumber);
      if (loggedGame && (clear || loggedGame.videoUrl)) {
        await saveDocument('games', {
          ...loggedGame,
          videoUrl: normalizedUrl,
        });
      }

      await refreshData();
      setGameVideoInputs((prev) => ({ ...prev, [key]: normalizedUrl || '' }));
      if (normalizedUrl) {
        setActiveVideoKey(`game-slot:${gameNumber}`);
      }
      setVideoStatus({
        type: 'ok',
        text: normalizedUrl
          ? `Game ${gameNumber} YouTube link saved.`
          : `Removed Game ${gameNumber} YouTube link.`,
      });
    } catch (err) {
      setVideoStatus({
        type: 'err',
        text: err instanceof Error ? err.message : `Failed to save Game ${gameNumber} link.`,
      });
    } finally {
      setSavingGameKey(null);
    }
  };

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
    const hasVideo = seriesHasVideoIds.has(series.id);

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
        className={`relative w-full h-[76px] text-left bg-[#12151C] border rounded-lg overflow-hidden transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
          selected
            ? 'border-orange-500 bg-[#171C26]'
            : 'border-white/10 hover:border-white/25 hover:bg-[#151922]'
        }`}
      >
        {hasVideo && (
          <span
            title="Video linked"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 text-orange-400 pointer-events-none"
          >
            <Play className="w-2.5 h-2.5 fill-current" />
          </span>
        )}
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
              className={`font-mono-num text-xs font-bold shrink-0 ${hasVideo ? 'pr-3' : ''} ${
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
    const hasVideo = seriesHasVideoIds.has(series.id);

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
          <span className="font-medium text-slate-400 flex items-center gap-1.5">
            <span>{formatLabel}</span>
            {hasVideo && <Video className="w-3 h-3 text-orange-400" />}
          </span>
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
  const activeVideo = seriesVideos.find((v) => v.key === activeVideoKey) ?? seriesVideos[0] ?? null;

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
            {isAdmin && seasonPlayoffGames.length > 0 && (
              <button
                type="button"
                onClick={() => setBulkScoresOpen((prev) => !prev)}
                className={`px-4 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors ${
                  bulkScoresOpen
                    ? 'bg-orange-600 border-orange-500 text-white'
                    : 'bg-[#141821] hover:bg-[#1E2432] border-orange-500/40 text-orange-300'
                }`}
              >
                {bulkScoresOpen ? 'Close Score Editor' : 'Fix All Game Scores'}
              </button>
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

      {isAdmin && bulkScoresOpen && (
        <PlayoffBulkScoreEditor
          games={seasonPlayoffGames}
          seasonSeries={seasonSeries}
          teamById={teamById}
          onRefresh={refreshData}
          onClose={() => setBulkScoresOpen(false)}
        />
      )}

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
                  onClick={() =>
                    navigate({
                      page: 'teams',
                      teamId: activeChamp.championTeamId,
                      seasonId: activeChamp.seasonId,
                    })
                  }
                  className="font-display text-2xl font-bold text-white hover:text-orange-400 transition-colors"
                >
                  {seasonSpec ? `(${seasonSpec.championSeed}) ` : ''}
                  {activeChamp.championTeamName}
                </button>
                {activeChamp.runnerUpTeamName && (
                  <span className="text-xs text-slate-300 font-mono-num">
                    def.{' '}
                    {activeChamp.runnerUpTeamId ? (
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'teams',
                            teamId: activeChamp.runnerUpTeamId!,
                            seasonId: activeChamp.seasonId,
                          })
                        }
                        className="hover:text-orange-400 transition-colors underline decoration-white/15 underline-offset-2"
                      >
                        {seasonSpec ? `(${seasonSpec.runnerUpSeed}) ` : ''}
                        {activeChamp.runnerUpTeamName}
                      </button>
                    ) : (
                      <>
                        {seasonSpec ? `(${seasonSpec.runnerUpSeed}) ` : ''}
                        {activeChamp.runnerUpTeamName}
                      </>
                    )}
                    {activeChamp.seriesScore ? `, ${activeChamp.seriesScore}` : ''}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                {activeChamp.finalsMvpPlayerName && (
                  <span>
                    Finals MVP:{' '}
                    <button
                      type="button"
                      onClick={() =>
                        navigate({
                          page: 'players',
                          playerId:
                            activeChamp.finalsMvpPlayerId || slugifyId(activeChamp.finalsMvpPlayerName!),
                          tab: 'playoffs',
                        })
                      }
                      className="text-slate-100 font-medium hover:text-orange-400 transition-colors"
                    >
                      {activeChamp.finalsMvpPlayerName}
                    </button>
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
              Click any series matchup to watch linked YouTube game videos or inspect scores.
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
                          className={`relative w-full rounded-xl bg-[#12151C] border p-2.5 text-left transition-colors ${
                            selectedSeriesId === finalsSeries.id
                              ? 'border-orange-500 bg-[#171C26]'
                              : 'border-amber-500/40 hover:border-amber-400/70'
                          }`}
                        >
                          {seriesHasVideoIds.has(finalsSeries.id) && (
                            <span
                              title="Video linked"
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-amber-400 pointer-events-none"
                            >
                              <Play className="w-2.5 h-2.5 fill-current" />
                            </span>
                          )}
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
                                  seriesHasVideoIds.has(finalsSeries.id) ? 'pr-3.5' : ''
                                } ${row.won ? 'text-amber-400' : 'text-slate-500'}`}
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
            <div
              ref={inspectorRef}
              className="bg-[#12151C] border border-orange-500/30 rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                    <span className="text-orange-400">{selectedSeries.roundName}</span>
                    <span className="text-slate-600">—</span>
                    {selectedSeries.higherSeedTeamId ? (
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'teams',
                            teamId: selectedSeries.higherSeedTeamId!,
                            seasonId: selectedSeries.seasonId,
                          })
                        }
                        className="inline-flex items-center gap-1.5 hover:text-orange-400 transition-colors"
                      >
                        <TeamLogo team={teamById.get(selectedSeries.higherSeedTeamId)} size="xs" />
                        <span>
                          {selectedSeries.higherSeedRank != null ? `(${selectedSeries.higherSeedRank}) ` : ''}
                          {teamById.get(selectedSeries.higherSeedTeamId)?.name || selectedSeries.higherSeedTeamId}
                        </span>
                      </button>
                    ) : (
                      <span>TBD</span>
                    )}
                    <span className="text-xs font-normal text-slate-500">vs</span>
                    {selectedSeries.lowerSeedTeamId ? (
                      <button
                        type="button"
                        onClick={() =>
                          navigate({
                            page: 'teams',
                            teamId: selectedSeries.lowerSeedTeamId!,
                            seasonId: selectedSeries.seasonId,
                          })
                        }
                        className="inline-flex items-center gap-1.5 hover:text-orange-400 transition-colors"
                      >
                        <TeamLogo team={teamById.get(selectedSeries.lowerSeedTeamId)} size="xs" />
                        <span>
                          {selectedSeries.lowerSeedRank != null ? `(${selectedSeries.lowerSeedRank}) ` : ''}
                          {teamById.get(selectedSeries.lowerSeedTeamId)?.name || selectedSeries.lowerSeedTeamId}
                        </span>
                      </button>
                    ) : (
                      <span>TBD</span>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 font-mono-num">
                    Series Score:{' '}
                    <span className="text-slate-200 font-semibold">
                      {teamById.get(selectedSeries.higherSeedTeamId || '')?.code || 'TBD'}{' '}
                      {selectedSeries.higherSeedWins ?? 0}–{selectedSeries.lowerSeedWins ?? 0}{' '}
                      {teamById.get(selectedSeries.lowerSeedTeamId || '')?.code || 'TBD'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-400">
                    {selectedSeries.bestOf === 1 ? 'Single Elimination (1–0)' : `Best of ${selectedSeries.bestOf}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSeriesId(null);
                      setExpandedGameId(null);
                    }}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Close
                  </button>
                </div>
              </div>

              {isAdmin && (
                <PlayoffSeriesQuickEditor
                  series={selectedSeries}
                  seasonSeries={seasonSeries}
                  seriesGames={seriesGames}
                  teamById={teamById}
                  allTeams={teams}
                  onRefresh={refreshData}
                />
              )}

              {/* YouTube Video & Paired Box Score Section */}
              {(() => {
                // Determine which logged game pairs with the currently active selection
                const selectedSlotObj = isMultiGameSeries
                  ? multiGameSlots.find(
                      (s) =>
                        (activeGameNumber != null && s.gameNumber === activeGameNumber) ||
                        (activeGameNumber == null && activeVideo?.key === s.key)
                    ) ?? multiGameSlots[0]
                  : null;

                const activeSlotIndex = selectedSlotObj
                  ? sortedMultiGameSlots.findIndex((s) => s.gameNumber === selectedSlotObj.gameNumber)
                  : -1;

                const pairedGame = isMultiGameSeries
                  ? selectedSlotObj?.loggedGame ?? null
                  : (expandedGameId
                      ? seriesGames.find((g) => g.id === expandedGameId)
                      : activeVideo?.key.startsWith('game:')
                        ? seriesGames.find((g) => g.id === activeVideo.key.slice(5))
                        : seriesGames[0]) ?? null;

                const pairedGameStats = pairedGame
                  ? playerGameStats.filter((st) => st.gameId === pairedGame.id)
                  : [];

                const selectGameSlot = (slot: (typeof multiGameSlots)[number]) => {
                  setActiveGameNumber(slot.gameNumber);
                  setActiveVideoKey(slot.key);
                  setExpandedGameId(slot.loggedGame?.id ?? null);
                  setShowBoxScore(true);
                };

                const stepSortedSlot = (delta: number) => {
                  if (sortedMultiGameSlots.length === 0) return;
                  const nextIdx =
                    activeSlotIndex < 0
                      ? 0
                      : (activeSlotIndex + delta + sortedMultiGameSlots.length) %
                        sortedMultiGameSlots.length;
                  selectGameSlot(sortedMultiGameSlots[nextIdx]);
                };

                const activeSlotVideo = isMultiGameSeries
                  ? (selectedSlotObj?.parsed ? { key: selectedSlotObj.key, parsed: selectedSlotObj.parsed } : null)
                  : activeVideo;

                return (
                  <div className="bg-[#0D0F14] border border-white/8 rounded-xl p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5 text-orange-400" />
                        <span>
                          {isMultiGameSeries
                            ? `Series Games, Box Scores & Videos · Games 1–${gamesLasted}`
                            : 'Game Box Score & Video'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {isMultiGameSeries && sortedMultiGameSlots.length > 1 && (
                          <>
                            <div className="inline-flex items-center gap-1 bg-[#12151C] border border-white/10 rounded-lg p-0.5 text-[11px]">
                              <ArrowUpDown className="w-3 h-3 text-slate-400 ml-1.5 mr-0.5" />
                              {(
                                [
                                  { id: 'asc', label: '1→N' },
                                  { id: 'desc', label: 'Latest' },
                                  { id: 'high', label: 'High Score' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setGameSortOrder(opt.id)}
                                  className={`px-2 py-1 rounded transition-colors ${
                                    gameSortOrder === opt.id
                                      ? 'bg-orange-600 text-white font-medium'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => stepSortedSlot(-1)}
                                title="Previous game"
                                className="p-1.5 rounded-lg bg-[#12151C] hover:bg-[#1A202D] border border-white/10 text-slate-300 hover:text-white transition-colors"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => stepSortedSlot(1)}
                                title="Next game"
                                className="p-1.5 rounded-lg bg-[#12151C] hover:bg-[#1A202D] border border-white/10 text-slate-300 hover:text-white transition-colors"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                        {!isAdmin && seriesVideos.length === 0 && (
                          <button
                            type="button"
                            onClick={() => signInAdmin()}
                            className="px-3 py-1 rounded-lg bg-[#171B24] hover:bg-[#1F2533] border border-white/10 text-[11px] font-medium text-slate-200"
                          >
                            Sign in as Admin to attach links
                          </button>
                        )}
                        {activeSlotVideo && (
                          <a
                            href={activeSlotVideo.parsed.watchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-400 hover:text-orange-300"
                          >
                            <span>Open on YouTube</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Multi-Game Series Sortable Selector Cards */}
                    {isMultiGameSeries && (
                      <div className="space-y-2.5">
                        {videoStatus && (
                          <div
                            className={`text-xs ${
                              videoStatus.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {videoStatus.text}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {sortedMultiGameSlots.map((slot) => {
                            const k = String(slot.gameNumber);
                            const isSelected =
                              selectedSlotObj?.gameNumber === slot.gameNumber && showBoxScore;
                            const isSavingThis = savingGameKey === k;
                            const scoreText = slot.loggedGame
                              ? slot.loggedGame.awayScore > 0 || slot.loggedGame.homeScore > 0
                                ? `${teamById.get(slot.loggedGame.awayTeamId)?.code || slot.loggedGame.awayTeamId} ${slot.loggedGame.awayScore}–${slot.loggedGame.homeScore} ${teamById.get(slot.loggedGame.homeTeamId)?.code || slot.loggedGame.homeTeamId}`
                                : `${teamById.get(slot.loggedGame.awayTeamId)?.code || slot.loggedGame.awayTeamId} vs ${teamById.get(slot.loggedGame.homeTeamId)?.code || slot.loggedGame.homeTeamId} · Score TBD`
                              : null;

                            return (
                              <div
                                key={slot.key}
                                onClick={() => selectGameSlot(slot)}
                                className={`rounded-lg border p-3 space-y-2 transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#161B25] border-orange-500/70'
                                    : 'bg-[#12151C] border-white/8 hover:border-white/25'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-xs font-semibold text-white">
                                        Game {slot.gameNumber}
                                      </span>
                                      {slot.boxScoreCount > 0 && (
                                        <span className="text-[10px] text-amber-400 font-medium">
                                          · Box Score
                                        </span>
                                      )}
                                    </div>
                                    {scoreText ? (
                                      <div className="text-[11px] font-mono-num text-slate-300 truncate">
                                        {scoreText}
                                      </div>
                                    ) : (
                                      <div className="text-[11px] text-slate-500">
                                        {slot.loggedGame?.date || 'Click for video & box score'}
                                      </div>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      selectGameSlot(slot);
                                    }}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium shrink-0 transition-colors ${
                                      isSelected
                                        ? 'bg-orange-600 text-white'
                                        : 'bg-[#1A1F2B] hover:bg-orange-600/90 text-orange-300 hover:text-white'
                                    }`}
                                  >
                                    <Play className="w-2.5 h-2.5 fill-current" />
                                    <span>{isSelected ? 'Viewing' : slot.parsed ? 'Watch' : 'Open'}</span>
                                  </button>
                                </div>

                                {isAdmin && (
                                  <div
                                    className="flex items-center gap-1.5 pt-1"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <input
                                      type="url"
                                      placeholder={`Game ${slot.gameNumber} YouTube URL...`}
                                      value={gameVideoInputs[k] ?? ''}
                                      onChange={(e) =>
                                        setGameVideoInputs((prev) => ({
                                          ...prev,
                                          [k]: e.target.value,
                                        }))
                                      }
                                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded bg-[#0D0F14] border border-white/10 text-[11px] text-white focus:outline-none focus:border-orange-500"
                                    />
                                    <button
                                      type="button"
                                      disabled={isSavingThis}
                                      onClick={() => handleSaveGameSlotVideo(slot.gameNumber, false)}
                                      className="px-2.5 py-1.5 rounded bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-[11px] font-semibold text-white shrink-0"
                                    >
                                      {isSavingThis ? '...' : 'Save'}
                                    </button>
                                    {slot.parsed && (
                                      <button
                                        type="button"
                                        disabled={isSavingThis}
                                        onClick={() => handleSaveGameSlotVideo(slot.gameNumber, true)}
                                        className="px-2 py-1.5 rounded bg-[#1A1E28] hover:bg-[#232938] border border-white/10 text-[11px] text-slate-300 shrink-0"
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Single-Game Matchup Trigger */}
                    {!isMultiGameSeries && (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {seriesVideos.length > 1 &&
                            seriesVideos.map((v) => (
                              <button
                                key={v.key}
                                type="button"
                                onClick={() => {
                                  setActiveVideoKey(v.key);
                                  if (v.key.startsWith('game:')) {
                                    setExpandedGameId(v.key.slice(5));
                                  }
                                  setShowBoxScore(true);
                                }}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                                  activeVideo?.key === v.key && showBoxScore
                                    ? 'bg-orange-600 text-white'
                                    : 'bg-[#12151C] border border-white/10 text-slate-300 hover:text-white'
                                }`}
                              >
                                <Play className="w-3 h-3" />
                                <span>{v.label}</span>
                              </button>
                            ))}

                          {seriesVideos.length <= 1 && (
                            <button
                              type="button"
                              onClick={() => setShowBoxScore((prev) => !prev)}
                              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                                showBoxScore
                                  ? 'bg-orange-600 text-white'
                                  : 'bg-[#161B25] hover:bg-orange-600 border border-orange-500/40 text-orange-300 hover:text-white'
                              }`}
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>
                                {showBoxScore
                                  ? 'Hide Box Score & Video'
                                  : activeSlotVideo
                                    ? 'View Box Score & Video'
                                    : 'Open Game Box Score'}
                              </span>
                            </button>
                          )}
                        </div>
                        {pairedGame && (
                          <div className="text-xs font-mono-num text-slate-300">
                            {teamById.get(pairedGame.awayTeamId)?.code || pairedGame.awayTeamId}{' '}
                            <span className="font-bold text-white">
                              {pairedGame.awayScore > 0 || pairedGame.homeScore > 0
                                ? `${pairedGame.awayScore}–${pairedGame.homeScore}`
                                : 'Score TBD'}
                            </span>{' '}
                            {teamById.get(pairedGame.homeTeamId)?.code || pairedGame.homeTeamId}{' '}
                            <span className="text-slate-500">· {pairedGame.date}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Active Video + Paired Box Score Viewer (Shown ONLY after clicking a game/video) */}
                    {showBoxScore && (
                      <div className="pt-3 border-t border-white/8 space-y-4">
                        {isMultiGameSeries && selectedSlotObj && (
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="font-semibold text-white">
                              Game {selectedSlotObj.gameNumber}
                              {pairedGame && (
                                <span className="ml-2 font-mono-num font-normal text-slate-300">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate({
                                        page: 'teams',
                                        teamId: pairedGame.awayTeamId,
                                        seasonId: pairedGame.seasonId,
                                      })
                                    }
                                    className="hover:text-orange-400"
                                  >
                                    {teamById.get(pairedGame.awayTeamId)?.code || pairedGame.awayTeamId}
                                  </button>{' '}
                                  {pairedGame.awayScore > 0 || pairedGame.homeScore > 0
                                    ? `${pairedGame.awayScore}–${pairedGame.homeScore}`
                                    : 'Score TBD'}{' '}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigate({
                                        page: 'teams',
                                        teamId: pairedGame.homeTeamId,
                                        seasonId: pairedGame.seasonId,
                                      })
                                    }
                                    className="hover:text-orange-400"
                                  >
                                    {teamById.get(pairedGame.homeTeamId)?.code || pairedGame.homeTeamId}
                                  </button>{' '}
                                  · {pairedGame.date}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowBoxScore(false)}
                              className="text-[11px] text-slate-400 hover:text-white"
                            >
                              Hide Box Score
                            </button>
                          </div>
                        )}

                        {/* Game Box Score directly paired with this game & video */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-amber-400">
                              {isMultiGameSeries && selectedSlotObj
                                ? `Game ${selectedSlotObj.gameNumber} Box Score`
                                : 'Game Box Score'}
                            </span>
                            {pairedGame && (
                              <span className="text-[11px] text-slate-400 font-mono-num">
                                {pairedGameStats.length} player lines
                              </span>
                            )}
                          </div>
                          {isAdmin && (
                            <PlayoffGameQuickEditor
                              series={selectedSeries}
                              game={pairedGame}
                              defaultGameNumber={selectedSlotObj?.gameNumber ?? 1}
                              seriesGames={seriesGames}
                              teamById={teamById}
                              allTeams={teams}
                              onRefresh={refreshData}
                              onGameSaved={(gameId, gameNum) => {
                                setExpandedGameId(gameId);
                                if (isMultiGameSeries) {
                                  setActiveGameNumber(gameNum);
                                  setActiveVideoKey(`game-slot:${gameNum}`);
                                }
                              }}
                              onGameDeleted={() => {
                                setExpandedGameId(null);
                              }}
                            />
                          )}
                          {pairedGame ? (
                            <GameBoxScoreTable game={pairedGame} stats={pairedGameStats} />
                          ) : (
                            <div className="px-4 py-5 text-xs text-slate-400 text-center bg-[#12151C] rounded-lg border border-white/6">
                              No box score uploaded yet for this game. Upload it in{' '}
                              <button
                                type="button"
                                onClick={() => navigate({ page: 'admin' })}
                                className="text-orange-400 hover:text-orange-300 underline underline-offset-2"
                              >
                                Admin → Excel Importer
                              </button>
                              .
                            </div>
                          )}
                        </div>

                        {activeSlotVideo && (
                          <div className="space-y-2.5 pt-2 border-t border-white/8">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                              <Video className="w-3.5 h-3.5 text-orange-400" />
                              <span>
                                {isMultiGameSeries && selectedSlotObj
                                  ? `Game ${selectedSlotObj.gameNumber} Video`
                                  : 'Game Video'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#12151C] border border-white/8 text-xs">
                              <Link2 className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                              <a
                                href={activeSlotVideo.parsed.watchUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-orange-300 hover:text-orange-200 underline underline-offset-2 truncate font-mono-num"
                              >
                                {activeSlotVideo.parsed.watchUrl}
                              </a>
                            </div>
                            <div className="aspect-video w-full max-w-3xl rounded-xl overflow-hidden border border-white/10 bg-black">
                              <iframe
                                src={activeSlotVideo.parsed.embedUrl}
                                title={`${selectedSeries.roundName} YouTube Video`}
                                className="w-full h-full"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Single-game YouTube admin input */}
                    {!isMultiGameSeries && isAdmin && (
                      <form
                        onSubmit={(e) => handleSaveSeriesVideo(e, false)}
                        className="pt-3 border-t border-white/8 space-y-2"
                      >
                        <div className="text-[11px] font-medium text-slate-300">
                          {selectedSeries.videoUrl
                            ? 'Update Matchup YouTube Link'
                            : 'Paste YouTube Link for This Matchup'}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="url"
                            placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                            value={seriesVideoInput}
                            onChange={(e) => setSeriesVideoInput(e.target.value)}
                            className="flex-1 min-w-[240px] px-3 py-2 rounded-lg bg-[#12151C] border border-white/10 text-xs text-white focus:outline-none focus:border-orange-500"
                          />
                          <button
                            type="submit"
                            disabled={savingVideo}
                            className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap"
                          >
                            {savingVideo ? 'Saving...' : 'Save YouTube Link'}
                          </button>
                          {selectedSeries.videoUrl && (
                            <button
                              type="button"
                              disabled={savingVideo}
                              onClick={(e) => handleSaveSeriesVideo(e, true)}
                              className="px-3 py-2 rounded-lg bg-[#1A1E28] hover:bg-[#232938] border border-white/10 text-xs text-slate-300 whitespace-nowrap"
                            >
                              Remove Link
                            </button>
                          )}
                        </div>
                        {videoStatus && (
                          <div
                            className={`text-xs ${
                              videoStatus.type === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {videoStatus.text}
                          </div>
                        )}
                      </form>
                    )}
                  </div>
                );
              })()}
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
                    onClick={() => navigate({ page: 'players', playerId: s.playerId, tab: 'playoffs' })}
                    className="hover:bg-white/5 cursor-pointer"
                  >
                    <td className="py-2 pl-4 pr-2 font-sans font-medium text-slate-100 hover:text-orange-400">{s.playerName}</td>
                    <td className="py-2 px-2 font-sans text-slate-400">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate({ page: 'teams', teamId: s.teamId, seasonId: s.seasonId });
                        }}
                        className="hover:text-orange-400 transition-colors"
                      >
                        {s.teamCode || s.teamName}
                      </button>
                    </td>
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
                  const seasonFinals = playoffSeries.find(
                    (ps) => ps.seasonId === c.seasonId && (ps.conference === 'Finals' || ps.round === 4)
                  );
                  return (
                    <tr key={c.id} className="hover:bg-white/5">
                      <td className="py-2.5 pl-4 pr-2 font-medium text-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSeasonId(c.seasonId);
                            setSelectedSeriesId(seasonFinals?.id ?? null);
                          }}
                          className="hover:text-orange-400 transition-colors"
                        >
                          {c.seasonLabel}
                        </button>
                      </td>
                      <td className="py-2.5 px-2">
                        <button
                          type="button"
                          onClick={() =>
                            navigate({ page: 'teams', teamId: c.championTeamId, seasonId: c.seasonId })
                          }
                          className="flex items-center gap-2 font-semibold text-amber-400 hover:text-amber-300"
                        >
                          <TeamLogo team={champLogoTeam} size="xs" />
                          <span>{c.championTeamName}</span>
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-slate-300">
                        {c.runnerUpTeamName ? (
                          c.runnerUpTeamId ? (
                            <button
                              type="button"
                              onClick={() =>
                                navigate({ page: 'teams', teamId: c.runnerUpTeamId!, seasonId: c.seasonId })
                              }
                              className="flex items-center gap-2 hover:text-orange-400 transition-colors"
                            >
                              <TeamLogo team={runnerLogoTeam} size="xs" />
                              <span>{c.runnerUpTeamName}</span>
                            </button>
                          ) : (
                            <div className="flex items-center gap-2">
                              <TeamLogo team={runnerLogoTeam} size="xs" />
                              <span>{c.runnerUpTeamName}</span>
                            </div>
                          )
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-200">
                        {seasonFinals ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSeasonId(c.seasonId);
                              setSelectedSeriesId(seasonFinals.id);
                            }}
                            className="hover:text-orange-400 underline decoration-white/15 underline-offset-2 transition-colors"
                          >
                            {c.seriesScore || `${seasonFinals.higherSeedWins ?? 0}–${seasonFinals.lowerSeedWins ?? 0}`}
                          </button>
                        ) : (
                          c.seriesScore || '—'
                        )}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-slate-200">
                        {c.finalsMvpPlayerName ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate({
                                page: 'players',
                                playerId: c.finalsMvpPlayerId || slugifyId(c.finalsMvpPlayerName!),
                                tab: 'playoffs',
                              })
                            }
                            className="hover:text-orange-400 transition-colors text-left font-medium"
                          >
                            {c.finalsMvpPlayerName}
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
        )}
      </section>
    </div>
  );
};
