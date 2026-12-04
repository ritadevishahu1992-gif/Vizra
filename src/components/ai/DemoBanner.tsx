import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ChevronRight, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface DemoBannerProps {
  onOpenSettings?: () => void;
}

export const DemoBanner: React.FC<DemoBannerProps> = ({ onOpenSettings }) => {
  const { user } = useAuth();
  const [dismissed, setDismissed] = useState(false);

  if (user || dismissed) return null;

  return (
    <div className="bg-neutral-950 border-b border-neutral-900 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] select-none text-neutral-400">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
        <span className="w-1.5 h-1.5 rounded-full bg-[#eb3b2d] shrink-0" />
        <span className="font-semibold text-neutral-200">Omnia 1.0 Demo Preview:</span>
        <span>
          Workspace preview mode. Sign in with a verified VIZRA account for live AI models and 60 free monthly credits.
        </span>
      </div>

      <div className="flex items-center gap-3">
        <Link
          to="/auth/login"
          className="text-[#eb3b2d] hover:text-white flex items-center gap-1 font-semibold transition-colors whitespace-nowrap"
        >
          <LogIn size={12} />
          <span>Sign In</span>
        </Link>
        {onOpenSettings && (
          <button
            onClick={onOpenSettings}
            className="text-neutral-400 hover:text-white flex items-center gap-1 cursor-pointer font-medium"
          >
            <span>Settings</span>
            <ChevronRight size={12} />
          </button>
        )}
        <button
          onClick={() => setDismissed(true)}
          className="p-0.5 text-neutral-500 hover:text-neutral-300 transition-colors cursor-pointer"
          title="Dismiss banner"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
};
