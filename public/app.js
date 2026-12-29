const KEY="sabeer-hausa-tv-catalog-v2", FAV="sabeer-hausa-tv-favs-v1";
const starter=[
 {id:1,title:"Misalin Fim na Hausa",kind:"Hausa",image:"",video:"",description:"Misalin bayanin fim."},
 {id:2,title:"Misalin Indian Hausa",kind:"Indian Hausa",image:"",video:"",description:"Misalin bayanin fim."},
 {id:3,title:"Misalin Series",kind:"Series",image:"",video:"",description:"Misalin bayanin shiri."}
];
let movies=JSON.parse(localStorage.getItem(KEY)||"null")||JSON.parse(localStorage.getItem("sabeer-hausa-tv-catalog-v1")||"null")||starter;
let favorites=JSON.parse(localStorage.getItem(FAV)||"[]"),kind="Duka",showFav=false;
const $=s=>document.querySelector(s);
function save(){localStorage.setItem(KEY,JSON.stringify(movies));render();renderAdmin()}
function render(){
 const q=$("#search").value.toLowerCase();
 const shown=movies.filter(m=>(kind==="Duka"||m.kind===kind)&&(!showFav||favorites.includes(m.id))&&(`${m.title} ${m.description||""}`.toLowerCase().includes(q)));
 $("#count").textContent=shown.length+" abubuwa";
 $("#catalog").replaceChildren();
 if(!shown.length){const p=document.createElement("p");p.className="note";p.textContent="Ba a sami fim ba.";$("#catalog").append(p);return}
 shown.forEach(m=>{
  const card=document.createElement("article");card.className="movie";
  const poster=document.createElement("div");poster.className="poster";poster.textContent="S";
  if(m.image){poster.style.backgroundImage=`linear-gradient(#0002,#0005),url("${m.image.replaceAll('"','')}")`;poster.textContent=""}
  const info=document.createElement("div");info.className="movie-info";
  const title=document.createElement("b");title.textContent=m.title;
  const tag=document.createElement("small");tag.textContent=m.kind;
  const actions=document.createElement("div");actions.className="card-actions";
  const fav=document.createElement("button");fav.className="mini";fav.textContent=favorites.includes(m.id)?"♥ An ajiye":"♡ Ajiye";fav.onclick=e=>{e.stopPropagation();favorites=favorites.includes(m.id)?favorites.filter(x=>x!==m.id):[...favorites,m.id];localStorage.setItem(FAV,JSON.stringify(favorites));render()};
  actions.append(fav);info.append(title,tag,actions);card.append(poster,info);card.onclick=()=>play(m);$("#catalog").append(card);
 });
}
function play(m){
 $("#player").hidden=false;
$("#player").style.display="grid";
$("#playingTitle").textContent=m.title;$("#playerMessage").textContent=m.description||"";
 const v=$("#video");v.pause();v.removeAttribute("src");v.load();
 if(m.video){v.src=m.video;v.load()}else $("#playerMessage").textContent+=" Ba a saka adireshin bidiyo ba tukuna.";
}
$("#closePlayer").addEventListener("click",()=>{
  const v=$("#video");
  if(v){v.pause();v.removeAttribute("src");v.load();}
  $("#player").style.display="none";
});
$("#search").addEventListener("input",render);
document.querySelectorAll(".filters button").forEach(b=>b.onclick=()=>{kind=b.dataset.kind;showFav=false;$("#favToggle").classList.remove("active");document.querySelectorAll(".filters button").forEach(x=>x.classList.toggle("active",x===b));render()});
$("#favToggle").onclick=()=>{showFav=!showFav;$("#favToggle").classList.toggle("active",showFav);render()};
$("#addForm").onsubmit=e=>{
 e.preventDefault();const m={id:Date.now(),title:$("#movieTitle").value.trim(),kind:$("#movieKind").value,image:$("#movieImage").value.trim(),video:$("#movieVideo").value.trim(),description:$("#movieDesc").value.trim()};
 movies.unshift(m);e.target.reset();save();
};
function renderAdmin(){
 $("#adminList").replaceChildren();
 movies.forEach(m=>{
  const row=document.createElement("div");row.className="admin-row";
  const label=document.createElement("span");label.textContent=m.title+" · "+m.kind;
  const del=document.createElement("button");del.className="danger";del.textContent="Goge";del.onclick=()=>{if(confirm("A goge "+m.title+" daga wannan wayar?")){movies=movies.filter(x=>x.id!==m.id);favorites=favorites.filter(x=>x!==m.id);localStorage.setItem(FAV,JSON.stringify(favorites));save()}};
  row.append(label,del);$("#adminList").append(row);
 });
}
$("#exportBtn").onclick=()=>{const blob=new Blob([JSON.stringify({movies,favorites},null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="sabeer-hausa-tv-backup.json";a.click();URL.revokeObjectURL(a.href)};
$("#importFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!Array.isArray(data.movies))throw Error();movies=data.movies;favorites=Array.isArray(data.favorites)?data.favorites:[];localStorage.setItem(FAV,JSON.stringify(favorites));save();alert("An dawo da ajiyar bayanai a wannan wayar.")}catch{alert("Fayil ɗin ajiyar bai dace ba.")}e.target.value=""};
$("#year").textContent=new Date().getFullYear();render();renderAdmin();
let installPrompt;const installBtn=$("#installBtn");
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;installBtn.hidden=false});
installBtn.onclick=async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;installBtn.hidden=true};
if("serviceWorker" in navigator&&location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});


// Remote account/backend integration. Uses same-origin /api after deployment.
const API_ORIGIN = "";
const TOKEN_KEY = "sabeer-hausa-tv-token";
let sessionToken = localStorage.getItem(TOKEN_KEY) || "";
async function api(path, options={}) {
 const headers={"Content-Type":"application/json",...(options.headers||{})};
 if(sessionToken) headers.Authorization="Bearer "+sessionToken;
 const response=await fetch(API_ORIGIN+"/api"+path,{...options,headers});
 const data=await response.json().catch(()=>({error:"A samu matsalar amsa daga sabar."}));
 if(!response.ok) throw new Error(data.error||"An samu kuskure.");
 return data;
}
function showAuthMessage(message){const node=$("#authMessage");if(node)node.textContent=message}
function setSession(token,user){
 sessionToken=token;localStorage.setItem(TOKEN_KEY,token);
 $("#authForms").hidden=true;$("#signedIn").hidden=false;
 $("#accountSummary").textContent="An shiga a matsayin: "+user.email+" ("+user.role+")";
 $("#remoteAdmin").hidden=user.role!=="admin";
 showAuthMessage("An shiga asusu cikin nasara.");
}
function clearSession(){
 sessionToken="";localStorage.removeItem(TOKEN_KEY);
 $("#authForms").hidden=false;$("#signedIn").hidden=true;$("#remoteAdmin").hidden=true;
 $("#remoteUsers").replaceChildren();showAuthMessage("An fita daga asusu.");
}
async function checkApi(){
 try{const health=await fetch(API_ORIGIN+"/api/health");if(!health.ok)throw Error();$("#apiStatus").textContent="An haɗa sabar";$("#apiStatus").classList.add("online")}
 catch{$("#apiStatus").textContent="Ba a haɗa sabar ba tukuna"}
}
$("#registerForm")?.addEventListener("submit",async e=>{
 e.preventDefault();showAuthMessage("Ana ƙoƙarin yin rajista...");
 try{const result=await api("/auth/register",{method:"POST",body:JSON.stringify({email:$("#regEmail").value,password:$("#regPassword").value})});setSession(result.token,result.user)}
 catch(err){showAuthMessage(err.message)}
});
$("#loginForm")?.addEventListener("submit",async e=>{
 e.preventDefault();showAuthMessage("Ana shiga...");
 try{const result=await api("/auth/login",{method:"POST",body:JSON.stringify({email:$("#loginEmail").value,password:$("#loginPassword").value})});setSession(result.token,result.user)}
 catch(err){showAuthMessage(err.message)}
});
$("#logoutBtn")?.addEventListener("click",clearSession);
$("#loadUsers")?.addEventListener("click",async()=>{
 const box=$("#remoteUsers");box.textContent="Ana ɗauko bayanan...";
 try{
  const users=await api("/admin/users");box.replaceChildren();
  if(!users.length){box.textContent="Babu masu amfani tukuna.";return}
  users.forEach(user=>{
   const row=document.createElement("div");row.className="admin-row";
   const info=document.createElement("span");info.textContent=user.email+" · "+(user.premium_until?"Premium har "+new Date(user.premium_until).toLocaleDateString("ha-NG"):"Ba Premium");
   const actions=document.createElement("div");actions.className="user-actions";
   const grant=document.createElement("button");grant.className="mini";grant.textContent="Ba wata 1";
   grant.onclick=async()=>{try{await api("/admin/users/"+user.id+"/premium",{method:"POST",body:JSON.stringify({months:1})});showAuthMessage("An ba "+user.email+" Premium na wata 1.");$("#loadUsers").click()}catch(err){showAuthMessage(err.message)}};
   const revoke=document.createElement("button");revoke.className="danger";revoke.textContent="Cire Premium";
   revoke.onclick=async()=>{try{await api("/admin/users/"+user.id+"/premium",{method:"DELETE"});showAuthMessage("An cire Premium.");$("#loadUsers").click()}catch(err){showAuthMessage(err.message)}};
   actions.append(grant,revoke);row.append(info,actions);box.append(row);
  });
 }catch(err){box.textContent=err.message}
});
async function restoreSession(){
 if(!sessionToken)return;
 try{const me=await api("/me");setSession(sessionToken,me.user)}
 catch{clearSession()}
}
checkApi();restoreSession();


// Shared online movie catalogue: loads records stored in the backend database.
function makeOnlineCard(movie){
 const card=document.createElement("article");card.className="movie";
 const poster=document.createElement("div");poster.className="poster";poster.textContent="S";
 if(movie.poster_url){poster.style.backgroundImage=`linear-gradient(#0002,#0005),url("${movie.poster_url.replaceAll('"','')}")`;poster.textContent=""}
 const info=document.createElement("div");info.className="movie-info";
 const title=document.createElement("b");title.textContent=movie.title;
 const tag=document.createElement("small");tag.textContent=movie.category+(movie.premium_only?" · Premium":"");
 info.append(title,tag);card.append(poster,info);
 card.onclick=async()=>{
  try{
   const detail=await api("/movies/"+movie.id);
   play({title:detail.title,description:detail.description,video:detail.video_url});
  }catch(err){alert(err.message)}
 };
 return card;
}
async function loadOnlineMovies(){
 const box=$("#onlineCatalog");if(!box)return;
 box.replaceChildren();const loading=document.createElement("p");loading.className="note";loading.textContent="Ana ɗauko fina-finai...";box.append(loading);
 try{
  const response=await fetch(API_ORIGIN+"/api/movies");
  if(!response.ok)throw Error("Ba a iya samun jerin fina-finai ba.");
  const moviesOnline=await response.json();box.replaceChildren();
  if(!moviesOnline.length){const p=document.createElement("p");p.className="note";p.textContent="Ba a saka fim a database na intanet tukuna.";box.append(p);return}
  moviesOnline.forEach(m=>box.append(makeOnlineCard(m)));
 }catch(err){box.replaceChildren();const p=document.createElement("p");p.className="note";p.textContent="Ba a haɗa backend ba tukuna. "+err.message;box.append(p)}
}
$("#refreshOnline")?.addEventListener("click",loadOnlineMovies);
$("#remoteMovieForm")?.addEventListener("submit",async e=>{
 e.preventDefault();showAuthMessage("Ana ajiye fim a database...");
 try{
  await api("/admin/movies",{method:"POST",body:JSON.stringify({
   title:$("#remoteTitle").value.trim(),category:$("#remoteCategory").value,
   posterUrl:$("#remotePoster").value.trim(),videoUrl:$("#remoteVideo").value.trim(),
   description:$("#remoteDescription").value.trim(),premiumOnly:$("#remotePremium").checked
  })});
  e.target.reset();showAuthMessage("An saka fim a database na intanet.");loadOnlineMovies();
 }catch(err){showAuthMessage(err.message)}
});
loadOnlineMovies();

// Stage 6: remote admin movie management and basic usage summary.
async function loadAdminSummary(){
 const box=$("#adminSummary");if(!box||$("#remoteAdmin").hidden)return;
 try{const x=await api("/admin/summary");box.textContent=`Masu amfani: ${x.users} · Premium masu aiki: ${x.premium} · Fina-finai: ${x.movies}`}
 catch(e){box.textContent=e.message}
}
async function loadRemoteAdminMovies(){
 const box=$("#remoteMovieList");if(!box)return;
 box.textContent="Ana ɗauko fina-finai...";
 try{
  const items=await api("/admin/movies");box.replaceChildren();
  if(!items.length){box.textContent="Babu fim a database tukuna.";return}
  items.forEach(m=>{
   const row=document.createElement("div");row.className="admin-row";
   const label=document.createElement("span");label.textContent=`${m.title} · ${m.category}${m.premium_only?" · Premium":""}`;
   const del=document.createElement("button");del.className="danger";del.textContent="Goge daga intanet";
   del.onclick=async()=>{if(!confirm(`A goge ${m.title} daga database na intanet?`))return;
    try{await api("/admin/movies/"+m.id,{method:"DELETE"});showAuthMessage("An goge fim daga intanet.");loadRemoteAdminMovies();loadOnlineMovies();loadAdminSummary()}
    catch(e){showAuthMessage(e.message)}
   };
   row.append(label,del);box.append(row);
  });
 }catch(e){box.textContent=e.message}
}
$("#loadRemoteMovies")?.addEventListener("click",loadRemoteAdminMovies);
$("#loadUsers")?.addEventListener("click",()=>{loadAdminSummary();loadRemoteAdminMovies()});
const previousSetSession=setSession;
setSession=function(token,user){previousSetSession(token,user);if(user.role==="admin"){loadAdminSummary();loadRemoteAdminMovies()}};
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./Sw.js")
      .catch(error => console.error("Service Worker:", error));
  });
}