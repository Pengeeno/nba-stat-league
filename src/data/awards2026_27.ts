import { FRANCHISE_CATALOG, resolveFranchiseBranding, slugifyId } from './franchises';
import { classifyAwardCategory } from '../lib/formatters';
import type { BatchWriteOp, LeagueDataset } from '../lib/firestoreService';
import type { Accolade, Player, Season, Team } from '../types/league';

interface Award2026Spec {
  category: string;
  award: string;
  shortCode: string;
  fallbackName: string;
  teamCode?: string;
  isSingleton?: boolean;
  aliases: string[];
}

const AWARDS_2026_27_SPECS: Award2026Spec[] = [
  // Individual Major Awards
  {
    category: 'MVP',
    award: 'MVP',
    shortCode: 'mvp',
    fallbackName: "De'Andre Pearloski",
    teamCode: 'CHA',
    isSingleton: true,
    aliases: ["de'andre pearloski", 'deandre pearloski', 'deandre pearloki', 'pearloski', 'pearloki', 'pearloxki'],
  },
  {
    category: 'Clutch Player of the Year',
    award: 'Clutch Player of the Year',
    shortCode: 'cpoy',
    fallbackName: 'Pierre Wesley',
    teamCode: 'PHX',
    isSingleton: true,
    aliases: ['pierre wesley', 'pierre wexley', 'wesley', 'wexley'],
  },
  {
    category: 'Most Improved Player',
    award: 'Most Improved Player',
    shortCode: 'mip',
    fallbackName: 'Louzada',
    isSingleton: true,
    aliases: ['louzada'],
  },
  {
    category: 'Sixth Man of the Year',
    award: 'Sixth Man of the Year',
    shortCode: '6moy',
    fallbackName: 'Harry The Hawk',
    isSingleton: true,
    aliases: ['harry the hawk'],
  },
  {
    category: 'Defensive Player of the Year',
    award: 'Defensive Player of the Year',
    shortCode: 'dpoy',
    fallbackName: "De'Andre Pearloski",
    teamCode: 'CHA',
    isSingleton: true,
    aliases: ["de'andre pearloski", 'deandre pearloski', 'deandre pearloki', 'pearloski', 'pearloki', 'pearloxki'],
  },

  // All-NBA First Team
  {
    category: 'All-NBA First Team',
    award: 'All-NBA First Team',
    shortCode: 'allnba1',
    fallbackName: "De'Andre Pearloski",
    teamCode: 'CHA',
    aliases: ["de'andre pearloski", 'deandre pearloski', 'deandre pearloki', 'pearloski', 'pearloki'],
  },
  {
    category: 'All-NBA First Team',
    award: 'All-NBA First Team',
    shortCode: 'allnba1',
    fallbackName: 'Gregor Greggy',
    teamCode: 'IND',
    aliases: ['gregor greggy'],
  },
  {
    category: 'All-NBA First Team',
    award: 'All-NBA First Team',
    shortCode: 'allnba1',
    fallbackName: 'Lafayette Maxwell',
    teamCode: 'CLE',
    aliases: ['lafayette maxwell'],
  },
  {
    category: 'All-NBA First Team',
    award: 'All-NBA First Team',
    shortCode: 'allnba1',
    fallbackName: 'The Monster',
    teamCode: 'MIL',
    aliases: ['the monster'],
  },
  {
    category: 'All-NBA First Team',
    award: 'All-NBA First Team',
    shortCode: 'allnba1',
    fallbackName: 'Tung Tung Tung Sahur',
    teamCode: 'GSW',
    aliases: ['tung tung tung sahur'],
  },

  // All-NBA Second Team
  {
    category: 'All-NBA Second Team',
    award: 'All-NBA Second Team',
    shortCode: 'allnba2',
    fallbackName: 'Darjus Rubstavicius',
    teamCode: 'IND',
    aliases: ['darjus rubstavicius'],
  },
  {
    category: 'All-NBA Second Team',
    award: 'All-NBA Second Team',
    shortCode: 'allnba2',
    fallbackName: 'Javaris Vaden',
    teamCode: 'DEN',
    aliases: ['javaris vaden'],
  },
  {
    category: 'All-NBA Second Team',
    award: 'All-NBA Second Team',
    shortCode: 'allnba2',
    fallbackName: 'Pierre Wesley',
    teamCode: 'PHX',
    aliases: ['pierre wesley', 'pierre wexley'],
  },
  {
    category: 'All-NBA Second Team',
    award: 'All-NBA Second Team',
    shortCode: 'allnba2',
    fallbackName: 'R.J. Temple',
    teamCode: 'LAL',
    aliases: ['r.j. temple', 'rj temple'],
  },
  {
    category: 'All-NBA Second Team',
    award: 'All-NBA Second Team',
    shortCode: 'allnba2',
    fallbackName: 'Ramón Telecus',
    teamCode: 'ORL',
    aliases: ['ramón telecus', 'ramon telecus'],
  },

  // All-NBA Third Team
  {
    category: 'All-NBA Third Team',
    award: 'All-NBA Third Team',
    shortCode: 'allnba3',
    fallbackName: 'Abudushalamu Derrick',
    teamCode: 'MEM',
    aliases: ['abudushalamu derrick'],
  },
  {
    category: 'All-NBA Third Team',
    award: 'All-NBA Third Team',
    shortCode: 'allnba3',
    fallbackName: 'Francois Tresvant',
    teamCode: 'DET',
    aliases: ['francois tresvant'],
  },
  {
    category: 'All-NBA Third Team',
    award: 'All-NBA Third Team',
    shortCode: 'allnba3',
    fallbackName: 'Leonardo',
    teamCode: 'NOP',
    aliases: ['leonardo'],
  },
  {
    category: 'All-NBA Third Team',
    award: 'All-NBA Third Team',
    shortCode: 'allnba3',
    fallbackName: 'Terence Baxter',
    teamCode: 'MIA',
    aliases: ['terence baxter'],
  },
  {
    category: 'All-NBA Third Team',
    award: 'All-NBA Third Team',
    shortCode: 'allnba3',
    fallbackName: 'Zach Billons',
    teamCode: 'ORL',
    aliases: ['zach billons'],
  },

  // All-Defensive First Team
  {
    category: 'All-Defensive First Team',
    award: 'All-Defensive First Team',
    shortCode: 'alldef1',
    fallbackName: "De'Andre Pearloski",
    teamCode: 'CHA',
    aliases: ["de'andre pearloski", 'deandre pearloski', 'deandre pearloki', 'pearloski', 'pearloki'],
  },
  {
    category: 'All-Defensive First Team',
    award: 'All-Defensive First Team',
    shortCode: 'alldef1',
    fallbackName: 'George Skinner',
    teamCode: 'TOR',
    aliases: ['george skinner'],
  },
  {
    category: 'All-Defensive First Team',
    award: 'All-Defensive First Team',
    shortCode: 'alldef1',
    fallbackName: 'Lafayette Maxwell',
    teamCode: 'CLE',
    aliases: ['lafayette maxwell'],
  },
  {
    category: 'All-Defensive First Team',
    award: 'All-Defensive First Team',
    shortCode: 'alldef1',
    fallbackName: 'Sion Siegfried',
    teamCode: 'DET',
    aliases: ['sion siegfried'],
  },
  {
    category: 'All-Defensive First Team',
    award: 'All-Defensive First Team',
    shortCode: 'alldef1',
    fallbackName: 'Tung Tung Tung Sahur',
    teamCode: 'GSW',
    aliases: ['tung tung tung sahur'],
  },

  // All-Defensive Second Team
  {
    category: 'All-Defensive Second Team',
    award: 'All-Defensive Second Team',
    shortCode: 'alldef2',
    fallbackName: 'Bobby Ju',
    teamCode: 'TOR',
    aliases: ['bobby ju'],
  },
  {
    category: 'All-Defensive Second Team',
    award: 'All-Defensive Second Team',
    shortCode: 'alldef2',
    fallbackName: 'Kareem Goonboy',
    teamCode: 'CLE',
    aliases: ['kareem goonboy'],
  },
  {
    category: 'All-Defensive Second Team',
    award: 'All-Defensive Second Team',
    shortCode: 'alldef2',
    fallbackName: 'Tae Gooden III',
    teamCode: 'BOS',
    aliases: ['tae gooden iii', 'tae gooden'],
  },
  {
    category: 'All-Defensive Second Team',
    award: 'All-Defensive Second Team',
    shortCode: 'alldef2',
    fallbackName: 'Terance Valentine',
    teamCode: 'CHA',
    aliases: ['terance valentine'],
  },
  {
    category: 'All-Defensive Second Team',
    award: 'All-Defensive Second Team',
    shortCode: 'alldef2',
    fallbackName: 'Vincent Gatling',
    teamCode: 'PHI',
    aliases: ['vincent gatling'],
  },
];

const DEFAULT_2026_SEASON_ID = 'season-3';
const DEFAULT_2026_SEASON_LABEL = '2026–27';
const DEFAULT_2026_AWARD_YEAR = 2027;

function normalizeName(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toSafeId(raw: string): string {
  return slugifyId(raw.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
}

function find2026Season(seasons: Season[]): Season | null {
  return (
    seasons.find((s) => s.id === DEFAULT_2026_SEASON_ID) ||
    seasons.find((s) => s.seasonNumber === 3) ||
    seasons.find((s) => /2026/i.test(s.label)) ||
    null
  );
}

function resolvePlayerForAward(players: Player[], spec: Award2026Spec): Player | null {
  const normalizedAliases = spec.aliases.map(normalizeName).filter(Boolean);

  // 1. Exact full-name match
  for (const alias of normalizedAliases) {
    const exact = players.find((p) => normalizeName(p.name) === alias);
    if (exact) return exact;
  }

  // 2. Token / surname / substring match
  for (const alias of normalizedAliases) {
    const tokenMatch = players.find((p) => {
      const norm = normalizeName(p.name);
      return norm.split(' ').includes(alias) || norm.includes(alias);
    });
    if (tokenMatch) return tokenMatch;
  }

  return null;
}

function resolveTeamForSpec(
  dataset: LeagueDataset,
  player: Player | null,
  seasonId: string,
  explicitTeamCode?: string
): { id: string | null; name: string | null } {
  if (explicitTeamCode) {
    const cleanCode = explicitTeamCode.replace(/[^a-zA-Z]/g, '').toUpperCase();
    const catalogEntry = FRANCHISE_CATALOG.find(
      (f) => f.code === cleanCode || f.shortCodes.includes(cleanCode)
    );
    const accepted = new Set(
      (catalogEntry ? [catalogEntry.code, ...catalogEntry.shortCodes] : [cleanCode]).map((c) =>
        c.toUpperCase()
      )
    );
    const matchedTeam =
      dataset.teams.find((t) => accepted.has(t.code.trim().toUpperCase())) ||
      dataset.teams.find((t) => t.id.toLowerCase() === (catalogEntry?.code || cleanCode).toLowerCase()) ||
      dataset.teams.find(
        (t) => resolveFranchiseBranding(t.name, t.code).code === (catalogEntry?.code || cleanCode)
      );

    if (matchedTeam) {
      return { id: matchedTeam.id, name: matchedTeam.name };
    }
    if (catalogEntry) {
      return { id: slugifyId(catalogEntry.code), name: catalogEntry.name };
    }
  }

  if (!player) return { id: null, name: null };

  const seasonProfile = dataset.playerSeasonProfiles.find(
    (sp) => sp.seasonId === seasonId && sp.playerId === player.id && sp.teamId
  );
  const seasonStat = dataset.seasonStats.find(
    (st) => st.seasonId === seasonId && st.playerId === player.id && st.teamId
  );
  const teamId = seasonProfile?.teamId || seasonStat?.teamId || player.currentTeamId;
  if (!teamId) return { id: null, name: null };

  const team: Team | undefined = dataset.teams.find((t) => t.id === teamId);
  return { id: team?.id ?? teamId, name: team?.name ?? null };
}

function buildAccoladeEntry(
  dataset: LeagueDataset,
  season: Season,
  spec: Award2026Spec
): Accolade {
  const matchedPlayer = resolvePlayerForAward(dataset.players, spec);
  const playerId = matchedPlayer?.id || toSafeId(spec.fallbackName);
  const playerName = matchedPlayer?.name || spec.fallbackName;
  const team = resolveTeamForSpec(dataset, matchedPlayer, season.id, spec.teamCode);

  return {
    id: `${season.id}_${spec.shortCode}_${toSafeId(playerId)}`,
    playerId,
    playerName,
    teamId: team.id,
    teamName: team.name,
    award: spec.award,
    awardYear: DEFAULT_2026_AWARD_YEAR,
    seasonId: season.id,
    seasonLabel: season.label,
    seasonNumber: season.seasonNumber,
  };
}

function matchesSpecAccolade(
  existing: Accolade,
  spec: Award2026Spec,
  resolvedPlayerId?: string
): boolean {
  if (classifyAwardCategory(existing.award) !== spec.category) return false;
  if (spec.isSingleton) return true;
  if (resolvedPlayerId && existing.playerId === resolvedPlayerId) return true;
  const existingNorm = normalizeName(existing.playerName);
  const fallbackNorm = normalizeName(spec.fallbackName);
  if (existingNorm === fallbackNorm) return true;
  return spec.aliases.some((alias) => {
    const normAlias = normalizeName(alias);
    return existingNorm === normAlias || existingNorm.includes(normAlias);
  });
}

export function is2026AwardsMissingInFirestore(dataset: LeagueDataset): boolean {
  const season = find2026Season(dataset.seasons);
  if (!season) return true;
  const seasonAccolades = dataset.accolades.filter((a) => a.seasonId === season.id);
  return AWARDS_2026_27_SPECS.some((spec) => {
    const matchedPlayer = resolvePlayerForAward(dataset.players, spec);
    return !seasonAccolades.some((a) => matchesSpecAccolade(a, spec, matchedPlayer?.id));
  });
}

export function applyAwards2026Fallback(dataset: LeagueDataset): LeagueDataset {
  const seasons = [...dataset.seasons];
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

  const players = [...dataset.players];
  const playerIds = new Set(players.map((p) => p.id));
  const accolades = [...dataset.accolades];
  let changed = false;

  for (const spec of AWARDS_2026_27_SPECS) {
    const matchedPlayer = resolvePlayerForAward(players, spec);
    const existingAcc = accolades.find(
      (a) => a.seasonId === season!.id && matchesSpecAccolade(a, spec, matchedPlayer?.id)
    );
    const entry = existingAcc ?? buildAccoladeEntry(dataset, season, spec);

    if (!existingAcc) {
      accolades.push(entry);
      changed = true;
    }

    if (!matchedPlayer && !playerIds.has(entry.playerId)) {
      players.push({
        id: entry.playerId,
        name: entry.playerName,
        currentTeamId: entry.teamId ?? null,
        isActive: true,
      });
      playerIds.add(entry.playerId);
      changed = true;
    }
  }

  if (!changed && seasons.length === dataset.seasons.length) {
    return dataset;
  }

  return {
    ...dataset,
    seasons,
    players,
    accolades,
  };
}

export function build2026AwardsBatchOps(dataset: LeagueDataset): BatchWriteOp[] {
  const ops: BatchWriteOp[] = [];
  const matchedSeason = find2026Season(dataset.seasons);
  const season: Season = matchedSeason ?? {
    id: DEFAULT_2026_SEASON_ID,
    label: DEFAULT_2026_SEASON_LABEL,
    seasonNumber: 3,
    isCurrent: false,
    status: 'active',
    championTeamId: null,
    finalsMvpPlayerId: null,
    notes: null,
    updatedAt: new Date().toISOString(),
  };

  if (!matchedSeason) {
    ops.push({
      collection: 'seasons',
      id: season.id,
      data: {
        id: season.id,
        label: season.label,
        seasonNumber: season.seasonNumber,
        isCurrent: season.isCurrent,
        status: season.status,
        championTeamId: null,
        finalsMvpPlayerId: null,
        notes: null,
        updatedAt: season.updatedAt,
      },
    });
  }

  const seasonAccolades = dataset.accolades.filter((a) => a.seasonId === season.id);

  for (const spec of AWARDS_2026_27_SPECS) {
    const matchedPlayer = resolvePlayerForAward(dataset.players, spec);
    const existingMatch = seasonAccolades.find((a) =>
      matchesSpecAccolade(a, spec, matchedPlayer?.id)
    );
    const entry = buildAccoladeEntry(dataset, season, spec);
    const docId = existingMatch?.id || entry.id;
    const finalEntry: Accolade = {
      ...entry,
      id: docId,
    };

    ops.push({
      collection: 'accolades',
      id: docId,
      data: { ...finalEntry },
    });
  }

  return ops;
}
