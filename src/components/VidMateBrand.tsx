import React from 'react';
import { Home, Radio, Plus, MessageSquare, User, Users } from 'lucide-react';
import { GiftArtId, ScreenId } from '../types';

export const VerifiedBadge: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={`${className} shrink-0 inline-block`} aria-label="Verified">
    <circle cx="12" cy="12" r="10" fill="#1D9BF0" />
    <path
      d="M8.5 12.2l2.3 2.3 4.8-5.1"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SilkBackdrop: React.FC<{ variant?: 'splash' | 'auth' | 'banner' }> = ({
  variant = 'splash',
}) => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
    <div className="absolute inset-0 bg-[#050102]" />
    <svg
      viewBox="0 0 400 840"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full opacity-95"
    >
      <defs>
        <radialGradient id="vmCenterGlow" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#9e0713" stopOpacity="0.62" />
          <stop offset="55%" stopColor="#420208" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#050102" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="vmSilk1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ff2436" stopOpacity="0.7" />
          <stop offset="50%" stopColor="#b00512" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#140104" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="vmSilk2" x1="100%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ff4657" stopOpacity="0.58" />
          <stop offset="45%" stopColor="#7a020c" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#080102" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="400" height="840" fill="url(#vmCenterGlow)" />

      {variant !== 'banner' ? (
        <>
          <path
            d="M -60 120 C 90 10, 260 220, 440 40 L 440 240 C 260 360, 100 180, -60 320 Z"
            fill="url(#vmSilk1)"
          />
          <path
            d="M 450 180 C 270 300, 120 140, -50 380 L -50 510 C 140 310, 290 430, 450 310 Z"
            fill="url(#vmSilk2)"
          />
          <path
            d="M -40 540 C 120 430, 260 660, 440 500 L 440 670 C 250 790, 100 580, -40 720 Z"
            fill="url(#vmSilk1)"
            opacity="0.7"
          />
          <path
            d="M -20 260 Q 200 110 420 240"
            fill="none"
            stroke="#ff3a4c"
            strokeWidth="2.5"
            strokeOpacity="0.55"
          />
          <path
            d="M -20 580 Q 210 440 420 570"
            fill="none"
            stroke="#ff2436"
            strokeWidth="2"
            strokeOpacity="0.45"
          />
        </>
      ) : (
        <>
          <path
            d="M -20 60 C 120 10, 260 150, 420 30 L 420 140 C 260 220, 120 90, -20 170 Z"
            fill="url(#vmSilk1)"
          />
          <path
            d="M -20 120 Q 200 40 420 110"
            fill="none"
            stroke="#ff3a4c"
            strokeWidth="2"
            strokeOpacity="0.65"
          />
        </>
      )}
    </svg>
  </div>
);

export const VidMateLogo: React.FC<{
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLiveBadge?: boolean;
}> = ({ size = 'lg', showLiveBadge = true }) => {
  const scaleMap = {
    xs: 'scale-[0.58]',
    sm: 'scale-[0.72]',
    md: 'scale-[0.86]',
    lg: 'scale-100',
  };

  return (
    <div className={`inline-flex flex-col items-center select-none ${scaleMap[size]} origin-center`}>
      {/* Crown + 3D Silver V + Red Play Triangle + Orbital Swoosh */}
      <div className="relative w-32 h-28 flex items-center justify-center">
        <svg viewBox="0 0 180 156" className="w-full h-full drop-shadow-[0_0_22px_rgba(229,9,20,0.68)]">
          <defs>
            <linearGradient id="vmGoldCrown" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFF0A8" />
              <stop offset="38%" stopColor="#F8C23A" />
              <stop offset="72%" stopColor="#D68810" />
              <stop offset="100%" stopColor="#8C4F00" />
            </linearGradient>
            <linearGradient id="vmSilverLeft" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="45%" stopColor="#CFD5DF" />
              <stop offset="100%" stopColor="#5E6673" />
            </linearGradient>
            <linearGradient id="vmSilverRight" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="50%" stopColor="#AEB6C4" />
              <stop offset="100%" stopColor="#434A54" />
            </linearGradient>
            <linearGradient id="vmRedPlay" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FF5263" />
              <stop offset="50%" stopColor="#E50914" />
              <stop offset="100%" stopColor="#7C0209" />
            </linearGradient>
            <linearGradient id="vmSwoosh" x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="#FF6B78" stopOpacity="0" />
              <stop offset="35%" stopColor="#FF2032" />
              <stop offset="70%" stopColor="#FFD27D" />
              <stop offset="100%" stopColor="#FF2032" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Royal Gold Crown */}
          <g transform="translate(46, 4)">
            <path
              d="M 10 34 L 2 12 L 24 22 L 44 4 L 64 22 L 86 12 L 78 34 Z"
              fill="url(#vmGoldCrown)"
              stroke="#FFE79E"
              strokeWidth="1.2"
            />
            <rect x="11" y="34" width="66" height="6" rx="2.5" fill="url(#vmGoldCrown)" stroke="#FFE79E" strokeWidth="0.9" />
            <circle cx="2" cy="11" r="3" fill="#FFD966" />
            <circle cx="44" cy="3" r="3.6" fill="#FFE680" />
            <circle cx="86" cy="11" r="3" fill="#FFD966" />
            <circle cx="44" cy="23" r="3.5" fill="#E50914" stroke="#FFE79E" strokeWidth="0.9" />
            <circle cx="26" cy="27" r="2.2" fill="#10B981" />
            <circle cx="62" cy="27" r="2.2" fill="#10B981" />
          </g>

          {/* Red Glowing Back Aura */}
          <ellipse cx="90" cy="92" rx="46" ry="38" fill="#E50914" opacity="0.24" />

          {/* Metallic 3D V */}
          <path
            d="M 38 48 L 66 48 L 90 108 L 78 134 L 38 48 Z"
            fill="url(#vmSilverLeft)"
            stroke="#FFFFFF"
            strokeOpacity="0.55"
            strokeWidth="1"
          />
          <path
            d="M 142 48 L 114 48 L 90 108 L 78 134 L 100 134 L 142 48 Z"
            fill="url(#vmSilverRight)"
            stroke="#FFFFFF"
            strokeOpacity="0.45"
            strokeWidth="1"
          />

          {/* Red Play Triangle inside V */}
          <path
            d="M 76 58 L 112 76 L 76 94 Z"
            fill="url(#vmRedPlay)"
            stroke="#FFB5BC"
            strokeWidth="1.2"
          />

          {/* Orbital Neon Crimson Swoosh */}
          <path
            d="M 24 98 C 44 128, 138 118, 156 64 C 148 92, 92 134, 24 98 Z"
            fill="url(#vmSwoosh)"
          />
          <path
            d="M 22 95 C 48 124, 135 112, 155 62"
            fill="none"
            stroke="#FF5262"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* VidMate Wordmark */}
      <div className="font-display font-extrabold tracking-tight text-[30px] leading-none -mt-2 flex items-baseline drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
        <span className="bg-gradient-to-b from-white via-[#E5E7EB] to-[#8E95A3] bg-clip-text text-transparent">
          Vid
        </span>
        <span className="bg-gradient-to-b from-[#FF5967] via-[#E50914] to-[#98030B] bg-clip-text text-transparent drop-shadow-[0_0_12px_rgba(229,9,20,0.65)]">
          Mate
        </span>
      </div>

      {/* ((•)) LIVE Capsule */}
      {showLiveBadge && (
        <div className="mt-1.5 inline-flex items-center gap-1.5 px-3.5 py-0.5 rounded-full vm-gloss-red border border-white/75 shadow-[0_0_18px_rgba(255,30,45,0.7)]">
          <svg viewBox="0 0 24 16" className="w-4 h-3 text-white">
            <circle cx="12" cy="8" r="2.1" fill="currentColor" />
            <path d="M8.5 4.8a4.6 4.6 0 0 0 0 6.4M15.5 4.8a4.6 4.6 0 0 1 0 6.4" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" />
            <path d="M5.5 2.5a8 8 0 0 0 0 11M18.5 2.5a8 8 0 0 1 0 11" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          </svg>
          <span className="font-display font-extrabold text-[11px] tracking-[0.14em] text-white">
            LIVE
          </span>
        </div>
      )}
    </div>
  );
};

export const AppIconBadge: React.FC = () => (
  <div className="relative w-44 h-44 rounded-[34px] p-[2px] bg-gradient-to-br from-[#FF5967] via-[#F5B82E] to-[#98030B] shadow-[0_0_38px_rgba(229,9,20,0.45)] flex items-center justify-center">
    <div className="relative w-full h-full rounded-[32px] bg-[#090204] overflow-hidden flex items-center justify-center">
      <SilkBackdrop variant="banner" />
      <div className="relative z-10 -mt-1">
        <VidMateLogo size="sm" showLiveBadge />
      </div>
    </div>
  </div>
);

export const PhoenixWingsCover: React.FC<{
  variant?: 'crimson' | 'gold' | 'violet' | 'silver' | 'neon';
}> = ({ variant = 'crimson' }) => {
  const palette = {
    crimson: {
      center: '#FF1F32',
      mid: '#7A020C',
      f1: '#FF3D4E',
      f2: '#B80412',
      f3: '#260104',
      stroke: '#FF7480',
      spark: '#FFD166',
    },
    gold: {
      center: '#F5B82E',
      mid: '#6E4203',
      f1: '#FFE07D',
      f2: '#B46908',
      f3: '#1F1100',
      stroke: '#FFF0A8',
      spark: '#FFE680',
    },
    violet: {
      center: '#A855F7',
      mid: '#4C1D95',
      f1: '#D946EF',
      f2: '#7E22CE',
      f3: '#1B042E',
      stroke: '#F0ABFC',
      spark: '#E879F9',
    },
    silver: {
      center: '#E5E7EB',
      mid: '#4B5563',
      f1: '#FFFFFF',
      f2: '#9CA3AF',
      f3: '#1F242D',
      stroke: '#FF4B5C',
      spark: '#FFFFFF',
    },
    neon: {
      center: '#EC4899',
      mid: '#581C87',
      f1: '#FF2E63',
      f2: '#9333EA',
      f3: '#090218',
      stroke: '#38BDF8',
      spark: '#F472B6',
    },
  }[variant];

  return (
    <svg
      viewBox="0 0 400 220"
      className="w-full h-full pointer-events-none select-none"
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <radialGradient id={`wingCenter-${variant}`} cx="50%" cy="60%" r="55%">
          <stop offset="0%" stopColor={palette.center} stopOpacity="0.58" />
          <stop offset="55%" stopColor={palette.mid} stopOpacity="0.28" />
          <stop offset="100%" stopColor="#050102" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`wingFeatherL-${variant}`} x1="100%" y1="60%" x2="0%" y2="0%">
          <stop offset="0%" stopColor={palette.f1} />
          <stop offset="50%" stopColor={palette.f2} />
          <stop offset="100%" stopColor={palette.f3} stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id={`wingFeatherR-${variant}`} x1="0%" y1="60%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={palette.f1} />
          <stop offset="50%" stopColor={palette.f2} />
          <stop offset="100%" stopColor={palette.f3} stopOpacity="0.22" />
        </linearGradient>
      </defs>

      <rect width="400" height="220" fill={`url(#wingCenter-${variant})`} />

      {/* Left Wing */}
      <g opacity="0.92">
        <path d="M 162 128 C 110 92, 62 34, 24 22 C 44 58, 92 98, 154 132 Z" fill={`url(#wingFeatherL-${variant})`} />
        <path d="M 160 132 C 98 106, 48 64, 12 58 C 40 88, 94 118, 152 138 Z" fill={`url(#wingFeatherL-${variant})`} />
        <path d="M 158 138 C 96 126, 48 102, 18 98 C 48 122, 96 138, 150 144 Z" fill={`url(#wingFeatherL-${variant})`} />
        <path d="M 162 144 C 112 146, 68 138, 42 138 C 72 156, 118 158, 156 150 Z" fill={`url(#wingFeatherL-${variant})`} />
        <path d="M 164 126 C 122 86, 86 44, 52 18" stroke={palette.stroke} strokeWidth="1.2" fill="none" opacity="0.7" />
      </g>

      {/* Right Wing */}
      <g opacity="0.92">
        <path d="M 238 128 C 290 92, 338 34, 376 22 C 356 58, 308 98, 246 132 Z" fill={`url(#wingFeatherR-${variant})`} />
        <path d="M 240 132 C 302 106, 352 64, 388 58 C 360 88, 306 118, 248 138 Z" fill={`url(#wingFeatherR-${variant})`} />
        <path d="M 242 138 C 304 126, 352 102, 382 98 C 352 122, 304 138, 250 144 Z" fill={`url(#wingFeatherR-${variant})`} />
        <path d="M 238 144 C 288 146, 332 138, 358 138 C 328 156, 282 158, 244 150 Z" fill={`url(#wingFeatherR-${variant})`} />
        <path d="M 236 126 C 278 86, 314 44, 348 18" stroke={palette.stroke} strokeWidth="1.2" fill="none" opacity="0.7" />
      </g>

      {/* Sparks */}
      <circle cx="64" cy="48" r="1.5" fill={palette.spark} opacity="0.75" />
      <circle cx="336" cy="48" r="1.5" fill={palette.spark} opacity="0.75" />
      <circle cx="118" cy="36" r="1.2" fill={palette.f1} opacity="0.85" />
      <circle cx="282" cy="36" r="1.2" fill={palette.f1} opacity="0.85" />
    </svg>
  );
};

export const CrownIcon: React.FC<{ className?: string }> = ({ className = 'w-12 h-8' }) => (
  <svg viewBox="0 0 96 64" className={`${className} drop-shadow-[0_0_12px_rgba(245,184,46,0.75)]`}>
    <defs>
      <linearGradient id="crownG" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFF3B0" />
        <stop offset="45%" stopColor="#F5B82E" />
        <stop offset="100%" stopColor="#9C5704" />
      </linearGradient>
    </defs>
    <path
      d="M 14 48 L 6 18 L 28 32 L 48 10 L 68 32 L 90 18 L 82 48 Z"
      fill="url(#crownG)"
      stroke="#FFE89E"
      strokeWidth="1.5"
    />
    <rect x="14" y="48" width="68" height="8" rx="3" fill="url(#crownG)" stroke="#FFE89E" strokeWidth="1.2" />
    <circle cx="6" cy="17" r="4" fill="#FFE680" />
    <circle cx="48" cy="9" r="4.5" fill="#FFF0A8" />
    <circle cx="90" cy="17" r="4" fill="#FFE680" />
    <circle cx="48" cy="33" r="4.5" fill="#E50914" stroke="#FFE89E" strokeWidth="1.2" />
    <circle cx="28" cy="38" r="3" fill="#10B981" />
    <circle cx="68" cy="38" r="3" fill="#10B981" />
  </svg>
);

export const CoinIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 32 32" className={`${className} shrink-0`}>
    <defs>
      <radialGradient id="coinGold" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#FFF5B8" />
        <stop offset="45%" stopColor="#F8C23A" />
        <stop offset="100%" stopColor="#B86B00" />
      </radialGradient>
    </defs>
    <circle cx="16" cy="16" r="14" fill="url(#coinGold)" stroke="#FFE89E" strokeWidth="1.5" />
    <circle cx="16" cy="16" r="10.5" fill="none" stroke="#9E5700" strokeWidth="1" opacity="0.5" />
    <text
      x="16"
      y="20.5"
      textAnchor="middle"
      fill="#7A3E00"
      fontWeight="900"
      fontSize="13"
      fontFamily="Outfit, sans-serif"
    >
      $
    </text>
  </svg>
);

export const CoinStackIcon: React.FC<{ className?: string }> = ({ className = 'w-14 h-12' }) => (
  <svg viewBox="0 0 80 64" className={`${className} drop-shadow-[0_4px_12px_rgba(245,184,46,0.45)]`}>
    <defs>
      <linearGradient id="cSide" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#B46804" />
        <stop offset="50%" stopColor="#F8C23A" />
        <stop offset="100%" stopColor="#8A4B00" />
      </linearGradient>
      <linearGradient id="cTop" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFF4B5" />
        <stop offset="100%" stopColor="#E69A15" />
      </linearGradient>
    </defs>
    {/* Left Stack */}
    {[48, 41, 34, 27, 20].map((y, idx) => (
      <g key={`l-${idx}`}>
        <ellipse cx="26" cy={y + 4} rx="16" ry="5.5" fill="url(#cSide)" />
        <ellipse cx="26" cy={y} rx="16" ry="5.5" fill="url(#cTop)" stroke="#FFF0A8" strokeWidth="0.7" />
      </g>
    ))}
    {/* Right Higher Stack */}
    {[52, 45, 38, 31, 24, 17, 10].map((y, idx) => (
      <g key={`r-${idx}`}>
        <ellipse cx="52" cy={y + 4} rx="16" ry="5.5" fill="url(#cSide)" />
        <ellipse cx="52" cy={y} rx="16" ry="5.5" fill="url(#cTop)" stroke="#FFF0A8" strokeWidth="0.7" />
      </g>
    ))}
  </svg>
);

export const GiftArtwork: React.FC<{ id: GiftArtId; className?: string }> = ({
  id,
  className = 'w-12 h-12',
}) => {
  switch (id) {
    case 'rose':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <path d="M32 34 L32 58" stroke="#16A34A" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 46 Q20 40 16 46 Q24 52 32 48" fill="#22C55E" />
          <path d="M32 42 Q44 36 48 42 Q40 48 32 44" fill="#16A34A" />
          <circle cx="32" cy="23" r="14" fill="#B91C1C" />
          <path d="M20 22 C20 11, 44 11, 44 22 C44 33, 20 33, 20 22 Z" fill="#EF4444" />
          <path d="M24 20 C24 14, 40 14, 40 20 C40 26, 24 26, 24 20 Z" fill="#FF5A67" />
          <circle cx="32" cy="19" r="4" fill="#991B1B" />
        </svg>
      );
    case 'car':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <ellipse cx="32" cy="48" rx="26" ry="5" fill="#FF1E2D" opacity="0.35" />
          <path d="M10 38 L16 25 Q22 20 36 20 L48 27 L56 32 L56 41 L8 41 Z" fill="#E50914" stroke="#FF8A93" strokeWidth="1" />
          <path d="M20 26 L26 22 L38 22 L44 27 Z" fill="#1E293B" />
          <circle cx="19" cy="42" r="5.5" fill="#111827" stroke="#D1D5DB" strokeWidth="2" />
          <circle cx="46" cy="42" r="5.5" fill="#111827" stroke="#D1D5DB" strokeWidth="2" />
          <rect x="51" y="33" width="5" height="3" rx="1" fill="#FDE047" />
        </svg>
      );
    case 'castle':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <rect x="14" y="30" width="36" height="24" rx="2" fill="#7C3AED" stroke="#E9D5FF" strokeWidth="1" />
          <rect x="10" y="22" width="10" height="32" fill="#9333EA" />
          <rect x="44" y="22" width="10" height="32" fill="#9333EA" />
          <rect x="26" y="16" width="12" height="38" fill="#A855F7" />
          <polygon points="15,8 9,22 21,22" fill="#F5B82E" />
          <polygon points="49,8 43,22 55,22" fill="#F5B82E" />
          <polygon points="32,4 24,16 40,16" fill="#FF3B4E" />
          <path d="M27 54 L27 42 Q32 37 37 42 L37 54 Z" fill="#FDE047" />
        </svg>
      );
    case 'wings':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <path d="M30 38 C16 32, 8 18, 6 10 C12 18, 22 22, 30 30 Z" fill="#EC4899" />
          <path d="M29 42 C14 40, 6 28, 4 22 C12 28, 20 32, 29 36 Z" fill="#A855F7" />
          <path d="M34 38 C48 32, 56 18, 58 10 C52 18, 42 22, 34 30 Z" fill="#EC4899" />
          <path d="M35 42 C50 40, 58 28, 60 22 C52 28, 44 32, 35 36 Z" fill="#A855F7" />
          <circle cx="32" cy="36" r="5" fill="#FDE047" />
        </svg>
      );
    case 'lion':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <circle cx="32" cy="32" r="20" fill="#B45309" stroke="#FCD34D" strokeWidth="2" />
          <circle cx="32" cy="33" r="14" fill="#F59E0B" />
          <circle cx="22" cy="22" r="4" fill="#F59E0B" />
          <circle cx="42" cy="22" r="4" fill="#F59E0B" />
          <circle cx="27" cy="31" r="2" fill="#1F2937" />
          <circle cx="37" cy="31" r="2" fill="#1F2937" />
          <polygon points="32,37 29,34 35,34" fill="#78350F" />
          <path d="M28 40 Q32 43 36 40" stroke="#78350F" strokeWidth="1.6" fill="none" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <defs>
            <linearGradient id="crystalH" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#93C5FD" />
              <stop offset="50%" stopColor="#6366F1" />
              <stop offset="100%" stopColor="#A855F7" />
            </linearGradient>
          </defs>
          <path
            d="M32 54 C14 42, 8 28, 12 18 C16 10, 26 10, 32 18 C38 10, 48 10, 52 18 C56 28, 50 42, 32 54 Z"
            fill="url(#crystalH)"
            stroke="#E0E7FF"
            strokeWidth="1.5"
          />
          <polygon points="32,18 22,26 32,48 42,26" fill="#FFFFFF" opacity="0.22" />
        </svg>
      );
    case 'box':
      return (
        <svg viewBox="0 0 64 64" className={className}>
          <rect x="12" y="24" width="40" height="28" rx="4" fill="#6D28D9" stroke="#F5B82E" strokeWidth="1.5" />
          <rect x="10" y="18" width="44" height="9" rx="3" fill="#7C3AED" stroke="#F5B82E" strokeWidth="1.5" />
          <rect x="29" y="18" width="6" height="34" fill="#F5B82E" />
          <path d="M32 18 C24 10, 18 14, 24 18 Z" fill="#FBBF24" />
          <path d="M32 18 C40 10, 46 14, 40 18 Z" fill="#FBBF24" />
        </svg>
      );
  }
};

export const RoomEmblemIcon: React.FC<{ emblem: 'mic' | 'heart' | 'quill' | 'gaming' }> = ({
  emblem,
}) => {
  const palette = {
    mic: { ring: '#F5B82E', bg: '#451205', accent: '#FF6B4A' },
    heart: { ring: '#C084FC', bg: '#2B083B', accent: '#E879F9' },
    quill: { ring: '#FBBF24', bg: '#3B0812', accent: '#F43F5E' },
    gaming: { ring: '#60A5FA', bg: '#0A1938', accent: '#38BDF8' },
  }[emblem];

  return (
    <div
      className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 relative overflow-hidden"
      style={{
        background: `radial-gradient(circle at 30% 30%, ${palette.accent}55, ${palette.bg})`,
        border: `1.5px solid ${palette.ring}`,
        boxShadow: `0 0 14px ${palette.ring}55`,
      }}
    >
      <svg viewBox="0 0 36 36" className="w-7 h-7">
        {emblem === 'mic' && (
          <>
            <rect x="14" y="6" width="8" height="14" rx="4" fill="#FCD34D" />
            <path d="M10 17 a8 8 0 0 0 16 0" stroke="#F59E0B" strokeWidth="2" fill="none" />
            <line x1="18" y1="25" x2="18" y2="30" stroke="#FCD34D" strokeWidth="2" />
            <line x1="13" y1="30" x2="23" y2="30" stroke="#FCD34D" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
        {emblem === 'heart' && (
          <path
            d="M18 30 C9 23, 6 16, 8 11 C10 7, 15 7, 18 11 C21 7, 26 7, 28 11 C30 16, 27 23, 18 30 Z"
            fill="#C084FC"
            stroke="#F5D0FE"
            strokeWidth="1.2"
          />
        )}
        {emblem === 'quill' && (
          <>
            <path d="M8 28 L16 14 L28 7 L22 20 Z" fill="#FBBF24" />
            <path d="M8 28 L14 25" stroke="#FFFBEB" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
        {emblem === 'gaming' && (
          <>
            <rect x="7" y="12" width="22" height="13" rx="6" fill="#3B82F6" stroke="#BAE6FD" strokeWidth="1.2" />
            <path d="M13 16 v5 M10.5 18.5 h5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="23" cy="17" r="1.4" fill="#FDE047" />
            <circle cx="25.5" cy="19.5" r="1.4" fill="#F43F5E" />
          </>
        )}
      </svg>
    </div>
  );
};

interface BottomNavProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  unreadInbox?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeScreen,
  onNavigate,
  unreadInbox = 3,
}) => {
  const isHome = activeScreen === 'home' || activeScreen === 'discover';
  const isLive = activeScreen === 'live' || activeScreen === 'guest';
  const isRooms = activeScreen === 'rooms';
  const isInbox = activeScreen === 'inbox' || activeScreen === 'notifications';
  const isProfile =
    activeScreen === 'profile' ||
    activeScreen === 'store' ||
    activeScreen === 'wallet' ||
    activeScreen === 'vip' ||
    activeScreen === 'settings' ||
    activeScreen === 'gifts';

  return (
    <nav
      aria-label="Primary Navigation"
      className="shrink-0 h-16 px-2 vm-nav-bar border-t flex items-center justify-around relative z-30 transition-colors"
    >
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className={`flex flex-col items-center justify-center min-w-[46px] min-h-[44px] transition-colors ${
          isHome
            ? 'text-[var(--vm-primary-bright)]'
            : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <Home className="w-5 h-5" strokeWidth={isHome ? 2.4 : 1.8} />
        <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">Home</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('live')}
        className={`flex flex-col items-center justify-center min-w-[46px] min-h-[44px] transition-colors ${
          isLive
            ? 'text-[var(--vm-primary-bright)]'
            : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <Radio className="w-5 h-5" strokeWidth={isLive ? 2.4 : 1.8} />
        <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">Live</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('rooms')}
        className={`flex flex-col items-center justify-center min-w-[46px] min-h-[44px] transition-colors ${
          isRooms
            ? 'text-purple-600 dark:text-[#A855F7]'
            : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <Users className="w-5 h-5" strokeWidth={isRooms ? 2.4 : 1.8} />
        <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">Rooms</span>
      </button>

      {/* Center Glossy Action + Button */}
      <button
        type="button"
        onClick={() => onNavigate('create')}
        aria-label="Create Video"
        className="-mt-4 w-11 h-11 rounded-full vm-gloss-red flex items-center justify-center border-2 border-white/60 shadow-[0_0_22px_rgba(229,9,20,0.6)] transition-transform hover:scale-105 active:scale-95 shrink-0"
      >
        <Plus className="w-5 h-5 text-white" strokeWidth={3} />
      </button>

      <button
        type="button"
        onClick={() => onNavigate('inbox')}
        className={`relative flex flex-col items-center justify-center min-w-[46px] min-h-[44px] transition-colors ${
          isInbox
            ? 'text-[var(--vm-primary-bright)]'
            : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <div className="relative">
          <MessageSquare className="w-5 h-5" strokeWidth={isInbox ? 2.4 : 1.8} />
          {unreadInbox > 0 && (
            <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--vm-primary)] text-white text-[9px] font-bold flex items-center justify-center border border-white/50">
              {unreadInbox}
            </span>
          )}
        </div>
        <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">Inbox</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('profile')}
        className={`flex flex-col items-center justify-center min-w-[46px] min-h-[44px] transition-colors ${
          isProfile
            ? 'text-[var(--vm-primary-bright)]'
            : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <User className="w-5 h-5" strokeWidth={isProfile ? 2.4 : 1.8} />
        <span className="text-[10px] font-semibold mt-0.5 whitespace-nowrap">Profile</span>
      </button>
    </nav>
  );
};
