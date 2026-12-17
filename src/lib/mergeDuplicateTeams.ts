import { buildTeamFromImport, resolveFranchiseBranding, slugifyId } from '../data/franchises';
import type { LeagueDataset, BatchWriteOp } from './firestoreService';
import type { Team } from '../types/league';

export interface DuplicateTeamMergePlan {
  canonicalTeam: Team;
  duplicates: Team[];
}

export function detectDuplicateTeamGroups(teams: Team[]): DuplicateTeamMergePlan[] {
  const groups = new Map<string, Team[]>();

  for (const team of teams) {
    const branding = resolveFranchiseBranding(team.name, team.code);
    const canonicalId = branding.matchedKnown ? slugifyId(branding.code) : team.id;
    const list = groups.get(canonicalId) ?? [];
    list.push(team);
    groups.set(canonicalId, list);
  }

  const plans: DuplicateTeamMergePlan[] = [];
  for (const [canonicalId, list] of groups.entries()) {
    if (list.length <= 1) continue;

    // Prefer existing canonical ID team or longest full name
    const sorted = [...list].sort((a, b) => {
      if (a.id === canonicalId) return -1;
      if (b.id === canonicalId) return 1;
      return b.name.length - a.name.length;
    });

    const primary = sorted[0];
    const branding = resolveFranchiseBranding(primary.name, primary.code);
    const canonicalBase = buildTeamFromImport(
      primary.name.length > 3 ? primary.name : branding.name,
      branding.matchedKnown ? branding.code : primary.code,
      primary.conference
    );

    // Preserve any uploaded logoUrl or custom colors
    const logoUrl = sorted.find((t) => t.logoUrl)?.logoUrl ?? null;
    const foundedYear = sorted.find((t) => t.foundedYear != null)?.foundedYear ?? null;

    const canonicalTeam: Team = {
      ...canonicalBase,
      id: canonicalId,
      conference: sorted.find((t) => t.conference)?.conference ?? canonicalBase.conference,
      logoUrl,
      foundedYear,
    };

    const duplicates = sorted.filter((t) => t.id !== canonicalId);
    if (duplicates.length > 0) {
      plans.push({ canonicalTeam, duplicates });
    }
  }

  return plans;
}

export function buildMergeTeamBatchOps(
  plans: DuplicateTeamMergePlan[],
  dataset: LeagueDataset
): BatchWriteOp[] {
  const ops: BatchWriteOp[] = [];
  const redirectMap = new Map<string, Team>();

  for (const plan of plans) {
    ops.push({ action: 'set', collection: 'teams', id: plan.canonicalTeam.id, data: { ...plan.canonicalTeam } });
    for (const dup of plan.duplicates) {
      redirectMap.set(dup.id, plan.canonicalTeam);
      ops.push({ action: 'delete', collection: 'teams', id: dup.id });
    }
  }

  if (redirectMap.size === 0) return ops;

  const mapTeam = (id?: string | null): Team | null => (id ? redirectMap.get(id) ?? null : null);

  // Players
  for (const p of dataset.players) {
    const target = mapTeam(p.currentTeamId);
    if (target) {
      ops.push({ action: 'set', collection: 'players', id: p.id, data: { ...p, currentTeamId: target.id } });
    }
  }

  // Career Averages
  for (const ca of dataset.careerAverages) {
    const target = mapTeam(ca.currentTeamId);
    if (target) {
      ops.push({
        action: 'set',
        collection: 'careerAverages',
        id: ca.id,
        data: { ...ca, currentTeamId: target.id, currentTeamName: target.name },
      });
    }
  }

  // Player Season Profiles
  for (const sp of dataset.playerSeasonProfiles) {
    const target = mapTeam(sp.teamId);
    if (target) {
      ops.push({
        action: 'set',
        collection: 'playerSeasonProfiles',
        id: sp.id,
        data: { ...sp, teamId: target.id, teamCode: target.code, teamName: target.name },
      });
    }
  }

  // Season Stats & Playoff Stats (re-key if needed and delete old doc ID)
  const existingRegIds = new Set(dataset.seasonStats.map((s) => s.id));
  for (const st of dataset.seasonStats) {
    const target = mapTeam(st.teamId);
    if (target) {
      const newId = `${st.seasonId}_${st.playerId}_${target.id}`;
      if (!existingRegIds.has(newId)) {
        ops.push({
          action: 'set',
          collection: 'seasonStats',
          id: newId,
          data: { ...st, id: newId, teamId: target.id, teamCode: target.code, teamName: target.name },
        });
        existingRegIds.add(newId);
      }
      if (newId !== st.id) {
        ops.push({ action: 'delete', collection: 'seasonStats', id: st.id });
      }
    }
  }

  const existingPoIds = new Set(dataset.playoffStats.map((s) => s.id));
  for (const st of dataset.playoffStats) {
    const target = mapTeam(st.teamId);
    if (target) {
      const newId = `${st.seasonId}_${st.playerId}_${target.id}`;
      if (!existingPoIds.has(newId)) {
        ops.push({
          action: 'set',
          collection: 'playoffStats',
          id: newId,
          data: { ...st, id: newId, teamId: target.id, teamCode: target.code, teamName: target.name },
        });
        existingPoIds.add(newId);
      }
      if (newId !== st.id) {
        ops.push({ action: 'delete', collection: 'playoffStats', id: st.id });
      }
    }
  }

  // Standings
  const existingStandings = new Set(dataset.standings.map((s) => s.id));
  for (const sd of dataset.standings) {
    const target = mapTeam(sd.teamId);
    if (target) {
      const newId = `${sd.seasonId}_${target.id}`;
      if (!existingStandings.has(newId)) {
        ops.push({
          action: 'set',
          collection: 'standings',
          id: newId,
          data: {
            ...sd,
            id: newId,
            teamId: target.id,
            teamName: target.name,
            code: target.code,
            conference: target.conference,
          },
        });
        existingStandings.add(newId);
      }
      if (newId !== sd.id) {
        ops.push({ action: 'delete', collection: 'standings', id: sd.id });
      }
    }
  }

  // Accolades
  for (const ac of dataset.accolades) {
    const target = mapTeam(ac.teamId);
    if (target) {
      ops.push({
        action: 'set',
        collection: 'accolades',
        id: ac.id,
        data: { ...ac, teamId: target.id, teamName: target.name },
      });
    }
  }

  // Playoff Series
  for (const ps of dataset.playoffSeries) {
    const h = mapTeam(ps.higherSeedTeamId);
    const l = mapTeam(ps.lowerSeedTeamId);
    const w = mapTeam(ps.winnerTeamId);
    if (h || l || w) {
      ops.push({
        action: 'set',
        collection: 'playoffSeries',
        id: ps.id,
        data: {
          ...ps,
          higherSeedTeamId: h ? h.id : ps.higherSeedTeamId,
          lowerSeedTeamId: l ? l.id : ps.lowerSeedTeamId,
          winnerTeamId: w ? w.id : ps.winnerTeamId,
        },
      });
    }
  }

  // Games
  for (const g of dataset.games) {
    const home = mapTeam(g.homeTeamId);
    const away = mapTeam(g.awayTeamId);
    const win = mapTeam(g.winnerTeamId);
    if (home || away || win) {
      ops.push({
        action: 'set',
        collection: 'games',
        id: g.id,
        data: {
          ...g,
          homeTeamId: home ? home.id : g.homeTeamId,
          awayTeamId: away ? away.id : g.awayTeamId,
          winnerTeamId: win ? win.id : g.winnerTeamId,
        },
      });
    }
  }

  // Player Game Stats
  for (const pgs of dataset.playerGameStats) {
    const t = mapTeam(pgs.teamId);
    const opp = mapTeam(pgs.opponentTeamId);
    if (t || opp) {
      ops.push({
        action: 'set',
        collection: 'playerGameStats',
        id: pgs.id,
        data: {
          ...pgs,
          teamId: t ? t.id : pgs.teamId,
          opponentTeamId: opp ? opp.id : pgs.opponentTeamId,
        },
      });
    }
  }

  // Transfers
  for (const tr of dataset.transfers) {
    const fromT = mapTeam(tr.fromTeamId);
    const toT = mapTeam(tr.toTeamId);
    if (fromT || toT) {
      ops.push({
        action: 'set',
        collection: 'transfers',
        id: tr.id,
        data: {
          ...tr,
          fromTeamId: fromT ? fromT.id : tr.fromTeamId,
          toTeamId: toT ? toT.id : tr.toTeamId,
        },
      });
    }
  }

  // Championships
  for (const ch of dataset.championships) {
    const champ = mapTeam(ch.championTeamId);
    const runner = mapTeam(ch.runnerUpTeamId);
    if (champ || runner) {
      ops.push({
        action: 'set',
        collection: 'championships',
        id: ch.id,
        data: {
          ...ch,
          championTeamId: champ ? champ.id : ch.championTeamId,
          championTeamName: champ ? champ.name : ch.championTeamName,
          runnerUpTeamId: runner ? runner.id : ch.runnerUpTeamId,
          runnerUpTeamName: runner ? runner.name : ch.runnerUpTeamName,
        },
      });
    }
  }

  // Media Assets (team logos linked to duplicate team IDs)
  const existingAssetIds = new Set(dataset.mediaAssets.map((m) => m.id));
  for (const ma of dataset.mediaAssets) {
    if (ma.kind === 'team_logo') {
      const target = mapTeam(ma.entityId);
      if (target) {
        const newId = `team_logo_${target.id}`;
        if (!existingAssetIds.has(newId)) {
          ops.push({
            action: 'set',
            collection: 'mediaAssets',
            id: newId,
            data: {
              ...ma,
              id: newId,
              entityId: target.id,
              updatedAt: new Date().toISOString(),
            },
          });
          existingAssetIds.add(newId);
        }
        if (newId !== ma.id) {
          ops.push({ action: 'delete', collection: 'mediaAssets', id: ma.id });
        }
      }
    }
  }

  return ops;
}

