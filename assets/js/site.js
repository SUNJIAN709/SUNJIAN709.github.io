import { applyI18n, getLang } from "./i18n.js";

const page = document.body.dataset.page;

function ready(fn) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
  else fn();
}

ready(() => {
  applyI18n(getLang());

  const toggle = document.querySelector("[data-nav-toggle]");
  const nav = document.querySelector("[data-nav]");
  toggle?.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(open));
  });

  document.querySelector("[data-lang-toggle]")?.addEventListener("click", () => {
    applyI18n(getLang() === "en" ? "zh" : "en");
  });

  document.querySelectorAll("[data-nav] a").forEach((link) => {
    const href = link.getAttribute("href") || "";
    if (
      (page === "home" && (href === "index.html" || href === "./" || href === "/")) ||
      href === `${page}.html` ||
      (page === "studio" && href.includes("studio.html"))
    ) {
      link.setAttribute("aria-current", "page");
    }
  });

  const year = document.querySelector("[data-year]");
  if (year) year.textContent = String(new Date().getFullYear());
});
