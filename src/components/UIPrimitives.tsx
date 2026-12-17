import React from 'react';
import { Database, Lock } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  showAdminShortcut?: boolean;
}> = ({ title, description, actionLabel, onAction, showAdminShortcut = true }) => {
  const { navigate } = useLeague();

  return (
    <div className="bg-[#12151C] border border-white/10 rounded-xl p-8 text-center max-w-xl mx-auto my-6">
      <div className="w-10 h-10 rounded-lg bg-[#1A1E28] border border-white/10 flex items-center justify-center mx-auto mb-4 text-slate-400">
        <Database className="w-5 h-5" />
      </div>
      <h3 className="text-base font-semibold text-slate-100">{title}</h3>
      <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">{description}</p>
      <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-orange-600 hover:bg-orange-500 text-white transition-colors whitespace-nowrap shrink-0"
          >
            {actionLabel}
          </button>
        )}
        {showAdminShortcut && (
          <button
            type="button"
            onClick={() => navigate({ page: 'admin' })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#1A1E28] hover:bg-[#232836] text-slate-200 border border-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <Lock className="w-3.5 h-3.5" />
            Open Admin Dashboard
          </button>
        )}
      </div>
    </div>
  );
};

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 6 }) => (
  <div className="bg-[#12151C] border border-white/10 rounded-xl overflow-hidden">
    <div className="h-10 bg-[#161A23] border-b border-white/10" />
    <div className="divide-y divide-white/5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-11 px-4 flex items-center gap-4 animate-pulse">
          <div className="h-3 w-6 bg-white/10 rounded" />
          <div className="h-6 w-6 bg-white/10 rounded-md" />
          <div className="h-3 w-40 bg-white/10 rounded" />
          <div className="ml-auto h-3 w-16 bg-white/10 rounded" />
        </div>
      ))}
    </div>
  </div>
);
