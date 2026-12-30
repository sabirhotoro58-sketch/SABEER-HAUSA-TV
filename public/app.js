
const API = "/api";
const TOKEN_KEY = "sabeer_hausa_token";
const FAV_KEY = "sabeer_hausa_favorites";
const MOVIE_KEY = "sabeer_hausa_local_movies";

const $ = selector => document.querySelector(selector);

let currentUser = null;
let onlineMovies = [];
let localMovies = JSON.parse(localStorage.getItem(MOVIE_KEY) || "[]");
let favorites = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
let currentKind = "All";
let showFavorites = false;

async function api(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: "Bearer " + token } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(API + path, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Request failed.");
  }

  return data;
}

function message(text) {
  const el = $("#authMessage");
  if (el) el.textContent = text;
}

function saveLocalMovies() {
  localStorage.setItem(MOVIE_KEY, JSON.stringify(localMovies));
}

function saveFavorites() {
  localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
}

function play(movie) {
  const player = $("#player");
  const video = $("#video");

  if (!player || !video) return;

  player.hidden = false;
  player.style.display = "grid";

  $("#playingTitle").textContent = movie.title || "Movie";
  $("#playerMessage").textContent = movie.description || "";

  video.pause();
  video.removeAttribute("src");
  video.load();

  if (movie.video) {
    video.src = movie.video;
    video.load();
  } else {
    $("#playerMessage").textContent += " Video is not available.";
  }
}

function makeOnlineCard(movie) {
  const card = document.createElement("article");
  card.className = "movie";

  const poster = document.createElement("div");
  poster.className = "poster";
  poster.textContent = "S";

  if (movie.poster_url) {
    poster.style.backgroundImage =
      `linear-gradient(#0002,#0005),url("${movie.poster_url.replaceAll('"','')}")`;
    poster.textContent = "";
  }

  const info = document.createElement("div");
  info.className = "movie-info";

  const title = document.createElement("b");
  title.textContent = movie.title;

  const category = document.createElement("small");
  category.textContent = movie.category || "Movie";

  const access = document.createElement("small");

  const isPremium =
    movie.premium_only === true ||
    movie.premium_only === 1 ||
    movie.premium_only === "1" ||
    movie.premium_only === "true";

  access.textContent = isPremium ? "★ PREMIUM" : "✓ FREE";
  access.style.display = "block";
  access.style.marginTop = "6px";
  access.style.fontWeight = "bold";
  access.style.color = isPremium ? "#d4af37" : "#39c878";

  info.append(title, category, access);
  card.append(poster, info);

  card.onclick = async () => {
    try {
      const detail = await api("/movies/" + movie.id);

      play({
        title: detail.title,
        description: detail.description,
        video: detail.video_url
      });
    } catch (error) {
      if (isPremium) {
        alert("PREMIUM MOVIE\n\nThis movie is for Premium members only. Please contact the administrator to activate your Premium access.");
      } else {
        alert(error.message);
      }
    }
  };

  return card;
}

function makeLocalCard(movie) {
  const card = document.createElement("article");
  card.className = "movie";

  const poster = document.createElement("div");
  poster.className = "poster";
  poster.textContent = "S";

  if (movie.image) {
    poster.style.backgroundImage =
      `url("${movie.image.replaceAll('"','')}")`;
    poster.textContent = "";
  }

  const info = document.createElement("div");
  info.className = "movie-info";

  const title = document.createElement("b");
  title.textContent = movie.title;

  const category = document.createElement("small");
  category.textContent = movie.kind || "Movie";

  info.append(title, category);
  card.append(poster, info);

  card.onclick = () => play({
    title: movie.title,
    description: movie.description,
    video: movie.video
  });

  return card;
}

function renderMovies() {
  const catalog = $("#catalog");
  if (!catalog) return;

  catalog.innerHTML = "";

  const search = ($("#search")?.value || "").toLowerCase();

  const filtered = localMovies.filter(movie => {
    const matchesSearch = movie.title.toLowerCase().includes(search);
    const matchesKind =
      currentKind === "All" || movie.kind === currentKind;
    const matchesFavorite =
      !showFavorites || favorites.includes(movie.id);

    return matchesSearch && matchesKind && matchesFavorite;
  });

  filtered.forEach(movie => catalog.append(makeLocalCard(movie)));

  if ($("#count")) {
    $("#count").textContent = filtered.length + " movies";
  }
}

function renderOnlineMovies() {
  const catalog = $("#onlineCatalog");
  if (!catalog) return;

  catalog.innerHTML = "";

  const search = ($("#search")?.value || "").toLowerCase();

  const filtered = onlineMovies.filter(movie => {
    const matchesSearch =
      (movie.title || "").toLowerCase().includes(search);

    const matchesKind =
      currentKind === "All" || movie.category === currentKind;

    return matchesSearch && matchesKind;
  });

  filtered.forEach(movie => catalog.append(makeOnlineCard(movie)));

  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "note";
    empty.textContent = "No movies found.";
    catalog.append(empty);
  }
}

async function loadOnlineMovies() {
  const catalog = $("#onlineCatalog");

  if (catalog) catalog.textContent = "Loading movies...";

  try {
    const data = await api("/movies");
    onlineMovies = Array.isArray(data) ? data : [];
    renderOnlineMovies();
  } catch (error) {
    if (catalog) {
      catalog.textContent = "Waiting for server connection...";
    }
  }
}

/* CREATE FIRST ADMIN ACCOUNT */
async function createAdmin(event) {
  event.preventDefault();

  const email = $("#adminEmail").value.trim();
  const password = $("#adminPassword").value;
  const secret = $("#bootstrapSecret").value;
  const status = $("#adminSetupMessage");
  const submitButton = $("#adminSetupForm button[type='submit']");

  if (password.length < 12) {
    status.textContent = "Admin password must contain at least 12 characters.";
    return;
  }

  status.textContent = "Creating administrator account...";

  if (submitButton) submitButton.disabled = true;

  try {
    await api("/admin/bootstrap", {
      method: "POST",
      body: JSON.stringify({
        email,
        password,
        secret
      })
    });

    status.textContent = "Admin created. Logging in...";

    const result = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });

    localStorage.setItem(TOKEN_KEY, result.token);

    $("#adminSetup").hidden = true;
    $("#adminSetupForm").reset();

    showAccount(result.user);

    message("Administrator account created successfully.");

  } catch (error) {
    status.textContent = error.message;
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
}

function showAccount(user) {
  currentUser = user;

  $("#authForms").hidden = true;
  $("#signedIn").hidden = false;

  $("#accountSummary").textContent =
    "Logged in as: " + user.email +
    " | Account: " + (user.role === "admin" ? "Administrator" : "User");

  $("#remoteAdmin").hidden = user.role !== "admin";

  if (user.role === "admin") {
    $("#adminSetup").hidden = true;
    loadAdminDashboard();
  }
}

function showLoggedOut() {
  currentUser = null;

  $("#authForms").hidden = false;
  $("#signedIn").hidden = true;
  $("#remoteAdmin").hidden = true;

  $("#accountSummary").textContent = "";
}

async function checkSession() {
  const token = localStorage.getItem(TOKEN_KEY);

  if (!token) {
    showLoggedOut();
    return;
  }

  try {
    const result = await api("/me");
    showAccount(result.user);
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    showLoggedOut();
  }
}

async function registerUser(event) {
  event.preventDefault();

  const email = $("#regEmail").value.trim();
  const password = $("#regPassword").value;

  try {
    const result = await api("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });

    localStorage.setItem(TOKEN_KEY, result.token);
    showAccount(result.user);
    message("Account created successfully.");
  } catch (error) {
    message(error.message);
  }
}

async function loginUser(event) {
  event.preventDefault();

  const email = $("#loginEmail").value.trim();
  const password = $("#loginPassword").value;

  try {
    const result = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });

    localStorage.setItem(TOKEN_KEY, result.token);
    showAccount(result.user);
    message("Login successful.");
  } catch (error) {
    message(error.message);
  }
}

async function logoutUser() {
  localStorage.removeItem(TOKEN_KEY);
  showLoggedOut();
  message("You have logged out.");
}

async function loadAdminDashboard() {
  if (!currentUser || currentUser.role !== "admin") return;

  try {
    const summary = await api("/admin/summary");

    $("#adminSummary").textContent =
      "Users: " + summary.users +
      " | Premium members: " + summary.premium +
      " | Movies: " + summary.movies +
      " | Active in 30 days: " + summary.active30d;
  } catch (error) {
    $("#adminSummary").textContent = error.message;
  }

  loadAdminUsers();
  loadAdminMovies();
}

async function loadAdminUsers() {
  if (!currentUser || currentUser.role !== "admin") return;

  const box = $("#remoteUsers");
  box.textContent = "Loading users...";

  try {
    const users = await api("/admin/users");
    box.innerHTML = "";

    users.forEach(user => {
      const item = document.createElement("div");
      item.className = "admin-item";

      const details = document.createElement("p");
      details.textContent =
        user.email + " | " + user.role +
        " | Premium until: " + (user.premium_until || "No Premium");

      item.append(details);

      if (user.role !== "admin") {
        const grant = document.createElement("button");
        grant.className = "mini";
        grant.textContent = "Grant 30 Days Premium";

        grant.onclick = async () => {
          try {
            await api("/admin/users/" + user.id + "/premium", {
              method: "POST",
              body: JSON.stringify({ months: 1 })
            });

            alert("Premium access granted.");
            loadAdminUsers();
            loadAdminDashboard();
          } catch (error) {
            alert(error.message);
          }
        };

        const revoke = document.createElement("button");
        revoke.className = "danger";
        revoke.textContent = "Revoke Premium";

        revoke.onclick = async () => {
          if (!confirm("Revoke Premium access for this user?")) return;

          try {
            await api("/admin/users/" + user.id + "/premium", {
              method: "DELETE"
            });

            alert("Premium access revoked.");
            loadAdminUsers();
            loadAdminDashboard();
          } catch (error) {
            alert(error.message);
          }
        };

        item.append(grant, revoke);
      }

      box.append(item);
    });

    if (!users.length) box.textContent = "No users found.";
  } catch (error) {
    box.textContent = error.message;
  }
}

async function loadAdminMovies() {
  if (!currentUser || currentUser.role !== "admin") return;

  const box = $("#remoteMovieList");
  box.textContent = "Loading movies...";

  try {
    const movies = await api("/admin/movies");
    box.innerHTML = "";

    movies.forEach(movie => {
      const item = document.createElement("div");
      item.className = "admin-item";

      const name = document.createElement("span");
      name.textContent =
        movie.title + " — " +
        (movie.premium_only ? "PREMIUM" : "FREE");

      const remove = document.createElement("button");
      remove.className = "danger";
      remove.textContent = "Delete";

      remove.onclick = async () => {
        if (!confirm("Delete this movie?")) return;

        try {
          await api("/admin/movies/" + movie.id, {
            method: "DELETE"
          });

          loadAdminMovies();
          loadOnlineMovies();
          loadAdminDashboard();
        } catch (error) {
          alert(error.message);
        }
      };

      item.append(name, remove);
      box.append(item);
    });

    if (!movies.length) box.textContent = "No movies added yet.";
  } catch (error) {
    box.textContent = error.message;
  }
}

async function addOnlineMovie(event) {
  event.preventDefault();

  if (!currentUser || currentUser.role !== "admin") {
    alert("Administrator access required.");
    return;
  }

  const movie = {
    title: $("#remoteTitle").value.trim(),
    category: $("#remoteCategory").value,
    posterUrl: $("#remotePoster").value.trim(),
    videoUrl: $("#remoteVideo").value.trim(),
    description: $("#remoteDescription").value.trim(),
    premiumOnly: $("#remotePremium").checked
  };

  try {
    await api("/admin/movies", {
      method: "POST",
      body: JSON.stringify(movie)
    });

    $("#remoteMovieForm").reset();
    alert("Movie added successfully.");

    loadOnlineMovies();
    loadAdminMovies();
    loadAdminDashboard();
  } catch (error) {
    alert(error.message);
  }
}

function addLocalMovie(event) {
  event.preventDefault();

  const movie = {
    id: Date.now(),
    title: $("#movieTitle").value.trim(),
    kind: $("#movieKind").value,
    image: $("#movieImage").value.trim(),
    video: $("#movieVideo").value.trim(),
    description: $("#movieDesc").value.trim()
  };

  localMovies.push(movie);
  saveLocalMovies();
  renderMovies();

  $("#addForm").reset();
}

function setupFilters() {
  document.querySelectorAll("[data-kind]").forEach(button => {
    button.addEventListener("click", () => {
      currentKind = button.dataset.kind;

      document.querySelectorAll("[data-kind]").forEach(item => {
        item.classList.toggle("active", item === button);
      });

      renderMovies();
      renderOnlineMovies();
    });
  });

  $("#search")?.addEventListener("input", () => {
    renderMovies();
    renderOnlineMovies();
  });

  $("#favToggle")?.addEventListener("click", () => {
    showFavorites = !showFavorites;
    $("#favToggle").classList.toggle("active", showFavorites);
    renderMovies();
  });
}

function setupPlayer() {
  $("#closePlayer")?.addEventListener("click", () => {
    const video = $("#video");
    video.pause();
    video.removeAttribute("src");
    video.load();
    $("#player").hidden = true;
  });
}

function setupLocalAdmin() {
  $("#addForm")?.addEventListener("submit", addLocalMovie);

  $("#adminList")?.replaceChildren();

  localMovies.forEach(movie => {
    const item = document.createElement("div");
    item.className = "admin-row";

    const name = document.createElement("span");
    name.textContent = movie.title;

    const remove = document.createElement("button");
    remove.className = "danger";
    remove.textContent = "Delete";

    remove.onclick = () => {
      localMovies = localMovies.filter(m => m.id !== movie.id);
      saveLocalMovies();
      renderMovies();
      setupLocalAdmin();
    };

    item.append(name, remove);
    $("#adminList")?.append(item);
  });
}

function setupBackup() {
  $("#exportBtn")?.addEventListener("click", () => {
    const blob = new Blob(
      [JSON.stringify(localMovies, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sabeer-hausa-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  $("#importFile")?.addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      const imported = JSON.parse(await file.text());

      if (!Array.isArray(imported)) {
        throw new Error("Invalid backup file.");
      }

      localMovies = imported;
      saveLocalMovies();
      renderMovies();
      setupLocalAdmin();
      alert("Backup restored.");
    } catch (error) {
      alert(error.message);
    }
  });
}

function setupInstall() {
  let installPrompt = null;

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    $("#installBtn").hidden = false;
  });

  $("#installBtn")?.addEventListener("click", async () => {
    if (!installPrompt) return;

    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $("#installBtn").hidden = true;
  });
}

function startApp() {
  $("#year").textContent = new Date().getFullYear();

  $("#adminSetupForm")?.addEventListener("submit", createAdmin);
  $("#registerForm")?.addEventListener("submit", registerUser);
  $("#loginForm")?.addEventListener("submit", loginUser);
  $("#logoutBtn")?.addEventListener("click", logoutUser);

  $("#remoteMovieForm")?.addEventListener("submit", addOnlineMovie);
  $("#loadUsers")?.addEventListener("click", loadAdminUsers);
  $("#loadRemoteMovies")?.addEventListener("click", loadAdminMovies);
  $("#refreshOnline")?.addEventListener("click", loadOnlineMovies);

  setupFilters();
  setupPlayer();
  setupLocalAdmin();
  setupBackup();
  setupInstall();

  renderMovies();
  loadOnlineMovies();
  checkSession();

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  api("/health")
    .then(() => {
      if ($("#apiStatus")) $("#apiStatus").textContent = "Server connected";
    })
    .catch(() => {
      if ($("#apiStatus")) $("#apiStatus").textContent = "Server unavailable";
    });
}

startApp();
