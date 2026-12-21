export const MATERIALS = {
  "aluminum-6061": { id: "aluminum-6061", name: "Aluminum 6061", nameZh: "铝合金 6061", density: 2.70, color: "#c5ced6" },
  "steel-1018": { id: "steel-1018", name: "Steel 1018", nameZh: "碳钢 1018", density: 7.87, color: "#8d97a3" },
  "stainless-304": { id: "stainless-304", name: "Stainless 304", nameZh: "不锈钢 304", density: 8.00, color: "#d5dde4" },
  brass: { id: "brass", name: "Brass C360", nameZh: "黄铜 C360", density: 8.50, color: "#d4b06a" },
  nylon: { id: "nylon", name: "Nylon PA6", nameZh: "尼龙 PA6", density: 1.15, color: "#e8e2d4" },
  abs: { id: "abs", name: "ABS", nameZh: "ABS", density: 1.04, color: "#d9d3c7" },
};

export const PRESETS = {
  faceplate: {
    id: "faceplate",
    name: "Enclosure Faceplate",
    nameZh: "机箱面板",
    defaults: {
      width: 120,
      height: 80,
      thickness: 3,
      boreDiameter: 24,
      holeCount: 4,
      holeDiameter: 6.6,
      cornerFillet: 4,
      material: "aluminum-6061",
    },
  },
  bracket: {
    id: "bracket",
    name: "Mounting Bracket",
    nameZh: "安装支架",
    defaults: {
      width: 80,
      height: 60,
      thickness: 5,
      boreDiameter: 0,
      holeCount: 4,
      holeDiameter: 6.6,
      cornerFillet: 3,
      material: "steel-1018",
    },
  },
  coupler: {
    id: "coupler",
    name: "Flanged Coupler",
    nameZh: "法兰联轴器",
    defaults: {
      width: 90,
      height: 90,
      thickness: 12,
      boreDiameter: 20,
      holeCount: 6,
      holeDiameter: 6.6,
      cornerFillet: 0,
      material: "steel-1018",
      hubDiameter: 42,
      hubHeight: 18,
    },
  },
  gear: {
    id: "gear",
    name: "Spur Gear Blank",
    nameZh: "直齿轮坯",
    defaults: {
      width: 64,
      height: 64,
      thickness: 10,
      boreDiameter: 12,
      holeCount: 0,
      holeDiameter: 4.5,
      cornerFillet: 0,
      material: "steel-1018",
      teeth: 20,
      module: 3,
    },
  },
  gusset: {
    id: "gusset",
    name: "L-Gusset Plate",
    nameZh: "L 型加强板",
    defaults: {
      width: 80,
      height: 60,
      thickness: 4,
      boreDiameter: 0,
      holeCount: 3,
      holeDiameter: 5.5,
      cornerFillet: 4,
      material: "aluminum-6061",
    },
  },
};

export const METRIC_CLEARANCE = {
  2: 2.4,
  2.5: 2.9,
  3: 3.4,
  4: 4.5,
  5: 5.5,
  6: 6.6,
  8: 9.0,
  10: 11.0,
  12: 13.5,
};

export function cloneParams(params) {
  return { ...params };
}

export function defaultsFor(presetId) {
  const preset = PRESETS[presetId] || PRESETS.faceplate;
  return { preset: preset.id, ...preset.defaults };
}

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function clampParams(raw) {
  const preset = PRESETS[raw.preset] ? raw.preset : "faceplate";
  const base = defaultsFor(preset);
  const p = { ...base, ...raw, preset };

  p.width = clamp(num(p.width, base.width), 12, 400);
  p.height = clamp(num(p.height, base.height), 12, 400);
  p.thickness = clamp(num(p.thickness, base.thickness), 1, 40);
  p.boreDiameter = clamp(num(p.boreDiameter, base.boreDiameter), 0, 200);
  p.holeCount = Math.round(clamp(num(p.holeCount, base.holeCount), 0, 16));
  p.holeDiameter = clamp(num(p.holeDiameter, base.holeDiameter), 1, 40);
  p.cornerFillet = clamp(num(p.cornerFillet, base.cornerFillet), 0, 40);
  p.material = MATERIALS[p.material] ? p.material : base.material;
  p.hubDiameter = clamp(num(p.hubDiameter, base.hubDiameter || 42), 8, 200);
  p.hubHeight = clamp(num(p.hubHeight, base.hubHeight || 18), 2, 80);
  p.teeth = Math.round(clamp(num(p.teeth, base.teeth || 20), 8, 80));
  p.module = clamp(num(p.module, base.module || 3), 0.5, 8);

  if (preset === "coupler" || preset === "gear") {
    p.height = p.width;
  }

  const maxFillet = Math.max(0, Math.min(p.width, p.height) / 2 - 0.5);
  p.cornerFillet = Math.min(p.cornerFillet, maxFillet);

  const envelope = Math.min(p.width, p.height);
  if (p.boreDiameter > envelope - 2) p.boreDiameter = Math.max(0, envelope - 2);
  if (p.holeDiameter > envelope / 2) p.holeDiameter = envelope / 2;

  if (preset === "coupler") {
    p.hubDiameter = Math.min(p.hubDiameter, p.width - 8);
    if (p.boreDiameter > p.hubDiameter - 4) p.boreDiameter = Math.max(0, p.hubDiameter - 4);
  }

  if (preset === "gear") {
    const pitch = p.module * p.teeth;
    p.width = clamp(pitch + 2 * p.module, 16, 400);
    p.height = p.width;
    if (p.boreDiameter > pitch * 0.45) p.boreDiameter = pitch * 0.45;
  }

  return p;
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function materialOf(params) {
  return MATERIALS[params.material] || MATERIALS["aluminum-6061"];
}
