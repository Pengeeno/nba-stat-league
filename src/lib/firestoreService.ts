import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  Accolade,
  CareerAverage,
  Championship,
  Game,
  ImportLog,
  MediaAsset,
  NbaCup,
  NbaCupGame,
  Player,
  PlayerGameStat,
  PlayerSeasonProfile,
  PlayoffSeries,
  Season,
  SeasonStat,
  Team,
  TeamStanding,
  Transfer,
} from '../types/league';

export interface LeagueDataset {
  seasons: Season[];
  teams: Team[];
  players: Player[];
  playerSeasonProfiles: PlayerSeasonProfile[];
  seasonStats: SeasonStat[];
  playoffStats: SeasonStat[];
  careerAverages: CareerAverage[];
  standings: TeamStanding[];
  accolades: Accolade[];
  playoffSeries: PlayoffSeries[];
  games: Game[];
  playerGameStats: PlayerGameStat[];
  transfers: Transfer[];
  championships: Championship[];
  nbaCups: NbaCup[];
  nbaCupGames: NbaCupGame[];
  mediaAssets: MediaAsset[];
}

async function fetchCollection<T>(colName: string, maxLimit = 1500, retried = false): Promise<T[]> {
  try {
    const q = query(collection(db, colName), limit(maxLimit));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (
      !retried &&
      (msg.includes('unavailable') || msg.includes('the client is offline'))
    ) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return fetchCollection<T>(colName, maxLimit, true);
    }
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function loadLeagueDataset(): Promise<LeagueDataset> {
  const [
    seasons,
    teams,
    players,
    playerSeasonProfiles,
    seasonStats,
    playoffStats,
    careerAverages,
    standings,
    accolades,
    playoffSeries,
    games,
    playerGameStats,
    transfers,
    championships,
    nbaCups,
    nbaCupGames,
    mediaAssets,
  ] = await Promise.all([
    fetchCollection<Season>('seasons', 100),
    fetchCollection<Team>('teams', 100),
    fetchCollection<Player>('players', 1000),
    fetchCollection<PlayerSeasonProfile>('playerSeasonProfiles', 2000),
    fetchCollection<SeasonStat>('seasonStats', 3000),
    fetchCollection<SeasonStat>('playoffStats', 2000),
    fetchCollection<CareerAverage>('careerAverages', 1000),
    fetchCollection<TeamStanding>('standings', 500),
    fetchCollection<Accolade>('accolades', 1500),
    fetchCollection<PlayoffSeries>('playoffSeries', 500),
    fetchCollection<Game>('games', 1500),
    fetchCollection<PlayerGameStat>('playerGameStats', 5000),
    fetchCollection<Transfer>('transfers', 1000),
    fetchCollection<Championship>('championships', 100),
    fetchCollection<NbaCup>('nbaCups', 100),
    fetchCollection<NbaCupGame>('nbaCupGames', 1000),
    fetchCollection<MediaAsset>('mediaAssets', 500),
  ]);

  return {
    seasons: [...seasons].sort((a, b) => a.seasonNumber - b.seasonNumber),
    teams: [...teams].sort((a, b) => a.name.localeCompare(b.name)),
    players: [...players].sort((a, b) => a.name.localeCompare(b.name)),
    playerSeasonProfiles,
    seasonStats,
    playoffStats,
    careerAverages,
    standings,
    accolades,
    playoffSeries,
    games: [...games].sort((a, b) => b.date.localeCompare(a.date)),
    playerGameStats,
    transfers: [...transfers].sort((a, b) => b.date.localeCompare(a.date)),
    championships: [...championships].sort((a, b) => (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0)),
    nbaCups: [...nbaCups].sort((a, b) => (a.seasonNumber ?? 0) - (b.seasonNumber ?? 0)),
    nbaCupGames,
    mediaAssets,
  };
}

export async function saveDocument<T extends { id: string }>(colName: string, record: T): Promise<void> {
  const path = `${colName}/${record.id}`;
  try {
    await setDoc(doc(db, colName, record.id), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeDocument(colName: string, id: string): Promise<void> {
  const path = `${colName}/${id}`;
  try {
    await deleteDoc(doc(db, colName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface BatchWriteOp {
  action?: 'set' | 'delete';
  collection: string;
  id: string;
  data?: Record<string, unknown>;
}

export async function commitBatchOperations(ops: BatchWriteOp[], onProgress?: (done: number, total: number) => void): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      const ref = doc(db, op.collection, op.id);
      if (op.action === 'delete') {
        batch.delete(ref);
      } else if (op.data) {
        batch.set(ref, op.data);
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, chunk[0]?.collection ?? 'batch');
    }
    onProgress?.(Math.min(i + chunk.length, ops.length), ops.length);
  }
}

export async function fetchImportLogs(): Promise<ImportLog[]> {
  const logs = await fetchCollection<ImportLog>('importLogs', 50);
  return logs.sort((a, b) => b.importedAt.localeCompare(a.importedAt));
}

export async function logImportEvent(log: ImportLog): Promise<void> {
  await saveDocument('importLogs', log);
}
