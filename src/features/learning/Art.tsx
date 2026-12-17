import {
  Building2,
  Rocket,
  Handshake,
  Megaphone,
  ScanSearch,
  FileCheck2,
  Umbrella,
  Coins,
  UserRoundPlus,
  Laptop,
  Binoculars,
  LockKeyhole,
  ChartPie,
  ShieldCheck,
  BadgeEuro,
  TrendingUp,
  ChartNoAxesColumn,
  Crown,
  Anchor,
  Sprout,
  CheckCheck,
  Award,
  Eye,
  UsersRound,
  CloudLightning,
  TrendingDown,
  Waves,
  Hammer,
  Clock3,
  ChartSpline,
} from "lucide-react";
import { memo } from "react";
import { achievements, groups, type Badge } from "../../lib/achievements";
const icons = {
  office: Building2,
  product: Rocket,
  partner: Handshake,
  campaign: Megaphone,
  review: ScanSearch,
  claim: FileCheck2,
  treaty: Umbrella,
  invest: Coins,
  hire: UserRoundPlus,
  ship: Laptop,
  cause: Binoculars,
  measure: LockKeyhole,
  combined: ChartPie,
  buffer: ShieldCheck,
  profit: BadgeEuro,
  returns: TrendingUp,
  basket: ChartNoAxesColumn,
  gold: Crown,
  storm: Anchor,
  rebound: Sprout,
  clear: CheckCheck,
  grade: Award,
  forecast: Eye,
  teams: UsersRound,
  bankrupt: CloudLightning,
  upside: TrendingDown,
  thin: Waves,
  failed: Hammer,
  expired: Clock3,
  squeeze: ChartSpline,
};
export function Medal({ id, size = 64 }: { id: Badge; size?: number }) {
  const Icon = icons[id],
    group = groups.indexOf(achievements[id].group);
  const c = ["#48cbb1", "#79b8ff", "#ffc553", "#ba9df8", "#fb856f"][group],
    rim = group === 4 ? "#eb8b78" : "url(#kit-gold)";
  return (
    <svg
      className="kitMedal"
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 100 100"
    >
      <g stroke="#0f182b" strokeWidth="2" strokeLinejoin="round">
        <path
          fill={c}
          d="M25 51L9 88l17 -3 8 13 16 -34 17 34 8 -13 16 3 -16 -37z"
        />
        <path
          fill="#102035"
          opacity=".34"
          stroke="none"
          d="M27 57L16 84l12 -4 5 10 12 -23 21 23 7 -10 12 4 -14 -29z"
        />
        <path
          fill={rim}
          d="M50 3l11 6 13 1 7 11 8 9 -1 13 2 12 -9 9 -7 11 -13 1 -11 6 -11 -6 -13 -1 -7 -11 -9 -9 2 -12 -1 -13 8 -9 7 -11 13 -1Z"
        />
        <circle cx="50" cy="42" r="32" fill="#141e31" stroke="#753f2c" />
        <circle cx="50" cy="42" r="28" fill={c} fillOpacity=".26" stroke={c} />
        <path
          d="M25 43A25 25 0 0 1 73 32 L32 59Z"
          fill="#fff"
          opacity=".08"
          stroke="none"
        />
      </g>
      <Icon x="33" y="25" size={34} color="#fff1c1" />
      <use href="#kit-glint" x="19" y="20" />
      <use href="#kit-glint" x="81" y="62" />
    </svg>
  );
}
export function Skyline() {
  return (
    <div className="kitSky" aria-hidden="true">
      <svg>
        <use href="#kit-night" />
      </svg>
      <svg>
        <use href="#kit-fox" />
      </svg>
    </div>
  );
}
export const Artwork = memo(function Artwork() {
  return (
    <svg
      width="0"
      height="0"
      aria-hidden="true"
      style={{ position: "absolute" }}
    >
      <defs>
        <linearGradient id="kit-sky" x2="0" y2="1">
          <stop stopColor="#122344" />
          <stop offset=".58" stopColor="#285574" />
          <stop offset="1" stopColor="#edac73" />
        </linearGradient>
        <linearGradient id="kit-fur" x1="0" x2=".28" y2="1">
          <stop stopColor="#ffce6c" />
          <stop offset=".55" stopColor="#ff903d" />
          <stop offset="1" stopColor="#bb421a" />
        </linearGradient>
        <linearGradient id="kit-gold" x2=".3" y2="1">
          <stop stopColor="#fff5b0" />
          <stop offset=".28" stopColor="#ffce59" />
          <stop offset=".58" stopColor="#ba6718" />
          <stop offset=".77" stopColor="#ffd873" />
          <stop offset="1" stopColor="#dd8833" />
        </linearGradient>
        <pattern
          id="kit-window"
          width="14"
          height="14"
          patternUnits="userSpaceOnUse"
        >
          <rect width="14" height="14" fill="#192d47" />
          <path d="M1 1h3v5H1zM8 8h3v4H8z" fill="#547587" />
          <path d="M8 1h3v5H8z" fill="#fadb87" opacity=".8" />
        </pattern>
        <path
          id="kit-glint"
          d="M0 -7 Q.5 -.8 5 0Q1 .5 0 7 Q-.5 1 -5 0 Q-.6 -.5 0 -7"
          fill="#fff1ab"
        />
        <symbol
          id="kit-night"
          viewBox="0 0 360 160"
          preserveAspectRatio="xMidYMax slice"
        >
          <rect width="360" height="160" fill="url(#kit-sky)" />
          <circle cx="266" cy="69" r="44" fill="#fcdeb0" opacity=".08" />
          <path
            d="M280 42a28 28 0 1 0 13 43 26 26 0 0 1 -13 -43"
            fill="#ffeaaa"
          />
          <g fill="#f8eaca">
            <circle cx="30" cy="58" r="1" />
            <circle cx="71" cy="70" r="1.5" />
            <circle cx="115" cy="23" r=".8" />
            <circle cx="205" cy="42" r="1" />
            <circle cx="242" cy="31" r="1" />
            <circle cx="290" cy="17" r=".9" />
            <circle cx="329" cy="72" r="1" />
            <circle cx="313" cy="51" r="1.6" />
          </g>
          <use href="#kit-glint" x="48" y="74" />
          <use href="#kit-glint" x="226" y="55" />
          <use href="#kit-glint" x="300" y="30" />
          <path
            d="M0 94h86l-52 -3 -12 -3zm233 0h95l-26 -5 -12 1 -8 -2zm-227 -19h25l-31 -5z"
            fill="#d5ddde"
            opacity=".4"
          />
          <path
            d="M0 99l53 -17 40 23 23 -16 110 20 38 -10 16 6 80 -37v92H0"
            fill="#42637a"
          />
          <path
            d="M0 119v-18h42v8h22V88h4v-5h11v5h5v40H107V97h26v27h89v-20h17v18h40v-13h16V85h10v17h14V70h14v49h27v41H0"
            fill="#25435d"
          />
          <path
            d="M0 160V93h22v18h18v-8h8V94h16v33h16v-14h26v47zm208 0v-30h31v-13h25v-12h11v-5h6v5h12v18h20V91h18v24h7V82h22v78"
            fill="url(#kit-window)"
          />
          <path
            d="M0 149l18 -15 19 14v-7l19 -10 16 10v-8h25v20h130v-12h34v7l16 -12 12 9 23 -17 23 17v-6l25 -14v35H0"
            fill="#121e33"
          />
        </symbol>

        <symbol id="kit-fox" viewBox="0 0 190 166">
          <g
            stroke="#172134"
            strokeWidth="2.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          >
            <path
              fill="url(#kit-fur)"
              d="M133 166q12 -10 4 -33q-4 -24 32 -51q-2 17 10 34q21 35 -7 55"
            />
            <path
              fill="#fff0d5"
              stroke="none"
              d="M139 134q-4 -24 28 -49q-1 16 10 32l3 5 -10 -4 -6 15 -7 -10 -10 12 -1 -7z"
            />
            <path
              fill="#174653"
              d="M28 178l7 -37q2 -12 37 -23h42q21 5 30 15l13 42"
            />
            <path fill="#ffefdb" d="M62 120l26 51 31 -54 -14 -11z" />
            <path
              fill="#ffbc41"
              d="M84 139l-5 -9 12 -9 9 8 -8 10 4 20 -8 12 -9 -12z"
            />
            <path
              fill="#278182"
              d="M69 114l22 59 -38 -24 9 -5 -13 -10zM117 113l-29 61 39 -24 -8 -6 13 -10z"
            />
            <g transform="rotate(-5 92 80)">
              <path
                d="M47 64Q31 42 39 5Q60 8 79 32L112 32Q135 6 151 8Q156 38 139 71"
                fill="url(#kit-fur)"
              />
              <path
                fill="#582c38"
                stroke="none"
                d="M51 56q-8 -14 -7 -42q13 6 26 24zm67 -16q10 -16 27 -23q1 23 -11 43"
              />
              <path
                fill="#ed8071"
                stroke="none"
                d="M53 51l-4 -25 13 13zm73 -11 15 -13 -7 24"
              />
              <path
                fill="url(#kit-fur)"
                d="M46 59Q57 33 78 31L71 22Q84 22 91 28L93 20L104 31Q128 32 139 63L154 81L147 82L155 92Q138 106 112 114L89 126L54 113L28 91L36 85L28 84Z"
              />
              <path
                fill="#fff0d5"
                stroke="none"
                d="M31 91Q45 74 61 77q12 1 27 15q14 -21 38 -17l23 16q-15 14 -39 22l-21 11 -33 -12z"
              />
              <path
                fill="#f9ca98"
                stroke="none"
                d="M36 94q20 16 40 16l12 6 14 -5q25 -2 43 -16l-35 18 -21 11 -34 -12z"
              />
              <path fill="none" d="M52 56q4 -6 12 -4m39 0q6 -3 13 2" />
              <g fill="#fdf8e3" fillOpacity=".29" strokeWidth="3.5">
                <circle cx="60" cy="75" r="17" />
                <circle cx="110" cy="75" r="17" />
                <path
                  fill="none"
                  d="M78 73q7 -5 14 0m-49 -1 -5 -1m89 0 10 -2"
                />
              </g>
              <g fill="#1c2335" stroke="none">
                <ellipse cx="62" cy="74" rx="4" ry="7" />
                <ellipse cx="107" cy="74" rx="4" ry="7" />
              </g>
              <path
                fill="#192032"
                d="M79 88q6 -4 13 0q-1 6 -7 7q-6 -2 -6 -7z"
              />
              <path
                fill="#8f4740"
                strokeWidth="1.8"
                d="M76 99q8 6 20 -1q-8 17 -20 1z"
              />
              <path
                d="M48 72q2 -7 9 -9m41 9q2 -8 9 -9"
                stroke="#fff9dc"
                fill="none"
                opacity=".84"
              />
              <path
                stroke="#e9915e"
                d="M45 94l3 -2m2 5 3 -2m65 -1 3 -2m2 4 3 -2"
              />
            </g>
            <g transform="rotate(12 131 149)">
              <rect
                x="106"
                y="123"
                width="47"
                height="58"
                rx="4"
                fill="#cd6a33"
              />
              <path d="M111 128h37v45h-37z" fill="#fff0c8" stroke="none" />
              <rect
                x="122"
                y="120"
                width="16"
                height="10"
                rx="3"
                fill="#edac40"
              />
              <path
                d="M119 139h21m-21 6h14m-14 6h19"
                stroke="#9e7b66"
                strokeWidth="2"
              />
            </g>
            <path
              d="M26 166q-10 -25 12 -30q13 -4 23 9q11 6 -5 21m77 2q-3 -18 13 -21q16 -1 17 21"
              fill="#532f2d"
            />
            <path d="M41 150l-9 -34 3 -9 7 6 8 34" fill="#ffc34c" />
            <path
              d="M34 157q3 -14 14 -14q12 1 12 12M140 163q-1 -9 7 -10"
              fill="#532f2d"
            />
          </g>
        </symbol>
      </defs>
    </svg>
  );
});
