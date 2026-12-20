import React, { useId } from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({ size = 32, className = '' }) => {
  const gradientId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Mercado em Dia"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1F6E43" />
          <stop offset="100%" stopColor="#004526" />
        </linearGradient>
      </defs>

      <rect width="64" height="64" rx="16" fill={`url(#${gradientId})`} />

      {/* Basket handles */}
      <path
        d="M20 30L26.5 17.5"
        stroke="#FAF9F5"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M40 30L33.5 17.5"
        stroke="#FAF9F5"
        strokeWidth="3.8"
        strokeLinecap="round"
      />

      {/* Basket rim */}
      <rect x="11" y="29" width="38" height="6" rx="3" fill="#FAF9F5" />

      {/* Basket body */}
      <path
        d="M14.5 35H45.5L42.3 50.2A3.6 3.6 0 0 1 38.8 53H21.2A3.6 3.6 0 0 1 17.7 50.2L14.5 35Z"
        fill="#FAF9F5"
      />

      {/* Basket cutouts */}
      <rect x="22" y="39.5" width="3.2" height="9" rx="1.6" fill="#0F5333" />
      <rect x="28.4" y="39.5" width="3.2" height="9" rx="1.6" fill="#0F5333" />
      <rect x="34.8" y="39.5" width="3.2" height="9" rx="1.6" fill="#0F5333" />

      {/* "Em dia" check badge */}
      <circle cx="47" cy="17.5" r="10.5" fill="#E06D3B" stroke="#105232" strokeWidth="2.5" />
      <path
        d="M42.3 17.8L45.5 21L51.8 14.3"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
