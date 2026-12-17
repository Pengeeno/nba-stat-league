import * as XLSX from 'xlsx';
import { buildTeamFromImport, resolveFranchiseBranding, slugifyId } from '../data/franchises';
import {
  cleanOptionalString,
  isAllRookieAward,
  parseOptionalNumber,
  parsePercentageCell,
} from './formatters';
import type {
  Accolade,
  CareerAverage,
  Championship,
  Conference,
  Player,
  PlayerSeasonProfile,
  Season,
  SeasonStat,
  Team,
  TeamStanding,
} from '../types/league';

export interface ParsedWorkbookPreview {
  fileName: string;
  sheetsFound: string[];
  seasons: Season[];
  teams: Team[];
  players: Player[];
  playerSeasonProfiles: PlayerSeasonProfile[];
  seasonStats: SeasonStat[];
  careerAverages: CareerAverage[];
  standings: TeamStanding[];
  accolades: Accolade[];
  championships: Championship[];
  warnings: string[];
  duplicatesSkipped: number;
  rosterTargetSeasonId: string;
}

function findSheet(workbook: XLSX.WorkBook, targetName: string): XLSX.WorkSheet | null {
  const exact = workbook.Sheets[targetName];
  if (exact) return exact;
  const normTarget = targetName.trim().toLowerCase();
  const matchedName = workbook.SheetNames.find((n) => n.trim().toLowerCase() === normTarget);
  return matchedName ? workbook.Sheets[matchedName] : null;
}

function readSheetRowsFromRow6(sheet: XLSX.WorkSheet): {
  headers: string[];
  rows: Record<string, { raw: unknown; formatted?: string; numFmt?: string }>[];
} {
  const ref = sheet['!ref'];
  if (!ref) return { headers: [], rows: [] };
  const range = XLSX.utils.decode_range(ref);

  // Headers begin on row 6 (0-indexed row 5)
  let headerRowIdx = 5;
  // Verify row 6 has content; fallback scan rows 0..10 if empty
  const hasRow6Content = (() => {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const addr = XLSX.utils.encode_cell({ r: 5, c });
      if (sheet[addr] && sheet[addr].v !== undefined && String(sheet[addr].v).trim() !== '') return true;
    }
    return false;
  })();

  if (!hasRow6Content) {
    for (let r = range.s.r; r <= Math.min(range.e.r, 10); r++) {
      let nonEmpty = 0;
      for (let c = range.s.c; c <= range.e.c; c++) {
        const cell = sheet[XLSX.utils.encode_cell({ r, c })];
        if (cell && cell.v !== undefined && String(cell.v).trim() !== '') nonEmpty++;
      }
      if (nonEmpty >= 3) {
        headerRowIdx = r;
        break;
      }
    }
  }

  const colHeaders: { col: number; name: string }[] = [];
  for (let c = range.s.c; c <= range.e.c; c++) {
    const cell = sheet[XLSX.utils.encode_cell({ r: headerRowIdx, c })];
    const headerName = cell && cell.v !== undefined ? String(cell.v).trim() : '';
    if (headerName) {
      colHeaders.push({ col: c, name: headerName });
    }
  }

  const rows: Record<string, { raw: unknown; formatted?: string; numFmt?: string }>[] = [];
  for (let r = headerRowIdx + 1; r <= range.e.r; r++) {
    const rowObj: Record<string, { raw: unknown; formatted?: string; numFmt?: string }> = {};
    let hasValue = false;
    for (const h of colHeaders) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c: h.col })];
      if (cell && cell.v !== undefined && String(cell.v).trim() !== '') {
        hasValue = true;
      }
      rowObj[h.name.toLowerCase()] = {
        raw: cell?.v ?? null,
        formatted: cell?.w,
        numFmt: typeof cell?.z === 'string' ? cell.z : undefined,
      };
    }
    if (hasValue) {
      rows.push(rowObj);
    }
  }

  return { headers: colHeaders.map((h) => h.name), rows };
}

function getCell(
  row: Record<string, { raw: unknown; formatted?: string; numFmt?: string }>,
  ...candidates: string[]
) {
  for (const key of candidates) {
    const found = row[key.toLowerCase()];
    if (found && found.raw !== null && found.raw !== undefined && String(found.raw).trim() !== '') {
      return found;
    }
  }
  return undefined;
}

function normalizeSeasonId(seasonLabel: string | null, seasonNum: number | null): string {
  if (seasonNum != null && Number.isFinite(seasonNum)) {
    return `season-${Math.round(seasonNum)}`;
  }
  return `season-${slugifyId(seasonLabel || '1')}`;
}

export async function parseLeagueWorkbook(
  file: File,
  rosterSeasonOverride?: string
): Promise<ParsedWorkbookPreview> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellNF: true, cellStyles: false });

  const warnings: string[] = [];
  let duplicatesSkipped = 0;

  const seasonsMap = new Map<string, Season>();
  const teamsMap = new Map<string, Team>();
  const playersMap = new Map<string, Player>();
  const profilesMap = new Map<string, PlayerSeasonProfile>();
  const seasonStatsMap = new Map<string, SeasonStat>();
  const careerMap = new Map<string, CareerAverage>();
  const standingsMap = new Map<string, TeamStanding>();
  const accoladesMap = new Map<string, Accolade>();
  const champsMap = new Map<string, Championship>();

  const ensureSeason = (labelRaw: string | null, numRaw: number | null): Season => {
    const num = numRaw ?? (labelRaw?.includes('2025') ? 2 : labelRaw?.includes('2024') ? 1 : seasonsMap.size + 1);
    const id = normalizeSeasonId(labelRaw, num);
    const existing = seasonsMap.get(id);
    if (existing) return existing;
    const label = labelRaw || (num === 1 ? '2024–25' : num === 2 ? '2025–26' : `Season ${num}`);
    const s: Season = {
      id,
      label,
      seasonNumber: num,
      isCurrent: false,
      status: 'completed',
      championTeamId: null,
      finalsMvpPlayerId: null,
      notes: null,
      updatedAt: new Date().toISOString(),
    };
    seasonsMap.set(id, s);
    return s;
  };

  const ensureTeam = (teamNameRaw: string, codeRaw?: string | null, confRaw?: string | null): Team => {
    const branding = resolveFranchiseBranding(teamNameRaw, codeRaw || undefined);
    const canonicalCode = branding.matchedKnown
      ? branding.code
      : (codeRaw || branding.code).trim().toUpperCase();
    const id = slugifyId(canonicalCode || teamNameRaw);
    const existing = teamsMap.get(id);
    const conf: Conference | undefined =
      confRaw && confRaw.toLowerCase().includes('west')
        ? 'West'
        : confRaw && confRaw.toLowerCase().includes('east')
          ? 'East'
          : undefined;
    const candidateName =
      branding.matchedKnown && teamNameRaw.trim().length <= 3
        ? branding.name
        : teamNameRaw.trim() || branding.name;
    if (existing) {
      if (conf) existing.conference = conf;
      if (candidateName.length > existing.name.length) existing.name = candidateName;
      return existing;
    }
    const built = buildTeamFromImport(candidateName, canonicalCode, conf);
    teamsMap.set(id, built);
    return built;
  };

  const ensurePlayer = (playerNameRaw: string, teamId?: string | null): Player => {
    const cleanName = playerNameRaw.trim();
    const id = slugifyId(cleanName);
    const existing = playersMap.get(id);
    if (existing) {
      if (teamId && !existing.currentTeamId) existing.currentTeamId = teamId;
      return existing;
    }
    const p: Player = {
      id,
      name: cleanName,
      currentTeamId: teamId ?? null,
      jerseyNumber: null,
      primaryPos: null,
      secondaryPos: null,
      ovr: null,
      age: null,
      height: null,
      weightLb: null,
      from: null,
      yearsPro: null,
      draft: null,
      personality: null,
      portraitUrl: null,
      isActive: true,
    };
    playersMap.set(id, p);
    return p;
  };

  // 1. Parse Team Standings first (authoritative conference alignment & team codes)
  const standingsSheet = findSheet(workbook, 'Team Standings');
  if (standingsSheet) {
    const { rows } = readSheetRowsFromRow6(standingsSheet);
    for (const row of rows) {
      const seasonLabel = cleanOptionalString(getCell(row, 'Season')?.raw);
      const teamName = cleanOptionalString(getCell(row, 'Team')?.raw);
      if (!teamName) continue;
      const code = cleanOptionalString(getCell(row, 'Code')?.raw);
      const confText = cleanOptionalString(getCell(row, 'Conference')?.raw);
      const conf: Conference = confText?.toLowerCase().includes('west') ? 'West' : 'East';

      const seasonNumMatch = seasonLabel?.match(/2024/) ? 1 : seasonLabel?.match(/2025/) ? 2 : null;
      const season = ensureSeason(seasonLabel, seasonNumMatch);
      const team = ensureTeam(teamName, code, conf);

      const standingId = `${season.id}_${team.id}`;
      if (standingsMap.has(standingId)) {
        duplicatesSkipped++;
        continue;
      }

      const wins = parseOptionalNumber(getCell(row, 'Wins')?.raw) ?? 0;
      const losses = parseOptionalNumber(getCell(row, 'Losses')?.raw) ?? 0;
      const rank = parseOptionalNumber(getCell(row, 'Rank')?.raw) ?? 1;

      standingsMap.set(standingId, {
        id: standingId,
        seasonId: season.id,
        seasonLabel: season.label,
        conference: conf,
        rank,
        teamId: team.id,
        teamName: team.name,
        code: team.code,
        wins,
        losses,
        winPct: parseOptionalNumber(getCell(row, 'Win %', 'Win%')?.raw),
        gb: cleanOptionalString(getCell(row, 'GB')?.raw),
        home: cleanOptionalString(getCell(row, 'Home')?.raw),
        road: cleanOptionalString(getCell(row, 'Road')?.raw),
        conf: cleanOptionalString(getCell(row, 'Conf')?.raw),
        div: cleanOptionalString(getCell(row, 'Div')?.raw),
        ppg: parseOptionalNumber(getCell(row, 'PPG')?.raw),
        papg: parseOptionalNumber(getCell(row, 'PAPG')?.raw),
        diff: parseOptionalNumber(getCell(row, 'Diff')?.raw),
        streak: cleanOptionalString(getCell(row, 'Streak')?.raw),
      });
    }
  } else {
    warnings.push('Sheet "Team Standings" was not found in the workbook.');
  }

  // 2. Parse Season Stats
  const statsSheet = findSheet(workbook, 'Season Stats');
  if (statsSheet) {
    const { rows } = readSheetRowsFromRow6(statsSheet);
    for (const row of rows) {
      const playerName = cleanOptionalString(getCell(row, 'Player')?.raw);
      const teamName = cleanOptionalString(getCell(row, 'Team')?.raw);
      if (!playerName || !teamName) continue;

      const seasonLabel = cleanOptionalString(getCell(row, 'Season')?.raw);
      const seasonNum = parseOptionalNumber(getCell(row, 'Season #')?.raw);
      const season = ensureSeason(seasonLabel, seasonNum);
      const team = ensureTeam(teamName);
      const player = ensurePlayer(playerName, team.id);

      const statId = `${season.id}_${player.id}_${team.id}`;
      if (seasonStatsMap.has(statId)) {
        duplicatesSkipped++;
        continue;
      }

      const fgCell = getCell(row, 'FG%');
      const tpCell = getCell(row, '3P%');
      const ftCell = getCell(row, 'FT%');

      seasonStatsMap.set(statId, {
        id: statId,
        seasonId: season.id,
        seasonLabel: season.label,
        seasonNumber: season.seasonNumber,
        playerId: player.id,
        playerName: player.name,
        teamId: team.id,
        teamCode: team.code,
        teamName: team.name,
        gp: parseOptionalNumber(getCell(row, 'GP')?.raw),
        gs: parseOptionalNumber(getCell(row, 'GS')?.raw),
        mpg: parseOptionalNumber(getCell(row, 'MPG')?.raw),
        ppg: parseOptionalNumber(getCell(row, 'PPG')?.raw),
        orpg: parseOptionalNumber(getCell(row, 'ORPG')?.raw),
        rpg: parseOptionalNumber(getCell(row, 'RPG')?.raw),
        apg: parseOptionalNumber(getCell(row, 'APG')?.raw),
        spg: parseOptionalNumber(getCell(row, 'SPG')?.raw),
        bpg: parseOptionalNumber(getCell(row, 'BPG')?.raw),
        topg: parseOptionalNumber(getCell(row, 'TOPG')?.raw),
        fgPct: parsePercentageCell(fgCell?.raw, fgCell?.formatted, fgCell?.numFmt),
        threePct: parsePercentageCell(tpCell?.raw, tpCell?.formatted, tpCell?.numFmt),
        ftPct: parsePercentageCell(ftCell?.raw, ftCell?.formatted, ftCell?.numFmt),
        totalPts: null,
        totalReb: null,
        totalAst: null,
        totalStl: null,
        totalBlk: null,
        totalTov: null,
      });
    }
  } else {
    warnings.push('Sheet "Season Stats" was not found in the workbook.');
  }

  // Determine latest season for Team Rosters snapshot
  const sortedSeasons = Array.from(seasonsMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber);
  if (sortedSeasons.length > 0) {
    sortedSeasons.forEach((s, idx) => {
      s.isCurrent = idx === sortedSeasons.length - 1;
      s.status = s.isCurrent ? 'active' : 'completed';
    });
  }
  const latestSeason = sortedSeasons[sortedSeasons.length - 1] ?? ensureSeason('2025–26', 2);
  const rosterTargetSeason =
    (rosterSeasonOverride && seasonsMap.get(rosterSeasonOverride)) || latestSeason;

  // 3. Parse Career Averages
  const careerSheet = findSheet(workbook, 'Career Averages');
  if (careerSheet) {
    const { rows } = readSheetRowsFromRow6(careerSheet);
    for (const row of rows) {
      const playerName = cleanOptionalString(getCell(row, 'Player')?.raw);
      if (!playerName) continue;
      const teamName = cleanOptionalString(getCell(row, 'Current team', 'Team')?.raw);
      const team = teamName ? ensureTeam(teamName) : null;
      const player = ensurePlayer(playerName, team?.id ?? null);
      if (team?.id) player.currentTeamId = team.id;

      if (careerMap.has(player.id)) {
        duplicatesSkipped++;
        continue;
      }

      const fgCell = getCell(row, 'FG%');
      const tpCell = getCell(row, '3P%');
      const ftCell = getCell(row, 'FT%');

      careerMap.set(player.id, {
        id: player.id,
        playerId: player.id,
        playerName: player.name,
        currentTeamId: team?.id ?? null,
        currentTeamName: team?.name ?? teamName,
        ppg: parseOptionalNumber(getCell(row, 'PPG')?.raw),
        orpg: parseOptionalNumber(getCell(row, 'ORPG')?.raw),
        rpg: parseOptionalNumber(getCell(row, 'RPG')?.raw),
        apg: parseOptionalNumber(getCell(row, 'APG')?.raw),
        spg: parseOptionalNumber(getCell(row, 'SPG')?.raw),
        bpg: parseOptionalNumber(getCell(row, 'BPG')?.raw),
        topg: parseOptionalNumber(getCell(row, 'TOPG')?.raw),
        fgPct: parsePercentageCell(fgCell?.raw, fgCell?.formatted, fgCell?.numFmt),
        threePct: parsePercentageCell(tpCell?.raw, tpCell?.formatted, tpCell?.numFmt),
        ftPct: parsePercentageCell(ftCell?.raw, ftCell?.formatted, ftCell?.numFmt),
        mpg: parseOptionalNumber(getCell(row, 'MPG')?.raw),
      });
    }
  } else {
    warnings.push('Sheet "Career Averages" was not found in the workbook.');
  }

  // 4. Parse Team Rosters
  const rosterSheet = findSheet(workbook, 'Team Rosters');
  if (rosterSheet) {
    const { rows } = readSheetRowsFromRow6(rosterSheet);
    for (const row of rows) {
      const playerName = cleanOptionalString(getCell(row, 'Player')?.raw);
      const teamName = cleanOptionalString(getCell(row, 'Team')?.raw);
      if (!playerName || !teamName) continue;

      const team = ensureTeam(teamName);
      const player = ensurePlayer(playerName, team.id);

      const jersey = cleanOptionalString(getCell(row, 'Jersey #', 'Jersey')?.raw);
      const primaryPos = cleanOptionalString(getCell(row, 'Primary POS', 'POS')?.raw);
      const secondaryPos = cleanOptionalString(getCell(row, 'Secondary POS')?.raw);
      const ovr = parseOptionalNumber(getCell(row, 'OVR')?.raw);
      const age = parseOptionalNumber(getCell(row, 'Age')?.raw);
      const height = cleanOptionalString(getCell(row, 'Height')?.raw);
      const weightLb = parseOptionalNumber(getCell(row, 'Weight (lb)', 'Weight')?.raw);
      const from = cleanOptionalString(getCell(row, 'From')?.raw);
      const yearsPro = parseOptionalNumber(getCell(row, 'Years pro', 'Years Pro')?.raw);
      const draft = cleanOptionalString(getCell(row, 'Draft')?.raw);
      const personality = cleanOptionalString(getCell(row, 'Personality')?.raw);
      const awardHistoryText = cleanOptionalString(getCell(row, 'Award history')?.raw);

      // Update current permanent profile
      player.currentTeamId = team.id;
      if (jersey !== null) player.jerseyNumber = jersey;
      if (primaryPos !== null) player.primaryPos = primaryPos;
      if (secondaryPos !== null) player.secondaryPos = secondaryPos;
      if (ovr !== null) player.ovr = ovr;
      if (age !== null) player.age = age;
      if (height !== null) player.height = height;
      if (weightLb !== null) player.weightLb = weightLb;
      if (from !== null) player.from = from;
      if (yearsPro !== null) player.yearsPro = yearsPro;
      if (draft !== null) player.draft = draft;
      if (personality !== null) player.personality = personality;

      const profileId = `${rosterTargetSeason.id}_${player.id}`;
      if (profilesMap.has(profileId)) {
        duplicatesSkipped++;
        continue;
      }

      profilesMap.set(profileId, {
        id: profileId,
        seasonId: rosterTargetSeason.id,
        seasonLabel: rosterTargetSeason.label,
        seasonNumber: rosterTargetSeason.seasonNumber,
        playerId: player.id,
        playerName: player.name,
        teamId: team.id,
        teamCode: team.code,
        teamName: team.name,
        jerseyNumber: jersey,
        primaryPos,
        secondaryPos,
        ovr,
        age,
        height,
        weightLb,
        from,
        yearsPro,
        draft,
        personality,
        awardHistoryText,
      });
    }
  } else {
    warnings.push('Sheet "Team Rosters" was not found in the workbook.');
  }

  // 5. Parse Accolades
  const accoladesSheet = findSheet(workbook, 'Accolades');
  if (accoladesSheet) {
    const { rows } = readSheetRowsFromRow6(accoladesSheet);
    for (const row of rows) {
      const playerName = cleanOptionalString(getCell(row, 'Player')?.raw);
      const award = cleanOptionalString(getCell(row, 'Award')?.raw);
      if (!playerName || !award) continue;

      // Exclude All-Rookie team selections per requirements
      if (isAllRookieAward(award)) continue;

      const teamName = cleanOptionalString(getCell(row, 'Team')?.raw);
      const awardYear = parseOptionalNumber(getCell(row, 'Award year')?.raw);
      const seasonLabel = cleanOptionalString(getCell(row, 'Season')?.raw);
      const seasonNum = parseOptionalNumber(getCell(row, 'Season #')?.raw);

      const season = ensureSeason(seasonLabel, seasonNum);
      const team = teamName ? ensureTeam(teamName) : null;
      const player = ensurePlayer(playerName, team?.id ?? null);

      const accId = slugifyId(`${season.id}_${player.id}_${award}_${awardYear || ''}`);
      if (accoladesMap.has(accId)) {
        duplicatesSkipped++;
        continue;
      }

      accoladesMap.set(accId, {
        id: accId,
        playerId: player.id,
        playerName: player.name,
        teamId: team?.id ?? null,
        teamName: team?.name ?? teamName,
        award,
        awardYear,
        seasonId: season.id,
        seasonLabel: season.label,
        seasonNumber: season.seasonNumber,
      });

      // Sync championship summary when Finals MVP or NBA Champion is present
      const awardLow = award.toLowerCase();
      if ((awardLow.includes('champion') || awardLow.includes('finals mvp')) && team) {
        const existingChamp = champsMap.get(season.id) ?? {
          id: season.id,
          seasonId: season.id,
          seasonLabel: season.label,
          seasonNumber: season.seasonNumber,
          championTeamId: team.id,
          championTeamName: team.name,
          runnerUpTeamId: null,
          runnerUpTeamName: null,
          seriesScore: null,
          finalsMvpPlayerId: null,
          finalsMvpPlayerName: null,
        };
        if (awardLow.includes('finals mvp')) {
          existingChamp.finalsMvpPlayerId = player.id;
          existingChamp.finalsMvpPlayerName = player.name;
          season.finalsMvpPlayerId = player.id;
        }
        if (awardLow.includes('champion')) {
          existingChamp.championTeamId = team.id;
          existingChamp.championTeamName = team.name;
          season.championTeamId = team.id;
        }
        champsMap.set(season.id, existingChamp);
      }
    }
  } else {
    warnings.push('Sheet "Accolades" was not found in the workbook.');
  }

  return {
    fileName: file.name,
    sheetsFound: workbook.SheetNames,
    seasons: Array.from(seasonsMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber),
    teams: Array.from(teamsMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    players: Array.from(playersMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    playerSeasonProfiles: Array.from(profilesMap.values()),
    seasonStats: Array.from(seasonStatsMap.values()),
    careerAverages: Array.from(careerMap.values()),
    standings: Array.from(standingsMap.values()),
    accolades: Array.from(accoladesMap.values()),
    championships: Array.from(champsMap.values()),
    warnings,
    duplicatesSkipped,
    rosterTargetSeasonId: rosterTargetSeason.id,
  };
}
