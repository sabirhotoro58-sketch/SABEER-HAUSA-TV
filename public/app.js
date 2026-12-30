
const API = "/api";
const TOKEN_KEY = "sabeer_hausa_token";
const FAV_KEY = "sabeer_hausa_favorites";
const MOVIE_KEY = "sabeer_hausa_local_movies";
const THEME_KEY = "sabeer_hausa_theme";
const DOWNLOAD_KEY = "sabeer_hausa_downloads";

const $ = selector => document.querySelector(selector);

let currentUser = null;
let onlineMovies = [];
let localMovies = JSON.parse(localStorage.getItem(MOVIE_KEY) || "[]");
let favorites = JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
let downloadedMovies = JSON.parse(localStorage.getItem(DOWNLOAD_KEY) || "[]");
let currentKind = "All";
let showFavorites = false;

/* API CONNECTION */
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

/* GREEN, YELLOW & WHITE THEME */
function setupTheme() {
  const account = $("#account");
  if (!account) return;

  let style = $("#sabeer-theme-style");

  if (!style) {
    style = document.createElement("style");
    style.id = "sabeer-theme-style";
    document.head.appendChild(style);
  }

  style.textContent = `
    body:not(.dark-mode) {
      background:#ffffff !important;
      color:#17452b !important;
    }

    body:not(.dark-mode) .top,
    body:not(.dark-mode) .bottom-nav {
      background:#ffffff !important;
      border-color:#159447 !important;
    }

    body:not(.dark-mode) .brand,
    body:not(.dark-mode) .brand b,
    body:not(.dark-mode) h1,
    body:not(.dark-mode) h2,
    body:not(.dark-mode) h3,
    body:not(.dark-mode) p {
      color:#17452b;
    }

    body:not(.dark-mode) .brand small,
    body:not(.dark-mode) .note,
    body:not(.dark-mode) footer {
      color:#557260 !important;
    }

    body:not(.dark-mode) .logo,
    body:not(.dark-mode) .primary,
    body:not(.dark-mode) .filters button.active {
      background:#159447 !important;
      color:#ffffff !important;
      border-color:#159447 !important;
    }

    body:not(.dark-mode) .outline {
      color:#159447 !important;
      border-color:#159447 !important;
      background:#ffffff !important;
    }

    body:not(.dark-mode) .bottom-nav a {
      color:#557260 !important;
    }

    body:not(.dark-mode) .bottom-nav a.active {
      color:#159447 !important;
    }

    body:not(.dark-mode) .movie,
    body:not(.dark-mode) .account-panel,
    body:not(.dark-mode) .auth-grid form,
    body:not(.dark-mode) .admin details,
    body:not(.dark-mode) .player-inner,
    body:not(.dark-mode) #remoteAdmin,
    body:not(.dark-mode) #adminSetup,
    body:not(.dark-mode) .admin-item,
    body:not(.dark-mode) .download-card {
      background:#ffffff !important;
      color:#17452b !important;
      border-color:#d6a900 !important;
    }

    body:not(.dark-mode) input,
    body:not(.dark-mode) select,
    body:not(.dark-mode) textarea {
      background:#ffffff !important;
      color:#17452b !important;
      border-color:#159447 !important;
    }

    body:not(.dark-mode) .premium,
    body:not(.dark-mode) .download-note {
      background:#f3faef !important;
      color:#17452b !important;
      border-color:#d6a900 !important;
    }

    body:not(.dark-mode) .eyebrow {
      color:#d6a900 !important;
    }

    body:not(.dark-mode) .movie-info b {
      color:#17452b !important;
    }

    body:not(.dark-mode) #themeToggle {
      background:#159447 !important;
      color:#ffffff !important;
      border:2px solid #d6a900 !important;
    }

    body.dark-mode {
      background:#102b1c !important;
      color:#ffffff !important;
    }

    body.dark-mode .top,
    body.dark-mode .bottom-nav {
      background:#102b1c !important;
      border-color:#e6bd32 !important;
    }

    body.dark-mode .brand,
    body.dark-mode .brand b,
    body.dark-mode h1,
    body.dark-mode h2,
    body.dark-mode h3,
    body.dark-mode p {
      color:#ffffff;
    }

    body.dark-mode .brand small,
    body.dark-mode .note,
    body.dark-mode footer {
      color:#c5d8c9 !important;
    }

    body.dark-mode .logo,
    body.dark-mode .primary,
    body.dark-mode .filters button.active {
      background:#e6bd32 !important;
      color:#102b1c !important;
      border-color:#e6bd32 !important;
    }

    body.dark-mode .outline {
      color:#e6bd32 !important;
      border-color:#e6bd32 !important;
      background:#102b1c !important;
    }

    body.dark-mode .bottom-nav a {
      color:#c5d8c9 !important;
    }

    body.dark-mode .bottom-nav a.active {
      color:#e6bd32 !important;
    }

    body.dark-mode .movie,
    body.dark-mode .account-panel,
    body.dark-mode .auth-grid form,
    body.dark-mode .admin details,
    body.dark-mode .player-inner,
    body.dark-mode #remoteAdmin,
    body.dark-mode #adminSetup,
    body.dark-mode .admin-item,
    body.dark-mode .download-card {
      background:#183b28 !important;
      color:#ffffff !important;
      border-color:#e6bd32 !important;
    }

    body.dark-mode input,
    body.dark-mode select,
    body.dark-mode textarea {
      background:#102b1c !important;
      color:#ffffff !important;
      border-color:#e6bd32 !important;
    }

    body.dark-mode .premium,
    body.dark-mode .download-note {
      background:#183b28 !important;
      color:#ffffff !important;
      border-color:#e6bd32 !important;
    }

    body.dark-mode .eyebrow {
      color:#e6bd32 !important;
    }

    body.dark-mode .movie-info b {
      color:#ffffff !important;
    }

    body.dark-mode #themeToggle {
      background:#e6bd32 !important;
      color:#102b1c !important;
      border:2px solid #ffffff !important;
    }

    #themeToggle {
      display:block;
      width:100%;
      margin:15px 0;
      padding:15px;
      border-radius:12px;
      font-size:15px;
      font-weight:800;
      cursor:pointer;
    }

    .movie-actions,
    .download-actions {
      display:flex;
      flex-wrap:wrap;
      gap:8px;
      padding:10px;
    }

    .movie-actions button,
    .download-actions button {
      flex:1;
      min-width:100px;
    }

    .download-card {
      border:1px solid;
      border-radius:12px;
      padding:14px;
      margin-bottom:12px;
    }

    /* SEARCH PAGE: HIDE RESULTS UNTIL SEARCH */
    body.search-page-empty #movieSection,
    body.search-page-empty #onlineSection {
      display:none !important;
    }
  `;

  let button = $("#themeToggle");

  if (!button) {
    button = document.createElement("button");
    button.id = "themeToggle";
    button.type = "button";
    account.insertBefore(button, account.children[1] || null);
  }

  function applyTheme() {
    const dark = localStorage.getItem(THEME_KEY) === "dark";

    document.body.classList.toggle("dark-mode", dark);

    button.textContent = dark
      ? "☀️ Switch to Light Mode"
      : "🌙 Switch to Dark Mode";
  }

  button.onclick = () => {
    const dark = document.body.classList.contains("dark-mode");
    localStorage.setItem(THEME_KEY, dark ? "light" : "dark");
    applyTheme();
  };

  applyTheme();
}

/* SEARCH PAGE VISIBILITY */
function setupSearchPage() {
  const searchPage = $("#searchPage");
  const searchInput = $("#search");

  if (!searchPage || !searchInput) return;

  function updateSearchPage() {
    const isSearchPage =
      !searchPage.hidden &&
      !searchPage.classList.contains("page-hidden");

    const hasSearch = searchInput.value.trim().length > 0;

    document.body.classList.toggle(
      "search-page-active",
      isSearchPage
    );

    document.body.classList.toggle(
      "search-page-empty",
      isSearchPage && !hasSearch
    );
  }

  searchInput.addEventListener("input", updateSearchPage);

  updateSearchPage();

  const observer = new MutationObserver(updateSearchPage);

  observer.observe(searchPage, {
    attributes: true,
    attributeFilter: ["class", "hidden"]
  });

  const main = $("#mainContent");

  if (main) {
    observer.observe(main, {
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "hidden"]
    });
  }
}

/* LOCAL STORAGE */
function saveLocalMovies() {
  localStorage.setItem(MOVIE_KEY, JSON.stringify(localMovies));
}

function saveFavorites() {
  localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
}

function saveDownloads() {
  localStorage.setItem(DOWNLOAD_KEY, JSON.stringify(downloadedMovies));
}

/* MOVIE PLAYER */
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

/* DOWNLOAD MOVIE */
async function downloadMovie(movie) {
  if (!movie || !movie.video) {
    alert("Movie video is not available.");
    return;
  }

  const exists = downloadedMovies.some(
    item => String(item.id) === String(movie.id)
  );

  if (exists) {
    alert("This movie is already in your downloads list.");
    return;
  }

  try {
    const response = await fetch(movie.video);

    if (!response.ok) {
      throw new Error("Download failed.");
    }

    const blob = await response.blob();

    if (!blob.type.startsWith("video/")) {
      throw new Error("The link did not return a video file.");
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      (movie.title || "movie").replace(/[^a-z0-9-_]/gi, "_") +
      ".mp4";

    document.body.append(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 60000);

    downloadedMovies.push({
      id: movie.id,
      title: movie.title,
      category: movie.category || movie.kind || "Movie",
      video: movie.video,
      description: movie.description || ""
    });

    saveDownloads();
    renderDownloads();

    alert("Download started. Check your phone's Downloads folder.");

  } catch (error) {
    alert("Unable to download this video. The video server may block downloads.");
  }
}

/* DOWNLOADS PAGE */
function renderDownloads() {
  const box = $("#downloadsList");
  if (!box) return;

  box.innerHTML = "";

  if (!downloadedMovies.length) {
    const empty = document.createElement("div");
    empty.className = "download-note";

    const heading = document.createElement("h3");
    heading.textContent = "No downloads yet";

    const paragraph = document.createElement("p");
    paragraph.textContent = "Your downloaded movies will appear here.";

    empty.append(heading, paragraph);
    box.append(empty);
    return;
  }

  downloadedMovies.forEach(movie => {
    const card = document.createElement("div");
    card.className = "download-card";

    const title = document.createElement("h3");
    title.textContent = movie.title;

    const category = document.createElement("p");
    category.textContent = movie.category || "Movie";

    const status = document.createElement("p");
    status.textContent = "Saved in your downloads list.";

    const actions = document.createElement("div");
    actions.className = "download-actions";

    const open = document.createElement("button");
    open.className = "primary";
    open.textContent = "Open Movie";

    open.onclick = () => {
      play({
        title: movie.title,
        video: movie.video,
        description: movie.description || ""
      });
    };

    const remove = document.createElement("button");
    remove.className = "outline";
    remove.textContent = "Remove";

    remove.onclick = () => {
      downloadedMovies = downloadedMovies.filter(
        item => String(item.id) !== String(movie.id)
      );

      saveDownloads();
      renderDownloads();
    };

    actions.append(open, remove);
    card.append(title, category, status, actions);
    box.append(card);
  });
}

/* ONLINE MOVIE CARD */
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
  access.style.color = isPremium ? "#d6a900" : "#159447";

  const actions = document.createElement("div");
  actions.className = "movie-actions";

  const watch = document.createElement("button");
  watch.className = "primary";
  watch.textContent = "Watch";

  const download = document.createElement("button");
  download.className = "outline";
  download.textContent = "Download";

  watch.onclick = async event => {
    event.stopPropagation();

    try {
      const detail = await api("/movies/" + movie.id);

      play({
        title: detail.title,
        description: detail.description,
        video: detail.video_url
      });
    } catch (error) {
      if (isPremium) {
        alert("This movie is for Premium members only. Please contact the administrator.");
      } else {
        alert(error.message);
      }
    }
  };

  download.onclick = async event => {
    event.stopPropagation();

    try {
      const detail = await api("/movies/" + movie.id);

      await downloadMovie({
        id: movie.id,
        title: detail.title,
        category: movie.category,
        description: detail.description,
        video: detail.video_url
      });
    } catch (error) {
      if (isPremium) {
        alert("This movie is for Premium members only. Please contact the administrator.");
      } else {
        alert(error.message);
      }
    }
  };

  actions.append(watch, download);
  info.append(title, category, access);
  card.append(poster, info, actions);

  return card;
}

/* LOCAL MOVIE CARD */
function makeLocalCard(movie) {
  const card = document.createElement("article");
  card.className = "movie";

  const poster = document.createElement("div");
  poster.className = "poster";
  poster.textContent = "S";

  if (movie.image) {
    poster.style.backgroundImage = `url("${movie.image.replaceAll('"','')}")`;
    poster.textContent = "";
  }

  const info = document.createElement("div");
  info.className = "movie-info";

  const title = document.createElement("b");
  title.textContent = movie.title;

  const category = document.createElement("small");
  category.textContent = movie.kind || "Movie";

  const actions = document.createElement("div");
  actions.className = "movie-actions";

  const watch = document.createElement("button");
  watch.className = "primary";
  watch.textContent = "Watch";

  watch.onclick = event => {
    event.stopPropagation();

    play({
      title: movie.title,
      description: movie.description,
      video: movie.video
    });
  };

  const download = document.createElement("button");
  download.className = "outline";
  download.textContent = "Download";

  download.onclick = event => {
    event.stopPropagation();

    downloadMovie({
      id: movie.id,
      title: movie.title,
      category: movie.kind,
      description: movie.description,
      video: movie.video
    });
  };

  actions.append(watch, download);
  info.append(title, category);
  card.append(poster, info, actions);

  return card;
}

/* RENDER LOCAL MOVIES */
function renderMovies() {
  const catalog = $("#catalog");
  if (!catalog) return;

  catalog.innerHTML = "";

  const search = ($("#search")?.value || "").trim().toLowerCase();

  const filtered = localMovies.filter(movie => {
    const matchesSearch =
      (movie.title || "").toLowerCase().includes(search);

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

/* RENDER ONLINE MOVIES */
function renderOnlineMovies() {
  const catalog = $("#onlineCatalog");
  if (!catalog) return;

  catalog.innerHTML = "";

  const search = ($("#search")?.value || "").trim().toLowerCase();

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
    empty.textContent = search
      ? "No movies found. Try another movie name."
      : "No movies available yet.";

    catalog.append(empty);
  }
}

/* LOAD ONLINE MOVIES */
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
      body: JSON.stringify({ email, password, secret })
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

/* ACCOUNT */
function showAccount(user) {
  currentUser = user;

  $("#authForms").hidden = true;
  $("#signedIn").hidden = false;

  $("#accountSummary").textContent =
    "Logged in as: " + user.email +
    " | Account: " +
    (user.role === "admin" ? "Administrator" : "User");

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

/* REGISTER */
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

/* LOGIN */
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

/* LOGOUT */
async function logoutUser() {
  localStorage.removeItem(TOKEN_KEY);
  showLoggedOut();
  message("You have logged out.");
}

/* ADMIN DASHBOARD */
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

/* ADMIN USERS */
async function loadAdminUsers() {
  if (!currentUser || currentUser.role !== "admin") return;

  const box = $("#remoteUsers");
  if (!box) return;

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

/* ADMIN MOVIES */
async function loadAdminMovies() {
  if (!currentUser || currentUser.role !== "admin") return;

  const box = $("#remoteMovieList");
  if (!box) return;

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

/* ADD ONLINE MOVIE */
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

/* ADD LOCAL MOVIE */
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
  setupLocalAdmin();

  $("#addForm").reset();
}

/* FILTERS AND SEARCH */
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

/* PLAYER CLOSE */
function setupPlayer() {
  $("#closePlayer")?.addEventListener("click", () => {
    const video = $("#video");

    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }

    $("#player").hidden = true;
  });
}

/* LOCAL ADMIN */
function setupLocalAdmin() {
  $("#addForm")?.removeEventListener("submit", addLocalMovie);
  $("#addForm")?.addEventListener("submit", addLocalMovie);

  const list = $("#adminList");
  if (!list) return;

  list.replaceChildren();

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
    list.append(item);
  });
}

/* BACKUP */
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

/* INSTALL APP */
function setupInstall() {
  let installPrompt = null;

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;

    if ($("#installBtn")) {
      $("#installBtn").hidden = false;
    }
  });

  $("#installBtn")?.addEventListener("click", async () => {
    if (!installPrompt) return;

    installPrompt.prompt();
    await installPrompt.userChoice;

    installPrompt = null;
    $("#installBtn").hidden = true;
  });
}

/* START APP */
function startApp() {
  if ($("#year")) {
    $("#year").textContent = new Date().getFullYear();
  }

  setupTheme();
  setupSearchPage();

  $("#adminSetupForm")?.addEventListener("submit", createAdmin);
  $("#registerForm")?.addEventListener("submit", registerUser);
  $("#loginForm")?.addEventListener("submit", loginUser);
  $("#logoutBtn")?.addEventListener("click", logoutUser);

  $("#remoteMovieForm")?.addEventListener("submit", addOnlineMovie);
  $("#loadUsers")?.addEventListener("click", loadAdminUsers);
  $("#loadRemoteMovies")?.addEventListener("click", loadAdminMovies);
  $("#refreshOnline")?.addEventListener("click", loadOnlineMovies);
  $("#refreshDownloads")?.addEventListener("click", renderDownloads);

  setupFilters();
  setupPlayer();
  setupLocalAdmin();
  setupBackup();
  setupInstall();

  renderMovies();
  renderDownloads();
  loadOnlineMovies();
  checkSession();

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  api("/health")
    .then(() => {
      if ($("#apiStatus")) {
        $("#apiStatus").textContent = "Server connected";
      }
    })
    .catch(() => {
      if ($("#apiStatus")) {
        $("#apiStatus").textContent = "Server unavailable";
      }
    });
}

startApp();
