import React from 'react';
import type { CloudProviderId } from '../../types/cloud';

export function CloudProviderIcon({
  provider,
  className = 'h-5 w-5',
}: {
  provider: CloudProviderId;
  className?: string;
}): React.ReactElement {
  switch (provider) {
    case 'google_drive':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path fill="#0F9D58" d="M8.5 3.5h7l5.5 9.5-3.5 6H7.5l-4-6.9L8.5 3.5z" opacity="0.18" />
          <path fill="#4285F4" d="M7.6 14.5H21l-3.4 5.5H4.2l3.4-5.5z" />
          <path fill="#FBBC05" d="M15.4 3.5H8.6l6.7 11.5h6.8L15.4 3.5z" />
          <path fill="#0F9D58" d="M8.6 3.5L2 14.9l3.4 5.1 6.7-11.5L8.6 3.5z" />
        </svg>
      );
    case 'onedrive':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#0364B8"
            d="M10.4 7.5a5.2 5.2 0 0 0-5.1 4.2A4 4 0 0 0 6 19.5h12.2a3.8 3.8 0 0 0 .5-7.6A5.3 5.3 0 0 0 10.4 7.5z"
          />
          <path
            fill="#28A8EA"
            d="M14.3 10.2a4.3 4.3 0 0 0-3.9 2.5A3.2 3.2 0 0 0 11 19h7.2a3.3 3.3 0 0 0 .4-6.6 4.2 4.2 0 0 0-4.3-2.2z"
          />
        </svg>
      );
    case 'wps_drive':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <rect x="2.5" y="3.5" width="19" height="17" rx="5" fill="#EA580C" />
          <path
            d="M6.5 8.5l2.8 7 2.7-5 2.7 5 2.8-7"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'dropbox':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path fill="#0061FF" d="M7.5 3.5L2 7l5.5 3.5L13 7 7.5 3.5zm9 0L11 7l5.5 3.5L22 7l-5.5-3.5zM2 14l5.5 3.5L13 14l-5.5-3.5L2 14zm14.5-3.5L11 14l5.5 3.5L22 14l-5.5-3.5zM7.5 18.8L12 16l4.5 2.8L12 21.5 7.5 18.8z" />
        </svg>
      );
    case 'supabase':
      return (
        <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
          <path
            fill="#10B981"
            d="M13.5 2.5L4.8 13.4c-.6.7-.1 1.8.9 1.8h6.1l-1.3 6.3 8.7-10.9c.6-.7.1-1.8-.9-1.8h-6.1l1.3-6.3z"
          />
        </svg>
      );
  }
}
