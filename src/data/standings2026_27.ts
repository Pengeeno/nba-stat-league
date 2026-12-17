import { buildTeamFromImport, FRANCHISE_CATALOG, resolveFranchiseBranding } from './franchises';
import type { BatchWriteOp, LeagueDataset } from '../lib/firestoreService';
import type { Conference, Season, Team, TeamStanding } from '../types/league';

interface RawStandingSpec {
  conference: Conference;
  rank: number;
  code: string;
  teamName: string;
  wins: number;
  losses: number;
  winPct: number;
  gb: string;
  home: string;
  road: string;
  conf: string;
  div: string;
  ppg: number;
  papg: number;
  diff: number;
  streak: string;
}

const STANDINGS_2026_27_SPECS: RawStandingSpec[] = [
  // Eastern Conference (2026-27)
  { conference: 'East', rank: 1, code: 'CLE', teamName: 'Cleveland Cavaliers', wins: 56, losses: 26, winPct: 0.683, gb: '—', home: '30-12', road: '26-14', conf: '35-17', div: '15-3', ppg: 116.8, papg: 110.3, diff: 6.5, streak: 'L1' },
  { conference: 'East', rank: 2, code: 'BKN', teamName: 'Brooklyn Nets', wins: 51, losses: 31, winPct: 0.622, gb: '5.0', home: '24-17', road: '27-14', conf: '31-21', div: '10-7', ppg: 117.3, papg: 115.4, diff: 2.0, streak: 'L4' },
  { conference: 'East', rank: 3, code: 'ORL', teamName: 'Orlando Magic', wins: 50, losses: 32, winPct: 0.610, gb: '6.0', home: '24-17', road: '26-15', conf: '32-20', div: '10-7', ppg: 119.4, papg: 112.2, diff: 7.2, streak: 'L2' },
  { conference: 'East', rank: 4, code: 'DET', teamName: 'Detroit Pistons', wins: 49, losses: 33, winPct: 0.598, gb: '7.0', home: '23-19', road: '26-14', conf: '33-19', div: '8-8', ppg: 110.7, papg: 104.9, diff: 5.8, streak: 'W2' },
  { conference: 'East', rank: 5, code: 'IND', teamName: 'Indiana Pacers', wins: 47, losses: 35, winPct: 0.573, gb: '9.0', home: '23-17', road: '24-18', conf: '31-21', div: '11-7', ppg: 123.6, papg: 120.0, diff: 3.5, streak: 'W1' },
  { conference: 'East', rank: 6, code: 'MIA', teamName: 'Miami Heat', wins: 46, losses: 36, winPct: 0.561, gb: '10.0', home: '23-17', road: '23-19', conf: '30-22', div: '8-10', ppg: 117.3, papg: 115.3, diff: 2.0, streak: 'W1' },
  { conference: 'East', rank: 7, code: 'TOR', teamName: 'Toronto Raptors', wins: 43, losses: 39, winPct: 0.524, gb: '13.0', home: '27-14', road: '16-25', conf: '28-24', div: '10-7', ppg: 110.5, papg: 108.4, diff: 2.1, streak: 'W4' },
  { conference: 'East', rank: 8, code: 'CHI', teamName: 'Chicago Bulls', wins: 42, losses: 40, winPct: 0.512, gb: '14.0', home: '20-21', road: '22-19', conf: '24-28', div: '7-11', ppg: 116.1, papg: 113.1, diff: 3.0, streak: 'W2' },
  { conference: 'East', rank: 9, code: 'CHA', teamName: 'Charlotte Hornets', wins: 40, losses: 42, winPct: 0.488, gb: '16.0', home: '23-19', road: '17-23', conf: '28-24', div: '11-6', ppg: 124.2, papg: 121.6, diff: 2.6, streak: 'L1' },
  { conference: 'East', rank: 10, code: 'ATL', teamName: 'Atlanta Hawks', wins: 39, losses: 43, winPct: 0.476, gb: '17.0', home: '20-20', road: '19-23', conf: '24-28', div: '8-8', ppg: 119.6, papg: 120.4, diff: -0.8, streak: 'W1' },
  { conference: 'East', rank: 11, code: 'PHI', teamName: 'Philadelphia 76ers', wins: 35, losses: 47, winPct: 0.427, gb: '21.0', home: '20-21', road: '15-26', conf: '21-31', div: '10-8', ppg: 117.8, papg: 122.1, diff: -4.3, streak: 'W1' },
  { conference: 'East', rank: 12, code: 'NYK', teamName: 'New York Knicks', wins: 34, losses: 48, winPct: 0.415, gb: '22.0', home: '18-22', road: '16-26', conf: '20-32', div: '7-11', ppg: 116.9, papg: 120.8, diff: -4.0, streak: 'L4' },
  { conference: 'East', rank: 13, code: 'BOS', teamName: 'Boston Celtics', wins: 32, losses: 50, winPct: 0.390, gb: '24.0', home: '17-25', road: '15-25', conf: '20-32', div: '6-10', ppg: 118.5, papg: 124.5, diff: -6.0, streak: 'L1' },
  { conference: 'East', rank: 14, code: 'WAS', teamName: 'Washington Wizards', wins: 28, losses: 54, winPct: 0.341, gb: '28.0', home: '11-31', road: '17-23', conf: '15-35', div: '5-11', ppg: 113.7, papg: 121.2, diff: -7.5, streak: 'L1' },
  { conference: 'East', rank: 15, code: 'MIL', teamName: 'Milwaukee Bucks', wins: 24, losses: 58, winPct: 0.293, gb: '32.0', home: '13-28', road: '11-30', conf: '17-35', div: '3-15', ppg: 114.0, papg: 124.4, diff: -10.4, streak: 'W1' },

  // Western Conference (2026-27) — W-L calculated directly from Home + Road splits
  { conference: 'West', rank: 1, code: 'GSW', teamName: 'Golden State Warriors', wins: 61, losses: 21, winPct: 0.744, gb: '—', home: '33-7', road: '28-14', conf: '38-14', div: '11-6', ppg: 123.2, papg: 112.2, diff: 10.9, streak: 'W4' },
  { conference: 'West', rank: 2, code: 'MIN', teamName: 'Minnesota Timberwolves', wins: 59, losses: 23, winPct: 0.720, gb: '2.0', home: '33-9', road: '26-14', conf: '39-13', div: '13-5', ppg: 120.3, papg: 110.6, diff: 9.7, streak: 'W4' },
  { conference: 'West', rank: 3, code: 'DAL', teamName: 'Dallas Mavericks', wins: 59, losses: 23, winPct: 0.720, gb: '2.0', home: '27-13', road: '32-10', conf: '40-12', div: '15-2', ppg: 118.8, papg: 108.9, diff: 9.9, streak: 'W2' },
  { conference: 'West', rank: 4, code: 'SAC', teamName: 'Sacramento Kings', wins: 52, losses: 30, winPct: 0.634, gb: '9.0', home: '27-14', road: '25-16', conf: '30-22', div: '8-9', ppg: 117.2, papg: 110.7, diff: 6.5, streak: 'W1' },
  { conference: 'West', rank: 5, code: 'SAS', teamName: 'San Antonio Spurs', wins: 48, losses: 34, winPct: 0.585, gb: '13.0', home: '25-17', road: '23-17', conf: '29-23', div: '10-7', ppg: 121.1, papg: 118.9, diff: 2.2, streak: 'L2' },
  { conference: 'West', rank: 6, code: 'LAL', teamName: 'Los Angeles Lakers', wins: 48, losses: 34, winPct: 0.585, gb: '13.0', home: '25-15', road: '23-19', conf: '31-19', div: '11-5', ppg: 123.0, papg: 120.6, diff: 2.5, streak: 'L5' },
  { conference: 'West', rank: 7, code: 'POR', teamName: 'Portland Trail Blazers', wins: 43, losses: 39, winPct: 0.524, gb: '18.0', home: '22-20', road: '21-19', conf: '27-25', div: '9-8', ppg: 117.3, papg: 117.2, diff: 0.1, streak: 'W3' },
  { conference: 'West', rank: 8, code: 'UTA', teamName: 'Utah Jazz', wins: 40, losses: 42, winPct: 0.488, gb: '21.0', home: '24-18', road: '16-24', conf: '24-28', div: '5-11', ppg: 122.5, papg: 124.0, diff: -1.6, streak: 'L1' },
  { conference: 'West', rank: 9, code: 'PHX', teamName: 'Phoenix Suns', wins: 38, losses: 44, winPct: 0.463, gb: '23.0', home: '17-23', road: '21-21', conf: '24-28', div: '8-9', ppg: 117.2, papg: 117.7, diff: -0.5, streak: 'W1' },
  { conference: 'West', rank: 10, code: 'LAC', teamName: 'LA Clippers', wins: 37, losses: 45, winPct: 0.451, gb: '24.0', home: '16-26', road: '21-19', conf: '22-30', div: '4-13', ppg: 121.4, papg: 119.0, diff: 2.4, streak: 'L12' },
  { conference: 'West', rank: 11, code: 'DEN', teamName: 'Denver Nuggets', wins: 34, losses: 48, winPct: 0.415, gb: '27.0', home: '17-24', road: '17-24', conf: '23-29', div: '9-8', ppg: 120.9, papg: 122.8, diff: -1.9, streak: 'W6' },
  { conference: 'West', rank: 12, code: 'OKC', teamName: 'Oklahoma City Thunder', wins: 30, losses: 52, winPct: 0.366, gb: '31.0', home: '12-28', road: '18-24', conf: '23-29', div: '7-11', ppg: 119.1, papg: 124.0, diff: -5.0, streak: 'L3' },
  { conference: 'West', rank: 13, code: 'NOP', teamName: 'New Orleans Pelicans', wins: 28, losses: 54, winPct: 0.341, gb: '33.0', home: '15-25', road: '13-29', conf: '17-35', div: '7-9', ppg: 115.7, papg: 125.9, diff: -10.2, streak: 'L3' },
  { conference: 'West', rank: 14, code: 'HOU', teamName: 'Houston Rockets', wins: 27, losses: 55, winPct: 0.329, gb: '34.0', home: '14-28', road: '13-27', conf: '14-38', div: '8-9', ppg: 111.7, papg: 120.5, diff: -8.9, streak: 'L4' },
  { conference: 'West', rank: 15, code: 'MEM', teamName: 'Memphis Grizzlies', wins: 10, losses: 72, winPct: 0.122, gb: '51.0', home: '4-36', road: '6-36', conf: '8-44', div: '2-15', ppg: 113.1, papg: 131.0, diff: -17.8, streak: 'L1' },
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

function resolveTeamForStanding(teams: Team[], spec: RawStandingSpec): Team {
  const upper = spec.code.trim().toUpperCase();
  const catalogEntry = FRANCHISE_CATALOG.find((f) => f.code === upper || f.shortCodes.includes(upper));
  const acceptedCodes = new Set(
    (catalogEntry ? [catalogEntry.code, ...catalogEntry.shortCodes] : [upper]).map((c) => c.toUpperCase())
  );

  const matched =
    teams.find((t) => t.id.toLowerCase() === (catalogEntry?.code || upper).toLowerCase()) ||
    teams.find((t) => acceptedCodes.has(t.code.trim().toUpperCase())) ||
    teams.find((t) => resolveFranchiseBranding(t.name, t.code).code === (catalogEntry?.code || upper));

  if (matched) return matched;
  return buildTeamFromImport(spec.teamName, spec.code, spec.conference);
}

export function is2026StandingsMissingInFirestore(dataset: LeagueDataset): boolean {
  const season = find2026Season(dataset.seasons);
  if (!season) return true;
  const count = dataset.standings.filter((st) => st.seasonId === season.id).length;
  return count < STANDINGS_2026_27_SPECS.length;
}

export function applyStandings2026Fallback(dataset: LeagueDataset): LeagueDataset {
  const seasons = [...dataset.seasons];
  const teams = [...dataset.teams];
  const teamIds = new Set(teams.map((t) => t.id));
  const standings = [...dataset.standings];

  let season = find2026Season(seasons);
  if (!season) {
    season = {
      id: DEFAULT_2026_SEASON_ID,
      label: DEFAULT_2026_SEASON_LABEL,
      seasonNumber: 3,
      isCurrent: false,
      status: 'active',
      championTeamId: null,
      finalsMvpPlayerId: null,
      notes: null,
      updatedAt: null,
    };
    seasons.push(season);
    seasons.sort((a, b) => a.seasonNumber - b.seasonNumber);
  }

  const hasFirestoreStandings = dataset.standings.some((st) => st.seasonId === season!.id);
  if (!hasFirestoreStandings) {
    for (const spec of STANDINGS_2026_27_SPECS) {
      const team = resolveTeamForStanding(teams, spec);
      if (!teamIds.has(team.id)) {
        teams.push(team);
        teamIds.add(team.id);
      }
      standings.push({
        id: `${season.id}_${team.id}`,
        seasonId: season.id,
        seasonLabel: season.label,
        conference: spec.conference,
        rank: spec.rank,
        teamId: team.id,
        teamName: spec.teamName,
        code: spec.code,
        wins: spec.wins,
        losses: spec.losses,
        winPct: spec.winPct,
        gb: spec.gb,
        home: spec.home,
        road: spec.road,
        conf: spec.conf,
        div: spec.div,
        ppg: spec.ppg,
        papg: spec.papg,
        diff: spec.diff,
        streak: spec.streak,
      });
    }
  }

  return {
    ...dataset,
    seasons,
    teams,
    standings,
  };
}

export function build2026StandingsBatchOps(dataset: LeagueDataset): BatchWriteOp[] {
  const ops: BatchWriteOp[] = [];
  const teams = [...dataset.teams];
  const existingTeamIds = new Set(teams.map((t) => t.id));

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
        isCurrent: false,
        status: 'active',
        championTeamId: null,
        finalsMvpPlayerId: null,
        notes: null,
        updatedAt: new Date().toISOString(),
      },
    });
  }

  for (const spec of STANDINGS_2026_27_SPECS) {
    const team = resolveTeamForStanding(teams, spec);
    if (!existingTeamIds.has(team.id)) {
      teams.push(team);
      existingTeamIds.add(team.id);
      ops.push({
        collection: 'teams',
        id: team.id,
        data: {
          id: team.id,
          name: team.name,
          city: team.city ?? null,
          code: team.code,
          conference: team.conference,
          division: team.division ?? null,
          primaryColor: team.primaryColor,
          secondaryColor: team.secondaryColor,
          logoUrl: team.logoUrl ?? null,
          foundedYear: team.foundedYear ?? null,
        },
      });
    }

    const standing: TeamStanding = {
      id: `${seasonId}_${team.id}`,
      seasonId,
      seasonLabel,
      conference: spec.conference,
      rank: spec.rank,
      teamId: team.id,
      teamName: spec.teamName,
      code: spec.code,
      wins: spec.wins,
      losses: spec.losses,
      winPct: spec.winPct,
      gb: spec.gb,
      home: spec.home,
      road: spec.road,
      conf: spec.conf,
      div: spec.div,
      ppg: spec.ppg,
      papg: spec.papg,
      diff: spec.diff,
      streak: spec.streak,
    };

    ops.push({
      collection: 'standings',
      id: standing.id,
      data: { ...standing },
    });
  }

  return ops;
}
