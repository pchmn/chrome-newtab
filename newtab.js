const STORAGE_KEY = "helium_newtab_shortcuts_v1";

/* ============================================================
   Helpers
   ============================================================ */
function loadShortcuts() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch (e) {
    /* fallback */
  }
  return [];
}

function saveShortcuts(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function getInitial(name) {
  if (!name) return "?";
  return name.trim().charAt(0).toUpperCase();
}

function getFaviconCandidates(url) {
  const candidates = [];
  try {
    const u = new URL(url);

    if (
      typeof chrome !== "undefined" &&
      chrome.runtime &&
      chrome.runtime.getURL
    ) {
      const extUrl = new URL(chrome.runtime.getURL("/_favicon/"));
      extUrl.searchParams.set("pageUrl", url);
      extUrl.searchParams.set("size", "64");
      candidates.push(extUrl.toString());
    }

    candidates.push(
      `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=64`,
    );
  } catch (e) {
    /* invalid url */
  }

  return candidates;
}

/* ============================================================
   Render
   ============================================================ */
let shortcuts = loadShortcuts();

const grid = document.getElementById("shortcuts");

function closeAllMenus(except) {
  document.querySelectorAll(".kebab-menu").forEach((m) => {
    if (m !== except) m.classList.add("hidden");
  });
}

document.addEventListener("click", () => closeAllMenus());

let filterQuery = "";
let dragSrcIndex = null;

function clearDropIndicators() {
  document
    .querySelectorAll(".shortcut.drop-before, .shortcut.drop-after")
    .forEach((el) => el.classList.remove("drop-before", "drop-after"));
}

function shortcutMatches(s, q) {
  if (!q) return true;
  const ql = q.toLowerCase();
  return s.name.toLowerCase().includes(ql) || s.url.toLowerCase().includes(ql);
}

function render() {
  grid.innerHTML = "";

  const visible = shortcuts
    .map((s, idx) => ({ s, idx }))
    .filter(({ s }) => shortcutMatches(s, filterQuery));

  visible.forEach(({ s, idx }, visIdx) => {
    const a = document.createElement("a");
    a.className = "shortcut";
    if (filterQuery && visIdx === 0) a.classList.add("first-match");
    a.href = s.url;

    // Icône : favicon avec fallback sur initiale
    const icon = document.createElement("div");
    icon.className = "icon";

    const candidates = getFaviconCandidates(s.url);
    if (candidates.length > 0) {
      const img = document.createElement("img");
      let attempt = 0;
      const tryNext = () => {
        if (attempt >= candidates.length) {
          // Tous les fallbacks ont échoué : afficher l'initiale
          img.remove();
          icon.textContent = getInitial(s.name);
          return;
        }
        img.src = candidates[attempt++];
      };
      img.alt = "";
      img.onerror = tryNext;
      icon.appendChild(img);
      tryNext();
    } else {
      icon.textContent = getInitial(s.name);
    }

    const name = document.createElement("span");
    name.className = "name";
    name.textContent = s.name;

    a.appendChild(icon);
    a.appendChild(name);

    // Menu kebab
    const kebab = document.createElement("button");
    kebab.className = "kebab-btn";
    kebab.type = "button";
    kebab.textContent = "⋮";
    kebab.title = "Options";

    const menu = document.createElement("div");
    menu.className = "kebab-menu hidden";

    const editItem = document.createElement("button");
    editItem.type = "button";
    editItem.className = "kebab-item";
    editItem.textContent = "Modifier";
    editItem.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeAllMenus();
      openModal(idx);
    });

    const delItem = document.createElement("button");
    delItem.type = "button";
    delItem.className = "kebab-item delete";
    delItem.textContent = "Supprimer";
    delItem.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeAllMenus();
      if (confirm(`Supprimer "${s.name}" ?`)) {
        shortcuts.splice(idx, 1);
        saveShortcuts(shortcuts);
        render();
      }
    });

    menu.appendChild(editItem);
    menu.appendChild(delItem);

    kebab.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const wasOpen = !menu.classList.contains("hidden");
      closeAllMenus();
      if (!wasOpen) menu.classList.remove("hidden");
    });

    a.appendChild(kebab);
    a.appendChild(menu);

    // Drag & drop reorder (désactivé pendant le filtrage)
    if (!filterQuery) {
      a.draggable = true;

      a.addEventListener("dragstart", (e) => {
        dragSrcIndex = idx;
        a.classList.add("dragging");
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(idx));
        closeAllMenus();
      });

      a.addEventListener("dragend", () => {
        a.classList.remove("dragging");
        clearDropIndicators();
        dragSrcIndex = null;
      });

      a.addEventListener("dragover", (e) => {
        if (dragSrcIndex === null || dragSrcIndex === idx) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        const rect = a.getBoundingClientRect();
        const before = e.clientX - rect.left < rect.width / 2;
        a.classList.toggle("drop-before", before);
        a.classList.toggle("drop-after", !before);
      });

      a.addEventListener("dragleave", () => {
        a.classList.remove("drop-before", "drop-after");
      });

      a.addEventListener("drop", (e) => {
        e.preventDefault();
        if (dragSrcIndex === null || dragSrcIndex === idx) return;
        const rect = a.getBoundingClientRect();
        const before = e.clientX - rect.left < rect.width / 2;
        let target = idx + (before ? 0 : 1);
        const [moved] = shortcuts.splice(dragSrcIndex, 1);
        if (dragSrcIndex < target) target -= 1;
        shortcuts.splice(target, 0, moved);
        saveShortcuts(shortcuts);
        render();
      });
    }

    grid.appendChild(a);
  });

  // Tuile "Ajouter" — masquée pendant le filtrage
  if (!filterQuery) {
    const addTile = document.createElement("button");
    addTile.type = "button";
    addTile.className = "shortcut add-new";
    addTile.innerHTML =
      '<div class="icon">+</div><span class="name">Ajouter</span>';
    addTile.addEventListener("click", () => openModal(null));
    grid.appendChild(addTile);
  }
}

/* ============================================================
   Modal
   ============================================================ */
const modal = document.getElementById("modal");
const modalTitle = document.getElementById("modal-title");
const inputName = document.getElementById("modal-name");
const inputUrl = document.getElementById("modal-url");
let editIndex = null;

function openModal(idx) {
  editIndex = idx;
  if (idx === null || idx === undefined) {
    modalTitle.textContent = "Ajouter un raccourci";
    inputName.value = "";
    inputUrl.value = "";
  } else {
    const s = shortcuts[idx];
    modalTitle.textContent = "Modifier le raccourci";
    inputName.value = s.name || "";
    inputUrl.value = s.url || "";
  }
  modal.classList.remove("hidden");
  setTimeout(() => inputName.focus(), 50);
}

function closeModal() {
  modal.classList.add("hidden");
  editIndex = null;
}

function saveModal() {
  const name = inputName.value.trim();
  let url = inputUrl.value.trim();

  if (!name || !url) {
    alert("Le nom et l'URL sont requis");
    return;
  }

  if (!/^https?:\/\//i.test(url)) url = "https://" + url;

  const entry = { name, url };

  if (editIndex === null || editIndex === undefined) {
    shortcuts.push(entry);
  } else {
    shortcuts[editIndex] = entry;
  }

  saveShortcuts(shortcuts);
  closeModal();
  render();
}

document.getElementById("modal-cancel").addEventListener("click", closeModal);
document.getElementById("modal-save").addEventListener("click", saveModal);
modal.addEventListener("click", (e) => {
  if (e.target === modal) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.classList.contains("hidden")) closeModal();
  if (
    e.key === "Enter" &&
    !modal.classList.contains("hidden") &&
    document.activeElement.tagName === "INPUT"
  )
    saveModal();
});

/* ============================================================
   Search / filter
   ============================================================ */
const searchInput = document.getElementById("search-input");

searchInput.addEventListener("input", (e) => {
  filterQuery = e.target.value.trim();
  render();
});

document.getElementById("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = searchInput.value.trim();
  if (!q) return;

  // 1) si un raccourci correspond, on l'ouvre
  const match = shortcuts.find((s) => shortcutMatches(s, q));
  if (match) {
    location.href = match.url;
    return;
  }

  // 2) sinon, fallback URL ou Google
  const isUrl = /^(https?:\/\/|[\w-]+\.[\w.-]+)/i.test(q);
  if (isUrl) {
    location.href = q.startsWith("http") ? q : "https://" + q;
  } else {
    location.href = "https://www.google.com/search?q=" + encodeURIComponent(q);
  }
});

/* ============================================================
   Time / greeting
   ============================================================ */
function updateTime() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  document.getElementById("time").textContent = `${hh}:${mm}`;

  const opts = { weekday: "long", day: "numeric", month: "long" };
  document.getElementById("date").textContent = now.toLocaleDateString(
    "fr-FR",
    opts,
  );
}

/* ============================================================
   Theme (palettes + dark/light/auto mode)
   ============================================================ */
const PALETTES = [
  { id: "slate",    primary: "#7d8db3", secondary: "#a9b3d4" },
  { id: "royal",    primary: "#5b7ec9", secondary: "#a9b9e8" },
  { id: "steel",    primary: "#8693a8", secondary: "#a8b4c4" },
  { id: "sage",     primary: "#9aaa9e", secondary: "#c0ccc4" },
  { id: "teal",     primary: "#3aa8a8", secondary: "#7ed0c8" },
  { id: "forest",   primary: "#5aa84a", secondary: "#a8d28e" },
  { id: "olive",    primary: "#a0a878", secondary: "#c4c898" },
  { id: "mustard",  primary: "#c4a83c", secondary: "#d4be78" },
  { id: "rust",     primary: "#d47a3c", secondary: "#e8a87c" },
  { id: "brown",    primary: "#8a6048", secondary: "#c4a088" },
  { id: "burgundy", primary: "#b84a6c", secondary: "#e8a0b8" },
  { id: "rose",     primary: "#c08894", secondary: "#dbaeb4" },
  { id: "purple",   primary: "#9b3a9e", secondary: "#e094c4" },
  { id: "lavender", primary: "#9e80c8", secondary: "#bea4d4" },
];

const PALETTE_KEY = "helium_newtab_palette";
const PRIMARY_KEY = "helium_newtab_primary";
const MODE_KEY = "helium_newtab_mode";
const DEFAULT_PRIMARY = "#e8a87c";

const themeToggle = document.getElementById("theme-toggle");
const themePopover = document.getElementById("theme-popover");
const palettesGrid = document.getElementById("theme-palettes");
const customInput = document.getElementById("theme-custom-input");

function applyPrimary(color) {
  document.documentElement.style.setProperty("--primary", color);
  themeToggle.style.background = color;
}

function applyMode(mode) {
  if (mode === "dark" || mode === "light") {
    document.documentElement.setAttribute("data-theme", mode);
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
}

let currentPaletteId = localStorage.getItem(PALETTE_KEY);
let currentCustom = localStorage.getItem(PRIMARY_KEY) || DEFAULT_PRIMARY;
let currentMode = localStorage.getItem(MODE_KEY) || "auto";

// Migration: if user previously picked a custom color (no palette set), keep it.
if (!currentPaletteId) {
  currentPaletteId = localStorage.getItem(PRIMARY_KEY) ? "custom" : "rust";
}

function getActivePrimary() {
  if (currentPaletteId === "custom") return currentCustom;
  const p = PALETTES.find((x) => x.id === currentPaletteId);
  return p ? p.primary : DEFAULT_PRIMARY;
}

function renderPalettes() {
  palettesGrid.innerHTML = "";
  PALETTES.forEach((p) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "palette-tile";
    tile.dataset.paletteId = p.id;
    tile.setAttribute("role", "radio");
    tile.setAttribute("aria-checked", String(p.id === currentPaletteId));
    tile.title = p.id;
    tile.innerHTML = `
      <span class="swatch swatch-primary" style="background:${p.primary}"></span>
      <span class="swatch swatch-secondary" style="background:${p.secondary}"></span>
      <span class="check">✓</span>
    `;
    tile.addEventListener("click", () => selectPalette(p.id));
    palettesGrid.appendChild(tile);
  });

  const custom = document.createElement("button");
  custom.type = "button";
  custom.className = "palette-tile custom";
  custom.dataset.paletteId = "custom";
  custom.setAttribute("role", "radio");
  custom.setAttribute("aria-checked", String(currentPaletteId === "custom"));
  custom.title = "Couleur personnalisée";
  custom.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="m2 22 1-1h3l9-9"/>
      <path d="M3 21v-3l9-9"/>
      <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3L15 6Z"/>
    </svg>
    <span class="check">✓</span>
  `;
  custom.addEventListener("click", () => {
    if (currentPaletteId === "custom") {
      customInput.click();
    } else {
      selectPalette("custom");
      customInput.click();
    }
  });
  palettesGrid.appendChild(custom);
}

function selectPalette(id) {
  currentPaletteId = id;
  localStorage.setItem(PALETTE_KEY, id);
  applyPrimary(getActivePrimary());
  renderPalettes();
}

function selectMode(mode) {
  currentMode = mode;
  localStorage.setItem(MODE_KEY, mode);
  applyMode(mode);
  document.querySelectorAll(".theme-mode").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.mode === mode));
  });
}

document.querySelectorAll(".theme-mode").forEach((btn) => {
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    selectMode(btn.dataset.mode);
  });
});

customInput.addEventListener("input", (e) => {
  currentCustom = e.target.value;
  localStorage.setItem(PRIMARY_KEY, currentCustom);
  if (currentPaletteId === "custom") applyPrimary(currentCustom);
});

function openThemePopover() {
  themePopover.classList.remove("hidden");
  themeToggle.setAttribute("aria-expanded", "true");
}

function closeThemePopover() {
  themePopover.classList.add("hidden");
  themeToggle.setAttribute("aria-expanded", "false");
}

themeToggle.addEventListener("click", (e) => {
  e.stopPropagation();
  if (themePopover.classList.contains("hidden")) openThemePopover();
  else closeThemePopover();
});

themePopover.addEventListener("click", (e) => e.stopPropagation());

document.addEventListener("click", () => {
  if (!themePopover.classList.contains("hidden")) closeThemePopover();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !themePopover.classList.contains("hidden")) {
    closeThemePopover();
  }
});

// Init
applyPrimary(getActivePrimary());
customInput.value = currentCustom;
renderPalettes();
selectMode(currentMode);

updateTime();
setInterval(updateTime, 1000 * 30);
render();
