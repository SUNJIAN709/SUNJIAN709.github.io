import { fmt } from "./geometry.js";

export function renderBlueprint(svg, part, options = {}) {
  const view = part.views[options.viewIndex || 0] || part.views[0];
  const pad = 36;
  const b = boundsOfView(view);
  const vb = {
    x: b.minX - pad,
    y: -(b.maxY + pad),
    w: b.w + pad * 2,
    h: b.h + pad * 2 + 18,
  };
  svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  svg.setAttribute("role", "img");
  svg.innerHTML = "";

  const defs = el("defs");
  defs.innerHTML = `
    <pattern id="cad-grid" width="10" height="10" patternUnits="userSpaceOnUse">
      <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#d5e0ea" stroke-width="0.3"/>
    </pattern>
    <pattern id="cad-grid-major" width="50" height="50" patternUnits="userSpaceOnUse">
      <rect width="50" height="50" fill="url(#cad-grid)"/>
      <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#b7c8d6" stroke-width="0.5"/>
    </pattern>
    <marker id="dim-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#9a3412"/>
    </marker>
  `;
  svg.appendChild(defs);

  svg.appendChild(rect(vb.x, vb.y, vb.w, vb.h, "url(#cad-grid-major)"));

  const g = el("g", { class: "blueprint-geom" });
  g.appendChild(centerlines(view, b));
  g.appendChild(pathFrom(view.outline, "outline"));
  for (const extra of view.extras || []) {
    if (extra.type === "circle") {
      g.appendChild(circle(extra.cx, extra.cy, extra.r, extra.layer));
    }
  }
  for (const hole of view.holes) {
    g.appendChild(circle(hole.cx, hole.cy, hole.r, hole.kind === "bore" ? "bore" : "hole"));
    g.appendChild(cross(hole.cx, hole.cy, Math.max(hole.r + 3, 6)));
  }
  svg.appendChild(g);

  const dims = el("g", { class: "blueprint-dims" });
  for (const d of view.dims || []) dims.appendChild(drawDim(d));
  svg.appendChild(dims);

  const title = el("g", { class: "title-block" });
  const tx = vb.x + 4;
  const ty = vb.y + vb.h - 14;
  const titleText = el("text", { x: tx, y: ty, class: "title" });
  titleText.textContent = `SUHUI  ·  ${part.params.preset.toUpperCase()}  ·  ${view.name}  ·  mm  ·  ${part.material.name}  ·  t=${fmt(part.params.thickness)}`;
  title.appendChild(titleText);
  svg.appendChild(title);
  return svg;
}

export function blueprintSvgString(part) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  renderBlueprint(svg, part);
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = `
    .outline { fill: #f7fbff; stroke: #123044; stroke-width: 0.7; }
    .hole, .bore { fill: #eef5fb; stroke: #123044; stroke-width: 0.55; }
    .hidden { fill: none; stroke: #6b7c8a; stroke-width: 0.4; stroke-dasharray: 2 1.4; }
    .center, .centerline { fill: none; stroke: #1a7a8c; stroke-width: 0.35; stroke-dasharray: 4 1.2 0.6 1.2; }
    .dim { stroke: #9a3412; stroke-width: 0.35; fill: none; }
    .dim-label, .title { font-family: "IBM Plex Mono", ui-monospace, monospace; fill: #9a3412; font-size: 3.4px; }
    .title { fill: #355066; font-size: 3.1px; }
  `;
  svg.insertBefore(style, svg.firstChild);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${svg.outerHTML}`;
}

function boundsOfView(view) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of view.outline) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  for (const d of view.dims || []) {
    if (d.type === "h") {
      minY = Math.min(minY, d.y);
      maxY = Math.max(maxY, d.y);
    }
    if (d.type === "v") {
      minX = Math.min(minX, d.x);
      maxX = Math.max(maxX, d.x);
    }
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

function centerlines(view, b) {
  const g = el("g");
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  g.appendChild(line(b.minX - 8, cy, b.maxX + 8, cy, "centerline"));
  g.appendChild(line(cx, b.minY - 8, cx, b.maxY + 8, "centerline"));
  return g;
}

function drawDim(d) {
  const g = el("g");
  if (d.type === "h") {
    g.appendChild(line(d.x1, d.y + 4, d.x1, d.y, "dim"));
    g.appendChild(line(d.x2, d.y + 4, d.x2, d.y, "dim"));
    const ln = line(d.x1, d.y, d.x2, d.y, "dim");
    ln.setAttribute("marker-start", "url(#dim-arrow)");
    ln.setAttribute("marker-end", "url(#dim-arrow)");
    g.appendChild(ln);
    g.appendChild(label((d.x1 + d.x2) / 2, d.y - 1.8, d.label, "middle"));
  } else if (d.type === "v") {
    g.appendChild(line(d.x + 4, d.y1, d.x, d.y1, "dim"));
    g.appendChild(line(d.x + 4, d.y2, d.x, d.y2, "dim"));
    const ln = line(d.x, d.y1, d.x, d.y2, "dim");
    ln.setAttribute("marker-start", "url(#dim-arrow)");
    ln.setAttribute("marker-end", "url(#dim-arrow)");
    g.appendChild(ln);
    const mid = (d.y1 + d.y2) / 2;
    const t = label(d.x - 2.4, mid, d.label, "middle");
    t.setAttribute("transform", `rotate(-90 ${d.x - 2.4} ${-mid})`);
    g.appendChild(t);
  } else if (d.type === "d") {
    const x2 = d.cx + d.r + 10;
    const y2 = d.cy + d.r + 8;
    g.appendChild(line(d.cx + d.r * 0.7, d.cy + d.r * 0.7, x2, y2, "dim"));
    g.appendChild(label(x2 + 1.2, y2, d.label));
  }
  return g;
}

function pathFrom(pts, cls) {
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${-p.y}`).join(" ") + " Z";
  return el("path", { d, class: cls });
}

function circle(cx, cy, r, cls) {
  return el("circle", { cx, cy: -cy, r, class: cls });
}

function cross(cx, cy, s) {
  const g = el("g");
  g.appendChild(line(cx - s, cy, cx + s, cy, "centerline"));
  g.appendChild(line(cx, cy - s, cx, cy + s, "centerline"));
  return g;
}

function line(x1, y1, x2, y2, cls) {
  return el("line", { x1, y1: -y1, x2, y2: -y2, class: cls });
}

function rect(x, y, w, h, fill) {
  return el("rect", { x, y, width: w, height: h, fill });
}

function label(x, yCad, content, anchor) {
  const t = el("text", { x, y: -yCad, class: "dim-label" });
  if (anchor) t.setAttribute("text-anchor", anchor);
  t.textContent = content;
  return t;
}

function el(name, attrs = {}) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}
