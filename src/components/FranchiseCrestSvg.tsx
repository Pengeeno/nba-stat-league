import React, { useId } from 'react';
import { resolveFranchiseBranding } from '../data/franchises';

interface FranchiseCrestSvgProps {
  name?: string | null;
  code?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  className?: string;
}

export const FranchiseCrestSvg: React.FC<FranchiseCrestSvgProps> = ({
  name,
  code,
  primaryColor,
  secondaryColor,
  className = 'w-full h-full',
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const branding = resolveFranchiseBranding(name || code || '', code || undefined);
  const canonical = branding.matchedKnown ? branding.code : (code || 'TM').slice(0, 3).toUpperCase();
  const p = primaryColor || branding.primaryColor;
  const s = secondaryColor || branding.secondaryColor;
  const clipId = `crest-clip-${uid}`;

  const renderEmblem = () => {
    switch (canonical) {
      case 'ATL':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#C8102E" stroke="#FDB927" strokeWidth="2.5" />
            <circle cx="32" cy="32" r="22" fill="#181B22" />
            {/* Stylized Hawk Head & Wings */}
            <path
              d="M15 26 C21 17, 36 16, 48 23 L42 29 L47 32 L38 35 C34 40, 29 45, 22 47 L26 37 L18 35 Z"
              fill="#E03A3E"
            />
            <path d="M23 25 L35 23 L31 28 Z" fill="#C1D32F" />
            <circle cx="36" cy="24" r="1.8" fill="#FFFFFF" />
          </>
        );

      case 'BOS':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#007A33" stroke="#BA9653" strokeWidth="2.5" />
            <circle cx="32" cy="32" r="22" fill="#005A25" stroke="#FFFFFF" strokeWidth="1.5" />
            {/* 3-Leaf Shamrock */}
            <circle cx="32" cy="22" r="7.5" fill="#FFFFFF" />
            <circle cx="24" cy="33" r="7.5" fill="#FFFFFF" />
            <circle cx="40" cy="33" r="7.5" fill="#FFFFFF" />
            <circle cx="32" cy="22" r="5.3" fill="#008348" />
            <circle cx="24" cy="33" r="5.3" fill="#008348" />
            <circle cx="40" cy="33" r="5.3" fill="#008348" />
            <path d="M30.5 34 L33.5 34 L35 46 L29.5 46 Z" fill="#008348" stroke="#FFFFFF" strokeWidth="1.2" />
            <circle cx="32" cy="30" r="2.2" fill="#BA9653" />
          </>
        );

      case 'BKN':
        return (
          <>
            {/* Classic Black Shield */}
            <path
              d="M12 10 H52 V34 C52 46, 32 56, 32 56 C32 56, 12 46, 12 34 Z"
              fill="#0B0C10"
              stroke="#FFFFFF"
              strokeWidth="2.6"
            />
            <path
              d="M16 14 H48 V33 C48 42.5, 32 50.5, 32 50.5 C32 50.5, 16 42.5, 16 33 Z"
              fill="none"
              stroke="#71717A"
              strokeWidth="1"
            />
            <circle cx="32" cy="31" r="12" fill="#18181B" stroke="#FFFFFF" strokeWidth="1.8" />
            <path d="M21 31 H43 M32 19 V43" stroke="#52525B" strokeWidth="1.1" />
            <text
              x="32"
              y="37"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="18"
              fontWeight="800"
              fontFamily="Georgia, serif"
            >
              B
            </text>
          </>
        );

      case 'CHA':
        return (
          <>
            {/* Honeycomb Hexagon */}
            <polygon
              points="32,5 55,18 55,46 32,59 9,46 9,18"
              fill="#1D1160"
              stroke="#00788C"
              strokeWidth="2.8"
            />
            {/* Hornet Wings & Silhouette */}
            <path d="M32 23 L13 17 L19 29 L29 31 Z" fill="#00A3B4" />
            <path d="M32 23 L51 17 L45 29 L35 31 Z" fill="#00A3B4" />
            <ellipse cx="32" cy="30" rx="5" ry="9" fill="#FFFFFF" />
            <path d="M28 36 L32 50 L36 36 Z" fill="#00A3B4" />
            <path d="M27 21 L23 14 M37 21 L41 14" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </>
        );

      case 'CHI':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#121215" stroke="#CE1141" strokeWidth="2.5" />
            {/* Bull Horns */}
            <path
              d="M12 16 C10 25, 16 30, 22 30 L24 25 C20 24, 17 21, 17 15 Z"
              fill="#FFFFFF"
              stroke="#CE1141"
              strokeWidth="1.2"
            />
            <path
              d="M52 16 C54 25, 48 30, 42 30 L40 25 C44 24, 47 21, 47 15 Z"
              fill="#FFFFFF"
              stroke="#CE1141"
              strokeWidth="1.2"
            />
            {/* Bull Face */}
            <path d="M21 25 H43 L40 42 L35 49 H29 L24 42 Z" fill="#CE1141" />
            <path d="M24 30 L29 32 L25 34 Z M40 30 L35 32 L39 34 Z" fill="#111111" />
            <circle cx="32" cy="46" r="3" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
          </>
        );

      case 'CLE':
        return (
          <>
            <path
              d="M13 11 H51 V34 C51 47, 32 56, 32 56 C32 56, 13 47, 13 34 Z"
              fill="#860038"
              stroke="#FDBB30"
              strokeWidth="2.6"
            />
            {/* Diagonal Cavalier Sword */}
            <path d="M18 46 L45 17" stroke="#FDBB30" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M20 39 L26 45" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
            {/* Bold C */}
            <path
              d="M41 24 A11 11 0 1 0 41 40"
              fill="none"
              stroke="#FDBB30"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
          </>
        );

      case 'DAL':
        return (
          <>
            <path
              d="M12 12 H52 L48 42 L32 56 L16 42 Z"
              fill="#00538C"
              stroke="#B8C4CA"
              strokeWidth="2.5"
            />
            <path d="M17 16 H47 L44 39 L32 50 L20 39 Z" fill="#002B5E" />
            {/* Lone Star & Basketball Crest */}
            <circle cx="32" cy="31" r="11" fill="#00538C" stroke="#B8C4CA" strokeWidth="1.8" />
            <polygon
              points="32,20 35,28 43,28 36.5,33 39,41 32,36 25,41 27.5,33 21,28 29,28"
              fill="#FFFFFF"
            />
          </>
        );

      case 'DEN':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#0E2240" stroke="#FEC524" strokeWidth="2.6" />
            {/* Mountain Peaks */}
            <polygon points="10,43 24,23 34,36 41,26 54,43" fill="#8B2332" />
            <polygon points="18,31 24,23 30,31" fill="#FFFFFF" />
            {/* Crossed Pickaxes */}
            <path d="M20 42 L44 18 M44 42 L20 18" stroke="#FEC524" strokeWidth="3" strokeLinecap="round" />
            <circle cx="32" cy="32" r="6.5" fill="#FEC524" stroke="#0E2240" strokeWidth="1.8" />
          </>
        );

      case 'DET':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#1D42BA" stroke="#FFFFFF" strokeWidth="2.4" />
            <circle cx="32" cy="32" r="22" fill="#C8102E" stroke="#1D42BA" strokeWidth="2" />
            {/* Basketball Seams */}
            <path d="M12 32 H52 M32 12 V52" stroke="#1D42BA" strokeWidth="1.8" />
            <path d="M18 16 C25 25, 25 39, 18 48 M46 16 C39 25, 39 39, 46 48" fill="none" stroke="#1D42BA" strokeWidth="1.8" />
            <rect x="11" y="25" width="42" height="14" rx="4" fill="#1D42BA" stroke="#FFFFFF" strokeWidth="1.5" />
            <text x="32" y="35.5" textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="800">
              PISTONS
            </text>
          </>
        );

      case 'GSW':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#1D428A" stroke="#FFC72C" strokeWidth="2.8" />
            <circle cx="32" cy="32" r="22" fill="#1D428A" stroke="#FFC72C" strokeWidth="1.2" />
            {/* Bay Bridge Span & Cables */}
            <path d="M12 41 H52" stroke="#FFC72C" strokeWidth="2.5" />
            <rect x="23" y="16" width="3" height="25" fill="#FFC72C" />
            <rect x="38" y="20" width="3" height="21" fill="#FFC72C" />
            <path d="M12 32 Q18 22 24.5 16 Q32 30 39.5 20 Q46 31 52 35" fill="none" stroke="#FFC72C" strokeWidth="2" />
            <path d="M27.5 24 V41 M31.5 27 V41 M35.5 25 V41" stroke="#FFC72C" strokeWidth="1.1" />
            <path d="M15 46 H49 M19 50 H45" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" />
          </>
        );

      case 'HOU':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#15171E" stroke="#CE1141" strokeWidth="2.6" />
            {/* Orbital Ring */}
            <ellipse cx="32" cy="38" rx="22" ry="7" fill="none" stroke="#C4CED4" strokeWidth="2" transform="rotate(-18 32 38)" />
            {/* Stylized R-Rocket */}
            <path d="M32 10 L38 24 V44 H33 V34 H28 V44 H23 V22 Z" fill="#CE1141" />
            <path d="M29 14 L32 8 L35 14 Z" fill="#FFFFFF" />
            <path d="M23 36 L17 44 L23 42 Z M38 36 L44 44 L38 42 Z" fill="#CE1141" />
          </>
        );

      case 'IND':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#002D62" stroke="#FDBB30" strokeWidth="2.6" />
            {/* Speed Lines */}
            <path d="M12 24 H25 M10 31 H23 M12 38 H25" stroke="#FDBB30" strokeWidth="2.6" strokeLinecap="round" />
            {/* Slanted P + Basketball */}
            <circle cx="40" cy="31" r="10" fill="#FDBB30" />
            <path d="M31 31 H49 M40 21 V41" stroke="#002D62" strokeWidth="1.3" />
            <path d="M22 18 H38 C45 18, 47 28, 39 33 H29 L26 46 H19 Z" fill="#FFFFFF" fillOpacity="0.92" />
            <circle cx="35" cy="25.5" r="3.8" fill="#002D62" />
          </>
        );

      case 'LAC':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#1D428A" stroke="#C8102E" strokeWidth="2.6" />
            <circle cx="32" cy="32" r="21" fill="#0F172A" stroke="#FFFFFF" strokeWidth="1.5" />
            {/* Ship Bow & Nautical Compass */}
            <path d="M32 13 L43 37 L32 33 L21 37 Z" fill="#FFFFFF" />
            <path d="M32 13 L43 37 L32 33 Z" fill="#C8102E" />
            <path d="M16 42 Q24 38 32 42 Q40 46 48 42" fill="none" stroke="#60A5FA" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M18 47 Q25 43 32 47 Q39 51 46 47" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
          </>
        );

      case 'LAL':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#552583" stroke="#FDB927" strokeWidth="2.6" />
            {/* Speed Basketball */}
            <path d="M9 24 H25 M7 32 H22 M9 40 H25" stroke="#FDB927" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="37" cy="32" r="15" fill="#FDB927" stroke="#FFFFFF" strokeWidth="1.5" />
            <path d="M22 32 H52 M37 17 V47 M27 20 C32 27, 32 37, 27 44" fill="none" stroke="#552583" strokeWidth="1.6" />
            <text x="37" y="36" textAnchor="middle" fill="#552583" fontSize="11.5" fontWeight="900">
              LA
            </text>
          </>
        );

      case 'MEM':
        return (
          <>
            <path
              d="M12 13 H52 L50 38 L32 56 L14 38 Z"
              fill="#12173F"
              stroke="#5D76A9"
              strokeWidth="2.6"
            />
            {/* Grizzly Bear Head */}
            <circle cx="19" cy="21" r="5" fill="#5D76A9" />
            <circle cx="45" cy="21" r="5" fill="#5D76A9" />
            <path d="M19 22 C24 16, 40 16, 45 22 L43 41 L32 49 L21 41 Z" fill="#5D76A9" />
            <polygon points="24,29 29,31 25,33" fill="#F5B112" />
            <polygon points="40,29 35,31 39,33" fill="#F5B112" />
            <path d="M27 37 H37 L32 43 Z" fill="#12173F" />
          </>
        );

      case 'MIA':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#18181B" stroke="#98002E" strokeWidth="2.6" />
            {/* Flame Halo & Hoop */}
            <path d="M35 10 C42 15, 45 22, 41 28 C47 26, 49 33, 44 39 L30 34 Z" fill="#F9A01B" />
            <circle cx="29" cy="33" r="11" fill="#98002E" stroke="#F9A01B" strokeWidth="1.6" />
            <path d="M18 33 H40 M29 22 V44" stroke="#18181B" strokeWidth="1.4" />
            <ellipse cx="34" cy="46" rx="14" ry="4" fill="none" stroke="#FFFFFF" strokeWidth="2" />
          </>
        );

      case 'MIL':
        return (
          <>
            <path
              d="M14 11 H50 V35 C50 47, 32 56, 32 56 C32 56, 14 47, 14 35 Z"
              fill="#00471B"
              stroke="#EEE1C6"
              strokeWidth="2.5"
            />
            {/* Buck Antlers */}
            <path
              d="M27 29 C19 25, 16 18, 19 12 M22 22 L17 19 M25 25 L24 15"
              fill="none"
              stroke="#EEE1C6"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="M37 29 C45 25, 48 18, 45 12 M42 22 L47 19 M39 25 L40 15"
              fill="none"
              stroke="#EEE1C6"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            {/* Buck Head */}
            <path d="M25 29 H39 L36 45 L32 49 L28 45 Z" fill="#EEE1C6" />
            <path d="M28 34 L32 37 L36 34" fill="none" stroke="#00471B" strokeWidth="1.6" />
          </>
        );

      case 'MIN':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#0C2340" stroke="#78BE20" strokeWidth="2.5" />
            <circle cx="32" cy="32" r="22" fill="#236192" />
            {/* Howling Wolf Profile */}
            <path
              d="M19 46 L23 34 L19 26 L26 24 L29 15 L34 22 L45 19 L41 28 L46 31 L37 36 L38 46 Z"
              fill="#0C2340"
              stroke="#FFFFFF"
              strokeWidth="1.4"
            />
            {/* North Star */}
            <polygon points="44,12 45.5,16 49.5,17.5 45.5,19 44,23 42.5,19 38.5,17.5 42.5,16" fill="#78BE20" />
          </>
        );

      case 'NOP':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#0C2340" stroke="#85714D" strokeWidth="2.6" />
            {/* Pelican Wings & Fleur-de-lis Crest */}
            <path d="M12 24 L27 32 L22 42 Z" fill="#C8102E" />
            <path d="M52 24 L37 32 L42 42 Z" fill="#C8102E" />
            <path
              d="M32 14 C36 20, 36 28, 32 34 C28 28, 28 20, 32 14 Z M23 34 C23 28, 29 29, 31 35 H23 Z M41 34 C41 28, 35 29, 33 35 H41 Z"
              fill="#B4975A"
            />
            <rect x="25" y="36" width="14" height="3.5" rx="1.5" fill="#FFFFFF" />
            <path d="M29 40 H35 L32 49 Z" fill="#B4975A" />
          </>
        );

      case 'NYK':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#006BB6" stroke="#F58426" strokeWidth="2.6" />
            {/* Classic Knicks Triangle */}
            <polygon points="12,21 52,21 32,51" fill="#F58426" stroke="#FFFFFF" strokeWidth="1.6" />
            <circle cx="32" cy="29" r="11" fill="#F58426" stroke="#1D1D1F" strokeWidth="1.5" />
            <path d="M21 29 H43 M32 18 V40" stroke="#1D1D1F" strokeWidth="1.2" />
            <text x="32" y="33" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="900">
              NYK
            </text>
          </>
        );

      case 'OKC':
        return (
          <>
            <path
              d="M14 11 H50 L46 42 L32 56 L18 42 Z"
              fill="#007AC1"
              stroke="#EF3B24"
              strokeWidth="2.6"
            />
            <circle cx="32" cy="31" r="11" fill="#FDBB30" stroke="#002D62" strokeWidth="1.6" />
            {/* Lightning Bolt */}
            <polygon points="35,14 23,33 31,33 27,48 41,28 33,28" fill="#FFFFFF" stroke="#002D62" strokeWidth="1.4" />
          </>
        );

      case 'ORL':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#0077C0" stroke="#C4CED4" strokeWidth="2.5" />
            <path d="M11 36 L26 28 M13 42 L28 34" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="38" cy="29" r="12" fill="#0B0F17" stroke="#C4CED4" strokeWidth="1.6" />
            <path d="M26 29 H50 M38 17 V41" stroke="#0077C0" strokeWidth="1.4" />
            <polygon points="20,16 21.8,20 26,20.5 22.8,23.2 23.8,27.5 20,25.2 16.2,27.5 17.2,23.2 14,20.5 18.2,20" fill="#FFFFFF" />
            <polygon points="26,43 27,46 30,46.5 27.8,48.5 28.4,51.5 26,50 23.6,51.5 24.2,48.5 22,46.5 25,46" fill="#C4CED4" />
          </>
        );

      case 'PHI':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#006BB6" stroke="#ED174C" strokeWidth="2.6" />
            <circle cx="32" cy="32" r="22" fill="#006BB6" stroke="#FFFFFF" strokeWidth="1.4" strokeDasharray="3 4" />
            <circle cx="32" cy="35" r="11" fill="#ED174C" />
            <text x="32" y="39" textAnchor="middle" fill="#FFFFFF" fontSize="19" fontWeight="900">
              76
            </text>
          </>
        );

      case 'PHX':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#1D1160" stroke="#E56020" strokeWidth="2.6" />
            {/* Sunburst Rays */}
            <polygon
              points="32,9 36,19 46,14 42,24 53,27 44,33 50,42 39,40 36,50 31,41 22,46 24,36 13,34 22,27 16,18 27,20"
              fill="#F9A01B"
            />
            <circle cx="33" cy="31" r="10" fill="#E56020" stroke="#1D1160" strokeWidth="1.5" />
            <path d="M23 31 H43 M33 21 V41" stroke="#1D1160" strokeWidth="1.3" />
          </>
        );

      case 'POR':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#141418" stroke="#E03A3E" strokeWidth="2.6" />
            {/* Blazers 5-on-5 Pinwheel */}
            <path d="M18 19 L34 35 M22 15 L38 31 M26 11 L42 27" stroke="#E03A3E" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M22 37 L38 53 M26 33 L42 49 M30 29 L46 45" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          </>
        );

      case 'SAC':
        return (
          <>
            <path
              d="M13 14 H51 V35 C51 47, 32 56, 32 56 C32 56, 13 47, 13 35 Z"
              fill="#5A2D81"
              stroke="#C4CED4"
              strokeWidth="2.5"
            />
            {/* Royal 5-Point Crown */}
            <polygon points="18,32 16,19 25,25 32,16 39,25 48,19 46,32" fill="#C4CED4" stroke="#FFFFFF" strokeWidth="1.2" />
            <circle cx="32" cy="40" r="8" fill="#18181B" stroke="#C4CED4" strokeWidth="1.5" />
            <path d="M24 40 H40 M32 32 V48" stroke="#5A2D81" strokeWidth="1.4" />
          </>
        );

      case 'SAS':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#18181B" stroke="#C4CED4" strokeWidth="2.6" />
            {/* Fiesta Accents + Silver Spur */}
            <path d="M14 44 L50 20" stroke="#00B2A9" strokeWidth="3" strokeOpacity="0.6" />
            <path d="M16 48 L52 24" stroke="#EF426F" strokeWidth="2.5" strokeOpacity="0.6" />
            <path
              d="M20 19 V33 C20 40, 44 40, 44 33 V19 H39 V32 C39 35, 25 35, 25 32 V19 Z"
              fill="#E5E7EB"
            />
            <polygon points="32,39 35,44 41,45 36,48 37,54 32,51 27,54 28,48 23,45 29,44" fill="#FFFFFF" />
          </>
        );

      case 'SEA':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#00653A" stroke="#FFC200" strokeWidth="2.8" />
            <circle cx="32" cy="32" r="22" fill="#004C2B" stroke="#FFFFFF" strokeWidth="1.4" />
            {/* Space Needle & Sonic Arch */}
            <path d="M13 40 Q32 28 51 40" fill="none" stroke="#FFC200" strokeWidth="2.6" />
            <line x1="32" y1="11" x2="32" y2="48" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="32" cy="21" rx="11" ry="3.2" fill="#FFC200" stroke="#FFFFFF" strokeWidth="1.2" />
            <path d="M27 48 L32 34 L37 48" fill="none" stroke="#FFC200" strokeWidth="2" />
            <circle cx="44" cy="43" r="6" fill="#D97706" stroke="#FFFFFF" strokeWidth="1.2" />
          </>
        );

      case 'TOR':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#18181B" stroke="#CE1141" strokeWidth="2.6" />
            <circle cx="32" cy="32" r="19" fill="#CE1141" stroke="#A1A1AA" strokeWidth="1.8" />
            {/* Three Raptor Claw Slashes */}
            <path d="M21 16 C27 25, 29 36, 25 47" fill="none" stroke="#18181B" strokeWidth="3.6" strokeLinecap="round" />
            <path d="M31 14 C37 24, 38 37, 34 49" fill="none" stroke="#18181B" strokeWidth="3.8" strokeLinecap="round" />
            <path d="M41 18 C45 26, 45 36, 41 45" fill="none" stroke="#18181B" strokeWidth="3.2" strokeLinecap="round" />
          </>
        );

      case 'UTA':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#002B5C" stroke="#F9A01B" strokeWidth="2.6" />
            {/* Jazz Musical J-Note Basketball */}
            <path d="M37 16 V39 C37 46, 28 50, 22 47 C17 44, 17 37, 23 35 C28 33, 33 36, 33 41" fill="none" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
            <path d="M37 16 L49 13 V19 L37 22 Z" fill="#00471B" stroke="#F9A01B" strokeWidth="1.4" />
            <circle cx="25.5" cy="41" r="7.5" fill="#F9A01B" stroke="#002B5C" strokeWidth="1.5" />
            <path d="M18 41 H33 M25.5 33.5 V48.5" stroke="#002B5C" strokeWidth="1.2" />
          </>
        );

      case 'WAS':
        return (
          <>
            <circle cx="32" cy="32" r="28" fill="#002B5C" stroke="#E31837" strokeWidth="2.6" />
            <circle cx="32" cy="32" r="19" fill="#E31837" stroke="#FFFFFF" strokeWidth="1.5" />
            {/* Washington Monument Needle */}
            <polygon points="32,10 36,20 38,50 26,50 28,20" fill="#FFFFFF" stroke="#002B5C" strokeWidth="1.5" />
            <polygon points="21,21 22.5,24 25.5,24.3 23.2,26.3 23.9,29.3 21,27.7 18.1,29.3 18.8,26.3 16.5,24.3 19.5,24" fill="#FFFFFF" />
            <polygon points="43,21 44.5,24 47.5,24.3 45.2,26.3 45.9,29.3 43,27.7 40.1,29.3 40.8,26.3 38.5,24.3 41.5,24" fill="#FFFFFF" />
          </>
        );

      default:
        return (
          <>
            <circle cx="32" cy="32" r="28" fill={p} stroke={s} strokeWidth="2.6" />
            <circle cx="32" cy="32" r="20" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="1.4" />
            <text x="32" y="37" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="800">
              {canonical}
            </text>
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role="img"
      aria-label={`${branding.name || canonical} logo`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y="0" width="64" height="64" rx="14" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>{renderEmblem()}</g>
    </svg>
  );
};
