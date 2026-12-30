// Autoritativní herní engine v2.0 pro „Stíny na náměstí“ (velké 2.5D město, 360° pohyb, tramvaj, 3 typy misí)
import {
  WORLD_W,
  WORLD_H,
  TICK_MS,
  WALK_SPEED,
  SPRINT_SPEED,
  ENTITY_RADIUS,
  SNIPER_MAX_AMMO,
  SNIPER_AMMO_REGEN_SEC,
  SNIPER_CIVILIAN_RELOAD_SEC,
  SNIPER_HIT_RELOAD_SEC,
  SNIPER_HIT_RADIUS,
  SNIPER_SCOPE_RADIUS,
  SNIPER_SCOPE_RADIUS_BLACKOUT,
  SNIPER_SCOPE_RADIUS_FOG,
  PICKUP_DURATION_SEC,
  DROPOFF_DURATION_SEC,
  INTEL_DURATION_SEC,
  CONTACT_DURATION_SEC,
  INTERACT_RADIUS,
  CONTACT_RADIUS,
  TRAM_TRACK_Y,
  TRAM_WIDTH,
  TRAM_HEIGHT,
  TRAM_SPEED,
  APPEARANCE_OPTIONS,
  AGENT_ABILITIES,
  SNIPER_ABILITIES,
  CROWD_EVENTS,
  MAP_PICKUP_ZONES,
  MAP_DROPOFF_ZONES,
  MAP_INTEL_ZONES,
  MAP_BENCHES,
  MAP_DOORS,
  LOUDSPEAKER_POS,
  getDistrictAt,
  randomAppearance,
  cloneAppearance,
} from '../shared/constants.js';
import {
  resolveCircleCollisions,
  getWaypointTarget,
  pickNextWaypoint,
  findValidSpawnPoint,
  canPlaceBarricade,
  findNearestWaypoint,
  findNearestBench,
  findNearestGatherPoint,
  findPathStep,
} from './map.js';

const AGENT_ABILITY_MAP = Object.fromEntries(AGENT_ABILITIES.map((a) => [a.id, a]));
const SNIPER_ABILITY_MAP = Object.fromEntries(SNIPER_ABILITIES.map((a) => [a.id, a]));
const EVENT_KEYS = Object.keys(CROWD_EVENTS);
const MISSION_CYCLE = ['COURIER', 'INTEL', 'CONTACT'];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a, b, t) {
  const diff = normalizeAngle(b - a);
  return a + diff * t;
}

function approach(cur, target, maxDelta) {
  if (cur < target) return Math.min(target, cur + maxDelta);
  if (cur > target) return Math.max(target, cur - maxDelta);
  return target;
}

function generateDisguiseChoices(currentApp, count = 6) {
  const choices = [];
  const used = new Set([`${currentApp.coat}_${currentApp.hat}_${currentApp.hatColor}`]);
  for (let attempt = 0; attempt < 60 && choices.length < count; attempt++) {
    const candidate = randomAppearance(currentApp.hasBriefcase);
    const key = `${candidate.coat}_${candidate.hat}_${candidate.hatColor}`;
    if (used.has(key)) continue;
    used.add(key);
    choices.push(candidate);
  }
  while (choices.length < count) {
    choices.push(randomAppearance(currentApp.hasBriefcase));
  }
  return choices;
}

export class Room {
  constructor(code, onEmpty) {
    this.code = code;
    this.onEmpty = onEmpty;
    this.hostId = null;
    this.state = 'LOBBY'; // LOBBY | COUNTDOWN | PLAYING | ROUND_OVER
    this.players = new Map();
    this.roundNumber = 0;
    this.lastSniperIds = [];

    this.settings = {
      sniperCount: 1,
      roundDuration: 210,
      crowdSize: 95,
      tasksTarget: 0, // 0 = auto (max(3, agents * 2 + 1))
      autoRotateSniper: true,
    };

    // Stavy kola
    this.countdownTimer = 0;
    this.roundTimer = 0;
    this.roundElapsed = 0;
    this.tasksDone = 0;
    this.tasksTarget = 3;
    this.entities = [];
    this.entitiesById = new Map();
    this.occupiedBenches = new Set(); // benchId
    this.sniperStates = new Map();
    this.agentStates = new Map();
    this.smokes = [];
    this.barricades = [];
    this.shots = [];
    this.flashes = []; // { id, x, y, ttl } pro fotoaparát/intel
    this.notices = [];
    this.pendingIntelPings = []; // { delay, x, y, r, districtName, kind }
    this.activeIntelPings = []; // { id, x, y, r, districtName, kind, ttl, maxTtl }
    this.activeEvent = null;
    this.nextEventTimer = 18;
    this.lastEventId = null;
    this.flareTimer = 0;
    this.nextFxId = 1;
    this.lastRoundResult = null;
    this.sniperRotationCursor = 0;

    // Živá tramvaj
    this.tram = {
      active: false,
      x: -TRAM_WIDTH,
      y: TRAM_TRACK_Y,
      dir: 1,
      speed: TRAM_SPEED,
      w: TRAM_WIDTH,
      h: TRAM_HEIGHT,
      nextSpawnTimer: 12,
    };

    this.tickHandle = null;
    this.lastTickMs = Date.now();
    this.emptyTimeout = null;
  }

  startLoop() {
    if (this.tickHandle) return;
    this.lastTickMs = Date.now();
    this.tickHandle = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTickMs) / 1000));
      this.lastTickMs = now;
      this.tick(dt);
    }, TICK_MS);
  }

  destroy() {
    if (this.tickHandle) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
    if (this.emptyTimeout) {
      clearTimeout(this.emptyTimeout);
      this.emptyTimeout = null;
    }
  }

  addPlayer(client, rawName) {
    if (this.emptyTimeout) {
      clearTimeout(this.emptyTimeout);
      this.emptyTimeout = null;
    }
    if (this.players.size >= 8) {
      return { error: 'Místnost je plná (max. 8 hráčů).' };
    }
    const cleanName = String(rawName || '').trim().slice(0, 18) || `Hráč ${this.players.size + 1}`;

    const player = {
      id: client.id,
      client,
      name: cleanName,
      score: 0,
      role: 'AGENT',
      preferredSniper: false,
      agentAbility: AGENT_ABILITIES[0].id,
      sniperAbility: SNIPER_ABILITIES[0].id,
      input: {
        up: false,
        down: false,
        left: false,
        right: false,
        moveX: 0,
        moveY: 0,
        moveTarget: null,
        sprint: false,
        interact: false,
        blend: false,
        mouseX: WORLD_W / 2,
        mouseY: WORLD_H / 2,
      },
      roundStats: {
        deliveries: 0,
        kills: 0,
        civKills: 0,
        survived: false,
      },
    };

    this.players.set(client.id, player);
    if (!this.hostId) {
      this.hostId = client.id;
    }

    if (this.state === 'PLAYING' || this.state === 'COUNTDOWN') {
      player.role = 'SPECTATOR';
    } else {
      this.assignLobbyRoles();
    }

    this.broadcastLobby();
    return { ok: true, player };
  }

  removePlayer(clientId) {
    const player = this.players.get(clientId);
    if (!player) return;
    this.players.delete(clientId);

    if (this.players.size === 0) {
      this.hostId = null;
      this.emptyTimeout = setTimeout(() => {
        if (this.players.size === 0 && this.onEmpty) {
          this.onEmpty(this.code);
        }
      }, 60000);
      this.emptyTimeout.unref();
      return;
    }

    if (this.hostId === clientId) {
      this.hostId = this.players.keys().next().value;
    }

    if (this.state === 'PLAYING' || this.state === 'COUNTDOWN') {
      if (player.role === 'AGENT') {
        const ag = this.agentStates.get(clientId);
        if (ag && ag.alive) {
          ag.alive = false;
          const ent = this.entitiesById.get(ag.entityId);
          if (ent) {
            ent.alive = false;
            this.releaseBench(ent);
          }
          this.pushNotice(`Agent ${player.name} se odpojil.`, 'info', 4);
        }
      } else if (player.role === 'SNIPER') {
        this.sniperStates.delete(clientId);
        this.pushNotice(`Odstřelovač ${player.name} se odpojil.`, 'info', 4);
      }
      if (this.state === 'PLAYING') {
        this.checkWinConditions();
      } else if (this.state === 'COUNTDOWN' && this.players.size < 2) {
        this.state = 'LOBBY';
        this.assignLobbyRoles();
        this.broadcastLobby();
      }
    } else {
      this.assignLobbyRoles();
      this.broadcastLobby();
    }
  }

  assignLobbyRoles() {
    const list = Array.from(this.players.values());
    if (list.length === 0) return;
    const maxSnipers = list.length >= 6 ? Math.min(2, this.settings.sniperCount) : 1;
    let snipersChosen = 0;

    for (const p of list) {
      if (p.preferredSniper && snipersChosen < maxSnipers) {
        p.role = 'SNIPER';
        snipersChosen++;
      } else {
        p.role = 'AGENT';
      }
    }

    if (snipersChosen < maxSnipers) {
      for (const p of list) {
        if (p.role === 'AGENT' && snipersChosen < maxSnipers) {
          p.role = 'SNIPER';
          snipersChosen++;
        }
      }
    }
  }

  rotateSniperForNextRound() {
    const list = Array.from(this.players.values());
    if (list.length < 2) return;
    for (const p of list) p.preferredSniper = false;
    const maxSnipers = list.length >= 6 ? Math.min(2, this.settings.sniperCount) : 1;
    for (let i = 0; i < maxSnipers; i++) {
      this.sniperRotationCursor = (this.sniperRotationCursor + 1) % list.length;
      list[this.sniperRotationCursor].preferredSniper = true;
    }
  }

  handleMessage(clientId, msg) {
    const player = this.players.get(clientId);
    if (!player || !msg || typeof msg !== 'object') return;

    switch (msg.type) {
      case 'update_loadout': {
        if (msg.agentAbility && AGENT_ABILITY_MAP[msg.agentAbility]) {
          player.agentAbility = msg.agentAbility;
        }
        if (msg.sniperAbility && SNIPER_ABILITY_MAP[msg.sniperAbility]) {
          player.sniperAbility = msg.sniperAbility;
        }
        this.broadcastLobby();
        break;
      }

      case 'update_settings': {
        if (clientId !== this.hostId || this.state !== 'LOBBY') return;
        const s = msg.settings || {};
        if (s.sniperCount !== undefined) {
          this.settings.sniperCount = clamp(Number(s.sniperCount) || 1, 1, 2);
        }
        if (s.roundDuration !== undefined) {
          this.settings.roundDuration = clamp(Number(s.roundDuration) || 210, 120, 360);
        }
        if (s.crowdSize !== undefined) {
          this.settings.crowdSize = clamp(Number(s.crowdSize) || 95, 50, 130);
        }
        if (s.tasksTarget !== undefined) {
          this.settings.tasksTarget = clamp(Number(s.tasksTarget) || 0, 0, 15);
        }
        if (s.autoRotateSniper !== undefined) {
          this.settings.autoRotateSniper = Boolean(s.autoRotateSniper);
        }
        this.assignLobbyRoles();
        this.broadcastLobby();
        break;
      }

      case 'set_sniper': {
        if (clientId !== this.hostId || this.state !== 'LOBBY') return;
        const target = this.players.get(msg.playerId);
        if (!target) return;
        const maxSnipers = this.players.size >= 6 ? Math.min(2, this.settings.sniperCount) : 1;
        if (maxSnipers === 1) {
          for (const p of this.players.values()) p.preferredSniper = false;
          target.preferredSniper = true;
        } else {
          target.preferredSniper = !target.preferredSniper;
          const active = Array.from(this.players.values()).filter((p) => p.preferredSniper);
          if (active.length > maxSnipers) {
            active[0].preferredSniper = false;
          }
        }
        this.assignLobbyRoles();
        this.broadcastLobby();
        break;
      }

      case 'start_round': {
        if (clientId !== this.hostId) return;
        if (this.state !== 'LOBBY' && this.state !== 'ROUND_OVER') return;
        if (this.players.size < 2) {
          player.client.send({
            type: 'error',
            message: 'Pro spuštění hry jsou potřeba alespoň 2 hráči.',
          });
          return;
        }
        this.startNewRound();
        break;
      }

      case 'return_lobby': {
        if (clientId !== this.hostId) return;
        if (this.state !== 'ROUND_OVER') return;
        this.state = 'LOBBY';
        if (this.settings.autoRotateSniper) {
          this.rotateSniperForNextRound();
        }
        this.assignLobbyRoles();
        this.broadcastLobby();
        break;
      }

      case 'input': {
        const inp = msg.input;
        if (!inp || typeof inp !== 'object') return;
        player.input.up = Boolean(inp.up);
        player.input.down = Boolean(inp.down);
        player.input.left = Boolean(inp.left);
        player.input.right = Boolean(inp.right);
        player.input.moveX = Number.isFinite(inp.moveX) ? clamp(inp.moveX, -1, 1) : 0;
        player.input.moveY = Number.isFinite(inp.moveY) ? clamp(inp.moveY, -1, 1) : 0;
        if (inp.moveTarget && Number.isFinite(inp.moveTarget.x) && Number.isFinite(inp.moveTarget.y)) {
          player.input.moveTarget = {
            x: clamp(inp.moveTarget.x, 30, WORLD_W - 30),
            y: clamp(inp.moveTarget.y, 30, WORLD_H - 30),
          };
        } else if (inp.clearMoveTarget) {
          player.input.moveTarget = null;
        }
        player.input.sprint = Boolean(inp.sprint);
        player.input.interact = Boolean(inp.interact);
        if (inp.blend !== undefined) {
          player.input.blend = Boolean(inp.blend);
        }
        if (Number.isFinite(inp.mouseX) && Number.isFinite(inp.mouseY)) {
          player.input.mouseX = clamp(inp.mouseX, 0, WORLD_W);
          player.input.mouseY = clamp(inp.mouseY, 0, WORLD_H);
        }
        break;
      }

      case 'move_target': {
        if (this.state !== 'PLAYING' || player.role !== 'AGENT') return;
        if (Number.isFinite(msg.x) && Number.isFinite(msg.y)) {
          player.input.moveTarget = {
            x: clamp(msg.x, 30, WORLD_W - 30),
            y: clamp(msg.y, 30, WORLD_H - 30),
          };
        }
        break;
      }

      case 'toggle_blend': {
        if (this.state !== 'PLAYING' || player.role !== 'AGENT') return;
        this.toggleAgentBlend(player);
        break;
      }

      case 'shoot': {
        if (this.state !== 'PLAYING' || player.role !== 'SNIPER') return;
        const sx = Number.isFinite(msg.x) ? clamp(msg.x, 0, WORLD_W) : player.input.mouseX;
        const sy = Number.isFinite(msg.y) ? clamp(msg.y, 0, WORLD_H) : player.input.mouseY;
        this.handleSniperShot(player, sx, sy);
        break;
      }

      case 'use_ability': {
        if (this.state !== 'PLAYING') return;
        if (player.role === 'AGENT') {
          this.handleAgentAbility(player);
        } else if (player.role === 'SNIPER') {
          const ax = Number.isFinite(msg.x) ? clamp(msg.x, 0, WORLD_W) : player.input.mouseX;
          const ay = Number.isFinite(msg.y) ? clamp(msg.y, 0, WORLD_H) : player.input.mouseY;
          this.handleSniperAbility(player, ax, ay);
        }
        break;
      }

      case 'choose_disguise': {
        if (this.state !== 'PLAYING' || player.role !== 'AGENT') return;
        const index = Number(msg.index);
        this.handleAgentDisguiseChoice(player, index);
        break;
      }

      default:
        break;
    }
  }

  releaseBench(ent) {
    if (ent && ent.benchId) {
      this.occupiedBenches.delete(ent.benchId);
      ent.benchId = null;
    }
  }

  toggleAgentBlend(player) {
    const ag = this.agentStates.get(player.id);
    const ent = ag ? this.entitiesById.get(ag.entityId) : null;
    if (!ag || !ent || !ag.alive) return;

    if (ent.pose === 'sit' || ent.pose === 'read') {
      this.releaseBench(ent);
      ent.pose = 'stand';
      ent.reading = false;
      player.client.send({ type: 'sfx', sound: 'paper' });
      return;
    }

    // Zastav případný pohyb click-to-walk
    player.input.moveTarget = null;
    ent.vx = 0;
    ent.vy = 0;

    // Zkus si sednout na nejbližší volnou lavičku
    const bench = findNearestBench(ent.x, ent.y, 52);
    if (bench && !this.occupiedBenches.has(bench.id)) {
      this.occupiedBenches.add(bench.id);
      ent.benchId = bench.id;
      ent.x = bench.seatX;
      ent.y = bench.seatY;
      ent.angle = bench.facingAngle;
      ent.pose = 'sit';
      ent.reading = Math.random() < 0.72;
      player.client.send({ type: 'sfx', sound: 'paper' });
      player.client.send({ type: 'toast', text: 'Sedíš na lavičce jako běžný civilista.', kind: 'ok' });
    } else {
      ent.pose = 'read';
      ent.reading = true;
      player.client.send({ type: 'sfx', sound: 'paper' });
      player.client.send({ type: 'toast', text: 'Vytáhl jsi noviny a splynul s okolím.', kind: 'ok' });
    }
  }

  startNewRound() {
    this.roundNumber++;
    this.assignLobbyRoles();
    this.state = 'COUNTDOWN';
    this.countdownTimer = 3.0;
    this.roundTimer = this.settings.roundDuration;
    this.roundElapsed = 0;
    this.tasksDone = 0;
    this.smokes = [];
    this.barricades = [];
    this.shots = [];
    this.flashes = [];
    this.notices = [];
    this.pendingIntelPings = [];
    this.activeIntelPings = [];
    this.occupiedBenches.clear();
    this.activeEvent = null;
    this.flareTimer = 0;
    this.nextEventTimer = 17 + Math.random() * 6;
    this.lastRoundResult = null;
    this.entities = [];
    this.entitiesById.clear();
    this.sniperStates.clear();
    this.agentStates.clear();

    this.tram = {
      active: false,
      x: -TRAM_WIDTH,
      y: TRAM_TRACK_Y,
      dir: 1,
      speed: TRAM_SPEED,
      w: TRAM_WIDTH,
      h: TRAM_HEIGHT,
      nextSpawnTimer: 10 + Math.random() * 6,
    };

    const playersList = Array.from(this.players.values());
    const snipers = playersList.filter((p) => p.role === 'SNIPER');
    const agents = playersList.filter((p) => p.role === 'AGENT');

    this.lastSniperIds = snipers.map((s) => s.id);
    this.tasksTarget =
      this.settings.tasksTarget > 0
        ? this.settings.tasksTarget
        : Math.max(3, agents.length * 2 + 1);

    const totalEntities = this.settings.crowdSize + agents.length;
    const idPool = shuffle(Array.from({ length: totalEntities }, (_, i) => i + 1));
    const spawnPoints = [];

    // Vytvoř AI civilisty
    for (let i = 0; i < this.settings.crowdSize; i++) {
      const entityId = idPool.pop();
      const sp = findValidSpawnPoint(spawnPoints, 32);
      spawnPoints.push(sp);
      const nextWp = pickNextWaypoint(sp.wpIdx);
      const target = getWaypointTarget(nextWp);

      const ent = {
        entityId,
        isAgent: false,
        playerId: null,
        alive: true,
        x: sp.x,
        y: sp.y,
        vx: 0,
        vy: 0,
        angle: Math.atan2(target.y - sp.y, target.x - sp.x),
        stride: Math.random() * Math.PI * 2,
        speed: 0,
        appearance: randomAppearance(),
        pose: 'walk', // walk | stand | sit | read | inspect | chat
        reading: false,
        benchId: null,
        umbrellaOpen: false,
        showingPapers: false,
        invisibleTimer: 0,
        // AI
        wpIdx: nextWp,
        prevWpIdx: sp.wpIdx,
        targetX: target.x,
        targetY: target.y,
        pauseTimer: Math.random() < 0.22 ? 1.5 + Math.random() * 3.5 : 0,
        sitTimer: 0,
        doorCooldown: 12 + Math.random() * 25,
        eventDelayTimer: 0,
        eventReacted: false,
        panicTimer: 0,
        panicAngle: 0,
        commotionTimer: 0,
      };
      this.entities.push(ent);
      this.entitiesById.set(entityId, ent);
    }

    // Několik civilistů rovnou posaď na lavičky pro živé město od první vteřiny
    const freeBenches = shuffle([...MAP_BENCHES]);
    let seatedCount = 0;
    for (const ent of this.entities) {
      if (ent.isAgent || seatedCount >= 5 || freeBenches.length === 0) break;
      const b = freeBenches.pop();
      this.occupiedBenches.add(b.id);
      ent.benchId = b.id;
      ent.x = b.seatX;
      ent.y = b.seatY;
      ent.angle = b.facingAngle;
      ent.pose = 'sit';
      ent.reading = Math.random() < 0.72;
      ent.sitTimer = 8 + Math.random() * 14;
      seatedCount++;
    }

    // Vytvoř Agenty
    for (const p of agents) {
      p.roundStats = { deliveries: 0, kills: 0, civKills: 0, survived: true };
      p.input.moveTarget = null;
      const entityId = idPool.pop();
      const sp = findValidSpawnPoint(spawnPoints, 48);
      spawnPoints.push(sp);

      const ent = {
        entityId,
        isAgent: true,
        playerId: p.id,
        alive: true,
        x: sp.x,
        y: sp.y,
        vx: 0,
        vy: 0,
        angle: Math.random() * Math.PI * 2,
        stride: 0,
        speed: 0,
        appearance: randomAppearance(),
        pose: 'stand',
        reading: false,
        benchId: null,
        umbrellaOpen: false,
        showingPapers: false,
        invisibleTimer: 0,
      };
      this.entities.push(ent);
      this.entitiesById.set(entityId, ent);

      const startCycleIdx = Math.floor(Math.random() * MISSION_CYCLE.length);
      const ag = {
        playerId: p.id,
        entityId,
        alive: true,
        missionCycleIdx: startCycleIdx,
        missionType: null,
        carrying: false,
        pickupZoneId: null,
        dropoffZoneId: null,
        intelZoneId: null,
        contactEntityId: null,
        interactProgress: 0,
        interactZoneType: null,
        abilityId: p.agentAbility || AGENT_ABILITIES[0].id,
        abilityCooldown: 0,
        invisibleTimer: 0,
        interactWasDown: false,
        stuckTimer: 0,
        disguiseReady: false,
        disguiseTimer: 0,
        disguiseChoices: null,
        dossierAlertTimer: 0,
        pendingDisguiseDelay: 0,
      };
      this.agentStates.set(p.id, ag);
      this.assignNextMission(ag, ent);
    }

    // Vytvoř Odstřelovače
    for (const p of snipers) {
      p.roundStats = { deliveries: 0, kills: 0, civKills: 0, survived: true };
      this.sniperStates.set(p.id, {
        playerId: p.id,
        ammo: SNIPER_MAX_AMMO,
        maxAmmo: SNIPER_MAX_AMMO,
        ammoRegenTimer: SNIPER_AMMO_REGEN_SEC,
        reloadLock: 0,
        scopeX: 1700,
        scopeY: 740,
        abilityId: p.sniperAbility || SNIPER_ABILITIES[0].id,
        abilityCooldown: 0,
        hiddenScopeTimer: 0,
        dossierTimer: 0,
        dossierAppearance: null,
      });
    }

    this.entities.sort((a, b) => a.entityId - b.entityId);
    this.pushNotice(`Kolo ${this.roundNumber} začíná!`, 'info', 3.2);
    this.broadcastRoundStart();
  }

  assignNextMission(ag, ent) {
    const mType = MISSION_CYCLE[ag.missionCycleIdx % MISSION_CYCLE.length];
    ag.missionCycleIdx++;
    ag.missionType = mType;
    ag.carrying = false;
    ag.pickupZoneId = null;
    ag.dropoffZoneId = null;
    ag.intelZoneId = null;
    ag.contactEntityId = null;
    ag.interactProgress = 0;

    if (mType === 'COURIER') {
      const z = this.pickFarZone(MAP_PICKUP_ZONES, ent.x, ent.y, 400);
      ag.pickupZoneId = z.id;
    } else if (mType === 'INTEL') {
      const z = this.pickFarZone(MAP_INTEL_ZONES, ent.x, ent.y, 420);
      ag.intelZoneId = z.id;
    } else {
      // CONTACT: vyber živého civilistu z jiné oblasti města
      const candidates = this.entities.filter(
        (o) => !o.isAgent && o.alive && dist(o.x, o.y, ent.x, ent.y) >= 480
      );
      const pool = candidates.length > 0 ? candidates : this.entities.filter((o) => !o.isAgent && o.alive);
      if (pool.length > 0) {
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        ag.contactEntityId = chosen.entityId;
      } else {
        // Fallback na INTEL
        ag.missionType = 'INTEL';
        ag.intelZoneId = MAP_INTEL_ZONES[0].id;
      }
    }
  }

  pickFarZone(zones, fromX, fromY, minDist) {
    const far = zones.filter((z) => dist(z.x, z.y, fromX, fromY) >= minDist);
    const pool = far.length > 0 ? far : zones;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  scheduleIntelPing(x, y, kind = 'mission', delay = 2.2) {
    const d = getDistrictAt(x, y);
    const jitterX = (Math.random() - 0.5) * 260;
    const jitterY = (Math.random() - 0.5) * 200;
    this.pendingIntelPings.push({
      delay,
      x: clamp(x + jitterX, 180, WORLD_W - 180),
      y: clamp(y + jitterY, 180, WORLD_H - 180),
      r: kind === 'pickup' ? 360 : 310,
      districtName: d.name,
      kind,
    });
  }

  pushNotice(text, kind = 'info', ttl = 4.0) {
    this.notices.push({ id: this.nextFxId++, text, kind, ttl });
    if (this.notices.length > 6) this.notices.shift();
  }

  isEntityHiddenByTram(ent) {
    if (!this.tram.active) return false;
    return (
      Math.abs(ent.x - this.tram.x) < this.tram.w * 0.48 &&
      ent.y > this.tram.y - 46 &&
      ent.y < this.tram.y + 18
    );
  }

  isEntityInSmoke(ent) {
    for (const s of this.smokes) {
      if (dist(ent.x, ent.y, s.x, s.y) < s.r * 0.78) {
        return true;
      }
    }
    return false;
  }

  handleSniperShot(player, x, y) {
    const sn = this.sniperStates.get(player.id);
    if (!sn) return;
    if (sn.reloadLock > 0 || sn.ammo < 1) {
      player.client.send({ type: 'sfx', sound: 'empty' });
      return;
    }

    // Zohledni 2.5D výšku postavy (tělo je lehce nad nohama ent.y - 10)
    let target = null;
    let bestD = SNIPER_HIT_RADIUS;

    for (const ent of this.entities) {
      if (!ent.alive) continue;
      if (ent.invisibleTimer > 0) continue;
      if (this.isEntityInSmoke(ent)) continue;
      if (this.isEntityHiddenByTram(ent)) continue;
      const d = Math.min(dist(x, y, ent.x, ent.y), dist(x, y, ent.x, ent.y - 12));
      if (d <= bestD) {
        bestD = d;
        target = ent;
      }
    }

    if (!target) {
      sn.ammo = Math.max(0, sn.ammo - 1);
      if (sn.ammo < sn.maxAmmo && sn.ammoRegenTimer <= 0) {
        sn.ammoRegenTimer = SNIPER_AMMO_REGEN_SEC;
      }
      sn.reloadLock = 1.4;
      this.shots.push({ id: this.nextFxId++, x, y, hitType: 'miss', ttl: 0.9 });
      this.triggerPanicAround(x, y, 220, 2.4);
      this.broadcastSfx('shot', { x, y, hitType: 'miss' });
      return;
    }

    target.alive = false;
    this.releaseBench(target);

    if (target.isAgent) {
      const ag = this.agentStates.get(target.playerId);
      const agentPlayer = this.players.get(target.playerId);
      if (ag) ag.alive = false;
      if (agentPlayer) agentPlayer.roundStats.survived = false;

      sn.reloadLock = SNIPER_HIT_RELOAD_SEC;
      player.roundStats.kills++;
      player.score += 150;
      this.shots.push({ id: this.nextFxId++, x: target.x, y: target.y - 10, hitType: 'agent', ttl: 1.3 });
      this.triggerPanicAround(target.x, target.y, 260, 3.0);
      this.pushNotice('Tajný agent byl zneškodněn!', 'danger', 4.5);
      this.broadcastSfx('shot_agent', { x: target.x, y: target.y });
      this.checkWinConditions();
    } else {
      sn.ammo = Math.max(0, sn.ammo - 1);
      if (sn.ammo < sn.maxAmmo && sn.ammoRegenTimer <= 0) {
        sn.ammoRegenTimer = SNIPER_AMMO_REGEN_SEC;
      }
      sn.reloadLock = SNIPER_CIVILIAN_RELOAD_SEC;
      player.roundStats.civKills++;
      player.score = Math.max(0, player.score - 25);
      this.shots.push({ id: this.nextFxId++, x: target.x, y: target.y - 10, hitType: 'civilian', ttl: 1.3 });
      this.triggerPanicAround(target.x, target.y, 260, 3.0);
      this.pushNotice('Zasažen nevinný civilista! Přebíjení 3 s.', 'warn', 3.5);
      this.broadcastSfx('shot_civ', { x: target.x, y: target.y });
    }
  }

  triggerPanicAround(x, y, radius, duration) {
    for (const ent of this.entities) {
      if (ent.isAgent || !ent.alive) continue;
      const d = dist(x, y, ent.x, ent.y);
      if (d <= radius) {
        this.releaseBench(ent);
        ent.pose = 'walk';
        ent.reading = false;
        ent.panicTimer = Math.max(ent.panicTimer, duration * (0.8 + Math.random() * 0.4));
        ent.panicAngle = Math.atan2(ent.y - y, ent.x - x) + (Math.random() - 0.5) * 0.7;
        ent.pauseTimer = 0;
        ent.sitTimer = 0;
      }
    }
  }

  handleAgentAbility(player) {
    const ag = this.agentStates.get(player.id);
    if (!ag || !ag.alive || ag.abilityCooldown > 0) return;
    const ent = this.entitiesById.get(ag.entityId);
    if (!ent || !ent.alive) return;

    const ab = AGENT_ABILITY_MAP[ag.abilityId];
    if (!ab) return;

    if (ab.id === 'COAT_SWAP') {
      let nearest = null;
      let bestD = 78;
      for (const other of this.entities) {
        if (other.isAgent || !other.alive) continue;
        const d = dist(ent.x, ent.y, other.x, other.y);
        if (d < bestD) {
          bestD = d;
          nearest = other;
        }
      }
      if (!nearest) {
        player.client.send({
          type: 'toast',
          text: 'V dosahu není žádný civilista pro výměnu kabátu.',
          kind: 'warn',
        });
        return;
      }
      const oldAgentApp = cloneAppearance(ent.appearance);
      const oldCivApp = cloneAppearance(nearest.appearance);
      ent.appearance = { ...oldCivApp, hasBriefcase: ag.carrying ? true : oldCivApp.hasBriefcase };
      nearest.appearance = { ...oldAgentApp, hasBriefcase: oldAgentApp.hasBriefcase && !ag.carrying };
      ag.abilityCooldown = ab.cooldown;
      player.client.send({ type: 'sfx', sound: 'ability_swap' });
      player.client.send({ type: 'toast', text: 'Kabát a klobouk úspěšně vyměněny!', kind: 'ok' });
    } else if (ab.id === 'INVISIBILITY') {
      ag.invisibleTimer = ab.duration;
      ent.invisibleTimer = ab.duration;
      ag.interactProgress = 0;
      ag.abilityCooldown = ab.cooldown;
      player.client.send({ type: 'sfx', sound: 'ability_cloak' });
      player.client.send({ type: 'toast', text: 'Na chvíli jsi zmizel odstřelovači z očí.', kind: 'ok' });
    } else if (ab.id === 'SMOKE') {
      this.smokes.push({
        id: this.nextFxId++,
        x: ent.x,
        y: ent.y,
        r: 155,
        ttl: ab.duration,
        maxTtl: ab.duration,
      });
      ag.abilityCooldown = ab.cooldown;
      this.broadcastSfx('smoke', { x: ent.x, y: ent.y });
      player.client.send({ type: 'toast', text: 'Kouřová clona vypuštěna.', kind: 'ok' });
    } else if (ab.id === 'COMMOTION') {
      const nearby = this.entities
        .filter((o) => !o.isAgent && o.alive && dist(ent.x, ent.y, o.x, o.y) <= 260)
        .sort((a, b) => dist(ent.x, ent.y, a.x, a.y) - dist(ent.x, ent.y, b.x, b.y))
        .slice(0, 5);
      for (const civ of nearby) {
        this.releaseBench(civ);
        civ.pose = 'walk';
        civ.reading = false;
        civ.commotionTimer = ab.duration * (0.85 + Math.random() * 0.35);
        civ.panicAngle = Math.random() * Math.PI * 2;
        civ.pauseTimer = 0;
        civ.sitTimer = 0;
      }
      ag.abilityCooldown = ab.cooldown;
      this.broadcastSfx('commotion', { x: ent.x, y: ent.y });
      player.client.send({ type: 'toast', text: 'Rozruch vyvolán – civilisté prchají!', kind: 'ok' });
    }
  }

  handleSniperAbility(player, x, y) {
    const sn = this.sniperStates.get(player.id);
    if (!sn || sn.abilityCooldown > 0) return;
    const ab = SNIPER_ABILITY_MAP[sn.abilityId];
    if (!ab) return;

    if (ab.id === 'HIDDEN_SCOPE') {
      sn.hiddenScopeTimer = ab.duration;
      sn.abilityCooldown = ab.cooldown;
      player.client.send({ type: 'sfx', sound: 'ability_hidden' });
      player.client.send({ type: 'toast', text: 'Skrytá optika aktivní (8 s).', kind: 'ok' });
    } else if (ab.id === 'BARRICADE') {
      let w = 132;
      let h = 28;
      let bx = x - w / 2;
      let by = y - h / 2;
      if (!canPlaceBarricade(bx, by, w, h)) {
        w = 28;
        h = 132;
        bx = x - w / 2;
        by = y - h / 2;
      }
      if (!canPlaceBarricade(bx, by, w, h)) {
        player.client.send({
          type: 'toast',
          text: 'Sem nelze zátaras postavit (překáží budova nebo voda).',
          kind: 'warn',
        });
        return;
      }
      this.barricades.push({
        id: this.nextFxId++,
        x: bx,
        y: by,
        w,
        h,
        ttl: ab.duration,
        maxTtl: ab.duration,
      });
      sn.abilityCooldown = ab.cooldown;
      this.pushNotice('V ulicích byl vztyčen dočasný zátaras!', 'warn', 3.2);
      this.broadcastSfx('barricade', { x, y });
    } else if (ab.id === 'FLARE') {
      this.flareTimer = Math.max(this.flareTimer, ab.duration);
      sn.abilityCooldown = ab.cooldown;
      this.pushNotice('Nad městem vzplála světlice!', 'warn', 3.5);
      this.broadcastSfx('flare', {});
    } else if (ab.id === 'DOSSIER') {
      const aliveAgents = Array.from(this.agentStates.values()).filter((a) => a.alive);
      if (aliveAgents.length === 0) return;
      const chosen = aliveAgents[Math.floor(Math.random() * aliveAgents.length)];
      const ent = this.entitiesById.get(chosen.entityId);
      if (!ent) return;

      sn.dossierTimer = ab.duration;
      sn.dossierAppearance = cloneAppearance(ent.appearance);
      sn.abilityCooldown = ab.cooldown;

      chosen.pendingDisguiseDelay = 5.5;
      chosen.dossierAlertTimer = 3.5;

      player.client.send({ type: 'sfx', sound: 'ability_dossier' });
      player.client.send({ type: 'toast', text: 'Dossier otevřen – podoba agenta odhalena na 7 s!', kind: 'ok' });
    }
  }

  handleAgentDisguiseChoice(player, index) {
    const ag = this.agentStates.get(player.id);
    if (!ag || !ag.alive || !ag.disguiseReady || !ag.disguiseChoices) return;
    if (!Number.isInteger(index) || index < 0 || index >= ag.disguiseChoices.length) return;
    const ent = this.entitiesById.get(ag.entityId);
    if (!ent) return;

    const chosen = cloneAppearance(ag.disguiseChoices[index]);
    ent.appearance = {
      ...chosen,
      hasBriefcase: ag.carrying ? true : chosen.hasBriefcase,
    };
    ag.disguiseReady = false;
    ag.disguiseTimer = 0;
    ag.disguiseChoices = null;
    player.client.send({ type: 'sfx', sound: 'ability_swap' });
    player.client.send({ type: 'toast', text: 'Převlek úspěšně změněn!', kind: 'ok' });
  }

  startRandomCrowdEvent() {
    let pool = EVENT_KEYS.filter((k) => k !== this.lastEventId);
    if (pool.length === 0) pool = EVENT_KEYS;
    const id = pool[Math.floor(Math.random() * pool.length)];
    this.lastEventId = id;
    const def = CROWD_EVENTS[id];
    this.activeEvent = {
      id,
      phase: 'WARNING',
      timer: 3.0,
      duration: def.duration,
    };
    this.pushNotice(def.warning, 'event', 3.0);
    this.broadcastSfx('event_warn', { id });
  }

  tick(dt) {
    if (this.state === 'LOBBY' || this.state === 'ROUND_OVER') return;

    if (this.state === 'COUNTDOWN') {
      this.countdownTimer -= dt;
      if (this.countdownTimer <= 0) {
        this.state = 'PLAYING';
        this.broadcastSfx('round_start', {});
      }
      this.broadcastSnapshots();
      return;
    }

    this.roundElapsed += dt;
    this.roundTimer = Math.max(0, this.roundTimer - dt);
    this.flareTimer = Math.max(0, this.flareTimer - dt);

    this.smokes = this.smokes.filter((s) => (s.ttl -= dt) > 0);
    this.barricades = this.barricades.filter((b) => (b.ttl -= dt) > 0);
    this.shots = this.shots.filter((sh) => (sh.ttl -= dt) > 0);
    this.flashes = this.flashes.filter((f) => (f.ttl -= dt) > 0);
    this.notices = this.notices.filter((n) => (n.ttl -= dt) > 0);

    // Zpožděná hlášení ze čtvrtí pro odstřelovače
    for (let i = this.pendingIntelPings.length - 1; i >= 0; i--) {
      const p = this.pendingIntelPings[i];
      p.delay -= dt;
      if (p.delay <= 0) {
        this.pendingIntelPings.splice(i, 1);
        this.activeIntelPings.push({
          id: this.nextFxId++,
          x: Math.round(p.x),
          y: Math.round(p.y),
          r: p.r,
          districtName: p.districtName,
          kind: p.kind,
          ttl: 8.5,
          maxTtl: 8.5,
        });
        for (const sid of this.sniperStates.keys()) {
          const sp = this.players.get(sid);
          if (sp) {
            sp.client.send({ type: 'sfx', sound: 'intel_ping' });
            sp.client.send({
              type: 'toast',
              text:
                p.kind === 'pickup'
                  ? `Hlášení: Podezřelý pohyb ve čtvrti ${p.districtName}!`
                  : `Hlášení: Dokončená aktivita ve čtvrti ${p.districtName}!`,
              kind: 'warn',
            });
          }
        }
      }
    }
    this.activeIntelPings = this.activeIntelPings.filter((p) => (p.ttl -= dt) > 0);

    this.updateTram(dt);
    this.updateCrowdEvent(dt);
    this.updateSnipers(dt);
    this.updateAgents(dt);
    this.updateCivilians(dt);
    this.checkWinConditions();
    this.broadcastSnapshots();
  }

  updateTram(dt) {
    const t = this.tram;
    if (!t.active) {
      t.nextSpawnTimer -= dt;
      if (t.nextSpawnTimer <= 0) {
        t.active = true;
        t.dir = Math.random() < 0.5 ? 1 : -1;
        t.x = t.dir === 1 ? -t.w : WORLD_W + t.w;
        this.broadcastSfx('tram_bell', {});
        this.pushNotice('Po hlavní třídě projíždí tramvaj.', 'info', 2.8);
      }
      return;
    }

    t.x += t.dir * t.speed * dt;
    // Jemně odsunout postavy z kolejí, pokud tramvaj projíždí přímo přes ně
    for (const ent of this.entities) {
      if (!ent.alive) continue;
      if (Math.abs(ent.x - t.x) < t.w * 0.52 && Math.abs(ent.y - t.y) < t.h * 0.62) {
        ent.y = ent.y < t.y ? t.y - t.h * 0.68 : t.y + t.h * 0.68;
      }
    }

    if ((t.dir === 1 && t.x > WORLD_W + t.w + 80) || (t.dir === -1 && t.x < -t.w - 80)) {
      t.active = false;
      t.nextSpawnTimer = 24 + Math.random() * 12;
    }
  }

  updateCrowdEvent(dt) {
    if (this.activeEvent) {
      this.activeEvent.timer -= dt;
      if (this.activeEvent.phase === 'WARNING' && this.activeEvent.timer <= 0) {
        this.activeEvent.phase = 'ACTIVE';
        this.activeEvent.timer = this.activeEvent.duration;
        const def = CROWD_EVENTS[this.activeEvent.id];
        this.pushNotice(`${def.name}!`, 'event', 4.0);
        this.broadcastSfx('event_start', { id: this.activeEvent.id });

        for (const ent of this.entities) {
          if (ent.isAgent) continue;
          ent.eventReacted = false;
          ent.eventDelayTimer = 0.35 + Math.random() * 1.45;
        }
      } else if (this.activeEvent.phase === 'ACTIVE' && this.activeEvent.timer <= 0) {
        this.activeEvent = null;
        this.nextEventTimer = 22 + Math.random() * 8;
        this.broadcastSfx('event_end', {});
        for (const ent of this.entities) {
          ent.umbrellaOpen = false;
          ent.showingPapers = false;
          ent.eventReacted = false;
        }
      }
    } else {
      this.nextEventTimer -= dt;
      if (this.nextEventTimer <= 0 && this.roundTimer > 22) {
        this.startRandomCrowdEvent();
      }
    }
  }

  updateSnipers(dt) {
    for (const [pid, sn] of this.sniperStates.entries()) {
      const p = this.players.get(pid);
      if (!p) continue;
      sn.scopeX = p.input.mouseX;
      sn.scopeY = p.input.mouseY;
      sn.reloadLock = Math.max(0, sn.reloadLock - dt);
      sn.abilityCooldown = Math.max(0, sn.abilityCooldown - dt);
      sn.hiddenScopeTimer = Math.max(0, sn.hiddenScopeTimer - dt);
      sn.dossierTimer = Math.max(0, sn.dossierTimer - dt);
      if (sn.dossierTimer <= 0) sn.dossierAppearance = null;

      if (sn.ammo < sn.maxAmmo) {
        sn.ammoRegenTimer -= dt;
        if (sn.ammoRegenTimer <= 0) {
          sn.ammo++;
          sn.ammoRegenTimer = sn.ammo < sn.maxAmmo ? SNIPER_AMMO_REGEN_SEC : 0;
          p.client.send({ type: 'sfx', sound: 'ammo_regen' });
        }
      } else {
        sn.ammoRegenTimer = 0;
      }
    }
  }

  updateAgents(dt) {
    const activeEventId = this.activeEvent && this.activeEvent.phase === 'ACTIVE' ? this.activeEvent.id : null;

    for (const [pid, ag] of this.agentStates.entries()) {
      const p = this.players.get(pid);
      const ent = this.entitiesById.get(ag.entityId);
      if (!p || !ent || !ag.alive) continue;

      ag.abilityCooldown = Math.max(0, ag.abilityCooldown - dt);
      if (ag.invisibleTimer > 0) {
        ag.invisibleTimer = Math.max(0, ag.invisibleTimer - dt);
        ent.invisibleTimer = ag.invisibleTimer;
      }
      if (ag.dossierAlertTimer > 0) ag.dossierAlertTimer = Math.max(0, ag.dossierAlertTimer - dt);
      if (ag.pendingDisguiseDelay > 0) {
        ag.pendingDisguiseDelay -= dt;
        if (ag.pendingDisguiseDelay <= 0) {
          ag.disguiseReady = true;
          ag.disguiseTimer = 22.0;
          ag.disguiseChoices = generateDisguiseChoices(ent.appearance, 6);
          p.client.send({ type: 'sfx', sound: 'dossier_alert' });
          p.client.send({
            type: 'toast',
            text: 'Odstřelovač má tvou fotku! Stiskni [F] pro změnu převleku.',
            kind: 'danger',
          });
        }
      }
      if (ag.disguiseReady) {
        ag.disguiseTimer -= dt;
        if (ag.disguiseTimer <= 0) {
          ag.disguiseReady = false;
          ag.disguiseChoices = null;
        }
      }

      // 360° vstup: analogový joystick / držená myš -> jinak klávesnice -> jinak click-to-walk
      let dirX = 0;
      let dirY = 0;
      let throttle = 0;

      const analogMag = Math.hypot(p.input.moveX, p.input.moveY);
      if (analogMag > 0.08) {
        dirX = p.input.moveX / analogMag;
        dirY = p.input.moveY / analogMag;
        throttle = Math.min(1, analogMag);
        p.input.moveTarget = null;
      } else {
        const kx = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
        const ky = (p.input.down ? 1 : 0) - (p.input.up ? 1 : 0);
        const kmag = Math.hypot(kx, ky);
        if (kmag > 0) {
          dirX = kx / kmag;
          dirY = ky / kmag;
          throttle = 1;
          p.input.moveTarget = null;
        } else if (p.input.moveTarget) {
          const td = dist(ent.x, ent.y, p.input.moveTarget.x, p.input.moveTarget.y);
          if (td <= 10) {
            p.input.moveTarget = null;
          } else {
            const step = findPathStep(ent.x, ent.y, p.input.moveTarget.x, p.input.moveTarget.y, this.barricades);
            dirX = step.x;
            dirY = step.y;
            throttle = Math.min(1, td / 26);
          }
        }
      }

      let maxSpeed = p.input.sprint ? SPRINT_SPEED : WALK_SPEED;
      if (activeEventId === 'BLACKOUT') maxSpeed *= 1.15;
      else if (activeEventId === 'FOG') maxSpeed *= 0.88;

      const targetVx = dirX * maxSpeed * throttle;
      const targetVy = dirY * maxSpeed * throttle;

      // Sjednocená setrvačnost pohybu a otáčení (nerozeznatelné od AI civilistů)
      const accel = 460;
      ent.vx = approach(ent.vx, targetVx, accel * dt);
      ent.vy = approach(ent.vy, targetVy, accel * dt);

      const prevX = ent.x;
      const prevY = ent.y;
      if (Math.hypot(ent.vx, ent.vy) > 2) {
        this.releaseBench(ent);
        const res = resolveCircleCollisions(
          ent.x + ent.vx * dt,
          ent.y + ent.vy * dt,
          ENTITY_RADIUS,
          this.barricades
        );
        ent.x = res.x;
        ent.y = res.y;
        if (res.hit && p.input.moveTarget) {
          ag.stuckTimer += dt;
          if (ag.stuckTimer > 0.6) {
            p.input.moveTarget = null;
            ag.stuckTimer = 0;
          }
        } else {
          ag.stuckTimer = 0;
        }
      } else {
        const res = resolveCircleCollisions(ent.x, ent.y, ENTITY_RADIUS, this.barricades);
        ent.x = res.x;
        ent.y = res.y;
      }

      const actualSpeed = Math.hypot(ent.x - prevX, ent.y - prevY) / dt;
      ent.speed = actualSpeed;
      if (actualSpeed > 8) {
        ent.angle = lerpAngle(ent.angle, Math.atan2(ent.y - prevY, ent.x - prevX), Math.min(1, dt * 8.5));
        ent.stride += actualSpeed * dt * 0.14;
        ent.pose = 'walk';
        ent.reading = false;
      } else if (ent.pose === 'walk' || ent.pose === 'inspect') {
        ent.pose = 'stand';
      }

      const interactPressed = p.input.interact && !ag.interactWasDown;
      ag.interactWasDown = p.input.interact;

      // Reakce na živé události přes E
      if (activeEventId === 'RAIN') {
        if (interactPressed) {
          ent.umbrellaOpen = !ent.umbrellaOpen;
          p.client.send({ type: 'sfx', sound: 'umbrella' });
        }
      } else if (activeEventId === 'PATROL_CHECK') {
        if (actualSpeed > 18) {
          ent.showingPapers = false;
        } else if (p.input.interact) {
          ent.showingPapers = true;
        }
      } else if (activeEventId === 'BROADCAST') {
        if (actualSpeed <= 18 && p.input.interact) {
          const toSpeaker = Math.atan2(LOUDSPEAKER_POS.y - ent.y, LOUDSPEAKER_POS.x - ent.x);
          ent.angle = lerpAngle(ent.angle, toSpeaker, Math.min(1, dt * 9));
        }
        ent.umbrellaOpen = false;
        ent.showingPapers = false;
      } else {
        ent.umbrellaOpen = false;
        ent.showingPapers = false;
      }

      // Mise (nelze během neviditelnosti)
      const canDoMission = ag.invisibleTimer <= 0;
      ag.interactZoneType = null;
      let doingMission = false;

      if (ag.missionType === 'COURIER') {
        const zone = ag.carrying
          ? MAP_DROPOFF_ZONES.find((z) => z.id === ag.dropoffZoneId)
          : MAP_PICKUP_ZONES.find((z) => z.id === ag.pickupZoneId);
        if (zone && dist(ent.x, ent.y, zone.x, zone.y) <= Math.max(zone.r, INTERACT_RADIUS)) {
          ag.interactZoneType = ag.carrying ? 'dropoff' : 'pickup';
          if (p.input.interact && canDoMission && actualSpeed < 34) {
            doingMission = true;
            ent.pose = 'inspect';
            const dur = ag.carrying ? DROPOFF_DURATION_SEC : PICKUP_DURATION_SEC;
            ag.interactProgress = Math.min(1, ag.interactProgress + dt / dur);
            if (ag.interactProgress >= 1) {
              ag.interactProgress = 0;
              if (!ag.carrying) {
                ag.carrying = true;
                ent.appearance.hasBriefcase = true;
                const dropZone = this.pickFarZone(MAP_DROPOFF_ZONES, zone.x, zone.y, 520);
                ag.dropoffZoneId = dropZone.id;
                ag.pickupZoneId = null;
                p.client.send({ type: 'sfx', sound: 'pickup' });
                p.client.send({
                  type: 'toast',
                  text: `Kufřík vyzvednut! Doruč ho na: ${dropZone.name}.`,
                  kind: 'ok',
                });
                this.scheduleIntelPing(zone.x, zone.y, 'pickup', 2.8);
              } else {
                this.completeAgentMission(p, ag, ent, zone.x, zone.y, 'pickup');
              }
            }
          }
        }
      } else if (ag.missionType === 'INTEL') {
        const zone = MAP_INTEL_ZONES.find((z) => z.id === ag.intelZoneId);
        if (zone && dist(ent.x, ent.y, zone.x, zone.y) <= Math.max(zone.r, INTERACT_RADIUS)) {
          ag.interactZoneType = 'intel';
          if (p.input.interact && canDoMission && actualSpeed < 34) {
            doingMission = true;
            ent.pose = 'inspect';
            ag.interactProgress = Math.min(1, ag.interactProgress + dt / INTEL_DURATION_SEC);
            if (ag.interactProgress >= 1) {
              this.flashes.push({ id: this.nextFxId++, x: zone.x, y: zone.y, ttl: 0.45 });
              p.client.send({ type: 'sfx', sound: 'camera_click' });
              this.completeAgentMission(p, ag, ent, zone.x, zone.y, 'mission');
            }
          }
        }
      } else if (ag.missionType === 'CONTACT') {
        let contactEnt = this.entitiesById.get(ag.contactEntityId);
        if (!contactEnt || !contactEnt.alive) {
          // Pokud spojku omylem trefil odstřelovač, přiřaď novou
          const pool = this.entities.filter((o) => !o.isAgent && o.alive);
          if (pool.length > 0) {
            contactEnt = pool[Math.floor(Math.random() * pool.length)];
            ag.contactEntityId = contactEnt.entityId;
          }
        }
        if (contactEnt && dist(ent.x, ent.y, contactEnt.x, contactEnt.y) <= CONTACT_RADIUS) {
          ag.interactZoneType = 'contact';
          if (p.input.interact && canDoMission) {
            doingMission = true;
            ag.interactProgress = Math.min(1, ag.interactProgress + dt / CONTACT_DURATION_SEC);
            if (ag.interactProgress >= 1) {
              p.client.send({ type: 'sfx', sound: 'paper' });
              this.completeAgentMission(p, ag, ent, contactEnt.x, contactEnt.y, 'mission');
            }
          }
        }
      }

      if (!doingMission) {
        ag.interactProgress = Math.max(0, ag.interactProgress - dt * 0.55);
        // Krátké E mimo zónu mise u lavičky = posadit se
        if (interactPressed && !activeEventId && !ag.interactZoneType) {
          const bench = findNearestBench(ent.x, ent.y, 46);
          if (bench) this.toggleAgentBlend(p);
        }
      }
    }
  }

  completeAgentMission(player, ag, ent, fxX, fxY, pingKind) {
    ag.interactProgress = 0;
    this.tasksDone++;
    player.roundStats.deliveries++;
    player.score += 50;
    player.client.send({ type: 'sfx', sound: 'dropoff' });
    this.pushNotice(`Tajný úkol dokončen! (${this.tasksDone}/${this.tasksTarget})`, 'ok', 4.0);
    this.scheduleIntelPing(fxX, fxY, pingKind, 2.2);
    this.assignNextMission(ag, ent);
  }

  updateCivilians(dt) {
    const activeEventId = this.activeEvent && this.activeEvent.phase === 'ACTIVE' ? this.activeEvent.id : null;

    for (const ent of this.entities) {
      if (ent.isAgent || !ent.alive) continue;

      if (activeEventId) {
        if (!ent.eventReacted) {
          ent.eventDelayTimer -= dt;
          if (ent.eventDelayTimer <= 0) ent.eventReacted = true;
        }
        if (ent.eventReacted) {
          if (activeEventId === 'RAIN') ent.umbrellaOpen = true;
          else if (activeEventId === 'PATROL_CHECK') ent.showingPapers = true;
        }
      }

      // Panika / Rozruch
      if (ent.panicTimer > 0 || ent.commotionTimer > 0) {
        this.releaseBench(ent);
        ent.pose = 'walk';
        ent.reading = false;
        if (ent.panicTimer > 0) ent.panicTimer = Math.max(0, ent.panicTimer - dt);
        if (ent.commotionTimer > 0) {
          ent.commotionTimer = Math.max(0, ent.commotionTimer - dt);
          if (Math.random() < dt * 1.4) ent.panicAngle += (Math.random() - 0.5) * 1.4;
        }
        ent.showingPapers = false;
        const sp = SPRINT_SPEED * (ent.commotionTimer > 0 ? 0.94 : 1.0);
        const res = resolveCircleCollisions(
          ent.x + Math.cos(ent.panicAngle) * sp * dt,
          ent.y + Math.sin(ent.panicAngle) * sp * dt,
          ENTITY_RADIUS,
          this.barricades
        );
        if (res.hit) ent.panicAngle += Math.PI * 0.65 + (Math.random() - 0.5) * 0.5;
        ent.x = res.x;
        ent.y = res.y;
        ent.angle = lerpAngle(ent.angle, ent.panicAngle, Math.min(1, dt * 10));
        ent.speed = sp;
        ent.stride += sp * dt * 0.14;
        continue;
      }

      // Sedí na lavičce (přeruší se při kontrole/hlášení/zvonech)
      if (ent.pose === 'sit') {
        ent.sitTimer -= dt;
        ent.speed = 0;
        if (ent.sitTimer <= 0 || (ent.eventReacted && (activeEventId === 'BROADCAST' || activeEventId === 'PATROL_CHECK' || activeEventId === 'BELLS'))) {
          this.releaseBench(ent);
          ent.pose = 'walk';
          ent.reading = false;
        }
        continue;
      }

      // Zastavení během hlášení nebo kontroly hlídky
      if (ent.eventReacted && (activeEventId === 'BROADCAST' || activeEventId === 'PATROL_CHECK')) {
        ent.speed = 0;
        ent.vx = 0;
        ent.vy = 0;
        ent.pose = 'stand';
        ent.reading = false;
        if (activeEventId === 'BROADCAST') {
          const toSpeaker = Math.atan2(LOUDSPEAKER_POS.y - ent.y, LOUDSPEAKER_POS.x - ent.x);
          ent.angle = lerpAngle(ent.angle, toSpeaker, Math.min(1, dt * 6));
        }
        const res = resolveCircleCollisions(ent.x, ent.y, ENTITY_RADIUS, this.barricades);
        ent.x = res.x;
        ent.y = res.y;
        continue;
      }

      // Zvonění zvonů: civilisté se shlukují k nejbližší dominantě
      if (ent.eventReacted && activeEventId === 'BELLS') {
        const gp = findNearestGatherPoint(ent.x, ent.y);
        const gd = dist(ent.x, ent.y, gp.x, gp.y);
        if (gd > 95) {
          const step = findPathStep(ent.x, ent.y, gp.x, gp.y, this.barricades);
          const sp = WALK_SPEED * 1.08;
          const res = resolveCircleCollisions(ent.x + step.x * sp * dt, ent.y + step.y * sp * dt, ENTITY_RADIUS, this.barricades);
          ent.x = res.x;
          ent.y = res.y;
          ent.angle = lerpAngle(ent.angle, Math.atan2(step.y, step.x), Math.min(1, dt * 8));
          ent.speed = sp;
          ent.stride += sp * dt * 0.14;
          ent.pose = 'walk';
        } else {
          ent.speed = 0;
          ent.pose = 'chat';
        }
        continue;
      }

      // Přirozená pauza (čtení novin, prohlížení výlohy, krátký rozhovor)
      if (ent.pauseTimer > 0) {
        ent.pauseTimer -= dt;
        ent.speed = 0;
        ent.vx = 0;
        ent.vy = 0;
        if (ent.pauseTimer <= 0) {
          ent.pose = 'walk';
          ent.reading = false;
        }
        const res = resolveCircleCollisions(ent.x, ent.y, ENTITY_RADIUS, this.barricades);
        ent.x = res.x;
        ent.y = res.y;
        continue;
      }

      ent.doorCooldown -= dt;
      // Občasný vstup do vchodu budovy -> vynoření z jiného vchodu ve městě
      if (ent.doorCooldown <= 0 && MAP_DOORS.length > 2) {
        const nearDoor = MAP_DOORS.find((d) => dist(ent.x, ent.y, d.x, d.y) < 36);
        if (nearDoor && Math.random() < 0.04) {
          const otherDoors = MAP_DOORS.filter((d) => d.id !== nearDoor.id);
          const exitDoor = otherDoors[Math.floor(Math.random() * otherDoors.length)];
          ent.x = exitDoor.x;
          ent.y = exitDoor.y;
          const nwp = findNearestWaypoint(exitDoor.x, exitDoor.y);
          ent.wpIdx = pickNextWaypoint(nwp);
          const t = getWaypointTarget(ent.wpIdx, 34);
          ent.targetX = t.x;
          ent.targetY = t.y;
          ent.doorCooldown = 28 + Math.random() * 25;
          continue;
        }
      }

      // Chůze k cílovému bodu
      const dx = ent.targetX - ent.x;
      const dy = ent.targetY - ent.y;
      const d = Math.hypot(dx, dy);

      if (d < 18) {
        // Šance sednout si na blízkou volnou lavičku
        const bench = findNearestBench(ent.x, ent.y, 120);
        if (bench && !this.occupiedBenches.has(bench.id) && Math.random() < 0.36 && activeEventId !== 'RAIN') {
          this.occupiedBenches.add(bench.id);
          ent.benchId = bench.id;
          ent.x = bench.seatX;
          ent.y = bench.seatY;
          ent.angle = bench.facingAngle;
          ent.pose = 'sit';
          ent.reading = Math.random() < 0.72;
          ent.sitTimer = 7 + Math.random() * 12;
          ent.speed = 0;
          continue;
        }

        const nextWp = pickNextWaypoint(ent.wpIdx, ent.prevWpIdx);
        ent.prevWpIdx = ent.wpIdx;
        ent.wpIdx = nextWp;
        const t = getWaypointTarget(nextWp, 38);
        ent.targetX = t.x;
        ent.targetY = t.y;
        if (Math.random() < 0.34) {
          ent.pauseTimer = 1.8 + Math.random() * 4.0;
          const r = Math.random();
          if (r < 0.32) {
            ent.pose = 'read';
            ent.reading = true;
          } else if (r < 0.62) {
            ent.pose = 'inspect';
            ent.reading = false;
          } else {
            ent.pose = 'chat';
            ent.reading = false;
          }
        }
        ent.speed = 0;
        continue;
      }

      let speedMult = 1.0;
      if (activeEventId === 'BLACKOUT' && ent.eventReacted) speedMult = 1.24;
      else if (activeEventId === 'FOG' && ent.eventReacted) speedMult = 0.82;

      const moveSpeed = WALK_SPEED * speedMult;
      const vx = (dx / d) * moveSpeed;
      const vy = (dy / d) * moveSpeed;
      const res = resolveCircleCollisions(
        ent.x + vx * dt,
        ent.y + vy * dt,
        ENTITY_RADIUS,
        this.barricades
      );

      if (res.hit && dist(res.x, res.y, ent.x, ent.y) < moveSpeed * dt * 0.25) {
        const alt = pickNextWaypoint(findNearestWaypoint(ent.x, ent.y), ent.wpIdx);
        ent.prevWpIdx = ent.wpIdx;
        ent.wpIdx = alt;
        const t = getWaypointTarget(alt, 38);
        ent.targetX = t.x;
        ent.targetY = t.y;
      }

      ent.x = res.x;
      ent.y = res.y;
      ent.angle = lerpAngle(ent.angle, Math.atan2(dy, dx), Math.min(1, dt * 7.5));
      ent.speed = moveSpeed;
      ent.stride += moveSpeed * dt * 0.14;
      ent.pose = 'walk';
    }
  }

  checkWinConditions() {
    if (this.state !== 'PLAYING') return;

    const aliveAgents = Array.from(this.agentStates.values()).filter((a) => a.alive);
    const activeSnipers = Array.from(this.sniperStates.values()).length;

    if (this.tasksDone >= this.tasksTarget) {
      this.endRound('AGENTS', 'Agenti úspěšně splnili všechny tajné úkoly!');
    } else if (aliveAgents.length === 0) {
      this.endRound('SNIPER', 'Odstřelovač vyřadil všechny tajné agenty!');
    } else if (activeSnipers === 0) {
      this.endRound('AGENTS', 'Všichni odstřelovači opustili stanoviště.');
    } else if (this.roundTimer <= 0) {
      this.endRound('SNIPER', 'Vypršel čas! Agenti nestihli dokončit úkoly.');
    }
  }

  endRound(winner, reason) {
    this.state = 'ROUND_OVER';

    for (const p of this.players.values()) {
      if (p.role === 'SNIPER' && winner === 'SNIPER') p.score += 200;
      else if (p.role === 'AGENT' && winner === 'AGENTS') p.score += p.roundStats.survived ? 250 : 100;
    }

    const revealedAgents = [];
    for (const [pid, ag] of this.agentStates.entries()) {
      const p = this.players.get(pid);
      const ent = this.entitiesById.get(ag.entityId);
      if (p && ent) {
        revealedAgents.push({
          playerId: pid,
          name: p.name,
          alive: ag.alive,
          deliveries: p.roundStats.deliveries,
          appearance: cloneAppearance(ent.appearance),
        });
      }
    }

    const scoreboard = Array.from(this.players.values())
      .map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        score: p.score,
        deliveries: p.roundStats.deliveries,
        kills: p.roundStats.kills,
        civKills: p.roundStats.civKills,
        survived: p.roundStats.survived,
      }))
      .sort((a, b) => b.score - a.score);

    this.lastRoundResult = {
      winner,
      reason,
      roundNumber: this.roundNumber,
      tasksDone: this.tasksDone,
      tasksTarget: this.tasksTarget,
      revealedAgents,
      scoreboard,
    };

    const msg = { type: 'round_over', result: this.lastRoundResult, hostId: this.hostId };
    for (const p of this.players.values()) p.client.send(msg);
  }

  broadcastSfx(sound, data = {}) {
    const payload = { type: 'sfx', sound, ...data };
    for (const p of this.players.values()) p.client.send(payload);
  }

  broadcastRoundStart() {
    for (const p of this.players.values()) {
      const ag = this.agentStates.get(p.id);
      const sn = this.sniperStates.get(p.id);
      p.client.send({
        type: 'round_start',
        roundNumber: this.roundNumber,
        role: p.role,
        tasksTarget: this.tasksTarget,
        roundDuration: this.settings.roundDuration,
        abilityId: p.role === 'SNIPER' ? (sn ? sn.abilityId : p.sniperAbility) : (ag ? ag.abilityId : p.agentAbility),
        selfEntityId: ag ? ag.entityId : null,
      });
    }
  }

  broadcastLobby() {
    const players = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      role: p.role,
      agentAbility: p.agentAbility,
      sniperAbility: p.sniperAbility,
      isHost: p.id === this.hostId,
    }));

    const msg = {
      type: 'lobby',
      code: this.code,
      hostId: this.hostId,
      state: this.state,
      settings: this.settings,
      roundNumber: this.roundNumber,
      players,
    };
    for (const p of this.players.values()) p.client.send(msg);
  }

  broadcastSnapshots() {
    const activeEventDef = this.activeEvent ? CROWD_EVENTS[this.activeEvent.id] : null;
    const eventPayload = this.activeEvent
      ? {
          id: this.activeEvent.id,
          name: activeEventDef.name,
          phase: this.activeEvent.phase,
          timer: Math.ceil(this.activeEvent.timer * 10) / 10,
          warning: activeEventDef.warning,
          agentPrompt: activeEventDef.agentPrompt,
          sniperHint: activeEventDef.sniperHint,
        }
      : null;

    const aliveAgentsCount = Array.from(this.agentStates.values()).filter((a) => a.alive).length;
    const totalAgentsCount = this.agentStates.size;
    let scopeRadius = SNIPER_SCOPE_RADIUS;
    if (this.activeEvent && this.activeEvent.phase === 'ACTIVE' && this.flareTimer <= 0) {
      if (this.activeEvent.id === 'BLACKOUT') scopeRadius = SNIPER_SCOPE_RADIUS_BLACKOUT;
      else if (this.activeEvent.id === 'FOG') scopeRadius = SNIPER_SCOPE_RADIUS_FOG;
    }

    // Kompaktní anonymizované entity (žádné info o tom, kdo je agent nebo spojka!)
    const baseEntities = [];
    const sniperEntities = [];
    for (const ent of this.entities) {
      if (!ent.alive) continue;
      const serialized = {
        id: ent.entityId,
        x: Math.round(ent.x),
        y: Math.round(ent.y),
        a: Math.round(ent.angle * 10) / 10,
        st: Math.round(ent.stride * 10) / 10,
        sp: Math.round(ent.speed),
        app: ent.appearance,
        po: ent.pose,
        rd: ent.reading ? 1 : 0,
        u: ent.umbrellaOpen ? 1 : 0,
        p: ent.showingPapers ? 1 : 0,
      };
      baseEntities.push(serialized);

      if (ent.invisibleTimer <= 0 && !this.isEntityInSmoke(ent) && !this.isEntityHiddenByTram(ent)) {
        sniperEntities.push(serialized);
      }
    }

    const scopeHints = [];
    for (const sn of this.sniperStates.values()) {
      if (sn.hiddenScopeTimer <= 0) {
        scopeHints.push({
          x: Math.round(sn.scopeX),
          y: Math.round(sn.scopeY),
          r: scopeRadius,
        });
      }
    }

    const teammateIds = Array.from(this.agentStates.values())
      .filter((a) => a.alive)
      .map((a) => a.entityId);

    const smokesPayload = this.smokes.map((s) => ({
      id: s.id,
      x: Math.round(s.x),
      y: Math.round(s.y),
      r: s.r,
      ttl: Math.round(s.ttl * 10) / 10,
      maxTtl: s.maxTtl,
    }));

    const barricadesPayload = this.barricades.map((b) => ({
      id: b.id,
      x: Math.round(b.x),
      y: Math.round(b.y),
      w: b.w,
      h: b.h,
      ttl: Math.round(b.ttl * 10) / 10,
      maxTtl: b.maxTtl,
    }));

    const shotsPayload = this.shots.map((sh) => ({
      id: sh.id,
      x: Math.round(sh.x),
      y: Math.round(sh.y),
      hitType: sh.hitType,
      ttl: Math.round(sh.ttl * 100) / 100,
    }));

    const tramPayload = this.tram.active
      ? {
          active: true,
          x: Math.round(this.tram.x),
          y: this.tram.y,
          dir: this.tram.dir,
          w: this.tram.w,
          h: this.tram.h,
        }
      : { active: false };

    for (const p of this.players.values()) {
      const common = {
        type: 'state',
        phase: this.state,
        countdown: Math.ceil(this.countdownTimer),
        timer: Math.ceil(this.roundTimer),
        tasksDone: this.tasksDone,
        tasksTarget: this.tasksTarget,
        agentsAlive: aliveAgentsCount,
        agentsTotal: totalAgentsCount,
        event: eventPayload,
        flareTimer: Math.round(this.flareTimer * 10) / 10,
        tram: tramPayload,
        smokes: smokesPayload,
        barricades: barricadesPayload,
        shots: shotsPayload,
        flashes: this.flashes,
        notices: this.notices,
        scopeRadius,
      };

      if (p.role === 'SNIPER') {
        const sn = this.sniperStates.get(p.id);
        p.client.send({
          ...common,
          role: 'SNIPER',
          entities: sniperEntities,
          intelPings: this.activeIntelPings,
          sniper: sn
            ? {
                ammo: sn.ammo,
                maxAmmo: sn.maxAmmo,
                ammoRegenTimer: Math.round(sn.ammoRegenTimer * 10) / 10,
                reloadLock: Math.round(sn.reloadLock * 10) / 10,
                abilityId: sn.abilityId,
                abilityCooldown: Math.round(sn.abilityCooldown * 10) / 10,
                hiddenScopeTimer: Math.round(sn.hiddenScopeTimer * 10) / 10,
                dossierTimer: Math.round(sn.dossierTimer * 10) / 10,
                dossierAppearance: sn.dossierAppearance,
              }
            : null,
        });
      } else if (p.role === 'AGENT') {
        const ag = this.agentStates.get(p.id);
        const ent = ag ? this.entitiesById.get(ag.entityId) : null;
        p.client.send({
          ...common,
          role: 'AGENT',
          entities: baseEntities,
          scopeHints,
          agent: ag
            ? {
                selfEntityId: ag.entityId,
                teammateEntityIds: teammateIds,
                alive: ag.alive,
                districtName: ent ? getDistrictAt(ent.x, ent.y).name : '',
                pose: ent ? ent.pose : 'stand',
                missionType: ag.missionType,
                carrying: ag.carrying,
                pickupZoneId: ag.pickupZoneId,
                dropoffZoneId: ag.dropoffZoneId,
                intelZoneId: ag.intelZoneId,
                contactEntityId: ag.contactEntityId,
                interactProgress: Math.round(ag.interactProgress * 100) / 100,
                interactZoneType: ag.interactZoneType,
                moveTarget: p.input.moveTarget,
                abilityId: ag.abilityId,
                abilityCooldown: Math.round(ag.abilityCooldown * 10) / 10,
                invisibleTimer: Math.round(ag.invisibleTimer * 10) / 10,
                disguiseReady: ag.disguiseReady,
                disguiseTimer: Math.round(ag.disguiseTimer * 10) / 10,
                disguiseChoices: ag.disguiseReady ? ag.disguiseChoices : null,
                dossierAlert: ag.dossierAlertTimer > 0,
              }
            : null,
        });
      } else {
        p.client.send({
          ...common,
          role: 'SPECTATOR',
          entities: baseEntities,
          scopeHints,
        });
      }
    }
  }
}

export { APPEARANCE_OPTIONS };
