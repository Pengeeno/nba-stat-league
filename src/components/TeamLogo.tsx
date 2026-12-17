import React, { useEffect, useState } from 'react';
import { useLeague } from '../context/LeagueContext';
import { resolveFranchiseBranding } from '../data/franchises';
import { FranchiseCrestSvg } from './FranchiseCrestSvg';
import type { Team } from '../types/league';

interface TeamLogoProps {
  team?: Team | null;
  code?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  xs: 'w-5 h-5 text-[9px]',
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-16 h-16 text-lg',
};

const OFFICIAL_SHEET_LOGO_CODES = new Set([
  'ATL', 'BOS', 'BKN', 'CHA', 'CHI', 'CLE',
  'DAL', 'DEN', 'DET', 'GSW', 'HOU', 'IND',
  'LAC', 'LAL', 'MEM', 'MIA', 'MIL', 'MIN',
  'NOP', 'NYK', 'OKC', 'ORL', 'PHI', 'PHX',
  'POR', 'SAC', 'SAS', 'TOR', 'UTA', 'WAS',
]);

export const TeamLogo: React.FC<TeamLogoProps> = ({ team, code, size = 'md' }) => {
  const { mediaByEntityId } = useLeague();
  const [imgFailed, setImgFailed] = useState(false);

  const customAsset = team ? mediaByEntityId.get(team.id) : undefined;
  const branding = resolveFranchiseBranding(team?.name || code || '', team?.code || code);
  const canonicalCode = branding.matchedKnown
    ? branding.code
    : (team?.code || code || 'TM').slice(0, 3).toUpperCase();

  const sheetLogoUrl = OFFICIAL_SHEET_LOGO_CODES.has(canonicalCode)
    ? `/assets/logos/${canonicalCode.toLowerCase()}.png`
    : null;

  const customSrc = customAsset?.dataUrl || team?.logoUrl || null;
  const src = customSrc || sheetLogoUrl;
  const isSheetLogo = (!customSrc && Boolean(sheetLogoUrl)) || Boolean(src?.startsWith('/assets/logos/'));
  const displayCode = (team?.code || code || canonicalCode).slice(0, 3).toUpperCase();

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  if (src && !imgFailed) {
    return (
      <div
        className={`${SIZE_MAP[size]} rounded-lg ${
          isSheetLogo ? 'bg-white border border-white/15' : 'bg-[#161922] border border-white/10'
        } overflow-hidden flex items-center justify-center shrink-0`}
        title={team?.name || branding.name || displayCode}
      >
        <img
          src={src}
          alt={team?.name || branding.name || displayCode}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-contain ${isSheetLogo ? 'p-[1px]' : 'p-0.5'}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_MAP[size]} rounded-lg bg-[#12151C] border border-white/10 flex items-center justify-center shrink-0 select-none overflow-hidden p-0.5`}
      title={team?.name || branding.name || displayCode}
    >
      <FranchiseCrestSvg
        name={team?.name}
        code={team?.code || code}
        primaryColor={team?.primaryColor}
        secondaryColor={team?.secondaryColor}
        className="w-full h-full"
      />
    </div>
  );
};


