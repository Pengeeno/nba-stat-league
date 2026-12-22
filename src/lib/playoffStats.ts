import type { Game, PlayerGameStat, Season, SeasonStat, Team } from '../types/league';
import { slugifyId } from '../data/franchises';

interface MergePlayoffStatsInput {
  playoffStats: SeasonStat[];
  seasonStats?: SeasonStat[];
  playerGameStats: PlayerGameStat[];
  games: Game[];
  seasons: Season[];
  teams: Team[];
}

const round1 = (n: number) => Number(n.toFixed(1));
const pct = (made: number, att: number): number | null =>
  att > 0 ? Number(((made / att) * 100).toFixed(1)) : null;

const sameNum = (a: number | null | undefined, b: number | null | undefined): boolean => {
  if (a == null && b == null) return true;
  if (a == null || b == null) return false;
  return Math.abs(a - b) < 0.05;
};

/**
 * Identifies accidental copies of Regular Season stats that ended up inside
 * the `playoffStats` collection (e.g. GP > 28, or an identical copy of the
 * player's Regular Season row for that same season & team).
 */
export function isLikelyRegularSeasonDuplicate(
  po: SeasonStat,
  regularByKey: Map<string, SeasonStat>
): boolean {
  if (po.gp != null && po.gp > 28) return true;
  const key = `${po.seasonId}__${slugifyId(po.playerName || po.playerId)}__${po.teamId}`;
  const reg = regularByKey.get(key);
  if (!reg) return false;
  const coreMatches =
    sameNum(po.ppg, reg.ppg) &&
    sameNum(po.rpg, reg.rpg) &&
    sameNum(po.apg, reg.apg) &&
    sameNum(po.mpg, reg.mpg) &&
    sameNum(po.spg, reg.spg) &&
    sameNum(po.bpg, reg.bpg) &&
    sameNum(po.topg, reg.topg) &&
    sameNum(po.fgPct, reg.fgPct) &&
    sameNum(po.threePct, reg.threePct) &&
    sameNum(po.ftPct, reg.ftPct);
  if (!coreMatches) return false;
  return po.gp == null || reg.gp == null || po.gp === reg.gp;
}

export function findDuplicatePlayoffStatIds(
  playoffStats: SeasonStat[],
  seasonStats: SeasonStat[]
): string[] {
  const regularByKey = new Map<string, SeasonStat>();
  for (const reg of seasonStats) {
    regularByKey.set(
      `${reg.seasonId}__${slugifyId(reg.playerName || reg.playerId)}__${reg.teamId}`,
      reg
    );
  }
  return playoffStats
    .filter((po) => isLikelyRegularSeasonDuplicate(po, regularByKey))
    .map((po) => po.id);
}

/**
 * Returns clean playoff summary rows (excluding accidental Regular Season copies)
 * plus derived per-season playoff averages calculated from individual playoff
 * box scores (playerGameStats) whenever no clean explicit summary exists.
 */
export function mergePlayoffStatsWithBoxScores({
  playoffStats,
  seasonStats = [],
  playerGameStats,
  games,
  seasons,
  teams,
}: MergePlayoffStatsInput): SeasonStat[] {
  const gameById = new Map(games.map((g) => [g.id, g]));
  const seasonById = new Map(seasons.map((s) => [s.id, s]));
  const teamById = new Map(teams.map((t) => [t.id, t]));

  const regularByKey = new Map<string, SeasonStat>();
  for (const reg of seasonStats) {
    regularByKey.set(
      `${reg.seasonId}__${slugifyId(reg.playerName || reg.playerId)}__${reg.teamId}`,
      reg
    );
  }

  const cleanExplicit = playoffStats
    .filter((po) => !isLikelyRegularSeasonDuplicate(po, regularByKey))
    .map((po) => ({
      ...po,
      gp: po.gp ?? po.gs ?? null,
      gs: po.gs ?? po.gp ?? null,
    }));

  const explicitKeys = new Set(
    cleanExplicit.map(
      (st) => `${st.seasonId}__${slugifyId(st.playerName || st.playerId)}__${st.teamId}`
    )
  );

  // Group playoff box score lines by (seasonId, playerSlug, teamId)
  const groups = new Map<string, PlayerGameStat[]>();
  for (const row of playerGameStats) {
    const parentGame = gameById.get(row.gameId);
    const isPlayoff =
      row.gameType === 'playoff' ||
      parentGame?.gameType === 'playoff' ||
      Boolean(parentGame?.seriesId);
    if (!isPlayoff) continue;

    const pKey = slugifyId(row.playerName || row.playerId);
    const seasonId = parentGame?.seasonId || row.seasonId;
    const key = `${seasonId}__${pKey}__${row.teamId}`;
    if (explicitKeys.has(key)) continue;

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  const derived: SeasonStat[] = [];
  for (const [key, rows] of groups.entries()) {
    const first = rows[0];
    const parentGame = gameById.get(first.gameId);
    const seasonId = parentGame?.seasonId || first.seasonId;
    const season = seasonById.get(seasonId);
    const team = teamById.get(first.teamId);

    const gp = rows.length;
    const gs = gp;

    const minRows = rows.filter((r) => r.min != null);
    const orebRows = rows.filter((r) => r.oreb != null);
    const stlRows = rows.filter((r) => r.stl != null);
    const blkRows = rows.filter((r) => r.blk != null);
    const tovRows = rows.filter((r) => r.tov != null);

    const totalPts = rows.reduce((s, r) => s + (r.pts ?? 0), 0);
    const totalReb = rows.reduce((s, r) => s + (r.reb ?? 0), 0);
    const totalAst = rows.reduce((s, r) => s + (r.ast ?? 0), 0);
    const totalStl = stlRows.length > 0 ? stlRows.reduce((s, r) => s + (r.stl ?? 0), 0) : null;
    const totalBlk = blkRows.length > 0 ? blkRows.reduce((s, r) => s + (r.blk ?? 0), 0) : null;
    const totalTov = tovRows.length > 0 ? tovRows.reduce((s, r) => s + (r.tov ?? 0), 0) : null;

    const fgm = rows.reduce((s, r) => s + (r.fgm ?? 0), 0);
    const fga = rows.reduce((s, r) => s + (r.fga ?? 0), 0);
    const tpm = rows.reduce((s, r) => s + (r.tpm ?? 0), 0);
    const tpa = rows.reduce((s, r) => s + (r.tpa ?? 0), 0);
    const ftm = rows.reduce((s, r) => s + (r.ftm ?? 0), 0);
    const fta = rows.reduce((s, r) => s + (r.fta ?? 0), 0);

    derived.push({
      id: `derived-po-${key}`,
      seasonId,
      seasonLabel: season?.label || parentGame?.seasonLabel || seasonId,
      seasonNumber: season?.seasonNumber ?? 0,
      playerId: first.playerId,
      playerName: first.playerName || first.playerId,
      teamId: first.teamId,
      teamCode: team?.code || first.teamId.toUpperCase(),
      teamName: team?.name || first.teamId,
      gp,
      gs,
      mpg: minRows.length > 0 ? round1(minRows.reduce((s, r) => s + (r.min ?? 0), 0) / minRows.length) : null,
      ppg: round1(totalPts / gp),
      orpg:
        orebRows.length > 0
          ? round1(orebRows.reduce((s, r) => s + (r.oreb ?? 0), 0) / orebRows.length)
          : null,
      rpg: round1(totalReb / gp),
      apg: round1(totalAst / gp),
      spg: totalStl != null ? round1(totalStl / stlRows.length) : null,
      bpg: totalBlk != null ? round1(totalBlk / blkRows.length) : null,
      topg: totalTov != null ? round1(totalTov / tovRows.length) : null,
      fgPct: pct(fgm, fga),
      threePct: pct(tpm, tpa),
      ftPct: pct(ftm, fta),
      totalPts,
      totalReb,
      totalAst,
      totalStl,
      totalBlk,
      totalTov,
    });
  }

  return [...cleanExplicit, ...derived];
}
