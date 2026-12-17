import { buildTeamFromImport, FRANCHISE_CATALOG, resolveFranchiseBranding } from './franchises';
import type { BatchWriteOp, LeagueDataset } from '../lib/firestoreService';
import type { Championship, Conference, Game, PlayoffSeries, Season, Team } from '../types/league';

interface RawSeriesSpec {
  conference: 'West' | 'East' | 'Finals';
  round: 1 | 2 | 3 | 4;
  roundName: string;
  matchupSlot: number;
  bestOf: number;
  higherSeedCode: string;
  higherSeedRank: number;
  higherSeedWins: number;
  lowerSeedCode: string;
  lowerSeedRank: number;
  lowerSeedWins: number;
  winnerCode: string;
}

interface HistoricalSeasonSpec {
  seasonNumber: number;
  defaultSeasonId: string;
  defaultSeasonLabel: string;
  yearPattern: RegExp;
  championCode: string;
  championSeed: number;
  runnerUpCode: string;
  runnerUpSeed: number;
  seriesScore: string;
  summary: string;
  takeaways: string;
  closeoutNote?: string;
  closeoutGame?: {
    id: string;
    gameNumber: number;
    date: string;
    homeCode: string;
    awayCode: string;
    homeScore: number;
    awayScore: number;
    winnerCode: string;
    notes: string;
  };
  series: RawSeriesSpec[];
}

export const HISTORICAL_PLAYOFF_SPECS: HistoricalSeasonSpec[] = [
  {
    seasonNumber: 1,
    defaultSeasonId: 'season-1',
    defaultSeasonLabel: '2024–25',
    yearPattern: /2024/i,
    championCode: 'ATL',
    championSeed: 5,
    runnerUpCode: 'PHX',
    runnerUpSeed: 8,
    seriesScore: '4–2',
    summary: '(5) Atlanta Hawks def. (8) Phoenix Suns, 4–2',
    takeaways:
      'Both conferences saw their #1 seeds (Dallas and Toronto) eliminated immediately by #8 seeds. Phoenix rode that momentum all the way to the Finals before falling in six games to #5 Atlanta.',
    closeoutNote: 'Hawks closed out the Suns 79–76',
    closeoutGame: {
      id: 'game-2025-finals-g6',
      gameNumber: 6,
      date: '2025-06',
      homeCode: 'ATL',
      awayCode: 'PHX',
      homeScore: 79,
      awayScore: 76,
      winnerCode: 'ATL',
      notes: '2024–25 NBA Finals Game 6 closeout — Hawks closed out the Suns 79–76',
    },
    series: [
      // Western Conference - First Round (Single Elimination 1-0)
      { conference: 'West', round: 1, roundName: 'Western Conference First Round', matchupSlot: 1, bestOf: 1, higherSeedCode: 'DAL', higherSeedRank: 1, higherSeedWins: 0, lowerSeedCode: 'PHX', lowerSeedRank: 8, lowerSeedWins: 1, winnerCode: 'PHX' },
      { conference: 'West', round: 1, roundName: 'Western Conference First Round', matchupSlot: 2, bestOf: 1, higherSeedCode: 'SAC', higherSeedRank: 4, higherSeedWins: 1, lowerSeedCode: 'LAC', lowerSeedRank: 5, lowerSeedWins: 0, winnerCode: 'SAC' },
      { conference: 'West', round: 1, roundName: 'Western Conference First Round', matchupSlot: 3, bestOf: 1, higherSeedCode: 'MIN', higherSeedRank: 3, higherSeedWins: 0, lowerSeedCode: 'LAL', lowerSeedRank: 6, lowerSeedWins: 1, winnerCode: 'LAL' },
      { conference: 'West', round: 1, roundName: 'Western Conference First Round', matchupSlot: 4, bestOf: 1, higherSeedCode: 'GSW', higherSeedRank: 2, higherSeedWins: 1, lowerSeedCode: 'POR', lowerSeedRank: 7, lowerSeedWins: 0, winnerCode: 'GSW' },
      // Western Conference - Semifinals (Single Elimination 1-0)
      { conference: 'West', round: 2, roundName: 'Western Conference Semifinals', matchupSlot: 1, bestOf: 1, higherSeedCode: 'SAC', higherSeedRank: 4, higherSeedWins: 0, lowerSeedCode: 'PHX', lowerSeedRank: 8, lowerSeedWins: 1, winnerCode: 'PHX' },
      { conference: 'West', round: 2, roundName: 'Western Conference Semifinals', matchupSlot: 2, bestOf: 1, higherSeedCode: 'GSW', higherSeedRank: 2, higherSeedWins: 1, lowerSeedCode: 'LAL', lowerSeedRank: 6, lowerSeedWins: 0, winnerCode: 'GSW' },
      // Western Conference - Finals (Best of 7)
      { conference: 'West', round: 3, roundName: 'Western Conference Finals', matchupSlot: 1, bestOf: 7, higherSeedCode: 'GSW', higherSeedRank: 2, higherSeedWins: 3, lowerSeedCode: 'PHX', lowerSeedRank: 8, lowerSeedWins: 4, winnerCode: 'PHX' },

      // Eastern Conference - First Round (Single Elimination 1-0)
      { conference: 'East', round: 1, roundName: 'Eastern Conference First Round', matchupSlot: 1, bestOf: 1, higherSeedCode: 'TOR', higherSeedRank: 1, higherSeedWins: 0, lowerSeedCode: 'CLE', lowerSeedRank: 8, lowerSeedWins: 1, winnerCode: 'CLE' },
      { conference: 'East', round: 1, roundName: 'Eastern Conference First Round', matchupSlot: 2, bestOf: 1, higherSeedCode: 'SEA', higherSeedRank: 4, higherSeedWins: 0, lowerSeedCode: 'ATL', lowerSeedRank: 5, lowerSeedWins: 1, winnerCode: 'ATL' },
      { conference: 'East', round: 1, roundName: 'Eastern Conference First Round', matchupSlot: 3, bestOf: 1, higherSeedCode: 'MIA', higherSeedRank: 3, higherSeedWins: 0, lowerSeedCode: 'NYK', lowerSeedRank: 6, lowerSeedWins: 1, winnerCode: 'NYK' },
      { conference: 'East', round: 1, roundName: 'Eastern Conference First Round', matchupSlot: 4, bestOf: 1, higherSeedCode: 'CHI', higherSeedRank: 2, higherSeedWins: 1, lowerSeedCode: 'CHA', lowerSeedRank: 7, lowerSeedWins: 0, winnerCode: 'CHI' },
      // Eastern Conference - Semifinals (Single Elimination 1-0)
      { conference: 'East', round: 2, roundName: 'Eastern Conference Semifinals', matchupSlot: 1, bestOf: 1, higherSeedCode: 'ATL', higherSeedRank: 5, higherSeedWins: 1, lowerSeedCode: 'CLE', lowerSeedRank: 8, lowerSeedWins: 0, winnerCode: 'ATL' },
      { conference: 'East', round: 2, roundName: 'Eastern Conference Semifinals', matchupSlot: 2, bestOf: 1, higherSeedCode: 'CHI', higherSeedRank: 2, higherSeedWins: 1, lowerSeedCode: 'NYK', lowerSeedRank: 6, lowerSeedWins: 0, winnerCode: 'CHI' },
      // Eastern Conference - Finals (Best of 7)
      { conference: 'East', round: 3, roundName: 'Eastern Conference Finals', matchupSlot: 1, bestOf: 7, higherSeedCode: 'CHI', higherSeedRank: 2, higherSeedWins: 3, lowerSeedCode: 'ATL', lowerSeedRank: 5, lowerSeedWins: 4, winnerCode: 'ATL' },

      // NBA Finals (Best of 7)
      { conference: 'Finals', round: 4, roundName: 'NBA Finals', matchupSlot: 1, bestOf: 7, higherSeedCode: 'ATL', higherSeedRank: 5, higherSeedWins: 4, lowerSeedCode: 'PHX', lowerSeedRank: 8, lowerSeedWins: 2, winnerCode: 'ATL' },
    ],
  },
  {
    seasonNumber: 2,
    defaultSeasonId: 'season-2',
    defaultSeasonLabel: '2025–26',
    yearPattern: /2025/i,
    championCode: 'BOS',
    championSeed: 8,
    runnerUpCode: 'SAS',
    runnerUpSeed: 8,
    seriesScore: '4–3',
    summary: '(8) Boston Celtics def. (8) San Antonio Spurs, 4–3',
    takeaways:
      'Once again, both #1 seeds (Dallas for the second straight year, and Chicago) fell in the opening round to #8 seeds. This time, both #8 seeds reached the Finals, with Boston outlasting San Antonio in a seven-game thriller.',
    series: [
      // Western Conference - First Round (Single Elimination 1-0)
      { conference: 'West', round: 1, roundName: 'Western Conference First Round', matchupSlot: 1, bestOf: 1, higherSeedCode: 'DAL', higherSeedRank: 1, higherSeedWins: 0, lowerSeedCode: 'SAS', lowerSeedRank: 8, lowerSeedWins: 1, winnerCode: 'SAS' },
      { conference: 'West', round: 1, roundName: 'Western Conference First Round', matchupSlot: 2, bestOf: 1, higherSeedCode: 'PHX', higherSeedRank: 4, higherSeedWins: 1, lowerSeedCode: 'NOP', lowerSeedRank: 5, lowerSeedWins: 0, winnerCode: 'PHX' },
      { conference: 'West', round: 1, roundName: 'Western Conference First Round', matchupSlot: 3, bestOf: 1, higherSeedCode: 'MIN', higherSeedRank: 3, higherSeedWins: 1, lowerSeedCode: 'LAC', lowerSeedRank: 6, lowerSeedWins: 0, winnerCode: 'MIN' },
      { conference: 'West', round: 1, roundName: 'Western Conference First Round', matchupSlot: 4, bestOf: 1, higherSeedCode: 'GSW', higherSeedRank: 2, higherSeedWins: 1, lowerSeedCode: 'OKC', lowerSeedRank: 7, lowerSeedWins: 0, winnerCode: 'GSW' },
      // Western Conference - Semifinals (Single Elimination 1-0)
      { conference: 'West', round: 2, roundName: 'Western Conference Semifinals', matchupSlot: 1, bestOf: 1, higherSeedCode: 'PHX', higherSeedRank: 4, higherSeedWins: 0, lowerSeedCode: 'SAS', lowerSeedRank: 8, lowerSeedWins: 1, winnerCode: 'SAS' },
      { conference: 'West', round: 2, roundName: 'Western Conference Semifinals', matchupSlot: 2, bestOf: 1, higherSeedCode: 'GSW', higherSeedRank: 2, higherSeedWins: 0, lowerSeedCode: 'MIN', lowerSeedRank: 3, lowerSeedWins: 1, winnerCode: 'MIN' },
      // Western Conference - Finals (Best of 7)
      { conference: 'West', round: 3, roundName: 'Western Conference Finals', matchupSlot: 1, bestOf: 7, higherSeedCode: 'MIN', higherSeedRank: 3, higherSeedWins: 2, lowerSeedCode: 'SAS', lowerSeedRank: 8, lowerSeedWins: 4, winnerCode: 'SAS' },

      // Eastern Conference - First Round (Single Elimination 1-0)
      { conference: 'East', round: 1, roundName: 'Eastern Conference First Round', matchupSlot: 1, bestOf: 1, higherSeedCode: 'CHI', higherSeedRank: 1, higherSeedWins: 0, lowerSeedCode: 'BOS', lowerSeedRank: 8, lowerSeedWins: 1, winnerCode: 'BOS' },
      { conference: 'East', round: 1, roundName: 'Eastern Conference First Round', matchupSlot: 2, bestOf: 1, higherSeedCode: 'CLE', higherSeedRank: 4, higherSeedWins: 1, lowerSeedCode: 'SEA', lowerSeedRank: 5, lowerSeedWins: 0, winnerCode: 'CLE' },
      { conference: 'East', round: 1, roundName: 'Eastern Conference First Round', matchupSlot: 3, bestOf: 1, higherSeedCode: 'IND', higherSeedRank: 3, higherSeedWins: 0, lowerSeedCode: 'MIL', lowerSeedRank: 6, lowerSeedWins: 1, winnerCode: 'MIL' },
      { conference: 'East', round: 1, roundName: 'Eastern Conference First Round', matchupSlot: 4, bestOf: 1, higherSeedCode: 'TOR', higherSeedRank: 2, higherSeedWins: 0, lowerSeedCode: 'MIA', lowerSeedRank: 7, lowerSeedWins: 1, winnerCode: 'MIA' },
      // Eastern Conference - Semifinals (Single Elimination 1-0)
      { conference: 'East', round: 2, roundName: 'Eastern Conference Semifinals', matchupSlot: 1, bestOf: 1, higherSeedCode: 'CLE', higherSeedRank: 4, higherSeedWins: 0, lowerSeedCode: 'BOS', lowerSeedRank: 8, lowerSeedWins: 1, winnerCode: 'BOS' },
      { conference: 'East', round: 2, roundName: 'Eastern Conference Semifinals', matchupSlot: 2, bestOf: 1, higherSeedCode: 'MIL', higherSeedRank: 6, higherSeedWins: 1, lowerSeedCode: 'MIA', lowerSeedRank: 7, lowerSeedWins: 0, winnerCode: 'MIL' },
      // Eastern Conference - Finals (Best of 7)
      { conference: 'East', round: 3, roundName: 'Eastern Conference Finals', matchupSlot: 1, bestOf: 7, higherSeedCode: 'MIL', higherSeedRank: 6, higherSeedWins: 3, lowerSeedCode: 'BOS', lowerSeedRank: 8, lowerSeedWins: 4, winnerCode: 'BOS' },

      // NBA Finals (Best of 7)
      { conference: 'Finals', round: 4, roundName: 'NBA Finals', matchupSlot: 1, bestOf: 7, higherSeedCode: 'BOS', higherSeedRank: 8, higherSeedWins: 4, lowerSeedCode: 'SAS', lowerSeedRank: 8, lowerSeedWins: 3, winnerCode: 'BOS' },
    ],
  },
];

function findSeasonForSpec(seasons: Season[], spec: HistoricalSeasonSpec): Season | null {
  return (
    seasons.find((s) => s.id === spec.defaultSeasonId) ||
    seasons.find((s) => s.seasonNumber === spec.seasonNumber) ||
    seasons.find((s) => spec.yearPattern.test(s.label)) ||
    null
  );
}

function resolveTeamForCode(teams: Team[], code: string): Team {
  const upper = code.trim().toUpperCase();
  const catalogEntry = FRANCHISE_CATALOG.find((f) => f.code === upper || f.shortCodes.includes(upper));
  const acceptedCodes = new Set(
    (catalogEntry ? [catalogEntry.code, ...catalogEntry.shortCodes] : [upper]).map((c) => c.toUpperCase())
  );

  const matched =
    teams.find((t) => t.id.toLowerCase() === (catalogEntry?.code || upper).toLowerCase()) ||
    teams.find((t) => acceptedCodes.has(t.code.trim().toUpperCase())) ||
    teams.find((t) => resolveFranchiseBranding(t.name, t.code).code === (catalogEntry?.code || upper));

  if (matched) return matched;
  return buildTeamFromImport(
    catalogEntry?.name || upper,
    catalogEntry?.code || upper,
    (catalogEntry?.defaultConference || 'East') as Conference
  );
}

function makeSeriesId(seasonId: string, spec: RawSeriesSpec): string {
  return `series-${seasonId}-${spec.conference}-r${spec.round}-s${spec.matchupSlot}`;
}

export function getHistoricalSpecForSeason(season?: Season | null): HistoricalSeasonSpec | null {
  if (!season) return null;
  return (
    HISTORICAL_PLAYOFF_SPECS.find(
      (spec) =>
        spec.defaultSeasonId === season.id ||
        spec.seasonNumber === season.seasonNumber ||
        spec.yearPattern.test(season.label)
    ) ?? null
  );
}

export function getMissingHistoricalPlayoffSeasonLabels(dataset: LeagueDataset): string[] {
  const missing: string[] = [];
  for (const spec of HISTORICAL_PLAYOFF_SPECS) {
    const season = findSeasonForSpec(dataset.seasons, spec);
    const seasonId = season?.id ?? spec.defaultSeasonId;
    const seasonLabel = season?.label ?? spec.defaultSeasonLabel;

    const existingSeriesCount = dataset.playoffSeries.filter((s) => s.seasonId === seasonId).length;
    const existingChamp = dataset.championships.find((c) => c.seasonId === seasonId || c.id === seasonId);
    const champComplete = Boolean(existingChamp && existingChamp.runnerUpTeamName && existingChamp.seriesScore);
    const hasCloseout =
      !spec.closeoutGame ||
      dataset.games.some((g) => g.id === spec.closeoutGame!.id || (g.seasonId === seasonId && g.gameType === 'playoff'));

    if (existingSeriesCount < spec.series.length || !champComplete || !hasCloseout) {
      missing.push(seasonLabel);
    }
  }
  return missing;
}

export function applyHistoricalPlayoffsFallback(dataset: LeagueDataset): LeagueDataset {
  const teams = [...dataset.teams];
  const teamIds = new Set(teams.map((t) => t.id));
  const playoffSeries = [...dataset.playoffSeries];
  const championships = [...dataset.championships];
  const games = [...dataset.games];

  const ensureTeam = (code: string): Team => {
    const resolved = resolveTeamForCode(teams, code);
    if (!teamIds.has(resolved.id)) {
      teams.push(resolved);
      teamIds.add(resolved.id);
    }
    return resolved;
  };

  for (const spec of HISTORICAL_PLAYOFF_SPECS) {
    const matchedSeason = findSeasonForSpec(dataset.seasons, spec);
    // Only synthesize fallback series for seasons that exist in the league (or when the database has seasons/is empty)
    if (!matchedSeason && dataset.seasons.length > 0) continue;

    const seasonId = matchedSeason?.id ?? spec.defaultSeasonId;
    const seasonLabel = matchedSeason?.label ?? spec.defaultSeasonLabel;
    const seasonNumber = matchedSeason?.seasonNumber ?? spec.seasonNumber;

    // 1. Playoff Series fallback (merge missing slots individually so partial edits like videoUrl never drop sibling series)
    for (const s of spec.series) {
      const seriesId = makeSeriesId(seasonId, s);
      const alreadyExists = dataset.playoffSeries.some(
        (existing) =>
          existing.id === seriesId ||
          (existing.seasonId === seasonId &&
            existing.conference === s.conference &&
            existing.round === s.round &&
            existing.matchupSlot === s.matchupSlot)
      );
      if (alreadyExists) continue;

      const high = ensureTeam(s.higherSeedCode);
      const low = ensureTeam(s.lowerSeedCode);
      const winner = ensureTeam(s.winnerCode);
      playoffSeries.push({
        id: seriesId,
        seasonId,
        seasonLabel,
        conference: s.conference,
        round: s.round,
        roundName: s.roundName,
        matchupSlot: s.matchupSlot,
        higherSeedTeamId: high.id,
        higherSeedRank: s.higherSeedRank,
        lowerSeedTeamId: low.id,
        lowerSeedRank: s.lowerSeedRank,
        higherSeedWins: s.higherSeedWins,
        lowerSeedWins: s.lowerSeedWins,
        winnerTeamId: winner.id,
        status: 'completed',
        bestOf: s.bestOf,
      });
    }

    // 2. Championship enrichment / fallback (preserving existing Finals MVP)
    const champTeam = ensureTeam(spec.championCode);
    const runnerTeam = ensureTeam(spec.runnerUpCode);
    const existingIdx = championships.findIndex((c) => c.seasonId === seasonId || c.id === seasonId);
    const fmvpAccolade = dataset.accolades.find(
      (a) => a.seasonId === seasonId && a.award.toLowerCase().includes('finals mvp')
    );

    if (existingIdx >= 0) {
      const existing = championships[existingIdx];
      championships[existingIdx] = {
        ...existing,
        championTeamId: existing.championTeamId || champTeam.id,
        championTeamName: existing.championTeamName || champTeam.name,
        runnerUpTeamId: existing.runnerUpTeamId || runnerTeam.id,
        runnerUpTeamName: existing.runnerUpTeamName || runnerTeam.name,
        seriesScore: existing.seriesScore || spec.seriesScore,
        finalsMvpPlayerId: existing.finalsMvpPlayerId ?? fmvpAccolade?.playerId ?? null,
        finalsMvpPlayerName: existing.finalsMvpPlayerName ?? fmvpAccolade?.playerName ?? null,
      };
    } else {
      championships.push({
        id: seasonId,
        seasonId,
        seasonLabel,
        seasonNumber,
        championTeamId: champTeam.id,
        championTeamName: champTeam.name,
        runnerUpTeamId: runnerTeam.id,
        runnerUpTeamName: runnerTeam.name,
        seriesScore: spec.seriesScore,
        finalsMvpPlayerId: fmvpAccolade?.playerId ?? null,
        finalsMvpPlayerName: fmvpAccolade?.playerName ?? null,
      });
    }

    // 3. Closeout Game fallback
    if (spec.closeoutGame) {
      const cg = spec.closeoutGame;
      const finalsSeries = spec.series.find((s) => s.conference === 'Finals' && s.round === 4);
      const finalsSeriesId = finalsSeries ? makeSeriesId(seasonId, finalsSeries) : null;
      const alreadyHasGame = games.some(
        (g) => g.id === cg.id || (g.seasonId === seasonId && g.gameType === 'playoff' && g.seriesId === finalsSeriesId && g.gameNumber === cg.gameNumber)
      );
      if (!alreadyHasGame) {
        const home = ensureTeam(cg.homeCode);
        const away = ensureTeam(cg.awayCode);
        const winner = ensureTeam(cg.winnerCode);
        games.push({
          id: cg.id,
          seasonId,
          seasonLabel,
          gameType: 'playoff',
          seriesId: finalsSeriesId,
          gameNumber: cg.gameNumber,
          date: cg.date,
          homeTeamId: home.id,
          awayTeamId: away.id,
          homeScore: cg.homeScore,
          awayScore: cg.awayScore,
          winnerTeamId: winner.id,
          overtimePeriods: 0,
          notes: cg.notes,
        });
      }
    }
  }

  championships.sort((a, b) => (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0));

  return {
    ...dataset,
    teams,
    playoffSeries,
    championships,
    games,
  };
}

export function buildHistoricalPlayoffBatchOps(dataset: LeagueDataset): BatchWriteOp[] {
  const ops: BatchWriteOp[] = [];
  const teams = [...dataset.teams];
  const createdTeamIds = new Set(teams.map((t) => t.id));

  const ensureTeamOp = (code: string): Team => {
    const resolved = resolveTeamForCode(teams, code);
    if (!createdTeamIds.has(resolved.id)) {
      teams.push(resolved);
      createdTeamIds.add(resolved.id);
      ops.push({
        collection: 'teams',
        id: resolved.id,
        data: {
          id: resolved.id,
          name: resolved.name,
          city: resolved.city ?? null,
          code: resolved.code,
          conference: resolved.conference,
          division: resolved.division ?? null,
          primaryColor: resolved.primaryColor,
          secondaryColor: resolved.secondaryColor,
          logoUrl: resolved.logoUrl ?? null,
          foundedYear: resolved.foundedYear ?? null,
        },
      });
    }
    return resolved;
  };

  for (const spec of HISTORICAL_PLAYOFF_SPECS) {
    const matchedSeason = findSeasonForSpec(dataset.seasons, spec);
    const seasonId = matchedSeason?.id ?? spec.defaultSeasonId;
    const seasonLabel = matchedSeason?.label ?? spec.defaultSeasonLabel;
    const seasonNumber = matchedSeason?.seasonNumber ?? spec.seasonNumber;

    const champTeam = ensureTeamOp(spec.championCode);
    const runnerTeam = ensureTeamOp(spec.runnerUpCode);

    const existingChamp = dataset.championships.find((c) => c.seasonId === seasonId || c.id === seasonId);
    const fmvpAccolade = dataset.accolades.find(
      (a) => a.seasonId === seasonId && a.award.toLowerCase().includes('finals mvp')
    );
    const finalsMvpPlayerId = existingChamp?.finalsMvpPlayerId ?? matchedSeason?.finalsMvpPlayerId ?? fmvpAccolade?.playerId ?? null;
    const finalsMvpPlayerName = existingChamp?.finalsMvpPlayerName ?? fmvpAccolade?.playerName ?? null;

    if (!matchedSeason) {
      ops.push({
        collection: 'seasons',
        id: seasonId,
        data: {
          id: seasonId,
          label: seasonLabel,
          seasonNumber,
          isCurrent: false,
          status: 'completed',
          championTeamId: champTeam.id,
          finalsMvpPlayerId,
          notes: null,
          updatedAt: new Date().toISOString(),
        },
      });
    } else {
      ops.push({
        collection: 'seasons',
        id: matchedSeason.id,
        data: {
          id: matchedSeason.id,
          label: matchedSeason.label,
          seasonNumber: matchedSeason.seasonNumber,
          isCurrent: matchedSeason.isCurrent,
          status: matchedSeason.status,
          championTeamId: champTeam.id,
          finalsMvpPlayerId,
          notes: matchedSeason.notes ?? null,
          updatedAt: new Date().toISOString(),
        },
      });
    }

    // Write all 15 series for the season (preserving any existing videoUrl)
    for (const s of spec.series) {
      const high = ensureTeamOp(s.higherSeedCode);
      const low = ensureTeamOp(s.lowerSeedCode);
      const winner = ensureTeamOp(s.winnerCode);
      const seriesId = makeSeriesId(seasonId, s);
      const existingSeries = dataset.playoffSeries.find((ps) => ps.id === seriesId);
      const payload: PlayoffSeries = {
        id: seriesId,
        seasonId,
        seasonLabel,
        conference: s.conference,
        round: s.round,
        roundName: s.roundName,
        matchupSlot: s.matchupSlot,
        higherSeedTeamId: high.id,
        higherSeedRank: s.higherSeedRank,
        lowerSeedTeamId: low.id,
        lowerSeedRank: s.lowerSeedRank,
        higherSeedWins: s.higherSeedWins,
        lowerSeedWins: s.lowerSeedWins,
        winnerTeamId: winner.id,
        status: 'completed',
        bestOf: s.bestOf,
        videoUrl: existingSeries?.videoUrl ?? null,
        gameVideos: existingSeries?.gameVideos ?? null,
      };
      ops.push({ collection: 'playoffSeries', id: seriesId, data: { ...payload } });
    }

    // Write Championship record
    const champRecord: Championship = {
      id: seasonId,
      seasonId,
      seasonLabel,
      seasonNumber,
      championTeamId: champTeam.id,
      championTeamName: champTeam.name,
      runnerUpTeamId: runnerTeam.id,
      runnerUpTeamName: runnerTeam.name,
      seriesScore: spec.seriesScore,
      finalsMvpPlayerId,
      finalsMvpPlayerName,
    };
    ops.push({ collection: 'championships', id: seasonId, data: { ...champRecord } });

    // Write Finals closeout game if provided (preserving any existing videoUrl)
    if (spec.closeoutGame) {
      const cg = spec.closeoutGame;
      const finalsSeries = spec.series.find((s) => s.conference === 'Finals' && s.round === 4);
      const finalsSeriesId = finalsSeries ? makeSeriesId(seasonId, finalsSeries) : null;
      const existingGame = dataset.games.find((g) => g.id === cg.id);
      const home = ensureTeamOp(cg.homeCode);
      const away = ensureTeamOp(cg.awayCode);
      const winner = ensureTeamOp(cg.winnerCode);
      const gameRecord: Game = {
        id: cg.id,
        seasonId,
        seasonLabel,
        gameType: 'playoff',
        seriesId: finalsSeriesId,
        gameNumber: cg.gameNumber,
        date: cg.date,
        homeTeamId: home.id,
        awayTeamId: away.id,
        homeScore: cg.homeScore,
        awayScore: cg.awayScore,
        winnerTeamId: winner.id,
        overtimePeriods: 0,
        notes: cg.notes,
        videoUrl: existingGame?.videoUrl ?? null,
      };
      ops.push({ collection: 'games', id: cg.id, data: { ...gameRecord } });
    }
  }

  return ops;
}
