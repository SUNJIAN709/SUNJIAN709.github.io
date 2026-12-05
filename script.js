(function () {
  var root = document.documentElement;
  var search = document.getElementById("search");
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip"));
  var cards = Array.prototype.slice.call(document.querySelectorAll(".card"));
  var sections = Array.prototype.slice.call(document.querySelectorAll(".category"));
  var count = document.getElementById("count");
  var empty = document.getElementById("empty");
  var themeButton = document.getElementById("theme");
  var total = cards.length;
  var activeCat = "all";

  function systemTheme() {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function currentTheme() {
    return root.getAttribute("data-theme") || systemTheme();
  }

  function storedTheme() {
    try {
      return localStorage.getItem("theme");
    } catch (err) {
      return null;
    }
  }

  function applyTheme(theme, persist) {
    root.setAttribute("data-theme", theme);
    if (persist) {
      try {
        localStorage.setItem("theme", theme);
      } catch (err) {
        /* private mode */
      }
    }
    var toDark = theme !== "dark";
    themeButton.textContent = toDark ? "深色" : "浅色";
    themeButton.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    themeButton.setAttribute("aria-label", toDark ? "切换到深色模式" : "切换到浅色模式");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#141311" : "#f3efe4");
  }

  themeButton.addEventListener("click", function () {
    applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
  });

  var saved = storedTheme();
  applyTheme(saved === "dark" || saved === "light" ? saved : systemTheme(), false);

  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () {
    if (!storedTheme()) applyTheme(systemTheme(), false);
  });

  function applyFilter() {
    var query = search.value.trim().toLowerCase();
    var shown = 0;

    cards.forEach(function (card) {
      var hay = (card.getAttribute("data-keywords") || "") + " " + card.textContent;
      var catOk = activeCat === "all" || card.getAttribute("data-cat") === activeCat;
      var textOk = !query || hay.toLowerCase().indexOf(query) !== -1;
      var visible = catOk && textOk;
      card.hidden = !visible;
      if (visible) shown += 1;
    });

    sections.forEach(function (section) {
      section.hidden = !section.querySelector(".card:not([hidden])");
    });

    empty.hidden = shown !== 0;
    if (!query && activeCat === "all") {
      count.textContent = "共 " + total + " 个工具";
    } else {
      count.textContent = "显示 " + shown + " / " + total;
    }
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      activeCat = chip.getAttribute("data-cat");
      chips.forEach(function (item) {
        var on = item === chip;
        item.classList.toggle("is-on", on);
        item.setAttribute("aria-pressed", on ? "true" : "false");
      });
      applyFilter();
    });
  });

  search.addEventListener("input", applyFilter);

  document.addEventListener("keydown", function (event) {
    var tag = (event.target.tagName || "").toLowerCase();
    if (event.key === "/" && tag !== "input" && tag !== "textarea") {
      event.preventDefault();
      search.focus();
    } else if (event.key === "Escape" && document.activeElement === search) {
      if (search.value) {
        search.value = "";
        applyFilter();
      } else {
        search.blur();
      }
    }
  });
})();
