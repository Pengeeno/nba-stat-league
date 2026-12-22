export function fmtStat(val: number | null | undefined, decimals = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return val.toFixed(decimals);
}

export function fmtInt(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return Math.round(val).toString();
}

export function fmtPct(val: number | null | undefined, decimals = 1): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return `${val.toFixed(decimals)}%`;
}

export function fmtWinPct(val: number | null | undefined, wins?: number | null, losses?: number | null): string {
  let pct = val;
  if ((pct === null || pct === undefined || Number.isNaN(pct)) && wins != null && losses != null && wins + losses > 0) {
    pct = wins / (wins + losses);
  }
  if (pct === null || pct === undefined || Number.isNaN(pct)) return '—';
  const normalized = pct > 1 ? pct / 100 : pct;
  return normalized.toFixed(3).replace(/^0/, '');
}

export function fmtDiff(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1);
}

export function calcAstToRatio(apg: number | null | undefined, topg: number | null | undefined): number | null {
  if (apg == null || topg == null || Number.isNaN(apg) || Number.isNaN(topg)) return null;
  if (topg <= 0) return null;
  return apg / topg;
}

export function fmtAstToRatio(apg: number | null | undefined, topg: number | null | undefined): string {
  const ratio = calcAstToRatio(apg, topg);
  if (ratio === null) return '—';
  return ratio.toFixed(2);
}

export function parseOptionalNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const cleaned = String(raw).replace(/[%,$\s]/g, '').trim();
  if (!cleaned || cleaned === '-' || cleaned === '—' || cleaned.toLowerCase() === 'n/a') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function parsePercentageCell(raw: unknown, formattedText?: string, numFmt?: string): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const strRaw = String(raw).trim();
  if (!strRaw || strRaw === '-' || strRaw === '—') return null;

  if (strRaw.endsWith('%') || (formattedText && formattedText.includes('%')) || (numFmt && numFmt.includes('%'))) {
    const num = parseOptionalNumber(raw);
    if (num === null) return null;
    // Excel stores 48.5% as 0.485 internally when formatted as %
    if (typeof raw === 'number' && Math.abs(num) <= 1.0 && !strRaw.endsWith('%')) {
      return Number((num * 100).toFixed(2));
    }
    return Number(num.toFixed(2));
  }

  const num = parseOptionalNumber(raw);
  if (num === null) return null;
  if (num > 0 && num <= 1) {
    return Number((num * 100).toFixed(2));
  }
  return Number(num.toFixed(2));
}

export function cleanOptionalString(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s || s === '-' || s === '—' || s.toLowerCase() === 'n/a') return null;
  return s;
}

export function isAllRookieAward(award: string): boolean {
  const norm = award.toLowerCase();
  return norm.includes('all-rookie') || norm.includes('all rookie');
}

export function classifyAwardCategory(award: string): string {
  const norm = award.toLowerCase();
  if (norm.includes('finals mvp')) return 'Finals MVP';
  if (norm.includes('mvp')) return 'MVP';
  if (norm.includes('defensive player') || norm.includes('dpoy')) return 'Defensive Player of the Year';
  if (norm.includes('clutch') || norm.includes('cpoy')) return 'Clutch Player of the Year';
  if (norm.includes('rookie of the year') || norm.includes('roy')) return 'Rookie of the Year';
  if (norm.includes('sixth man') || norm.includes('6moy')) return 'Sixth Man of the Year';
  if (norm.includes('most improved') || norm.includes('mip')) return 'Most Improved Player';
  if (norm.includes('all-star') || norm.includes('all star')) return 'All-Star';
  if (norm.includes('all-nba') || norm.includes('all nba')) {
    if (norm.includes('1st') || norm.includes('first')) return 'All-NBA First Team';
    if (norm.includes('2nd') || norm.includes('second')) return 'All-NBA Second Team';
    if (norm.includes('3rd') || norm.includes('third')) return 'All-NBA Third Team';
    return 'All-NBA Team';
  }
  if (norm.includes('all-defensive') || norm.includes('all defensive')) {
    if (norm.includes('1st') || norm.includes('first')) return 'All-Defensive First Team';
    if (norm.includes('2nd') || norm.includes('second')) return 'All-Defensive Second Team';
    return 'All-Defensive Team';
  }
  if (norm.includes('champion') || norm.includes('title')) return 'NBA Champion';
  return award.trim();
}
