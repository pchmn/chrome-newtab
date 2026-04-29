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
let editing = false;

const grid = document.getElementById("shortcuts");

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

    // Boutons d'édition
    const actions = document.createElement("div");
    actions.className = "actions";

    const editBtn = document.createElement("button");
    editBtn.className = "action-btn edit";
    editBtn.type = "button";
    editBtn.textContent = "✎";
    editBtn.title = "Modifier";
    editBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openModal(idx);
    });

    const delBtn = document.createElement("button");
    delBtn.className = "action-btn delete";
    delBtn.type = "button";
    delBtn.textContent = "×";
    delBtn.title = "Supprimer";
    delBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (confirm(`Supprimer "${s.name}" ?`)) {
        shortcuts.splice(idx, 1);
        saveShortcuts(shortcuts);
        render();
      }
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    a.appendChild(actions);

    // Désactiver navigation en mode édition
    a.addEventListener("click", (e) => {
      if (editing) e.preventDefault();
    });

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
   Edit toggle
   ============================================================ */
const editToggle = document.getElementById("edit-toggle");
editToggle.addEventListener("click", () => {
  editing = !editing;
  document.body.classList.toggle("editing", editing);
  editToggle.classList.toggle("active", editing);
  editToggle.textContent = editing ? "Terminer" : "Modifier";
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

updateTime();
setInterval(updateTime, 1000 * 30);
render();
