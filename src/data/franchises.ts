import type { Conference, Season, Team } from '../types/league';

export interface FranchiseBranding {
  code: string;
  name: string;
  city: string;
  defaultConference: Conference;
  division: string;
  primaryColor: string;
  secondaryColor: string;
  shortCodes: string[];
  nameKeywords: string[];
  defaultFoundedYear?: number | null;
}

export const FRANCHISE_CATALOG: FranchiseBranding[] = [
  { code: 'ATL', name: 'Atlanta Hawks', city: 'Atlanta', defaultConference: 'East', division: 'Southeast', primaryColor: '#E03A3E', secondaryColor: '#C1D32F', shortCodes: ['ATL'], nameKeywords: ['hawks', 'atlanta'] },
  { code: 'BOS', name: 'Boston Celtics', city: 'Boston', defaultConference: 'East', division: 'Atlantic', primaryColor: '#007A33', secondaryColor: '#BA9653', shortCodes: ['BOS'], nameKeywords: ['celtics', 'boston'] },
  { code: 'BKN', name: 'Brooklyn Nets', city: 'Brooklyn', defaultConference: 'East', division: 'Atlantic', primaryColor: '#FFFFFF', secondaryColor: '#4A5568', shortCodes: ['BKN', 'BRK', 'BK', 'NJN'], nameKeywords: ['nets', 'brooklyn'], defaultFoundedYear: 2026 },
  { code: 'CHA', name: 'Charlotte Hornets', city: 'Charlotte', defaultConference: 'East', division: 'Southeast', primaryColor: '#1D1160', secondaryColor: '#00788C', shortCodes: ['CHA', 'CHO', 'CHH'], nameKeywords: ['hornets', 'charlotte'] },
  { code: 'CHI', name: 'Chicago Bulls', city: 'Chicago', defaultConference: 'East', division: 'Central', primaryColor: '#CE1141', secondaryColor: '#111111', shortCodes: ['CHI'], nameKeywords: ['bulls', 'chicago'] },
  { code: 'CLE', name: 'Cleveland Cavaliers', city: 'Cleveland', defaultConference: 'East', division: 'Central', primaryColor: '#860038', secondaryColor: '#FDBB30', shortCodes: ['CLE'], nameKeywords: ['cavaliers', 'cavs', 'cleveland'] },
  { code: 'DET', name: 'Detroit Pistons', city: 'Detroit', defaultConference: 'East', division: 'Central', primaryColor: '#C8102E', secondaryColor: '#1D42BA', shortCodes: ['DET'], nameKeywords: ['pistons', 'detroit'] },
  { code: 'IND', name: 'Indiana Pacers', city: 'Indiana', defaultConference: 'East', division: 'Central', primaryColor: '#002D62', secondaryColor: '#FDBB30', shortCodes: ['IND'], nameKeywords: ['pacers', 'indiana'] },
  { code: 'MIA', name: 'Miami Heat', city: 'Miami', defaultConference: 'East', division: 'Southeast', primaryColor: '#98002E', secondaryColor: '#F9A01B', shortCodes: ['MIA'], nameKeywords: ['heat', 'miami'] },
  { code: 'MIL', name: 'Milwaukee Bucks', city: 'Milwaukee', defaultConference: 'East', division: 'Central', primaryColor: '#00471B', secondaryColor: '#EEE1C6', shortCodes: ['MIL'], nameKeywords: ['bucks', 'milwaukee'] },
  { code: 'NYK', name: 'New York Knicks', city: 'New York', defaultConference: 'East', division: 'Atlantic', primaryColor: '#006BB6', secondaryColor: '#F58426', shortCodes: ['NYK', 'NY'], nameKeywords: ['knicks', 'new york'] },
  { code: 'ORL', name: 'Orlando Magic', city: 'Orlando', defaultConference: 'East', division: 'Southeast', primaryColor: '#0077C0', secondaryColor: '#C4CED4', shortCodes: ['ORL'], nameKeywords: ['magic', 'orlando'] },
  { code: 'PHI', name: 'Philadelphia 76ers', city: 'Philadelphia', defaultConference: 'East', division: 'Atlantic', primaryColor: '#006BB6', secondaryColor: '#ED174C', shortCodes: ['PHI'], nameKeywords: ['76ers', 'sixers', 'philadelphia'] },
  { code: 'SEA', name: 'Seattle SuperSonics', city: 'Seattle', defaultConference: 'East', division: 'Atlantic', primaryColor: '#00653A', secondaryColor: '#FFC200', shortCodes: ['SEA'], nameKeywords: ['supersonics', 'sonics', 'seattle'] },
  { code: 'TOR', name: 'Toronto Raptors', city: 'Toronto', defaultConference: 'East', division: 'Atlantic', primaryColor: '#CE1141', secondaryColor: '#A1A1AA', shortCodes: ['TOR'], nameKeywords: ['raptors', 'toronto'] },
  { code: 'WAS', name: 'Washington Wizards', city: 'Washington', defaultConference: 'East', division: 'Southeast', primaryColor: '#002B5C', secondaryColor: '#E31837', shortCodes: ['WAS', 'WSH'], nameKeywords: ['wizards', 'washington'] },
  { code: 'DAL', name: 'Dallas Mavericks', city: 'Dallas', defaultConference: 'West', division: 'Southwest', primaryColor: '#00538C', secondaryColor: '#B8C4CA', shortCodes: ['DAL'], nameKeywords: ['mavericks', 'mavs', 'dallas'] },
  { code: 'DEN', name: 'Denver Nuggets', city: 'Denver', defaultConference: 'West', division: 'Northwest', primaryColor: '#0E2240', secondaryColor: '#FEC524', shortCodes: ['DEN'], nameKeywords: ['nuggets', 'denver'] },
  { code: 'GSW', name: 'Golden State Warriors', city: 'Golden State', defaultConference: 'West', division: 'Pacific', primaryColor: '#1D428A', secondaryColor: '#FFC72C', shortCodes: ['GSW', 'GS'], nameKeywords: ['warriors', 'golden state'] },
  { code: 'HOU', name: 'Houston Rockets', city: 'Houston', defaultConference: 'West', division: 'Southwest', primaryColor: '#CE1141', secondaryColor: '#C4CED4', shortCodes: ['HOU'], nameKeywords: ['rockets', 'houston'] },
  { code: 'LAC', name: 'LA Clippers', city: 'Los Angeles', defaultConference: 'West', division: 'Pacific', primaryColor: '#C8102E', secondaryColor: '#1D428A', shortCodes: ['LAC'], nameKeywords: ['clippers', 'la clippers', 'los angeles clippers'] },
  { code: 'LAL', name: 'Los Angeles Lakers', city: 'Los Angeles', defaultConference: 'West', division: 'Pacific', primaryColor: '#552583', secondaryColor: '#FDB927', shortCodes: ['LAL'], nameKeywords: ['lakers', 'la lakers', 'los angeles lakers'] },
  { code: 'MEM', name: 'Memphis Grizzlies', city: 'Memphis', defaultConference: 'West', division: 'Southwest', primaryColor: '#5D76A9', secondaryColor: '#12173F', shortCodes: ['MEM'], nameKeywords: ['grizzlies', 'memphis'] },
  { code: 'MIN', name: 'Minnesota Timberwolves', city: 'Minnesota', defaultConference: 'West', division: 'Northwest', primaryColor: '#0C2340', secondaryColor: '#78BE20', shortCodes: ['MIN'], nameKeywords: ['timberwolves', 'wolves', 'minnesota'] },
  { code: 'NOP', name: 'New Orleans Pelicans', city: 'New Orleans', defaultConference: 'West', division: 'Southwest', primaryColor: '#0C2340', secondaryColor: '#C8102E', shortCodes: ['NOP', 'NO', 'NOH', 'NOK'], nameKeywords: ['pelicans', 'new orleans'] },
  { code: 'OKC', name: 'Oklahoma City Thunder', city: 'Oklahoma City', defaultConference: 'West', division: 'Northwest', primaryColor: '#007AC1', secondaryColor: '#EF3B24', shortCodes: ['OKC'], nameKeywords: ['thunder', 'oklahoma city'] },
  { code: 'PHX', name: 'Phoenix Suns', city: 'Phoenix', defaultConference: 'West', division: 'Pacific', primaryColor: '#1D1160', secondaryColor: '#E56020', shortCodes: ['PHX', 'PHO'], nameKeywords: ['suns', 'phoenix'] },
  { code: 'POR', name: 'Portland Trail Blazers', city: 'Portland', defaultConference: 'West', division: 'Northwest', primaryColor: '#E03A3E', secondaryColor: '#27272A', shortCodes: ['POR'], nameKeywords: ['trail blazers', 'blazers', 'portland'] },
  { code: 'SAC', name: 'Sacramento Kings', city: 'Sacramento', defaultConference: 'West', division: 'Pacific', primaryColor: '#5A2D81', secondaryColor: '#63727A', shortCodes: ['SAC'], nameKeywords: ['kings', 'sacramento'] },
  { code: 'SAS', name: 'San Antonio Spurs', city: 'San Antonio', defaultConference: 'West', division: 'Southwest', primaryColor: '#C4CED4', secondaryColor: '#18181B', shortCodes: ['SAS', 'SA'], nameKeywords: ['spurs', 'san antonio'] },
  { code: 'UTA', name: 'Utah Jazz', city: 'Utah', defaultConference: 'West', division: 'Northwest', primaryColor: '#002B5C', secondaryColor: '#F9A01B', shortCodes: ['UTA', 'UTH'], nameKeywords: ['jazz', 'utah'] },
];

export function resolveFranchiseBranding(inputNameOrCode: string, explicitCode?: string): FranchiseBranding & { matchedKnown: boolean } {
  const norm = inputNameOrCode.trim().toLowerCase();
  const upperInput = inputNameOrCode.trim().toUpperCase();
  const codeNorm = (explicitCode || '').trim().toUpperCase();

  // 1. Exact shortCode match from explicit code or raw input (e.g. NO, GS, SA, NY, NOP, GSW, SAS, NYK, SEA)
  if (codeNorm) {
    const byExplicitCode = FRANCHISE_CATALOG.find((f) => f.shortCodes.includes(codeNorm));
    if (byExplicitCode) return { ...byExplicitCode, matchedKnown: true };
  }

  const byInputCode = FRANCHISE_CATALOG.find((f) => f.shortCodes.includes(upperInput));
  if (byInputCode) return { ...byInputCode, matchedKnown: true };

  // 2. Exact full name match
  const exactName = FRANCHISE_CATALOG.find((f) => f.name.toLowerCase() === norm);
  if (exactName) return { ...exactName, matchedKnown: true };

  // 3. Multi-character keyword match (safe from 2-letter substring collisions)
  const byKeyword = FRANCHISE_CATALOG.find((f) =>
    f.nameKeywords.some((kw) => norm === kw || norm.includes(kw))
  );
  if (byKeyword) return { ...byKeyword, matchedKnown: true };

  // Fallback generated branding for any custom expansion team
  const fallbackCode = (explicitCode || inputNameOrCode.slice(0, 3)).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'TM';
  return {
    code: fallbackCode,
    name: inputNameOrCode.trim() || 'Unknown Team',
    city: inputNameOrCode.trim().split(' ')[0] || 'League',
    defaultConference: 'East',
    division: 'Custom',
    primaryColor: '#E86A24',
    secondaryColor: '#334155',
    shortCodes: [fallbackCode],
    nameKeywords: [norm],
    matchedKnown: false,
  };
}

export function slugifyId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 110) || 'item';
}

export function buildTeamFromImport(name: string, code?: string, conference?: Conference): Team {
  const branding = resolveFranchiseBranding(name, code);
  const finalCode = branding.matchedKnown
    ? branding.code
    : (code || branding.code).trim().toUpperCase();
  const id = slugifyId(finalCode || name);
  const trimmedName = name.trim();
  const finalName =
    branding.matchedKnown && (trimmedName.length <= 3 || trimmedName.toUpperCase() === finalCode)
      ? branding.name
      : trimmedName || branding.name;

  return {
    id,
    name: finalName,
    city: branding.city,
    code: finalCode,
    conference: conference || branding.defaultConference,
    division: branding.division,
    primaryColor: branding.primaryColor,
    secondaryColor: branding.secondaryColor,
    logoUrl: null,
    foundedYear: branding.defaultFoundedYear ?? null,
  };
}

export function getSeasonStartYear(season?: Season | null): number | null {
  if (!season) return null;
  const match = season.label?.match(/\b(20\d{2})\b/);
  if (match) return Number(match[1]);
  if (season.seasonNumber != null && Number.isFinite(season.seasonNumber)) {
    return 2023 + Math.round(season.seasonNumber);
  }
  return null;
}

export function isTeamActiveInSeason(
  team: Team,
  season?: Season | null,
  hasSeasonData = false
): boolean {
  if (!season) return true;
  if (hasSeasonData) return true;
  if (team.foundedYear != null) {
    const startYear = getSeasonStartYear(season);
    if (startYear != null && startYear < team.foundedYear) {
      return false;
    }
  }
  return true;
}

