export const STRINGS = {
  en: {
    skip: "Skip to content",
    navProduct: "Product",
    navStudio: "Workbench",
    navDocs: "Docs",
    navPricing: "Pricing",
    navAbout: "About",
    navCta: "Open Workbench",
    lang: "中文",
    footerTag: "Early-stage AI-for-CAD. Public Preview.",
    footerContact: "Contact",
    footerLegal: "Legal",
    privacy: "Privacy",
    terms: "Terms",
    github: "GitHub",
  },
  zh: {
    skip: "跳到正文",
    navProduct: "产品",
    navStudio: "工作台",
    navDocs: "文档",
    navPricing: "定价",
    navAbout: "关于",
    navCta: "打开工作台",
    lang: "EN",
    footerTag: "早期 AI CAD 项目，公开预览阶段。",
    footerContact: "联系",
    footerLegal: "法律信息",
    privacy: "隐私政策",
    terms: "服务条款",
    github: "GitHub",
  },
};

export function getLang() {
  const saved = localStorage.getItem("suhui-lang");
  if (saved === "zh" || saved === "en") return saved;
  return "en";
}

export function setLang(lang) {
  localStorage.setItem("suhui-lang", lang);
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
}

export function applyI18n(lang = getLang()) {
  setLang(lang);
  const dict = STRINGS[lang] || STRINGS.en;
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    const key = node.getAttribute("data-i18n");
    if (dict[key]) node.textContent = dict[key];
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    const key = node.getAttribute("data-i18n-placeholder");
    if (dict[key]) node.setAttribute("placeholder", dict[key]);
  });
  document.querySelectorAll("[data-lang-block]").forEach((node) => {
    node.hidden = node.getAttribute("data-lang-block") !== lang;
  });
}
