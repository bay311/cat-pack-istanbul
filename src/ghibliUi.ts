import { BreedId } from './types';

export function getCatPortraitSVG(id: BreedId): string {
  switch (id) {
    case 'ragdoll':
      return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="38" fill="#efe2cc" stroke="#5c3d24" stroke-width="2.5"/>
        <path d="M18 32 L24 12 L36 24 Q40 22 44 24 L56 12 L62 32 Q66 46 58 58 Q40 66 22 58 Q14 46 18 32Z" fill="#f5e9d6" stroke="#5c3d24" stroke-width="2"/>
        <path d="M24 12 L34 23 L21 29 Z" fill="#8b6346" stroke="#5c3d24" stroke-width="1.5"/>
        <path d="M56 12 L46 23 L59 29 Z" fill="#8b6346" stroke="#5c3d24" stroke-width="1.5"/>
        <ellipse cx="40" cy="44" rx="14" ry="11" fill="#9c7352" opacity="0.85"/>
        <circle cx="31" cy="39" r="4.5" fill="#38bdf8" stroke="#3b2614" stroke-width="1.2"/>
        <circle cx="49" cy="39" r="4.5" fill="#38bdf8" stroke="#3b2614" stroke-width="1.2"/>
        <circle cx="31" cy="39" r="2" fill="#111"/>
        <circle cx="49" cy="39" r="2" fill="#111"/>
        <circle cx="32.2" cy="37.8" r="1" fill="#fff"/>
        <circle cx="50.2" cy="37.8" r="1" fill="#fff"/>
        <path d="M37 46 L43 46 L40 49 Z" fill="#d98a82"/>
        <path d="M40 49 Q36 53 33 50 M40 49 Q44 53 47 50" fill="none" stroke="#3b2614" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
    case 'maine_coon':
      return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="38" fill="#f5deb3" stroke="#5c3d24" stroke-width="2.5"/>
        <path d="M16 33 L21 8 L35 23 Q40 21 45 23 L59 8 L64 33 Q69 48 59 60 Q40 68 21 60 Q11 48 16 33Z" fill="#d96b27" stroke="#5c3d24" stroke-width="2"/>
        <path d="M21 8 L19 3 M59 8 L61 3" stroke="#5c3d24" stroke-width="2" stroke-linecap="round"/>
        <path d="M37 24 L40 31 L43 24 M32 25 L35 30 M48 25 L45 30" stroke="#8c370b" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        <ellipse cx="40" cy="48" rx="11" ry="8" fill="#f8dec0"/>
        <circle cx="31" cy="39" r="4.3" fill="#f59e0b" stroke="#3b2614" stroke-width="1.2"/>
        <circle cx="49" cy="39" r="4.3" fill="#f59e0b" stroke="#3b2614" stroke-width="1.2"/>
        <circle cx="31" cy="39" r="1.8" fill="#111"/>
        <circle cx="49" cy="39" r="1.8" fill="#111"/>
        <circle cx="32.2" cy="37.8" r="1" fill="#fff"/>
        <circle cx="50.2" cy="37.8" r="1" fill="#fff"/>
        <path d="M37 46 L43 46 L40 49 Z" fill="#c9655b"/>
        <path d="M40 49 Q36 53 33 50 M40 49 Q44 53 47 50" fill="none" stroke="#3b2614" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
    case 'turkish_van':
      return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="38" fill="#e6f0ec" stroke="#5c3d24" stroke-width="2.5"/>
        <path d="M18 33 L24 12 L36 24 Q40 22 44 24 L56 12 L62 33 Q65 47 57 59 Q40 66 23 59 Q15 47 18 33Z" fill="#ffffff" stroke="#5c3d24" stroke-width="2"/>
        <path d="M24 12 L35 23 L22 29 Z" fill="#c84b1f" stroke="#5c3d24" stroke-width="1.5"/>
        <path d="M56 12 L45 23 L58 29 Z" fill="#c84b1f" stroke="#5c3d24" stroke-width="1.5"/>
        <circle cx="31" cy="39" r="4.3" fill="#38bdf8" stroke="#3b2614" stroke-width="1.2"/>
        <circle cx="49" cy="39" r="4.3" fill="#eab308" stroke="#3b2614" stroke-width="1.2"/>
        <circle cx="31" cy="39" r="1.8" fill="#111"/>
        <circle cx="49" cy="39" r="1.8" fill="#111"/>
        <circle cx="32.2" cy="37.8" r="1" fill="#fff"/>
        <circle cx="50.2" cy="37.8" r="1" fill="#fff"/>
        <path d="M37 46 L43 46 L40 49 Z" fill="#f09ca2"/>
        <path d="M40 49 Q36 53 33 50 M40 49 Q44 53 47 50" fill="none" stroke="#3b2614" stroke-width="1.5" stroke-linecap="round"/>
      </svg>`;
    case 'tuxedo':
      return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="38" fill="#dbe4ee" stroke="#5c3d24" stroke-width="2.5"/>
        <path d="M18 33 L24 12 L36 24 Q40 22 44 24 L56 12 L62 33 Q65 47 57 59 Q40 66 23 59 Q15 47 18 33Z" fill="#22262e" stroke="#111" stroke-width="2"/>
        <path d="M29 45 Q40 40 51 45 Q53 58 40 63 Q27 58 29 45Z" fill="#f8fafc"/>
        <circle cx="31" cy="39" r="4.3" fill="#4ade80" stroke="#111" stroke-width="1.2"/>
        <circle cx="49" cy="39" r="4.3" fill="#4ade80" stroke="#111" stroke-width="1.2"/>
        <circle cx="31" cy="39" r="1.8" fill="#111"/>
        <circle cx="49" cy="39" r="1.8" fill="#111"/>
        <path d="M37 47 L43 47 L40 50 Z" fill="#e29587"/>
      </svg>`;
    case 'calico':
      return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="38" fill="#f5ead8" stroke="#5c3d24" stroke-width="2.5"/>
        <path d="M18 33 L24 12 L36 24 Q40 22 44 24 L56 12 L62 33 Q65 47 57 59 Q40 66 23 59 Q15 47 18 33Z" fill="#fffaf0" stroke="#5c3d24" stroke-width="2"/>
        <path d="M20 26 Q32 22 36 36 Q24 40 18 33Z" fill="#d97724"/>
        <path d="M44 24 Q58 20 62 34 Q50 38 44 24Z" fill="#27272a"/>
        <circle cx="31" cy="39" r="4.3" fill="#d97706" stroke="#3b2614" stroke-width="1.2"/>
        <circle cx="49" cy="39" r="4.3" fill="#d97706" stroke="#3b2614" stroke-width="1.2"/>
        <circle cx="31" cy="39" r="1.8" fill="#111"/>
        <circle cx="49" cy="39" r="1.8" fill="#111"/>
        <path d="M37 46 L43 46 L40 49 Z" fill="#e58e88"/>
      </svg>`;
  }
}

export const GHIBLI_ICONS = {
  meow: `<svg viewBox="0 0 36 36" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
    <path d="M9 17 L11 8 L16 13 Q18 12 20 13 L25 8 L27 17 Q29 24 18 27 Q7 24 9 17Z" fill="#f5deb3" stroke="#4a3018" stroke-width="1.8"/>
    <circle cx="14" cy="18" r="1.4" fill="#4a3018"/>
    <circle cx="22" cy="18" r="1.4" fill="#4a3018"/>
    <path d="M16 21 Q18 23 20 21" fill="none" stroke="#4a3018" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M29 12 Q33 15 30 19" fill="none" stroke="#d97706" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  scent: `<svg viewBox="0 0 36 36" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
    <path d="M7 22 Q13 15 18 20 Q23 25 29 16" fill="none" stroke="#d97706" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M9 14 Q15 8 20 13 Q25 18 30 10" fill="none" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>
    <circle cx="29" cy="16" r="2.2" fill="#fbbf24"/>
  </svg>`,
  pounce: `<svg viewBox="0 0 36 36" width="26" height="26" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="18" cy="22" rx="7" ry="5.5" fill="#4a3018"/>
    <circle cx="10" cy="14" r="3" fill="#4a3018"/>
    <circle cx="15.5" cy="11" r="3" fill="#4a3018"/>
    <circle cx="21.5" cy="11" r="3" fill="#4a3018"/>
    <circle cx="26.5" cy="14" r="3" fill="#4a3018"/>
  </svg>`,
  jump: `<svg viewBox="0 0 36 36" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
    <path d="M18 7 L18 28 M11 14 L18 7 L25 14" fill="none" stroke="#4a3018" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
};
