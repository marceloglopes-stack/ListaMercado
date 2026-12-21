import React from 'react';
import { AppIcon } from './AppIcon';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <span
      role="status"
      aria-live="polite"
      title="Modo off-line — dados salvos localmente"
      className="inline-flex items-center gap-1 rounded-full bg-warning/10 border border-warning/25 text-warning px-2 py-0.5 font-label text-label-sm whitespace-nowrap shrink-0"
    >
      <AppIcon name="wifi_off" size={12} />
      <span>Off-line</span>
      <span className="hidden lg:inline opacity-80">· local</span>
    </span>
  );
};
