import { MATERIALS, PRESETS, clampParams, defaultsFor } from "./cad/model.js";
import { buildPart, fmt } from "./cad/geometry.js";
import { parsePrompt } from "./cad/parser.js";
import { renderBlueprint } from "./cad/draw2d.js";
import { createViewer } from "./cad/draw3d.js";
import { downloadText, exportDxf, exportScad, exportSvg } from "./cad/export.js";

const FIELDS = [
  ["width", "Width / OD", 12, 400, 0.5],
  ["height", "Height", 12, 400, 0.5],
  ["thickness", "Thickness", 1, 40, 0.5],
  ["boreDiameter", "Bore diameter", 0, 200, 0.5],
  ["holeCount", "Hole count", 0, 16, 1],
  ["holeDiameter", "Hole diameter", 1, 40, 0.1],
  ["cornerFillet", "Corner fillet", 0, 40, 0.5],
];

const state = {
  params: defaultsFor("faceplate"),
  part: null,
};

function $(sel) {
  return document.querySelector(sel);
}

function initStudio() {
  const presetRow = $("#preset-row");
  Object.values(PRESETS).forEach((preset) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.dataset.preset = preset.id;
    btn.textContent = preset.name;
    btn.addEventListener("click", () => {
      state.params = defaultsFor(preset.id);
      $("#parse-notes").textContent = `${preset.name} defaults loaded.`;
      syncControls();
      rebuild();
    });
    presetRow.appendChild(btn);
  });

  const material = $("#material");
  Object.values(MATERIALS).forEach((m) => {
    const opt = document.createElement("option");
    opt.value = m.id;
    opt.textContent = m.name;
    material.appendChild(opt);
  });

  const fields = $("#param-fields");
  FIELDS.forEach(([key, label, min, max, step]) => {
    const wrap = document.createElement("div");
    wrap.className = "field";
    wrap.innerHTML = `
      <label for="num-${key}">${label}</label>
      <div class="field-row">
        <input id="rng-${key}" type="range" min="${min}" max="${max}" step="${step}">
        <input id="num-${key}" type="number" min="${min}" max="${max}" step="${step}">
      </div>`;
    fields.appendChild(wrap);
    wrap.querySelectorAll("input").forEach((input) => {
      input.addEventListener("input", () => {
        state.params[key] = Number(input.value);
        state.params = clampParams(state.params);
        syncControls();
        rebuild();
      });
    });
  });

  material.addEventListener("change", () => {
    state.params.material = material.value;
    rebuild();
  });

  $("#apply-prompt").addEventListener("click", applyPrompt);
  $("#prompt").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) applyPrompt();
  });

  $("#export-dxf").addEventListener("click", () => downloadText(`${slug()}.dxf`, exportDxf(state.part), "application/dxf"));
  $("#export-svg").addEventListener("click", () => downloadText(`${slug()}.svg`, exportSvg(state.part), "image/svg+xml"));
  $("#export-scad").addEventListener("click", () => downloadText(`${slug()}.scad`, exportScad(state.part), "application/x-openscad"));

  const viewer = createViewer($("#view3d"));
  window.addEventListener("resize", () => viewer.draw());
  state.viewer = viewer;

  syncControls();
  rebuild();
}

function applyPrompt() {
  const result = parsePrompt($("#prompt").value, state.params);
  state.params = result.params;
  $("#parse-notes").textContent = result.notes.join(" · ");
  syncControls();
  rebuild();
}

function syncControls() {
  document.querySelectorAll("#preset-row .chip").forEach((chip) => {
    chip.classList.toggle("is-active", chip.dataset.preset === state.params.preset);
  });
  FIELDS.forEach(([key]) => {
    const rng = $(`#rng-${key}`);
    const num = $(`#num-${key}`);
    if (rng) rng.value = state.params[key];
    if (num) num.value = state.params[key];
  });
  $("#material").value = state.params.material;
  const circular = state.params.preset === "coupler" || state.params.preset === "gear";
  $("#rng-height").disabled = circular;
  $("#num-height").disabled = circular;
}

function rebuild() {
  state.params = clampParams(state.params);
  state.part = buildPart(state.params);
  renderBlueprint($("#view2d"), state.part);
  state.viewer.setPart(state.part);
  renderSummary(state.part);
}

function renderSummary(part) {
  const p = part.params;
  $("#param-summary").innerHTML = `
    <div><strong>${PRESETS[p.preset].name}</strong></div>
    <div>${fmt(p.width)} × ${fmt(p.height)} × ${fmt(p.thickness)} mm</div>
    <div>Bore Ø${fmt(p.boreDiameter)} · ${p.holeCount} × Ø${fmt(p.holeDiameter)}</div>
    <div>Fillet R${fmt(p.cornerFillet)} · ${part.material.name}</div>
    <div>Est. mass ${part.massG.toFixed(1)} g</div>`;
  $("#dfm-list").innerHTML = part.dfm.map((c) =>
    `<div class="${c.ok ? "ok" : "bad"}">${c.ok ? "PASS" : "CHECK"} · ${c.name}: ${c.detail}</div>`
  ).join("");
  $("#bom-table").innerHTML = `<table><thead><tr><th>Item</th><th>Spec</th><th>Qty</th></tr></thead><tbody>${
    part.bom.map((r) => `<tr><td>${r.item}</td><td>${r.spec}</td><td>${r.qty}</td></tr>`).join("")
  }</tbody></table>`;
}

function slug() {
  const p = state.params;
  return `suhui-${p.preset}-${fmt(p.width)}x${fmt(p.height)}`;
}

if (document.body.dataset.page === "studio") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initStudio);
  else initStudio();
}

export { initStudio, parsePrompt, buildPart };
