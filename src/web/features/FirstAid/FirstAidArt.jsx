import './FirstAid.css';

// İlk yardım kartlarının illüstrasiyaları: öz çəkdiyimiz sadə SVG-lər (foto deyil, internet lazım deyil).
// Rənglər CSS dəyişənləridir (FirstAid.css): açıq və qaranlıq temada eyni işləyir.
const SKIN = 'var(--fa-skin)';
const CLOTH = 'var(--fa-cloth)';
const HELPER = 'var(--fa-helper)';
const LINE = 'var(--fa-line)';
const RED = 'var(--fa-red)';
const WATER = 'var(--fa-water)';

const Arrow = ({ x, y, dir = 'down', color = RED }) => {
  const d = { down: `M${x} ${y} v14 m-6 -6 l6 6 l6 -6`, up: `M${x} ${y} v-14 m-6 6 l6 -6 l6 6`, right: `M${x} ${y} h14 m-6 -6 l6 6 l-6 6`, in: `M${x} ${y} h-12 m6 -6 l-6 6 l6 6` }[dir];
  return <path d={d} stroke={color} strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />;
};

const ART = {
  cpr: (
    <>
      <rect x="20" y="104" width="160" height="6" rx="3" fill={LINE} opacity="0.25" />
      <circle cx="40" cy="92" r="11" fill={SKIN} />
      <rect x="50" y="84" width="100" height="18" rx="9" fill={CLOTH} />
      <rect x="146" y="88" width="34" height="10" rx="5" fill={CLOTH} opacity="0.8" />
      <rect x="86" y="48" width="12" height="34" rx="6" fill={HELPER} transform="rotate(-8 92 64)" />
      <rect x="98" y="48" width="12" height="34" rx="6" fill={HELPER} transform="rotate(8 104 64)" />
      <ellipse cx="98" cy="82" rx="12" ry="6" fill={SKIN} />
      <circle cx="98" cy="30" r="13" fill={SKIN} />
      <Arrow x={126} y={52} dir="down" />
      <Arrow x={70} y={52} dir="down" />
    </>
  ),
  heart: (
    <>
      <circle cx="100" cy="34" r="15" fill={SKIN} />
      <rect x="74" y="50" width="52" height="58" rx="18" fill={CLOTH} />
      <path d="M100 96 C78 82 74 68 84 62 C91 58 97 62 100 67 C103 62 109 58 116 62 C126 68 122 82 100 96Z" fill={RED} />
      <path d="M100 66 l-5 10 h8 l-5 10" stroke="#fff" strokeWidth="2.5" fill="none" strokeLinejoin="round" />
      <path d="M140 60 c8 4 8 14 0 18 M150 54 c13 7 13 23 0 30" stroke={RED} strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="60" y="108" width="80" height="8" rx="4" fill={LINE} opacity="0.25" />
    </>
  ),
  choking: (
    <>
      <circle cx="96" cy="30" r="14" fill={SKIN} />
      <rect x="76" y="46" width="40" height="60" rx="16" fill={CLOTH} />
      <circle cx="118" cy="40" r="13" fill={SKIN} opacity="0.9" />
      <path d="M128 52 C150 60 146 84 118 84" stroke={HELPER} strokeWidth="11" fill="none" strokeLinecap="round" />
      <path d="M70 58 C52 64 56 84 86 84" stroke={HELPER} strokeWidth="11" fill="none" strokeLinecap="round" />
      <circle cx="100" cy="84" r="9" fill={SKIN} />
      <Arrow x={100} y={98} dir="up" />
      <path d="M58 26 l10 4 M56 36 h10" stroke={RED} strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  bleeding: (
    <>
      <rect x="24" y="66" width="130" height="26" rx="13" fill={SKIN} />
      <rect x="70" y="60" width="44" height="38" rx="8" fill="#fff" stroke={LINE} strokeWidth="2" />
      <rect x="76" y="34" width="34" height="30" rx="12" fill={HELPER} />
      <rect x="80" y="40" width="26" height="6" rx="3" fill={SKIN} opacity="0.6" />
      <path d="M124 100 c0 -6 6 -12 6 -12 s6 6 6 12 a6 6 0 0 1 -12 0z" fill={RED} />
      <path d="M144 112 c0 -4 4 -8 4 -8 s4 4 4 8 a4 4 0 0 1 -8 0z" fill={RED} opacity="0.7" />
      <Arrow x={93} y={14} dir="down" />
    </>
  ),
  burn: (
    <>
      <rect x="70" y="14" width="60" height="12" rx="6" fill={LINE} opacity="0.6" />
      <rect x="92" y="24" width="14" height="16" rx="3" fill={LINE} opacity="0.6" />
      <path d="M99 42 v30" stroke={WATER} strokeWidth="10" strokeLinecap="round" opacity="0.8" />
      <path d="M86 52 v8 M112 50 v10 M92 66 v6 M108 64 v6" stroke={WATER} strokeWidth="3" strokeLinecap="round" />
      <rect x="40" y="80" width="110" height="28" rx="14" fill={SKIN} />
      <ellipse cx="104" cy="90" rx="16" ry="7" fill={RED} opacity="0.45" />
      <rect x="150" y="82" width="22" height="24" rx="8" fill={CLOTH} />
      <circle cx="40" cy="128" r="0" />
    </>
  ),
  fracture: (
    <>
      <rect x="20" y="70" width="150" height="24" rx="12" fill={SKIN} />
      <rect x="40" y="62" width="110" height="7" rx="3" fill="#b45309" />
      <rect x="40" y="95" width="110" height="7" rx="3" fill="#b45309" />
      <rect x="56" y="58" width="12" height="48" rx="4" fill="#fff" stroke={LINE} strokeWidth="2" />
      <rect x="122" y="58" width="12" height="48" rx="4" fill="#fff" stroke={LINE} strokeWidth="2" />
      <path d="M92 74 l6 8 l-6 8" stroke={RED} strokeWidth="3" fill="none" strokeLinecap="round" />
      <rect x="166" y="66" width="18" height="32" rx="7" fill={CLOTH} />
    </>
  ),
  stroke: (
    <>
      <circle cx="100" cy="66" r="44" fill={SKIN} />
      <circle cx="84" cy="56" r="5" fill={LINE} />
      <path d="M110 58 q6 4 12 0" stroke={LINE} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M78 84 q12 8 22 4 q10 4 22 14" stroke={RED} strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path d="M100 22 v88" stroke={LINE} strokeWidth="1.5" strokeDasharray="4 4" opacity="0.5" />
      <circle cx="160" cy="30" r="16" fill="none" stroke={RED} strokeWidth="3" />
      <path d="M160 20 v10 l7 5" stroke={RED} strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  unconscious: (
    <>
      <rect x="20" y="108" width="160" height="6" rx="3" fill={LINE} opacity="0.25" />
      <circle cx="44" cy="84" r="12" fill={SKIN} />
      <path d="M58 82 C80 70 116 70 132 88" stroke={CLOTH} strokeWidth="22" fill="none" strokeLinecap="round" />
      <path d="M124 92 L150 72 L166 100" stroke={CLOTH} strokeWidth="11" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
      <path d="M128 96 L170 104" stroke={CLOTH} strokeWidth="11" fill="none" strokeLinecap="round" />
      <path d="M60 78 L50 96" stroke={SKIN} strokeWidth="8" strokeLinecap="round" />
      <path d="M30 60 q10 -12 22 -6" stroke={WATER} strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  anaphylaxis: (
    <>
      <path d="M60 20 C40 60 40 100 56 124 L100 124 C96 96 98 60 104 20Z" fill={CLOTH} />
      <rect x="104" y="58" width="72" height="20" rx="8" fill="#facc15" transform="rotate(-28 140 68)" />
      <rect x="92" y="78" width="22" height="12" rx="4" fill={RED} transform="rotate(-28 103 84)" />
      <path d="M150 34 l6 -10 M162 40 l10 -6" stroke={RED} strokeWidth="3" strokeLinecap="round" />
      <Arrow x={176} y={88} dir="in" />
    </>
  ),
  poisoning: (
    <>
      <rect x="62" y="40" width="48" height="74" rx="10" fill={CLOTH} />
      <rect x="70" y="24" width="32" height="18" rx="4" fill={LINE} opacity="0.7" />
      <path d="M86 62 l14 24 h-28z" fill="#facc15" stroke={LINE} strokeWidth="2" strokeLinejoin="round" />
      <path d="M86 70 v8 M86 82 v1" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
      <rect x="124" y="30" width="52" height="64" rx="4" fill="none" stroke={LINE} strokeWidth="3" />
      <path d="M150 30 v64 M124 62 h52" stroke={LINE} strokeWidth="2" />
      <path d="M132 76 q10 -8 20 0 t20 0 M132 46 q10 -8 20 0" stroke={WATER} strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  ),
  seizure: (
    <>
      <rect x="20" y="108" width="160" height="6" rx="3" fill={LINE} opacity="0.25" />
      <ellipse cx="46" cy="98" rx="20" ry="8" fill={WATER} opacity="0.45" />
      <circle cx="48" cy="84" r="12" fill={SKIN} />
      <path d="M62 86 C90 78 120 80 150 92" stroke={CLOTH} strokeWidth="20" fill="none" strokeLinecap="round" />
      <circle cx="150" cy="38" r="20" fill="#fff" stroke={LINE} strokeWidth="3" />
      <path d="M150 26 v12 l9 6" stroke={RED} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M34 66 l-6 -6 M48 62 v-8 M62 66 l6 -6" stroke={RED} strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  heatstroke: (
    <>
      <circle cx="40" cy="34" r="16" fill="#facc15" />
      <path d="M40 8 v6 M40 54 v6 M14 34 h6 M60 34 h6 M22 16 l4 4 M54 48 l4 4 M58 16 l-4 4 M26 48 l-4 4" stroke="#facc15" strokeWidth="3" strokeLinecap="round" />
      <path d="M80 30 h100 l-10 16 h-80z" fill={LINE} opacity="0.35" />
      <circle cx="126" cy="66" r="13" fill={SKIN} />
      <rect x="108" y="82" width="36" height="34" rx="12" fill={CLOTH} />
      <path d="M156 70 q6 -8 0 -16 M164 74 q10 -12 0 -26" stroke={WATER} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M94 62 c0 -5 4 -9 4 -9 s4 4 4 9 a4 4 0 0 1 -8 0z" fill={WATER} />
    </>
  ),
  bites: (
    <>
      <path d="M20 100 C40 80 60 120 80 100 S120 80 132 96" stroke="#65a30d" strokeWidth="12" fill="none" strokeLinecap="round" />
      <circle cx="136" cy="96" r="9" fill="#65a30d" />
      <circle cx="139" cy="93" r="2" fill="#fff" />
      <path d="M144 98 l8 2 m-8 -2 l7 5" stroke={RED} strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="142" cy="40" rx="16" ry="11" fill="#facc15" />
      <path d="M134 32 v16 M142 30 v20 M150 32 v16" stroke={LINE} strokeWidth="3" />
      <ellipse cx="136" cy="26" rx="9" ry="6" fill="#fff" opacity="0.85" />
      <ellipse cx="150" cy="26" rx="9" ry="6" fill="#fff" opacity="0.85" />
      <path d="M158 42 l8 3" stroke={LINE} strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
};

export default function FirstAidArt({ id, className = '' }) {
  return (
    <svg className={`fa-art ${className}`} viewBox="0 0 200 140" role="img" aria-hidden="true">
      <rect x="0" y="0" width="200" height="140" rx="18" className="fa-art-bg" />
      {ART[id] ?? ART.cpr}
    </svg>
  );
}
