import { SIDES } from './edge-soft-geometry.js';

const PORT_SPACING = 12;
const CONTROL_CLEARANCE = 22;

function isHorizontal(side) {
  return side === 'left' || side === 'right';
}

function tangentRange(radius) {
  return radius - Math.min(8, radius / 2);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function preferredSides(a, b) {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const horizontal = Math.abs(dx) >= (a.w + b.w) / 2
    || (Math.abs(dy) < (a.h + b.h) / 2 && Math.abs(dx) >= Math.abs(dy));

  if (horizontal) return dx < 0 ? ['left', 'right'] : ['right', 'left'];
  return dy < 0 ? ['top', 'bottom'] : ['bottom', 'top'];
}

export function facingSidePairs(job) {
  const { a, b } = job;
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const gapX = Math.abs(dx) - (a.w + b.w) / 2;
  const gapY = Math.abs(dy) - (a.h + b.h) / 2;
  const horizontal = dx < 0 ? ['left', 'right'] : ['right', 'left'];
  const vertical = dy < 0 ? ['top', 'bottom'] : ['bottom', 'top'];
  if (gapX <= 0 || gapY <= 0) return [jobSides(job)];
  const mixed = [[horizontal[0], vertical[1]], [vertical[0], horizontal[1]]];
  return gapY > gapX ? [vertical, horizontal, ...mixed.toReversed()] : [horizontal, vertical, ...mixed];
}

// Cặp cạnh ưu tiên của một job, tính một lần rồi dùng lại ở mọi phần router
// (chia cổng, ứng viên, đường xuyên khe, chấm điểm).
const sidesByJob = new WeakMap();
export function jobSides(job) {
  let sides = sidesByJob.get(job);
  if (!sides) {
    sides = preferredSides(job.a, job.b);
    sidesByJob.set(job, sides);
  }
  return sides;
}

export function portAt(rect, side, tangentOffset) {
  const horizontal = isHorizontal(side);
  const sign = side === 'left' || side === 'top' ? -1 : 1;
  const rx = rect.w / 2;
  const ry = rect.h / 2;
  const tangentRadius = horizontal ? ry : rx;
  const normalRadius = horizontal ? rx : ry;
  const range = tangentRange(tangentRadius);
  const tangent = clamp(tangentOffset, -range, range);
  const ellipse = rect.shape === 'ellipse';
  const normalOffset = sign * normalRadius * (ellipse
    ? Math.sqrt(1 - (tangent / tangentRadius) ** 2)
    : 1);
  const dx = horizontal ? normalOffset : tangent;
  const dy = horizontal ? tangent : normalOffset;
  const point = { x: rect.cx + dx, y: rect.cy + dy };

  if (!ellipse) {
    const normal = horizontal ? { x: sign, y: 0 } : { x: 0, y: sign };
    return { point, normal, side };
  }

  const nx = dx / rx ** 2;
  const ny = dy / ry ** 2;
  const length = Math.hypot(nx, ny);
  return { point, normal: { x: nx / length, y: ny / length }, side };
}

function centeredOffsets(count, range) {
  if (count <= 1) return count === 1 ? [0] : [];
  const middle = (count - 1) / 2;
  const spacing = Math.min(PORT_SPACING, range / middle);
  return Array.from({ length: count }, (_, index) => (index - middle) * spacing);
}

function preferredOffsets(count, range, protectRight) {
  if (!protectRight || count <= 1) return centeredOffsets(count, range);

  const wingCount = Math.floor(count / 2);
  // When the safe span is narrow, compress the slots within each wing.
  if (range > CONTROL_CLEARANCE || (range === CONTROL_CLEARANCE && wingCount === 1)) {
    const spacing = wingCount === 1 ? 0 : Math.min(PORT_SPACING, (range - CONTROL_CLEARANCE) / (wingCount - 1));
    const wing = Array.from({ length: wingCount }, (_, index) => CONTROL_CLEARANCE + index * spacing);
    const middle = count % 2 ? [0] : [];
    return [...wing.toReversed().map((offset) => -offset), ...middle, ...wing];
  }

  // A short side has too few safe positions. Keep the order and let candidate
  // selection reject any port whose route would cross a control.
  const middle = Math.floor((count - 1) / 2);
  const after = count - 1 - middle;
  const offsets = Array.from({ length: count }, (_, index) => {
    const span = index <= middle ? middle : after;
    return (index - middle) * Math.min(PORT_SPACING, range / span);
  });
  if (range === CONTROL_CLEARANCE) {
    offsets[0] = -range;
    offsets[count - 1] = range;
  }
  return offsets;
}

function offsetsInGap(count, target, low, high, lowOccupied, highOccupied) {
  const intervals = count - 1 + Number(lowOccupied) + Number(highOccupied);
  const spacing = intervals ? Math.min(PORT_SPACING, (high - low) / intervals) : 0;
  const halfWidth = (count - 1) * spacing / 2;
  const center = clamp(target, low + halfWidth + Number(lowOccupied) * spacing,
    high - halfWidth - Number(highOccupied) * spacing);
  return Array.from({ length: count }, (_, index) => center - halfWidth + index * spacing);
}

function alternateOffsets(count, target, low, high, lowOccupied, highOccupied, protectRight) {
  if (protectRight) {
    const safe = [];
    const addWing = (min, max) => {
      const minOccupied = lowOccupied && min === low;
      const maxOccupied = highOccupied && max === high;
      if (min < max || (min === max && count === 1 && !minOccupied && !maxOccupied)) {
        safe.push(offsetsInGap(count, target, min, max, minOccupied, maxOccupied));
      }
    };
    addWing(low, Math.min(high, -CONTROL_CLEARANCE));
    addWing(Math.max(low, CONTROL_CLEARANCE), high);
    if (count === 1 && low < 0 && high > 0) safe.push([0]);
    if (safe.length) {
      return safe.reduce((nearest, offsets) => {
        const distance = (values) => Math.abs((values[0] + values.at(-1)) / 2 - target);
        return distance(offsets) < distance(nearest) ? offsets : nearest;
      });
    }
    // Không còn chỗ ngoài cụm nút: một đầu dùng khe giữa hai nút (offset 0),
    // các đầu còn lại chia đều hai bên và giữ thứ tự.
    if (count > 1 && low < 0 && high > 0) {
      const center = Math.floor(count / 2);
      const after = count - center - 1;
      return [
        ...(center ? offsetsInGap(center, low / 2, low, 0, lowOccupied, true) : []),
        0,
        ...(after ? offsetsInGap(after, high / 2, 0, high, true, highOccupied) : []),
      ];
    }
  }
  return offsetsInGap(count, target, low, high, lowOccupied, highOccupied);
}

function comparePorts(a, b) {
  return a.tangent - b.tangent
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    || a.endpoint - b.endpoint
    || a.idType - b.idType;
}

function assignBucket(entries, rect, side) {
  if (!entries.length) return;
  entries.sort(comparePorts);

  const range = tangentRange((isHorizontal(side) ? rect.h : rect.w) / 2);
  const protectRight = side === 'right' && rect.protectRight;
  const preferred = entries.filter((entry) => entry.preferred);
  const offsets = preferredOffsets(preferred.length, range, protectRight);
  const assign = (entry, offset) => { entry.ports[side] = portAt(rect, side, offset); };
  if (!preferred.length) {
    const freeOffsets = preferredOffsets(entries.length, range, protectRight);
    entries.forEach((entry, index) => assign(entry, freeOffsets[index]));
    return;
  }

  const gaps = Array.from({ length: preferred.length + 1 }, () => []);
  const ideal = centeredOffsets(entries.length, range);
  let gapIndex = 0;
  entries.forEach((entry, index) => {
    if (entry.preferred) {
      assign(entry, offsets[gapIndex++]);
    } else {
      gaps[gapIndex].push({ entry, target: ideal[index] });
    }
  });

  // A preferred port can consume the boundary. Use the next open gap for
  // alternates that would otherwise share its occupied slot.
  if (range > 0 && offsets[0] === -range) {
    gaps[1] = gaps[0].concat(gaps[1]);
    gaps[0] = [];
  }
  if (range > 0 && offsets.at(-1) === range) {
    gaps[preferred.length - 1] = gaps[preferred.length - 1].concat(gaps.at(-1));
    gaps[preferred.length] = [];
  }

  gaps.forEach((gap, index) => {
    if (!gap.length) return;
    const low = offsets[index - 1] ?? -range;
    const high = offsets[index] ?? range;
    const target = (gap[0].target + gap.at(-1).target) / 2;
    const available = alternateOffsets(gap.length, target, low, high, index > 0, index < preferred.length, protectRight);
    gap.forEach(({ entry }, slot) => assign(entry, available[slot]));
  });
}

export function allocatePortBanks(jobs) {
  const banks = new Map();
  const buckets = new Map();

  function register(rect, opposite, preferred, ports, id, endpoint) {
    if (!buckets.has(rect)) buckets.set(rect, { left: [], right: [], top: [], bottom: [] });
    const bySide = buckets.get(rect);
    for (const side of SIDES) {
      bySide[side].push({
        ports,
        preferred: side === preferred,
        tangent: isHorizontal(side) ? opposite.cy : opposite.cx,
        id: String(id),
        endpoint,
        idType: Number(typeof id === 'string'),
      });
    }
  }

  for (const job of jobs) {
    const { edge, a, b } = job;
    const bank = { from: {}, to: {} };
    const [fromSide, toSide] = jobSides(job);
    banks.set(edge.id, bank);
    register(a, b, fromSide, bank.from, edge.id, 0);
    register(b, a, toSide, bank.to, edge.id, 1);
  }

  for (const [rect, bySide] of buckets) {
    for (const side of SIDES) assignBucket(bySide[side], rect, side);
  }
  return banks;
}
