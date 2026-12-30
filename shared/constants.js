// Sdílené herní konstanty a definice velkého 2.5D města pro „Stíny na náměstí“ v2.0

export const WORLD_W = 3400;
export const WORLD_H = 2200;
export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

export const WALK_SPEED = 84;
export const SPRINT_SPEED = 142;
export const ENTITY_RADIUS = 13;

export const SNIPER_MAX_AMMO = 3;
export const SNIPER_AMMO_REGEN_SEC = 15;
export const SNIPER_CIVILIAN_RELOAD_SEC = 3.0;
export const SNIPER_HIT_RELOAD_SEC = 1.2;
export const SNIPER_HIT_RADIUS = 22;
export const SNIPER_SCOPE_RADIUS = 175;
export const SNIPER_SCOPE_RADIUS_BLACKOUT = 128;
export const SNIPER_SCOPE_RADIUS_FOG = 122;

export const PICKUP_DURATION_SEC = 1.5;
export const DROPOFF_DURATION_SEC = 1.5;
export const INTEL_DURATION_SEC = 2.2;
export const CONTACT_DURATION_SEC = 1.8;
export const INTERACT_RADIUS = 52;
export const CONTACT_RADIUS = 64;

export const TRAM_TRACK_Y = 1480;
export const TRAM_WIDTH = 236;
export const TRAM_HEIGHT = 56;
export const TRAM_SPEED = 215;

export const APPEARANCE_OPTIONS = {
  coats: [
    { color: '#3b4a54', name: 'Břidlicový' },
    { color: '#5c4b3b', name: 'Hnědý' },
    { color: '#3d4d3e', name: 'Olivový' },
    { color: '#5a3a3d', name: 'Vínový' },
    { color: '#4c4654', name: 'Švestkový' },
    { color: '#6b6557', name: 'Pískový' },
  ],
  hats: ['fedora', 'beret', 'cap', 'cloche'],
  hatColors: ['#252629', '#3f352d', '#4b4e45', '#523437', '#2f3a45'],
  scarfColors: [null, '#8d3f3d', '#9e854d', '#4d6b73', '#6b705c'],
  skinTones: ['#d9b89c', '#cfa98c', '#c69d7c', '#e0c2a8'],
};

export const HAT_NAMES = {
  fedora: 'Fedora',
  beret: 'Baret',
  cap: 'Čepice',
  cloche: 'Klobouk',
};

export const MISSION_TYPES = {
  COURIER: {
    id: 'COURIER',
    name: 'Kurýrní zásilka',
    pickupLabel: 'Vyzvedni kufřík',
    dropoffLabel: 'Doruč kufřík',
  },
  CONTACT: {
    id: 'CONTACT',
    name: 'Předání šifry',
    label: 'Najdi spojku a předej šifru',
  },
  INTEL: {
    id: 'INTEL',
    name: 'Fotodokumentace',
    label: 'Vyfoť / odposlouchej cíl',
  },
};

export const AGENT_ABILITIES = [
  {
    id: 'COAT_SWAP',
    name: 'Výměna kabátu',
    shortDesc: 'Prohodí vzhled s nejbližším civilistou (78 px).',
    cooldown: 22,
    duration: 0,
    icon: '🧥',
  },
  {
    id: 'INVISIBILITY',
    name: 'Krátká neviditelnost',
    shortDesc: 'Na 3,2 s zmizíš odstřelovači z dohledu. Nelze plnit úkol.',
    cooldown: 26,
    duration: 3.2,
    icon: '🌫️',
  },
  {
    id: 'SMOKE',
    name: 'Kouřová clona',
    shortDesc: 'Vypustí hustý dým (7,5 s), který skryje vše uvnitř.',
    cooldown: 25,
    duration: 7.5,
    icon: '💨',
  },
  {
    id: 'COMMOTION',
    name: 'Rozruch',
    shortDesc: 'Vyvolá panický úprk až 5 okolních civilistů jako návnadu.',
    cooldown: 22,
    duration: 5.0,
    icon: '💥',
  },
];

export const SNIPER_ABILITIES = [
  {
    id: 'HIDDEN_SCOPE',
    name: 'Skrytá optika',
    shortDesc: 'Na 8 s agenti nevidí náznak tvého zaměřovače.',
    cooldown: 24,
    duration: 8.0,
    icon: '🎯',
  },
  {
    id: 'BARRICADE',
    name: 'Zátaras',
    shortDesc: 'Na kurzoru postaví dočasný zátaras (14 s) a odkloní dav.',
    cooldown: 26,
    duration: 14.0,
    icon: '🚧',
  },
  {
    id: 'FLARE',
    name: 'Světlice',
    shortDesc: 'Na 6,5 s rozjasní celé město, zruší zatemnění i mlhu.',
    cooldown: 28,
    duration: 6.5,
    icon: '✨',
  },
  {
    id: 'DOSSIER',
    name: 'Dossier (Fotka)',
    shortDesc: 'Na 7 s ukáže podobu jednoho agenta (pak se může převléknout).',
    cooldown: 32,
    duration: 7.0,
    icon: '🗂️',
  },
];

export const CROWD_EVENTS = {
  RAIN: {
    id: 'RAIN',
    name: 'Průtrž mračen',
    warning: 'Blíží se průtrž mračen…',
    agentPrompt: 'Stiskni [E] – otevřít deštník',
    sniperHint: 'Civilisté vytahují deštníky.',
    duration: 14,
  },
  BROADCAST: {
    id: 'BROADCAST',
    name: 'Hlášení z rozhlasu',
    warning: 'Rozhlas se rozehřívá…',
    agentPrompt: 'Zastav a drž [E] – poslouchat hlášení',
    sniperHint: 'Dav se zastavuje a obrací k amplionu.',
    duration: 11,
  },
  PATROL_CHECK: {
    id: 'PATROL_CHECK',
    name: 'Kontrola hlídky',
    warning: 'Blíží se noční hlídka…',
    agentPrompt: 'Zastav a drž [E] – ukázat doklady',
    sniperHint: 'Všichni musí zastavit a ukázat průkazy.',
    duration: 10,
  },
  BLACKOUT: {
    id: 'BLACKOUT',
    name: 'Zatemnění',
    warning: 'Siréna protiletecké ochrany…',
    agentPrompt: 'Zatemnění! Zrychli krok, okna a lampy zhasly.',
    sniperHint: 'Město potemnělo, optika je užší a dav spěchá.',
    duration: 11,
  },
  FOG: {
    id: 'FOG',
    name: 'Hustá mlha',
    warning: 'Od kanálu se valí hustá mlha…',
    agentPrompt: 'Hustá mlha! Zpomal krok jako ostatní.',
    sniperHint: 'Mlha snižuje viditelnost mimo střed optiky.',
    duration: 14,
  },
  BELLS: {
    id: 'BELLS',
    name: 'Zvonění zvonů',
    warning: 'Z věže se rozléhají zvony…',
    agentPrompt: 'Přidej se ke hloučku u nejbližší dominanty!',
    sniperHint: 'Dav se stahuje k náměstí, parku, tržnici a nádraží.',
    duration: 12,
  },
};

// 6 jasně odlišených čtvrtí
export const MAP_DISTRICTS = [
  { id: 'park', name: 'Starý park', x: 0, y: 0, w: 1080, h: 1425, cx: 540, cy: 760, tint: '#2a392b' },
  { id: 'plaza', name: 'Radniční náměstí', x: 1080, y: 0, w: 1240, h: 1425, cx: 1700, cy: 760, tint: '#3b3733' },
  { id: 'market', name: 'Tržnice a uličky', x: 2320, y: 0, w: 1080, h: 1425, cx: 2860, cy: 760, tint: '#3f342d' },
  { id: 'cafe', name: 'Kavárenská čtvrť', x: 0, y: 1425, w: 1080, h: 775, cx: 540, cy: 1840, tint: '#3c3029' },
  { id: 'station', name: 'Nádražní třída', x: 1080, y: 1425, w: 1240, h: 775, cx: 1700, cy: 1840, tint: '#313338' },
  { id: 'canal', name: 'Nábřeží a kanál', x: 2320, y: 1425, w: 1080, h: 775, cx: 2860, cy: 1840, tint: '#243540' },
];

export function getDistrictAt(x, y) {
  for (const d of MAP_DISTRICTS) {
    if (x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) return d;
  }
  return MAP_DISTRICTS[1];
}

// Kanál v jihovýchodní části (rozdělený dvěma kamennými mosty)
export const CANAL_WATER_RECTS = [
  { x: 2350, y: 1775, w: 210, h: 118 },
  { x: 2710, y: 1775, w: 280, h: 118 },
  { x: 3140, y: 1775, w: 260, h: 118 },
];

export const MAP_BRIDGES = [
  { x: 2560, y: 1763, w: 150, h: 142, label: 'Kamenný most' },
  { x: 2990, y: 1763, w: 150, h: 142, label: 'Přístavní most' },
];

export const PARK_POND_RECT = {
  x: 410,
  y: 670,
  w: 220,
  h: 145,
  label: 'Jezírko',
};

export const FOUNTAIN_RECT = {
  x: 1620,
  y: 740,
  w: 160,
  h: 120,
  label: 'Kašna',
};

export const LOUDSPEAKER_POS = {
  x: 1700,
  y: 350,
  label: 'Amplion',
};

// Budovy ve všech 6 čtvrtích (tramvajová třída y: 1425..1535 zůstává zcela volná!)
export const MAP_BUILDINGS = [
  // --- Horní pás Starého parku (východní a severní lem parku) ---
  { x: 0, y: 0, w: 320, h: 190, height: 64, label: 'Zahradní vila', type: 'villa', roofColor: '#4c2f29', wallColor: '#766b5b', roofStyle: 'hip', doorX: 160, doorY: 218 },
  { x: 700, y: 0, w: 290, h: 175, height: 60, label: 'Altán správy', type: 'civic', roofColor: '#364538', wallColor: '#70685b', roofStyle: 'hip', doorX: 845, doorY: 205 },
  { x: 110, y: 1100, w: 240, h: 145, height: 52, label: 'Skleník', type: 'cafe', roofColor: '#344745', wallColor: '#666b64', roofStyle: 'gable', awningColor: '#6b3831', doorX: 230, doorY: 1272 },

  // --- Radniční náměstí ---
  { x: 1160, y: 0, w: 360, h: 210, height: 84, label: 'Radnice', type: 'civic', roofColor: '#3e332c', wallColor: '#7a7060', roofStyle: 'hip', doorX: 1340, doorY: 240 },
  { x: 1580, y: 0, w: 250, h: 240, height: 105, label: 'Hodinová věž', type: 'tower', roofColor: '#33302f', wallColor: '#72695b', roofStyle: 'hip', doorX: 1705, doorY: 268 },
  { x: 1890, y: 0, w: 340, h: 210, height: 78, label: 'Hlavní pošta', type: 'post', roofColor: '#4b312a', wallColor: '#7d6e5e', roofStyle: 'gable', awningColor: '#3b4e52', doorX: 2060, doorY: 240 },

  // Levý a pravý okraj náměstí
  { x: 1120, y: 440, w: 185, h: 270, height: 68, label: 'Knihovna', type: 'civic', roofColor: '#3d342e', wallColor: '#746858', roofStyle: 'hip', doorX: 1335, doorY: 575 },
  { x: 1120, y: 920, w: 205, h: 220, height: 64, label: 'Lékárna', type: 'shop', roofColor: '#363b34', wallColor: '#787161', roofStyle: 'gable', awningColor: '#35523b', doorX: 1355, doorY: 1030 },
  { x: 2080, y: 440, w: 195, h: 260, height: 72, label: 'Hotel Adler', type: 'hotel', roofColor: '#492e32', wallColor: '#7b6c61', roofStyle: 'hip', awningColor: '#6d3033', doorX: 2050, doorY: 570 },
  { x: 2075, y: 930, w: 200, h: 210, height: 68, label: 'Banka', type: 'civic', roofColor: '#32363d', wallColor: '#6f7072', roofStyle: 'hip', doorX: 2045, doorY: 1035 },

  // --- Tržnice a uličky ---
  { x: 2410, y: 0, w: 320, h: 195, height: 66, label: 'Tiskárna', type: 'industrial', roofColor: '#34363b', wallColor: '#686460', roofStyle: 'gable', doorX: 2570, doorY: 225 },
  { x: 2920, y: 0, w: 480, h: 200, height: 72, label: 'Tržní hala', type: 'market', roofColor: '#523428', wallColor: '#7b6c59', roofStyle: 'gable', awningColor: '#8d4a35', doorX: 3160, doorY: 230 },
  { x: 2520, y: 430, w: 200, h: 130, height: 48, label: 'Stánek Látkař', type: 'stall', roofColor: '#623a2f', wallColor: '#756756', roofStyle: 'gable', awningColor: '#8a3e33' },
  { x: 2890, y: 430, w: 210, h: 130, height: 48, label: 'Knihkupectví', type: 'shop', roofColor: '#40342b', wallColor: '#756958', roofStyle: 'gable', awningColor: '#3c4c57' },
  { x: 2515, y: 740, w: 185, h: 115, height: 42, label: 'Květinářství', type: 'stall', roofColor: '#3f5039', wallColor: '#766b5c', roofStyle: 'gable', awningColor: '#4f6b47' },
  { x: 2890, y: 745, w: 205, h: 120, height: 44, label: 'Pekárna', type: 'stall', roofColor: '#5c3c2a', wallColor: '#7b6b59', roofStyle: 'gable', awningColor: '#9c7840' },
  { x: 3190, y: 420, w: 210, h: 480, height: 72, label: 'Sýpka', type: 'industrial', roofColor: '#3a3430', wallColor: '#6a6258', roofStyle: 'hip' },
  { x: 2490, y: 1095, w: 280, h: 165, height: 64, label: 'Hodinářství', type: 'shop', roofColor: '#3d332d', wallColor: '#786c5c', roofStyle: 'gable', awningColor: '#6f5432', doorX: 2630, doorY: 1290 },
  { x: 2950, y: 1095, w: 300, h: 165, height: 66, label: 'Obchodní dům', type: 'hotel', roofColor: '#463136', wallColor: '#7b6e60', roofStyle: 'hip', doorX: 3100, doorY: 1290 },

  // --- Jižní část pod tramvají: Kavárenská čtvrť ---
  { x: 80, y: 1615, w: 310, h: 205, height: 70, label: 'Kavárna Orient', type: 'cafe', roofColor: '#543528', wallColor: '#81705d', roofStyle: 'hip', awningColor: '#873d32', doorX: 235, doorY: 1850 },
  { x: 560, y: 1620, w: 290, h: 195, height: 66, label: 'Divadlo', type: 'hotel', roofColor: '#4a2e38', wallColor: '#7a6c63', roofStyle: 'hip', awningColor: '#6d3138', doorX: 705, doorY: 1845 },
  { x: 100, y: 1985, w: 370, h: 215, height: 68, label: 'Bytový dům', type: 'villa', roofColor: '#3e3631', wallColor: '#706558', roofStyle: 'gable' },
  { x: 640, y: 1985, w: 320, h: 215, height: 64, label: 'Jazz klub', type: 'cafe', roofColor: '#362e3e', wallColor: '#686066', roofStyle: 'hip', awningColor: '#453b60' },

  // --- Jižní střed: Nádražní třída ---
  { x: 1180, y: 1920, w: 1040, h: 280, height: 92, label: 'Hlavní nádraží', type: 'station', roofColor: '#30343a', wallColor: '#73706a', roofStyle: 'hip', awningColor: '#434f57', doorX: 1700, doorY: 1885 },
  { x: 1210, y: 1610, w: 260, h: 145, height: 54, label: 'Celní úřad', type: 'civic', roofColor: '#3c3935', wallColor: '#746c5e', roofStyle: 'gable' },
  { x: 1930, y: 1610, w: 260, h: 145, height: 54, label: 'Nádražní pošta', type: 'post', roofColor: '#4b342c', wallColor: '#786a5a', roofStyle: 'gable' },

  // --- Jižní východ: Nábřeží a kanál ---
  { x: 2440, y: 1595, w: 270, h: 125, height: 52, label: 'Celní domek', type: 'civic', roofColor: '#354046', wallColor: '#6f6c64', roofStyle: 'gable' },
  { x: 2940, y: 1595, w: 270, h: 125, height: 56, label: 'Lodní sklad', type: 'industrial', roofColor: '#31373a', wallColor: '#66635c', roofStyle: 'gable' },
  { x: 2460, y: 1975, w: 340, h: 225, height: 68, label: 'Doky', type: 'industrial', roofColor: '#2e3438', wallColor: '#62615c', roofStyle: 'gable' },
  { x: 2980, y: 1975, w: 360, h: 225, height: 70, label: 'Hostinec U Mostu', type: 'cafe', roofColor: '#4d352b', wallColor: '#786958', roofStyle: 'hip', awningColor: '#7b4330', doorX: 3160, doorY: 1945 },
];

// Vchody budov, odkud občas vystupují nebo kam mizí civilisté
export const MAP_DOORS = MAP_BUILDINGS.filter((b) => b.doorX && b.doorY).map((b, idx) => ({
  id: `door_${idx}`,
  x: b.doorX,
  y: b.doorY,
  label: b.label,
}));

// Zaparkovaná dobová auta a náklaďáky
export const MAP_PARKED_VEHICLES = [
  { x: 1475, y: 310, w: 102, h: 48, color: '#39463c', type: 'truck', dir: 1 },
  { x: 1930, y: 1265, w: 94, h: 44, color: '#2b323b', type: 'car', dir: -1 },
  { x: 1410, y: 1265, w: 88, h: 42, color: '#4c3231', type: 'car', dir: 1 },
  { x: 960, y: 1680, w: 98, h: 46, color: '#31373d', type: 'car', dir: 1 },
  { x: 1580, y: 1690, w: 108, h: 50, color: '#43493a', type: 'truck', dir: -1 },
  { x: 2335, y: 580, w: 46, h: 98, color: '#3c3a36', type: 'car', dir: 1 },
  { x: 2930, y: 895, w: 102, h: 48, color: '#4b4437', type: 'truck', dir: 1 },
  { x: 390, y: 1595, w: 90, h: 42, color: '#2c3035', type: 'car', dir: 1 },
];

// Lavičky, na které si civilisté i agent mohou sednout a číst noviny
export const MAP_BENCHES = [
  // Starý park
  { id: 'b1', x: 360, y: 560, w: 64, h: 20, seatX: 392, seatY: 572, facingAngle: Math.PI / 2 },
  { id: 'b2', x: 560, y: 560, w: 64, h: 20, seatX: 592, seatY: 572, facingAngle: Math.PI / 2 },
  { id: 'b3', x: 360, y: 890, w: 64, h: 20, seatX: 392, seatY: 898, facingAngle: -Math.PI / 2 },
  { id: 'b4', x: 560, y: 890, w: 64, h: 20, seatX: 592, seatY: 898, facingAngle: -Math.PI / 2 },
  { id: 'b5', x: 745, y: 690, w: 22, h: 64, seatX: 756, seatY: 722, facingAngle: Math.PI },
  { id: 'b6', x: 285, y: 710, w: 22, h: 64, seatX: 296, seatY: 742, facingAngle: 0 },
  // Radniční náměstí
  { id: 'b7', x: 1525, y: 645, w: 64, h: 20, seatX: 1557, seatY: 657, facingAngle: Math.PI / 2 },
  { id: 'b8', x: 1810, y: 645, w: 64, h: 20, seatX: 1842, seatY: 657, facingAngle: Math.PI / 2 },
  { id: 'b9', x: 1525, y: 940, w: 64, h: 20, seatX: 1557, seatY: 948, facingAngle: -Math.PI / 2 },
  { id: 'b10', x: 1810, y: 940, w: 64, h: 20, seatX: 1842, seatY: 948, facingAngle: -Math.PI / 2 },
  // Kavárna & Nádraží & Nábřeží
  { id: 'b11', x: 445, y: 1750, w: 64, h: 20, seatX: 477, seatY: 1762, facingAngle: Math.PI / 2 },
  { id: 'b12', x: 1550, y: 1810, w: 64, h: 20, seatX: 1582, seatY: 1822, facingAngle: -Math.PI / 2 },
  { id: 'b13', x: 1820, y: 1810, w: 64, h: 20, seatX: 1852, seatY: 1822, facingAngle: -Math.PI / 2 },
  { id: 'b14', x: 2770, y: 1690, w: 64, h: 20, seatX: 2802, seatY: 1702, facingAngle: Math.PI / 2 },
];

// Stromy (bohatý listnatý park + aleje podél tříd)
export const MAP_TREES = [
  // Starý park
  { x: 145, y: 315, r: 54, shade: '#2c442c' },
  { x: 280, y: 360, r: 46, shade: '#334d2e' },
  { x: 520, y: 300, r: 58, shade: '#2b402a' },
  { x: 675, y: 380, r: 48, shade: '#3d4c2c' },
  { x: 895, y: 345, r: 56, shade: '#2d452c' },
  { x: 960, y: 560, r: 50, shade: '#45482b' },
  { x: 160, y: 560, r: 52, shade: '#2d462e' },
  { x: 145, y: 865, r: 56, shade: '#3b4b2d' },
  { x: 895, y: 880, r: 52, shade: '#2e452b' },
  { x: 505, y: 1090, r: 58, shade: '#32492d' },
  { x: 695, y: 1120, r: 48, shade: '#49472c' },
  { x: 925, y: 1150, r: 56, shade: '#2c442d' },
  { x: 210, y: 1355, r: 42, shade: '#344c2f' },
  { x: 580, y: 1360, r: 42, shade: '#2f452d' },
  { x: 920, y: 1360, r: 42, shade: '#40482b' },
  // Náměstí rohy
  { x: 1395, y: 530, r: 38, shade: '#31462e' },
  { x: 2010, y: 530, r: 38, shade: '#3f472d' },
  { x: 1395, y: 1080, r: 38, shade: '#2f432b' },
  { x: 2010, y: 1080, r: 38, shade: '#3c462b' },
  // Tržnice a uličky
  { x: 2430, y: 1355, r: 38, shade: '#33482d' },
  { x: 2820, y: 1355, r: 38, shade: '#42472b' },
  { x: 3250, y: 1355, r: 38, shade: '#2e442c' },
  // Kavárna & kanál
  { x: 115, y: 1580, r: 36, shade: '#344a2f' },
  { x: 495, y: 1925, r: 44, shade: '#3e482b' },
  { x: 1060, y: 1850, r: 44, shade: '#2f452c' },
  { x: 2375, y: 1945, r: 42, shade: '#35492e' },
  { x: 2860, y: 1955, r: 40, shade: '#44462c' },
  { x: 3320, y: 1625, r: 44, shade: '#2c422c' },
];

// Dešťové kaluže s odleskem lamp
export const MAP_PUDDLES = [
  { x: 1510, y: 470, rx: 42, ry: 18 },
  { x: 1840, y: 520, rx: 38, ry: 16 },
  { x: 1690, y: 1030, rx: 52, ry: 20 },
  { x: 1470, y: 820, rx: 36, ry: 16 },
  { x: 1930, y: 850, rx: 40, ry: 18 },
  { x: 2640, y: 650, rx: 44, ry: 18 },
  { x: 2800, y: 360, rx: 48, ry: 16 },
  { x: 3020, y: 640, rx: 38, ry: 17 },
  { x: 2640, y: 970, rx: 46, ry: 18 },
  { x: 750, y: 1530, rx: 42, ry: 14 },
  { x: 1440, y: 1535, rx: 46, ry: 15 },
  { x: 2150, y: 1535, rx: 48, ry: 14 },
  { x: 2780, y: 1535, rx: 44, ry: 14 },
  { x: 470, y: 1875, rx: 40, ry: 16 },
  { x: 1710, y: 1765, rx: 55, ry: 18 },
  { x: 860, y: 740, rx: 36, ry: 15 },
  { x: 350, y: 455, rx: 38, ry: 16 },
  { x: 2420, y: 860, rx: 38, ry: 15 },
];

// Pouliční lampy (v noci vrhají teplé kužely, při zatemnění zhasnou)
export const MAP_LAMPS = [
  // Park
  { x: 330, y: 470 }, { x: 700, y: 495 }, { x: 330, y: 980 }, { x: 700, y: 980 },
  { x: 985, y: 700 }, { x: 985, y: 1260 }, { x: 440, y: 1260 },
  // Radniční náměstí
  { x: 1360, y: 315 }, { x: 1700, y: 315 }, { x: 2040, y: 315 },
  { x: 1460, y: 635 }, { x: 1940, y: 635 }, { x: 1460, y: 955 }, { x: 1940, y: 955 },
  { x: 1380, y: 1330 }, { x: 1700, y: 1330 }, { x: 2020, y: 1330 },
  // Tržnice
  { x: 2430, y: 320 }, { x: 2800, y: 320 }, { x: 3120, y: 320 },
  { x: 2430, y: 645 }, { x: 2800, y: 645 }, { x: 3130, y: 645 },
  { x: 2430, y: 965 }, { x: 2800, y: 965 }, { x: 3130, y: 965 },
  // Tramvajová třída
  { x: 240, y: 1420 }, { x: 760, y: 1420 }, { x: 1280, y: 1420 },
  { x: 2120, y: 1420 }, { x: 2660, y: 1420 }, { x: 3140, y: 1420 },
  // Jih
  { x: 470, y: 1730 }, { x: 930, y: 1810 }, { x: 1580, y: 1740 },
  { x: 1820, y: 1740 }, { x: 2635, y: 1755 }, { x: 3065, y: 1755 },
];

// Úkolové zóny napříč celým městem
export const MAP_PICKUP_ZONES = [
  { id: 'p_post', name: 'Hlavní pošta', x: 2060, y: 270, r: 42 },
  { id: 'p_villa', name: 'Zahradní vila', x: 175, y: 255, r: 42 },
  { id: 'p_market', name: 'Tržní hala', x: 3110, y: 270, r: 42 },
  { id: 'p_cafe', name: 'Kavárna Orient', x: 235, y: 1870, r: 42 },
  { id: 'p_station', name: 'Hlavní nádraží', x: 1700, y: 1850, r: 44 },
  { id: 'p_warehouse', name: 'Lodní sklad', x: 3075, y: 1745, r: 40 },
];

export const MAP_DROPOFF_ZONES = [
  { id: 'd_fountain', name: 'Schránka u kašny', x: 1700, y: 925, r: 42 },
  { id: 'd_print', name: 'Tiskárna', x: 2570, y: 255, r: 42 },
  { id: 'd_greenhouse', name: 'Skleník', x: 230, y: 1295, r: 42 },
  { id: 'd_theatre', name: 'Divadlo', x: 705, y: 1870, r: 42 },
  { id: 'd_clock', name: 'Hodinářství', x: 2630, y: 1325, r: 42 },
  { id: 'd_inn', name: 'Hostinec U Mostu', x: 3160, y: 1935, r: 42 },
];

export const MAP_INTEL_ZONES = [
  { id: 'i_townhall', name: 'Nástěnka u radnice', x: 1340, y: 275, r: 42 },
  { id: 'i_hotel', name: 'Recepce Hotelu Adler', x: 2020, y: 570, r: 42 },
  { id: 'i_library', name: 'Výloha knihovny', x: 1355, y: 575, r: 42 },
  { id: 'i_pond', name: 'Západní jezírko', x: 520, y: 860, r: 44 },
  { id: 'i_market', name: 'Křižovatka tržnice', x: 2800, y: 650, r: 42 },
  { id: 'i_bridge', name: 'Kamenný most', x: 2635, y: 1835, r: 44 },
];

// Shromažďovací body pro událost BELLS (Zvonění zvonů)
export const BELLS_GATHER_POINTS = [
  { x: 1700, y: 640, name: 'Radniční náměstí' },
  { x: 520, y: 925, name: 'Starý park' },
  { x: 2800, y: 660, name: 'Tržnice' },
  { x: 470, y: 1870, name: 'Kavárenská čtvrť' },
  { x: 1700, y: 1820, name: 'Hlavní nádraží' },
  { x: 2635, y: 1830, name: 'Kamenný most' },
];

// Propojený navigační graf napříč celým 3400×2200 městem (60+ bodů)
const RAW_WAYPOINTS = [
  // Starý park (0..13)
  { x: 190, y: 275, n: [1, 4] },         // 0
  { x: 495, y: 260, n: [0, 2, 5] },      // 1
  { x: 845, y: 260, n: [1, 3, 6] },      // 2
  { x: 1050, y: 290, n: [2, 14] },       // 3
  { x: 230, y: 500, n: [0, 5, 7] },      // 4
  { x: 520, y: 515, n: [1, 4, 6, 8] },   // 5
  { x: 825, y: 495, n: [2, 5, 9, 17] },  // 6
  { x: 245, y: 745, n: [4, 10] },        // 7
  { x: 760, y: 745, n: [5, 9, 11] },     // 8
  { x: 985, y: 745, n: [6, 8, 12, 18] }, // 9
  { x: 230, y: 975, n: [7, 11, 13] },    // 10
  { x: 520, y: 935, n: [8, 10, 12] },    // 11
  { x: 920, y: 1010, n: [9, 11, 13, 21] }, // 12
  { x: 520, y: 1320, n: [10, 12, 39, 40] }, // 13

  // Radniční náměstí (14..25)
  { x: 1340, y: 315, n: [3, 15, 17] },   // 14
  { x: 1700, y: 350, n: [14, 16, 18] },  // 15 (u amplionu)
  { x: 2050, y: 315, n: [15, 19, 26] },  // 16
  { x: 1445, y: 575, n: [6, 14, 18, 20] }, // 17
  { x: 1700, y: 615, n: [9, 15, 17, 19, 20, 21] }, // 18
  { x: 1965, y: 575, n: [16, 18, 22, 29] }, // 19
  { x: 1465, y: 810, n: [17, 18, 23] },  // 20
  { x: 1940, y: 810, n: [12, 18, 22, 24] }, // 21
  { x: 2005, y: 1020, n: [19, 21, 25, 34] }, // 22
  { x: 1455, y: 1045, n: [20, 24, 25] }, // 23
  { x: 1700, y: 970, n: [21, 23, 25] },  // 24
  { x: 1700, y: 1295, n: [22, 23, 24, 41, 42] }, // 25

  // Tržnice a uličky (26..37)
  { x: 2430, y: 320, n: [16, 27, 29] },  // 26
  { x: 2800, y: 320, n: [26, 28, 30] },  // 27
  { x: 3115, y: 320, n: [27, 31] },      // 28
  { x: 2430, y: 650, n: [19, 26, 30, 32] }, // 29
  { x: 2800, y: 650, n: [27, 29, 31, 33] }, // 30
  { x: 3125, y: 650, n: [28, 30, 34] },  // 31
  { x: 2430, y: 965, n: [29, 33, 35] },  // 32
  { x: 2800, y: 965, n: [30, 32, 34, 36] }, // 33
  { x: 3125, y: 965, n: [22, 31, 33, 37] }, // 34
  { x: 2410, y: 1320, n: [32, 36, 43] }, // 35
  { x: 2850, y: 1320, n: [33, 35, 37, 44] }, // 36
  { x: 3290, y: 1320, n: [34, 36, 45] }, // 37

  // Tramvajová třída (38..45)
  { x: 230, y: 1390, n: [13, 39, 46] },  // 38
  { x: 650, y: 1395, n: [13, 38, 40, 47] }, // 39
  { x: 1050, y: 1395, n: [13, 39, 41, 48] }, // 40
  { x: 1470, y: 1395, n: [25, 40, 42, 49] }, // 41
  { x: 1920, y: 1395, n: [25, 41, 43, 50] }, // 42
  { x: 2360, y: 1395, n: [35, 42, 44, 51] }, // 43
  { x: 2820, y: 1395, n: [36, 43, 45, 52] }, // 44
  { x: 3260, y: 1395, n: [37, 44, 53] }, // 45

  // Kavárenská čtvrť (46..48 & 54..55)
  { x: 470, y: 1580, n: [38, 47, 54] },  // 46
  { x: 960, y: 1575, n: [39, 46, 48, 55] }, // 47
  { x: 1120, y: 1575, n: [40, 47, 49, 55] }, // 48

  // Nádražní třída (49..50 & 56..57)
  { x: 1580, y: 1575, n: [41, 48, 50, 56] }, // 49
  { x: 1820, y: 1575, n: [42, 49, 51, 57] }, // 50

  // Nábřeží & kanál sever (51..53)
  { x: 2360, y: 1575, n: [43, 50, 52, 58] }, // 51
  { x: 2820, y: 1575, n: [44, 51, 53, 59] }, // 52
  { x: 3270, y: 1575, n: [45, 52, 60] },     // 53

  // Jih Kavárenské čtvrti & Nádraží (54..57)
  { x: 470, y: 1885, n: [46, 55] },          // 54
  { x: 980, y: 1865, n: [47, 48, 54, 56] },  // 55
  { x: 1580, y: 1835, n: [49, 55, 57] },     // 56
  { x: 1820, y: 1835, n: [50, 56, 58] },     // 57

  // Mosty přes kanál a jižní nábřeží (58..63)
  { x: 2635, y: 1735, n: [51, 52, 61] },     // 58 (sever Kamenného mostu)
  { x: 3065, y: 1735, n: [52, 53, 62] },     // 59 (sever Přístavního mostu)
  { x: 3280, y: 1720, n: [53, 59] },         // 60
  { x: 2635, y: 1925, n: [58, 62, 63] },     // 61 (jih Kamenného mostu)
  { x: 3065, y: 1925, n: [59, 61, 63] },     // 62 (jih Přístavního mostu)
  { x: 2880, y: 1935, n: [61, 62] },         // 63
];

// Ujisti se, že sousednost je obousměrná
export const MAP_WAYPOINTS = RAW_WAYPOINTS.map((wp) => ({ x: wp.x, y: wp.y, n: [...wp.n] }));
for (let i = 0; i < MAP_WAYPOINTS.length; i++) {
  for (const j of MAP_WAYPOINTS[i].n) {
    if (MAP_WAYPOINTS[j] && !MAP_WAYPOINTS[j].n.includes(i)) {
      MAP_WAYPOINTS[j].n.push(i);
    }
  }
}

export function randomAppearance(hasBriefcase = null) {
  const coat = APPEARANCE_OPTIONS.coats[Math.floor(Math.random() * APPEARANCE_OPTIONS.coats.length)].color;
  const hat = APPEARANCE_OPTIONS.hats[Math.floor(Math.random() * APPEARANCE_OPTIONS.hats.length)];
  const hatColor = APPEARANCE_OPTIONS.hatColors[Math.floor(Math.random() * APPEARANCE_OPTIONS.hatColors.length)];
  const scarfColor = APPEARANCE_OPTIONS.scarfColors[Math.floor(Math.random() * APPEARANCE_OPTIONS.scarfColors.length)];
  const skin = APPEARANCE_OPTIONS.skinTones[Math.floor(Math.random() * APPEARANCE_OPTIONS.skinTones.length)];
  return {
    coat,
    hat,
    hatColor,
    scarfColor,
    skin,
    hasBriefcase: hasBriefcase !== null ? hasBriefcase : Math.random() < 0.30,
  };
}

export function cloneAppearance(app) {
  return {
    coat: app.coat,
    hat: app.hat,
    hatColor: app.hatColor,
    scarfColor: app.scarfColor,
    skin: app.skin,
    hasBriefcase: Boolean(app.hasBriefcase),
  };
}
