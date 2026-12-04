import React from 'react';
import {
  BarChart3,
  BookOpen,
  Bot,
  Calendar,
  Code2,
  Compass,
  Globe,
  Heart,
  Layers,
  Rocket,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { PresetColorKey, PresetIconKey } from '@tom-os/db';

export type CoreSuiteId = 'hub' | 'compass' | 'wealth' | 'life' | 'brain' | 'studio';

export const PRESET_COLOR_SWATCHES: Record<
  PresetColorKey,
  { label: string; grad: string; bg: string; fg: string }
> = {
  amber: {
    label: 'Hổ phách Tom',
    grad: 'linear-gradient(135deg, #FF8A4C 0%, #EA580C 100%)',
    bg: 'rgba(234, 88, 12, 0.14)',
    fg: '#EA580C',
  },
  emerald: {
    label: 'Ngọc lục bảo',
    grad: 'linear-gradient(135deg, #34D399 0%, #059669 100%)',
    bg: 'rgba(5, 150, 105, 0.14)',
    fg: '#059669',
  },
  blue: {
    label: 'Xanh đại dương',
    grad: 'linear-gradient(135deg, #38BDF8 0%, #0284C7 100%)',
    bg: 'rgba(2, 132, 199, 0.14)',
    fg: '#0284C7',
  },
  violet: {
    label: 'Tím AI Studio',
    grad: 'linear-gradient(135deg, #A78BFA 0%, #7C3AED 100%)',
    bg: 'rgba(124, 58, 237, 0.14)',
    fg: '#7C3AED',
  },
  rose: {
    label: 'Hồng Ruby',
    grad: 'linear-gradient(135deg, #FB7185 0%, #E11D48 100%)',
    bg: 'rgba(225, 29, 72, 0.14)',
    fg: '#E11D48',
  },
  teal: {
    label: 'Xanh Rừng sâu',
    grad: 'linear-gradient(135deg, #2DD4BF 0%, #0D9488 100%)',
    bg: 'rgba(13, 148, 136, 0.14)',
    fg: '#0D9488',
  },
};

export const PRESET_ICON_LIST: { key: PresetIconKey; label: string }[] = [
  { key: 'sparkles', label: 'AI & Sáng tạo' },
  { key: 'rocket', label: 'Tăng tốc' },
  { key: 'chart', label: 'Tài chính / Chỉ số' },
  { key: 'code', label: 'Vibe Code' },
  { key: 'layers', label: 'Nền tảng' },
  { key: 'compass', label: 'La bàn' },
  { key: 'wallet', label: 'Tài sản' },
  { key: 'heart', label: 'Đời sống' },
  { key: 'brain', label: 'Tri thức' },
  { key: 'calendar', label: 'Lịch trình' },
  { key: 'bot', label: 'Agent' },
  { key: 'globe', label: 'Web App' },
];

/**
 * Signature Geometric Folded-Prism Mark for Tom's OS
 */
export const TomBrandMark: React.FC<{ size?: number }> = ({ size = 30 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0, display: 'block' }}>
    <rect x="4" y="4" width="40" height="40" rx="12" fill="#EA580C" />
    <path d="M4 16 C4 9.37 9.37 4 16 4 H44 L26 22 H4 Z" fill="#FF8A4C" opacity="0.55" />
    {/* Crisp Geometric T + North Star Spark */}
    <path d="M13 15 H35 V21 H27.2 V35 H20.8 V21 H13 Z" fill="#FFFFFF" />
    <circle cx="35.5" cy="33.5" r="3.2" fill="#FDE68A" />
  </svg>
);

/**
 * Folded-Ribbon Geometric Logos for Tom's 6 Core Spaces
 */
export const SuiteAppGlyph: React.FC<{ suite: CoreSuiteId; size?: number }> = ({
  suite,
  size = 20,
}) => {
  if (suite === 'hub') {
    return <TomBrandMark size={size} />;
  }
  if (suite === 'compass') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
        <circle cx="24" cy="24" r="17" fill="none" stroke="#EA580C" strokeWidth="5.2" />
        <path d="M24 7 A17 17 0 0 1 41 24" fill="none" stroke="#FFB347" strokeWidth="5.2" strokeLinecap="round" />
        <polygon points="31,17 26,26 17,31 22,22" fill="#EA580C" />
        <circle cx="24" cy="24" r="2.8" fill="#C2410C" />
      </svg>
    );
  }
  if (suite === 'wealth') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
        <rect x="7" y="10" width="34" height="13" rx="4.5" fill="#6EE7B7" />
        <rect x="7" y="16" width="34" height="13" rx="4.5" fill="#10B981" />
        <path d="M7 23 H18 C19.5 27 21.6 28.5 24 28.5 C26.4 28.5 28.5 27 30 23 H41 V35 C41 37.8 38.8 40 36 40 H12 C9.2 40 7 37.8 7 35 Z" fill="#059669" />
      </svg>
    );
  }
  if (suite === 'life') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path
          d="M24 39.5 C24 39.5 8 29 8 17.5 C8 12.2 12.2 8 17.5 8 C20.6 8 23.2 9.6 24 12 C24.8 9.6 27.4 8 30.5 8 C35.8 8 40 12.2 40 17.5 C40 29 24 39.5 24 39.5 Z"
          fill="#E11D48"
        />
        <path d="M24 12 C24.8 9.6 27.4 8 30.5 8 C35.8 8 40 12.2 40 17.5 C40 25 30 33.5 24 38 Z" fill="#FB7185" opacity="0.65" />
      </svg>
    );
  }
  if (suite === 'brain') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path d="M7 16 C7 13.5 9 11.5 11.5 11.5 H20 C22.2 11.5 24 13.3 24 15.5 V38 C24 35.8 22.2 34 20 34 H11.5 C9 34 7 32 7 29.5 Z" fill="#7C3AED" />
        <path d="M41 16 C41 13.5 39 11.5 36.5 11.5 H28 C25.8 11.5 24 13.3 24 15.5 V38 C24 35.8 25.8 34 28 34 H36.5 C39 34 41 32 41 29.5 Z" fill="#A78BFA" />
        <path d="M24 4 C24.6 7.4 26.4 9.2 29.8 9.8 C26.4 10.4 24.6 12.2 24 15.6 C23.4 12.2 21.6 10.4 18.2 9.8 C21.6 9.2 23.4 7.4 24 4 Z" fill="#EA580C" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="7" y="7" width="15" height="15" rx="4.5" fill="#EA580C" />
      <rect x="26" y="7" width="15" height="15" rx="4.5" fill="#FFB347" />
      <rect x="7" y="26" width="15" height="15" rx="4.5" fill="#0284C7" />
      <rect x="26" y="26" width="15" height="15" rx="4.5" fill="#10B981" />
    </svg>
  );
};

export const PresetIconGlyph: React.FC<{ icon: PresetIconKey; size?: number }> = ({
  icon,
  size = 18,
}) => {
  switch (icon) {
    case 'compass':
      return <Compass size={size} />;
    case 'wallet':
      return <Wallet size={size} />;
    case 'heart':
      return <Heart size={size} />;
    case 'brain':
      return <BookOpen size={size} />;
    case 'rocket':
      return <Rocket size={size} />;
    case 'code':
      return <Code2 size={size} />;
    case 'chart':
      return <BarChart3 size={size} />;
    case 'calendar':
      return <Calendar size={size} />;
    case 'globe':
      return <Globe size={size} />;
    case 'bot':
      return <Bot size={size} />;
    case 'layers':
      return <Layers size={size} />;
    case 'sparkles':
    default:
      return <Sparkles size={size} />;
  }
};

export const CustomAppTile: React.FC<{
  name: string;
  iconMode: 'preset' | 'upload';
  presetIcon: PresetIconKey;
  presetColor: PresetColorKey;
  uploadedIconDataUrl?: string;
  size?: number;
}> = ({ name, iconMode, presetIcon, presetColor, uploadedIconDataUrl, size = 44 }) => {
  const radius = Math.round(size * 0.27);
  if (iconMode === 'upload' && uploadedIconDataUrl) {
    return (
      <img
        src={uploadedIconDataUrl}
        alt={name}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          objectFit: 'cover',
          flexShrink: 0,
        }}
      />
    );
  }
  const swatch = PRESET_COLOR_SWATCHES[presetColor] ?? PRESET_COLOR_SWATCHES.amber;
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: swatch.grad,
        color: '#FFFFFF',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        boxShadow: '0 2px 6px rgba(0,0,0,0.12)',
      }}
    >
      <PresetIconGlyph icon={presetIcon} size={Math.round(size * 0.48)} />
    </span>
  );
};
