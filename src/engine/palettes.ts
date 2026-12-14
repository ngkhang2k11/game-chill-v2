import { Season } from '../types/game';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface SkyPalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  farHill: string;
  midHill: string;
  cloudLight: string;
  cloudShade: string;
  sunColor: string;
  moonColor: string;
  ambientTint: string;
  ambientAlpha: number;
}

export interface SeasonPalette {
  grassBase: string[];
  grassTip: string[];
  soilTop: string;
  soilDeep: string;
  trunkDark: string;
  trunkLight: string;
  foliageCommon: string[];
  foliageAccent: string[];
  leafDropColors: string[];
  fruitColors: Array<{ body: string; highlight: string }>;
  waterSurface: string;
  waterDeep: string;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function lerpColor(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const c1 = hexToRgb(a);
  const c2 = hexToRgb(b);
  return rgbToHex({
    r: c1.r + (c2.r - c1.r) * clamped,
    g: c1.g + (c2.g - c1.g) * clamped,
    b: c1.b + (c2.b - c1.b) * clamped,
  });
}

export function darkenColor(hex: string, amount: number): string {
  return lerpColor(hex, '#080c14', amount);
}

export function lightenColor(hex: string, amount: number): string {
  return lerpColor(hex, '#fffdf5', amount);
}

interface SkyKeyframe {
  t: number;
  palette: SkyPalette;
}

const SKY_KEYFRAMES_BY_SEASON: Record<Season, SkyKeyframe[]> = {
  spring: [
    {
      t: 0.0, // Midnight
      palette: {
        skyTop: '#0b1024',
        skyMid: '#15203d',
        skyHorizon: '#233559',
        farHill: '#17233b',
        midHill: '#111b2e',
        cloudLight: '#33466b',
        cloudShade: '#1d2b47',
        sunColor: '#fde68a',
        moonColor: '#eef6ff',
        ambientTint: '#0d152c',
        ambientAlpha: 0.44,
      },
    },
    {
      t: 0.25, // Dawn
      palette: {
        skyTop: '#4c5f8f',
        skyMid: '#9c7ea3',
        skyHorizon: '#f5b895',
        farHill: '#5c6684',
        midHill: '#3f4f63',
        cloudLight: '#ffd9c7',
        cloudShade: '#9784a6',
        sunColor: '#ffd485',
        moonColor: '#eef6ff',
        ambientTint: '#f2a68d',
        ambientAlpha: 0.14,
      },
    },
    {
      t: 0.45, // Morning / Sunny
      palette: {
        skyTop: '#5aa6e0',
        skyMid: '#8ec9ef',
        skyHorizon: '#cdebf7',
        farHill: '#74a8b8',
        midHill: '#548c8a',
        cloudLight: '#ffffff',
        cloudShade: '#bfd6ea',
        sunColor: '#fff5ba',
        moonColor: '#eef6ff',
        ambientTint: '#fffbe6',
        ambientAlpha: 0.04,
      },
    },
    {
      t: 0.62, // Afternoon
      palette: {
        skyTop: '#4e9bd9',
        skyMid: '#84c1eb',
        skyHorizon: '#c5e6f5',
        farHill: '#6ea0b0',
        midHill: '#4e8584',
        cloudLight: '#fffdf7',
        cloudShade: '#b8cfe4',
        sunColor: '#fff0a8',
        moonColor: '#eef6ff',
        ambientTint: '#fff3d1',
        ambientAlpha: 0.05,
      },
    },
    {
      t: 0.75, // Dusk / Golden Hour
      palette: {
        skyTop: '#3e4273',
        skyMid: '#b56c7d',
        skyHorizon: '#f5a776',
        farHill: '#634f6e',
        midHill: '#443d52',
        cloudLight: '#ffc9a6',
        cloudShade: '#7d5a73',
        sunColor: '#ffb76b',
        moonColor: '#eef6ff',
        ambientTint: '#ea7a59',
        ambientAlpha: 0.2,
      },
    },
    {
      t: 0.88, // Twilight
      palette: {
        skyTop: '#131b38',
        skyMid: '#263059',
        skyHorizon: '#4e4873',
        farHill: '#222845',
        midHill: '#171e33',
        cloudLight: '#4e527a',
        cloudShade: '#282d4d',
        sunColor: '#ffb76b',
        moonColor: '#eef6ff',
        ambientTint: '#171e3b',
        ambientAlpha: 0.36,
      },
    },
    {
      t: 1.0,
      palette: {
        skyTop: '#0b1024',
        skyMid: '#15203d',
        skyHorizon: '#233559',
        farHill: '#17233b',
        midHill: '#111b2e',
        cloudLight: '#33466b',
        cloudShade: '#1d2b47',
        sunColor: '#fde68a',
        moonColor: '#eef6ff',
        ambientTint: '#0d152c',
        ambientAlpha: 0.44,
      },
    },
  ],
  summer: [
    {
      t: 0.0,
      palette: {
        skyTop: '#091124',
        skyMid: '#122240',
        skyHorizon: '#1f385c',
        farHill: '#14263b',
        midHill: '#0e1d2e',
        cloudLight: '#2f496e',
        cloudShade: '#1b2c47',
        sunColor: '#fde68a',
        moonColor: '#f5f9ff',
        ambientTint: '#0b152b',
        ambientAlpha: 0.42,
      },
    },
    {
      t: 0.25,
      palette: {
        skyTop: '#3e629c',
        skyMid: '#80a3bd',
        skyHorizon: '#fce1a6',
        farHill: '#577a87',
        midHill: '#3d6366',
        cloudLight: '#fff0d4',
        cloudShade: '#8fa4ba',
        sunColor: '#ffe082',
        moonColor: '#f5f9ff',
        ambientTint: '#ffd28c',
        ambientAlpha: 0.12,
      },
    },
    {
      t: 0.45,
      palette: {
        skyTop: '#318ce0',
        skyMid: '#68b9f2',
        skyHorizon: '#b9e7fa',
        farHill: '#5ca0ad',
        midHill: '#3e8077',
        cloudLight: '#ffffff',
        cloudShade: '#b4d2eb',
        sunColor: '#fff9c4',
        moonColor: '#f5f9ff',
        ambientTint: '#fffbe0',
        ambientAlpha: 0.03,
      },
    },
    {
      t: 0.62,
      palette: {
        skyTop: '#2b82d6',
        skyMid: '#61b1eb',
        skyHorizon: '#bce2f5',
        farHill: '#5b9ba3',
        midHill: '#3b7a6f',
        cloudLight: '#fffef7',
        cloudShade: '#accbe3',
        sunColor: '#fff2a6',
        moonColor: '#f5f9ff',
        ambientTint: '#ffeeb8',
        ambientAlpha: 0.05,
      },
    },
    {
      t: 0.75,
      palette: {
        skyTop: '#3a3b73',
        skyMid: '#c96f6b',
        skyHorizon: '#ffbb6e',
        farHill: '#66526b',
        midHill: '#453e4f',
        cloudLight: '#ffd299',
        cloudShade: '#875c6e',
        sunColor: '#ff9e52',
        moonColor: '#f5f9ff',
        ambientTint: '#f27d42',
        ambientAlpha: 0.22,
      },
    },
    {
      t: 0.88,
      palette: {
        skyTop: '#101936',
        skyMid: '#232e57',
        skyHorizon: '#424770',
        farHill: '#1d2742',
        midHill: '#141c30',
        cloudLight: '#424d73',
        cloudShade: '#232b47',
        sunColor: '#ff9e52',
        moonColor: '#f5f9ff',
        ambientTint: '#141c38',
        ambientAlpha: 0.36,
      },
    },
    {
      t: 1.0,
      palette: {
        skyTop: '#091124',
        skyMid: '#122240',
        skyHorizon: '#1f385c',
        farHill: '#14263b',
        midHill: '#0e1d2e',
        cloudLight: '#2f496e',
        cloudShade: '#1b2c47',
        sunColor: '#fde68a',
        moonColor: '#f5f9ff',
        ambientTint: '#0b152b',
        ambientAlpha: 0.42,
      },
    },
  ],
  autumn: [
    {
      t: 0.0,
      palette: {
        skyTop: '#0f1021',
        skyMid: '#1e213d',
        skyHorizon: '#333454',
        farHill: '#212238',
        midHill: '#18192b',
        cloudLight: '#434566',
        cloudShade: '#272842',
        sunColor: '#fde68a',
        moonColor: '#fff5e4',
        ambientTint: '#141326',
        ambientAlpha: 0.45,
      },
    },
    {
      t: 0.25,
      palette: {
        skyTop: '#565985',
        skyMid: '#b57b7e',
        skyHorizon: '#f5c28e',
        farHill: '#705d6e',
        midHill: '#524752',
        cloudLight: '#ffe0bd',
        cloudShade: '#9e7c84',
        sunColor: '#ffd280',
        moonColor: '#fff5e4',
        ambientTint: '#eba373',
        ambientAlpha: 0.16,
      },
    },
    {
      t: 0.45,
      palette: {
        skyTop: '#5992c7',
        skyMid: '#92bddb',
        skyHorizon: '#e3e4d8',
        farHill: '#8a9199',
        midHill: '#6b6d6b',
        cloudLight: '#fffaf0',
        cloudShade: '#c2c8cf',
        sunColor: '#ffefb8',
        moonColor: '#fff5e4',
        ambientTint: '#ffd9a3',
        ambientAlpha: 0.08,
      },
    },
    {
      t: 0.62,
      palette: {
        skyTop: '#5484b5',
        skyMid: '#8fb5cf',
        skyHorizon: '#e6dcc8',
        farHill: '#8a898c',
        midHill: '#6e6862',
        cloudLight: '#fff7e8',
        cloudShade: '#bfbfc4',
        sunColor: '#ffe39c',
        moonColor: '#fff5e4',
        ambientTint: '#f5c284',
        ambientAlpha: 0.11,
      },
    },
    {
      t: 0.75,
      palette: {
        skyTop: '#45355c',
        skyMid: '#bf5e58',
        skyHorizon: '#f79f5c',
        farHill: '#694652',
        midHill: '#4a343b',
        cloudLight: '#ffbe8a',
        cloudShade: '#824b59',
        sunColor: '#ff8e47',
        moonColor: '#fff5e4',
        ambientTint: '#d9693d',
        ambientAlpha: 0.24,
      },
    },
    {
      t: 0.88,
      palette: {
        skyTop: '#1a1833',
        skyMid: '#30294f',
        skyHorizon: '#593e5c',
        farHill: '#2b243d',
        midHill: '#1d192b',
        cloudLight: '#544363',
        cloudShade: '#2e253d',
        sunColor: '#ff8e47',
        moonColor: '#fff5e4',
        ambientTint: '#1f1933',
        ambientAlpha: 0.38,
      },
    },
    {
      t: 1.0,
      palette: {
        skyTop: '#0f1021',
        skyMid: '#1e213d',
        skyHorizon: '#333454',
        farHill: '#212238',
        midHill: '#18192b',
        cloudLight: '#434566',
        cloudShade: '#272842',
        sunColor: '#fde68a',
        moonColor: '#fff5e4',
        ambientTint: '#141326',
        ambientAlpha: 0.45,
      },
    },
  ],
  winter: [
    {
      t: 0.0,
      palette: {
        skyTop: '#0a1224',
        skyMid: '#172642',
        skyHorizon: '#2b4063',
        farHill: '#20314d',
        midHill: '#16243b',
        cloudLight: '#3c5378',
        cloudShade: '#223352',
        sunColor: '#fff2cc',
        moonColor: '#f0f7ff',
        ambientTint: '#101d36',
        ambientAlpha: 0.4,
      },
    },
    {
      t: 0.25,
      palette: {
        skyTop: '#556c96',
        skyMid: '#98a6c9',
        skyHorizon: '#ebd1d8',
        farHill: '#7c8ca8',
        midHill: '#5e708c',
        cloudLight: '#fff0f5',
        cloudShade: '#9aa5bf',
        sunColor: '#ffe8c2',
        moonColor: '#f0f7ff',
        ambientTint: '#d6cbe8',
        ambientAlpha: 0.14,
      },
    },
    {
      t: 0.45,
      palette: {
        skyTop: '#72a3cf',
        skyMid: '#a7cde8',
        skyHorizon: '#e1eef7',
        farHill: '#9ab4cc',
        midHill: '#7d9ab5',
        cloudLight: '#ffffff',
        cloudShade: '#cadbe8',
        sunColor: '#fffbe6',
        moonColor: '#f0f7ff',
        ambientTint: '#d9ecff',
        ambientAlpha: 0.06,
      },
    },
    {
      t: 0.62,
      palette: {
        skyTop: '#6c9ac7',
        skyMid: '#a1c4e0',
        skyHorizon: '#dcebf5',
        farHill: '#94adc4',
        midHill: '#7691ab',
        cloudLight: '#fcfdff',
        cloudShade: '#c2d3e3',
        sunColor: '#fff5d6',
        moonColor: '#f0f7ff',
        ambientTint: '#cfe2f7',
        ambientAlpha: 0.08,
      },
    },
    {
      t: 0.75,
      palette: {
        skyTop: '#474f7d',
        skyMid: '#997599',
        skyHorizon: '#eab6b0',
        farHill: '#6c6887',
        midHill: '#4f516e',
        cloudLight: '#ffd9d6',
        cloudShade: '#7e7091',
        sunColor: '#ffbfa3',
        moonColor: '#f0f7ff',
        ambientTint: '#b88ca8',
        ambientAlpha: 0.18,
      },
    },
    {
      t: 0.88,
      palette: {
        skyTop: '#141e38',
        skyMid: '#263459',
        skyHorizon: '#48527a',
        farHill: '#283654',
        midHill: '#1b2740',
        cloudLight: '#4e5d82',
        cloudShade: '#2a3757',
        sunColor: '#ffbfa3',
        moonColor: '#f0f7ff',
        ambientTint: '#182442',
        ambientAlpha: 0.34,
      },
    },
    {
      t: 1.0,
      palette: {
        skyTop: '#0a1224',
        skyMid: '#172642',
        skyHorizon: '#2b4063',
        farHill: '#20314d',
        midHill: '#16243b',
        cloudLight: '#3c5378',
        cloudShade: '#223352',
        sunColor: '#fff2cc',
        moonColor: '#f0f7ff',
        ambientTint: '#101d36',
        ambientAlpha: 0.4,
      },
    },
  ],
};

export const SEASON_PALETTES: Record<Season, SeasonPalette> = {
  spring: {
    grassBase: ['#2b3d38', '#31453e', '#22302c'],
    grassTip: ['#465e54', '#526b60', '#3a4f47'],
    soilTop: '#292221',
    soilDeep: '#171314',
    trunkDark: '#261e1d',
    trunkLight: '#3b302e',
    foliageCommon: ['#2c423b', '#385249', '#1f302b'],
    foliageAccent: ['#8f6a7a', '#a68291', '#6b4d5a'],
    leafDropColors: ['#9e7d8b', '#b89aa7', '#536b60'],
    fruitColors: [
      { body: '#8c4650', highlight: '#b56e78' },
      { body: '#8f6948', highlight: '#b58e6b' },
    ],
    waterSurface: '#3e5969',
    waterDeep: '#1e303b',
  },
  summer: {
    grassBase: ['#22382c', '#294234', '#1a2b22'],
    grassTip: ['#3a5744', '#466651', '#2f4738'],
    soilTop: '#261f1b',
    soilDeep: '#14100f',
    trunkDark: '#211917',
    trunkLight: '#362925',
    foliageCommon: ['#1f382b', '#2b4a3a', '#15261e'],
    foliageAccent: ['#385443', '#496955', '#294032'],
    leafDropColors: ['#3f5c49', '#2e4537', '#52705d'],
    fruitColors: [
      { body: '#80383b', highlight: '#a65659' },
      { body: '#8c723e', highlight: '#b0945d' },
    ],
    waterSurface: '#324d5c',
    waterDeep: '#182833',
  },
  autumn: {
    grassBase: ['#423929', '#4d4230', '#332b1f'],
    grassTip: ['#63543b', '#705f43', '#524430'],
    soilTop: '#261e1a',
    soilDeep: '#14100e',
    trunkDark: '#211815',
    trunkLight: '#382a24',
    foliageCommon: ['#6e3f2c', '#824f36', '#522c1f'],
    foliageAccent: ['#8c6632', '#6e2d2c', '#7a492b'],
    leafDropColors: ['#7d4a31', '#8f6b38', '#633029', '#704f35'],
    fruitColors: [
      { body: '#7d3a27', highlight: '#a65a44' },
      { body: '#6e282b', highlight: '#944447' },
    ],
    waterSurface: '#3b4e5c',
    waterDeep: '#1c2833',
  },
  winter: {
    grassBase: ['#45515e', '#505d6b', '#36404a'],
    grassTip: ['#6b7a8a', '#7c8b9c', '#576573'],
    soilTop: '#282f38',
    soilDeep: '#161a21',
    trunkDark: '#212024',
    trunkLight: '#36343b',
    foliageCommon: ['#253838', '#314747', '#1a2929'],
    foliageAccent: ['#7b8a99', '#94a3b3', '#5c6b7a'],
    leafDropColors: ['#9aa8b8', '#b4c2d1', '#7a8896'],
    fruitColors: [
      { body: '#7a313a', highlight: '#a34e58' },
    ],
    waterSurface: '#465b6e',
    waterDeep: '#223140',
  },
};

export function sampleSkyPalette(
  season: Season,
  timeOfDay: number,
  cloudCover: number,
  rainIntensity: number
): SkyPalette {
  const frames = SKY_KEYFRAMES_BY_SEASON[season];
  const wrapped = ((timeOfDay % 1) + 1) % 1;

  let prev = frames[0];
  let next = frames[frames.length - 1];
  for (let i = 0; i < frames.length - 1; i++) {
    if (wrapped >= frames[i].t && wrapped <= frames[i + 1].t) {
      prev = frames[i];
      next = frames[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, next.t - prev.t);
  const t = (wrapped - prev.t) / span;

  let skyTop = lerpColor(prev.palette.skyTop, next.palette.skyTop, t);
  let skyMid = lerpColor(prev.palette.skyMid, next.palette.skyMid, t);
  let skyHorizon = lerpColor(prev.palette.skyHorizon, next.palette.skyHorizon, t);
  let farHill = lerpColor(prev.palette.farHill, next.palette.farHill, t);
  let midHill = lerpColor(prev.palette.midHill, next.palette.midHill, t);
  let cloudLight = lerpColor(prev.palette.cloudLight, next.palette.cloudLight, t);
  let cloudShade = lerpColor(prev.palette.cloudShade, next.palette.cloudShade, t);
  const sunColor = lerpColor(prev.palette.sunColor, next.palette.sunColor, t);
  const moonColor = lerpColor(prev.palette.moonColor, next.palette.moonColor, t);
  let ambientTint = lerpColor(prev.palette.ambientTint, next.palette.ambientTint, t);
  let ambientAlpha = prev.palette.ambientAlpha + (next.palette.ambientAlpha - prev.palette.ambientAlpha) * t;

  // Apply deep melancholic dusk/ash veil across all times of day
  const gloomSkyTop = '#0b101a';
  const gloomSkyMid = '#192230';
  const gloomHorizon = '#2c3747';
  skyTop = lerpColor(skyTop, gloomSkyTop, 0.48);
  skyMid = lerpColor(skyMid, gloomSkyMid, 0.46);
  skyHorizon = lerpColor(skyHorizon, gloomHorizon, 0.42);
  farHill = lerpColor(farHill, '#19212e', 0.48);
  midHill = lerpColor(midHill, '#111722', 0.52);
  cloudLight = lerpColor(cloudLight, '#6e7c8f', 0.52);
  cloudShade = lerpColor(cloudShade, '#2b3647', 0.56);
  ambientTint = lerpColor(ambientTint, '#0e1421', 0.55);
  ambientAlpha = Math.min(0.68, ambientAlpha + 0.14);

  // Apply overcast / shaded / rainy atmospheric desaturation & cool dimming
  const overcastMix = Math.min(0.75, cloudCover * 0.35 + rainIntensity * 0.52);
  if (overcastMix > 0.01) {
    const nightDarkness = Math.max(0, Math.min(1, ambientAlpha * 1.8));
    const overcastSky = lerpColor('#3c4859', '#0f1520', nightDarkness);
    const overcastHorizon = lerpColor('#5a6778', '#192230', nightDarkness);
    skyTop = lerpColor(skyTop, overcastSky, overcastMix * 0.78);
    skyMid = lerpColor(skyMid, overcastSky, overcastMix * 0.68);
    skyHorizon = lerpColor(skyHorizon, overcastHorizon, overcastMix * 0.68);
    farHill = lerpColor(farHill, overcastSky, overcastMix * 0.5);
    midHill = lerpColor(midHill, overcastSky, overcastMix * 0.42);
    cloudLight = lerpColor(cloudLight, overcastHorizon, overcastMix * 0.72);
    cloudShade = lerpColor(cloudShade, overcastSky, overcastMix * 0.78);
    ambientTint = lerpColor(ambientTint, '#121926', overcastMix * 0.65);
    ambientAlpha = Math.min(0.72, ambientAlpha + overcastMix * 0.22);
  }

  return {
    skyTop,
    skyMid,
    skyHorizon,
    farHill,
    midHill,
    cloudLight,
    cloudShade,
    sunColor: lerpColor(sunColor, '#cbd5e1', 0.32),
    moonColor: lerpColor(moonColor, '#cbd5e1', 0.2),
    ambientTint,
    ambientAlpha,
  };
}
