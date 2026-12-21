export function createViewer(canvas) {
  const state = {
    rotX: -0.55,
    rotY: 0.7,
    dragging: false,
    lastX: 0,
    lastY: 0,
    part: null,
  };

  const onDown = (e) => {
    state.dragging = true;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.rotY += dx * 0.01;
    state.rotX += dy * 0.01;
    state.rotX = Math.max(-1.4, Math.min(1.4, state.rotX));
    draw();
  };
  const onUp = () => {
    state.dragging = false;
  };

  canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);

  function setPart(part) {
    state.part = part;
    draw();
  }

  function draw() {
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 480;
    const h = canvas.clientHeight || 360;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#101820";
    ctx.fillRect(0, 0, w, h);
    drawGrid(ctx, w, h);

    if (!state.part) return;
    const solids = state.part.solids || [];
    const faces = [];
    for (const solid of solids) collectFaces(solid, faces, state);
    faces.sort((a, b) => a.z - b.z);

    const proj = projector(state, w, h, state.part);
    for (const face of faces) {
      const pts = face.pts.map(proj);
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      if (face.kind === "top" && face.holes?.length) {
        for (const hole of face.holes) {
          const ring = holeRing(hole, face.zWorld, 28).map(proj);
          ring.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.closePath();
        }
        ctx.fillStyle = shade(face.normal, state.part.material.color, face.kind);
        ctx.fill("evenodd");
      } else {
        ctx.fillStyle = shade(face.normal, state.part.material.color, face.kind);
        ctx.fill();
      }
      ctx.strokeStyle = face.kind === "hole" ? "#0b1218" : "rgba(232, 244, 255, 0.55)";
      ctx.lineWidth = face.kind === "hole" ? 0.6 : 1;
      ctx.stroke();
    }

    drawAxes(ctx, proj);
  }

  function destroy() {
    canvas.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
  }

  return { setPart, draw, destroy, state };
}

function collectFaces(solid, out, state) {
  const pushFace = (verts, idx, kind, extra = {}) => {
    const pts = idx.map((i) => verts[i]);
    const normal = faceNormal(pts);
    const rotated = pts.map((p) => rotate(p, state.rotX, state.rotY));
    const z = rotated.reduce((s, p) => s + p.z, 0) / rotated.length;
    out.push({ pts, normal: rotate(normal, state.rotX, state.rotY), z, kind, ...extra });
  };
  for (const face of solid.faces) {
    const extra = face.kind === "top" ? { holes: face.holes || solid.holes, zWorld: solid.z1 } : {};
    pushFace(solid.verts, face.idx, face.kind, extra);
  }
  for (const wall of solid.holeWalls || []) {
    for (const face of wall.faces) pushFace(wall.verts, face.idx, "hole");
  }
}

function projector(state, w, h, part) {
  const pts = [];
  for (const solid of part.solids) pts.push(...solid.verts);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    const r = rotate(p, state.rotX, state.rotY);
    minX = Math.min(minX, r.x);
    maxX = Math.max(maxX, r.x);
    minY = Math.min(minY, r.y);
    maxY = Math.max(maxY, r.y);
  }
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const scale = (Math.min(w, h) * 0.72) / span;
  const cx = w / 2 - ((minX + maxX) / 2) * scale;
  const cy = h / 2 + ((minY + maxY) / 2) * scale;
  return (p) => {
    const r = rotate(p, state.rotX, state.rotY);
    return { x: cx + r.x * scale, y: cy - r.y * scale };
  };
}

function rotate(p, rx, ry) {
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const x1 = p.x * cy + p.z * sy;
  const z1 = -p.x * sy + p.z * cy;
  const y1 = p.y;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;
  return { x: x1, y: y2, z: z2 };
}

function faceNormal(pts) {
  const a = pts[0], b = pts[1], c = pts[2] || pts[1];
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
  const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
  const n = { x: uy * vz - uz * vy, y: uz * vx - ux * vz, z: ux * vy - uy * vx };
  const L = Math.hypot(n.x, n.y, n.z) || 1;
  return { x: n.x / L, y: n.y / L, z: n.z / L };
}

function shade(normal, hex, kind) {
  const light = normalize({ x: -0.35, y: 0.8, z: 0.45 });
  const ndot = Math.max(0.18, normal.x * light.x + normal.y * light.y + normal.z * light.z);
  const base = hexToRgb(hex);
  const k = kind === "hole" ? 0.35 : kind === "bottom" ? 0.55 : 0.42 + ndot * 0.7;
  return `rgb(${clamp(base.r * k)}, ${clamp(base.g * k)}, ${clamp(base.b * k)})`;
}

function holeRing(hole, z, segs) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pts.push({ x: hole.cx + Math.cos(a) * hole.r, y: hole.cy + Math.sin(a) * hole.r, z });
  }
  return pts;
}

function drawGrid(ctx, w, h) {
  ctx.strokeStyle = "rgba(126, 200, 212, 0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
}

function drawAxes(ctx, proj) {
  const o = proj({ x: 0, y: 0, z: 0 });
  const axes = [
    [{ x: 18, y: 0, z: 0 }, "#e07a5f", "X"],
    [{ x: 0, y: 18, z: 0 }, "#81b29a", "Y"],
    [{ x: 0, y: 0, z: 18 }, "#7ec8d4", "Z"],
  ];
  ctx.font = "11px IBM Plex Mono, monospace";
  for (const [p, color, label] of axes) {
    const q = proj(p);
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(o.x, o.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(label, q.x + 3, q.y - 3);
  }
}

function hexToRgb(hex) {
  const h = hex.replace("#", "");
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}
function clamp(n) {
  return Math.max(0, Math.min(255, Math.round(n)));
}
function normalize(v) {
  const L = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / L, y: v.y / L, z: v.z / L };
}
