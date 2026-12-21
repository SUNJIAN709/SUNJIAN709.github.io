import { METRIC_CLEARANCE, PRESETS, clampParams, defaultsFor } from "./model.js";

const PRESET_HINTS = [
  { id: "bracket", keys: ["bracket", "mounting bracket", "l-bracket", "angle bracket", "支架", "安装支架"] },
  { id: "coupler", keys: ["coupler", "flange", "flanged", "coupling", "法兰", "联轴"] },
  { id: "gear", keys: ["gear", "spur", "tooth", "teeth", "齿轮", "齿坯"] },
  { id: "gusset", keys: ["gusset", "l-gusset", "rib plate", "加强板", "筋板", "角撑"] },
  { id: "faceplate", keys: ["faceplate", "face plate", "enclosure", "panel", "plate", "面板", "盖板", "平板"] },
];

const MATERIAL_HINTS = [
  { id: "aluminum-6061", keys: ["aluminum", "aluminium", "6061", "al ", "铝"] },
  { id: "steel-1018", keys: ["steel", "1018", "carbon steel", "碳钢", "钢"] },
  { id: "stainless-304", keys: ["stainless", "304", "inox", "不锈钢"] },
  { id: "brass", keys: ["brass", "c360", "黄铜"] },
  { id: "nylon", keys: ["nylon", "pa6", "尼龙"] },
  { id: "abs", keys: ["abs"] },
];

function normalize(text) {
  return String(text || "")
    .replace(/[×✕✖]/g, "x")
    .replace(/Ø|⌀|φ|Φ/g, " dia ")
    .replace(/毫米/g, "mm")
    .replace(/，/g, ",")
    .replace(/\s+/g, " ")
    .trim();
}

function firstNumber(re, text) {
  const m = text.match(re);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

export function parsePrompt(input, current) {
  const text = normalize(input);
  const lower = text.toLowerCase();
  const notes = [];
  if (!text) {
    return { params: clampParams(current), notes: ["Empty prompt — parameters unchanged."], changed: false };
  }

  let preset = current?.preset || "faceplate";
  for (const hint of PRESET_HINTS) {
    if (hint.keys.some((k) => lower.includes(k))) {
      preset = hint.id;
      notes.push(`Preset → ${PRESETS[preset].name}`);
      break;
    }
  }

  const next = { ...defaultsFor(preset), ...current, preset };

  const size = lower.match(/(\d+(?:\.\d+)?)\s*(?:mm)?\s*[x]\s*(\d+(?:\.\d+)?)\s*(?:mm)?/);
  if (size) {
    next.width = Number(size[1]);
    next.height = Number(size[2]);
    notes.push(`Envelope ${next.width} × ${next.height} mm`);
  } else {
    const od = firstNumber(/(?:od|outer(?:\s+diameter)?|flange(?:\s+diameter)?|diameter|dia)\s*[:=]?\s*(\d+(?:\.\d+)?)/i, lower)
      || firstNumber(/(\d+(?:\.\d+)?)\s*mm\s*(?:od|outer|flange|diameter|dia)/i, lower);
    const loneMm = firstNumber(/^.*?(\d+(?:\.\d+)?)\s*mm\b/i, lower);
    if (od && (preset === "coupler" || preset === "gear")) {
      next.width = od;
      next.height = od;
      notes.push(`Outer diameter ${od} mm`);
    } else if (!size && loneMm && (preset === "coupler" || preset === "gear") && !/bore|hole|thick|fillet/.test(lower.slice(0, lower.indexOf(String(loneMm)) + String(loneMm).length + 8))) {
      next.width = loneMm;
      next.height = loneMm;
      notes.push(`Outer diameter ${loneMm} mm`);
    }
    const width = firstNumber(/\b(?:width|w)\b\s*[:=]?\s*(\d+(?:\.\d+)?)/i, lower);
    const height = firstNumber(/\b(?:height|h)\b\s*[:=]?\s*(\d+(?:\.\d+)?)/i, lower);
    if (width) {
      next.width = width;
      notes.push(`Width ${width} mm`);
    }
    if (height) {
      next.height = height;
      notes.push(`Height ${height} mm`);
    }
  }

  const thickness = firstNumber(/\b(?:thickness|thick|t)\b\s*[:=]?\s*(\d+(?:\.\d+)?)/i, lower)
    || firstNumber(/(\d+(?:\.\d+)?)\s*mm\s*(?:thick|thickness)/i, lower);
  if (thickness) {
    next.thickness = thickness;
    notes.push(`Thickness ${thickness} mm`);
  }

  const bore = firstNumber(/(?:center(?:ed)?\s+)?(?:bore|through[- ]?hole|center hole|中心孔|内孔)\s*(?:of|dia|diameter)?\s*[:=]?\s*(\d+(?:\.\d+)?)/i, lower)
    || firstNumber(/(\d+(?:\.\d+)?)\s*mm\s*(?:center(?:ed)?\s+)?(?:bore|center hole)/i, lower)
    || firstNumber(/(?:bore|dia)\s*(\d+(?:\.\d+)?)/i, lower);
  if (bore) {
    next.boreDiameter = bore;
    notes.push(`Bore Ø${bore} mm`);
  }

  const metric = lower.match(/(\d+)\s*(?:x|×)?\s*m\s*(\d+(?:\.\d+)?)/i) || lower.match(/\bm\s*(\d+(?:\.\d+)?)\b/i);
  if (metric) {
    const count = metric[2] ? Number(metric[1]) : null;
    const mSize = Number(metric[2] || metric[1]);
    if (count && metric[2]) next.holeCount = count;
    if (METRIC_CLEARANCE[mSize]) {
      next.holeDiameter = METRIC_CLEARANCE[mSize];
      notes.push(`M${mSize} clearance Ø${next.holeDiameter} mm`);
    } else if (mSize) {
      next.holeDiameter = mSize;
      notes.push(`Hole Ø${mSize} mm`);
    }
  }

  const holeCount = firstNumber(/(?<![mM])\b(\d+)\s*(?:x\s*)?(?:corner\s+)?(?:mounting\s+)?holes?\b/i, lower)
    || firstNumber(/holes?\s*[:=]?\s*(\d+)/i, lower);
  if (holeCount) {
    next.holeCount = holeCount;
    notes.push(`${holeCount} holes`);
  }

  const holeDia = firstNumber(/(?:hole(?:s)?(?:\s+diameter)?|clearance)\s*(?:of|dia)?\s*[:=]?\s*(\d+(?:\.\d+)?)/i, lower)
    || firstNumber(/(\d+(?:\.\d+)?)\s*mm\s*(?:holes?|clearance)/i, lower);
  if (holeDia && !metric) {
    next.holeDiameter = holeDia;
    notes.push(`Hole Ø${holeDia} mm`);
  }

  const fillet = firstNumber(/\b(?:fillet|radius|corner(?:\s+radius)?|r)\b\s*[:=]?\s*(\d+(?:\.\d+)?)/i, lower)
    || firstNumber(/(\d+(?:\.\d+)?)\s*mm\s*(?:fillet|radius|corner)/i, lower);
  if (fillet !== null && /fillet|radius|corner|圆角/.test(lower)) {
    next.cornerFillet = fillet;
    notes.push(`Corner fillet R${fillet}`);
  }

  const teeth = firstNumber(/(\d+)\s*(?:teeth|tooth|齿)/i, lower) || firstNumber(/(?:teeth|z)\s*[:=]?\s*(\d+)/i, lower);
  if (teeth) {
    next.teeth = teeth;
    preset = "gear";
    next.preset = "gear";
    notes.push(`${teeth} teeth`);
  }
  const module = firstNumber(/(?:module|mod|m)\s*[:=]?\s*(\d+(?:\.\d+)?)/i, lower);
  if (module && /gear|spur|tooth|teeth|齿轮|module|模数/.test(lower)) {
    next.module = module;
    notes.push(`Module ${module}`);
  }

  const hub = firstNumber(/(?:hub(?:\s+diameter)?|hub dia)\s*[:=]?\s*(\d+(?:\.\d+)?)/i, lower);
  if (hub) {
    next.hubDiameter = hub;
    notes.push(`Hub Ø${hub} mm`);
  }

  for (const hint of MATERIAL_HINTS) {
    if (hint.keys.some((k) => lower.includes(k))) {
      next.material = hint.id;
      notes.push(`Material → ${hint.id}`);
      break;
    }
  }

  const params = clampParams(next);
  return {
    params,
    notes: notes.length ? notes : ["No numeric specs found — kept current parameters."],
    changed: notes.length > 0,
  };
}
