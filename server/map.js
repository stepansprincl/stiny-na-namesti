// Pomocné funkce pro kolize na velkém městě, navigaci davu, lavičky a zátarasy
import {
  WORLD_W,
  WORLD_H,
  MAP_BUILDINGS,
  FOUNTAIN_RECT,
  PARK_POND_RECT,
  CANAL_WATER_RECTS,
  MAP_PARKED_VEHICLES,
  MAP_BENCHES,
  BELLS_GATHER_POINTS,
  MAP_WAYPOINTS,
  ENTITY_RADIUS,
} from '../shared/constants.js';

const MARGIN = 26;

const STATIC_OBSTACLES = [
  ...MAP_BUILDINGS,
  FOUNTAIN_RECT,
  PARK_POND_RECT,
  ...CANAL_WATER_RECTS,
  ...MAP_PARKED_VEHICLES,
];

function circleRectPush(cx, cy, r, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= r * r) {
    return { x: cx, y: cy, hit: false };
  }

  if (distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const push = r - dist;
    return {
      x: cx + (dx / dist) * push,
      y: cy + (dy / dist) * push,
      hit: true,
    };
  }

  const leftPen = cx - rect.x;
  const rightPen = rect.x + rect.w - cx;
  const topPen = cy - rect.y;
  const bottomPen = rect.y + rect.h - cy;
  const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
  if (minPen === leftPen) return { x: rect.x - r, y: cy, hit: true };
  if (minPen === rightPen) return { x: rect.x + rect.w + r, y: cy, hit: true };
  if (minPen === topPen) return { x: cx, y: rect.y - r, hit: true };
  return { x: cx, y: rect.y + rect.h + r, hit: true };
}

export function resolveCircleCollisions(x, y, r = ENTITY_RADIUS, extraObstacles = []) {
  let nx = Math.max(MARGIN + r, Math.min(WORLD_W - MARGIN - r, x));
  let ny = Math.max(MARGIN + r, Math.min(WORLD_H - MARGIN - r, y));
  let hit = false;

  for (let pass = 0; pass < 2; pass++) {
    for (const rect of STATIC_OBSTACLES) {
      const res = circleRectPush(nx, ny, r, rect);
      if (res.hit) {
        nx = res.x;
        ny = res.y;
        hit = true;
      }
    }
    for (const rect of extraObstacles) {
      const res = circleRectPush(nx, ny, r, rect);
      if (res.hit) {
        nx = res.x;
        ny = res.y;
        hit = true;
      }
    }
    nx = Math.max(MARGIN + r, Math.min(WORLD_W - MARGIN - r, nx));
    ny = Math.max(MARGIN + r, Math.min(WORLD_H - MARGIN - r, ny));
  }

  return { x: nx, y: ny, hit };
}

export function isPointBlocked(x, y, r = ENTITY_RADIUS, extraObstacles = []) {
  if (x < MARGIN + r || x > WORLD_W - MARGIN - r || y < MARGIN + r || y > WORLD_H - MARGIN - r) {
    return true;
  }
  for (const rect of STATIC_OBSTACLES) {
    const cx = Math.max(rect.x, Math.min(x, rect.x + rect.w));
    const cy = Math.max(rect.y, Math.min(y, rect.y + rect.h));
    const dx = x - cx;
    const dy = y - cy;
    if (dx * dx + dy * dy < r * r) return true;
  }
  for (const rect of extraObstacles) {
    const cx = Math.max(rect.x, Math.min(x, rect.x + rect.w));
    const cy = Math.max(rect.y, Math.min(y, rect.y + rect.h));
    const dx = x - cx;
    const dy = y - cy;
    if (dx * dx + dy * dy < r * r) return true;
  }
  return false;
}

export function getWaypointTarget(wpIndex, jitter = 34) {
  const wp = MAP_WAYPOINTS[wpIndex] || MAP_WAYPOINTS[0];
  for (let i = 0; i < 8; i++) {
    const tx = wp.x + (Math.random() * 2 - 1) * jitter;
    const ty = wp.y + (Math.random() * 2 - 1) * jitter;
    if (!isPointBlocked(tx, ty, ENTITY_RADIUS + 4)) {
      return { x: tx, y: ty };
    }
  }
  return { x: wp.x, y: wp.y };
}

export function pickNextWaypoint(currentWpIndex, prevWpIndex = -1) {
  const wp = MAP_WAYPOINTS[currentWpIndex];
  if (!wp || !wp.n || wp.n.length === 0) return 0;
  const candidates = wp.n.length > 1 ? wp.n.filter((idx) => idx !== prevWpIndex) : wp.n;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function findValidSpawnPoint(avoidPoints = [], minDist = 0, extraObstacles = []) {
  for (let attempt = 0; attempt < 60; attempt++) {
    const wpIdx = Math.floor(Math.random() * MAP_WAYPOINTS.length);
    const { x, y } = getWaypointTarget(wpIdx, 68);
    if (isPointBlocked(x, y, ENTITY_RADIUS + 6, extraObstacles)) continue;
    let tooClose = false;
    if (minDist > 0) {
      for (const p of avoidPoints) {
        const dx = x - p.x;
        const dy = y - p.y;
        if (dx * dx + dy * dy < minDist * minDist) {
          tooClose = true;
          break;
        }
      }
    }
    if (!tooClose) return { x, y, wpIdx };
  }
  const fallback = MAP_WAYPOINTS[18];
  return { x: fallback.x, y: fallback.y, wpIdx: 18 };
}

function rectsOverlap(a, b, pad = 0) {
  return (
    a.x < b.x + b.w + pad &&
    a.x + a.w + pad > b.x &&
    a.y < b.y + b.h + pad &&
    a.y + a.h + pad > b.y
  );
}

export function canPlaceBarricade(x, y, w, h) {
  const rect = { x, y, w, h };
  if (x < MARGIN + 10 || y < MARGIN + 10 || x + w > WORLD_W - MARGIN - 10 || y + h > WORLD_H - MARGIN - 10) {
    return false;
  }
  for (const obs of STATIC_OBSTACLES) {
    if (rectsOverlap(rect, obs, 6)) return false;
  }
  return true;
}

export function findNearestWaypoint(x, y) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < MAP_WAYPOINTS.length; i++) {
    const dx = MAP_WAYPOINTS[i].x - x;
    const dy = MAP_WAYPOINTS[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

export function findNearestBench(x, y, maxDist = 48) {
  let best = null;
  let bestD = maxDist;
  for (const b of MAP_BENCHES) {
    const d = Math.hypot(x - b.seatX, y - b.seatY);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

export function findNearestGatherPoint(x, y) {
  let best = BELLS_GATHER_POINTS[0];
  let bestD = Infinity;
  for (const pt of BELLS_GATHER_POINTS) {
    const d = Math.hypot(x - pt.x, y - pt.y);
    if (d < bestD) {
      bestD = d;
      best = pt;
    }
  }
  return best;
}

// Jednoduchá kontrola přímého směru + jemné uhýbání kolem rohů pro plynulý click-to-walk
export function findPathStep(fromX, fromY, toX, toY, extraObstacles = []) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const d = Math.hypot(dx, dy);
  if (d < 1) return { x: 0, y: 0 };

  const ux = dx / d;
  const uy = dy / d;
  const probeDist = Math.min(d, 38);
  if (!isPointBlocked(fromX + ux * probeDist, fromY + uy * probeDist, ENTITY_RADIUS + 2, extraObstacles)) {
    return { x: ux, y: uy };
  }

  // Vyzkoušej odchýlení do stran (±30°, ±60°, ±85°)
  const baseAngle = Math.atan2(uy, ux);
  const offsets = [0.5, -0.5, 1.0, -1.0, 1.48, -1.48];
  for (const off of offsets) {
    const a = baseAngle + off;
    const ax = Math.cos(a);
    const ay = Math.sin(a);
    if (!isPointBlocked(fromX + ax * 34, fromY + ay * 34, ENTITY_RADIUS + 2, extraObstacles)) {
      return { x: ax, y: ay };
    }
  }

  return { x: ux, y: uy };
}
