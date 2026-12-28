require("dotenv").config();
const express=require("express"), cors=require("cors"), helmet=require("helmet");
const rateLimit=require("express-rate-limit"), bcrypt=require("bcryptjs"), jwt=require("jsonwebtoken");
const db=require("./store");
const app=express();
if(!process.env.JWT_SECRET || process.env.JWT_SECRET.length<32) throw new Error("Set a JWT_SECRET with at least 32 characters.");
app.use(helmet());
app.use(cors({origin:(process.env.CORS_ORIGIN||"").split(",").map(x=>x.trim()).filter(Boolean)}));
app.use(express.json({limit:"1mb"}));
app.use("/api/",rateLimit({windowMs:15*60*1000,limit:180,standardHeaders:true,legacyHeaders:false}));
const authLimit=rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:true,legacyHeaders:false});
function tokenFor(user){return jwt.sign({id:user.id,role:user.role},process.env.JWT_SECRET,{expiresIn:"7d"});}
function auth(req,res,next){
 const raw=req.headers.authorization||"",token=raw.startsWith("Bearer ")?raw.slice(7):"";
 try{const p=jwt.verify(token,process.env.JWT_SECRET);const user=db.prepare("SELECT id,email,role FROM users WHERE id=?").get(p.id);if(!user)return res.status(401).json({error:"Ba a sami asusun ba."});
 db.prepare("UPDATE users SET last_seen=? WHERE id=?").run(new Date().toISOString(),user.id);
 req.user=user;next();}
 catch{return res.status(401).json({error:"Shiga asusu ya ƙare ko bai inganta ba."});}
}
function admin(req,res,next){if(req.user.role!=="admin")return res.status(403).json({error:"Wannan aikin na admin ne kawai."});next();}
app.get("/api/health",(req,res)=>res.json({ok:true,service:"SABEER HAUSA TV API"}));
app.post("/api/auth/register",authLimit,async(req,res)=>{
 const email=String(req.body.email||"").trim().toLowerCase(),password=String(req.body.password||"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<10)return res.status(400).json({error:"Shigar da email mai inganci da kalmar sirri mai aƙalla haruffa 10."});
 try{const hash=await bcrypt.hash(password,12);const result=db.prepare("INSERT INTO users(email,password_hash,role) VALUES(?,?,'user')").run(email,hash);const user={id:Number(result.lastInsertRowid),email,role:"user"};
 db.prepare("UPDATE users SET last_seen=? WHERE id=?").run(new Date().toISOString(),user.id);
 res.status(201).json({token:tokenFor(user),user});}
 catch(e){if(String(e.code).includes("SQLITE_CONSTRAINT"))return res.status(409).json({error:"An riga an yi rajista da wannan email."});throw e;}
});
app.post("/api/auth/login",authLimit,async(req,res)=>{
 const email=String(req.body.email||"").trim().toLowerCase(),password=String(req.body.password||"");
 const user=db.prepare("SELECT * FROM users WHERE email=?").get(email);
 if(!user||!(await bcrypt.compare(password,user.password_hash)))return res.status(401).json({error:"Email ko kalmar sirri ba daidai ba."});
 db.prepare("UPDATE users SET last_seen=? WHERE id=?").run(new Date().toISOString(),user.id);
 res.json({token:tokenFor(user),user:{id:user.id,email:user.email,role:user.role}});
});
app.get("/api/me",auth,(req,res)=>{
 const premium=db.prepare("SELECT premium_until FROM users WHERE id=?").get(req.user.id);
 res.json({user:req.user,premiumUntil:premium.premium_until,isPremium:!!premium.premium_until&&Date.parse(premium.premium_until)>Date.now()});
});
app.get("/api/movies",(req,res)=>res.json(db.prepare("SELECT id,title,category,description,poster_url,premium_only FROM movies ORDER BY created_at DESC").all()));
app.get("/api/movies/:id",(req,res)=>{
 const movie=db.prepare("SELECT * FROM movies WHERE id=?").get(Number(req.params.id));
 if(!movie)return res.status(404).json({error:"Ba a sami fim ba."});
 if(movie.premium_only){const token=(req.headers.authorization||"").replace(/^Bearer /,"");try{const p=jwt.verify(token,process.env.JWT_SECRET);const u=db.prepare("SELECT premium_until FROM users WHERE id=?").get(p.id);if(!u||!u.premium_until||Date.parse(u.premium_until)<=Date.now())return res.status(403).json({error:"Wannan fim na Premium ne."});}catch{return res.status(403).json({error:"Wannan fim na Premium ne."});}}
 res.json(movie);
});
app.post("/api/admin/movies",auth,admin,(req,res)=>{
 const {title,category,description="",posterUrl="",videoUrl="",premiumOnly=false}=req.body;
 if(!String(title||"").trim()||!["Hausa","Indian Hausa","Series"].includes(category)||!videoUrl)return res.status(400).json({error:"Suna, nau'i da adireshin bidiyo suna da muhimmanci."});
 const r=db.prepare("INSERT INTO movies(title,category,description,poster_url,video_url,premium_only) VALUES(?,?,?,?,?,?)").run(title.trim(),category,description,posterUrl,videoUrl,premiumOnly?1:0);
 res.status(201).json({id:Number(r.lastInsertRowid)});
});
app.delete("/api/admin/movies/:id",auth,admin,(req,res)=>{const r=db.prepare("DELETE FROM movies WHERE id=?").run(Number(req.params.id));res.json({deleted:r.changes===1});});
app.get("/api/admin/users",auth,admin,(req,res)=>res.json(db.prepare("SELECT id,email,role,premium_until,last_seen,created_at FROM users ORDER BY created_at DESC").all()));
app.get("/api/admin/movies",auth,admin,(req,res)=>res.json(db.prepare("SELECT id,title,category,premium_only,created_at FROM movies ORDER BY created_at DESC").all()));
app.get("/api/admin/summary",auth,admin,(req,res)=>{
 const users=db.prepare("SELECT COUNT(*) AS n FROM users").get().n;
 const premium=db.prepare("SELECT COUNT(*) AS n FROM users WHERE premium_until IS NOT NULL AND premium_until > ?").get(new Date().toISOString()).n;
 const movies=db.prepare("SELECT COUNT(*) AS n FROM movies").get().n;
 const active30d=db.prepare("SELECT COUNT(*) AS n FROM users WHERE last_seen IS NOT NULL AND last_seen >= ?").get(new Date(Date.now()-30*86400000).toISOString()).n;
 res.json({users,premium,movies,active30d});
});
app.post("/api/admin/users/:id/premium",auth,admin,(req,res)=>{
 const months=Number(req.body.months);
 if(!Number.isInteger(months)||months<1||months>12)return res.status(400).json({error:"Zaɓi wata 1 zuwa 12."});
 const u=db.prepare("SELECT id,premium_until FROM users WHERE id=?").get(Number(req.params.id));if(!u)return res.status(404).json({error:"Ba a sami mai amfani ba."});
 const base=u.premium_until&&Date.parse(u.premium_until)>Date.now()?new Date(u.premium_until):new Date();base.setMonth(base.getMonth()+months);
 db.prepare("UPDATE users SET premium_until=? WHERE id=?").run(base.toISOString(),u.id);res.json({userId:u.id,premiumUntil:base.toISOString()});
});
app.delete("/api/admin/users/:id/premium",auth,admin,(req,res)=>{const r=db.prepare("UPDATE users SET premium_until=NULL WHERE id=?").run(Number(req.params.id));res.json({revoked:r.changes===1});});
// Serve the PWA and API from one HTTPS origin after deployment.
const path=require("path");
app.use(express.static(path.resolve(__dirname,"../../public"),{index:"index.html"}));
const port=Number(process.env.PORT||3000);app.listen(port,()=>console.log(`SABEER HAUSA TV API listening on ${port}`));
