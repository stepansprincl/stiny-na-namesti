// Klientský kontrolér v2.0 pro „Stíny na náměstí“ (360° myš + gamepad, kamera, zoom, minimapa)
import {
  WORLD_W,
  WORLD_H,
  AGENT_ABILITIES,
  SNIPER_ABILITIES,
  MAP_PICKUP_ZONES,
  MAP_DROPOFF_ZONES,
  MAP_INTEL_ZONES,
  HAT_NAMES,
  getDistrictAt,
} from '/shared/constants.js';
import { GameRenderer, drawPortrait } from '/renderer.js';
import { sound } from '/audio.js';

const AGENT_AB_MAP = Object.fromEntries(AGENT_ABILITIES.map((a) => [a.id, a]));
const SNIPER_AB_MAP = Object.fromEntries(SNIPER_ABILITIES.map((a) => [a.id, a]));

// DOM prvky
const canvas = document.getElementById('gameCanvas');
const minimapCanvas = document.getElementById('minimapCanvas');
const minimapDistrict = document.getElementById('minimapDistrict');
const minimapZoom = document.getElementById('minimapZoom');
const titleScreen = document.getElementById('titleScreen');
const lobbyScreen = document.getElementById('lobbyScreen');
const hud = document.getElementById('hud');
const roundOverScreen = document.getElementById('roundOverScreen');

const playerNameInput = document.getElementById('playerNameInput');
const roomCodeInput = document.getElementById('roomCodeInput');
const createRoomBtn = document.getElementById('createRoomBtn');
const joinRoomBtn = document.getElementById('joinRoomBtn');
const titleError = document.getElementById('titleError');

const lobbyCodeEl = document.getElementById('lobbyCode');
const copyInviteBtn = document.getElementById('copyInviteBtn');
const leaveRoomBtn = document.getElementById('leaveRoomBtn');
const playerCountEl = document.getElementById('playerCount');
const playersListEl = document.getElementById('playersList');
const hostSettingsEl = document.getElementById('hostSettings');
const settingDuration = document.getElementById('settingDuration');
const settingCrowd = document.getElementById('settingCrowd');
const settingTasks = document.getElementById('settingTasks');
const settingSnipers = document.getElementById('settingSnipers');
const settingRotate = document.getElementById('settingRotate');
const agentLoadoutGrid = document.getElementById('agentLoadoutGrid');
const sniperLoadoutGrid = document.getElementById('sniperLoadoutGrid');
const lobbyStatusEl = document.getElementById('lobbyStatus');
const startRoundBtn = document.getElementById('startRoundBtn');
const lobbyError = document.getElementById('lobbyError');

const hudRolePill = document.getElementById('hudRolePill');
const hudTimer = document.getElementById('hudTimer');
const hudTasks = document.getElementById('hudTasks');
const hudAgents = document.getElementById('hudAgents');
const muteBtn = document.getElementById('muteBtn');
const eventBanner = document.getElementById('eventBanner');
const eventTitle = document.getElementById('eventTitle');
const eventSub = document.getElementById('eventSub');
const toastStack = document.getElementById('toastStack');
const countdownBanner = document.getElementById('countdownBanner');

const dossierCard = document.getElementById('dossierCard');
const dossierCanvas = document.getElementById('dossierCanvas');
const dossierTimer = document.getElementById('dossierTimer');
const dossierDesc = document.getElementById('dossierDesc');

const disguiseBar = document.getElementById('disguiseBar');
const disguiseTimer = document.getElementById('disguiseTimer');
const disguiseOptions = document.getElementById('disguiseOptions');
const disguiseToggleBtn = document.getElementById('disguiseToggleBtn');
const blendBtn = document.getElementById('blendBtn');

const missionLabel = document.getElementById('missionLabel');
const missionText = document.getElementById('missionText');
const abilityBtn = document.getElementById('abilityBtn');
const abilityIcon = document.getElementById('abilityIcon');
const abilityName = document.getElementById('abilityName');
const abilityKey = document.getElementById('abilityKey');
const abilityCdOverlay = document.getElementById('abilityCdOverlay');
const ammoBox = document.getElementById('ammoBox');
const ammoDots = document.getElementById('ammoDots');
const ammoMeta = document.getElementById('ammoMeta');
const controlsHint = document.getElementById('controlsHint');

const roWinnerBadge = document.getElementById('roWinnerBadge');
const roTitle = document.getElementById('roTitle');
const roReason = document.getElementById('roReason');
const roAgents = document.getElementById('roAgents');
const roScoreBody = document.getElementById('roScoreBody');
const roLobbyBtn = document.getElementById('roLobbyBtn');
const roNextBtn = document.getElementById('roNextBtn');
const roWaitingHost = document.getElementById('roWaitingHost');

// Stav klienta
const renderer = new GameRenderer(canvas);
let ws = null;
let myId = null;
let currentRoomCode = null;
let gameState = null;
let myAgentAbility = AGENT_ABILITIES[0].id;
let mySniperAbility = SNIPER_ABILITIES[0].id;

// Interpolace entit
const interpMap = new Map();
const pinnedIds = new Set();
const seenNotices = new Set();
let disguisePickerOpen = false;
let lastDisguiseSig = '';
let lastDossierSig = '';
let showBarricadePreview = false;

// Kamera
let camX = 1700;
let camY = 760;
let camZoom = 1.0;
let targetZoom = 1.0;
let sniperPanning = false;
let panLastX = 0;
let panLastY = 0;
let minimapDragging = false;

// Vstup
const keys = { up: false, down: false, left: false, right: false, sprint: false, interact: false };
let cursorScreenX = window.innerWidth / 2;
let cursorScreenY = window.innerHeight / 2;
let cursorWorldX = 1700;
let cursorWorldY = 760;

// Hybridní ovládání Agenta myší
let agentMouseDown = false;
let agentMouseDownTime = 0;
let agentMouseStartX = 0;
let agentMouseStartY = 0;
let agentMouseSteerActive = false;

// Gamepad stav (detekce hran tlačítek)
let prevPadButtons = [];

let lastFrameMs = performance.now();
let lastInputSendMs = 0;

// Načtení uloženého jména a ?room=XXXX
const savedName = localStorage.getItem('stiny_name');
if (savedName) playerNameInput.value = savedName;
const urlRoom = new URLSearchParams(window.location.search).get('room');
if (urlRoom) roomCodeInput.value = urlRoom.toUpperCase().slice(0, 4);

function showScreen(name) {
  titleScreen.classList.toggle('hidden', name !== 'title');
  lobbyScreen.classList.toggle('hidden', name !== 'lobby');
  hud.classList.toggle('hidden', name !== 'game');
  roundOverScreen.classList.toggle('hidden', name !== 'roundover');
}

function showError(el, msg) {
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
    return;
  }
  el.textContent = msg;
  el.classList.remove('hidden');
}

function addToast(text, kind = 'info', duration = 3600) {
  const div = document.createElement('div');
  div.className = `toast ${kind}`;
  div.textContent = text;
  toastStack.appendChild(div);
  setTimeout(() => div.remove(), duration);
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function clampCam() {
  const halfW = renderer.viewW / (2 * camZoom);
  const halfH = renderer.viewH / (2 * camZoom);
  camX = halfW * 2 >= WORLD_W ? WORLD_W / 2 : Math.max(halfW, Math.min(WORLD_W - halfW, camX));
  camY = halfH * 2 >= WORLD_H ? WORLD_H / 2 : Math.max(halfH, Math.min(WORLD_H - halfH, camY));
}

function ensureWebSocket() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return ws;
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${proto}//${window.location.host}/ws`);
  ws.addEventListener('message', (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch { return; }
    handleServerMessage(msg);
  });
  ws.addEventListener('close', () => {
    if (currentRoomCode) addToast('Spojení se serverem bylo přerušeno.', 'danger', 5000);
  });
  return ws;
}

function send(obj) {
  const sock = ensureWebSocket();
  if (sock.readyState === WebSocket.OPEN) sock.send(JSON.stringify(obj));
  else sock.addEventListener('open', () => sock.send(JSON.stringify(obj)), { once: true });
}

function handleServerMessage(msg) {
  switch (msg.type) {
    case 'welcome':
      myId = msg.clientId;
      break;
    case 'error':
      if (!lobbyScreen.classList.contains('hidden')) showError(lobbyError, msg.message);
      else showError(titleError, msg.message);
      break;
    case 'joined':
      currentRoomCode = msg.code;
      myId = msg.clientId;
      showError(titleError, '');
      showError(lobbyError, '');
      window.history.replaceState({}, '', `${window.location.pathname}?room=${msg.code}`);
      showScreen('lobby');
      break;
    case 'left':
      currentRoomCode = null;
      gameState = null;
      interpMap.clear();
      pinnedIds.clear();
      sound.setRainActive(false);
      window.history.replaceState({}, '', window.location.pathname);
      showScreen('title');
      break;
    case 'lobby':
      sound.setRainActive(false);
      showScreen('lobby');
      renderLobby(msg);
      break;
    case 'round_start':
      interpMap.clear();
      pinnedIds.clear();
      seenNotices.clear();
      disguisePickerOpen = false;
      lastDisguiseSig = '';
      lastDossierSig = '';
      showBarricadePreview = false;
      camX = 1700;
      camY = 760;
      camZoom = msg.role === 'SNIPER' ? 0.78 : 1.05;
      targetZoom = camZoom;
      sound.playRoundStart();
      showScreen('game');
      break;
    case 'state':
      gameState = msg;
      syncEntities(msg.entities || []);
      updateHud(msg);
      if (hud.classList.contains('hidden') && (msg.phase === 'PLAYING' || msg.phase === 'COUNTDOWN')) {
        showScreen('game');
      }
      break;
    case 'sfx':
      handleSfx(msg);
      break;
    case 'toast':
      addToast(msg.text, msg.kind || 'info', 4000);
      break;
    case 'round_over': {
      sound.setRainActive(false);
      const isWin =
        gameState &&
        ((gameState.role === 'AGENT' && msg.result.winner === 'AGENTS') ||
          (gameState.role === 'SNIPER' && msg.result.winner === 'SNIPER'));
      sound.playRoundEnd(Boolean(isWin));
      renderRoundOver(msg.result, msg.hostId);
      showScreen('roundover');
      break;
    }
    default:
      break;
  }
}

function handleSfx(msg) {
  switch (msg.sound) {
    case 'shot': sound.playShot('miss'); break;
    case 'shot_agent': sound.playShot('agent'); break;
    case 'shot_civ': sound.playShot('civ'); break;
    case 'empty': sound.playEmpty(); break;
    case 'ammo_regen': sound.playAmmoRegen(); break;
    case 'pickup': sound.playPickup(); break;
    case 'dropoff': sound.playDropoff(); break;
    case 'umbrella': sound.playUmbrella(); break;
    case 'tram_bell': sound.playTramBell(); break;
    case 'intel_ping': sound.playIntelPing(); break;
    case 'camera_click': sound.playCameraClick(); break;
    case 'paper': sound.playPaper(); break;
    case 'event_warn': sound.playEventWarn(); break;
    case 'event_start': sound.playEventStart(msg.id); break;
    case 'event_end': sound.setRainActive(false); break;
    case 'round_start': sound.playRoundStart(); break;
    case 'dossier_alert': sound.playAbility('dossier_alert'); break;
    default: sound.playAbility(msg.sound); break;
  }
}

function syncEntities(list) {
  const present = new Set();
  for (const e of list) {
    present.add(e.id);
    const ex = interpMap.get(e.id);
    if (!ex) {
      interpMap.set(e.id, {
        id: e.id, x: e.x, y: e.y, tx: e.x, ty: e.y,
        a: e.a, ta: e.a, st: e.st, sp: e.sp,
        app: e.app, po: e.po, rd: e.rd, u: e.u, p: e.p,
      });
    } else {
      ex.tx = e.x; ex.ty = e.y; ex.ta = e.a;
      ex.st = e.st; ex.sp = e.sp; ex.app = e.app;
      ex.po = e.po; ex.rd = e.rd; ex.u = e.u; ex.p = e.p;
    }
  }
  for (const id of interpMap.keys()) {
    if (!present.has(id)) interpMap.delete(id);
  }
}

function renderLoadoutCards() {
  agentLoadoutGrid.innerHTML = '';
  for (const ab of AGENT_ABILITIES) {
    const btn = document.createElement('button');
    btn.className = `loadout-card ${myAgentAbility === ab.id ? 'selected' : ''}`;
    btn.innerHTML = `<div class="loadout-top"><span>${ab.icon}</span><span>${ab.name}</span></div><div class="loadout-desc">${ab.shortDesc}</div>`;
    btn.addEventListener('click', () => {
      myAgentAbility = ab.id;
      send({ type: 'update_loadout', agentAbility: myAgentAbility });
      renderLoadoutCards();
    });
    agentLoadoutGrid.appendChild(btn);
  }

  sniperLoadoutGrid.innerHTML = '';
  for (const ab of SNIPER_ABILITIES) {
    const btn = document.createElement('button');
    btn.className = `loadout-card ${mySniperAbility === ab.id ? 'selected' : ''}`;
    btn.innerHTML = `<div class="loadout-top"><span>${ab.icon}</span><span>${ab.name}</span></div><div class="loadout-desc">${ab.shortDesc}</div>`;
    btn.addEventListener('click', () => {
      mySniperAbility = ab.id;
      send({ type: 'update_loadout', sniperAbility: mySniperAbility });
      renderLoadoutCards();
    });
    sniperLoadoutGrid.appendChild(btn);
  }
}

function renderLobby(data) {
  lobbyCodeEl.textContent = data.code;
  playerCountEl.textContent = String(data.players.length);
  const isHost = data.hostId === myId;

  playersListEl.innerHTML = '';
  for (const p of data.players) {
    const item = document.createElement('div');
    item.className = `player-item ${isHost ? 'clickable' : ''}`;
    if (p.id === myId) {
      myAgentAbility = p.agentAbility;
      mySniperAbility = p.sniperAbility;
    }
    const roleLabel = p.role === 'SNIPER' ? 'ODSTŘELOVAČ' : 'AGENT';
    const roleCls = p.role === 'SNIPER' ? 'sniper' : 'agent';
    item.innerHTML = `
      <div><div class="player-name">${escapeHtml(p.name)}${p.isHost ? ' ★' : ''}${p.id === myId ? ' (ty)' : ''}</div></div>
      <div class="player-meta"><span>${p.score} b.</span><span class="role-tag ${roleCls}">${roleLabel}</span></div>
    `;
    if (isHost) {
      item.title = 'Kliknutím nastavíš jako odstřelovače';
      item.addEventListener('click', () => send({ type: 'set_sniper', playerId: p.id }));
    }
    playersListEl.appendChild(item);
  }

  renderLoadoutCards();
  hostSettingsEl.classList.toggle('hidden', !isHost);
  if (isHost && data.settings) {
    settingDuration.value = String(data.settings.roundDuration);
    settingCrowd.value = String(data.settings.crowdSize);
    settingTasks.value = String(data.settings.tasksTarget);
    settingSnipers.value = String(data.settings.sniperCount);
    settingRotate.checked = Boolean(data.settings.autoRotateSniper);
  }
  startRoundBtn.classList.toggle('hidden', !isHost);
  lobbyStatusEl.textContent = isHost
    ? data.players.length < 2
      ? 'Pošli kamarádovi kód nebo odkaz (pro start jsou třeba min. 2 hráči).'
      : 'Vše připraveno. Můžeš spustit kolo!'
    : 'Čekání, až hostitel spustí kolo…';
}

function updateHud(state) {
  const role = state.role;
  hudRolePill.textContent = role === 'SNIPER' ? 'ODSTŘELOVAČ' : role === 'AGENT' ? 'TAJNÝ AGENT' : 'DIVÁK';
  hudRolePill.className = `hud-pill role-pill ${role === 'SNIPER' ? 'sniper' : 'agent'}`;
  hudTimer.textContent = formatTime(state.timer);
  hudTasks.textContent = `${state.tasksDone}/${state.tasksTarget}`;
  hudAgents.textContent = `${state.agentsAlive}/${state.agentsTotal}`;

  const dName = getDistrictAt(camX, camY).name;
  minimapDistrict.textContent = role === 'AGENT' && state.agent && state.agent.districtName ? state.agent.districtName : dName;
  minimapZoom.classList.toggle('hidden', role !== 'SNIPER');
  if (role === 'SNIPER') minimapZoom.textContent = `${camZoom.toFixed(1)}×`;

  sound.setRainActive(Boolean(state.event && state.event.phase === 'ACTIVE' && state.event.id === 'RAIN'));

  if (state.phase === 'COUNTDOWN' && state.countdown > 0) {
    countdownBanner.textContent = String(state.countdown);
    countdownBanner.classList.remove('hidden');
  } else {
    countdownBanner.classList.add('hidden');
  }

  if (state.event) {
    eventBanner.classList.remove('hidden');
    if (state.event.phase === 'WARNING') {
      eventTitle.textContent = `POZOR • ${Math.ceil(state.event.timer)} s`;
      eventSub.textContent = state.event.warning;
    } else {
      eventTitle.textContent = `${state.event.name} • ${Math.ceil(state.event.timer)} s`;
      eventSub.textContent = role === 'SNIPER' ? state.event.sniperHint : state.event.agentPrompt;
    }
  } else {
    eventBanner.classList.add('hidden');
  }

  if (state.notices) {
    for (const n of state.notices) {
      if (seenNotices.has(n.id)) continue;
      seenNotices.add(n.id);
      addToast(n.text, n.kind === 'event' ? 'warn' : n.kind, 3800);
    }
  }

  if (role === 'SNIPER' && state.sniper) {
    const sn = state.sniper;
    const ab = SNIPER_AB_MAP[sn.abilityId];
    missionLabel.textContent = 'CÍL ODSTŘELOVAČE';
    missionText.textContent =
      state.flareTimer > 0
        ? `Světlice hoří (${Math.ceil(state.flareTimer)} s) – sleduj celé město!`
        : 'Sleduj minimapu na hlášení ze čtvrtí a vyřaď všechny agenty.';

    abilityIcon.textContent = ab ? ab.icon : '🎯';
    abilityName.textContent = ab ? ab.name : 'Schopnost';
    if (sn.abilityCooldown > 0) {
      abilityKey.textContent = 'Nabíjí se…';
      abilityCdOverlay.textContent = `${Math.ceil(sn.abilityCooldown)} s`;
      abilityCdOverlay.classList.remove('hidden');
    } else {
      abilityKey.textContent = ab && ab.id === 'BARRICADE' ? '[Q] Umístit na kurzoru' : '[Q] Připravena';
      abilityCdOverlay.classList.add('hidden');
    }
    showBarricadePreview = Boolean(ab && ab.id === 'BARRICADE' && sn.abilityCooldown <= 0);
    blendBtn.classList.add('hidden');

    ammoBox.classList.remove('hidden');
    ammoDots.innerHTML = '';
    for (let i = 0; i < sn.maxAmmo; i++) {
      const d = document.createElement('div');
      d.className = `ammo-dot ${i < sn.ammo ? '' : 'empty'}`;
      ammoDots.appendChild(d);
    }
    ammoMeta.textContent =
      sn.reloadLock > 0
        ? `Přebíjení: ${sn.reloadLock.toFixed(1)} s`
        : sn.ammo < sn.maxAmmo
        ? `${sn.ammo}/${sn.maxAmmo} • další za ${Math.ceil(sn.ammoRegenTimer)} s`
        : `${sn.ammo}/${sn.maxAmmo} nábojů`;

    if (sn.dossierTimer > 0 && sn.dossierAppearance) {
      dossierCard.classList.remove('hidden');
      dossierTimer.textContent = `${Math.ceil(sn.dossierTimer)} s`;
      const app = sn.dossierAppearance;
      const sig = JSON.stringify(app);
      if (sig !== lastDossierSig) {
        lastDossierSig = sig;
        drawPortrait(dossierCanvas, app);
        dossierDesc.textContent = `${HAT_NAMES[app.hat] || app.hat}${app.hasBriefcase ? ' • s kufříkem' : ''}`;
      }
    } else {
      dossierCard.classList.add('hidden');
      lastDossierSig = '';
    }

    disguiseBar.classList.add('hidden');
    disguiseToggleBtn.classList.add('hidden');
    controlsHint.textContent = 'WASD / minimapa pohyb • Kolečko zoom • Levé tl. výstřel • Pravé tl. špendlík • Q schopnost';
  } else if (role === 'AGENT' && state.agent) {
    const ag = state.agent;
    const ab = AGENT_AB_MAP[ag.abilityId];
    ammoBox.classList.add('hidden');
    dossierCard.classList.add('hidden');
    blendBtn.classList.toggle('hidden', !ag.alive);
    blendBtn.textContent = ag.pose === 'sit' || ag.pose === 'read' ? '[C] Vstát / schovat' : '[C] Noviny / lavička';

    if (!ag.alive) {
      missionLabel.textContent = 'VYŘAZEN';
      missionText.textContent = 'Byl jsi odhalen – sleduješ zbytek kola jako divák.';
    } else if (ag.missionType === 'COURIER') {
      missionLabel.textContent = ag.carrying ? 'KURÝR • DORUČIT' : 'KURÝR • VYZVEDNOUT';
      const z = ag.carrying
        ? MAP_DROPOFF_ZONES.find((x) => x.id === ag.dropoffZoneId)
        : MAP_PICKUP_ZONES.find((x) => x.id === ag.pickupZoneId);
      missionText.textContent = z ? `${ag.carrying ? 'Dones kufřík' : 'Vyzvedni kufřík'}: ${z.name} (drž E)` : 'Splň úkol';
    } else if (ag.missionType === 'INTEL') {
      missionLabel.textContent = 'FOTODOKUMENTACE';
      const z = MAP_INTEL_ZONES.find((x) => x.id === ag.intelZoneId);
      missionText.textContent = z ? `Vyfoť / odposlouchej: ${z.name} (drž E)` : 'Vyfoť cíl';
    } else if (ag.missionType === 'CONTACT') {
      missionLabel.textContent = 'PŘEDÁNÍ ŠIFRY';
      missionText.textContent = 'Najdi modře označenou spojku v davu a předej šifru (drž E).';
    }

    abilityIcon.textContent = ab ? ab.icon : '💨';
    abilityName.textContent = ab ? ab.name : 'Schopnost';
    if (ag.abilityCooldown > 0) {
      abilityKey.textContent = 'Nabíjí se…';
      abilityCdOverlay.textContent = `${Math.ceil(ag.abilityCooldown)} s`;
      abilityCdOverlay.classList.remove('hidden');
    } else {
      abilityKey.textContent = '[Q] Připravena';
      abilityCdOverlay.classList.add('hidden');
    }

    if (ag.disguiseReady && ag.disguiseChoices) {
      disguiseToggleBtn.classList.remove('hidden');
      disguiseToggleBtn.textContent = `[F] Převléknout (${Math.ceil(ag.disguiseTimer)} s)`;
      disguiseTimer.textContent = `${Math.ceil(ag.disguiseTimer)} s`;
      const sig = JSON.stringify(ag.disguiseChoices);
      if (sig !== lastDisguiseSig) {
        lastDisguiseSig = sig;
        renderDisguiseChoices(ag.disguiseChoices);
      }
      disguiseBar.classList.toggle('hidden', !disguisePickerOpen);
    } else {
      disguiseToggleBtn.classList.add('hidden');
      disguiseBar.classList.add('hidden');
      disguisePickerOpen = false;
      lastDisguiseSig = '';
    }

    if (ag.alive && state.scopeHints && state.scopeHints.length > 0) {
      const selfEnt = interpMap.get(ag.selfEntityId);
      if (selfEnt) {
        let minDist = Infinity;
        for (const h of state.scopeHints) minDist = Math.min(minDist, Math.hypot(selfEnt.x - h.x, selfEnt.y - h.y));
        if (minDist < 220) sound.playHeartbeat(Math.max(0.15, 1 - minDist / 220));
      }
    }

    controlsHint.textContent = 'Klik / drž myš (360°) nebo gamepad • Shift spěch • E mise/událost • C noviny/lavička • Q schopnost';
  } else {
    ammoBox.classList.add('hidden');
    dossierCard.classList.add('hidden');
    blendBtn.classList.add('hidden');
    disguiseBar.classList.add('hidden');
    disguiseToggleBtn.classList.add('hidden');
    missionLabel.textContent = 'DIVÁK';
    missionText.textContent = 'Zapojíš se v dalším kole.';
    controlsHint.textContent = 'M ztlumit zvuk';
  }
}

function renderDisguiseChoices(choices) {
  disguiseOptions.innerHTML = '';
  choices.forEach((app, idx) => {
    const btn = document.createElement('button');
    btn.className = 'disguise-choice';
    const c = document.createElement('canvas');
    c.width = 62; c.height = 62;
    drawPortrait(c, app);
    btn.appendChild(c);
    const num = document.createElement('span');
    num.className = 'num-key';
    num.textContent = String(idx + 1);
    btn.appendChild(num);
    btn.addEventListener('click', () => {
      send({ type: 'choose_disguise', index: idx });
      disguisePickerOpen = false;
      disguiseBar.classList.add('hidden');
    });
    disguiseOptions.appendChild(btn);
  });
}

function renderRoundOver(result, hostId) {
  const isHost = hostId === myId;
  roWinnerBadge.textContent = `KONEC KOLA #${result.roundNumber}`;
  roTitle.textContent = result.winner === 'AGENTS' ? 'Vítězství Tajných agentů!' : 'Vítězství Odstřelovače!';
  roReason.textContent = `${result.reason} (Úkoly: ${result.tasksDone}/${result.tasksTarget})`;

  roAgents.innerHTML = '';
  for (const ag of result.revealedAgents || []) {
    const card = document.createElement('div');
    card.className = 'ro-agent-card';
    const c = document.createElement('canvas');
    c.width = 52; c.height = 52;
    drawPortrait(c, ag.appearance);
    const info = document.createElement('div');
    info.innerHTML = `<div class="player-name">${escapeHtml(ag.name)}</div><div style="font-size:11px;color:${ag.alive ? '#9de0ac' : '#f6a095'}">${ag.alive ? 'Přežil' : 'Vyřazen'} • ${ag.deliveries} úkolů</div>`;
    card.appendChild(c);
    card.appendChild(info);
    roAgents.appendChild(card);
  }

  roScoreBody.innerHTML = '';
  for (const s of result.scoreboard || []) {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>${escapeHtml(s.name)}</strong>${s.id === myId ? ' (ty)' : ''}</td>
      <td>${s.role === 'SNIPER' ? 'Odstřelovač' : 'Agent'}</td>
      <td>${s.deliveries}</td>
      <td>${s.role === 'SNIPER' ? `${s.kills} ag. / ${s.civKills} civ.` : '—'}</td>
      <td><strong>${s.score}</strong></td>
    `;
    roScoreBody.appendChild(tr);
  }

  roLobbyBtn.classList.toggle('hidden', !isHost);
  roNextBtn.classList.toggle('hidden', !isHost);
  roWaitingHost.classList.toggle('hidden', isHost);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// UI tlačítka
createRoomBtn.addEventListener('click', () => {
  sound.unlock();
  const name = playerNameInput.value.trim() || 'Agent';
  localStorage.setItem('stiny_name', name);
  send({ type: 'create_room', name });
});

joinRoomBtn.addEventListener('click', () => {
  sound.unlock();
  const name = playerNameInput.value.trim() || 'Agent';
  const code = roomCodeInput.value.trim().toUpperCase();
  if (!code) return showError(titleError, 'Zadej 4místný kód místnosti.');
  localStorage.setItem('stiny_name', name);
  send({ type: 'join_room', name, code });
});

roomCodeInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') joinRoomBtn.click(); });
playerNameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') createRoomBtn.click(); });

copyInviteBtn.addEventListener('click', () => {
  if (!currentRoomCode) return;
  const link = `${window.location.origin}${window.location.pathname}?room=${currentRoomCode}`;
  navigator.clipboard?.writeText(link).then(
    () => { copyInviteBtn.textContent = 'Zkopírováno!'; setTimeout(() => (copyInviteBtn.textContent = 'Kopírovat odkaz'), 1800); },
    () => window.prompt('Zkopíruj odkaz pro kamarády:', link)
  );
});

leaveRoomBtn.addEventListener('click', () => send({ type: 'leave_room' }));

function pushHostSettings() {
  send({
    type: 'update_settings',
    settings: {
      roundDuration: Number(settingDuration.value),
      crowdSize: Number(settingCrowd.value),
      tasksTarget: Number(settingTasks.value),
      sniperCount: Number(settingSnipers.value),
      autoRotateSniper: settingRotate.checked,
    },
  });
}
[settingDuration, settingCrowd, settingTasks, settingSnipers, settingRotate].forEach((el) => el.addEventListener('change', pushHostSettings));

startRoundBtn.addEventListener('click', () => { sound.unlock(); send({ type: 'start_round' }); });
roLobbyBtn.addEventListener('click', () => send({ type: 'return_lobby' }));
roNextBtn.addEventListener('click', () => send({ type: 'start_round' }));

abilityBtn.addEventListener('click', () => { sound.unlock(); send({ type: 'use_ability', x: cursorWorldX, y: cursorWorldY }); });
blendBtn.addEventListener('click', () => { sound.unlock(); send({ type: 'toggle_blend' }); });
disguiseToggleBtn.addEventListener('click', () => {
  disguisePickerOpen = !disguisePickerOpen;
  disguiseBar.classList.toggle('hidden', !disguisePickerOpen);
});
muteBtn.addEventListener('click', () => {
  const m = sound.toggleMute();
  muteBtn.textContent = m ? '🔇' : '🔊';
});

// Interaktivní minimapa (nikdy nevystřelí!)
function panFromMinimap(e) {
  if (!gameState || gameState.role !== 'SNIPER') return;
  const pt = renderer.minimapToWorld(minimapCanvas, e.clientX, e.clientY);
  camX = pt.x;
  camY = pt.y;
  clampCam();
}
minimapCanvas.addEventListener('mousedown', (e) => {
  e.stopPropagation();
  e.preventDefault();
  minimapDragging = true;
  panFromMinimap(e);
});
window.addEventListener('mousemove', (e) => {
  if (minimapDragging) panFromMinimap(e);
});
window.addEventListener('mouseup', () => { minimapDragging = false; });

// Vstup myši na hlavním plátně
canvas.addEventListener('mousemove', (e) => {
  cursorScreenX = e.clientX;
  cursorScreenY = e.clientY;
  if (sniperPanning) {
    const dx = e.clientX - panLastX;
    const dy = e.clientY - panLastY;
    panLastX = e.clientX;
    panLastY = e.clientY;
    camX -= dx / camZoom;
    camY -= dy / camZoom;
    clampCam();
  }
  const wp = renderer.screenToWorld(e.clientX, e.clientY);
  cursorWorldX = wp.x;
  cursorWorldY = wp.y;

  if (agentMouseDown && gameState && gameState.role === 'AGENT') {
    if (Math.hypot(e.clientX - agentMouseStartX, e.clientY - agentMouseStartY) > 12) {
      agentMouseSteerActive = true;
    }
  }
});

canvas.addEventListener('mousedown', (e) => {
  sound.unlock();
  if (!gameState || gameState.phase !== 'PLAYING') return;
  cursorScreenX = e.clientX;
  cursorScreenY = e.clientY;
  const wp = renderer.screenToWorld(e.clientX, e.clientY);
  cursorWorldX = wp.x;
  cursorWorldY = wp.y;

  if (gameState.role === 'SNIPER') {
    if (e.button === 1) {
      sniperPanning = true;
      panLastX = e.clientX;
      panLastY = e.clientY;
      e.preventDefault();
    } else if (e.button === 0) {
      send({ type: 'shoot', x: wp.x, y: wp.y });
    } else if (e.button === 2) {
      let closest = null;
      let bestD = 30;
      for (const ent of interpMap.values()) {
        const d = Math.min(Math.hypot(ent.x - wp.x, ent.y - wp.y), Math.hypot(ent.x - wp.x, ent.y - 12 - wp.y));
        if (d < bestD) { bestD = d; closest = ent; }
      }
      if (closest) {
        if (pinnedIds.has(closest.id)) pinnedIds.delete(closest.id);
        else {
          if (pinnedIds.size >= 4) pinnedIds.delete(pinnedIds.values().next().value);
          pinnedIds.add(closest.id);
        }
      }
    }
  } else if (gameState.role === 'AGENT') {
    if (e.button === 0) {
      agentMouseDown = true;
      agentMouseDownTime = performance.now();
      agentMouseStartX = e.clientX;
      agentMouseStartY = e.clientY;
      agentMouseSteerActive = false;
    } else if (e.button === 2) {
      send({ type: 'toggle_blend' });
    }
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 1) sniperPanning = false;
  if (e.button === 0 && agentMouseDown) {
    const heldMs = performance.now() - agentMouseDownTime;
    if (!agentMouseSteerActive && heldMs < 200 && gameState && gameState.role === 'AGENT' && gameState.phase === 'PLAYING') {
      const wp = renderer.screenToWorld(e.clientX, e.clientY);
      send({ type: 'move_target', x: wp.x, y: wp.y });
    }
    agentMouseDown = false;
    agentMouseSteerActive = false;
  }
});

canvas.addEventListener('wheel', (e) => {
  if (!gameState || gameState.role !== 'SNIPER') return;
  e.preventDefault();
  const delta = e.deltaY < 0 ? 1.12 : 0.89;
  targetZoom = Math.max(0.52, Math.min(1.48, targetZoom * delta));
}, { passive: false });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function updateKey(code, pressed) {
  if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'SELECT')) return;
  switch (code) {
    case 'KeyW': case 'ArrowUp': keys.up = pressed; break;
    case 'KeyS': case 'ArrowDown': keys.down = pressed; break;
    case 'KeyA': case 'ArrowLeft': keys.left = pressed; break;
    case 'KeyD': case 'ArrowRight': keys.right = pressed; break;
    case 'ShiftLeft': case 'ShiftRight': keys.sprint = pressed; break;
    case 'KeyE': keys.interact = pressed; break;
    case 'KeyC':
      if (pressed && gameState && gameState.role === 'AGENT' && gameState.phase === 'PLAYING') {
        send({ type: 'toggle_blend' });
      }
      break;
    case 'KeyQ': case 'Space':
      if (pressed && gameState && gameState.phase === 'PLAYING') {
        send({ type: 'use_ability', x: cursorWorldX, y: cursorWorldY });
      }
      break;
    case 'KeyF':
      if (pressed && gameState && gameState.role === 'AGENT' && gameState.agent && gameState.agent.disguiseReady) {
        disguisePickerOpen = !disguisePickerOpen;
        disguiseBar.classList.toggle('hidden', !disguisePickerOpen);
      }
      break;
    case 'KeyM':
      if (pressed) {
        const m = sound.toggleMute();
        muteBtn.textContent = m ? '🔇' : '🔊';
      }
      break;
    default:
      if (pressed && disguisePickerOpen && code.startsWith('Digit')) {
        const num = Number(code.slice(5));
        if (num >= 1 && num <= 6) {
          send({ type: 'choose_disguise', index: num - 1 });
          disguisePickerOpen = false;
          disguiseBar.classList.add('hidden');
        }
      }
      break;
  }
}

window.addEventListener('keydown', (e) => {
  if (e.repeat && ['KeyQ', 'KeyC', 'KeyF', 'KeyM', 'Space'].includes(e.code)) return;
  updateKey(e.code, true);
});
window.addEventListener('keyup', (e) => updateKey(e.code, false));
window.addEventListener('blur', () => {
  keys.up = keys.down = keys.left = keys.right = keys.sprint = keys.interact = false;
  agentMouseDown = false;
  agentMouseSteerActive = false;
  sniperPanning = false;
});
window.addEventListener('resize', () => { renderer.resize(); clampCam(); });
renderer.resize();

function pollGamepad() {
  if (!navigator.getGamepads) return { moveX: 0, moveY: 0, interact: false, sprint: false };
  const pads = navigator.getGamepads();
  const pad = Array.from(pads).find((p) => p && p.connected);
  if (!pad) return { moveX: 0, moveY: 0, interact: false, sprint: false };

  let mx = pad.axes[0] || 0;
  let my = pad.axes[1] || 0;
  const mag = Math.hypot(mx, my);
  if (mag < 0.14) { mx = 0; my = 0; }
  else if (mag > 1) { mx /= mag; my /= mag; }

  const btnA = Boolean(pad.buttons[0]?.pressed);
  const btnX = Boolean(pad.buttons[2]?.pressed);
  const btnY = Boolean(pad.buttons[3]?.pressed);
  const btnB = Boolean(pad.buttons[1]?.pressed);
  const btnSprint = Boolean(pad.buttons[4]?.pressed || pad.buttons[5]?.pressed || pad.buttons[10]?.pressed);

  if (btnX && !prevPadButtons[2]) send({ type: 'use_ability', x: cursorWorldX, y: cursorWorldY });
  if (btnY && !prevPadButtons[3] && gameState && gameState.role === 'AGENT') send({ type: 'toggle_blend' });
  if (btnB && !prevPadButtons[1] && gameState && gameState.agent && gameState.agent.disguiseReady) {
    disguisePickerOpen = !disguisePickerOpen;
    disguiseBar.classList.toggle('hidden', !disguisePickerOpen);
  }
  prevPadButtons = [btnA, btnB, btnX, btnY];

  return { moveX: mx, moveY: my, interact: btnA, sprint: btnSprint };
}

function lerpAngle(a, b, t) {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function gameLoop(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameMs) / 1000));
  lastFrameMs = now;

  // Interpolace postav
  const alpha = Math.min(1, dt * 15);
  for (const ent of interpMap.values()) {
    const dist = Math.hypot(ent.tx - ent.x, ent.ty - ent.y);
    if (dist > 180) { ent.x = ent.tx; ent.y = ent.ty; }
    else { ent.x += (ent.tx - ent.x) * alpha; ent.y += (ent.ty - ent.y) * alpha; }
    ent.a = lerpAngle(ent.a, ent.ta, alpha);
  }

  // Kamera podle role
  if (gameState && gameState.role === 'SNIPER') {
    const panSpeed = 620 / camZoom;
    if (keys.left) camX -= panSpeed * dt;
    if (keys.right) camX += panSpeed * dt;
    if (keys.up) camY -= panSpeed * dt;
    if (keys.down) camY += panSpeed * dt;
    camZoom += (targetZoom - camZoom) * Math.min(1, dt * 10);
    clampCam();
    minimapZoom.textContent = `${camZoom.toFixed(1)}×`;
    minimapDistrict.textContent = getDistrictAt(camX, camY).name;
  } else if (gameState && gameState.agent) {
    const selfEnt = interpMap.get(gameState.agent.selfEntityId);
    if (selfEnt) {
      camX += (selfEnt.x - camX) * Math.min(1, dt * 6.5);
      camY += (selfEnt.y - camY) * Math.min(1, dt * 6.5);
      camZoom += (1.05 - camZoom) * Math.min(1, dt * 6);
      clampCam();
    }
  }

  renderer.setCamera(camX, camY, camZoom);
  const wp = renderer.screenToWorld(cursorScreenX, cursorScreenY);
  cursorWorldX = wp.x;
  cursorWorldY = wp.y;

  // 360° pohyb Agenta (držení myši / gamepad)
  let moveX = 0;
  let moveY = 0;
  const gp = pollGamepad();
  if (gameState && gameState.role === 'AGENT' && gameState.agent) {
    if (Math.hypot(gp.moveX, gp.moveY) > 0.08) {
      moveX = gp.moveX;
      moveY = gp.moveY;
    } else if (agentMouseDown && (agentMouseSteerActive || performance.now() - agentMouseDownTime > 150)) {
      const selfEnt = interpMap.get(gameState.agent.selfEntityId);
      if (selfEnt) {
        const dx = cursorWorldX - selfEnt.x;
        const dy = cursorWorldY - selfEnt.y;
        const d = Math.hypot(dx, dy);
        if (d > 14) {
          const strength = Math.min(1, d / 75);
          moveX = (dx / d) * strength;
          moveY = (dy / d) * strength;
        }
      }
    }
  }

  // Odesílání vstupu (~25Hz)
  if (gameState && (gameState.phase === 'PLAYING' || gameState.phase === 'COUNTDOWN') && now - lastInputSendMs >= 40) {
    lastInputSendMs = now;
    send({
      type: 'input',
      input: {
        up: gameState.role === 'AGENT' ? keys.up : false,
        down: gameState.role === 'AGENT' ? keys.down : false,
        left: gameState.role === 'AGENT' ? keys.left : false,
        right: gameState.role === 'AGENT' ? keys.right : false,
        moveX: Math.round(moveX * 100) / 100,
        moveY: Math.round(moveY * 100) / 100,
        sprint: keys.sprint || gp.sprint,
        interact: keys.interact || gp.interact,
        mouseX: Math.round(cursorWorldX),
        mouseY: Math.round(cursorWorldY),
      },
    });
  }

  const ents = Array.from(interpMap.values());
  renderer.render(gameState, ents, {
    dt,
    clientX: cursorScreenX,
    clientY: cursorScreenY,
    cursorScreenX,
    cursorScreenY,
    pinnedIds,
    showBarricadePreview,
  });

  if (gameState && (gameState.phase === 'PLAYING' || gameState.phase === 'COUNTDOWN')) {
    renderer.renderMinimap(minimapCanvas, gameState, ents);
  }

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
renderLoadoutCards();
