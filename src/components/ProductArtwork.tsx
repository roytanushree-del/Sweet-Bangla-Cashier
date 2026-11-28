import React, { useState } from 'react';
import { ProductCategory } from '../types/pos';

interface ProductArtworkProps {
  name: string;
  category: ProductCategory;
  imageUrl?: string;
  visualVariant?: string;
  className?: string;
}

export const ProductArtwork: React.FC<ProductArtworkProps> = ({
  name,
  category,
  imageUrl,
  visualVariant,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#EFE6D8] ${className}`}>
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  // Bespoke confectionery SVG illustrations for items without photos
  const variant = visualVariant || '';

  const paletteByCategory: Record<ProductCategory, { bg: string; accent: string; stroke: string }> = {
    [ProductCategory.CHOCOLATES]: {
      bg: 'from-[#F4EBE2] to-[#E6D5C3]',
      accent: '#4A2B1D',
      stroke: '#8B5A3C',
    },
    [ProductCategory.BENGALI_SWEETS]: {
      bg: 'from-[#FBF4E4] to-[#F1DFBA]',
      accent: '#C98A2C',
      stroke: '#7D4E15',
    },
    [ProductCategory.SAVOURIES]: {
      bg: 'from-[#E9F2F1] to-[#D4E6E4]',
      accent: '#0E5E63',
      stroke: '#093E42',
    },
  };

  const theme = paletteByCategory[category] || paletteByCategory[ProductCategory.BENGALI_SWEETS];

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${theme.bg} flex items-center justify-center ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(255,255,255,0.55),transparent_68%)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <svg
        viewBox="0 0 160 120"
        className="w-full h-full p-4 transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.04]"
        aria-hidden="true"
      >
        {/* Subtle decorative boutique plate */}
        <ellipse cx="80" cy="86" rx="54" ry="16" fill="#FFFFFF" fillOpacity="0.65" />
        <ellipse cx="80" cy="86" rx="44" ry="11" fill="none" stroke="#C59B43" strokeWidth="1" strokeOpacity="0.45" />

        {variant === 'white-chocolate' ? (
          <g>
            <rect x="44" y="42" width="72" height="44" rx="6" fill="#FFFDF8" stroke="#D8C8B4" strokeWidth="1.5" />
            <line x1="68" y1="42" x2="68" y2="86" stroke="#E8DCCB" strokeWidth="1.2" />
            <line x1="92" y1="42" x2="92" y2="86" stroke="#E8DCCB" strokeWidth="1.2" />
            <line x1="44" y1="64" x2="116" y2="64" stroke="#E8DCCB" strokeWidth="1.2" />
            <circle cx="56" cy="53" r="3" fill="#F0DFC2" />
            <circle cx="80" cy="75" r="3" fill="#F0DFC2" />
            <circle cx="104" cy="53" r="3" fill="#F0DFC2" />
          </g>
        ) : variant === 'almond-chocolate' ? (
          <g>
            <rect x="42" y="40" width="76" height="46" rx="6" fill="#4A2B1D" />
            <rect x="47" y="45" width="30" height="16" rx="3" fill="#5D3726" />
            <rect x="83" y="45" width="30" height="16" rx="3" fill="#5D3726" />
            <rect x="47" y="65" width="30" height="16" rx="3" fill="#5D3726" />
            <rect x="83" y="65" width="30" height="16" rx="3" fill="#5D3726" />
            <ellipse cx="62" cy="53" rx="6" ry="3.5" fill="#D59A5B" transform="rotate(-15 62 53)" />
            <ellipse cx="98" cy="53" rx="6" ry="3.5" fill="#D59A5B" transform="rotate(20 98 53)" />
            <ellipse cx="62" cy="73" rx="6" ry="3.5" fill="#D59A5B" transform="rotate(15 62 73)" />
            <ellipse cx="98" cy="73" rx="6" ry="3.5" fill="#D59A5B" transform="rotate(-18 98 73)" />
          </g>
        ) : variant === 'chocolate-brownie' ? (
          <g>
            <polygon points="44,62 80,46 116,62 80,78" fill="#4B281B" />
            <polygon points="44,62 80,78 80,92 44,76" fill="#361B12" />
            <polygon points="116,62 80,78 80,92 116,76" fill="#2A140D" />
            <path d="M54 58 Q80 68 106 58" fill="none" stroke="#C59B43" strokeWidth="1.6" strokeLinecap="round" />
            <circle cx="80" cy="60" r="4" fill="#D59A5B" />
          </g>
        ) : variant === 'narkel-naddu' ? (
          <g>
            <circle cx="64" cy="76" r="14" fill="#D99B4E" />
            <circle cx="96" cy="76" r="14" fill="#C9883B" />
            <circle cx="80" cy="57" r="15" fill="#E3AA5D" />
            <circle cx="76" cy="53" r="1.5" fill="#FFF7E6" />
            <circle cx="84" cy="59" r="1.5" fill="#FFF7E6" />
            <circle cx="62" cy="73" r="1.5" fill="#FFF7E6" />
            <circle cx="94" cy="74" r="1.5" fill="#FFF7E6" />
            <ellipse cx="80" cy="43" rx="4" ry="2" fill="#4A7C59" />
          </g>
        ) : variant === 'vegetable-chop' ? (
          <g>
            <ellipse cx="66" cy="76" rx="20" ry="13" fill="#B56527" stroke="#8C4815" strokeWidth="1.5" />
            <ellipse cx="96" cy="72" rx="20" ry="13" fill="#C67432" stroke="#8C4815" strokeWidth="1.5" />
            <circle cx="60" cy="74" r="1.2" fill="#F4C78D" />
            <circle cx="71" cy="78" r="1.2" fill="#F4C78D" />
            <circle cx="92" cy="70" r="1.2" fill="#F4C78D" />
            <circle cx="101" cy="74" r="1.2" fill="#F4C78D" />
            <path d="M114 82 Q122 72 128 76" fill="none" stroke="#0E5E63" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <rect x="44" y="42" width="72" height="44" rx="6" fill={theme.accent} />
            <line x1="68" y1="42" x2="68" y2="86" stroke={theme.stroke} strokeWidth="1.4" />
            <line x1="92" y1="42" x2="92" y2="86" stroke={theme.stroke} strokeWidth="1.4" />
            <line x1="44" y1="64" x2="116" y2="64" stroke={theme.stroke} strokeWidth="1.4" />
          </g>
        )}
      </svg>
    </div>
  );
};
