// ------------------------------
// Pokemon Team Builder (No Frameworks)
// Uses fetch() + PokeAPI
// Includes caching to reduce API calls
// ------------------------------

const API_BASE = "https://pokeapi.co/api/v2/pokemon/";

const els = {
  input: document.getElementById("pokemonInput"),
  findBtn: document.getElementById("findBtn"),
  addBtn: document.getElementById("addBtn"),
  clearBtn: document.getElementById("clearBtn"),
  status: document.getElementById("status"),
  img: document.getElementById("pokemonImage"),
  audio: document.getElementById("pokemonSound"),
  team: document.getElementById("team"),
  move1: document.getElementById("move1"),
  move2: document.getElementById("move2"),
  move3: document.getElementById("move3"),
  move4: document.getElementById("move4"),
};

let currentPokemon = null;

// In-memory cache (fast)
const memoryCache = new Map();

// localStorage cache (persists on refresh)
const LS_KEY = "pokeCache_v1";

// Load localStorage cache into an object
function readLocalCache() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeLocalCache(cacheObj) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(cacheObj));
  } catch {
    // ignore storage errors
  }
}

function setStatus(msg) {
  els.status.textContent = msg || "";
}

function normalizeInput(value) {
  return String(value || "").trim().toLowerCase();
}

function clearPreview() {
  els.img.removeAttribute("src");
  els.audio.removeAttribute("src");
  els.audio.load();
  [els.move1, els.move2, els.move3, els.move4].forEach(sel => (sel.innerHTML = ""));
  els.addBtn.disabled = true;
  currentPokemon = null;
}

function buildOption(text) {
  const opt = document.createElement("option");
  opt.value = text;
  opt.textContent = text;
  return opt;
}

function populateMoveSelect(selectEl, moveNames) {
  selectEl.innerHTML = "";
  if (moveNames.length === 0) {
    selectEl.appendChild(buildOption("no-moves-found"));
    return;
  }
  for (const name of moveNames) {
    selectEl.appendChild(buildOption(name));
  }
}

// pick up to N moves to keep the dropdown usable
function getMoveNames(pokemonData, max = 60) {
  const names = (pokemonData.moves || []).map(m => m?.move?.name).filter(Boolean);
  // Keep stable ordering from API but limit size
  return names.slice(0, max);
}

function getPokemonImage(pokemonData) {
  // Prefer front_default. Fallback to other sprite locations if missing.
  const s = pokemonData.sprites || {};
  return (
    s.front_default ||
    s.other?.["official-artwork"]?.front_default ||
    s.other?.home?.front_default ||
    ""
  );
}

function getPokemonCry(pokemonData) {
  // Newer PokeAPI includes cries.latest
  const cries = pokemonData.cries || {};
  return cries.latest || cries.legacy || "";
}

function renderPokemon(pokemonData) {
  const name = pokemonData.name || "unknown";
  setStatus(`Loaded: ${name}`);

  const imageUrl = getPokemonImage(pokemonData);
  if (imageUrl) {
    els.img.src = imageUrl;
    els.img.alt = name;
  } else {
    els.img.removeAttribute("src");
    els.img.alt = "No image available";
  }

  const cryUrl = getPokemonCry(pokemonData);
  if (cryUrl) {
    els.audio.src = cryUrl;
    els.audio.load();
  } else {
    els.audio.removeAttribute("src");
    els.audio.load();
  }

  const moveNames = getMoveNames(pokemonData, 60);

  populateMoveSelect(els.move1, moveNames);
  populateMoveSelect(els.move2, moveNames);
  populateMoveSelect(els.move3, moveNames);
  populateMoveSelect(els.move4, moveNames);

  els.addBtn.disabled = false;
}

async function fetchPokemon(nameOrId) {
  const key = normalizeInput(nameOrId);
  if (!key) return null;

  // 1) memory cache
  if (memoryCache.has(key)) return memoryCache.get(key);

  // 2) localStorage cache
  const localCache = readLocalCache();
  if (localCache[key]) {
    memoryCache.set(key, localCache[key]);
    return localCache[key];
  }

  // 3) network
  const url = API_BASE + encodeURIComponent(key);
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error("Pokemon not found");
  }

  const data = await res.json();

  // store in caches
  memoryCache.set(key, data);
  localCache[key] = data;
  writeLocalCache(localCache);

  return data;
}

async function findPokemon() {
  const query = normalizeInput(els.input.value);

  if (!query) {
    setStatus("Please enter a Pokemon name or ID.");
    clearPreview();
    return;
  }

  setStatus("Loading...");
  els.findBtn.disabled = true;
  els.addBtn.disabled = true;

  try {
    const data = await fetchPokemon(query);
    currentPokemon = data;
    renderPokemon(data);
  } catch (err) {
    setStatus("Could not find that Pokemon. Try a name like 'snorlax' or an ID like '143'.");
    clearPreview();
  } finally {
    els.findBtn.disabled = false;
  }
}

function addToTeam() {
  if (!currentPokemon) {
    setStatus("Find a Pokemon first.");
    return;
  }

  const chosenMoves = [
    els.move1.value,
    els.move2.value,
    els.move3.value,
    els.move4.value,
  ];

  const wrapper = document.createElement("div");
  wrapper.className = "teamItem";

  const img = document.createElement("img");
  img.className = "teamSprite";
  img.src = getPokemonImage(currentPokemon) || "";
  img.alt = currentPokemon.name || "pokemon";

  const info = document.createElement("div");

  const title = document.createElement("p");
  title.className = "teamName";
  title.textContent = (currentPokemon.name || "unknown").toLowerCase();

  const ul = document.createElement("ul");
  ul.className = "teamMoves";
  for (const m of chosenMoves) {
    const li = document.createElement("li");
    li.textContent = m;
    ul.appendChild(li);
  }

  info.appendChild(title);
  info.appendChild(ul);

  wrapper.appendChild(img);
  wrapper.appendChild(info);

  els.team.appendChild(wrapper);
  setStatus(`Added ${currentPokemon.name} to team.`);
}

function clearTeam() {
  els.team.innerHTML = "";
  setStatus("Team cleared.");
}

// Wire up events
els.findBtn.addEventListener("click", findPokemon);
els.addBtn.addEventListener("click", addToTeam);
els.clearBtn.addEventListener("click", clearTeam);

// Nice UX: press Enter in the input to search
els.input.addEventListener("keydown", (e) => {
  if (e.key === "Enter") findPokemon();
});

// Initial state
clearPreview();
setStatus("Enter a Pokemon name or ID, then click Find.");