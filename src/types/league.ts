export type Conference = 'East' | 'West';

export interface Season {
  id: string;
  label: string;
  seasonNumber: number;
  isCurrent: boolean;
  status: 'upcoming' | 'active' | 'completed';
  championTeamId?: string | null;
  finalsMvpPlayerId?: string | null;
  notes?: string | null;
  updatedAt?: string | null;
}

export interface Team {
  id: string;
  name: string;
  city?: string | null;
  code: string;
  conference: Conference;
  division?: string | null;
  primaryColor: string;
  secondaryColor: string;
  logoUrl?: string | null;
  foundedYear?: number | null;
}

export interface Player {
  id: string;
  name: string;
  currentTeamId?: string | null;
  jerseyNumber?: string | null;
  primaryPos?: string | null;
  secondaryPos?: string | null;
  ovr?: number | null;
  age?: number | null;
  height?: string | null;
  weightLb?: number | null;
  from?: string | null;
  yearsPro?: number | null;
  draft?: string | null;
  personality?: string | null;
  portraitUrl?: string | null;
  isActive: boolean;
}

export interface PlayerSeasonProfile {
  id: string;
  seasonId: string;
  seasonLabel?: string | null;
  seasonNumber?: number | null;
  playerId: string;
  playerName: string;
  teamId: string;
  teamCode?: string | null;
  teamName?: string | null;
  jerseyNumber?: string | null;
  primaryPos?: string | null;
  secondaryPos?: string | null;
  ovr?: number | null;
  age?: number | null;
  height?: string | null;
  weightLb?: number | null;
  from?: string | null;
  yearsPro?: number | null;
  draft?: string | null;
  personality?: string | null;
  awardHistoryText?: string | null;
}

export interface SeasonStat {
  id: string;
  seasonId: string;
  seasonLabel?: string | null;
  seasonNumber: number;
  playerId: string;
  playerName: string;
  teamId: string;
  teamCode?: string | null;
  teamName?: string | null;
  gp?: number | null;
  gs?: number | null;
  mpg?: number | null;
  ppg?: number | null;
  orpg?: number | null;
  rpg?: number | null;
  apg?: number | null;
  spg?: number | null;
  bpg?: number | null;
  topg?: number | null;
  fgPct?: number | null;
  threePct?: number | null;
  ftPct?: number | null;
  totalPts?: number | null;
  totalReb?: number | null;
  totalAst?: number | null;
  totalStl?: number | null;
  totalBlk?: number | null;
  totalTov?: number | null;
}

export interface CareerAverage {
  id: string;
  playerId: string;
  playerName: string;
  currentTeamId?: string | null;
  currentTeamName?: string | null;
  ppg?: number | null;
  orpg?: number | null;
  rpg?: number | null;
  apg?: number | null;
  spg?: number | null;
  bpg?: number | null;
  topg?: number | null;
  fgPct?: number | null;
  threePct?: number | null;
  ftPct?: number | null;
  mpg?: number | null;
}

export interface TeamStanding {
  id: string;
  seasonId: string;
  seasonLabel?: string | null;
  conference: Conference;
  rank: number;
  teamId: string;
  teamName: string;
  code?: string | null;
  wins: number;
  losses: number;
  winPct?: number | null;
  gb?: string | null;
  home?: string | null;
  road?: string | null;
  conf?: string | null;
  div?: string | null;
  ppg?: number | null;
  papg?: number | null;
  diff?: number | null;
  streak?: string | null;
}

export interface Accolade {
  id: string;
  playerId: string;
  playerName: string;
  teamId?: string | null;
  teamName?: string | null;
  award: string;
  awardYear?: number | null;
  seasonId: string;
  seasonLabel?: string | null;
  seasonNumber?: number | null;
}

export interface PlayoffSeries {
  id: string;
  seasonId: string;
  seasonLabel?: string | null;
  conference: 'East' | 'West' | 'Finals';
  round: number;
  roundName: string;
  matchupSlot?: number | null;
  higherSeedTeamId?: string | null;
  higherSeedRank?: number | null;
  lowerSeedTeamId?: string | null;
  lowerSeedRank?: number | null;
  higherSeedWins?: number | null;
  lowerSeedWins?: number | null;
  winnerTeamId?: string | null;
  status: 'scheduled' | 'in_progress' | 'completed';
  bestOf: number;
  videoUrl?: string | null;
  gameVideos?: Record<string, string> | null;
}

export interface Game {
  id: string;
  seasonId: string;
  seasonLabel?: string | null;
  gameType: 'regular' | 'playoff';
  seriesId?: string | null;
  gameNumber?: number | null;
  date: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  winnerTeamId: string;
  overtimePeriods?: number | null;
  notes?: string | null;
  videoUrl?: string | null;
}

export interface PlayerGameStat {
  id: string;
  gameId: string;
  seasonId: string;
  gameType: 'regular' | 'playoff';
  date?: string | null;
  playerId: string;
  playerName?: string | null;
  teamId: string;
  opponentTeamId?: string | null;
  isStarter?: boolean | null;
  min?: number | null;
  pts: number;
  oreb?: number | null;
  dreb?: number | null;
  reb: number;
  ast: number;
  stl?: number | null;
  blk?: number | null;
  tov?: number | null;
  pf?: number | null;
  fgm?: number | null;
  fga?: number | null;
  tpm?: number | null;
  tpa?: number | null;
  ftm?: number | null;
  fta?: number | null;
  plusMinus?: number | null;
}

export interface Transfer {
  id: string;
  playerId: string;
  playerName: string;
  fromTeamId?: string | null;
  toTeamId: string;
  seasonId: string;
  seasonLabel?: string | null;
  date: string;
  transactionType: 'Trade' | 'Free Agency' | 'Draft' | 'Waiver' | 'Extension';
  notes?: string | null;
}

export interface Championship {
  id: string;
  seasonId: string;
  seasonLabel: string;
  seasonNumber?: number | null;
  championTeamId: string;
  championTeamName: string;
  runnerUpTeamId?: string | null;
  runnerUpTeamName?: string | null;
  seriesScore?: string | null;
  finalsMvpPlayerId?: string | null;
  finalsMvpPlayerName?: string | null;
}

export interface NbaCup {
  id: string;
  seasonId: string;
  seasonLabel: string;
  seasonNumber?: number | null;
  status: 'upcoming' | 'in_progress' | 'completed';
  championTeamId?: string | null;
  championTeamName?: string | null;
  runnerUpTeamId?: string | null;
  runnerUpTeamName?: string | null;
  championshipScore?: string | null;
  mvpPlayerId?: string | null;
  mvpPlayerName?: string | null;
  location?: string | null;
  notes?: string | null;
  videoUrl?: string | null;
}

export type NbaCupStage = 'group' | 'quarterfinal' | 'semifinal' | 'championship';

export interface NbaCupGame {
  id: string;
  seasonId: string;
  seasonLabel?: string | null;
  stage: NbaCupStage;
  conference: 'East' | 'West' | 'Final';
  groupName?: string | null;
  matchupSlot?: number | null;
  teamAId?: string | null;
  teamARank?: number | null;
  teamBId?: string | null;
  teamBRank?: number | null;
  scoreA?: number | null;
  scoreB?: number | null;
  winnerTeamId?: string | null;
  date?: string | null;
  notes?: string | null;
  videoUrl?: string | null;
}

export interface MediaAsset {
  id: string;
  kind: 'player_portrait' | 'team_logo';
  entityId: string;
  dataUrl: string;
  updatedAt?: string | null;
}

export interface ImportLog {
  id: string;
  fileName: string;
  importedAt: string;
  importedByUid: string;
  summary: string;
}

export type PlayerProfileTab =
  | 'overview'
  | 'regular'
  | 'playoffs'
  | 'career'
  | 'awards'
  | 'gamelogs'
  | 'highs';

export type PageRoute =
  | { page: 'overview' }
  | { page: 'players'; playerId?: string; tab?: PlayerProfileTab }
  | { page: 'teams'; teamId?: string; seasonId?: string }
  | { page: 'standings'; seasonId?: string }
  | { page: 'leaders' }
  | { page: 'awards'; seasonId?: string }
  | { page: 'playoffs'; seasonId?: string; seriesId?: string; gameId?: string }
  | { page: 'nbacup'; seasonId?: string }
  | { page: 'compare' }
  | { page: 'history' }
  | { page: 'admin' };
