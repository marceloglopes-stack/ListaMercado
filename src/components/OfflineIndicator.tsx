import React from 'react';
import { AppIcon } from './AppIcon';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-40 inline-flex items-center gap-2 rounded-full bg-warning text-on-warning px-4 py-2 font-label text-label-md shadow-lg whitespace-nowrap pointer-events-none"
    >
      <AppIcon name="wifi_off" size={15} />
      <span>Modo off-line — dados salvos localmente</span>
    </div>
  );
};
