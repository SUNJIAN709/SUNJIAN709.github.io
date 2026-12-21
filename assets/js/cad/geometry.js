import { clampParams, materialOf } from "./model.js";

const TAU = Math.PI * 2;

export function buildPart(raw) {
  const params = clampParams(raw);
  switch (params.preset) {
    case "bracket":
      return buildBracket(params);
    case "coupler":
      return buildCoupler(params);
    case "gear":
      return buildGear(params);
    case "gusset":
      return buildGusset(params);
    default:
      return buildFaceplate(params);
  }
}

function buildFaceplate(p) {
  const outline = roundedRect(p.width, p.height, p.cornerFillet);
  const holes = [];
  if (p.boreDiameter > 0) holes.push(circleHole(0, 0, p.boreDiameter / 2, "bore"));
  holes.push(...placePlateHoles(p));
  const dims = plateDims(p, holes);
  const volume = plateVolume(outline, holes, p.thickness);
  return finish(p, {
    outline,
    holes,
    extras: [],
    dims,
    views: [{ name: "TOP", outline, holes, extras: [], dims }],
    solids: [extrude(outline, 0, p.thickness, holes)],
    volume,
  });
}

function buildBracket(p) {
  const t = p.thickness;
  const w = p.width;
  const leg = p.height;
  const holesBase = placeLegHoles(p, w, leg, "base");
  const holesUp = placeLegHoles(p, w, leg, "upright");
  const frontOutline = roundedRect(w, leg, p.cornerFillet);
  const sideOutline = [
    { x: 0, y: 0 },
    { x: leg, y: 0 },
    { x: leg, y: t },
    { x: t, y: t },
    { x: t, y: leg },
    { x: 0, y: leg },
  ];
  const dims = [
    dimH(-w / 2, w / 2, -leg / 2 - 12, `${fmt(w)}`),
    dimV(-w / 2 - 12, -leg / 2, leg / 2, `${fmt(leg)}`),
  ];
  const baseSolid = shiftSolid(extrude(roundedRect(w, leg, p.cornerFillet), 0, t, holesBase), 0, leg / 2, 0);
  const upSolid = makeUpright(w, leg, t, holesUp);
  const volume = (w * leg * t * 2 - w * t * t) - holeVolume([...holesBase, ...holesUp], t);
  return finish(p, {
    outline: frontOutline,
    holes: holesUp,
    extras: [],
    dims,
    views: [
      { name: "FRONT", outline: frontOutline, holes: holesUp, extras: [], dims },
      { name: "SIDE", outline: sideOutline, holes: [], extras: [], dims: [dimH(0, leg, -10, `${fmt(leg)}`), dimV(-10, 0, leg, `${fmt(leg)}`)] },
    ],
    solids: [baseSolid, upSolid],
    volume,
  });
}

function buildCoupler(p) {
  const r = p.width / 2;
  const outline = circlePoly(0, 0, r, 72);
  const holes = [];
  if (p.boreDiameter > 0) holes.push(circleHole(0, 0, p.boreDiameter / 2, "bore"));
  const pcd = Math.min(p.width - p.holeDiameter * 2.6, Math.max(p.hubDiameter + p.holeDiameter + 8, p.width * 0.72));
  holes.push(...boltCircle(p.holeCount, p.holeDiameter / 2, pcd / 2));
  const extras = [
    { type: "circle", cx: 0, cy: 0, r: p.hubDiameter / 2, layer: "hidden" },
    { type: "circle", cx: 0, cy: 0, r: pcd / 2, layer: "center" },
  ];
  const dims = [
    dimH(-r, r, -r - 14, `Ø${fmt(p.width)}`),
    dimDia(0, 0, p.boreDiameter / 2, `Ø${fmt(p.boreDiameter)}`),
    dimDia(pcd / 2, 0, p.holeDiameter / 2, `Ø${fmt(p.holeDiameter)}`),
  ];
  const flange = extrude(outline, 0, p.thickness, holes);
  const hub = extrude(circlePoly(0, 0, p.hubDiameter / 2, 48), p.thickness, p.thickness + p.hubHeight, p.boreDiameter > 0 ? [circleHole(0, 0, p.boreDiameter / 2, "bore")] : []);
  const volume = Math.PI * (r * r * p.thickness + (p.hubDiameter / 2) ** 2 * p.hubHeight - (p.boreDiameter / 2) ** 2 * (p.thickness + p.hubHeight))
    - p.holeCount * Math.PI * (p.holeDiameter / 2) ** 2 * p.thickness;
  return finish(p, {
    outline,
    holes,
    extras,
    dims,
    views: [{ name: "FRONT", outline, holes, extras, dims }],
    solids: [flange, hub],
    volume,
  });
}

function buildGear(p) {
  const pitchR = (p.module * p.teeth) / 2;
  const outerR = pitchR + p.module;
  const rootR = Math.max(p.boreDiameter / 2 + 2, pitchR - 1.25 * p.module);
  const outline = gearOutline(p.teeth, outerR, rootR);
  const holes = [];
  if (p.boreDiameter > 0) holes.push(circleHole(0, 0, p.boreDiameter / 2, "bore"));
  if (p.holeCount > 0) {
    const pcd = (rootR + p.boreDiameter / 2) * 0.95;
    holes.push(...boltCircle(p.holeCount, p.holeDiameter / 2, pcd / 2 + p.boreDiameter / 4));
  }
  const extras = [
    { type: "circle", cx: 0, cy: 0, r: pitchR, layer: "center" },
    { type: "circle", cx: 0, cy: 0, r: rootR, layer: "hidden" },
  ];
  const dims = [
    dimH(-outerR, outerR, -outerR - 14, `Ø${fmt(outerR * 2)}`),
    dimDia(0, 0, p.boreDiameter / 2, `Ø${fmt(p.boreDiameter)}`),
  ];
  const volume = polygonArea(outline) * p.thickness - holeVolume(holes, p.thickness);
  p.width = outerR * 2;
  p.height = p.width;
  return finish(p, {
    outline,
    holes,
    extras,
    dims,
    views: [{ name: "FRONT", outline, holes, extras, dims }],
    solids: [extrude(outline, 0, p.thickness, holes)],
    volume,
  });
}

function buildGusset(p) {
  const r = Math.min(p.cornerFillet, Math.min(p.width, p.height) / 5);
  const outline = gussetOutline(p.width, p.height, r);
  const holes = placeGussetHoles(p, outline);
  const dims = [
    dimH(0, p.width, -12, `${fmt(p.width)}`),
    dimV(-12, 0, p.height, `${fmt(p.height)}`),
  ];
  const volume = polygonArea(outline) * p.thickness - holeVolume(holes, p.thickness);
  return finish(p, {
    outline,
    holes,
    extras: [],
    dims,
    views: [{ name: "TOP", outline, holes, extras: [], dims }],
    solids: [extrude(outline, 0, p.thickness, holes)],
    volume,
  });
}

function finish(params, geom) {
  const mat = materialOf(params);
  const volume = Math.max(0, geom.volume);
  const massG = (volume / 1000) * mat.density;
  const dfm = runDfm(params, geom);
  const bom = [
    { item: "Part", spec: params.preset, qty: 1 },
    { item: "Material", spec: mat.name, qty: 1 },
    { item: "Envelope", spec: `${fmt(params.width)} × ${fmt(params.height)} × ${fmt(params.thickness)} mm`, qty: 1 },
    { item: "Mass (est.)", spec: `${massG.toFixed(1)} g`, qty: 1 },
  ];
  if (params.boreDiameter > 0) bom.push({ item: "Center bore", spec: `Ø${fmt(params.boreDiameter)} mm`, qty: 1 });
  if (params.holeCount > 0) bom.push({ item: "Mounting holes", spec: `Ø${fmt(params.holeDiameter)} mm`, qty: params.holeCount });
  return {
    params,
    material: mat,
    ...geom,
    volume,
    massG,
    dfm,
    bom,
    bounds: boundsOf(geom.views),
  };
}

function runDfm(p, geom) {
  const checks = [];
  const minWall = 1.2;
  checks.push(rule(p.thickness >= minWall, "Minimum thickness", `Thickness ${fmt(p.thickness)} mm`, `Keep thickness ≥ ${minWall} mm for this preview checker.`));
  if (p.boreDiameter > 0) {
    const maxBore = Math.min(p.width, p.height) * 0.7;
    checks.push(rule(p.boreDiameter <= maxBore, "Bore vs envelope", `Bore Ø${fmt(p.boreDiameter)} mm`, `Bore should stay within 70% of the smaller envelope dimension.`));
  }
  if (p.holeCount > 0) {
    const edge = holeEdgeClearance(geom);
    const need = p.holeDiameter * 0.9;
    checks.push(rule(edge >= need, "Hole edge distance", `${fmt(edge)} mm to nearest edge`, `Keep at least ${fmt(need)} mm from hole wall to outer edge.`));
    if (p.boreDiameter > 0) {
      const gap = holeToBore(geom, p);
      checks.push(rule(gap >= 1.5, "Hole to bore ligament", `${fmt(gap)} mm`, "Leave at least 1.5 mm between mounting holes and the center bore."));
    }
  }
  if (p.cornerFillet > 0 && (p.preset === "faceplate" || p.preset === "bracket" || p.preset === "gusset")) {
    checks.push(rule(p.cornerFillet <= Math.min(p.width, p.height) / 4, "Corner fillet", `R${fmt(p.cornerFillet)}`, "Fillet should stay within one quarter of the smaller side."));
  }
  if (p.preset === "gear") {
    checks.push(rule(p.teeth >= 12, "Tooth count", `${p.teeth} teeth`, "Preview geometry is more stable at 12 teeth or above."));
  }
  return checks;
}

function rule(ok, name, detail, hint) {
  return { ok, name, detail, hint };
}

function holeEdgeClearance(geom) {
  const view = geom.views[0];
  let min = Infinity;
  for (const hole of view.holes) {
    if (hole.kind === "bore") continue;
    const d = distToOutline(hole.cx, hole.cy, view.outline) - hole.r;
    min = Math.min(min, d);
  }
  return Number.isFinite(min) ? min : 99;
}

function holeToBore(geom, p) {
  const holes = geom.views[0].holes.filter((h) => h.kind !== "bore");
  if (!holes.length || p.boreDiameter <= 0) return 99;
  let min = Infinity;
  for (const h of holes) {
    min = Math.min(min, Math.hypot(h.cx, h.cy) - h.r - p.boreDiameter / 2);
  }
  return min;
}

function distToOutline(x, y, outline) {
  let min = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    min = Math.min(min, distToSegment(x, y, a, b));
  }
  return min;
}

function distToSegment(px, py, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy || 1;
  let t = ((px - a.x) * dx + (py - a.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

function placePlateHoles(p) {
  if (p.holeCount <= 0) return [];
  const inset = Math.max(p.holeDiameter * 1.7, 10);
  const x = p.width / 2 - inset;
  const y = p.height / 2 - inset;
  if (p.holeCount === 1) return [circleHole(0, p.boreDiameter > 0 ? p.height / 2 - inset : 0, p.holeDiameter / 2, "hole")];
  if (p.holeCount === 2) return [circleHole(-x, 0, p.holeDiameter / 2, "hole"), circleHole(x, 0, p.holeDiameter / 2, "hole")];
  if (p.holeCount === 3) {
    return [
      circleHole(-x, -y, p.holeDiameter / 2, "hole"),
      circleHole(x, -y, p.holeDiameter / 2, "hole"),
      circleHole(0, y, p.holeDiameter / 2, "hole"),
    ];
  }
  if (p.holeCount === 4) {
    return [
      circleHole(-x, -y, p.holeDiameter / 2, "hole"),
      circleHole(x, -y, p.holeDiameter / 2, "hole"),
      circleHole(x, y, p.holeDiameter / 2, "hole"),
      circleHole(-x, y, p.holeDiameter / 2, "hole"),
    ];
  }
  const pcd = Math.min(p.width, p.height) - inset * 2;
  return boltCircle(p.holeCount, p.holeDiameter / 2, Math.max(pcd / 2, p.boreDiameter / 2 + p.holeDiameter));
}

function placeLegHoles(p, w, h, kind) {
  const count = kind === "base" ? Math.ceil(p.holeCount / 2) : Math.floor(p.holeCount / 2) || (p.holeCount > 0 ? 1 : 0);
  if (count <= 0) return [];
  const insetX = Math.max(p.holeDiameter * 1.8, 10);
  const insetY = Math.max(p.holeDiameter * 1.8, 10);
  const holes = [];
  if (count === 1) holes.push(circleHole(0, 0, p.holeDiameter / 2, "hole"));
  else if (count === 2) {
    holes.push(circleHole(-w / 2 + insetX, 0, p.holeDiameter / 2, "hole"));
    holes.push(circleHole(w / 2 - insetX, 0, p.holeDiameter / 2, "hole"));
  } else {
    holes.push(...placePlateHoles({ ...p, holeCount: count, width: w, height: h, boreDiameter: 0 }));
  }
  return holes;
}

function placeGussetHoles(p) {
  if (p.holeCount <= 0) return [];
  const inset = Math.max(p.holeDiameter * 1.8, 12);
  const leg = Math.max(18, Math.min(p.width, p.height) * 0.34);
  const pts = [
    { x: Math.min(inset, leg / 2), y: leg / 2 },
    { x: p.width - inset, y: leg / 2 },
    { x: leg / 2, y: p.height - inset },
  ];
  return pts.slice(0, Math.min(3, p.holeCount)).map((pt) => circleHole(pt.x, pt.y, p.holeDiameter / 2, "hole"))
    .concat(p.holeCount > 3 ? boltCircle(p.holeCount - 3, p.holeDiameter / 2, Math.min(p.width, p.height) / 4).map((h) => ({ ...h, cx: h.cx + p.width / 3, cy: h.cy + p.height / 3 })) : []);
}

function boltCircle(count, r, pcdR) {
  const holes = [];
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (i * TAU) / count;
    holes.push(circleHole(Math.cos(a) * pcdR, Math.sin(a) * pcdR, r, "hole"));
  }
  return holes;
}

function circleHole(cx, cy, r, kind) {
  return { cx, cy, r, kind };
}

function plateDims(p, holes) {
  const dims = [
    dimH(-p.width / 2, p.width / 2, -p.height / 2 - 14, `${fmt(p.width)}`),
    dimV(-p.width / 2 - 14, -p.height / 2, p.height / 2, `${fmt(p.height)}`),
  ];
  const bore = holes.find((h) => h.kind === "bore");
  if (bore) dims.push(dimDia(bore.cx, bore.cy, bore.r, `Ø${fmt(bore.r * 2)}`));
  const hole = holes.find((h) => h.kind === "hole");
  if (hole) dims.push(dimDia(hole.cx, hole.cy, hole.r, `Ø${fmt(hole.r * 2)}`));
  return dims;
}

function dimH(x1, x2, y, label) {
  return { type: "h", x1, x2, y, label };
}
function dimV(x, y1, y2, label) {
  return { type: "v", x, y1, y2, label };
}
function dimDia(cx, cy, r, label) {
  return { type: "d", cx, cy, r, label };
}

export function roundedRect(w, h, r, ox = 0, oy = 0) {
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.max(0, Math.min(r, hw - 0.2, hh - 0.2));
  if (rr < 0.2) {
    return [
      { x: ox - hw, y: oy - hh },
      { x: ox + hw, y: oy - hh },
      { x: ox + hw, y: oy + hh },
      { x: ox - hw, y: oy + hh },
    ];
  }
  const pts = [];
  const corners = [
    { cx: ox + hw - rr, cy: oy - hh + rr, a0: -Math.PI / 2, a1: 0 },
    { cx: ox + hw - rr, cy: oy + hh - rr, a0: 0, a1: Math.PI / 2 },
    { cx: ox - hw + rr, cy: oy + hh - rr, a0: Math.PI / 2, a1: Math.PI },
    { cx: ox - hw + rr, cy: oy - hh + rr, a0: Math.PI, a1: (3 * Math.PI) / 2 },
  ];
  for (const c of corners) {
    for (let i = 0; i <= 6; i++) {
      const a = c.a0 + ((c.a1 - c.a0) * i) / 6;
      pts.push({ x: c.cx + Math.cos(a) * rr, y: c.cy + Math.sin(a) * rr });
    }
  }
  return pts;
}

function circlePoly(cx, cy, r, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n;
    pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  return pts;
}

function gearOutline(teeth, outerR, rootR) {
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a0 = (i * TAU) / teeth;
    const step = TAU / teeth;
    const tip = step * 0.28;
    const root = step * 0.22;
    const angles = [
      [a0, rootR],
      [a0 + root, rootR],
      [a0 + root + (step - tip - 2 * root) / 2, outerR],
      [a0 + step - root - (step - tip - 2 * root) / 2, outerR],
      [a0 + step - root, rootR],
    ];
    for (const [a, r] of angles) pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }
  return pts;
}

function gussetOutline(w, h, r) {
  const leg = Math.max(18, Math.min(w, h) * 0.34);
  const rr = Math.max(0, Math.min(r, leg / 3));
  return [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: leg },
    { x: leg + rr, y: leg },
    { x: leg, y: leg + rr },
    { x: leg, y: h },
    { x: 0, y: h },
  ];
}

function plateVolume(outline, holes, t) {
  return polygonArea(outline) * t - holeVolume(holes, t);
}

function holeVolume(holes, t) {
  return holes.reduce((s, h) => s + Math.PI * h.r * h.r * t, 0);
}

export function polygonArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}

function extrude(outline, z0, z1, holes) {
  const n = outline.length;
  const verts = [];
  for (const p of outline) verts.push({ x: p.x, y: p.y, z: z0 });
  for (const p of outline) verts.push({ x: p.x, y: p.y, z: z1 });
  const faces = [];
  faces.push({ idx: range(n).reverse(), kind: "bottom" });
  faces.push({ idx: range(n).map((i) => i + n), kind: "top", holes });
  const edges = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    faces.push({ idx: [i, j, j + n, i + n], kind: "side" });
    edges.push([i, j], [i + n, j + n], [i, i + n]);
  }
  const holeWalls = [];
  for (const hole of holes || []) {
    holeWalls.push(holeCylinder(hole, z0, z1));
  }
  return { verts, faces, edges, holes: holes || [], holeWalls, outline, z0, z1 };
}

function holeCylinder(hole, z0, z1, segs = 28) {
  const verts = [];
  const faces = [];
  for (let i = 0; i < segs; i++) {
    const a = (i * TAU) / segs;
    verts.push({ x: hole.cx + Math.cos(a) * hole.r, y: hole.cy + Math.sin(a) * hole.r, z: z0 });
  }
  for (let i = 0; i < segs; i++) {
    const a = (i * TAU) / segs;
    verts.push({ x: hole.cx + Math.cos(a) * hole.r, y: hole.cy + Math.sin(a) * hole.r, z: z1 });
  }
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    faces.push({ idx: [i, i + segs, j + segs, j], kind: "hole" });
  }
  return { verts, faces };
}

function shiftSolid(solid, dx, dy, dz) {
  const map = (v) => ({ x: v.x + dx, y: v.y + dy, z: v.z + dz });
  return {
    ...solid,
    verts: solid.verts.map(map),
    holeWalls: (solid.holeWalls || []).map((wall) => ({ ...wall, verts: wall.verts.map(map) })),
  };
}

function makeUpright(w, leg, t, holes) {
  const outline = roundedRect(w, leg, Math.min(3, t));
  const solid = extrude(outline, 0, t, holes);
  const map = (v) => ({ x: v.x, y: v.z, z: v.y + leg / 2 });
  return {
    ...solid,
    verts: solid.verts.map(map),
    holeWalls: (solid.holeWalls || []).map((wall) => ({ ...wall, verts: wall.verts.map(map) })),
    z0: 0,
    z1: leg,
  };
}

function range(n) {
  return Array.from({ length: n }, (_, i) => i);
}

function boundsOf(views) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const view of views) {
    for (const p of view.outline) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

export function fmt(n) {
  const v = Number(n);
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, "");
}

export function outlinePath(pts) {
  return pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(3)} ${(-p.y).toFixed(3)}`).join(" ") + " Z";
}
