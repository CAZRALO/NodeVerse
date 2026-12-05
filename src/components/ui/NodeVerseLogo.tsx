import React from 'react';

export function NodeVerseLogo({ className = 'h-8 w-8' }: { className?: string }): React.ReactElement {
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 via-teal-500 to-emerald-500 text-white shadow-sm ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M7 16.5L12 7l5 9.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7.5 16.5h9" strokeLinecap="round" />
        <circle cx="12" cy="6.5" r="2.2" fill="currentColor" stroke="none" />
        <circle cx="6.5" cy="17" r="2.2" fill="currentColor" stroke="none" />
        <circle cx="17.5" cy="17" r="2.2" fill="currentColor" stroke="none" />
      </svg>
    </div>
  );
}
