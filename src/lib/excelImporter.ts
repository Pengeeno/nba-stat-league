import * as XLSX from 'xlsx';
import { buildTeamFromImport, resolveFranchiseBranding, slugifyId } from '../data/franchises';
import {
  cleanOptionalString,
  isAllRookieAward,
  parseOptionalNumber,
  parsePercentageCell,
} from './formatters';
import { parseYouTubeUrl } from './youtube';
import type {
  Accolade,
  CareerAverage,
  Championship,
  Conference,
  Game,
  Player,
  PlayerGameStat,
  PlayerSeasonProfile,
  PlayoffSeries,
  Season,
  SeasonStat,
  Team,
  TeamStanding,
} from '../types/league';

export interface ExistingLeagueContext {
  seasons?: Season[];
  teams?: Team[];
  players?: Player[];
  playoffSeries?: PlayoffSeries[];
  games?: Game[];
}

export interface ParseWorkbookOptions {
  rosterSeasonOverride?: string;
  importMode?: 'auto' | 'playoff_stats' | 'box_scores';
  defaultSeasonId?: string;
  defaultGameType?: 'regular' | 'playoff';
  existing?: ExistingLeagueContext;
}

export interface ParsedWorkbookPreview {
  fileName: string;
  sheetsFound: string[];
  seasons: Season[];
  teams: Team[];
  players: Player[];
  playerSeasonProfiles: PlayerSeasonProfile[];
  seasonStats: SeasonStat[];
  playoffStats: SeasonStat[];
  careerAverages: CareerAverage[];
  standings: TeamStanding[];
  accolades: Accolade[];
  championships: Championship[];
  games: Game[];
  playerGameStats: PlayerGameStat[];
  warnings: string[];
  duplicatesSkipped: number;
  rosterTargetSeasonId: string;
}

type CellEntry = { raw: unknown; formatted?: string; numFmt?: string };
type SheetRow = Record<string, CellEntry>;

const KNOWN_HEADER_KEYWORDS = new Set([
  'player',
  'player name',
  'name',
  'team',
  'tm',
  'season',
  'ppg',
  'rpg',
  'apg',
  'pts',
  'reb',
  'ast',
  'gp',
  'mpg',
  'min',
  'date',
  'opponent',
  'opp',
  'away team',
  'home team',
  'away score',
  'home score',
  'rank',
  'wins',
  'losses',
  'award',
  'game #',
  'game number',
  'game',
  'game id',
  'game_id',
  'gameid',
  'gid',
  'id',
  'series id',
  'series game',
  'round',
  'team a',
  'team b',
  'a pts',
  'b pts',
  'a score',
  'b score',
  'a q1',
  'a q2',
  'a q3',
  'a q4',
  'a ot',
  'b q1',
  'b q2',
  'b q3',
  'b q4',
  'b ot',
  'winner',
]);

function sanitizeDocId(raw: string, maxLen = 140): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');
  return (cleaned || 'record').slice(0, maxLen);
}

function normSeasonLabel(label: string): string {
  return label.toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, '').trim();
}

function findSheetAny(workbook: XLSX.WorkBook, ...candidates: string[]): XLSX.WorkSheet | null {
  for (const target of candidates) {
    if (workbook.Sheets[target]) return workbook.Sheets[target];
  }
  const normCandidates = candidates.map((c) => c.trim().toLowerCase());
  for (const norm of normCandidates) {
    const matched = workbook.SheetNames.find((n) => n.trim().toLowerCase() === norm);
    if (matched) return workbook.Sheets[matched];
  }
  for (const norm of normCandidates) {
    const matched = workbook.SheetNames.find((n) => n.trim().toLowerCase().includes(norm));
    if (matched) return workbook.Sheets[matched];
  }
  return null;
}

function scoreHeaderRow(sheet: XLSX.WorkSheet, range: XLSX.Range, r: number): number {
  let nonEmpty = 0;
  let keywordHits = 0;
  for (let c = range.s.c; c <= range.e.c; c++) {
    const cell = sheet[XLSX.utils.encode_cell({ r, c })];
    if (cell && cell.v !== undefined && String(cell.v).trim() !== '') {
      nonEmpty++;
      const low = String(cell.v).trim().toLowerCase();
      if (KNOWN_HEADER_KEYWORDS.has(low)) keywordHits++;
    }
  }
  if (nonEmpty < 2) return 0;
  return keywordHits * 10 + Math.min(nonEmpty, 20);
}

function readSheetRowsSmart(sheet: XLSX.WorkSheet, preferRow6 = true): {
  headers: string[];
  rows: SheetRow[];
} {
  const ref = sheet['!ref'];
  if (!ref) return { headers: [], rows: [] };
  const range = XLSX.utils.decode_range(ref);

  let headerRowIdx = range.s.r;
  let bestScore = -1;
  const maxScan = Math.min(range.e.r, range.s.r + 12);

  for (let r = range.s.r; r <= maxScan; r++) {
    const score = scoreHeaderRow(sheet, range, r);
    const bonus = preferRow6 && r === 5 && score > 0 ? 4 : 0;
    if (score + bonus > bestScore) {
      bestScore = score + bonus;
      headerRowIdx = r;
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

  const rows: SheetRow[] = [];
  for (let r = headerRowIdx + 1; r <= range.e.r; r++) {
    const rowObj: SheetRow = {};
    let hasValue = false;
    for (const h of colHeaders) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c: h.col })];
      if (cell && cell.v !== undefined && String(cell.v).trim() !== '') {
        hasValue = true;
      }
      rowObj[h.name.toLowerCase().replace(/\s+/g, ' ').trim()] = {
        raw: cell?.v ?? null,
        formatted: cell?.w,
        numFmt: typeof cell?.z === 'string' ? cell.z : undefined,
      };
    }
    if (hasValue) rows.push(rowObj);
  }

  return { headers: colHeaders.map((h) => h.name), rows };
}

function getCell(row: SheetRow, ...candidates: string[]): CellEntry | undefined {
  for (const key of candidates) {
    const low = key.toLowerCase().replace(/\s+/g, ' ').trim();
    const found = row[low];
    if (found && found.raw !== null && found.raw !== undefined && String(found.raw).trim() !== '') {
      return found;
    }
  }
  // Fallback: match ignoring spaces, underscores, dashes, and punctuation (e.g. "Away_Score", "Team\nScore", "AwayScore")
  const rowKeys = Object.keys(row);
  for (const key of candidates) {
    const stripped = key.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!stripped) continue;
    const matchKey = rowKeys.find((rk) => rk.replace(/[^a-z0-9]/g, '') === stripped);
    if (matchKey) {
      const found = row[matchKey];
      if (found && found.raw !== null && found.raw !== undefined && String(found.raw).trim() !== '') {
        return found;
      }
    }
  }
  return undefined;
}

function normalizeSeasonId(seasonLabel: string | null, seasonNum: number | null): string {
  if (seasonNum != null && Number.isFinite(seasonNum)) {
    return `season-${Math.round(seasonNum)}`;
  }
  return sanitizeDocId(`season-${slugifyId(seasonLabel || '1')}`);
}

function inferSeasonNumberFromLabel(label: string | null): number | null {
  if (!label) return null;
  if (label.includes('2024')) return 1;
  if (label.includes('2025')) return 2;
  if (label.includes('2026')) return 3;
  if (label.includes('2027')) return 4;
  if (label.includes('2028')) return 5;
  const m = label.match(/season\s*(\d+)/i) || label.match(/\bs(\d+)\b/i);
  if (m) return Number(m[1]);
  return null;
}

function normalizeDateCell(raw: unknown, formatted?: string): string {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 20000 && raw < 80000) {
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  const str = cleanOptionalString(formatted || raw) || '';
  if (!str) return new Date().toISOString().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const mdy = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (mdy) {
    const y = mdy[3].length === 2 ? `20${mdy[3]}` : mdy[3];
    const m = mdy[1].padStart(2, '0');
    const d = mdy[2].padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return str.slice(0, 32);
}

function parseMinutesCell(raw: unknown, formatted?: string): number | null {
  const str = cleanOptionalString(formatted || raw);
  if (str && str.includes(':')) {
    const parts = str.split(':');
    const mins = Number(parts[0]);
    const secs = Number(parts[1]);
    if (Number.isFinite(mins) && Number.isFinite(secs)) {
      return Number((mins + secs / 60).toFixed(1));
    }
  }
  return parseOptionalNumber(raw);
}

function parseGameTypeCell(raw: unknown, fallback: 'regular' | 'playoff'): 'regular' | 'playoff' {
  const s = cleanOptionalString(raw)?.toLowerCase() || '';
  if (!s) return fallback;
  if (s.includes('playoff') || s.includes('post') || s.includes('final') || s === 'po' || s === 'p') {
    return 'playoff';
  }
  if (s.includes('reg') || s === 'rs' || s === 'r') return 'regular';
  return fallback;
}

function parseGameNumberCell(raw: unknown): number | null {
  const direct = parseOptionalNumber(raw);
  if (direct != null && Number.isFinite(direct)) return Math.round(direct);
  const s = cleanOptionalString(raw);
  if (!s) return null;
  const m = s.match(/(?:game|gm|g)\s*#?\s*([1-7])/i);
  if (m) return Number(m[1]);
  return null;
}

function parseBooleanCell(raw: unknown): boolean | null {
  if (raw === null || raw === undefined || String(raw).trim() === '') return null;
  if (typeof raw === 'boolean') return raw;
  const s = String(raw).trim().toLowerCase();
  if (['yes', 'y', 'true', '1', 'starter', 'gs'].includes(s)) return true;
  if (['no', 'n', 'false', '0', 'bench'].includes(s)) return false;
  return null;
}

function parseScorePairFromResult(raw: unknown): [number, number] | null {
  const s = cleanOptionalString(raw);
  if (!s) return null;
  const m = s.match(/(\d{2,3})\s*[-–]\s*(\d{2,3})/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2])];
}

function clampGameScore(val: number): number {
  return Math.max(0, Math.min(300, Math.round(val)));
}

function extractExplicitRowScores(
  row: SheetRow,
  teamId: string,
  oppTeamId: string | null,
  homeTeamId: string | null,
  awayTeamId: string | null
): Map<string, number> {
  const out = new Map<string, number>();

  const tmScore = parseOptionalNumber(
    getCell(
      row,
      'Team Score',
      'Tm Score',
      'PF Score',
      'PF',
      'Team PTS',
      'Tm PTS',
      'Actual Score',
      'Final Score',
      'Team Final',
      'Points For'
    )?.raw
  );
  const opScore = parseOptionalNumber(
    getCell(
      row,
      'Opp Score',
      'Opponent Score',
      'PA Score',
      'PA',
      'Opp PTS',
      'Opponent PTS',
      'Opp Final',
      'Points Against'
    )?.raw
  );
  if (tmScore != null) out.set(teamId, clampGameScore(tmScore));
  if (opScore != null && oppTeamId) out.set(oppTeamId, clampGameScore(opScore));

  const awayCol = parseOptionalNumber(
    getCell(
      row,
      'Away Score',
      'Score A',
      'Visitor Score',
      'Away PTS',
      'Away Points',
      'Road Score',
      'Team A Score',
      'Final Away'
    )?.raw
  );
  const homeCol = parseOptionalNumber(
    getCell(
      row,
      'Home Score',
      'Score B',
      'Home PTS',
      'Home Points',
      'Team B Score',
      'Final Home'
    )?.raw
  );
  if (awayCol != null && awayTeamId) out.set(awayTeamId, clampGameScore(awayCol));
  if (homeCol != null && homeTeamId) out.set(homeTeamId, clampGameScore(homeCol));

  if (out.size < 2) {
    const resRaw = cleanOptionalString(getCell(row, 'Result', 'Score', 'Final', 'Final Score')?.raw) || '';
    const pairFromRes = parseScorePairFromResult(resRaw);
    if (pairFromRes) {
      const [a, b] = pairFromRes;
      if (/^w/i.test(resRaw)) {
        if (!out.has(teamId)) out.set(teamId, clampGameScore(Math.max(a, b)));
        if (oppTeamId && !out.has(oppTeamId)) out.set(oppTeamId, clampGameScore(Math.min(a, b)));
      } else if (/^l/i.test(resRaw)) {
        if (!out.has(teamId)) out.set(teamId, clampGameScore(Math.min(a, b)));
        if (oppTeamId && !out.has(oppTeamId)) out.set(oppTeamId, clampGameScore(Math.max(a, b)));
      } else if (awayTeamId && homeTeamId && awayTeamId !== homeTeamId) {
        if (!out.has(awayTeamId)) out.set(awayTeamId, clampGameScore(a));
        if (!out.has(homeTeamId)) out.set(homeTeamId, clampGameScore(b));
      }
    }
  }

  return out;
}

export async function parseLeagueWorkbook(
  file: File,
  optionsOrOverride?: string | ParseWorkbookOptions
): Promise<ParsedWorkbookPreview> {
  const opts: ParseWorkbookOptions =
    typeof optionsOrOverride === 'string'
      ? { rosterSeasonOverride: optionsOrOverride }
      : optionsOrOverride || {};

  const importMode = opts.importMode || 'auto';
  const existingSeasons = opts.existing?.seasons || [];
  const existingTeams = opts.existing?.teams || [];
  const existingPlayers = opts.existing?.players || [];
  const existingSeries = opts.existing?.playoffSeries || [];
  const existingGames = opts.existing?.games || [];

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellNF: true, cellStyles: false });

  const warnings: string[] = [];
  let duplicatesSkipped = 0;

  const seasonsMap = new Map<string, Season>();
  const teamsMap = new Map<string, Team>();
  const playersMap = new Map<string, Player>();
  const profilesMap = new Map<string, PlayerSeasonProfile>();
  const seasonStatsMap = new Map<string, SeasonStat>();
  const playoffStatsMap = new Map<string, SeasonStat>();
  const careerMap = new Map<string, CareerAverage>();
  const standingsMap = new Map<string, TeamStanding>();
  const accoladesMap = new Map<string, Accolade>();
  const champsMap = new Map<string, Championship>();
  const gamesMap = new Map<string, Game>();
  const playerGameStatsMap = new Map<string, PlayerGameStat>();

  // Track which existing records we look up so we don't overwrite full records unless parsed from sheet
  const existingSeasonById = new Map(existingSeasons.map((s) => [s.id, s]));
  const existingSeasonByLabel = new Map(existingSeasons.map((s) => [normSeasonLabel(s.label), s]));
  const existingSeasonByNum = new Map(existingSeasons.map((s) => [s.seasonNumber, s]));
  const existingTeamById = new Map(existingTeams.map((t) => [t.id, t]));
  const existingTeamByCode = new Map(existingTeams.map((t) => [t.code.toUpperCase(), t]));
  const existingTeamByName = new Map(existingTeams.map((t) => [t.name.toLowerCase(), t]));
  const existingPlayerById = new Map(existingPlayers.map((p) => [p.id, p]));
  const existingPlayerByName = new Map(existingPlayers.map((p) => [p.name.toLowerCase().trim(), p]));

  const ensureSeason = (labelRaw: string | null, numRaw: number | null): Season => {
    if (labelRaw) {
      const byLbl = existingSeasonByLabel.get(normSeasonLabel(labelRaw));
      if (byLbl) return byLbl;
      if (existingSeasonById.has(labelRaw)) return existingSeasonById.get(labelRaw)!;
    }
    const inferredNum = numRaw ?? inferSeasonNumberFromLabel(labelRaw);
    if (inferredNum != null && existingSeasonByNum.has(inferredNum)) {
      return existingSeasonByNum.get(inferredNum)!;
    }
    if (!labelRaw && opts.defaultSeasonId && existingSeasonById.has(opts.defaultSeasonId)) {
      return existingSeasonById.get(opts.defaultSeasonId)!;
    }
    const num = inferredNum ?? seasonsMap.size + existingSeasons.length + 1;
    const id = normalizeSeasonId(labelRaw, num);
    const existingParsed = seasonsMap.get(id);
    if (existingParsed) return existingParsed;
    const existingDb = existingSeasonById.get(id);
    if (existingDb) return existingDb;
    const label =
      labelRaw ||
      (num === 1 ? '2024–25' : num === 2 ? '2025–26' : num === 3 ? '2026–27' : `Season ${num}`);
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
    const cleanRaw = teamNameRaw.trim();
    const cleanCode = codeRaw?.trim().toUpperCase();
    if (cleanCode && existingTeamByCode.has(cleanCode)) return existingTeamByCode.get(cleanCode)!;
    if (existingTeamByCode.has(cleanRaw.toUpperCase())) return existingTeamByCode.get(cleanRaw.toUpperCase())!;
    if (existingTeamByName.has(cleanRaw.toLowerCase())) return existingTeamByName.get(cleanRaw.toLowerCase())!;
    if (existingTeamById.has(slugifyId(cleanRaw))) return existingTeamById.get(slugifyId(cleanRaw))!;

    const branding = resolveFranchiseBranding(cleanRaw, cleanCode || undefined);
    const canonicalCode = branding.matchedKnown
      ? branding.code
      : (cleanCode || branding.code).trim().toUpperCase();
    if (existingTeamByCode.has(canonicalCode)) return existingTeamByCode.get(canonicalCode)!;
    const id = sanitizeDocId(slugifyId(canonicalCode || cleanRaw), 64);
    if (existingTeamById.has(id)) return existingTeamById.get(id)!;

    const existingParsed = teamsMap.get(id);
    const conf: Conference | undefined =
      confRaw && confRaw.toLowerCase().includes('west')
        ? 'West'
        : confRaw && confRaw.toLowerCase().includes('east')
          ? 'East'
          : undefined;
    const candidateName =
      branding.matchedKnown && cleanRaw.length <= 4 ? branding.name : cleanRaw || branding.name;
    if (existingParsed) {
      if (conf) existingParsed.conference = conf;
      if (candidateName.length > existingParsed.name.length) existingParsed.name = candidateName;
      return existingParsed;
    }
    const built = buildTeamFromImport(candidateName, canonicalCode, conf);
    teamsMap.set(id, built);
    return built;
  };

  const ensurePlayer = (playerNameRaw: string, teamId?: string | null): Player => {
    const cleanName = playerNameRaw.trim();
    const low = cleanName.toLowerCase();
    const slug = sanitizeDocId(slugifyId(cleanName), 120);

    const existingDb = existingPlayerByName.get(low) || existingPlayerById.get(slug);
    if (existingDb) return existingDb;

    const existingParsed = playersMap.get(slug);
    if (existingParsed) {
      if (teamId && !existingParsed.currentTeamId) existingParsed.currentTeamId = teamId;
      return existingParsed;
    }
    const p: Player = {
      id: slug,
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
    playersMap.set(slug, p);
    return p;
  };

  const findSeriesForTeams = (seasonId: string, teamAId: string, teamBId: string): PlayoffSeries | undefined => {
    return existingSeries.find(
      (ps) =>
        ps.seasonId === seasonId &&
        ((ps.higherSeedTeamId === teamAId && ps.lowerSeedTeamId === teamBId) ||
          (ps.higherSeedTeamId === teamBId && ps.lowerSeedTeamId === teamAId))
    );
  };

  const parseSeasonStatSheetInto = (sheet: XLSX.WorkSheet, targetMap: Map<string, SeasonStat>) => {
    const { rows } = readSheetRowsSmart(sheet, importMode === 'auto');
    for (const row of rows) {
      const playerName = cleanOptionalString(getCell(row, 'Player', 'Player Name', 'Name')?.raw);
      const teamName = cleanOptionalString(getCell(row, 'Team', 'Team Code', 'Tm')?.raw);
      if (!playerName || !teamName) continue;

      const seasonLabel = cleanOptionalString(getCell(row, 'Season', 'Year')?.raw);
      const seasonNum = parseOptionalNumber(getCell(row, 'Season #')?.raw);
      const season = ensureSeason(seasonLabel, seasonNum);
      const team = ensureTeam(teamName);
      const player = ensurePlayer(playerName, team.id);

      const statId = sanitizeDocId(`${season.id}_${player.id}_${team.id}`);
      if (targetMap.has(statId)) {
        duplicatesSkipped++;
        continue;
      }

      const fgCell = getCell(row, 'FG%', 'FG Pct');
      const tpCell = getCell(row, '3P%', '3PT%', '3P Pct');
      const ftCell = getCell(row, 'FT%', 'FT Pct');

      const rawGp = parseOptionalNumber(getCell(row, 'GP', 'G', 'Games')?.raw);
      const rawGs = parseOptionalNumber(getCell(row, 'GS', 'Starts')?.raw);
      const gp = targetMap === seasonStatsMap ? (rawGp ?? 82) : (rawGp ?? rawGs);
      const gs = targetMap === seasonStatsMap ? (rawGs ?? 82) : (rawGs ?? rawGp);
      if (targetMap === playoffStatsMap && gp != null && gp > 28) {
        const msg = `Skipped ${player.name} (${season.label}): GP=${gp} exceeds max possible playoff games (28). Check that you selected a Playoff Stats sheet, not Regular Season.`;
        if (warnings.length < 10 && !warnings.includes(msg)) warnings.push(msg);
        continue;
      }

      targetMap.set(statId, {
        id: statId,
        seasonId: season.id,
        seasonLabel: season.label,
        seasonNumber: season.seasonNumber,
        playerId: player.id,
        playerName: player.name,
        teamId: team.id,
        teamCode: team.code,
        teamName: team.name,
        gp,
        gs,
        mpg: parseOptionalNumber(getCell(row, 'MPG', 'MP', 'MIN')?.raw),
        ppg: parseOptionalNumber(getCell(row, 'PPG', 'PTS')?.raw),
        orpg: parseOptionalNumber(getCell(row, 'ORPG', 'ORB', 'OREB')?.raw),
        rpg: parseOptionalNumber(getCell(row, 'RPG', 'TRB', 'REB')?.raw),
        apg: parseOptionalNumber(getCell(row, 'APG', 'AST')?.raw),
        spg: parseOptionalNumber(getCell(row, 'SPG', 'STL')?.raw),
        bpg: parseOptionalNumber(getCell(row, 'BPG', 'BLK')?.raw),
        topg: parseOptionalNumber(getCell(row, 'TOPG', 'TOV', 'TO')?.raw),
        fgPct: parsePercentageCell(fgCell?.raw, fgCell?.formatted, fgCell?.numFmt),
        threePct: parsePercentageCell(tpCell?.raw, tpCell?.formatted, tpCell?.numFmt),
        ftPct: parsePercentageCell(ftCell?.raw, ftCell?.formatted, ftCell?.numFmt),
        totalPts: parseOptionalNumber(getCell(row, 'TOT PTS', 'Total PTS', 'Total Points')?.raw),
        totalReb: parseOptionalNumber(getCell(row, 'TOT REB', 'Total REB', 'Total Rebounds')?.raw),
        totalAst: parseOptionalNumber(getCell(row, 'TOT AST', 'Total AST', 'Total Assists')?.raw),
        totalStl: parseOptionalNumber(getCell(row, 'TOT STL', 'Total STL', 'Total Steals')?.raw),
        totalBlk: parseOptionalNumber(getCell(row, 'TOT BLK', 'Total BLK', 'Total Blocks')?.raw),
        totalTov: parseOptionalNumber(getCell(row, 'TOT TOV', 'Total TOV', 'Total Turnovers')?.raw),
      });
    }
  };

  // --- FOCUSED MODE: Playoff Stats Only ---
  if (importMode === 'playoff_stats') {
    const matchedPlayoffSheet = findSheetAny(
      workbook,
      'Playoff Stats',
      'Playoffs Stats',
      'Postseason Stats',
      'Playoffs'
    );
    const firstSheetName = workbook.SheetNames[0] || '';
    const isLikelyNonPlayoffSheet = /season\s*stat|regular|standing|roster|career|accolade/i.test(
      firstSheetName
    );
    const sheet =
      matchedPlayoffSheet ||
      (workbook.SheetNames.length === 1 && !isLikelyNonPlayoffSheet
        ? workbook.Sheets[firstSheetName]
        : null);
    if (sheet) {
      parseSeasonStatSheetInto(sheet, playoffStatsMap);
    } else {
      warnings.push(
        `No "Playoff Stats" sheet found (sheets in file: ${workbook.SheetNames.join(', ')}). Refused to import Regular Season stats into Playoffs.`
      );
    }
    return {
      fileName: file.name,
      sheetsFound: workbook.SheetNames,
      seasons: Array.from(seasonsMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber),
      teams: Array.from(teamsMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      players: Array.from(playersMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      playerSeasonProfiles: [],
      seasonStats: [],
      playoffStats: Array.from(playoffStatsMap.values()),
      careerAverages: [],
      standings: [],
      accolades: [],
      championships: [],
      games: [],
      playerGameStats: [],
      warnings,
      duplicatesSkipped,
      rosterTargetSeasonId: opts.defaultSeasonId || existingSeasons[existingSeasons.length - 1]?.id || '',
    };
  }

  // Helper to parse Games sheet
  const parseGamesSheet = (sheet: XLSX.WorkSheet) => {
    const { headers, rows } = readSheetRowsSmart(sheet, true);
    for (const row of rows) {
      const awayRaw = cleanOptionalString(getCell(row, 'Away Team', 'Away', 'Visitor', 'Team A', 'Team 1', 'Road Team')?.raw);
      const homeRaw = cleanOptionalString(getCell(row, 'Home Team', 'Home', 'Team B', 'Team 2')?.raw);
      if (!awayRaw || !homeRaw) continue;

      const awayTeam = ensureTeam(awayRaw);
      const homeTeam = ensureTeam(homeRaw);
      const seasonLabel = cleanOptionalString(getCell(row, 'Season', 'Year')?.raw);
      const season = ensureSeason(seasonLabel, parseOptionalNumber(getCell(row, 'Season #')?.raw));
      const gameType = parseGameTypeCell(
        getCell(row, 'Game Type', 'Type', 'Stage')?.raw,
        opts.defaultGameType || 'playoff'
      );
      const dateCell = getCell(row, 'Date', 'Game Date');
      const date = normalizeDateCell(dateCell?.raw, dateCell?.formatted);
      const gameNumber = parseGameNumberCell(
        getCell(row, 'Game #', 'Game Number', 'Series game', 'Series Game #', 'Series Gm', 'G#', 'Gm #', 'Game')?.raw
      );
      const resPair = parseScorePairFromResult(getCell(row, 'Score', 'Result', 'Final', 'Final Score')?.raw);
      const rawAwayScore = parseOptionalNumber(
        getCell(
          row,
          'A PTS',
          'Team A PTS',
          'Away Score',
          'Score A',
          'A Score',
          'A Total',
          'A Final',
          'Score 1',
          'Visitor Score',
          'Away PTS',
          'Away Points',
          'Road Score',
          'Team A Score',
          'Team 1 Score',
          'Final Away',
          'Away Final'
        )?.raw
      );
      const rawHomeScore = parseOptionalNumber(
        getCell(
          row,
          'B PTS',
          'Team B PTS',
          'Home Score',
          'Score B',
          'B Score',
          'B Total',
          'B Final',
          'Score 2',
          'Home PTS',
          'Home Points',
          'Team B Score',
          'Team 2 Score',
          'Final Home',
          'Home Final'
        )?.raw
      );

      // Clean fallback: sum team quarter columns (A Q1..Q4 + A OT, B Q1..Q4 + B OT) — never player box scores
      const aQ1 = parseOptionalNumber(getCell(row, 'A Q1', 'Away Q1')?.raw);
      const aQ2 = parseOptionalNumber(getCell(row, 'A Q2', 'Away Q2')?.raw);
      const aQ3 = parseOptionalNumber(getCell(row, 'A Q3', 'Away Q3')?.raw);
      const aQ4 = parseOptionalNumber(getCell(row, 'A Q4', 'Away Q4')?.raw);
      const aOt = parseOptionalNumber(getCell(row, 'A OT', 'Away OT')?.raw);
      const bQ1 = parseOptionalNumber(getCell(row, 'B Q1', 'Home Q1')?.raw);
      const bQ2 = parseOptionalNumber(getCell(row, 'B Q2', 'Home Q2')?.raw);
      const bQ3 = parseOptionalNumber(getCell(row, 'B Q3', 'Home Q3')?.raw);
      const bQ4 = parseOptionalNumber(getCell(row, 'B Q4', 'Home Q4')?.raw);
      const bOt = parseOptionalNumber(getCell(row, 'B OT', 'Home OT')?.raw);

      const hasAQuarters = aQ1 != null || aQ2 != null || aQ3 != null || aQ4 != null;
      const hasBQuarters = bQ1 != null || bQ2 != null || bQ3 != null || bQ4 != null;
      const sumAQuarters = hasAQuarters ? (aQ1 ?? 0) + (aQ2 ?? 0) + (aQ3 ?? 0) + (aQ4 ?? 0) + (aOt ?? 0) : null;
      const sumBQuarters = hasBQuarters ? (bQ1 ?? 0) + (bQ2 ?? 0) + (bQ3 ?? 0) + (bQ4 ?? 0) + (bOt ?? 0) : null;

      const awayScore = clampGameScore(rawAwayScore ?? resPair?.[0] ?? sumAQuarters ?? 0);
      const homeScore = clampGameScore(rawHomeScore ?? resPair?.[1] ?? sumBQuarters ?? 0);
      if (awayScore === 0 && homeScore === 0) {
        const msg = `Games row "${awayRaw} vs ${homeRaw}" had no recognized score (headers found: ${headers.join(', ')}).`;
        if (!warnings.includes(msg)) warnings.push(msg);
      }

      const explicitId = cleanOptionalString(
        getCell(row, 'Game ID', 'Game_ID', 'GameID', 'GID', 'Game Id', 'ID')?.raw
      );
      const gameId = explicitId
        ? sanitizeDocId(explicitId)
        : sanitizeDocId(
            `gm-${season.id}-${gameType}-${date}-${awayTeam.id}-at-${homeTeam.id}${gameNumber != null ? `-g${gameNumber}` : ''}`
          );

      if (gamesMap.has(gameId)) {
        duplicatesSkipped++;
        continue;
      }

      const explicitSeriesId = cleanOptionalString(getCell(row, 'Series ID')?.raw);
      const matchedSeries =
        gameType === 'playoff'
          ? explicitSeriesId || findSeriesForTeams(season.id, awayTeam.id, homeTeam.id)?.id || null
          : null;

      const rawVideo = cleanOptionalString(getCell(row, 'YouTube URL', 'Video URL', 'Video', 'YouTube')?.raw);
      const parsedVideo = rawVideo ? parseYouTubeUrl(rawVideo) : null;

      // Resolve Winner column if present; note A OT / B OT store overtime POINTS, not period count
      const winnerRaw = cleanOptionalString(getCell(row, 'Winner', 'Win Team', 'Winning Team')?.raw);
      let winnerTeamId = homeScore >= awayScore ? homeTeam.id : awayTeam.id;
      if (winnerRaw) {
        const wLow = winnerRaw.trim().toLowerCase();
        const awayMatches =
          wLow === awayRaw.trim().toLowerCase() ||
          wLow === awayTeam.code.toLowerCase() ||
          wLow === awayTeam.name.toLowerCase();
        const homeMatches =
          wLow === homeRaw.trim().toLowerCase() ||
          wLow === homeTeam.code.toLowerCase() ||
          wLow === homeTeam.name.toLowerCase();
        if (awayMatches && !homeMatches) {
          winnerTeamId = awayTeam.id;
        } else if (homeMatches && !awayMatches) {
          winnerTeamId = homeTeam.id;
        } else {
          const resolvedWinner = resolveFranchiseBranding(winnerRaw);
          if (resolvedWinner.code.toLowerCase() === awayTeam.code.toLowerCase()) {
            winnerTeamId = awayTeam.id;
          } else if (resolvedWinner.code.toLowerCase() === homeTeam.code.toLowerCase()) {
            winnerTeamId = homeTeam.id;
          }
        }
      }

      const explicitOtPeriods = parseOptionalNumber(getCell(row, 'OT', 'Overtime', 'Overtime Periods')?.raw);
      const overtimePeriods =
        explicitOtPeriods != null ? explicitOtPeriods : (aOt ?? 0) > 0 || (bOt ?? 0) > 0 ? 1 : 0;

      gamesMap.set(gameId, {
        id: gameId,
        seasonId: season.id,
        seasonLabel: season.label,
        gameType,
        seriesId: matchedSeries,
        gameNumber,
        date,
        homeTeamId: homeTeam.id,
        awayTeamId: awayTeam.id,
        homeScore,
        awayScore,
        winnerTeamId,
        overtimePeriods,
        notes: cleanOptionalString(getCell(row, 'Notes', 'Round', 'Note')?.raw)?.slice(0, 300) ?? null,
        videoUrl: parsedVideo?.watchUrl ?? null,
      });
    }
  };

  // Helper to parse Box Scores sheet (playerGameStats + auto-creates missing Games)
  const parseBoxScoresSheet = (sheet: XLSX.WorkSheet) => {
    const { headers, rows } = readSheetRowsSmart(sheet, true);
    const defaultType = opts.defaultGameType || 'playoff';

    // Track provisional games when rows don't have explicit Game IDs
    const autoGameMeta = new Map<
      string,
      {
        game: Game;
        pointsByTeam: Map<string, number>;
        explicitScores: Map<string, number>;
      }
    >();

    for (const row of rows) {
      const playerName = cleanOptionalString(getCell(row, 'Player', 'Player Name', 'Name')?.raw);
      const teamRaw = cleanOptionalString(getCell(row, 'Team', 'Team Code', 'Tm')?.raw);
      if (!playerName || !teamRaw) continue;

      const team = ensureTeam(teamRaw);
      const oppRaw = cleanOptionalString(getCell(row, 'Opponent', 'Opp', 'Opponent Team', 'VS')?.raw);
      let oppTeam = oppRaw ? ensureTeam(oppRaw) : null;
      const player = ensurePlayer(playerName, team.id);

      const explicitGameIdRaw = cleanOptionalString(
        getCell(row, 'Game ID', 'Game_ID', 'GameID', 'GID', 'Game Id', 'ID')?.raw
      );
      const explicitGameId = explicitGameIdRaw ? sanitizeDocId(explicitGameIdRaw) : '';

      const findExistingGameById = (id: string): Game | undefined =>
        gamesMap.get(id) ||
        autoGameMeta.get(id)?.game ||
        existingGames.find((g) => g.id === id || sanitizeDocId(g.id) === id);

      const matchedByGameId = explicitGameId ? findExistingGameById(explicitGameId) : undefined;

      const seasonLabel = cleanOptionalString(getCell(row, 'Season', 'Year')?.raw);
      const seasonNumRaw = parseOptionalNumber(getCell(row, 'Season #')?.raw);
      const season =
        !seasonLabel && seasonNumRaw == null && matchedByGameId
          ? existingSeasonById.get(matchedByGameId.seasonId) ||
            seasonsMap.get(matchedByGameId.seasonId) ||
            ensureSeason(matchedByGameId.seasonLabel ?? null, null)
          : ensureSeason(seasonLabel, seasonNumRaw);

      const gameTypeCellRaw = getCell(row, 'Game Type', 'Type', 'Stage')?.raw;
      const gameType =
        cleanOptionalString(gameTypeCellRaw) || !matchedByGameId
          ? parseGameTypeCell(gameTypeCellRaw, defaultType)
          : matchedByGameId.gameType;

      const dateCell = getCell(row, 'Date', 'Game Date');
      const hasExplicitDate = Boolean(cleanOptionalString(dateCell?.formatted || dateCell?.raw));
      const date = hasExplicitDate
        ? normalizeDateCell(dateCell?.raw, dateCell?.formatted)
        : matchedByGameId?.date || normalizeDateCell(dateCell?.raw, dateCell?.formatted);

      const rawGameNumber = parseGameNumberCell(
        getCell(row, 'Game #', 'Game Number', 'Series game', 'Series Game #', 'Series Gm', 'G#', 'Gm #', 'Game')?.raw
      );
      const gameNumber = rawGameNumber ?? matchedByGameId?.gameNumber ?? null;

      // Inherit Opponent from the matched Game ID if the Box Scores row omits Opponent
      if (!oppTeam && matchedByGameId) {
        const otherId =
          matchedByGameId.homeTeamId === team.id
            ? matchedByGameId.awayTeamId
            : matchedByGameId.awayTeamId === team.id
              ? matchedByGameId.homeTeamId
              : null;
        if (otherId && otherId !== team.id) {
          oppTeam = existingTeamById.get(otherId) || teamsMap.get(otherId) || null;
        }
      }

      const haRaw = cleanOptionalString(getCell(row, 'Home/Away', 'H/A', 'Location', 'Venue')?.raw)?.toLowerCase() || '';
      const isAway = haRaw === 'a' || haRaw.includes('away') || haRaw === '@' || haRaw.includes('road');
      const isHome = haRaw === 'h' || haRaw.includes('home') || haRaw === 'vs';

      let gameId = matchedByGameId ? matchedByGameId.id : explicitGameId;

      // Fallback matching by (season, gameType, teams, gameNumber/date) ONLY when Game ID is omitted
      if (!gameId && oppTeam) {
        const pairKey = [team.id, oppTeam.id].sort().join('-vs-');
        gameId = sanitizeDocId(
          `gm-${season.id}-${gameType}-${date}-${pairKey}${gameNumber != null ? `-g${gameNumber}` : ''}`
        );

        const existingMatch = existingGames.find(
          (g) =>
            g.seasonId === season.id &&
            g.gameType === gameType &&
            ((g.homeTeamId === team.id && g.awayTeamId === oppTeam!.id) ||
              (g.homeTeamId === oppTeam!.id && g.awayTeamId === team.id)) &&
            (gameNumber != null ? g.gameNumber === gameNumber : g.date === date)
        );
        if (existingMatch) {
          gameId = existingMatch.id;
        } else {
          const allCandidateGames = [
            ...gamesMap.values(),
            ...Array.from(autoGameMeta.values()).map((e) => e.game),
          ];
          for (const g of allCandidateGames) {
            if (
              g.seasonId === season.id &&
              g.gameType === gameType &&
              ((g.homeTeamId === team.id && g.awayTeamId === oppTeam!.id) ||
                (g.homeTeamId === oppTeam!.id && g.awayTeamId === team.id)) &&
              (gameNumber != null ? g.gameNumber === gameNumber : g.date === date)
            ) {
              gameId = g.id;
              break;
            }
          }
        }
      } else if (!gameId) {
        gameId = sanitizeDocId(
          `gm-${season.id}-${gameType}-${date}-${team.id}${gameNumber != null ? `-g${gameNumber}` : ''}`
        );
      }

      const pts = parseOptionalNumber(getCell(row, 'PTS', 'Points')?.raw) ?? 0;
      const oreb = parseOptionalNumber(getCell(row, 'OREB', 'ORB', 'OReb')?.raw);
      const dreb = parseOptionalNumber(getCell(row, 'DREB', 'DRB', 'DReb')?.raw);
      const rebRaw = parseOptionalNumber(getCell(row, 'REB', 'TRB', 'Rebounds')?.raw);
      const reb = rebRaw ?? ((oreb ?? 0) + (dreb ?? 0));
      const ast = parseOptionalNumber(getCell(row, 'AST', 'Assists')?.raw) ?? 0;
      const minCell = getCell(row, 'MIN', 'MP', 'Minutes');

      const statId = sanitizeDocId(`${gameId}_${player.id}`);
      if (playerGameStatsMap.has(statId)) {
        duplicatesSkipped++;
        continue;
      }

      playerGameStatsMap.set(statId, {
        id: statId,
        gameId,
        seasonId: season.id,
        gameType,
        date,
        playerId: player.id,
        playerName: player.name,
        teamId: team.id,
        opponentTeamId: oppTeam?.id ?? null,
        isStarter: parseBooleanCell(getCell(row, 'Starter', 'GS', 'Started')?.raw),
        min: parseMinutesCell(minCell?.raw, minCell?.formatted),
        pts,
        oreb,
        dreb,
        reb,
        ast,
        stl: parseOptionalNumber(getCell(row, 'STL', 'Steals')?.raw),
        blk: parseOptionalNumber(getCell(row, 'BLK', 'Blocks')?.raw),
        tov: parseOptionalNumber(getCell(row, 'TOV', 'TO', 'Turnovers')?.raw),
        pf: parseOptionalNumber(getCell(row, 'PF', 'Fouls')?.raw),
        fgm: parseOptionalNumber(getCell(row, 'FGM', 'FG')?.raw),
        fga: parseOptionalNumber(getCell(row, 'FGA')?.raw),
        tpm: parseOptionalNumber(getCell(row, '3PM', 'TPM', '3P')?.raw),
        tpa: parseOptionalNumber(getCell(row, '3PA', 'TPA')?.raw),
        ftm: parseOptionalNumber(getCell(row, 'FTM', 'FT')?.raw),
        fta: parseOptionalNumber(getCell(row, 'FTA')?.raw),
        plusMinus: parseOptionalNumber(getCell(row, '+/-', 'Plus/Minus', 'PM', 'PlusMinus')?.raw),
      });

      // Ensure parent Game record exists (or backfill missing seriesId/gameNumber or explicit scores on an existing DB game)
      const existingDbGame = existingGames.find((g) => g.id === gameId);
      if (existingDbGame) {
        const prev = gamesMap.get(gameId) ?? { ...existingDbGame };
        const explicitScoresForRow = extractExplicitRowScores(
          row,
          team.id,
          oppTeam?.id ?? null,
          prev.homeTeamId,
          prev.awayTeamId
        );
        const needsMeta =
          gameType === 'playoff' &&
          oppTeam &&
          (!existingDbGame.seriesId || (gameNumber != null && existingDbGame.gameNumber == null));
        const hasExplicitScore = explicitScoresForRow.size > 0;
        if (needsMeta || hasExplicitScore) {
          const explicitSeriesId = cleanOptionalString(getCell(row, 'Series ID')?.raw);
          const matchedSeries =
            prev.seriesId ||
            (gameType === 'playoff' && oppTeam
              ? explicitSeriesId || findSeriesForTeams(season.id, team.id, oppTeam.id)?.id || null
              : null);
          const nextHomeScore = explicitScoresForRow.get(prev.homeTeamId) ?? prev.homeScore;
          const nextAwayScore = explicitScoresForRow.get(prev.awayTeamId) ?? prev.awayScore;
          const nextWinner =
            nextHomeScore > 0 || nextAwayScore > 0
              ? nextHomeScore >= nextAwayScore
                ? prev.homeTeamId
                : prev.awayTeamId
              : prev.winnerTeamId;
          gamesMap.set(gameId, {
            ...prev,
            seriesId: matchedSeries,
            gameNumber: prev.gameNumber ?? gameNumber,
            homeScore: nextHomeScore,
            awayScore: nextAwayScore,
            winnerTeamId: nextWinner,
          });
        }
      } else if (!gamesMap.has(gameId)) {
        let entry = autoGameMeta.get(gameId);
        if (!entry) {
          const homeTeamId = isAway && oppTeam ? oppTeam.id : team.id;
          const awayTeamId = isAway && oppTeam ? team.id : oppTeam?.id || team.id;
          const explicitSeriesId = cleanOptionalString(getCell(row, 'Series ID')?.raw);
          const matchedSeries =
            gameType === 'playoff' && oppTeam
              ? explicitSeriesId || findSeriesForTeams(season.id, team.id, oppTeam.id)?.id || null
              : null;
          if (gameType === 'playoff' && !matchedSeries && oppTeam) {
            const msg = `No bracket series matched ${team.code} vs ${oppTeam.code} in ${season.label}. Check the Opponent column, Season selector, or Series ID.`;
            if (!warnings.includes(msg)) warnings.push(msg);
          }
          const rawVideo = cleanOptionalString(getCell(row, 'YouTube URL', 'Video URL')?.raw);
          const parsedVideo = rawVideo ? parseYouTubeUrl(rawVideo) : null;

          entry = {
            game: {
              id: gameId,
              seasonId: season.id,
              seasonLabel: season.label,
              gameType,
              seriesId: matchedSeries,
              gameNumber,
              date,
              homeTeamId,
              awayTeamId,
              homeScore: 0,
              awayScore: 0,
              winnerTeamId: homeTeamId,
              overtimePeriods: 0,
              notes: cleanOptionalString(getCell(row, 'Notes', 'Round')?.raw)?.slice(0, 300) ?? null,
              videoUrl: parsedVideo?.watchUrl ?? null,
            },
            pointsByTeam: new Map(),
            explicitScores: new Map(),
          };
          autoGameMeta.set(gameId, entry);
        } else {
          // If a second team shows up under the same Game ID with no Opponent column, pair them automatically
          if (entry.game.homeTeamId === entry.game.awayTeamId && team.id !== entry.game.homeTeamId) {
            entry.game.awayTeamId = team.id;
            if (!entry.game.seriesId && gameType === 'playoff') {
              entry.game.seriesId = findSeriesForTeams(season.id, entry.game.homeTeamId, entry.game.awayTeamId)?.id || null;
            }
          }
          if (isHome && oppTeam && entry.game.homeTeamId !== team.id) {
            entry.game.homeTeamId = team.id;
            entry.game.awayTeamId = oppTeam.id;
          }
        }

        entry.pointsByTeam.set(team.id, (entry.pointsByTeam.get(team.id) ?? 0) + pts);

        const explicitScoresForRow = extractExplicitRowScores(
          row,
          team.id,
          oppTeam?.id ?? null,
          entry.game.homeTeamId,
          entry.game.awayTeamId
        );
        for (const [tid, sc] of explicitScoresForRow.entries()) {
          entry.explicitScores.set(tid, sc);
        }
      }
    }

    // Finalize auto-created Games using ONLY explicit actual scores (never silently summing player PTS)
    // and backfill opponentTeamId on box score lines when both teams were discovered via Game ID
    for (const [gameId, entry] of autoGameMeta.entries()) {
      const { game, explicitScores } = entry;
      if (game.gameType === 'playoff' && !game.seriesId && game.homeTeamId !== game.awayTeamId) {
        game.seriesId = findSeriesForTeams(game.seasonId, game.homeTeamId, game.awayTeamId)?.id || null;
      }
      const rawHome = explicitScores.get(game.homeTeamId);
      const rawAway = explicitScores.get(game.awayTeamId);
      const homeScore =
        rawHome != null ? Math.max(0, Math.min(300, Math.round(rawHome))) : 0;
      const awayScore =
        rawAway != null ? Math.max(0, Math.min(300, Math.round(rawAway))) : 0;

      if (rawHome == null || rawAway == null) {
        const msg = `Game "${gameId}" had no recognized final score (Box Scores headers: ${headers.join(', ')}). Saved as 0–0 instead of summing player points.`;
        if (!warnings.includes(msg)) warnings.push(msg);
      }

      game.homeScore = homeScore;
      game.awayScore = awayScore;
      game.winnerTeamId =
        homeScore > 0 || awayScore > 0
          ? homeScore >= awayScore
            ? game.homeTeamId
            : game.awayTeamId
          : game.homeTeamId;
      gamesMap.set(gameId, game);

      if (game.homeTeamId !== game.awayTeamId) {
        for (const st of playerGameStatsMap.values()) {
          if (st.gameId === gameId && !st.opponentTeamId) {
            st.opponentTeamId = st.teamId === game.homeTeamId ? game.awayTeamId : game.homeTeamId;
          }
        }
      }
    }
  };

  // --- FOCUSED MODE: Box Scores Only ---
  if (importMode === 'box_scores') {
    const gamesSheet = findSheetAny(
      workbook,
      'Games',
      'Game Log',
      'Game Logs',
      'Game Results',
      'Game Scores',
      'Playoff Results',
      'Scores',
      'Series Games'
    );
    if (gamesSheet) parseGamesSheet(gamesSheet);

    const boxSheet =
      findSheetAny(workbook, 'Box Scores', 'Box Score', 'Player Game Stats', 'Game Box Scores', 'Player Box Scores') ||
      workbook.Sheets[workbook.SheetNames[0]];
    if (boxSheet && boxSheet !== gamesSheet) {
      parseBoxScoresSheet(boxSheet);
    } else if (!gamesSheet) {
      warnings.push('No readable Box Scores sheet found in the selected file.');
    }

    return {
      fileName: file.name,
      sheetsFound: workbook.SheetNames,
      seasons: Array.from(seasonsMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber),
      teams: Array.from(teamsMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      players: Array.from(playersMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      playerSeasonProfiles: [],
      seasonStats: [],
      playoffStats: [],
      careerAverages: [],
      standings: [],
      accolades: [],
      championships: [],
      games: Array.from(gamesMap.values()),
      playerGameStats: Array.from(playerGameStatsMap.values()),
      warnings,
      duplicatesSkipped,
      rosterTargetSeasonId: opts.defaultSeasonId || existingSeasons[existingSeasons.length - 1]?.id || '',
    };
  }

  // --- AUTO MODE: Parse all recognized sheets in the workbook ---
  const standingsSheet = findSheetAny(workbook, 'Team Standings');
  const statsSheet = findSheetAny(workbook, 'Season Stats');
  const playoffStatsSheet = findSheetAny(workbook, 'Playoff Stats', 'Playoffs Stats', 'Postseason Stats');
  const careerSheet = findSheetAny(workbook, 'Career Averages');
  const rosterSheet = findSheetAny(workbook, 'Team Rosters');
  const accoladesSheet = findSheetAny(workbook, 'Accolades');
  const gamesSheet = findSheetAny(
    workbook,
    'Games',
    'Game Log',
    'Game Logs',
    'Game Results',
    'Game Scores',
    'Playoff Results',
    'Scores',
    'Series Games'
  );
  const boxScoresSheet = findSheetAny(
    workbook,
    'Box Scores',
    'Box Score',
    'Player Game Stats',
    'Game Box Scores',
    'Player Box Scores'
  );

  const hasAnyCoreSheet = Boolean(standingsSheet || statsSheet || careerSheet || rosterSheet || accoladesSheet);
  const hasAnyPostseasonOrBoxSheet = Boolean(playoffStatsSheet || gamesSheet || boxScoresSheet);

  // 1. Parse Team Standings first (authoritative conference alignment & team codes)
  if (standingsSheet) {
    const { rows } = readSheetRowsSmart(standingsSheet, true);
    for (const row of rows) {
      const seasonLabel = cleanOptionalString(getCell(row, 'Season')?.raw);
      const teamName = cleanOptionalString(getCell(row, 'Team')?.raw);
      if (!teamName) continue;
      const code = cleanOptionalString(getCell(row, 'Code')?.raw);
      const confText = cleanOptionalString(getCell(row, 'Conference')?.raw);
      const conf: Conference = confText?.toLowerCase().includes('west') ? 'West' : 'East';

      const seasonNumMatch = inferSeasonNumberFromLabel(seasonLabel);
      const season = ensureSeason(seasonLabel, seasonNumMatch);
      const team = ensureTeam(teamName, code, conf);

      const standingId = sanitizeDocId(`${season.id}_${team.id}`);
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
  } else if (hasAnyCoreSheet || !hasAnyPostseasonOrBoxSheet) {
    warnings.push('Sheet "Team Standings" was not found in the workbook.');
  }

  // 2. Parse Season Stats
  if (statsSheet) {
    parseSeasonStatSheetInto(statsSheet, seasonStatsMap);
  } else if (hasAnyCoreSheet || !hasAnyPostseasonOrBoxSheet) {
    warnings.push('Sheet "Season Stats" was not found in the workbook.');
  }

  // 2b. Parse Playoff Stats
  if (playoffStatsSheet) {
    parseSeasonStatSheetInto(playoffStatsSheet, playoffStatsMap);
  }

  // Determine latest season for Team Rosters snapshot
  const sortedSeasons = Array.from(seasonsMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber);
  if (sortedSeasons.length > 0 && existingSeasons.length === 0) {
    sortedSeasons.forEach((s, idx) => {
      s.isCurrent = idx === sortedSeasons.length - 1;
      s.status = s.isCurrent ? 'active' : 'completed';
    });
  }
  const latestSeason =
    sortedSeasons[sortedSeasons.length - 1] ??
    existingSeasons[existingSeasons.length - 1] ??
    ensureSeason('2025–26', 2);
  const rosterTargetSeason =
    (opts.rosterSeasonOverride &&
      (seasonsMap.get(opts.rosterSeasonOverride) || existingSeasonById.get(opts.rosterSeasonOverride))) ||
    latestSeason;

  // 3. Parse Career Averages
  if (careerSheet) {
    const { rows } = readSheetRowsSmart(careerSheet, true);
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
  } else if (hasAnyCoreSheet || !hasAnyPostseasonOrBoxSheet) {
    warnings.push('Sheet "Career Averages" was not found in the workbook.');
  }

  // 4. Parse Team Rosters
  if (rosterSheet) {
    const { rows } = readSheetRowsSmart(rosterSheet, true);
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

      const profileId = sanitizeDocId(`${rosterTargetSeason.id}_${player.id}`);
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
  } else if (hasAnyCoreSheet || !hasAnyPostseasonOrBoxSheet) {
    warnings.push('Sheet "Team Rosters" was not found in the workbook.');
  }

  // 5. Parse Accolades
  if (accoladesSheet) {
    const { rows } = readSheetRowsSmart(accoladesSheet, true);
    for (const row of rows) {
      const playerName = cleanOptionalString(getCell(row, 'Player')?.raw);
      const award = cleanOptionalString(getCell(row, 'Award')?.raw);
      if (!playerName || !award) continue;

      if (isAllRookieAward(award)) continue;

      const teamName = cleanOptionalString(getCell(row, 'Team')?.raw);
      const awardYear = parseOptionalNumber(getCell(row, 'Award year')?.raw);
      const seasonLabel = cleanOptionalString(getCell(row, 'Season')?.raw);
      const seasonNum = parseOptionalNumber(getCell(row, 'Season #')?.raw);

      const season = ensureSeason(seasonLabel, seasonNum);
      const team = teamName ? ensureTeam(teamName) : null;
      const player = ensurePlayer(playerName, team?.id ?? null);

      const accId = sanitizeDocId(`${season.id}_${player.id}_${award}_${awardYear || ''}`);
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
  } else if (hasAnyCoreSheet || !hasAnyPostseasonOrBoxSheet) {
    warnings.push('Sheet "Accolades" was not found in the workbook.');
  }

  // 6. Parse Games & Box Scores
  if (gamesSheet) parseGamesSheet(gamesSheet);
  if (boxScoresSheet) parseBoxScoresSheet(boxScoresSheet);

  return {
    fileName: file.name,
    sheetsFound: workbook.SheetNames,
    seasons: Array.from(seasonsMap.values()).sort((a, b) => a.seasonNumber - b.seasonNumber),
    teams: Array.from(teamsMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    players: Array.from(playersMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    playerSeasonProfiles: Array.from(profilesMap.values()),
    seasonStats: Array.from(seasonStatsMap.values()),
    playoffStats: Array.from(playoffStatsMap.values()),
    careerAverages: Array.from(careerMap.values()),
    standings: Array.from(standingsMap.values()),
    accolades: Array.from(accoladesMap.values()),
    championships: Array.from(champsMap.values()),
    games: Array.from(gamesMap.values()),
    playerGameStats: Array.from(playerGameStatsMap.values()),
    warnings,
    duplicatesSkipped,
    rosterTargetSeasonId: rosterTargetSeason.id,
  };
}

export function downloadPlayoffBoxScoreTemplate(): void {
  const wb = XLSX.utils.book_new();

  const playoffStatsSample = [
    {
      Season: '2026–27',
      'Season #': 3,
      Team: 'CHA',
      Player: "De'Andre Pearloski",
      GP: 12,
      GS: 12,
      MPG: 38.4,
      PPG: 31.2,
      ORPG: 1.8,
      RPG: 9.4,
      APG: 7.1,
      SPG: 2.0,
      BPG: 1.2,
      TOPG: 2.9,
      'FG%': 52.4,
      '3P%': 38.9,
      'FT%': 84.5,
    },
  ];
  const wsPlayoffs = XLSX.utils.json_to_sheet(playoffStatsSample);
  XLSX.utils.book_append_sheet(wb, wsPlayoffs, 'Playoff Stats');

  const gamesSample = [
    {
      'Game ID': '2027-finals-g1',
      Season: '2026–27',
      'Game Type': 'playoff',
      Date: '2027-06-10',
      'Game #': 1,
      'Away Team': 'CLE',
      'Away Score': 108,
      'Home Team': 'GSW',
      'Home Score': 114,
      Notes: 'Finals Game 1',
      'YouTube URL': '',
    },
  ];
  const wsGames = XLSX.utils.json_to_sheet(gamesSample);
  XLSX.utils.book_append_sheet(wb, wsGames, 'Games');

  const boxScoreSample = [
    {
      'Game ID': '2027-finals-g1',
      Season: '2026–27',
      'Game Type': 'playoff',
      Date: '2027-06-10',
      'Game #': 1,
      Team: 'GSW',
      Opponent: 'CLE',
      'Home/Away': 'Home',
      'Team Score': 114,
      'Opp Score': 108,
      Player: 'Tung Tung Tung Sahur',
      Starter: 'Yes',
      MIN: 39,
      PTS: 34,
      OREB: 2,
      DREB: 9,
      REB: 11,
      AST: 8,
      STL: 2,
      BLK: 1,
      TOV: 3,
      PF: 2,
      FGM: 13,
      FGA: 24,
      '3PM': 4,
      '3PA': 9,
      FTM: 4,
      FTA: 5,
    },
  ];
  const wsBox = XLSX.utils.json_to_sheet(boxScoreSample);
  XLSX.utils.book_append_sheet(wb, wsBox, 'Box Scores');

  XLSX.writeFile(wb, 'playoff-stats-and-box-scores-template.xlsx');
}
