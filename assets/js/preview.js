import { defaultsFor, clampParams } from "./cad/model.js";
import { buildPart } from "./cad/geometry.js";
import { parsePrompt } from "./cad/parser.js";
import { renderBlueprint } from "./cad/draw2d.js";

function initPreview() {
  const svg = document.querySelector("#home-preview");
  if (!svg) return;
  let params = defaultsFor("faceplate");
  const prompt = document.querySelector("#home-prompt");
  const notes = document.querySelector("#home-parse-notes");

  const draw = () => {
    params = clampParams(params);
    renderBlueprint(svg, buildPart(params));
  };

  document.querySelector("#home-apply")?.addEventListener("click", () => {
    const result = parsePrompt(prompt.value, params);
    params = result.params;
    if (notes) notes.textContent = result.notes.join(" · ");
    draw();
  });

  document.querySelectorAll("[data-home-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      params = defaultsFor(btn.getAttribute("data-home-preset"));
      document.querySelectorAll("[data-home-preset]").forEach((b) => b.classList.toggle("is-active", b === btn));
      draw();
    });
  });

  draw();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initPreview);
else initPreview();
