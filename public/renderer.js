// 2.5D noir Canvas renderer pro „Stíny na náměstí“ v2.0 (3400×2200 živé město)
import {
  WORLD_W,
  WORLD_H,
  MAP_DISTRICTS,
  MAP_BUILDINGS,
  MAP_LAMPS,
  MAP_BENCHES,
  MAP_TREES,
  MAP_PARKED_VEHICLES,
  MAP_PUDDLES,
  MAP_BRIDGES,
  CANAL_WATER_RECTS,
  PARK_POND_RECT,
  FOUNTAIN_RECT,
  LOUDSPEAKER_POS,
  TRAM_TRACK_Y,
  MAP_PICKUP_ZONES,
  MAP_DROPOFF_ZONES,
  MAP_INTEL_ZONES,
} from '/shared/constants.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.dpr = 1;

    // Stav kamery (aktualizovaný z client.js)
    this.camX = 1700;
    this.camY = 760;
    this.camZoom = 1.0;

    // Offscreen předkreslený terén celého města (3400×2200)
    this.groundCanvas = document.createElement('canvas');
    this.groundCanvas.width = WORLD_W;
    this.groundCanvas.height = WORLD_H;
    this.buildStaticGround();

    // Offscreen maska pro optiku odstřelovače (velikost obrazovky)
    this.maskCanvas = document.createElement('canvas');
    this.maskCtx = this.maskCanvas.getContext('2d');

    // Déšť
    this.rainDrops = Array.from({ length: 190 }, () => ({
      x: Math.random() * 1920,
      y: Math.random() * 1080,
      len: 14 + Math.random() * 16,
      sp: 520 + Math.random() * 240,
    }));

    // Banky mlhy
    this.fogBanks = Array.from({ length: 24 }, () => ({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      rx: 180 + Math.random() * 220,
      ry: 80 + Math.random() * 90,
      sp: 10 + Math.random() * 18,
    }));

    this.resize();
  }

  resize() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = Math.floor(this.viewW * this.dpr);
    this.canvas.height = Math.floor(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;

    this.maskCanvas.width = Math.max(1, Math.floor(this.viewW));
    this.maskCanvas.height = Math.max(1, Math.floor(this.viewH));
  }

  setCamera(x, y, zoom) {
    this.camX = x;
    this.camY = y;
    this.camZoom = zoom;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: Math.max(0, Math.min(WORLD_W, this.camX + (sx - this.viewW / 2) / this.camZoom)),
      y: Math.max(0, Math.min(WORLD_H, this.camY + (sy - this.viewH / 2) / this.camZoom)),
    };
  }

  worldToScreen(wx, wy) {
    return {
      x: (wx - this.camX) * this.camZoom + this.viewW / 2,
      y: (wy - this.camY) * this.camZoom + this.viewH / 2,
    };
  }

  buildStaticGround() {
    const ctx = this.groundCanvas.getContext('2d');

    // Základní tmavá vlhká dlažba
    ctx.fillStyle = '#2d2b29';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Chodníkové a čtvrťové zóny
    // Starý park (trávník + štěrkové cesty)
    ctx.fillStyle = '#273527';
    ctx.fillRect(0, 0, 1080, 1425);
    // Jemná textura trávy
    for (let i = 0; i < 420; i++) {
      const gx = (i * 197) % 1080;
      const gy = (i * 313) % 1425;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(66, 92, 54, 0.25)' : 'rgba(22, 32, 20, 0.28)';
      ctx.beginPath();
      ctx.ellipse(gx, gy, 24 + (i % 3) * 14, 14 + (i % 4) * 7, (i % 5) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Štěrkové parkové cesty
    ctx.strokeStyle = '#5e5648';
    ctx.lineWidth = 76;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 265); ctx.lineTo(1080, 290);
    ctx.moveTo(230, 260); ctx.lineTo(230, 1390);
    ctx.moveTo(520, 260); ctx.lineTo(520, 1390);
    ctx.moveTo(920, 260); ctx.lineTo(920, 1390);
    ctx.moveTo(230, 505); ctx.lineTo(1080, 505);
    ctx.moveTo(230, 935); ctx.lineTo(1080, 935);
    ctx.stroke();

    // Radniční náměstí (teplejší kamenné bloky)
    ctx.fillStyle = '#383430';
    ctx.fillRect(1080, 0, 1240, 1425);
    // Tržnice (terakotovější žula)
    ctx.fillStyle = '#3d332c';
    ctx.fillRect(2320, 0, 1080, 1425);
    // Kavárenská čtvrť
    ctx.fillStyle = '#382f29';
    ctx.fillRect(0, 1535, 1080, 665);
    // Nádražní třída
    ctx.fillStyle = '#323438';
    ctx.fillRect(1080, 1535, 1240, 665);
    // Nábřeží
    ctx.fillStyle = '#2d3236';
    ctx.fillRect(2320, 1535, 1080, 665);

    // Kresba dlažebních kostek na celém městě mimo parkový trávník
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.lineWidth = 1;
    const tw = 36;
    const th = 24;
    for (let y = 0; y < WORLD_H; y += th) {
      const ro = (Math.floor(y / th) % 2) * (tw / 2);
      for (let x = -tw + ro; x < WORLD_W; x += tw) {
        if (x < 1060 && y < 1410) continue; // park má vlastní texturu
        const s = ((x * 17 + y * 31) & 15) / 15;
        if (s > 0.68) {
          ctx.fillStyle = `rgba(255, 232, 192, ${(s - 0.68) * 0.06})`;
          ctx.fillRect(x + 1, y + 1, tw - 2, th - 2);
        } else if (s < 0.26) {
          ctx.fillStyle = `rgba(0, 0, 0, ${(0.26 - s) * 0.14})`;
          ctx.fillRect(x + 1, y + 1, tw - 2, th - 2);
        }
        ctx.strokeRect(x, y, tw, th);
      }
    }

    // Dekorativní mozaiková růžice kolem kašny na náměstí
    const fcx = FOUNTAIN_RECT.x + FOUNTAIN_RECT.w / 2;
    const fcy = FOUNTAIN_RECT.y + FOUNTAIN_RECT.h / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(208, 188, 148, 0.24)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(fcx, fcy, 195, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.arc(fcx, fcy, 238, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Šachovnicová terasa před Kavárnou Orient
    ctx.save();
    for (let tx = 85; tx < 385; tx += 18) {
      for (let ty = 1825; ty < 1905; ty += 18) {
        const even = (Math.floor(tx / 18) + Math.floor(ty / 18)) % 2 === 0;
        ctx.fillStyle = even ? 'rgba(224, 210, 184, 0.14)' : 'rgba(28, 22, 18, 0.28)';
        ctx.fillRect(tx, ty, 18, 18);
      }
    }
    ctx.restore();

    // Hlavní tramvajová třída (y: 1425..1535)
    ctx.fillStyle = '#242322';
    ctx.fillRect(0, 1425, WORLD_W, 110);
    // Obrubníky
    ctx.fillStyle = '#6c655a';
    ctx.fillRect(0, 1421, WORLD_W, 5);
    ctx.fillRect(0, 1534, WORLD_W, 5);
    // Dřevěné pražce
    ctx.fillStyle = 'rgba(82, 62, 46, 0.45)';
    for (let sx = 0; sx < WORLD_W; sx += 26) {
      ctx.fillRect(sx, TRAM_TRACK_Y - 22, 6, 44);
    }
    // Ocelové koleje
    ctx.fillStyle = '#8b9296';
    ctx.fillRect(0, TRAM_TRACK_Y - 17, WORLD_W, 3.5);
    ctx.fillRect(0, TRAM_TRACK_Y + 13.5, WORLD_W, 3.5);
    // Přechody pro chodce
    ctx.fillStyle = 'rgba(232, 222, 198, 0.26)';
    for (const cx of [520, 1050, 1700, 2360, 2820]) {
      for (let sy = 1432; sy < 1528; sy += 16) {
        ctx.fillRect(cx - 28, sy, 56, 8);
      }
    }

    // Jezírko v parku
    const p = PARK_POND_RECT;
    ctx.fillStyle = '#182b33';
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5e5b52';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.fillStyle = 'rgba(92, 146, 162, 0.18)';
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2 - 18, p.y + p.h / 2 - 14, p.w * 0.3, p.h * 0.24, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Kanál na jihovýchodě
    ctx.fillStyle = '#162730';
    ctx.fillRect(2350, 1775, 1050, 118);
    // Kamenné nábřežní zdi
    ctx.fillStyle = '#57534c';
    ctx.fillRect(2350, 1765, 1050, 12);
    ctx.fillRect(2350, 1891, 1050, 12);

    // Kamenné mosty přes kanál
    for (const br of MAP_BRIDGES) {
      ctx.fillStyle = '#47423c';
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.fillStyle = '#6e6659';
      ctx.fillRect(br.x, br.y, 10, br.h);
      ctx.fillRect(br.x + br.w - 10, br.y, 10, br.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1.5;
      for (let by = br.y + 18; by < br.y + br.h; by += 20) {
        ctx.beginPath();
        ctx.moveTo(br.x + 10, by);
        ctx.lineTo(br.x + br.w - 10, by);
        ctx.stroke();
      }
    }

    // Kaluže s vlhkým leskem
    for (const pd of MAP_PUDDLES) {
      ctx.fillStyle = 'rgba(30, 44, 54, 0.56)';
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, pd.rx, pd.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(180, 198, 210, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Podstavy laviček / záblesky lampových sloupů
    for (const lamp of MAP_LAMPS) {
      ctx.fillStyle = '#1b1917';
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  render(state, interpEntities, opts) {
    const ctx = this.ctx;
    const vw = this.viewW;
    const vh = this.viewH;
    const now = performance.now() / 1000;

    const isBlackout = state && state.event && state.event.phase === 'ACTIVE' && state.event.id === 'BLACKOUT';
    const isRain = state && state.event && state.event.phase === 'ACTIVE' && state.event.id === 'RAIN';
    const isBroadcast = state && state.event && state.event.phase === 'ACTIVE' && state.event.id === 'BROADCAST';
    const isFog = state && state.event && state.event.phase === 'ACTIVE' && state.event.id === 'FOG';
    const flareActive = state && state.flareTimer > 0;
    const isSniper = state && state.role === 'SNIPER';

    // Viditelné hranice ve světě (frustum culling)
    const halfW = vw / (2 * this.camZoom) + 180;
    const halfH = vh / (2 * this.camZoom) + 220;
    const vl = this.camX - halfW;
    const vr = this.camX + halfW;
    const vt = this.camY - halfH;
    const vb = this.camY + halfH;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#09090a';
    ctx.fillRect(0, 0, vw, vh);

    ctx.save();
    ctx.translate(vw / 2, vh / 2);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1) Předkreslený terén (oříznutý pro maximální rychlost)
    ctx.drawImage(this.groundCanvas, 0, 0);

    // 2) Animovaná voda v kanálu a jezírku
    this.drawWaterShimmers(ctx, now, vl, vr, vt, vb);

    // 3) Teplé odlesky pouličních lamp na mokré dlažbě
    if (!isBlackout || flareActive) {
      this.drawStreetlampPools(ctx, now, flareActive, vl, vr, vt, vb);
    }

    // 4) Vlny u amplionu během hlášení
    if (isBroadcast) {
      this.drawBroadcastWaves(ctx, now);
    }

    // 5) Zóny úkolů a ukazatel klik-cíl pro Agenta
    this.drawTaskZones(ctx, state, now);
    if (!isSniper && state && state.agent && state.agent.moveTarget) {
      const mt = state.agent.moveTarget;
      const pulse = 0.5 + Math.sin(now * 8) * 0.5;
      ctx.save();
      ctx.strokeStyle = `rgba(228, 192, 102, ${0.45 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mt.x, mt.y, 10 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6) Y-seřazená fronta 2.5D objektů (budovy, lavičky, auta, kašna, tramvaj, postavy, stromy)
    const drawables = [];

    for (const b of MAP_BUILDINGS) {
      if (b.x + b.w < vl || b.x > vr || b.y + b.h < vt || b.y - b.height > vb) continue;
      drawables.push({ sortY: b.y + b.h, draw: () => this.drawBuilding25D(ctx, b, isBlackout, flareActive, now) });
    }

    for (const bench of MAP_BENCHES) {
      if (bench.x + bench.w < vl || bench.x > vr || bench.y + bench.h < vt || bench.y > vb) continue;
      drawables.push({ sortY: bench.y + bench.h, draw: () => this.drawBench(ctx, bench) });
    }

    for (const veh of MAP_PARKED_VEHICLES) {
      if (veh.x + veh.w < vl || veh.x > vr || veh.y + veh.h < vt || veh.y > vb) continue;
      drawables.push({ sortY: veh.y + veh.h, draw: () => this.drawParkedVehicle(ctx, veh) });
    }

    // Kašna
    if (FOUNTAIN_RECT.x + FOUNTAIN_RECT.w >= vl && FOUNTAIN_RECT.x <= vr) {
      drawables.push({ sortY: FOUNTAIN_RECT.y + FOUNTAIN_RECT.h, draw: () => this.drawFountain(ctx, now) });
    }

    // Zátarasy
    if (state && state.barricades) {
      for (const br of state.barricades) {
        drawables.push({ sortY: br.y + br.h, draw: () => this.drawBarricade(ctx, br) });
      }
    }

    // Živá tramvaj
    if (state && state.tram && state.tram.active) {
      const tr = state.tram;
      drawables.push({ sortY: tr.y + tr.h * 0.45, draw: () => this.drawTram25D(ctx, tr, isBlackout, flareActive) });
    }

    // Postavy (3/4 pohled)
    const selfId = state && state.agent ? state.agent.selfEntityId : null;
    const contactId = state && state.agent ? state.agent.contactEntityId : null;
    const teammates = new Set(state && state.agent ? state.agent.teammateEntityIds || [] : []);
    const pinnedIds = opts.pinnedIds || new Set();

    for (const ent of interpEntities) {
      if (ent.x < vl || ent.x > vr || ent.y < vt || ent.y > vb) continue;
      const isSelf = ent.id === selfId;
      const isMate = !isSelf && teammates.has(ent.id);
      const isContact = !isSniper && ent.id === contactId;
      const isInvisibleSelf = isSelf && state && state.agent && state.agent.invisibleTimer > 0;
      const isPinned = isSniper && pinnedIds.has(ent.id);

      drawables.push({
        sortY: ent.y,
        draw: () => this.drawCharacter34(ctx, ent, { isSelf, isMate, isContact, isInvisibleSelf, isPinned, now }),
      });
    }

    // Stromy (koruny vrhají atmosféru a lehce se vlní ve větru)
    for (const tree of MAP_TREES) {
      if (tree.x + tree.r < vl || tree.x - tree.r > vr || tree.y + tree.r < vt || tree.y - tree.r > vb) continue;
      drawables.push({ sortY: tree.y + 18, draw: () => this.drawTree(ctx, tree, now) });
    }

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const d of drawables) d.draw();

    // Amplion stožár
    ctx.fillStyle = '#403b35';
    ctx.fillRect(LOUDSPEAKER_POS.x - 3, LOUDSPEAKER_POS.y - 34, 6, 36);
    ctx.fillStyle = '#c8b07b';
    ctx.beginPath();
    ctx.arc(LOUDSPEAKER_POS.x, LOUDSPEAKER_POS.y - 36, 8, 0, Math.PI * 2);
    ctx.fill();

    // Kruh průběhu úkolu nad agentem
    if (state && state.agent && state.agent.alive && state.agent.interactProgress > 0.01) {
      const selfEnt = interpEntities.find((e) => e.id === state.agent.selfEntityId);
      if (selfEnt) {
        this.drawProgressRing(ctx, selfEnt.x, selfEnt.y - 26, 22, state.agent.interactProgress);
      }
    }

    // Kouřové clony
    if (state && state.smokes) this.drawSmokes(ctx, state.smokes, now);

    // Záblesky fotoaparátu (INTEL mise)
    if (state && state.flashes) {
      for (const fl of state.flashes) {
        const a = Math.max(0, fl.ttl / 0.45);
        const grad = ctx.createRadialGradient(fl.x, fl.y, 4, fl.x, fl.y, 90);
        grad.addColorStop(0, `rgba(255, 248, 220, ${0.85 * a})`);
        grad.addColorStop(1, 'rgba(255, 248, 220, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, 90, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Výstřely
    if (state && state.shots) this.drawShots(ctx, state.shots);

    // Banky mlhy (slabé běžně, husté při události FOG)
    this.drawFogBanks(ctx, isFog, flareActive, opts.dt || 0.016);

    // Náhled stavby zátarasu pro odstřelovače
    if (
      isSniper &&
      state.sniper &&
      state.sniper.abilityId === 'BARRICADE' &&
      state.sniper.abilityCooldown <= 0 &&
      opts.showBarricadePreview
    ) {
      const wp = this.screenToWorld(opts.clientX, opts.clientY);
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 190, 96, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 5]);
      ctx.strokeRect(wp.x - 66, wp.y - 14, 132, 28);
      ctx.restore();
    }

    // Náznaky optiky odstřelovače pro Agenta (kreslené ve světě)
    if (!isSniper && state && state.scopeHints) {
      this.drawAgentScopeHints(ctx, state.scopeHints, now);
    }

    // Rám města
    ctx.strokeStyle = 'rgba(196, 170, 120, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, WORLD_W - 4, WORLD_H - 4);

    ctx.restore(); // konec world transform

    // Déšť v screen space
    if (isRain) this.drawRainScreen(ctx, vw, vh, opts.dt || 0.016);

    // Obrazovkové překryvy: optika pro odstřelovače / směrová šipka mise pro agenta
    if (isSniper) {
      this.drawSniperScopeOverlay(ctx, state, opts.cursorScreenX, opts.cursorScreenY, isBlackout, isFog, flareActive);
    } else {
      if (isBlackout && !flareActive) {
        ctx.fillStyle = 'rgba(5, 6, 12, 0.42)';
        ctx.fillRect(0, 0, vw, vh);
      } else if (isFog && !flareActive) {
        ctx.fillStyle = 'rgba(165, 176, 182, 0.14)';
        ctx.fillRect(0, 0, vw, vh);
      }
      this.drawAgentObjectiveArrow(ctx, state, interpEntities, vw, vh, now);
    }

    ctx.restore();
  }

  drawWaterShimmers(ctx, now, vl, vr, vt, vb) {
    ctx.save();
    // Kanál
    if (vb >= 1760 && vt <= 1900 && vr >= 2340) {
      ctx.fillStyle = 'rgba(130, 180, 200, 0.14)';
      for (const seg of CANAL_WATER_RECTS) {
        for (let i = 0; i < 6; i++) {
          const sx = seg.x + ((i * 55 + now * 20) % seg.w);
          const sy = seg.y + 18 + (i % 4) * 24;
          ctx.fillRect(sx, sy, 26, 2.2);
        }
      }
    }
    // Jezírko v parku
    const p = PARK_POND_RECT;
    if (p.x + p.w >= vl && p.x <= vr && p.y + p.h >= vt && p.y <= vb) {
      const r = 14 + ((now * 16) % 44);
      const a = Math.max(0, 1 - (r - 14) / 44) * 0.25;
      ctx.strokeStyle = `rgba(170, 210, 224, ${a})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x + p.w / 2, p.y + p.h / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawStreetlampPools(ctx, now, flareActive, vl, vr, vt, vb) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < MAP_LAMPS.length; i++) {
      const l = MAP_LAMPS[i];
      if (l.x + 170 < vl || l.x - 170 > vr || l.y + 170 < vt || l.y - 170 > vb) continue;
      const flicker = 0.93 + Math.sin(now * 6.5 + i * 1.9) * 0.05;
      const r = flareActive ? 175 : 145;
      const grad = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, r);
      grad.addColorStop(0, `rgba(255, 216, 138, ${0.34 * flicker})`);
      grad.addColorStop(0.45, `rgba(228, 174, 92, ${0.13 * flicker})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(l.x, l.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawBroadcastWaves(ctx, now) {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const p = (now * 0.85 + i * 0.33) % 1;
      ctx.strokeStyle = `rgba(232, 188, 92, ${(1 - p) * 0.6})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(LOUDSPEAKER_POS.x, LOUDSPEAKER_POS.y - 36, 16 + p * 180, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBuilding25D(ctx, b, isBlackout, flareActive, now) {
    const h = b.height || 62;
    const roofY = b.y - h;

    ctx.save();
    // Dlouhý soumrakový stín
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.moveTo(b.x, b.y + b.h);
    ctx.lineTo(b.x + b.w, b.y + b.h);
    ctx.lineTo(b.x + b.w + 34, b.y + b.h + 24);
    ctx.lineTo(b.x + 28, b.y + b.h + 24);
    ctx.closePath();
    ctx.fill();

    // Jižní svislá fasáda
    ctx.fillStyle = b.wallColor || '#746a5b';
    ctx.fillRect(b.x, b.y + b.h - h, b.w, h);
    // Jemné ztmavení spodní soklové části
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(b.x, b.y + b.h - 14, b.w, 14);

    // Okna na fasádě
    const winLit = !isBlackout || flareActive;
    const cols = Math.max(2, Math.floor((b.w - 30) / 48));
    const rows = h >= 68 ? 2 : 1;
    const stepX = b.w / (cols + 1);
    for (let r = 0; r < rows; r++) {
      const wy = b.y + b.h - h + 14 + r * 26;
      for (let c = 1; c <= cols; c++) {
        const wx = b.x + c * stepX - 9;
        const warm = winLit && ((c * 7 + r * 13 + b.x) % 5 !== 0);
        ctx.fillStyle = warm ? 'rgba(246, 206, 122, 0.82)' : '#1d2126';
        ctx.fillRect(wx, wy, 18, 17);
        ctx.strokeStyle = 'rgba(30, 25, 20, 0.65)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(wx, wy, 18, 17);
        // Příčka okna
        ctx.beginPath();
        ctx.moveTo(wx + 9, wy);
        ctx.lineTo(wx + 9, wy + 17);
        ctx.moveTo(wx, wy + 9);
        ctx.lineTo(wx + 18, wy + 9);
        ctx.stroke();
      }
    }

    // Dveře
    if (b.doorX) {
      const dx = Math.max(b.x + 14, Math.min(b.x + b.w - 34, b.doorX - 11));
      ctx.fillStyle = '#2d2119';
      ctx.fillRect(dx, b.y + b.h - 24, 22, 24);
      ctx.strokeStyle = '#a8926d';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(dx, b.y + b.h - 24, 22, 24);
    }

    // Markýza nad výlohou
    if (b.awningColor) {
      const ay = b.y + b.h - 24;
      for (let sx = b.x + 8; sx < b.x + b.w - 16; sx += 16) {
        const even = Math.floor((sx - b.x) / 16) % 2 === 0;
        ctx.fillStyle = even ? b.awningColor : 'rgba(232, 220, 198, 0.82)';
        ctx.fillRect(sx, ay, Math.min(16, b.x + b.w - 8 - sx), 9);
      }
    }

    // Šikmá střecha (nad fasádou)
    ctx.fillStyle = b.roofColor || '#3c302b';
    ctx.fillRect(b.x - 4, roofY, b.w + 8, b.h);
    // Hřeben a stínování taškové střechy
    ctx.fillStyle = 'rgba(255, 238, 210, 0.08)';
    ctx.fillRect(b.x - 4, roofY, b.w + 8, b.h * 0.45);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.fillRect(b.x - 4, roofY + b.h * 0.48, b.w + 8, b.h * 0.52);

    // Římsa střechy
    ctx.strokeStyle = 'rgba(218, 196, 158, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x - 4, roofY, b.w + 8, b.h);

    // Střešní linie / hřeben
    ctx.strokeStyle = 'rgba(255, 238, 210, 0.22)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(b.x + 12, roofY + b.h * 0.48);
    ctx.lineTo(b.x + b.w - 12, roofY + b.h * 0.48);
    ctx.stroke();

    // Komín
    ctx.fillStyle = '#4a3d36';
    ctx.fillRect(b.x + b.w - 42, roofY + 14, 18, 14);
    ctx.fillStyle = '#1e1b18';
    ctx.fillRect(b.x + b.w - 39, roofY + 16, 12, 8);

    // Hodinový ciferník na Hodinové věži
    if (b.type === 'tower') {
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h - h * 0.58;
      ctx.fillStyle = '#f2e3bd';
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#33291e';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = '#1f1b16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(now * 0.15) * 14, cy + Math.sin(now * 0.15) * 14);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(now * 0.02 - 1) * 9, cy + Math.sin(now * 0.02 - 1) * 9);
      ctx.stroke();
    }

    // Popisek budovy
    ctx.fillStyle = 'rgba(238, 222, 188, 0.62)';
    ctx.font = '700 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label.toUpperCase(), b.x + b.w / 2, roofY + b.h * 0.72);

    ctx.restore();
  }

  drawBench(ctx, b) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(b.x + 3, b.y + 4, b.w, b.h);
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = '#2d2219';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    // Opěrka
    ctx.fillStyle = '#47301c';
    if (b.w > b.h) ctx.fillRect(b.x, b.y - 6, b.w, 6);
    else ctx.fillRect(b.x - 4, b.y, 6, b.h);
    ctx.restore();
  }

  drawParkedVehicle(ctx, v) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(v.x + 5, v.y + 7, v.w, v.h);
    ctx.fillStyle = v.color;
    ctx.fillRect(v.x, v.y - 10, v.w, v.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(v.x, v.y - 10, v.w, v.h);
    if (v.type === 'truck') {
      ctx.fillStyle = '#525c4c';
      ctx.fillRect(v.x + 4, v.y - 14, v.w * 0.68, v.h - 2);
    } else {
      ctx.fillStyle = 'rgba(20, 26, 32, 0.72)';
      ctx.fillRect(v.x + 16, v.y - 5, v.w - 32, v.h - 10);
    }
    ctx.restore();
  }

  drawFountain(ctx, now) {
    const f = FOUNTAIN_RECT;
    const cx = f.x + f.w / 2;
    const cy = f.y + f.h / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(f.x + 6, f.y + 8, f.w, f.h);
    ctx.fillStyle = '#5e5952';
    ctx.fillRect(f.x, f.y - 8, f.w, f.h + 8);
    ctx.fillStyle = '#24414d';
    ctx.fillRect(f.x + 12, f.y + 2, f.w - 24, f.h - 14);
    for (let i = 0; i < 3; i++) {
      const p = (now * 0.6 + i * 0.33) % 1;
      ctx.strokeStyle = `rgba(176, 218, 232, ${(1 - p) * 0.38})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 10 + p * 44, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Socha / tryska
    ctx.fillStyle = '#8b8a82';
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9e3f0';
    ctx.beginPath();
    ctx.arc(cx, cy - 14, 4 + Math.sin(now * 8) * 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawTram25D(ctx, tr, isBlackout, flareActive) {
    const left = tr.x - tr.w / 2;
    const top = tr.y - tr.h / 2 - 22;

    ctx.save();
    // Stín tramvaje
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(left + 6, tr.y - 8, tr.w, tr.h * 0.72);

    // Světelný kužel předního reflektoru
    const hx = tr.dir === 1 ? left + tr.w : left;
    const grad = ctx.createRadialGradient(hx, tr.y, 4, hx + tr.dir * 120, tr.y, 140);
    grad.addColorStop(0, 'rgba(255, 224, 142, 0.42)');
    grad.addColorStop(1, 'rgba(255, 224, 142, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(hx + tr.dir * 80, tr.y, 130, 0, Math.PI * 2);
    ctx.fill();

    // Bok tramvaje (červeno-krémová dobová tramvaj)
    ctx.fillStyle = '#6f2e2b';
    ctx.fillRect(left, top + 20, tr.w, 34);
    ctx.fillStyle = '#d6c6a5';
    ctx.fillRect(left, top + 12, tr.w, 16);

    // Rozsvícená okna
    const lit = !isBlackout || flareActive;
    for (let wx = left + 16; wx < left + tr.w - 24; wx += 28) {
      ctx.fillStyle = lit ? 'rgba(252, 214, 128, 0.9)' : '#23282e';
      ctx.fillRect(wx, top + 14, 20, 12);
    }

    // Střecha tramvaje
    ctx.fillStyle = '#47433e';
    ctx.fillRect(left + 2, top - 8, tr.w - 4, 22);
    ctx.strokeStyle = 'rgba(255, 240, 212, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left + 2, top - 8, tr.w - 4, 22);

    // Pantograf
    ctx.strokeStyle = '#1e1d1c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(tr.x - 16, top + 3);
    ctx.lineTo(tr.x, top - 22);
    ctx.lineTo(tr.x + 16, top + 3);
    ctx.stroke();

    ctx.restore();
  }

  drawTree(ctx, tree, now) {
    const swayX = Math.sin(now * 1.4 + tree.x * 0.01) * 2.5;
    ctx.save();
    // Stín koruny
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(tree.x + 10, tree.y + 10, tree.r * 0.92, tree.r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Kmen
    ctx.fillStyle = '#3d2f23';
    ctx.fillRect(tree.x - 5, tree.y - 12, 10, 22);

    // Vrstvená koruna listí
    ctx.fillStyle = tree.shade;
    ctx.beginPath();
    ctx.arc(tree.x + swayX, tree.y - 18, tree.r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(116, 148, 86, 0.16)';
    ctx.beginPath();
    ctx.arc(tree.x + swayX - tree.r * 0.2, tree.y - 26, tree.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBarricade(ctx, b) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.fillRect(b.x + 4, b.y + 6, b.w, b.h);
    ctx.fillStyle = '#3e3124';
    ctx.fillRect(b.x, b.y - 4, b.w, b.h + 4);
    ctx.save();
    ctx.beginPath();
    ctx.rect(b.x, b.y - 4, b.w, b.h + 4);
    ctx.clip();
    ctx.fillStyle = '#c49642';
    for (let i = -b.h; i < b.w + b.h; i += 20) {
      ctx.beginPath();
      ctx.moveTo(b.x + i, b.y - 4);
      ctx.lineTo(b.x + i + 9, b.y - 4);
      ctx.lineTo(b.x + i - b.h + 9, b.y + b.h);
      ctx.lineTo(b.x + i - b.h, b.y + b.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#1b1611';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y - 4, b.w, b.h + 4);
    const frac = Math.max(0, Math.min(1, b.ttl / b.maxTtl));
    ctx.fillStyle = 'rgba(255,220,140,0.9)';
    ctx.fillRect(b.x, b.y - 9, b.w * frac, 2.5);
    ctx.restore();
  }

  drawCharacter34(ctx, ent, flags) {
    const app = ent.app;
    if (!app) return;

    const sitting = ent.po === 'sit';
    const reading = ent.po === 'read' || Boolean(ent.rd);
    const walking = ent.sp > 10 && !sitting;
    const stride = walking ? Math.sin(ent.st) : 0;
    const bob = walking ? Math.abs(Math.cos(ent.st)) * 2.2 : 0;
    const facingLeft = Math.cos(ent.a) < -0.15;

    ctx.save();
    ctx.translate(ent.x, ent.y);
    if (flags.isInvisibleSelf) ctx.globalAlpha = 0.4;

    // Zvýraznění pouze pro Agenta (Odstřelovač toto nikdy nedostává!)
    if (flags.isSelf) {
      ctx.strokeStyle = 'rgba(240, 198, 92, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (flags.isMate) {
      ctx.strokeStyle = 'rgba(116, 206, 152, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (flags.isContact) {
      const pulse = 0.65 + Math.sin(flags.now * 6) * 0.35;
      ctx.strokeStyle = `rgba(104, 214, 224, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 10.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#68d6e0';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SPOJKA [E]', 0, -44);
    }

    // Lokální špendlík odstřelovače
    if (flags.isPinned) {
      const pulse = 0.7 + Math.sin(flags.now * 6) * 0.3;
      ctx.strokeStyle = `rgba(235, 92, 78, ${pulse})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, -10, 20, 26, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#eb5c4e';
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.lineTo(-6, -37);
      ctx.lineTo(6, -37);
      ctx.closePath();
      ctx.fill();
    }

    // Stín pod postavou
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(3, 2, 13, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Zrcadlení podle směru pohledu
    if (facingLeft) ctx.scale(-1, 1);

    const torsoY = sitting ? -9 : -13 - bob;

    // Nohy / boty
    ctx.fillStyle = '#191817';
    if (sitting) {
      ctx.fillRect(-5, -4, 5, 6);
      ctx.fillRect(2, -4, 5, 6);
    } else {
      ctx.fillRect(-4 + stride * 4.5, -5, 4.2, 7);
      ctx.fillRect(1 - stride * 4.5, -5, 4.2, 7);
    }

    // 3/4 kabát (trenchcoat) s páskem
    ctx.fillStyle = app.coat;
    ctx.beginPath();
    ctx.moveTo(-8, torsoY - 8);
    ctx.lineTo(8, torsoY - 8);
    ctx.lineTo(10, torsoY + 11);
    ctx.lineTo(-10, torsoY + 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Pásek kabátu
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(-9, torsoY + 2, 18, 2.5);

    // Šála
    if (app.scarfColor) {
      ctx.fillStyle = app.scarfColor;
      ctx.fillRect(-5, torsoY - 9, 10, 4);
    }

    // Kufřík
    if (app.hasBriefcase && !reading) {
      ctx.fillStyle = '#6c4928';
      ctx.strokeStyle = '#261a10';
      ctx.lineWidth = 1;
      ctx.fillRect(7 + stride * 2, torsoY + 5, 9, 7);
      ctx.strokeRect(7 + stride * 2, torsoY + 5, 9, 7);
    }

    // Hlava
    const headY = torsoY - 13;
    ctx.fillStyle = app.skin || '#d9b89c';
    ctx.beginPath();
    ctx.arc(0, headY, 5.4, 0, Math.PI * 2);
    ctx.fill();

    // 3/4 pokrývka hlavy
    ctx.fillStyle = app.hatColor || '#252629';
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 0.9;
    if (app.hat === 'fedora') {
      ctx.beginPath();
      ctx.ellipse(0, headY - 3.5, 9, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-5.2, headY - 8.5, 10.4, 5.2);
    } else if (app.hat === 'beret') {
      ctx.beginPath();
      ctx.ellipse(-1, headY - 5, 7, 3.6, -0.18, 0, Math.PI * 2);
      ctx.fill();
    } else if (app.hat === 'cap') {
      ctx.beginPath();
      ctx.arc(0, headY - 3, 6, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(1, headY - 4, 7.5, 2.6);
    } else {
      ctx.beginPath();
      ctx.ellipse(0, headY - 4.5, 7.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Otevřené noviny při čtení / na lavičce
    if (reading && !ent.u) {
      ctx.fillStyle = '#e8dfc9';
      ctx.strokeStyle = '#5a503f';
      ctx.lineWidth = 0.9;
      ctx.fillRect(4, torsoY - 7, 11, 10);
      ctx.strokeRect(4, torsoY - 7, 11, 10);
      ctx.fillStyle = 'rgba(40,35,28,0.45)';
      ctx.fillRect(6, torsoY - 4, 7, 1.4);
      ctx.fillRect(6, torsoY - 1, 7, 1.4);
    }

    // Držené doklady při kontrole hlídky
    if (ent.p && !ent.u) {
      ctx.fillStyle = '#f2e8cf';
      ctx.strokeStyle = '#574e3d';
      ctx.lineWidth = 0.8;
      ctx.fillRect(8, torsoY - 8, 6, 8);
      ctx.strokeRect(8, torsoY - 8, 6, 8);
    }

    // Deštník
    if (ent.u) {
      ctx.fillStyle = 'rgba(26, 30, 36, 0.94)';
      ctx.beginPath();
      ctx.arc(0, headY - 6, 17, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(200, 195, 185, 0.32)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.strokeStyle = '#6c5a44';
      ctx.beginPath();
      ctx.moveTo(0, headY - 6);
      ctx.lineTo(0, torsoY + 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawTaskZones(ctx, state, now) {
    const isAgent = state && state.role === 'AGENT' && state.agent;
    const pickupTarget = isAgent && !state.agent.carrying ? state.agent.pickupZoneId : null;
    const dropoffTarget = isAgent && state.agent.carrying ? state.agent.dropoffZoneId : null;
    const intelTarget = isAgent ? state.agent.intelZoneId : null;

    const all = [
      ...MAP_PICKUP_ZONES.map((z) => ({ ...z, kind: 'pickup' })),
      ...MAP_DROPOFF_ZONES.map((z) => ({ ...z, kind: 'dropoff' })),
      ...MAP_INTEL_ZONES.map((z) => ({ ...z, kind: 'intel' })),
    ];

    for (const z of all) {
      const isTarget = z.id === pickupTarget || z.id === dropoffTarget || z.id === intelTarget;
      ctx.save();
      if (isTarget) {
        const pulse = 0.5 + Math.sin(now * 5.5) * 0.5;
        const rgb = z.kind === 'pickup' ? '234, 182, 76' : z.kind === 'intel' ? '104, 214, 224' : '118, 206, 138';
        ctx.fillStyle = `rgba(${rgb}, ${0.14 + pulse * 0.14})`;
        ctx.strokeStyle = `rgba(${rgb}, ${0.72 + pulse * 0.28})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.r + pulse * 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = `rgba(${rgb}, 0.96)`;
        ctx.font = 'bold 12px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        const txt = z.kind === 'pickup' ? 'VYZVEDNOUT [E]' : z.kind === 'intel' ? 'VYFOTIT [E]' : 'DORUČIT [E]';
        ctx.fillText(txt, z.x, z.y - z.r - 12);
      } else {
        ctx.strokeStyle = 'rgba(218, 192, 136, 0.22)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.arc(z.x, z.y, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawProgressRing(ctx, x, y, r, progress) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f0be58';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
    ctx.restore();
  }

  drawSmokes(ctx, smokes, now) {
    for (const s of smokes) {
      const alpha = Math.min(1, s.ttl / 1.5);
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3 + now * 0.25;
        const ox = Math.cos(ang) * s.r * 0.22;
        const oy = Math.sin(ang) * s.r * 0.22;
        const grad = ctx.createRadialGradient(s.x + ox, s.y + oy, 10, s.x + ox, s.y + oy, s.r * 0.94);
        grad.addColorStop(0, `rgba(182, 184, 180, ${0.46 * alpha})`);
        grad.addColorStop(0.65, `rgba(132, 136, 132, ${0.26 * alpha})`);
        grad.addColorStop(1, 'rgba(110, 114, 110, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.x + ox, s.y + oy, s.r * 0.94, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawFogBanks(ctx, isFog, flareActive, dt) {
    if (flareActive) return;
    const baseAlpha = isFog ? 0.28 : 0.055;
    ctx.save();
    for (const f of this.fogBanks) {
      f.x += f.sp * dt;
      if (f.x - f.rx > WORLD_W) f.x = -f.rx;
      const grad = ctx.createRadialGradient(f.x, f.y, 12, f.x, f.y, f.rx);
      grad.addColorStop(0, `rgba(182, 192, 198, ${baseAlpha})`);
      grad.addColorStop(1, 'rgba(182, 192, 198, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, f.rx, f.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawShots(ctx, shots) {
    for (const sh of shots) {
      const alpha = Math.max(0, Math.min(1, sh.ttl / 1.0));
      ctx.save();
      ctx.strokeStyle = sh.hitType === 'agent' ? `rgba(244, 198, 86, ${alpha})` : `rgba(232, 74, 62, ${alpha})`;
      ctx.fillStyle = sh.hitType === 'miss' ? `rgba(220,214,196,${alpha * 0.16})` : `rgba(232,74,62,${alpha * 0.3})`;
      const r = 10 + (1 - alpha) * 32;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawRainScreen(ctx, vw, vh, dt) {
    ctx.save();
    ctx.strokeStyle = 'rgba(192, 214, 236, 0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (const d of this.rainDrops) {
      d.x -= d.sp * 0.22 * dt;
      d.y += d.sp * dt;
      if (d.y > vh) {
        d.y = -20;
        d.x = Math.random() * (vw + 180);
      }
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.22, d.y + d.len);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawAgentScopeHints(ctx, hints, now) {
    for (const h of hints) {
      const pulse = 0.86 + Math.sin(now * 4) * 0.14;
      ctx.save();
      const grad = ctx.createRadialGradient(h.x, h.y, 12, h.x, h.y, h.r);
      grad.addColorStop(0, `rgba(255, 196, 120, ${0.12 * pulse})`);
      grad.addColorStop(0.7, `rgba(235, 92, 74, ${0.09 * pulse})`);
      grad.addColorStop(1, 'rgba(235, 92, 74, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(235, 120, 96, ${0.3 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.r * 0.9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawSniperScopeOverlay(ctx, state, sx, sy, isBlackout, isFog, flareActive) {
    const vw = this.viewW;
    const vh = this.viewH;
    const worldR = (state && state.scopeRadius) || 175;
    const screenR = Math.max(95, worldR * this.camZoom);

    if (!flareActive) {
      const mctx = this.maskCtx;
      mctx.clearRect(0, 0, vw, vh);
      mctx.fillStyle = isBlackout
        ? 'rgba(5, 6, 10, 0.86)'
        : isFog
        ? 'rgba(105, 118, 126, 0.62)'
        : 'rgba(8, 10, 14, 0.60)';
      mctx.fillRect(0, 0, vw, vh);

      mctx.save();
      mctx.globalCompositeOperation = 'destination-out';
      const cut = mctx.createRadialGradient(sx, sy, screenR * 0.68, sx, sy, screenR);
      cut.addColorStop(0, 'rgba(0,0,0,1)');
      cut.addColorStop(1, 'rgba(0,0,0,0)');
      mctx.fillStyle = cut;
      mctx.beginPath();
      mctx.arc(sx, sy, screenR, 0, Math.PI * 2);
      mctx.fill();
      mctx.restore();
      ctx.drawImage(this.maskCanvas, 0, 0);
    }

    const reload = state && state.sniper ? state.sniper.reloadLock : 0;
    const ammo = state && state.sniper ? state.sniper.ammo : 3;

    ctx.save();
    ctx.strokeStyle = reload > 0 ? 'rgba(232, 92, 74, 0.82)' : 'rgba(238, 210, 142, 0.84)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, screenR * 0.92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = reload > 0 ? 'rgba(232, 92, 74, 0.48)' : 'rgba(238, 210, 142, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx - screenR * 0.9, sy); ctx.lineTo(sx - 14, sy);
    ctx.moveTo(sx + 14, sy); ctx.lineTo(sx + screenR * 0.9, sy);
    ctx.moveTo(sx, sy - screenR * 0.9); ctx.lineTo(sx, sy - 14);
    ctx.moveTo(sx, sy + 14); ctx.lineTo(sx, sy + screenR * 0.9);
    ctx.stroke();

    ctx.fillStyle = ammo === 0 || reload > 0 ? '#eb5c4e' : '#f2cf74';
    ctx.beginPath();
    ctx.arc(sx, sy, 2.8, 0, Math.PI * 2);
    ctx.fill();

    if (reload > 0) {
      ctx.strokeStyle = '#eb5c4e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, reload / 3.0));
      ctx.stroke();
    }
    ctx.restore();
  }

  drawAgentObjectiveArrow(ctx, state, interpEntities, vw, vh) {
    if (!state || !state.agent || !state.agent.alive) return;
    const target = this.getAgentObjectivePos(state.agent, interpEntities);
    if (!target) return;
    const sp = this.worldToScreen(target.x, target.y);
    if (sp.x > 60 && sp.x < vw - 60 && sp.y > 70 && sp.y < vh - 90) return;

    const ang = Math.atan2(sp.y - vh / 2, sp.x - vw / 2);
    const pad = 64;
    const cx = vw / 2 + Math.cos(ang) * Math.min(vw / 2 - pad, vh / 2 - pad + 110);
    const cy = vh / 2 + Math.sin(ang) * (vh / 2 - pad - 24);
    const distM = Math.round(Math.hypot(target.x - this.camX, target.y - this.camY) / 10);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = target.color;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(-9, -8);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-9, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(24,20,16,0.84)';
    ctx.fillRect(cx - 22, cy + 12, 44, 16);
    ctx.fillStyle = target.color;
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${distM} m`, cx, cy + 20);
    ctx.restore();
  }

  getAgentObjectivePos(ag, interpEntities) {
    if (ag.missionType === 'COURIER') {
      const id = ag.carrying ? ag.dropoffZoneId : ag.pickupZoneId;
      const arr = ag.carrying ? MAP_DROPOFF_ZONES : MAP_PICKUP_ZONES;
      const z = arr.find((x) => x.id === id);
      return z ? { x: z.x, y: z.y, color: ag.carrying ? '#74d18c' : '#eab64c' } : null;
    }
    if (ag.missionType === 'INTEL') {
      const z = MAP_INTEL_ZONES.find((x) => x.id === ag.intelZoneId);
      return z ? { x: z.x, y: z.y, color: '#68d6e0' } : null;
    }
    if (ag.missionType === 'CONTACT' && ag.contactEntityId) {
      const ent = interpEntities.find((e) => e.id === ag.contactEntityId);
      return ent ? { x: ent.x, y: ent.y, color: '#68d6e0' } : null;
    }
    return null;
  }

  renderMinimap(minimapCanvas, state, interpEntities) {
    if (!minimapCanvas || !state) return;
    const ctx = minimapCanvas.getContext('2d');
    const mw = minimapCanvas.width;
    const mh = minimapCanvas.height;
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;
    const now = performance.now() / 1000;

    ctx.clearRect(0, 0, mw, mh);

    // Barevné čtvrti
    for (const d of MAP_DISTRICTS) {
      ctx.fillStyle = d.tint;
      ctx.fillRect(d.x * sx, d.y * sy, d.w * sx, d.h * sy);
    }

    // Tramvajová třída
    ctx.fillStyle = '#1d1c1b';
    ctx.fillRect(0, 1425 * sy, mw, 110 * sy);
    ctx.strokeStyle = 'rgba(200, 190, 170, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, TRAM_TRACK_Y * sy);
    ctx.lineTo(mw, TRAM_TRACK_Y * sy);
    ctx.stroke();

    // Kanál a jezírko
    ctx.fillStyle = '#173647';
    for (const w of CANAL_WATER_RECTS) ctx.fillRect(w.x * sx, w.y * sy, w.w * sx, w.h * sy);
    ctx.fillRect(PARK_POND_RECT.x * sx, PARK_POND_RECT.y * sy, PARK_POND_RECT.w * sx, PARK_POND_RECT.h * sy);

    // Budovy
    ctx.fillStyle = 'rgba(18, 15, 13, 0.65)';
    for (const b of MAP_BUILDINGS) ctx.fillRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy);

    // Názvy čtvrtí
    ctx.fillStyle = 'rgba(240, 226, 196, 0.45)';
    ctx.font = 'bold 8px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const d of MAP_DISTRICTS) {
      ctx.fillText(d.name.split(' ')[0].toUpperCase(), d.cx * sx, d.cy * sy);
    }

    // Tramvaj
    if (state.tram && state.tram.active) {
      ctx.fillStyle = '#e0725a';
      ctx.fillRect((state.tram.x - 100) * sx, (state.tram.y - 25) * sy, 200 * sx, 50 * sy);
    }

    // Zátarasy a kouř
    if (state.barricades) {
      ctx.fillStyle = '#d4a34c';
      for (const br of state.barricades) ctx.fillRect(br.x * sx, br.y * sy, Math.max(3, br.w * sx), Math.max(3, br.h * sy));
    }
    if (state.smokes) {
      ctx.fillStyle = 'rgba(200, 204, 200, 0.45)';
      for (const sm of state.smokes) {
        ctx.beginPath();
        ctx.arc(sm.x * sx, sm.y * sy, sm.r * sx, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (state.role === 'SNIPER') {
      // Zpožděná hlášení ze čtvrtí (pulsing kruhy)
      if (state.intelPings) {
        for (const p of state.intelPings) {
          const pulse = 0.55 + Math.sin(now * 6) * 0.45;
          const fade = Math.min(1, p.ttl / 2);
          ctx.fillStyle = `rgba(235, 92, 74, ${0.22 * fade * pulse})`;
          ctx.strokeStyle = `rgba(255, 130, 108, ${0.9 * fade})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x * sx, p.y * sy, p.r * sx, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Obdélník pohledu kamery odstřelovače
      const vwWorld = this.viewW / this.camZoom;
      const vhWorld = this.viewH / this.camZoom;
      ctx.strokeStyle = '#f0be58';
      ctx.lineWidth = 1.5;
      ctx.strokeRect((this.camX - vwWorld / 2) * sx, (this.camY - vhWorld / 2) * sy, vwWorld * sx, vhWorld * sy);
    } else if (state.agent) {
      // Cíl mise pro Agenta
      const obj = this.getAgentObjectivePos(state.agent, interpEntities);
      if (obj) {
        const pulse = 0.6 + Math.sin(now * 6) * 0.4;
        ctx.fillStyle = obj.color;
        ctx.beginPath();
        ctx.arc(obj.x * sx, obj.y * sy, 4 + pulse * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Pozice agenta
      const selfEnt = interpEntities.find((e) => e.id === state.agent.selfEntityId);
      if (selfEnt) {
        ctx.fillStyle = '#f2cf74';
        ctx.beginPath();
        ctx.arc(selfEnt.x * sx, selfEnt.y * sy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1b1611';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      // Náznak optiky
      if (state.scopeHints) {
        ctx.strokeStyle = 'rgba(235, 110, 90, 0.75)';
        ctx.lineWidth = 1.2;
        for (const h of state.scopeHints) {
          ctx.beginPath();
          ctx.arc(h.x * sx, h.y * sy, Math.max(4, h.r * sx), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }

  minimapToWorld(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { x: nx * WORLD_W, y: ny * WORLD_H };
  }
}

// Detailní 3/4 mini-portrét (pro Dossier odstřelovače a výběr převleku agenta)
export function drawPortrait(canvas, app) {
  if (!canvas || !app) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#d6c8ad';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#75664e';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, w - 2, h - 2);

  ctx.save();
  ctx.translate(w / 2, h * 0.76);
  const scale = Math.min(w, h) / 46;
  ctx.scale(scale, scale);

  // Tělo kabátu
  ctx.fillStyle = app.coat;
  ctx.beginPath();
  ctx.moveTo(-10, -14);
  ctx.lineTo(10, -14);
  ctx.lineTo(12, 8);
  ctx.lineTo(-12, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  if (app.scarfColor) {
    ctx.fillStyle = app.scarfColor;
    ctx.fillRect(-6, -15, 12, 4.5);
  }
  if (app.hasBriefcase) {
    ctx.fillStyle = '#6c4928';
    ctx.fillRect(7, -2, 10, 7);
    ctx.strokeRect(7, -2, 10, 7);
  }

  // Hlava
  ctx.fillStyle = app.skin || '#d9b89c';
  ctx.beginPath();
  ctx.arc(0, -21, 6, 0, Math.PI * 2);
  ctx.fill();

  // Klobouk
  ctx.fillStyle = app.hatColor || '#252629';
  if (app.hat === 'fedora') {
    ctx.beginPath();
    ctx.ellipse(0, -24.5, 10, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-5.8, -30, 11.6, 5.8);
  } else if (app.hat === 'beret') {
    ctx.beginPath();
    ctx.ellipse(-1, -26, 7.8, 4, -0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (app.hat === 'cap') {
    ctx.beginPath();
    ctx.arc(0, -24, 6.5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(1, -25, 8, 2.8);
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -25.5, 8.2, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
