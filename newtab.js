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

function render() {
  grid.innerHTML = "";

  shortcuts.forEach((s, idx) => {
    const a = document.createElement("a");
    a.className = "shortcut";
    a.href = s.url;
    a.style.setProperty("--shortcut-color", "#1a1a1a");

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

    grid.appendChild(a);
  });

  // Tuile "Ajouter"
  const addTile = document.createElement("button");
  addTile.type = "button";
  addTile.className = "shortcut add-new";
  addTile.innerHTML =
    '<div class="icon">+</div><span class="name">Ajouter</span>';
  addTile.addEventListener("click", () => openModal(null));
  grid.appendChild(addTile);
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
   Search (Google par défaut)
   ============================================================ */
document.getElementById("search-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = document.getElementById("search-input").value.trim();
  if (!q) return;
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
   Primary color
   ============================================================ */
const PRIMARY_KEY = "helium_newtab_primary";
const themePicker = document.getElementById("theme-picker");

function applyPrimary(color) {
  document.documentElement.style.setProperty("--primary", color);
}

const savedPrimary = localStorage.getItem(PRIMARY_KEY);
if (savedPrimary) {
  applyPrimary(savedPrimary);
  themePicker.value = savedPrimary;
}

themePicker.addEventListener("input", (e) => {
  const color = e.target.value;
  applyPrimary(color);
  localStorage.setItem(PRIMARY_KEY, color);
});

updateTime();
setInterval(updateTime, 1000 * 30);
render();
