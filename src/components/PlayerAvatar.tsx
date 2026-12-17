import React, { useState } from 'react';
import { useLeague } from '../context/LeagueContext';
import type { Player, Team } from '../types/league';

interface PlayerAvatarProps {
  player?: Player | null;
  name?: string;
  team?: Team | null;
  jerseyNumber?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-xs',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  player,
  name,
  team,
  jerseyNumber,
  size = 'md',
}) => {
  const { mediaByEntityId } = useLeague();
  const [imgFailed, setImgFailed] = useState(false);

  const customAsset = player ? mediaByEntityId.get(player.id) : undefined;
  const src = customAsset?.dataUrl || player?.portraitUrl || null;
  const displayName = player?.name || name || 'Player';
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
  const primary = team?.primaryColor || '#334155';
  const jersey = jerseyNumber ?? player?.jerseyNumber;

  if (src && !imgFailed) {
    return (
      <div
        className={`${SIZE_MAP[size]} rounded-xl bg-[#161922] border border-white/10 overflow-hidden shrink-0`}
      >
        <img
          src={src}
          alt={displayName}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_MAP[size]} rounded-xl border border-white/10 bg-[#151821] flex flex-col items-center justify-center shrink-0 select-none relative overflow-hidden`}
      style={{
        backgroundImage: `radial-gradient(circle at top right, ${primary}38, transparent 70%)`,
      }}
    >
      <span className="font-display font-bold tracking-wide text-slate-200 leading-none">
        {initials || '?'}
      </span>
      {jersey && size !== 'sm' && (
        <span className="text-[10px] font-mono-num text-slate-400 leading-none mt-0.5">
          #{jersey}
        </span>
      )}
    </div>
  );
};
