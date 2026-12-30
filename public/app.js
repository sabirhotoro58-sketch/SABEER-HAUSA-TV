
"use strict";

/* SABEER HAUSA TV - APP.JS */

const API = "/api";
const TOKEN_KEY = "sabeer_hausa_token";
const FAV_KEY = "sabeer_hausa_favorites";
const MOVIE_KEY = "sabeer_hausa_local_movies";
const THEME_KEY = "sabeer_hausa_theme";
const DOWNLOAD_KEY = "sabeer_hausa_downloads";

const $ = selector => document.querySelector(selector);

function readStorage(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

let currentUser = null;
let onlineMovies = [];
let localMovies = readStorage(MOVIE_KEY, []);
let favorites = readStorage(FAV_KEY, []);
let downloadedMovies = readStorage(DOWNLOAD_KEY, []);
if (!Array.isArray(localMovies)) localMovies = [];
if (!Array.isArray(favorites)) favorites = [];
if (!Array.isArray(downloadedMovies)) downloadedMovies = [];

let currentKind = "All";
let showFavorites = false;

/* FILMS CAROUSEL */
let films = [];
let currentFilmIndex = 0;
let filmStartX = 0;
let filmDragging = false;
let editingFilmId = null;

async function loadFilms() {
  try {
    const data = await api("/films");
    films = Array.isArray(data) ? data : (Array.isArray(data.films) ? data.films : []);
    currentFilmIndex = films.length ? Math.min(currentFilmIndex, films.length - 1) : 0;
    renderFilms();
    renderAdminFilms();
  } catch {
    const empty = $("#filmsEmpty");
    if (empty) empty.textContent = "Unable to load posters. Please refresh.";
  }
}

function setupFilmsCarousel() {
  const section = document.querySelector(".films-section");
  if (!section) return;

  let heading = section.querySelector("h2");
  section.replaceChildren();
  if (!heading) {
    heading = document.createElement("h2");
    heading.textContent = "FILMS 🎥";
  }
  section.append(heading);

  const carousel = document.createElement("div");
  carousel.id = "filmsCarousel";
  carousel.className = "films-carousel";

  const previous = document.createElement("button");
  previous.type = "button";
  previous.id = "filmPrev";
  previous.className = "film-arrow";
  previous.textContent = "‹";
  previous.setAttribute("aria-label", "Previous poster");

  const stage = document.createElement("div");
  stage.id = "filmStage";
  stage.className = "film-stage";

  const image = document.createElement("img");
  image.id = "filmCarouselImage";
  image.alt = "Film poster";
  image.draggable = false;

  const title = document.createElement("div");
  title.id = "filmCarouselTitle";
  title.className = "film-name";

  const empty = document.createElement("p");
  empty.id = "filmsEmpty";
  empty.className = "note";
  empty.textContent = "No posters added yet.";
  stage.append(image, title, empty);

  const next = document.createElement("button");
  next.type = "button";
  next.id = "filmNext";
  next.className = "film-arrow";
  next.textContent = "›";
  next.setAttribute("aria-label", "Next poster");

  carousel.append(previous, stage, next);
  const dots = document.createElement("div");
  dots.id = "filmDots";
  dots.className = "film-dots";
  section.append(carousel, dots);

  if (!$("#films-carousel-style")) {
    const style = document.createElement("style");
    style.id = "films-carousel-style";
    style.textContent = `
      .films-carousel{display:flex;align-items:center;justify-content:center;gap:8px;width:100%}
      .film-stage{position:relative;width:min(75vw,340px);height:420px;max-height:65vh;overflow:hidden;border-radius:15px;background:#183b28;display:flex;align-items:center;justify-content:center;touch-action:pan-y}
      .film-stage img{width:100%;height:100%;object-fit:contain;display:block;user-select:none}
      .film-name{position:absolute;bottom:0;left:0;right:0;padding:12px;color:white;text-align:center;background:linear-gradient(transparent,#000d);font-weight:bold}
      .film-arrow{width:36px;height:45px;border:0;border-radius:9px;background:#159447;color:white;font-size:28px;cursor:pointer}
      .film-arrow:disabled{opacity:.4;cursor:not-allowed}
      .film-dots{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin:12px 0}
      .film-dot{width:10px;height:10px;padding:0;border:0;border-radius:50%;background:#999;cursor:pointer}
      .film-dot.active{background:#159447;transform:scale(1.3)}
      .film-admin-item{padding:12px;border:1px solid #d6a900;border-radius:10px;margin:10px 0}
      .film-admin-item button{margin:5px}
      #adminFilmForm input{display:block;width:100%;box-sizing:border-box;margin:8px 0;padding:12px}
      @media(max-width:400px){.film-stage{height:350px}}
    `;
    document.head.append(style);
  }

  previous.addEventListener("click", () => moveFilm(-1));
  next.addEventListener("click", () => moveFilm(1));
  stage.addEventListener("touchstart", e => { filmStartX = e.touches[0].clientX; }, { passive:true });
  stage.addEventListener("touchend", e => {
    const difference = e.changedTouches[0].clientX - filmStartX;
    if (Math.abs(difference) > 45) moveFilm(difference < 0 ? 1 : -1);
  }, { passive:true });
  stage.addEventListener("mousedown", e => { filmStartX = e.clientX; filmDragging = true; });
  window.addEventListener("mouseup", e => {
    if (!filmDragging) return;
    filmDragging = false;
    const difference = e.clientX - filmStartX;
    if (Math.abs(difference) > 45) moveFilm(difference < 0 ? 1 : -1);
  });
  renderFilms();
}

function moveFilm(direction) {
  if (!films.length) return;
  currentFilmIndex = (currentFilmIndex + direction + films.length) % films.length;
  renderFilms();
}

function renderFilms() {
  const image = $("#filmCarouselImage");
  const title = $("#filmCarouselTitle");
  const empty = $("#filmsEmpty");
  const dots = $("#filmDots");
  const previous = $("#filmPrev");
  const next = $("#filmNext");
  if (!image || !dots) return;
  dots.replaceChildren();

  if (!films.length) {
    image.hidden = true;
    title.hidden = true;
    empty.hidden = false;
    if (previous) previous.disabled = true;
    if (next) next.disabled = true;
    return;
  }

  const film = films[currentFilmIndex];
  if (!film) return;
  image.hidden = false;
  title.hidden = false;
  empty.hidden = true;
  image.src = film.image_url;
  image.alt = film.title || "Film poster";
  title.textContent = film.title || "";
  if (previous) previous.disabled = films.length < 2;
  if (next) next.disabled = films.length < 2;

  films.forEach((item, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "film-dot" + (index === currentFilmIndex ? " active" : "");
    dot.setAttribute("aria-label", "Show poster " + (index + 1));
    dot.addEventListener("click", () => { currentFilmIndex = index; renderFilms(); });
    dots.append(dot);
  });
}

/* ADMIN FILMS */
function setupAdminFilms() {
  const admin = $("#remoteAdmin");
  if (!admin || $("#adminFilmForm")) return;

  const heading = document.createElement("h3");
  heading.textContent = "Manage FILMS Posters";
  const form = document.createElement("form");
  form.id = "adminFilmForm";

  const title = document.createElement("input");
  title.id = "filmTitle";
  title.placeholder = "Poster title";
  title.required = true;
  title.maxLength = 150;

  const url = document.createElement("input");
  url.id = "filmImageUrl";
  url.type = "url";
  url.placeholder = "Public image URL";
  url.required = true;

  const position = document.createElement("input");
  position.id = "filmPosition";
  position.type = "number";
  position.min = "0";
  position.value = "0";
  position.placeholder = "Position";

  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary";
  save.textContent = "Save Poster";

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.id = "cancelFilmEdit";
  cancel.className = "outline";
  cancel.textContent = "Cancel Edit";
  cancel.hidden = true;

  const status = document.createElement("p");
  status.id = "filmAdminMessage";
  status.className = "note";
  const list = document.createElement("div");
  list.id = "adminFilmList";

  form.append(title, url, position, save, cancel);
  admin.append(heading, form, status, list);
  form.addEventListener("submit", saveAdminFilm);
  cancel.addEventListener("click", resetFilmForm);
  loadFilms();
}

function resetFilmForm() {
  const form = $("#adminFilmForm");
  const position = $("#filmPosition");
  const cancel = $("#cancelFilmEdit");
  const submit = $("#adminFilmForm button[type='submit']");
  if (form) form.reset();
  if (position) position.value = "0";
  if (cancel) cancel.hidden = true;
  if (submit) submit.textContent = "Save Poster";
  editingFilmId = null;
}

async function saveAdminFilm(event) {
  event.preventDefault();
  if (!currentUser || currentUser.role !== "admin") {
    alert("Administrator access required.");
    return;
  }

  const title = $("#filmTitle").value.trim();
  const imageUrl = $("#filmImageUrl").value.trim();
  const position = Number($("#filmPosition").value || 0);
  const status = $("#filmAdminMessage");
  let validUrl = false;

  try {
    const parsed = new URL(imageUrl);
    validUrl = parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch { validUrl = false; }

  if (!title || !validUrl || !Number.isFinite(position) || position < 0) {
    status.textContent = "Enter a title, valid public image URL and valid position.";
    return;
  }

  const submit = $("#adminFilmForm button[type='submit']");
  if (submit) submit.disabled = true;

  try {
    const payload = { title, imageUrl, position };
    if (editingFilmId !== null) {
      await api("/admin/films/" + editingFilmId, { method:"PUT", body:JSON.stringify(payload) });
      status.textContent = "Poster updated successfully.";
    } else {
      await api("/admin/films", { method:"POST", body:JSON.stringify(payload) });
      status.textContent = "Poster added successfully.";
    }
    resetFilmForm();
    await loadFilms();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    if (submit) submit.disabled = false;
  }
}

function renderAdminFilms() {
  const list = $("#adminFilmList");
  if (!list) return;
  list.replaceChildren();
  if (!films.length) { list.textContent = "No posters added yet."; return; }

  films.forEach(film => {
    const item = document.createElement("div");
    item.className = "film-admin-item";
    const name = document.createElement("p");
    name.textContent = film.title || "Untitled poster";

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "outline";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => {
      editingFilmId = film.id;
      $("#filmTitle").value = film.title || "";
      $("#filmImageUrl").value = film.image_url || "";
      $("#filmPosition").value = film.position || 0;
      $("#cancelFilmEdit").hidden = false;
      $("#adminFilmForm button[type='submit']").textContent = "Update Poster";
      $("#filmAdminMessage").textContent = "Editing: " + (film.title || "");
    });

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "danger";
    remove.textContent = "Delete";
    remove.addEventListener("click", async () => {
      if (!confirm("Delete this poster?")) return;
      try {
        await api("/admin/films/" + film.id, { method:"DELETE" });
        if (String(editingFilmId) === String(film.id)) resetFilmForm();
        await loadFilms();
      } catch (error) { alert(error.message); }
    });
    item.append(name, edit, remove);
    list.append(item);
  });
}

/* API CONNECTION */
async function api(path, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers = {
    "Content-Type":"application/json",
    ...(token ? { Authorization:"Bearer " + token } : {}),
    ...(options.headers || {})
  };
  const response = await fetch(API + path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || data.message || "Request failed.");
  return data;
}

function message(text) {
  const el = $("#authMessage");
  if (el) el.textContent = text;
}

/* FORGOT PASSWORD AND RESET PASSWORD */
function setupPasswordRecovery() {
  const authForms = $("#authForms");
  if (!authForms) return;

  let recovery = $("#passwordRecovery");
  if (!recovery) {
    recovery = document.createElement("section");
    recovery.id = "passwordRecovery";
    recovery.style.marginTop = "15px";
    authForms.insertAdjacentElement("afterend", recovery);
  }

  let forgotButton = $("#forgotPasswordBtn");
  if (!forgotButton) {
    forgotButton = document.createElement("button");
    forgotButton.id = "forgotPasswordBtn";
    forgotButton.type = "button";
    forgotButton.className = "outline";
    forgotButton.textContent = "Forgot Password?";
    authForms.append(forgotButton);
  }

  let forgotPanel = $("#forgotPasswordPanel");
  if (!forgotPanel) {
    forgotPanel = document.createElement("div");
    forgotPanel.id = "forgotPasswordPanel";
    forgotPanel.hidden = true;

    const heading = document.createElement("h3");
    heading.textContent = "Forgot Password";
    const description = document.createElement("p");
    description.textContent = "Enter your registered email address. We will send you a password reset link.";
    const form = document.createElement("form");
    form.id = "forgotPasswordForm";

    const email = document.createElement("input");
    email.type = "email";
    email.id = "forgotPasswordEmail";
    email.placeholder = "Your registered email";
    email.required = true;
    email.autocomplete = "email";

    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "primary";
    submit.textContent = "Send Reset Link";

    const back = document.createElement("button");
    back.type = "button";
    back.className = "outline";
    back.textContent = "Back to Login";

    const status = document.createElement("p");
    status.id = "forgotPasswordMessage";
    status.className = "note";

    form.append(email, submit);
    forgotPanel.append(heading, description, form, status, back);
    recovery.append(forgotPanel);

    back.addEventListener("click", () => {
      forgotPanel.hidden = true;
      authForms.hidden = false;
      message("");
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const address = email.value.trim();
      if (!address) {
        status.textContent = "Enter your email address.";
        return;
      }
      submit.disabled = true;
      status.textContent = "Sending reset link...";
      try {
        const result = await api("/auth/forgot-password", {
          method:"POST",
          body:JSON.stringify({ email:address })
        });
        status.textContent = result.message || "If this email is registered, a password reset link will be sent.";
        form.reset();
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
  }

  let resetPanel = $("#resetPasswordPanel");
  if (!resetPanel) {
    resetPanel = document.createElement("div");
    resetPanel.id = "resetPasswordPanel";
    resetPanel.hidden = true;

    const heading = document.createElement("h3");
    heading.textContent = "Reset Your Password";
    const form = document.createElement("form");
    form.id = "resetPasswordForm";

    const password = document.createElement("input");
    password.type = "password";
    password.id = "newPassword";
    password.placeholder = "New password";
    password.required = true;
    password.minLength = 6;
    password.autocomplete = "new-password";

    const confirmPassword = document.createElement("input");
    confirmPassword.type = "password";
    confirmPassword.id = "confirmNewPassword";
    confirmPassword.placeholder = "Confirm new password";
    confirmPassword.required = true;
    confirmPassword.minLength = 6;
    confirmPassword.autocomplete = "new-password";

    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "primary";
    submit.textContent = "Change Password";

    const back = document.createElement("button");
    back.type = "button";
    back.className = "outline";
    back.textContent = "Back to Login";

    const status = document.createElement("p");
    status.id = "resetPasswordMessage";
    status.className = "note";

    form.append(password, confirmPassword, submit);
    resetPanel.append(heading, form, status, back);
    recovery.append(resetPanel);

    back.addEventListener("click", () => {
      resetPanel.hidden = true;
      authForms.hidden = false;
      message("");
    });

    form.addEventListener("submit", async event => {
      event.preventDefault();
      const newPassword = password.value;
      const confirmation = confirmPassword.value;
      const params = new URLSearchParams(location.search);
      const token = params.get("resetToken");

      if (!token) {
        status.textContent = "Reset link is missing or invalid. Request another reset link.";
        return;
      }
      if (newPassword.length < 6) {
        status.textContent = "Password must contain at least 6 characters.";
        return;
      }
      if (newPassword !== confirmation) {
        status.textContent = "The passwords do not match.";
        return;
      }

      submit.disabled = true;
      status.textContent = "Changing password...";
      try {
        const result = await api("/auth/reset-password", {
          method:"POST",
          body:JSON.stringify({ token, password:newPassword })
        });
        form.reset();
        localStorage.removeItem(TOKEN_KEY);
        params.delete("resetToken");
        const cleanUrl = location.pathname + (params.toString() ? "?" + params.toString() : "") + location.hash;
        history.replaceState({}, "", cleanUrl);
        resetPanel.hidden = true;
        forgotPanel.hidden = true;
        authForms.hidden = false;
        status.textContent = result.message || "Password changed successfully. You can now log in.";
        message("Password changed. Please log in.");
      } catch (error) {
        status.textContent = error.message;
      } finally {
        submit.disabled = false;
      }
    });
  }

  forgotButton.addEventListener("click", () => {
    authForms.hidden = true;
    forgotPanel.hidden = false;
    resetPanel.hidden = true;
    message("");
  });

  const params = new URLSearchParams(location.search);
  if (params.get("resetToken")) {
    authForms.hidden = true;
    forgotPanel.hidden = true;
    resetPanel.hidden = false;
  }
}

/* THEME */
function setupTheme() {
  const account = $("#account");
  if (!account) return;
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
    button.textContent = dark ? "☀️ Switch to Light Mode" : "🌙 Switch to Dark Mode";
  }
  button.onclick = () => {
    const dark = document.body.classList.contains("dark-mode");
    localStorage.setItem(THEME_KEY, dark ? "light" : "dark");
    applyTheme();
  };
  applyTheme();
}

/* SEARCH PAGE */
function setupSearchPage() {
  const searchPage = $("#searchPage");
  const searchInput = $("#search");
  if (!searchPage || !searchInput) return;

  function update() {
    const active = !searchPage.hidden && !searchPage.classList.contains("page-hidden");
    const hasSearch = searchInput.value.trim().length > 0;
    document.body.classList.toggle("search-page-active", active);
    document.body.classList.toggle("search-page-empty", active && !hasSearch);
  }
  searchInput.addEventListener("input", update);
  update();
  const observer = new MutationObserver(update);
  observer.observe(searchPage, { attributes:true, attributeFilter:["class", "hidden"] });
  const main = $("#mainContent");
  if (main) observer.observe(main, { subtree:true, attributes:true, attributeFilter:["class", "hidden"] });
}

/* LOCAL STORAGE */
function saveLocalMovies() { localStorage.setItem(MOVIE_KEY, JSON.stringify(localMovies)); }
function saveFavorites() { localStorage.setItem(FAV_KEY, JSON.stringify(favorites)); }
function saveDownloads() { localStorage.setItem(DOWNLOAD_KEY, JSON.stringify(downloadedMovies)); }

/* PLAYER */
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

/* DOWNLOAD */
async function downloadMovie(movie) {
  if (!movie || !movie.video) { alert("Movie video is not available."); return; }
  if (downloadedMovies.some(item => String(item.id) === String(movie.id))) {
    alert("This movie is already in your downloads list.");
    return;
  }
  try {
    const response = await fetch(movie.video);
    if (!response.ok) throw new Error("Download failed.");
    const blob = await response.blob();
    if (!blob.type.startsWith("video/")) throw new Error("The link did not return a video file.");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = (movie.title || "movie").replace(/[^a-z0-9-_]/gi, "_") + ".mp4";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    downloadedMovies.push({
      id:movie.id, title:movie.title, category:movie.category || movie.kind || "Movie",
      video:movie.video, description:movie.description || ""
    });
    saveDownloads();
    renderDownloads();
    alert("Download started. Check your phone's Downloads folder.");
  } catch {
    alert("Unable to download this video.");
  }
}

/* DOWNLOADS PAGE */
function renderDownloads() {
  const box = $("#downloadsList");
  if (!box) return;
  box.replaceChildren();
  if (!downloadedMovies.length) {
    const empty = document.createElement("div");
    empty.className = "download-note";
    empty.textContent = "No downloads yet.";
    box.append(empty);
    return;
  }
  downloadedMovies.forEach(movie => {
    const card = document.createElement("div");
    card.className = "download-card";
    const title = document.createElement("h3");
    title.textContent = movie.title || "Movie";
    const category = document.createElement("p");
    category.textContent = movie.category || "Movie";
    const actions = document.createElement("div");
    actions.className = "download-actions";
    const open = document.createElement("button");
    open.className = "primary";
    open.textContent = "Open Movie";
    open.onclick = () => play(movie);
    const remove = document.createElement("button");
    remove.className = "outline";
    remove.textContent = "Remove";
    remove.onclick = () => {
      downloadedMovies = downloadedMovies.filter(item => String(item.id) !== String(movie.id));
      saveDownloads();
      renderDownloads();
    };
    actions.append(open, remove);
    card.append(title, category, actions);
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
    poster.style.backgroundImage = `linear-gradient(#0002,#0005),url("${movie.poster_url.replaceAll('"', '')}")`;
    poster.textContent = "";
  }
  const info = document.createElement("div");
  info.className = "movie-info";
  const title = document.createElement("b");
  title.textContent = movie.title || "Untitled movie";
  const category = document.createElement("small");
  category.textContent = movie.category || "Movie";
  const premium = [true, 1, "1", "true"].includes(movie.premium_only);
  const access = document.createElement("small");
  access.textContent = premium ? "★ PREMIUM" : "✓ FREE";
  access.style.display = "block";
  const actions = document.createElement("div");
  actions.className = "movie-actions";
  const watch = document.createElement("button");
  watch.className = "primary";
  watch.textContent = "Watch";
  watch.onclick = async () => {
    try {
      const detail = await api("/movies/" + movie.id);
      play({ title:detail.title, description:detail.description, video:detail.video_url });
    } catch (error) { alert(error.message); }
  };
  const download = document.createElement("button");
  download.className = "outline";
  download.textContent = "Download";
  download.onclick = async () => {
    try {
      const detail = await api("/movies/" + movie.id);
      await downloadMovie({
        id:movie.id, title:detail.title, category:movie.category,
        description:detail.description, video:detail.video_url
      });
    } catch (error) { alert(error.message); }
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
    poster.style.backgroundImage = `url("${movie.image.replaceAll('"', '')}")`;
    poster.textContent = "";
  }
  const info = document.createElement("div");
  info.className = "movie-info";
  const title = document.createElement("b");
  title.textContent = movie.title || "Untitled movie";
  const category = document.createElement("small");
  category.textContent = movie.kind || "Movie";
  const actions = document.createElement("div");
  actions.className = "movie-actions";
  const watch = document.createElement("button");
  watch.className = "primary";
  watch.textContent = "Watch";
  watch.onclick = () => play(movie);
  const download = document.createElement("button");
  download.className = "outline";
  download.textContent = "Download";
  download.onclick = () => downloadMovie({
    id:movie.id, title:movie.title, category:movie.kind,
    description:movie.description, video:movie.video
  });
  actions.append(watch, download);
  info.append(title, category);
  card.append(poster, info, actions);
  return card;
}

/* RENDER MOVIES */
function renderMovies() {
  const catalog = $("#catalog");
  if (!catalog) return;
  catalog.replaceChildren();
  const search = ($("#search")?.value || "").trim().toLowerCase();
  const filtered = localMovies.filter(movie =>
    (movie.title || "").toLowerCase().includes(search) &&
    (currentKind === "All" || movie.kind === currentKind) &&
    (!showFavorites || favorites.includes(movie.id))
  );
  filtered.forEach(movie => catalog.append(makeLocalCard(movie)));
  if ($("#count")) $("#count").textContent = filtered.length + " movies";
}

function renderOnlineMovies() {
  const catalog = $("#onlineCatalog");
  if (!catalog) return;
  catalog.replaceChildren();
  const search = ($("#search")?.value || "").trim().toLowerCase();
  const filtered = onlineMovies.filter(movie =>
    (movie.title || "").toLowerCase().includes(search) &&
    (currentKind === "All" || movie.category === currentKind)
  );
  filtered.forEach(movie => catalog.append(makeOnlineCard(movie)));
  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.className = "note";
    empty.textContent = search ? "No movies found. Try another movie name." : "No movies available yet.";
    catalog.append(empty);
  }
}

async function loadOnlineMovies() {
  const catalog = $("#onlineCatalog");
  if (catalog) catalog.textContent = "Loading movies...";
  try {
    const data = await api("/movies");
    onlineMovies = Array.isArray(data) ? data : (Array.isArray(data.movies) ? data.movies : []);
    renderOnlineMovies();
  } catch {
    if (catalog) catalog.textContent = "Waiting for server connection...";
  }
}

/* ADMIN BOOTSTRAP */
async function createAdmin(event) {
  event.preventDefault();
  const email = $("#adminEmail").value.trim();
  const password = $("#adminPassword").value;
  const secret = $("#bootstrapSecret").value;
  const status = $("#adminSetupMessage");
  const submit = $("#adminSetupForm button[type='submit']");

  if (password.length < 12) {
    status.textContent = "Admin password must contain at least 12 characters.";
    return;
  }
  if (!email || !secret) {
    status.textContent = "Enter your email and configured setup secret.";
    return;
  }
  status.textContent = "Creating administrator account...";
  if (submit) submit.disabled = true;
  try {
    await api("/admin/bootstrap", { method:"POST", body:JSON.stringify({ email, password, secret }) });
    const result = await api("/auth/login", { method:"POST", body:JSON.stringify({ email, password }) });
    localStorage.setItem(TOKEN_KEY, result.token);
    $("#adminSetup").hidden = true;
    $("#adminSetupForm").reset();
    showAccount(result.user);
    message("Administrator account created successfully.");
  } catch (error) {
    status.textContent = error.message;
  } finally {
    if (submit) submit.disabled = false;
  }
}

/* ACCOUNT */
function showAccount(user) {
  currentUser = user;
  $("#authForms").hidden = true;
  $("#signedIn").hidden = false;
  $("#accountSummary").textContent = "Logged in as: " + user.email + " | Account: " + (user.role === "admin" ? "Administrator" : "User");
  $("#remoteAdmin").hidden = user.role !== "admin";
  if (user.role === "admin") {
    $("#adminSetup").hidden = true;
    setupAdminFilms();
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
  if (!token) { showLoggedOut(); return; }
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
    const result = await api("/auth/register", { method:"POST", body:JSON.stringify({ email, password }) });
    localStorage.setItem(TOKEN_KEY, result.token);
    showAccount(result.user);
    message("Account created successfully.");
  } catch (error) { message(error.message); }
}

/* LOGIN */
async function loginUser(event) {
  event.preventDefault();
  const email = $("#loginEmail").value.trim();
  const password = $("#loginPassword").value;
  try {
    const result = await api("/auth/login", { method:"POST", body:JSON.stringify({ email, password }) });
    localStorage.setItem(TOKEN_KEY, result.token);
    showAccount(result.user);
    message("Login successful.");
  } catch (error) { message(error.message); }
}

/* LOGOUT */
function logoutUser() {
  localStorage.removeItem(TOKEN_KEY);
  showLoggedOut();
  message("You have logged out.");
}

/* ADMIN DASHBOARD */
async function loadAdminDashboard() {
  if (!currentUser || currentUser.role !== "admin") return;
  try {
    const summary = await api("/admin/summary");
    $("#adminSummary").textContent = "Users: " + summary.users +
      " | Premium members: " + summary.premium +
      " | Movies: " + summary.movies +
      " | Active in 30 days: " + summary.active30d;
  } catch (error) { $("#adminSummary").textContent = error.message; }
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
    box.replaceChildren();
    users.forEach(user => {
      const item = document.createElement("div");
      item.className = "admin-item";
      const details = document.createElement("p");
      details.textContent = user.email + " | " + user.role + " | Premium until: " + (user.premium_until || "No Premium");
      item.append(details);
      if (user.role !== "admin") {
        const grant = document.createElement("button");
        grant.className = "mini";
        grant.textContent = "Grant 1 Month Premium";
        grant.onclick = async () => {
          try {
            await api("/admin/users/" + user.id + "/premium", { method:"POST", body:JSON.stringify({ months:1 }) });
            loadAdminUsers();
            loadAdminDashboard();
          } catch (error) { alert(error.message); }
        };
        const revoke = document.createElement("button");
        revoke.className = "danger";
        revoke.textContent = "Revoke Premium";
        revoke.onclick = async () => {
          if (!confirm("Revoke Premium access for this user?")) return;
          try {
            await api("/admin/users/" + user.id + "/premium", { method:"DELETE" });
            loadAdminUsers();
            loadAdminDashboard();
          } catch (error) { alert(error.message); }
        };
        item.append(grant, revoke);
      }
      box.append(item);
    });
    if (!users.length) box.textContent = "No users found.";
  } catch (error) { box.textContent = error.message; }
}

/* ADMIN MOVIES */
async function loadAdminMovies() {
  if (!currentUser || currentUser.role !== "admin") return;
  const box = $("#remoteMovieList");
  if (!box) return;
  box.textContent = "Loading movies...";
  try {
    const movies = await api("/admin/movies");
    box.replaceChildren();
    movies.forEach(movie => {
      const item = document.createElement("div");
      item.className = "admin-item";
      const name = document.createElement("span");
      name.textContent = movie.title + " — " + (movie.premium_only ? "PREMIUM" : "FREE");
      const remove = document.createElement("button");
      remove.className = "danger";
      remove.textContent = "Delete";
      remove.onclick = async () => {
        if (!confirm("Delete this movie?")) return;
        try {
          await api("/admin/movies/" + movie.id, { method:"DELETE" });
          loadAdminMovies();
          loadOnlineMovies();
          loadAdminDashboard();
        } catch (error) { alert(error.message); }
      };
      item.append(name, remove);
      box.append(item);
    });
    if (!movies.length) box.textContent = "No movies added yet.";
  } catch (error) { box.textContent = error.message; }
}

/* ADD ONLINE MOVIE */
async function addOnlineMovie(event) {
  event.preventDefault();
  if (!currentUser || currentUser.role !== "admin") { alert("Administrator access required."); return; }
  const movie = {
    title:$("#remoteTitle").value.trim(),
    category:$("#remoteCategory").value,
    posterUrl:$("#remotePoster").value.trim(),
    videoUrl:$("#remoteVideo").value.trim(),
    description:$("#remoteDescription").value.trim(),
    premiumOnly:$("#remotePremium").checked
  };
  try {
    await api("/admin/movies", { method:"POST", body:JSON.stringify(movie) });
    $("#remoteMovieForm").reset();
    alert("Movie added successfully.");
    loadOnlineMovies();
    loadAdminMovies();
    loadAdminDashboard();
  } catch (error) { alert(error.message); }
}

/* ADD LOCAL MOVIE */
function addLocalMovie(event) {
  event.preventDefault();
  const movie = {
    id:Date.now(),
    title:$("#movieTitle").value.trim(),
    kind:$("#movieKind").value,
    image:$("#movieImage").value.trim(),
    video:$("#movieVideo").value.trim(),
    description:$("#movieDesc").value.trim()
  };
  if (!movie.title) { alert("Enter movie title."); return; }
  localMovies.push(movie);
  saveLocalMovies();
  renderMovies();
  setupLocalAdmin();
  $("#addForm").reset();
}

/* FILTERS */
function setupFilters() {
  document.querySelectorAll("[data-kind]").forEach(button => {
    button.addEventListener("click", () => {
      currentKind = button.dataset.kind;
      document.querySelectorAll("[data-kind]").forEach(item => item.classList.toggle("active", item === button));
      renderMovies();
      renderOnlineMovies();
    });
  });
  $("#search")?.addEventListener("input", () => { renderMovies(); renderOnlineMovies(); });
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
    if (video) { video.pause(); video.removeAttribute("src"); video.load(); }
    $("#player").hidden = true;
  });
}

/* LOCAL ADMIN */
function setupLocalAdmin() {
  const form = $("#addForm");
  if (form && !form.dataset.bound) {
    form.dataset.bound = "true";
    form.addEventListener("submit", addLocalMovie);
  }
  const list = $("#adminList");
  if (!list) return;
  list.replaceChildren();
  localMovies.forEach(movie => {
    const item = document.createElement("div");
    item.className = "admin-row";
    const name = document.createElement("span");
    name.textContent = movie.title || "Untitled movie";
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
    const blob = new Blob([JSON.stringify(localMovies, null, 2)], { type:"application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sabeer-hausa-backup.json";
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  $("#importFile")?.addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const imported = JSON.parse(await file.text());
      if (!Array.isArray(imported)) throw new Error("Invalid backup file.");
      localMovies = imported;
      saveLocalMovies();
      renderMovies();
      setupLocalAdmin();
      alert("Backup restored.");
    } catch (error) {
      alert(error.message);
    } finally { event.target.value = ""; }
  });
}

/* INSTALL APP */
function setupInstall() {
  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    installPrompt = event;
    if ($("#installBtn")) $("#installBtn").hidden = false;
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
  if ($("#year")) $("#year").textContent = new Date().getFullYear();

  setupTheme();
  setupSearchPage();
  setupFilmsCarousel();
  setupPasswordRecovery();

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
  loadFilms();
  checkSession();

  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  api("/health").then(() => {
    if ($("#apiStatus")) $("#apiStatus").textContent = "Server connected";
  }).catch(() => {
    if ($("#apiStatus")) $("#apiStatus").textContent = "Server unavailable";
  });
}

startApp();
