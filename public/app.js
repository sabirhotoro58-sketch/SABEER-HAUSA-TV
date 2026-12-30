
function makeOnlineCard(movie){
 const card=document.createElement("article");
 card.className="movie";

 const poster=document.createElement("div");
 poster.className="poster";
 poster.textContent="S";

 if(movie.poster_url){
  poster.style.backgroundImage=`linear-gradient(#0002,#0005),url("${movie.poster_url.replaceAll('"','')}")`;
  poster.textContent="";
 }

 const info=document.createElement("div");
 info.className="movie-info";

 const title=document.createElement("b");
 title.textContent=movie.title;

 const tag=document.createElement("small");
 tag.textContent=movie.category || "Movie";

 const access=document.createElement("small");

 const isPremium =
  movie.premium_only === true ||
  movie.premium_only === 1 ||
  movie.premium_only === "1" ||
  movie.premium_only === "true";

 access.textContent=isPremium ? "★ PREMIUM" : "✓ FREE";
 access.style.display="block";
 access.style.marginTop="6px";
 access.style.fontWeight="bold";
 access.style.color=isPremium ? "#d4af37" : "#39c878";

 info.append(title,tag,access);
 card.append(poster,info);

 card.onclick=async()=>{
  try{
   const detail=await api("/movies/"+movie.id);

   play({
    title:detail.title,
    description:detail.description,
    video:detail.video_url
   });

  }catch(err){
   if(isPremium){
    alert("PREMIUM MOVIE\n\nThis movie is for Premium members only. Please subscribe or contact the administrator to activate your Premium access.");
   }else{
    alert(err.message);
   }
  }
 };

 return card;
}
