
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Content-Type": "application/json; charset=utf-8"
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: corsHeaders
  });

const enc = new TextEncoder();

const b64u = bytes =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");

const unb64u = s =>
  Uint8Array.from(
    atob(s.replace(/-/g, "+").replace(/_/g, "/") +
      "===".slice((s.length + 3) % 4)),
    c => c.charCodeAt(0)
  );

async function passwordHash(password, saltBytes) {
  const salt = saltBytes || crypto.getRandomValues(new Uint8Array(16));

  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: 210000,
      hash: "SHA-256"
    },
    key,
    256
  );

  return `pbkdf2$210000$${b64u(salt)}$${b64u(bits)}`;
}

async function passwordVerify(password, stored) {
  const p = String(stored || "").split("$");

  if (p.length !== 4 || p[0] !== "pbkdf2") return false;

  return (await passwordHash(password, unb64u(p[2]))) === stored;
}

async function sign(payload, secret) {
  const head = b64u(
    enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  );

  const body = b64u(enc.encode(JSON.stringify(payload)));

  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode(`${head}.${body}`)
  );

  return `${head}.${body}.${b64u(sig)}`;
}

async function verify(token, secret) {
  const p = String(token || "").split(".");

  if (p.length !== 3) throw Error("token");

  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  if (!await crypto.subtle.verify(
    "HMAC",
    key,
    unb64u(p[2]),
    enc.encode(`${p[0]}.${p[1]}`)
  )) {
    throw Error("sig");
  }

  const data = JSON.parse(
    new TextDecoder().decode(unb64u(p[1]))
  );

  if (data.exp < Date.now() / 1000) throw Error("expired");

  return data;
}

const tokenFrom = req =>
  (req.headers.get("Authorization") || "")
    .replace(/^Bearer\s+/i, "");

async function getUser(req, env) {
  if (!env.JWT_SECRET) throw Error("JWT_SECRET missing");

  const p = await verify(tokenFrom(req), env.JWT_SECRET);

  const u = await env.DB.prepare(
    "SELECT id,email,role,premium_until FROM users WHERE id=?"
  ).bind(p.id).first();

  if (!u) throw Error("user");

  await env.DB.prepare(
    "UPDATE users SET last_seen=? WHERE id=?"
  ).bind(new Date().toISOString(), u.id).run();

  return u;
}

const adminOnly = u => u && u.role === "admin";

function validImageUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

/* PASSWORD RESET HELPERS */

function randomResetToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));

  return Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function hashResetToken(token) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    enc.encode(token)
  );

  return Array.from(new Uint8Array(digest))
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function sendResetEmail(env, email, resetLink) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    throw Error("Resend email configuration is missing.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL,
      to: [email],
      subject: "Reset your SABEER HAUSA TV password",
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px">
          <h2>SABEER HAUSA TV</h2>
          <h3>Password reset request</h3>
          <p>We received a request to reset your password.</p>
          <p>
            <a href="${resetLink}"
               style="display:inline-block;padding:13px 20px;background:#16834a;color:#fff;text-decoration:none;border-radius:6px">
              Reset Password
            </a>
          </p>
          <p>This link expires in 30 minutes and can only be used once.</p>
          <p>If you did not request this, you can ignore this email.</p>
        </div>
      `,
      text:
        "Reset your SABEER HAUSA TV password using this link: " +
        resetLink +
        "\nThis link expires in 30 minutes and can only be used once."
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Resend email error:", errorText);
    throw Error("Email delivery failed.");
  }
}

async function route(req, env) {
  const url = new URL(req.url);
  const path = url.pathname;
  const method = req.method;

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders
    });
  }

  if (path === "/api/health") {
    return json({
      ok: true,
      service: "SABEER HAUSA TV API",
      platform: "Cloudflare"
    });
  }

  /* FIRST ADMIN SETUP */
  if (path === "/api/admin/bootstrap" && method === "POST") {
    let body;

    try {
      body = await req.json();
    } catch {
      return json({
        error: "Invalid request data."
      }, 400);
    }

    const configuredSecret = String(
      env.BOOTSTRAP_SECRET || ""
    ).trim();

    if (!configuredSecret) {
      return json({
        error: "Bootstrap secret is not configured in Cloudflare Production."
      }, 503);
    }

    const suppliedSecret = String(
      body.secret || body.bootstrapSecret || ""
    ).trim();

    if (!suppliedSecret || suppliedSecret !== configuredSecret) {
      return json({
        error: "Bootstrap Secret does not match Cloudflare Production."
      }, 403);
    }

    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 12
    ) {
      return json({
        error: "Enter a valid email and a password of at least 12 characters."
      }, 400);
    }

    const existing = await env.DB.prepare(
      "SELECT id FROM users WHERE role='admin' LIMIT 1"
    ).first();

    if (existing) {
      return json({
        error: "An admin account already exists. Use Admin Login."
      }, 409);
    }

    try {
      const hash = await passwordHash(password);

      const result = await env.DB.prepare(
        "INSERT INTO users(email,password_hash,role) VALUES(?,?,'admin')"
      ).bind(email, hash).run();

      return json({
        created: true,
        id: result.meta.last_row_id
      }, 201);

    } catch {
      return json({
        error: "Admin creation failed. Check the email and database."
      }, 500);
    }
  }

  /* REGISTER */
  if (path === "/api/auth/register" && method === "POST") {
    let b;

    try {
      b = await req.json();
    } catch {
      return json({ error: "Invalid request data." }, 400);
    }

    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 6 ||
      password.length > 8
    ) {
      return json({
        error: "Enter a valid email address and a password of 6 to 8 characters."
      }, 400);
    }

    try {
      const hash = await passwordHash(password);

      const r = await env.DB.prepare(
        "INSERT INTO users(email,password_hash,role,last_seen) VALUES(?,?,'user',?)"
      ).bind(email, hash, new Date().toISOString()).run();

      const user = {
        id: r.meta.last_row_id,
        email,
        role: "user"
      };

      return json({
        token: await sign({
          id: user.id,
          role: user.role,
          exp: Math.floor(Date.now() / 1000) + 604800
        }, env.JWT_SECRET),
        user
      }, 201);

    } catch (error) {
      const message = String(error?.message || error);

      if (/UNIQUE constraint failed:\s*users\.email/i.test(message)) {
        return json({
          error: "This email address is already registered."
        }, 409);
      }

      return json({
        error: "Registration failed. Please try again."
      }, 500);
    }
  }

  /* LOGIN */
  if (path === "/api/auth/login" && method === "POST") {
    let b;

    try {
      b = await req.json();
    } catch {
      return json({ error: "Invalid request data." }, 400);
    }

    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");

    const u = await env.DB.prepare(
      "SELECT * FROM users WHERE email=?"
    ).bind(email).first();

    if (!u || !(await passwordVerify(password, u.password_hash))) {
      return json({
        error: "Incorrect email or password."
      }, 401);
    }

    await env.DB.prepare(
      "UPDATE users SET last_seen=? WHERE id=?"
    ).bind(new Date().toISOString(), u.id).run();

    const user = {
      id: u.id,
      email: u.email,
      role: u.role
    };

    return json({
      token: await sign({
        id: u.id,
        role: u.role,
        exp: Math.floor(Date.now() / 1000) + 604800
      }, env.JWT_SECRET),
      user
    });
  }

  /* FORGOT PASSWORD */
  if (path === "/api/auth/forgot-password" && method === "POST") {
    let b;

    try {
      b = await req.json();
    } catch {
      return json({ error: "Invalid request data." }, 400);
    }

    const email = String(b.email || "").trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({
        error: "Enter a valid email address."
      }, 400);
    }

    if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
      return json({
        error: "Password reset email service is not configured yet."
      }, 503);
    }

    const user = await env.DB.prepare(
      "SELECT id,email FROM users WHERE email=?"
    ).bind(email).first();

    /* Do not reveal whether an email is registered. */
    if (!user) {
      return json({
        ok: true,
        message: "If this email is registered, a password reset link will be sent."
      });
    }

    const token = randomResetToken();
    const tokenHash = await hashResetToken(token);
    const expiresAt = new Date(
      Date.now() + 30 * 60 * 1000
    ).toISOString();

    try {
      await env.DB.prepare(
        "DELETE FROM password_resets WHERE user_id=?"
      ).bind(user.id).run();

      await env.DB.prepare(
        "INSERT INTO password_resets(user_id,token_hash,expires_at) VALUES(?,?,?)"
      ).bind(user.id, tokenHash, expiresAt).run();

      const resetLink =
        `${url.origin}/?resetToken=${encodeURIComponent(token)}`;

      await sendResetEmail(env, user.email, resetLink);

      return json({
        ok: true,
        message: "If this email is registered, a password reset link will be sent."
      });

    } catch (error) {
      console.error("Password reset request failed:", error);

      await env.DB.prepare(
        "DELETE FROM password_resets WHERE token_hash=?"
      ).bind(tokenHash).run();

      return json({
        error: "Unable to send the reset email right now. Please try again later."
      }, 503);
    }
  }

  /* RESET PASSWORD */
  if (path === "/api/auth/reset-password" && method === "POST") {
    let b;

    try {
      b = await req.json();
    } catch {
      return json({ error: "Invalid request data." }, 400);
    }

    const token = String(b.token || "").trim();
    const password = String(b.password || "");

    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return json({
        error: "This password reset link is invalid or expired."
      }, 400);
    }

    if (password.length < 6 || password.length > 8) {
      return json({
        error: "Your new password must be 6 to 8 characters."
      }, 400);
    }

    const tokenHash = await hashResetToken(token);
    const now = new Date().toISOString();

    const reset = await env.DB.prepare(
      "SELECT user_id FROM password_resets WHERE token_hash=? AND expires_at>?"
    ).bind(tokenHash, now).first();

    if (!reset) {
      return json({
        error: "This password reset link is invalid, expired, or already used."
      }, 400);
    }

    try {
      const newHash = await passwordHash(password);

      const results = await env.DB.batch([
        env.DB.prepare(
          `UPDATE users
           SET password_hash=?
           WHERE id=? AND EXISTS (
             SELECT 1 FROM password_resets
             WHERE token_hash=? AND expires_at>?
           )`
        ).bind(newHash, reset.user_id, tokenHash, now),

        env.DB.prepare(
          "DELETE FROM password_resets WHERE token_hash=?"
        ).bind(tokenHash)
      ]);

      if (!results[0] || results[0].meta.changes !== 1) {
        return json({
          error: "This password reset link is invalid, expired, or already used."
        }, 400);
      }

      return json({
        ok: true,
        message: "Your password has been changed. You can now log in."
      });

    } catch (error) {
      console.error("Password update failed:", error);

      return json({
        error: "Password reset failed. Please try again."
      }, 500);
    }
  }

  /* CURRENT USER */
  if (path === "/api/me" && method === "GET") {
    try {
      const u = await getUser(req, env);

      const active =
        !!u.premium_until &&
        Date.parse(u.premium_until) > Date.now();

      return json({
        user: {
          id: u.id,
          email: u.email,
          role: u.role,
          premium_until: u.premium_until
        },
        premiumUntil: u.premium_until,
        isPremium: active
      });

    } catch {
      return json({
        error: "Your session has expired or is invalid. Please log in again."
      }, 401);
    }
  }

  /* PUBLIC FILMS */
  if (path === "/api/films" && method === "GET") {
    const { results = [] } = await env.DB.prepare(
      "SELECT id,title,image_url,position FROM films ORDER BY position ASC,id ASC"
    ).all();

    return json(results);
  }

  /* PUBLIC MOVIES */
  if (path === "/api/movies" && method === "GET") {
    const { results = [] } = await env.DB.prepare(
      "SELECT id,title,category,description,poster_url,premium_only FROM movies ORDER BY created_at DESC"
    ).all();

    return json(results);
  }

  const movieMatch = path.match(/^\/api\/movies\/(\d+)$/);

  if (movieMatch && method === "GET") {
    const m = await env.DB.prepare(
      "SELECT * FROM movies WHERE id=?"
    ).bind(Number(movieMatch[1])).first();

    if (!m) {
      return json({ error: "Movie not found." }, 404);
    }

    if (m.premium_only) {
      try {
        const u = await getUser(req, env);

        if (!u.premium_until ||
            Date.parse(u.premium_until) <= Date.now()) {
          return json({
            error: "This movie is for Premium members only."
          }, 403);
        }

      } catch {
        return json({
          error: "This movie is for Premium members only."
        }, 403);
      }
    }

    return json(m);
  }

  /* ADMIN AUTHENTICATION */
  let user = null;

  if (path.startsWith("/api/admin/")) {
    try {
      user = await getUser(req, env);
    } catch {
      return json({
        error: "Admin login is required."
      }, 401);
    }

    if (!adminOnly(user)) {
      return json({
        error: "This action is restricted to administrators."
      }, 403);
    }
  }

  /* ADMIN FILMS - VIEW */
  if (path === "/api/admin/films" && method === "GET") {
    const { results = [] } = await env.DB.prepare(
      "SELECT id,title,image_url,position,created_at FROM films ORDER BY position ASC,id ASC"
    ).all();

    return json(results);
  }

  /* ADMIN FILMS - ADD */
  if (path === "/api/admin/films" && method === "POST") {
    const b = await req.json();

    const title = String(b.title || "").trim();
    const imageUrl = String(b.imageUrl || "").trim();
    const position = Number(b.position || 0);

    if (!title || title.length > 150 || !validImageUrl(imageUrl)) {
      return json({
        error: "Enter a valid film title and image URL."
      }, 400);
    }

    if (!Number.isInteger(position) || position < 0) {
      return json({
        error: "Invalid film position."
      }, 400);
    }

    const r = await env.DB.prepare(
      "INSERT INTO films(title,image_url,position) VALUES(?,?,?)"
    ).bind(title, imageUrl, position).run();

    return json({
      added: true,
      id: r.meta.last_row_id
    }, 201);
  }

  /* ADMIN FILMS - EDIT */
  const filmMatch = path.match(/^\/api\/admin\/films\/(\d+)$/);

  if (filmMatch && method === "PUT") {
    const b = await req.json();

    const id = Number(filmMatch[1]);
    const title = String(b.title || "").trim();
    const imageUrl = String(b.imageUrl || "").trim();
    const position = Number(b.position || 0);

    if (!title || title.length > 150 || !validImageUrl(imageUrl)) {
      return json({
        error: "Enter a valid film title and image URL."
      }, 400);
    }

    if (!Number.isInteger(position) || position < 0) {
      return json({
        error: "Invalid film position."
      }, 400);
    }

    const r = await env.DB.prepare(
      "UPDATE films SET title=?,image_url=?,position=? WHERE id=?"
    ).bind(title, imageUrl, position, id).run();

    return json({
      updated: r.meta.changes === 1
    });
  }

  /* ADMIN FILMS - DELETE */
  if (filmMatch && method === "DELETE") {
    const r = await env.DB.prepare(
      "DELETE FROM films WHERE id=?"
    ).bind(Number(filmMatch[1])).run();

    return json({
      deleted: r.meta.changes === 1
    });
  }

  /* ADMIN MOVIES - ADD */
  if (path === "/api/admin/movies" && method === "POST") {
    const b = await req.json();

    const title = String(b.title || "").trim();
    const category = b.category;
    const video = String(b.videoUrl || "");

    if (!title ||
        !["Hausa", "Indian Hausa", "Series"].includes(category) ||
        !video) {
      return json({
        error: "Movie title, category and video URL are required."
      }, 400);
    }

    const r = await env.DB.prepare(
      "INSERT INTO movies(title,category,description,poster_url,video_url,premium_only) VALUES(?,?,?,?,?,?)"
    ).bind(
      title,
      category,
      String(b.description || ""),
      String(b.posterUrl || ""),
      video,
      b.premiumOnly ? 1 : 0
    ).run();

    return json({
      id: r.meta.last_row_id
    }, 201);
  }

  /* ADMIN MOVIES - LIST */
  if (path === "/api/admin/movies" && method === "GET") {
    const { results = [] } = await env.DB.prepare(
      "SELECT id,title,category,premium_only,created_at FROM movies ORDER BY created_at DESC"
    ).all();

    return json(results);
  }

  /* ADMIN MOVIES - DELETE */
  const delMovie = path.match(/^\/api\/admin\/movies\/(\d+)$/);

  if (delMovie && method === "DELETE") {
    const r = await env.DB.prepare(
      "DELETE FROM movies WHERE id=?"
    ).bind(Number(delMovie[1])).run();

    return json({
      deleted: r.meta.changes === 1
    });
  }

  /* ADMIN USERS */
  if (path === "/api/admin/users" && method === "GET") {
    const { results = [] } = await env.DB.prepare(
      "SELECT id,email,role,premium_until,last_seen,created_at FROM users ORDER BY created_at DESC"
    ).all();

    return json(results);
  }

  /* ADMIN SUMMARY */
  if (path === "/api/admin/summary" && method === "GET") {
    const now = new Date().toISOString();

    const cutoff = new Date(
      Date.now() - 30 * 86400000
    ).toISOString();

    const [a, b, c, d] = await Promise.all([
      env.DB.prepare(
        "SELECT COUNT(*) n FROM users"
      ).first(),

      env.DB.prepare(
        "SELECT COUNT(*) n FROM users WHERE premium_until IS NOT NULL AND premium_until>?"
      ).bind(now).first(),

      env.DB.prepare(
        "SELECT COUNT(*) n FROM movies"
      ).first(),

      env.DB.prepare(
        "SELECT COUNT(*) n FROM users WHERE last_seen IS NOT NULL AND last_seen>=?"
      ).bind(cutoff).first()
    ]);

    return json({
      users: a.n,
      premium: b.n,
      movies: c.n,
      active30d: d.n
    });
  }

  /* GRANT PREMIUM */
  const grant = path.match(
    /^\/api\/admin\/users\/(\d+)\/premium$/
  );

  if (grant && method === "POST") {
    const b = await req.json();
    const months = Number(b.months);

    if (!Number.isInteger(months) ||
        months < 1 ||
        months > 12) {
      return json({
        error: "Choose between 1 and 12 months."
      }, 400);
    }

    const u = await env.DB.prepare(
      "SELECT id,premium_until FROM users WHERE id=?"
    ).bind(Number(grant[1])).first();

    if (!u) {
      return json({
        error: "User not found."
      }, 404);
    }

    const base =
      u.premium_until &&
      Date.parse(u.premium_until) > Date.now()
        ? new Date(u.premium_until)
        : new Date();

    base.setMonth(base.getMonth() + months);

    const until = base.toISOString();

    await env.DB.prepare(
      "UPDATE users SET premium_until=? WHERE id=?"
    ).bind(until, u.id).run();

    return json({
      userId: u.id,
      premiumUntil: until
    });
  }

  /* REVOKE PREMIUM */
  if (grant && method === "DELETE") {
    const r = await env.DB.prepare(
      "UPDATE users SET premium_until=NULL WHERE id=?"
    ).bind(Number(grant[1])).run();

    return json({
      revoked: r.meta.changes === 1
    });
  }

  return json({
    error: "Route not found."
  }, 404);
}

export default {
  async fetch(request, env, ctx) {
    try {
      if (new URL(request.url).pathname.startsWith("/api/")) {
        return await route(request, env);
      }

      return env.ASSETS.fetch(request);

    } catch (e) {
      console.error("Worker error:", e);

      return json({
        error: "A server error occurred.",
        detail: env.ENVIRONMENT === "development"
          ? String(e)
          : undefined
      }, 500);
    }
  }
};
