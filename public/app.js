const KEY="sabeer-hausa-tv-catalog-v2", FAV="sabeer-hausa-tv-favs-v1";

const starter=[
 {id:1,title:"Hausa Films",kind:"Hausa",image:"",video:"",description:"Sample film description."},
 {id:2,title:"Indian Hausa",kind:"Indian Hausa",image:"",video:"",description:"Sample film description."},
 {id:3,title:"Hausa Series",kind:"Series",image:"",video:"",description:"Sample series description."}
];

let movies=JSON.parse(localStorage.getItem(KEY)||"null")||JSON.parse(localStorage.getItem("sabeer-hausa-tv-catalog-v1")||"null")||starter;
let favorites=JSON.parse(localStorage.getItem(FAV)||"[]"),kind="All",showFav=false;
const $=s=>document.querySelector(s);

function save(){localStorage.setItem(KEY,JSON.stringify(movies));render();renderAdmin()}

function render(){
 const q=$("#search").value.toLowerCase();
 const shown=movies.filter(m=>(kind==="All"||m.kind===kind)&&(!showFav||favorites.includes(m.id))&&(`${m.title} ${m.description||""}`.toLowerCase().includes(q)));
 $("#count").textContent=shown.length+" items";
 $("#catalog").replaceChildren();

 if(!shown.length){
  const p=document.createElement("p");
  p.className="note";
  p.textContent="No films found.";
  $("#catalog").append(p);
  return;
 }

 shown.forEach(m=>{
  const card=document.createElement("article");card.className="movie";
  const poster=document.createElement("div");poster.className="poster";poster.textContent="S";
  if(m.image){poster.style.backgroundImage=`linear-gradient(#0002,#0005),url("${m.image.replaceAll('"','')}")`;poster.textContent=""}
  const info=document.createElement("div");info.className="movie-info";
  const title=document.createElement("b");title.textContent=m.title;
  const tag=document.createElement("small");tag.textContent=m.kind;
  const actions=document.createElement("div");actions.className="card-actions";
  const fav=document.createElement("button");fav.className="mini";
  fav.textContent=favorites.includes(m.id)?"♥ Saved":"♡ Save";
  fav.onclick=e=>{
   e.stopPropagation();
   favorites=favorites.includes(m.id)?favorites.filter(x=>x!==m.id):[...favorites,m.id];
   localStorage.setItem(FAV,JSON.stringify(favorites));render();
  };
  actions.append(fav);info.append(title,tag,actions);card.append(poster,info);
  card.onclick=()=>play(m);
  $("#catalog").append(card);
 });
}

function play(m){
 $("#player").hidden=false;
 $("#player").style.display="grid";
 $("#playingTitle").textContent=m.title;
 $("#playerMessage").textContent=m.description||"";
 const v=$("#video");v.pause();v.removeAttribute("src");v.load();
 if(m.video){v.src=m.video;v.load()}
 else $("#playerMessage").textContent+=" Video has not been added yet.";
}

$("#closePlayer").addEventListener("click",()=>{
 const v=$("#video");
 if(v){v.pause();v.removeAttribute("src");v.load();}
 $("#player").style.display="none";
});

$("#search").addEventListener("input",render);

document.querySelectorAll(".filters button").forEach(b=>b.onclick=()=>{
 kind=b.dataset.kind==="Duka"?"All":b.dataset.kind;
 showFav=false;
 $("#favToggle").classList.remove("active");
 document.querySelectorAll(".filters button").forEach(x=>x.classList.toggle("active",x===b));
 render();
});

$("#favToggle").onclick=()=>{
 showFav=!showFav;
 $("#favToggle").classList.toggle("active",showFav);
 render();
};

$("#addForm").onsubmit=e=>{
 e.preventDefault();
 const m={
  id:Date.now(),
  title:$("#movieTitle").value.trim(),
  kind:$("#movieKind").value,
  image:$("#movieImage").value.trim(),
  video:$("#movieVideo").value.trim(),
  description:$("#movieDesc").value.trim()
 };
 movies.unshift(m);e.target.reset();save();
};

function renderAdmin(){
 $("#adminList").replaceChildren();
 movies.forEach(m=>{
  const row=document.createElement("div");row.className="admin-row";
  const label=document.createElement("span");label.textContent=m.title+" · "+m.kind;
  const del=document.createElement("button");del.className="danger";del.textContent="Delete";
  del.onclick=()=>{
   if(confirm("Delete "+m.title+" from this device?")){
    movies=movies.filter(x=>x.id!==m.id);
    favorites=favorites.filter(x=>x!==m.id);
    localStorage.setItem(FAV,JSON.stringify(favorites));save();
   }
  };
  row.append(label,del);$("#adminList").append(row);
 });
}

$("#exportBtn").onclick=()=>{
 const blob=new Blob([JSON.stringify({movies,favorites},null,2)],{type:"application/json"});
 const a=document.createElement("a");
 a.href=URL.createObjectURL(blob);
 a.download="sabeer-hausa-tv-backup.json";
 a.click();
 URL.revokeObjectURL(a.href);
};

$("#importFile").onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  const data=JSON.parse(await f.text());
  if(!Array.isArray(data.movies))throw Error();
  movies=data.movies;
  favorites=Array.isArray(data.favorites)?data.favorites:[];
  localStorage.setItem(FAV,JSON.stringify(favorites));
  save();alert("Backup restored on this device.");
 }catch{alert("Invalid backup file.")}
 e.target.value="";
};

$("#year").textContent=new Date().getFullYear();
render();renderAdmin();

let installPrompt;
const installBtn=$("#installBtn");

window.addEventListener("beforeinstallprompt",e=>{
 e.preventDefault();installPrompt=e;installBtn.hidden=false;
});

installBtn.onclick=async()=>{
 if(!installPrompt)return;
 installPrompt.prompt();
 await installPrompt.userChoice;
 installPrompt=null;installBtn.hidden=true;
};

if("serviceWorker" in navigator&&location.protocol.startsWith("http"))
 navigator.serviceWorker.register("./sw.js").catch(()=>{});

// Remote account/backend integration
const API_ORIGIN="";
const TOKEN_KEY="sabeer-hausa-tv-token";
let sessionToken=localStorage.getItem(TOKEN_KEY)||"";

async function api(path,options={}){
 const headers={"Content-Type":"application/json",...(options.headers||{})};
 if(sessionToken)headers.Authorization="Bearer "+sessionToken;
 const response=await fetch(API_ORIGIN+"/api"+path,{...options,headers});
 const data=await response.json().catch(()=>({error:"Server response error."}));
 if(!response.ok)throw new Error(data.error||"An error occurred.");
 return data;
}

function showAuthMessage(message){
 const node=$("#authMessage");if(node)node.textContent=message;
}

function setSession(token,user){
 sessionToken=token;localStorage.setItem(TOKEN_KEY,token);
 $("#authForms").hidden=true;$("#signedIn").hidden=false;
 $("#accountSummary").textContent="Signed in as: "+user.email+" ("+user.role+")";
 $("#remoteAdmin").hidden=user.role!=="admin";
 showAuthMessage("Successfully signed in.");
}

function clearSession(){
 sessionToken="";localStorage.removeItem(TOKEN_KEY);
 $("#authForms").hidden=false;$("#signedIn").hidden=true;$("#remoteAdmin").hidden=true;
 $("#remoteUsers").replaceChildren();
 showAuthMessage("You have signed out.");
}

async function checkApi(){
 try{
  const health=await fetch(API_ORIGIN+"/api/health");
  if(!health.ok)throw Error();
  $("#apiStatus").textContent="Server connected";
  $("#apiStatus").classList.add("online");
 }catch{
  $("#apiStatus").textContent="Server not connected";
 }
}

$("#registerForm")?.addEventListener("submit",async e=>{
 e.preventDefault();showAuthMessage("Creating your account...");
 try{
  const result=await api("/auth/register",{
   method:"POST",
   body:JSON.stringify({
    email:$("#regEmail").value,
    password:$("#regPassword").value
   })
  });
  setSession(result.token,result.user);
 }catch(err){showAuthMessage(err.message)}
});

$("#loginForm")?.addEventListener("submit",async e=>{
 e.preventDefault();showAuthMessage("Signing in...");
 try{
  const result=await api("/auth/login",{
   method:"POST",
   body:JSON.stringify({
    email:$("#loginEmail").value,
    password:$("#loginPassword").value
   })
  });
  setSession(result.token,result.user);
 }catch(err){showAuthMessage(err.message)}
});

$("#logoutBtn")?.addEventListener("click",clearSession);

$("#loadUsers")?.addEventListener("click",async()=>{
 const box=$("#remoteUsers");box.textContent="Loading user information...";
 try{
  const users=await api("/admin/users");box.replaceChildren();
  if(!users.length){box.textContent="No users yet.";return}
  users.forEach(user=>{
   const row=document.createElement("div");row.className="admin-row";
   const info=document.createElement("span");
   info.textContent=user.email+" · "+(user.premium_until?"Premium until "+new Date(user.premium_until).toLocaleDateString("en-US"):"Not Premium");
   const actions=document.createElement("div");actions.className="user-actions";
   const grant=document.createElement("button");grant.className="mini";grant.textContent="Grant 1 month";
   grant.onclick=async()=>{
    try{
     await api("/admin/users/"+user.id+"/premium",{method:"POST",body:JSON.stringify({months:1})});
     showAuthMessage("One month of Premium granted to "+user.email+".");
     $("#loadUsers").click();
    }catch(err){showAuthMessage(err.message)}
   };
   const revoke=document.createElement("button");revoke.className="danger";revoke.textContent="Revoke Premium";
   revoke.onclick=async()=>{
    try{
     await api("/admin/users/"+user.id+"/premium",{method:"DELETE"});
     showAuthMessage("Premium access revoked.");
     $("#loadUsers").click();
    }catch(err){showAuthMessage(err.message)}
   };
   actions.append(grant,revoke);row.append(info,actions);box.append(row);
  });
 }catch(err){box.textContent=err.message}
});

async function restoreSession(){
 if(!sessionToken)return;
 try{
  const me=await api("/me");setSession(sessionToken,me.user);
 }catch{clearSession()}
}

checkApi();restoreSession();

// Shared online movie catalogue
function makeOnlineCard(movie){
 const card=document.createElement("article");card.className="movie";
 const poster=document.createElement("div");poster.className="poster";poster.textContent="S";
 if(movie.poster_url){
  poster.style.backgroundImage=`linear-gradient(#0002,#0005),url("${movie.poster_url.replaceAll('"','')}")`;
  poster.textContent="";
 }
 const info=document.createElement("div");info.className="movie-info";
 const title=document.createElement("b");title.textContent=movie.title;
 const tag=document.createElement("small");
 tag.textContent=movie.category+(movie.premium_only?" · Premium":"");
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
 box.replaceChildren();
 const loading=document.createElement("p");
 loading.className="note";loading.textContent="Loading films...";
 box.append(loading);
 try{
  const response=await fetch(API_ORIGIN+"/api/movies");
  if(!response.ok)throw Error("Unable to load the movie list.");
  const moviesOnline=await response.json();box.replaceChildren();
  if(!moviesOnline.length){
   const p=document.createElement("p");p.className="note";
   p.textContent="No films have been added to the online database yet.";
   box.append(p);return;
  }
  moviesOnline.forEach(m=>box.append(makeOnlineCard(m)));
 }catch(err){
  box.replaceChildren();
  const p=document.createElement("p");p.className="note";
  p.textContent="Backend is not connected yet. "+err.message;
  box.append(p);
 }
}

$("#refreshOnline")?.addEventListener("click",loadOnlineMovies);

$("#remoteMovieForm")?.addEventListener("submit",async e=>{
 e.preventDefault();showAuthMessage("Saving film to the database...");
 try{
  await api("/admin/movies",{
   method:"POST",
   body:JSON.stringify({
    title:$("#remoteTitle").value.trim(),
    category:$("#remoteCategory").value,
    posterUrl:$("#remotePoster").value.trim(),
    videoUrl:$("#remoteVideo").value.trim(),
    description:$("#remoteDescription").value.trim(),
    premiumOnly:$("#remotePremium").checked
   })
  });
  e.target.reset();
  showAuthMessage("Film added to the online database.");
  loadOnlineMovies();
 }catch(err){showAuthMessage(err.message)}
});

loadOnlineMovies();

// Remote admin movie management and usage summary
async function loadAdminSummary(){
 const box=$("#adminSummary");if(!box||$("#remoteAdmin").hidden)return;
 try{
  const x=await api("/admin/summary");
  box.textContent=`Users: ${x.users} · Active Premium: ${x.premium} · Films: ${x.movies}`;
 }catch(e){box.textContent=e.message}
}

async function loadRemoteAdminMovies(){
 const box=$("#remoteMovieList");if(!box)return;
 box.textContent="Loading films...";
 try{
  const items=await api("/admin/movies");box.replaceChildren();
  if(!items.length){box.textContent="No films in the database yet.";return}
  items.forEach(m=>{
   const row=document.createElement("div");row.className="admin-row";
   const label=document.createElement("span");
   label.textContent=`${m.title} · ${m.category}${m.premium_only?" · Premium":""}`;
   const del=document.createElement("button");
   del.className="danger";del.textContent="Delete from online database";
   del.onclick=async()=>{
    if(!confirm(`Delete ${m.title} from the online database?`))return;
    try{
     await api("/admin/movies/"+m.id,{method:"DELETE"});
     showAuthMessage("Film deleted from the online database.");
     loadRemoteAdminMovies();loadOnlineMovies();loadAdminSummary();
    }catch(e){showAuthMessage(e.message)}
   };
   row.append(label,del);box.append(row);
  });
 }catch(e){box.textContent=e.message}
}

$("#loadRemoteMovies")?.addEventListener("click",loadRemoteAdminMovies);
$("#loadUsers")?.addEventListener("click",()=>{
 loadAdminSummary();loadRemoteAdminMovies();
});

const previousSetSession=setSession;
setSession=function(token,user){
 previousSetSession(token,user);
 if(user.role==="admin"){
  loadAdminSummary();loadRemoteAdminMovies();
 }
};