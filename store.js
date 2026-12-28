const Database=require("better-sqlite3");
const db=new Database(process.env.DB_PATH||"sabeer-hausa-tv.sqlite");
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 email TEXT NOT NULL UNIQUE,
 password_hash TEXT NOT NULL,
 role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),
 premium_until TEXT,
 last_seen TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS movies(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 title TEXT NOT NULL,
 category TEXT NOT NULL CHECK(category IN ('Hausa','Indian Hausa','Series')),
 description TEXT NOT NULL DEFAULT '',
 poster_url TEXT NOT NULL DEFAULT '',
 video_url TEXT NOT NULL,
 premium_only INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);
// Safe migration for databases created by earlier project stages.
const userColumns=db.prepare("PRAGMA table_info(users)").all().map(c=>c.name);
if(!userColumns.includes("last_seen")) db.exec("ALTER TABLE users ADD COLUMN last_seen TEXT");
const count=db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='admin'").get().n;
if(count===0&&process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD&&process.env.ADMIN_PASSWORD!=="change-this-before-first-run"){
 const bcrypt=require("bcryptjs"),hash=bcrypt.hashSync(process.env.ADMIN_PASSWORD,12);
 db.prepare("INSERT OR IGNORE INTO users(email,password_hash,role) VALUES(?,?,'admin')").run(process.env.ADMIN_EMAIL.toLowerCase(),hash);
 console.log("Initial admin account created from environment settings.");
}
module.exports=db;
