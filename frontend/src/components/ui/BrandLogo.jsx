import React from 'react';

/** SODMAS brand mark: blue rounded tile, white tooth, green medical cross. */
const BrandLogo = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 128 128" className={className} aria-label="SODMAS logo" role="img">
    <defs>
      <linearGradient id="bl-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#2f7bff" /><stop offset="1" stopColor="#0a3aa8" />
      </linearGradient>
      <linearGradient id="bl-gl" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dbe8ff" />
      </linearGradient>
    </defs>
    <rect x="4" y="4" width="120" height="120" rx="30" fill="url(#bl-bg)" />
    <rect x="4" y="4" width="120" height="60" rx="30" fill="#fff" opacity=".08" />
    <path transform="translate(-1 -2)" fill="url(#bl-gl)" d="M42 30c-12 0-19 8.5-19 20 0 16 7 29 11 45 2 7 6 10 10 10 6 0 7-9 9-18 2-9 10-9 12 0 2 9 3 18 9 18 4 0 8-3 10-10 4-16 11-29 11-45 0-11.5-7-20-19-20-9.5 0-14 6-20 6s-10.5-6-14-6Z" />
    <path d="M46 48c4-3.5 8-3.5 12 0" fill="none" stroke="#2f7bff" strokeWidth="4" strokeLinecap="round" opacity=".7" />
    <path d="M82 54v18M73 63h18" stroke="#16a34a" strokeWidth="6" strokeLinecap="round" />
  </svg>
);

export default BrandLogo;
