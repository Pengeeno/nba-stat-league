import { buildTeamFromImport, FRANCHISE_CATALOG, resolveFranchiseBranding } from './franchises';
import type { BatchWriteOp, LeagueDataset } from '../lib/firestoreService';
import type { Conference, PlayoffSeries, Season, Team } from '../types/league';

interface Raw2026SeriesSpec {
  conference: 'West' | 'East' | 'Finals';
  round: 1 | 2 | 3 | 4;
  roundName: string;
  matchupSlot: number;
  bestOf: number;
  higherSeedCode: string | null;
  higherSeedRank: number | null;
  higherSeedWins: number;
  lowerSeedCode: string | null;
  lowerSeedRank: number | null;
  lowerSeedWins: number;
  winnerCode: string | null;
  status: PlayoffSeries['status'];
}

const PLAYOFFS_2026_27_SERIES: Raw2026SeriesSpec[] = [
  // Western Conference - First Round (Single Elimination)
  {
    conference: 'West',
    round: 1,
    roundName: 'Western Conference First Round',
    matchupSlot: 1,
    bestOf: 1,
    higherSeedCode: 'GSW',
    higherSeedRank: 1,
    higherSeedWins: 0,
    lowerSeedCode: 'PHX',
    lowerSeedRank: 8,
    lowerSeedWins: 1,
    winnerCode: 'PHX',
    status: 'completed',
  },
  {
    conference: 'West',
    round: 1,
    roundName: 'Western Conference First Round',
    matchupSlot: 2,
    bestOf: 1,
    higherSeedCode: 'SAC',
    higherSeedRank: 4,
    higherSeedWins: 0,
    lowerSeedCode: 'SAS',
    lowerSeedRank: 5,
    lowerSeedWins: 1,
    winnerCode: 'SAS',
    status: 'completed',
  },
  {
    conference: 'West',
    round: 1,
    roundName: 'Western Conference First Round',
    matchupSlot: 3,
    bestOf: 1,
    higherSeedCode: 'DAL',
    higherSeedRank: 3,
    higherSeedWins: 0,
    lowerSeedCode: 'LAL',
    lowerSeedRank: 6,
    lowerSeedWins: 1,
    winnerCode: 'LAL',
    status: 'completed',
  },
  {
    conference: 'West',
    round: 1,
    roundName: 'Western Conference First Round',
    matchupSlot: 4,
    bestOf: 1,
    higherSeedCode: 'MIN',
    higherSeedRank: 2,
    higherSeedWins: 1,
    lowerSeedCode: 'UTA',
    lowerSeedRank: 7,
    lowerSeedWins: 0,
    winnerCode: 'MIN',
    status: 'completed',
  },
  // Western Conference - Semifinals (Single Elimination)
  {
    conference: 'West',
    round: 2,
    roundName: 'Western Conference Semifinals',
    matchupSlot: 1,
    bestOf: 1,
    higherSeedCode: 'SAS',
    higherSeedRank: 5,
    higherSeedWins: 1,
    lowerSeedCode: 'PHX',
    lowerSeedRank: 8,
    lowerSeedWins: 0,
    winnerCode: 'SAS',
    status: 'completed',
  },
  {
    conference: 'West',
    round: 2,
    roundName: 'Western Conference Semifinals',
    matchupSlot: 2,
    bestOf: 1,
    higherSeedCode: 'MIN',
    higherSeedRank: 2,
    higherSeedWins: 0,
    lowerSeedCode: 'LAL',
    lowerSeedRank: 6,
    lowerSeedWins: 1,
    winnerCode: 'LAL',
    status: 'completed',
  },
  // Western Conference - Finals (Best of 7)
  {
    conference: 'West',
    round: 3,
    roundName: 'Western Conference Finals',
    matchupSlot: 1,
    bestOf: 7,
    higherSeedCode: 'SAS',
    higherSeedRank: 5,
    higherSeedWins: 0,
    lowerSeedCode: 'LAL',
    lowerSeedRank: 6,
    lowerSeedWins: 0,
    winnerCode: null,
    status: 'in_progress',
  },

  // Eastern Conference - First Round (Single Elimination)
  {
    conference: 'East',
    round: 1,
    roundName: 'Eastern Conference First Round',
    matchupSlot: 1,
    bestOf: 1,
    higherSeedCode: 'CLE',
    higherSeedRank: 1,
    higherSeedWins: 0,
    lowerSeedCode: 'CHA',
    lowerSeedRank: 8,
    lowerSeedWins: 1,
    winnerCode: 'CHA',
    status: 'completed',
  },
  {
    conference: 'East',
    round: 1,
    roundName: 'Eastern Conference First Round',
    matchupSlot: 2,
    bestOf: 1,
    higherSeedCode: 'DET',
    higherSeedRank: 4,
    higherSeedWins: 1,
    lowerSeedCode: 'IND',
    lowerSeedRank: 5,
    lowerSeedWins: 0,
    winnerCode: 'DET',
    status: 'completed',
  },
  {
    conference: 'East',
    round: 1,
    roundName: 'Eastern Conference First Round',
    matchupSlot: 3,
    bestOf: 1,
    higherSeedCode: 'ORL',
    higherSeedRank: 3,
    higherSeedWins: 1,
    lowerSeedCode: 'MIA',
    lowerSeedRank: 6,
    lowerSeedWins: 0,
    winnerCode: 'ORL',
    status: 'completed',
  },
  {
    conference: 'East',
    round: 1,
    roundName: 'Eastern Conference First Round',
    matchupSlot: 4,
    bestOf: 1,
    higherSeedCode: 'BKN',
    higherSeedRank: 2,
    higherSeedWins: 0,
    lowerSeedCode: 'CHI',
    lowerSeedRank: 7,
    lowerSeedWins: 1,
    winnerCode: 'CHI',
    status: 'completed',
  },
  // Eastern Conference - Semifinals (Single Elimination)
  {
    conference: 'East',
    round: 2,
    roundName: 'Eastern Conference Semifinals',
    matchupSlot: 1,
    bestOf: 1,
    higherSeedCode: 'DET',
    higherSeedRank: 4,
    higherSeedWins: 0,
    lowerSeedCode: 'CHA',
    lowerSeedRank: 8,
    lowerSeedWins: 0,
    winnerCode: null,
    status: 'in_progress',
  },
  {
    conference: 'East',
    round: 2,
    roundName: 'Eastern Conference Semifinals',
    matchupSlot: 2,
    bestOf: 1,
    higherSeedCode: 'ORL',
    higherSeedRank: 3,
    higherSeedWins: 0,
    lowerSeedCode: 'CHI',
    lowerSeedRank: 7,
    lowerSeedWins: 1,
    winnerCode: 'CHI',
    status: 'completed',
  },
  // Eastern Conference - Finals (Best of 7)
  {
    conference: 'East',
    round: 3,
    roundName: 'Eastern Conference Finals',
    matchupSlot: 1,
    bestOf: 7,
    higherSeedCode: 'CHI',
    higherSeedRank: 7,
    higherSeedWins: 0,
    lowerSeedCode: null,
    lowerSeedRank: null,
    lowerSeedWins: 0,
    winnerCode: null,
    status: 'scheduled',
  },

  // NBA Finals (Best of 7)
  {
    conference: 'Finals',
    round: 4,
    roundName: 'NBA Finals',
    matchupSlot: 1,
    bestOf: 7,
    higherSeedCode: null,
    higherSeedRank: null,
    higherSeedWins: 0,
    lowerSeedCode: null,
    lowerSeedRank: null,
    lowerSeedWins: 0,
    winnerCode: null,
    status: 'scheduled',
  },
];

const DEFAULT_2026_SEASON_ID = 'season-3';
const DEFAULT_2026_SEASON_LABEL = '2026–27';

function find2026Season(seasons: Season[]): Season | null {
  return (
    seasons.find((s) => s.id === DEFAULT_2026_SEASON_ID) ||
    seasons.find((s) => s.seasonNumber === 3) ||
    seasons.find((s) => /2026/i.test(s.label)) ||
    null
  );
}

function resolveTeamForCode(teams: Team[], code: string): Team {
  const upper = code.trim().toUpperCase();
  const catalogEntry = FRANCHISE_CATALOG.find(
    (f) => f.code === upper || f.shortCodes.includes(upper)
  );
  const acceptedCodes = new Set(
    (catalogEntry ? [catalogEntry.code, ...catalogEntry.shortCodes] : [upper]).map((c) =>
      c.toUpperCase()
    )
  );

  const matched =
    teams.find((t) => t.id.toLowerCase() === (catalogEntry?.code || upper).toLowerCase()) ||
    teams.find((t) => acceptedCodes.has(t.code.trim().toUpperCase())) ||
    teams.find(
      (t) => resolveFranchiseBranding(t.name, t.code).code === (catalogEntry?.code || upper)
    );

  if (matched) return matched;
  return buildTeamFromImport(
    catalogEntry?.name || upper,
    catalogEntry?.code || upper,
    (catalogEntry?.defaultConference || 'East') as Conference
  );
}

function makeSeriesId(seasonId: string, spec: Raw2026SeriesSpec): string {
  return `series-${seasonId}-${spec.conference}-r${spec.round}-s${spec.matchupSlot}`;
}

export function is2026PlayoffsMissingInFirestore(dataset: LeagueDataset): boolean {
  const season = find2026Season(dataset.seasons);
  if (!season) return true;
  const count = PLAYOFFS_2026_27_SERIES.filter((spec) => {
    const seriesId = makeSeriesId(season.id, spec);
    return dataset.playoffSeries.some(
      (existing) =>
        existing.id === seriesId ||
        (existing.seasonId === season.id &&
          existing.conference === spec.conference &&
          existing.round === spec.round &&
          existing.matchupSlot === spec.matchupSlot)
    );
  }).length;
  return count < PLAYOFFS_2026_27_SERIES.length;
}

export function applyPlayoffs2026Fallback(dataset: LeagueDataset): LeagueDataset {
  const seasons = [...dataset.seasons];
  const teams = [...dataset.teams];
  const teamIds = new Set(teams.map((t) => t.id));
  const playoffSeries = [...dataset.playoffSeries];

  const ensureTeam = (code: string): Team => {
    const resolved = resolveTeamForCode(teams, code);
    if (!teamIds.has(resolved.id)) {
      teams.push(resolved);
      teamIds.add(resolved.id);
    }
    return resolved;
  };

  let season = find2026Season(seasons);
  if (!season) {
    season = {
      id: DEFAULT_2026_SEASON_ID,
      label: DEFAULT_2026_SEASON_LABEL,
      seasonNumber: 3,
      isCurrent: true,
      status: 'active',
      championTeamId: null,
      finalsMvpPlayerId: null,
      notes: null,
      updatedAt: null,
    };
    seasons.push(season);
    seasons.sort((a, b) => a.seasonNumber - b.seasonNumber);
  }

  for (const s of PLAYOFFS_2026_27_SERIES) {
    const seriesId = makeSeriesId(season.id, s);
    const alreadyExists = dataset.playoffSeries.some(
      (existing) =>
        existing.id === seriesId ||
        (existing.seasonId === season!.id &&
          existing.conference === s.conference &&
          existing.round === s.round &&
          existing.matchupSlot === s.matchupSlot)
    );
    if (alreadyExists) continue;

    const high = s.higherSeedCode ? ensureTeam(s.higherSeedCode) : null;
    const low = s.lowerSeedCode ? ensureTeam(s.lowerSeedCode) : null;
    const winner = s.winnerCode ? ensureTeam(s.winnerCode) : null;

    playoffSeries.push({
      id: seriesId,
      seasonId: season.id,
      seasonLabel: season.label,
      conference: s.conference,
      round: s.round,
      roundName: s.roundName,
      matchupSlot: s.matchupSlot,
      higherSeedTeamId: high?.id ?? null,
      higherSeedRank: s.higherSeedRank,
      lowerSeedTeamId: low?.id ?? null,
      lowerSeedRank: s.lowerSeedRank,
      higherSeedWins: s.higherSeedWins,
      lowerSeedWins: s.lowerSeedWins,
      winnerTeamId: winner?.id ?? null,
      status: s.status,
      bestOf: s.bestOf,
    });
  }

  return {
    ...dataset,
    seasons,
    teams,
    playoffSeries,
  };
}

export function build2026PlayoffsBatchOps(dataset: LeagueDataset): BatchWriteOp[] {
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

  const matchedSeason = find2026Season(dataset.seasons);
  const seasonId = matchedSeason?.id ?? DEFAULT_2026_SEASON_ID;
  const seasonLabel = matchedSeason?.label ?? DEFAULT_2026_SEASON_LABEL;

  if (!matchedSeason) {
    ops.push({
      collection: 'seasons',
      id: seasonId,
      data: {
        id: seasonId,
        label: seasonLabel,
        seasonNumber: 3,
        isCurrent: true,
        status: 'active',
        championTeamId: null,
        finalsMvpPlayerId: null,
        notes: null,
        updatedAt: new Date().toISOString(),
      },
    });
  }

  for (const s of PLAYOFFS_2026_27_SERIES) {
    const high = s.higherSeedCode ? ensureTeamOp(s.higherSeedCode) : null;
    const low = s.lowerSeedCode ? ensureTeamOp(s.lowerSeedCode) : null;
    const winner = s.winnerCode ? ensureTeamOp(s.winnerCode) : null;
    const seriesId = makeSeriesId(seasonId, s);
    const existingSeries = dataset.playoffSeries.find(
      (ps) =>
        ps.id === seriesId ||
        (ps.seasonId === seasonId &&
          ps.conference === s.conference &&
          ps.round === s.round &&
          ps.matchupSlot === s.matchupSlot)
    );

    const existingId = existingSeries?.id ?? seriesId;
    const preserveExistingProgress = Boolean(
      existingSeries &&
        (existingSeries.winnerTeamId ||
          (existingSeries.higherSeedWins ?? 0) > s.higherSeedWins ||
          (existingSeries.lowerSeedWins ?? 0) > s.lowerSeedWins)
    );

    const payload: PlayoffSeries = preserveExistingProgress && existingSeries
      ? {
          ...existingSeries,
          id: existingId,
          seasonId,
          seasonLabel,
          conference: s.conference,
          round: s.round,
          roundName: s.roundName,
          matchupSlot: s.matchupSlot,
          bestOf: existingSeries.bestOf || s.bestOf,
          videoUrl: existingSeries.videoUrl ?? null,
          gameVideos: existingSeries.gameVideos ?? null,
        }
      : {
          id: existingId,
          seasonId,
          seasonLabel,
          conference: s.conference,
          round: s.round,
          roundName: s.roundName,
          matchupSlot: s.matchupSlot,
          higherSeedTeamId: existingSeries?.higherSeedTeamId ?? high?.id ?? null,
          higherSeedRank: existingSeries?.higherSeedRank ?? s.higherSeedRank,
          lowerSeedTeamId: existingSeries?.lowerSeedTeamId ?? low?.id ?? null,
          lowerSeedRank: existingSeries?.lowerSeedRank ?? s.lowerSeedRank,
          higherSeedWins: existingSeries?.higherSeedWins ?? s.higherSeedWins,
          lowerSeedWins: existingSeries?.lowerSeedWins ?? s.lowerSeedWins,
          winnerTeamId: existingSeries?.winnerTeamId ?? winner?.id ?? null,
          status: existingSeries?.status ?? s.status,
          bestOf: s.bestOf,
          videoUrl: existingSeries?.videoUrl ?? null,
          gameVideos: existingSeries?.gameVideos ?? null,
        };

    ops.push({ collection: 'playoffSeries', id: existingId, data: { ...payload } });
  }

  return ops;
}
