// Small isometric illustrations for the order counters.
function Parcel() {
  return <>
    <path fill="url(#box-left)" d="M15 28 49 44V80L17 64Q15 63 15 60Z"/>
    <path fill="url(#box-right)" d="M49 44 83 28V61Q83 63 80 65L49 80Z"/>
    <path fill="#b6adff" d="M15 28 49 12 83 28 49 45Z"/>
    <path fill="#e6e2ff" d="m29 21 10-4.5 34 16.8-10 5Z"/>
    <path fill="#cec5ff" d="M63 38.3 73 33.3V49L68 49 63 54Z"/>
    <path stroke="#d1cbff" strokeWidth="2.5" strokeLinecap="round" d="m22 54 8 4m-8 1 13 6"/>
    <path stroke="white" opacity=".45" fill="none" d="M15 28 49 45 83 28M49 45V80"/>
  </>;
}

function Clock() {
  return <g transform="rotate(-12 50 45)">
    <ellipse cx="53" cy="46" rx="32" ry="34" fill="url(#clock-side)"/>
    <ellipse cx="46" cy="45" rx="30" ry="34" fill="url(#clock-rim)" stroke="#ffe1a3"/>
    <ellipse cx="46" cy="45" rx="23.5" ry="27" fill="#e78a18"/>
    <ellipse cx="47.5" cy="46" rx="22.5" ry="26" fill="#fff5da"/>
    <path d="M46 26V45L58 53" stroke="#e78a18" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <circle cx="46" cy="45" r="3.6" fill="#f5aa24"/>
    <path stroke="#ffc456" strokeWidth="2.5" strokeLinecap="round" d="M29 45h2m32 0h2M46 64v2"/>
  </g>;
}

function Coin() {
  return <g transform="rotate(16 50 45)">
    <ellipse cx="54" cy="45" rx="32" ry="35" fill="url(#coin-side)"/>
    <ellipse cx="47" cy="45" rx="31" ry="35" fill="url(#coin-rim)" stroke="#9bf2d8"/>
    <ellipse cx="47" cy="45" rx="25.5" ry="29" fill="url(#coin)" stroke="#beffe6" strokeWidth="1.5"/>
    <path fill="none" stroke="#098b71" opacity=".5" strokeLinecap="round" strokeLinejoin="round" strokeWidth="6.5" d="m34 48 9 9 16-21"/>
    <path fill="none" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="6.5" d="m34 45 9 9 16-21"/>
  </g>;
}

function Truck() {
  return <g transform="translate(-3 2)">
    <path fill="#223b86" d="m9 49 53 26 35-18-54-22Z"/>
    <path fill="#3057bc" d="M54 71v5l22-11v-5Z"/>
    {[24,59,82].map((x,i) => <g key={x} transform={'translate(' + x + ' ' + [56,72,61][i] + ') skewY(18)'}>
      <ellipse cx="4" cy="-3" rx="7" ry="8.5" fill="#1e3d84"/>
      <ellipse rx="7" ry="8.5" fill="#36509a"/>
      <ellipse rx="3.3" ry="4" fill="#c6deff"/>
    </g>)}
    <path fill="url(#van)" d="M8 26 45 44V69L8 51Z"/>
    <path fill="#366edd" d="M45 44 77 28V52L45 69Z"/>
    <path fill="#98ceff" d="M8 26 40 10 77 28 45 44Z"/>
    <path d="M48 48 63 55 68 67V78L64 76Q60 59 51 68L48 67Z" fill="#5597f8"/>
    <path fill="#addaff" d="M48 48 77 34 91 41 63 55Z"/>
    <path fill="#3373dc" d="M63 55 91 41 97 53V64L68 78V67Z"/>
    <path fill="#214495" d="M66 56 90 44 94 52 70 64Z"/>
    <path fill="#335ab6" d="M51 52 61 57 64 65 51 59Z"/>
    <path d="m71 70 5-2.5m13-6.5 5-2.5" stroke="#fff7d7" strokeWidth="3"/>
    <path stroke="#d3eeff" strokeWidth="2.5" strokeLinecap="round" d="m18 40 16 8m-13-1 10 5"/>
  </g>;
}

const gradients = {
  "box-left": ["#ab9fff", "#7256f5"], "box-right": ["#785bfb", "#4530c3"],
  "clock-side": ["#ffd66e", "#eb8c18"], "clock-rim": ["#ffe095", "#ffb32d"],
  "coin-side": ["#33d8a2", "#09856d"], "coin-rim": ["#97f2cf", "#29c7a0"],
  coin: ["#22b789", "#45e9bc"], van: ["#82c1ff", "#4483f2"],
};

export default function Illustration({ index }) {
  const Drawing = [Parcel, Clock, Coin, Truck][index];
  return <svg className="art" viewBox="0 0 100 96" aria-hidden="true">
    <defs>
      {Object.entries(gradients).slice(...[[0, 2], [2, 4], [4, 7], [7, 8]][index]).map(([id, colors]) =>
        <linearGradient key={id} id={id} x2=".35" y2="1">
          <stop stopColor={colors[0]} /><stop offset="1" stopColor={colors[1]} />
        </linearGradient>)}
    </defs>
    <ellipse cx="51" cy="80" rx="32" ry="5" fill="currentColor" opacity=".22" style={{filter:"blur(4px)"}} />
    <path fill="currentColor" opacity=".6" d="m12 8 1.6 5 5 1.6-5 1.6-1.6 5-1.6-5-5-1.6 5-1.6Zm75 7 1 3.5 3.5 1-3.5 1-1 3.5-1-3.5-3.5-1 3.5-1Z" />
    <circle cx="89" cy="71" r="2.4" fill="currentColor" opacity=".45"/>
    <Drawing />
  </svg>;
}
