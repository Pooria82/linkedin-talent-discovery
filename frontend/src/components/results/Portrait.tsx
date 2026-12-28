import { memo } from 'react';
import { getInitials } from '../../utils/formatters';
import type { ProfileSummary } from '../../types';

// Decorative illustrations use only the demo identifier. Never infer appearance from profile data.
const palettes = [
  ['#dfe5ff', '#b56947', '#2a293c', '#5054a0'],
  ['#fbe1cf', '#f3b88e', '#422f3b', '#af4b4c'],
  ['#d2ece5', '#835040', '#242739', '#176968'],
  ['#ede3ff', '#e5a078', '#402e3f', '#684894'],
  ['#ffedc5', '#a65f3c', '#292436', '#267484'],
  ['#f6dce7', '#f1b58d', '#853f2c', '#6a4364'],
  ['#d7e8f4', '#c47b56', '#3b2930', '#36567e'],
  ['#dfeacc', '#ffcb9d', '#443546', '#506a45'],
];
const haircuts = [
  'M17 31Q10 10 24 11Q35 1 43 12Q55 13 47 31L44 25L43 19Q28 25 21 21Z',
  'M15 36Q8 10 29 9Q48 6 50 31L45 31Q40 26 39 17Q35 25 21 27L18 37Z',
  'M16 32C10 29 10 20 14 19Q12 10 21 11Q24 4 31 8Q39 3 43 11Q52 10 50 20Q56 24 48 32L43 24Q39 25 38 21Q33 25 27 21Q23 25 20 23Z',
  'M16 33Q10 9 31 9Q52 9 48 32Q39 29 31 18Q27 26 17 30Z',
  'M16 32Q13 10 31 11Q51 10 48 32L44 25L43 19L22 18L20 26Z',
  'M16 33Q8 11 30 9Q52 8 49 32L45 28L42 22L40 25H25L24 21L22 25L19 25Z',
];
export const Portrait = memo(function Portrait({ profile }: { profile: ProfileSummary }) {
  const number = /^demo-(\d+)$/.exec(profile.id);
  if (!number || !Number.isSafeInteger(Number(number[1])) || Number(number[1]) < 1)
    return (
      <span className="portrait initials" aria-hidden="true">
        {getInitials(profile.fullName)}
      </span>
    );
  const i = Number(number[1]) - 1;
  const style = i % haircuts.length;
  const [paper, skin, hair, shirt] = palettes[(i + Math.floor(i / 8) * 3) % palettes.length];
  return (
    <svg viewBox="0 0 64 64" className="portrait" aria-hidden="true">
      <rect width="64" height="64" fill={paper} />
      {style % 2 === 1 && <path fill={hair} d="M14 30Q12 10 32 10Q51 10 50 28Q50 40 56 48Q40 56 9 48Z" />}
      {style === 3 && <circle cx="40" cy="12" r="10" fill={hair} />}
      <path fill={shirt} d="M4 67Q6 48 28 47H36Q57 48 60 67" />
      <path fill={skin} d="M26 39H38V48Q32 58 26 48Z" />
      <path opacity=".23" fill={hair} d="M26 41H38L26 48Z" />
      <path
        fill={skin}
        d="M18 29C11 25 12 38 19 36Q22 45 32 45Q43 45 45 36C52 37 53 24 46 29Q49 13 32 13Q15 13 18 29"
      />
      <path fill={hair} d={haircuts[style]} />
      {style === 4 && <path d="M19 33Q24 39 32 39Q41 39 45 33Q43 46 32 46Q21 46 19 33" fill={hair} />}
      <g stroke="#28222b" strokeLinecap="round" fill="none">
        <path d="M22 27Q25 25 28 27M36 27Q39 25 42 27" strokeWidth="1.5" />
        <path d="M25 31v1m14-1v1" strokeWidth="2.4" />
        <path d="M32 31l-1 4h2" opacity=".58" />
        <path d="M29 38q3 2 6 0" strokeWidth="1.4" />
        {i % 4 === 0 && (
          <g strokeWidth="1.6">
            <circle cx="25" cy="31" r="5" />
            <circle cx="39" cy="31" r="5" />
            <path d="M30 31h4" />
          </g>
        )}
      </g>
      {style % 2 === 1 && <path fill="#fffdf3" d="M25 47L32 53L25 56L21 48ZM39 47L32 53L39 56L43 48Z" />}
    </svg>
  );
});
