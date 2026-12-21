import { blueprintSvgString } from "./draw2d.js";
import { fmt } from "./geometry.js";

export function downloadText(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function exportSvg(part) {
  return blueprintSvgString(part);
}

export function exportDxf(part) {
  const view = part.views[0];
  const lines = [];
  const push = (s) => lines.push(String(s));

  push(0); push("SECTION");
  push(2); push("HEADER");
  push(9); push("$ACADVER");
  push(1); push("AC1009");
  push(9); push("$INSUNITS");
  push(70); push(4);
  push(0); push("ENDSEC");

  push(0); push("SECTION");
  push(2); push("TABLES");
  push(0); push("TABLE");
  push(2); push("LAYER");
  push(70); push(4);
  layer(push, "OUTLINE", 7);
  layer(push, "HOLES", 1);
  layer(push, "CENTER", 4);
  layer(push, "DIMS", 2);
  push(0); push("ENDTAB");
  push(0); push("ENDSEC");

  push(0); push("SECTION");
  push(2); push("ENTITIES");

  const outline = view.outline;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    dxfLine(push, a.x, a.y, b.x, b.y, "OUTLINE");
  }
  for (const hole of view.holes) {
    dxfCircle(push, hole.cx, hole.cy, hole.r, "HOLES");
    dxfLine(push, hole.cx - hole.r - 2, hole.cy, hole.cx + hole.r + 2, hole.cy, "CENTER");
    dxfLine(push, hole.cx, hole.cy - hole.r - 2, hole.cx, hole.cy + hole.r + 2, "CENTER");
  }
  for (const extra of view.extras || []) {
    if (extra.type === "circle") dxfCircle(push, extra.cx, extra.cy, extra.r, "CENTER");
  }
  for (const d of view.dims || []) {
    if (d.type === "h") {
      dxfLine(push, d.x1, d.y, d.x2, d.y, "DIMS");
      dxfText(push, (d.x1 + d.x2) / 2, d.y - 3, 2.5, d.label, "DIMS");
    } else if (d.type === "v") {
      dxfLine(push, d.x, d.y1, d.x, d.y2, "DIMS");
      dxfText(push, d.x - 4, (d.y1 + d.y2) / 2, 2.5, d.label, "DIMS");
    } else if (d.type === "d") {
      dxfText(push, d.cx + d.r + 3, d.cy + d.r + 3, 2.5, d.label, "DIMS");
    }
  }
  dxfText(push, view.outline[0].x, (Math.min(...view.outline.map((p) => p.y)) - 18), 2.8,
    `SUHUI ${part.params.preset} ${fmt(part.params.width)}x${fmt(part.params.height)} t${fmt(part.params.thickness)}`, "DIMS");

  push(0); push("ENDSEC");
  push(0); push("EOF");
  return lines.join("\n") + "\n";
}

export function exportScad(part) {
  const p = part.params;
  const header = `// Suhui Public Preview — parametric OpenSCAD export
// Generated in-browser from the current Workbench parameters.
// Units: millimetres. Review before manufacture.

$fn = 64;
`;
  if (p.preset === "coupler") {
    return `${header}
flange_d = ${fmt(p.width)};
flange_t = ${fmt(p.thickness)};
hub_d = ${fmt(p.hubDiameter)};
hub_h = ${fmt(p.hubHeight)};
bore_d = ${fmt(p.boreDiameter)};
hole_n = ${p.holeCount};
hole_d = ${fmt(p.holeDiameter)};
pcd = ${fmt(Math.min(p.width - p.holeDiameter * 2.6, Math.max(p.hubDiameter + p.holeDiameter + 8, p.width * 0.72)))};

difference() {
  union() {
    cylinder(h = flange_t, d = flange_d);
    translate([0, 0, flange_t]) cylinder(h = hub_h, d = hub_d);
  }
  translate([0, 0, -1]) cylinder(h = flange_t + hub_h + 2, d = bore_d);
  for (i = [0:hole_n-1]) {
    a = i * 360 / hole_n;
    translate([cos(a) * pcd/2, sin(a) * pcd/2, -1])
      cylinder(h = flange_t + 2, d = hole_d);
  }
}
`;
  }
  if (p.preset === "gear") {
    return `${header}
teeth = ${p.teeth};
module_ = ${fmt(p.module)};
thickness = ${fmt(p.thickness)};
bore_d = ${fmt(p.boreDiameter)};
pitch_d = module_ * teeth;
outer_d = pitch_d + 2 * module_;
root_d = pitch_d - 2.5 * module_;

module tooth() {
  hull() {
    translate([root_d/2, 0]) circle(d = module_ * 0.7);
    translate([outer_d/2, 0]) circle(d = module_ * 0.45);
  }
}

difference() {
  linear_extrude(thickness)
    union() {
      circle(d = root_d);
      for (i = [0:teeth-1]) rotate(i * 360 / teeth) tooth();
    }
  translate([0, 0, -1]) cylinder(h = thickness + 2, d = bore_d);
}
`;
  }
  if (p.preset === "bracket") {
    return `${header}
width = ${fmt(p.width)};
leg = ${fmt(p.height)};
thickness = ${fmt(p.thickness)};
hole_d = ${fmt(p.holeDiameter)};
hole_n = ${p.holeCount};

difference() {
  union() {
    cube([width, leg, thickness]);
    cube([width, thickness, leg]);
  }
  if (hole_n >= 2) {
    translate([width * 0.25, leg * 0.55, -1]) cylinder(h = thickness + 2, d = hole_d);
    translate([width * 0.75, leg * 0.55, -1]) cylinder(h = thickness + 2, d = hole_d);
  }
  if (hole_n >= 4) {
    translate([width * 0.25, -1, leg * 0.55]) rotate([-90, 0, 0]) cylinder(h = thickness + 2, d = hole_d);
    translate([width * 0.75, -1, leg * 0.55]) rotate([-90, 0, 0]) cylinder(h = thickness + 2, d = hole_d);
  }
}
`;
  }
  if (p.preset === "gusset") {
    return `${header}
width = ${fmt(p.width)};
height = ${fmt(p.height)};
thickness = ${fmt(p.thickness)};
hole_d = ${fmt(p.holeDiameter)};
fillet = ${fmt(p.cornerFillet)};
leg = ${fmt(Math.max(18, Math.min(p.width, p.height) * 0.34))};

difference() {
  linear_extrude(thickness)
    polygon([[0,0],[width,0],[width,leg],[leg,leg],[leg,height],[0,height]]);
  translate([leg/2, leg/2, -1]) cylinder(h = thickness + 2, d = hole_d);
  translate([width - 12, leg/2, -1]) cylinder(h = thickness + 2, d = hole_d);
  translate([leg/2, height - 12, -1]) cylinder(h = thickness + 2, d = hole_d);
}
`;
  }
  return `${header}
width = ${fmt(p.width)};
height = ${fmt(p.height)};
thickness = ${fmt(p.thickness)};
bore_d = ${fmt(p.boreDiameter)};
hole_n = ${p.holeCount};
hole_d = ${fmt(p.holeDiameter)};
fillet = ${fmt(p.cornerFillet)};
inset = max(hole_d * 1.7, 10);

module plate() {
  offset(r = fillet) offset(delta = -fillet)
    square([width, height], center = true);
}

difference() {
  linear_extrude(thickness) plate();
  if (bore_d > 0) translate([0, 0, -1]) cylinder(h = thickness + 2, d = bore_d);
  if (hole_n == 4) {
    for (x = [-1, 1], y = [-1, 1])
      translate([x * (width/2 - inset), y * (height/2 - inset), -1])
        cylinder(h = thickness + 2, d = hole_d);
  } else {
    for (i = [0:hole_n-1]) {
      a = i * 360 / max(hole_n, 1);
      translate([cos(a) * (min(width, height)/2 - inset), sin(a) * (min(width, height)/2 - inset), -1])
        cylinder(h = thickness + 2, d = hole_d);
    }
  }
}
`;
}

function layer(push, name, color) {
  push(0); push("LAYER");
  push(2); push(name);
  push(70); push(0);
  push(62); push(color);
  push(6); push("CONTINUOUS");
}

function dxfLine(push, x1, y1, x2, y2, layerName) {
  push(0); push("LINE");
  push(8); push(layerName);
  push(10); push(x1.toFixed(4));
  push(20); push(y1.toFixed(4));
  push(30); push("0.0");
  push(11); push(x2.toFixed(4));
  push(21); push(y2.toFixed(4));
  push(31); push("0.0");
}

function dxfCircle(push, x, y, r, layerName) {
  push(0); push("CIRCLE");
  push(8); push(layerName);
  push(10); push(x.toFixed(4));
  push(20); push(y.toFixed(4));
  push(30); push("0.0");
  push(40); push(r.toFixed(4));
}

function dxfText(push, x, y, h, value, layerName) {
  push(0); push("TEXT");
  push(8); push(layerName);
  push(10); push(x.toFixed(4));
  push(20); push(y.toFixed(4));
  push(30); push("0.0");
  push(40); push(h.toFixed(2));
  push(1); push(value);
}
