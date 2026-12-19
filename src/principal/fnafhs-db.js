/*
 * FNAFHS DB: reemplazo de supabase-js que habla con la API propia (/api, PHP + MySQL en Hostinger).
 * Mantiene la misma forma: window.supabase.createClient(...) devuelve un cliente con
 * from().select()/insert()/update()/upsert()/delete(), rpc(), auth, storage y channel(),
 * así el resto del código de la web no cambia.
 * No guarda ninguna clave de la base: solo la sesión del usuario (token) en el navegador.
 */
(function () {
  "use strict";

  const SESSION_KEY = "fnafhs-session";
  const POLL_MS = 5000;

  function apiBase() {
    if (window.FNAFHS_API_URL) return String(window.FNAFHS_API_URL).replace(/\/+$/, "");
    const s = document.currentScript || document.querySelector('script[src*="fnafhs-db.js"]');
    try { return new URL("../../api", s ? s.src : location.href).href.replace(/\/+$/, ""); }
    catch (_) { return "/api"; }
  }
  const API = apiBase();

  function makeError(body, status) {
    const msg = (body && (body.message || body.msg || body.error_description || body.error)) || `Error ${status}`;
    const e = new Error(msg);
    e.message = msg;
    e.code = body && body.code ? String(body.code) : String(status);
    e.status = status;
    e.details = (body && body.details) || null;
    e.hint = (body && body.hint) || null;
    e.name = status === 401 || status === 403 ? "AuthApiError" : "ApiError";
    return e;
  }

  // ---------- Sesión compartida por todos los clientes de la página ----------
  const auth = (function () {
    let session = null;
    try { session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (_) { session = null; }
    if (session && session.expires_at && session.expires_at * 1000 < Date.now()) session = null;
    const listeners = new Set();
    let recovering = null;

    function save(s) {
      session = s || null;
      try {
        if (session && session.type !== "recovery") localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        else if (!session) localStorage.removeItem(SESSION_KEY);
      } catch (_) {}
    }
    function emit(event) {
      const s = session;
      listeners.forEach((cb) => { setTimeout(() => { try { cb(event, s); } catch (e) { console.error(e); } }, 0); });
    }
    // Otras pestañas: si inicias o cierras sesión en una, las demás se enteran.
    window.addEventListener("storage", (ev) => {
      if (ev.key !== SESSION_KEY) return;
      try { session = JSON.parse(ev.newValue || "null"); } catch (_) { session = null; }
      emit(session ? "SIGNED_IN" : "SIGNED_OUT");
    });

    // Enlace de recuperación de contraseña: ...#fnafhs_recovery=<código>
    const m = /[#&]fnafhs_recovery=([A-Za-z0-9_\-]+)/.exec(location.hash || "");
    if (m) {
      history.replaceState(null, "", location.pathname + location.search);
      recovering = raw("POST", "/auth/verify", { token: m[1] }, null).then((r) => {
        save(r.session);
        emit("PASSWORD_RECOVERY");
      }).catch((e) => { console.error("Recuperación:", e); alert(e.message || "El enlace no es válido o ya venció."); });
    }

    return {
      get session() { return session; },
      token() { return session && session.access_token; },
      save, emit, listeners,
      ready() { return recovering || Promise.resolve(); },
    };
  })();

  async function raw(method, path, body, token, extraHeaders, rawBody) {
    const headers = Object.assign({}, extraHeaders || {});
    if (!rawBody) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = "Bearer " + token;
    let res;
    try {
      res = await fetch(API + path, {
        method, headers, cache: "no-store",
        body: rawBody ? rawBody : (body === undefined || method === "GET" ? undefined : JSON.stringify(body)),
      });
    } catch (e) {
      throw makeError({ message: "No hay conexión con el servidor.", code: "network" }, 0);
    }
    let data = null;
    const text = await res.text();
    if (text) { try { data = JSON.parse(text); } catch (_) { data = { message: text.slice(0, 200) }; } }
    if (!res.ok) {
      // Sesión vencida o inválida: se cierra para que la web vuelva al estado de visitante.
      if (res.status === 401 && token && auth.session && auth.token() === token) { auth.save(null); auth.emit("SIGNED_OUT"); }
      throw makeError(data, res.status);
    }
    return data;
  }

  function call(method, path, body, extraHeaders, rawBody) {
    return raw(method, path, body, auth.token(), extraHeaders, rawBody);
  }

  // ---------- Consultas (equivalente a PostgREST) ----------
  class Query {
    constructor(table) {
      this.req = { table, method: "select", filters: [], or: [], order: [] };
      this.mode = null; // 'single' | 'maybe'
    }
    select(columns, opts) {
      opts = opts || {};
      if (this.req.method === "select") {
        this.req.columns = columns || "*";
        if (opts.count) this.req.count = opts.count;
        if (opts.head) this.req.head = true;
      } else {
        this.req.returning = columns || "*";
      }
      return this;
    }
    insert(values, opts) { this.req.method = "insert"; this.req.values = values; if (opts && opts.count) this.req.count = opts.count; return this; }
    upsert(values, opts) {
      opts = opts || {};
      this.req.method = "upsert"; this.req.values = values;
      if (opts.onConflict) this.req.onConflict = opts.onConflict;
      if (opts.ignoreDuplicates) this.req.ignoreDuplicates = true;
      return this;
    }
    update(values) { this.req.method = "update"; this.req.values = values; return this; }
    delete() { this.req.method = "delete"; return this; }
    _f(col, op, val) { this.req.filters.push([col, op, val]); return this; }
    eq(c, v) { return this._f(c, "eq", v); }
    neq(c, v) { return this._f(c, "neq", v); }
    gt(c, v) { return this._f(c, "gt", v); }
    gte(c, v) { return this._f(c, "gte", v); }
    lt(c, v) { return this._f(c, "lt", v); }
    lte(c, v) { return this._f(c, "lte", v); }
    like(c, v) { return this._f(c, "like", v); }
    ilike(c, v) { return this._f(c, "ilike", v); }
    is(c, v) { return this._f(c, "is", v); }
    in(c, v) { return this._f(c, "in", Array.isArray(v) ? v : [v]); }
    contains(c, v) { return this._f(c, "cs", v); }
    not(c, op, v) {
      if (op === "in" && typeof v === "string") v = v.replace(/^\(|\)$/g, "").split(",").map((x) => x.trim().replace(/^"|"$/g, ""));
      if (v === "null") v = null;
      return this._f(c, "not." + op, v);
    }
    match(obj) { Object.keys(obj || {}).forEach((k) => this.eq(k, obj[k])); return this; }
    filter(c, op, v) { return op.startsWith("not.") ? this.not(c, op.slice(4), v) : this._f(c, op, v); }
    or(expr) { this.req.or.push(String(expr)); return this; }
    order(col, opts) {
      opts = opts || {};
      this.req.order.push([col, opts.ascending !== false, opts.nullsFirst === undefined ? null : !!opts.nullsFirst]);
      return this;
    }
    limit(n) { this.req.limit = n; return this; }
    range(from, to) { this.req.offset = from; this.req.limit = to - from + 1; return this; }
    single() { this.mode = "single"; return this; }
    maybeSingle() { this.mode = "maybe"; return this; }
    returns() { return this; }
    abortSignal() { return this; }
    throwOnError() { this._throw = true; return this; }

    async _run() {
      try {
        const r = await call("POST", "/query", this.req);
        let data = r ? r.data : null;
        const count = r && r.count !== undefined ? r.count : null;
        if (this.mode && Array.isArray(data)) {
          if (data.length > 1 || (this.mode === "single" && data.length === 0)) {
            const err = makeError({ code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned",
              details: `The result contains ${data.length} rows` }, 406);
            return { data: null, error: err, count, status: 406, statusText: "Not Acceptable" };
          }
          data = data[0] || null;
        }
        const status = this.req.method === "insert" || (this.req.method === "upsert") ? 201 : (data === null && this.req.method !== "select" ? 204 : 200);
        return { data, error: null, count, status, statusText: "OK" };
      } catch (e) {
        if (this._throw) throw e;
        return { data: null, error: e, count: null, status: e.status || 0, statusText: e.message };
      }
    }
    then(resolve, reject) { return this._run().then(resolve, reject); }
    catch(reject) { return this._run().catch(reject); }
    finally(fn) { return this._run().finally(fn); }
  }

  // ---------- "Tiempo real": consulta cada pocos segundos qué tablas cambiaron ----------
  const realtime = (function () {
    const subs = new Set(); // {table, event, cb}
    let versions = null, timer = null, busy = false;
    async function tick() {
      if (busy || !subs.size || document.hidden) return;
      busy = true;
      try {
        const r = await call("GET", "/changes");
        const v = (r && r.versions) || {};
        if (versions) {
          const changed = Object.keys(v).filter((t) => v[t] !== versions[t]);
          if (changed.length) {
            subs.forEach((s) => {
              if (changed.includes(s.table)) {
                try { s.cb({ schema: "public", table: s.table, eventType: "*", new: {}, old: {}, commit_timestamp: new Date().toISOString() }); }
                catch (e) { console.error(e); }
              }
            });
          }
        }
        versions = v;
      } catch (_) { /* sin conexión: se reintenta en el siguiente ciclo */ }
      finally { busy = false; }
    }
    function start() { if (!timer) { timer = setInterval(tick, POLL_MS); tick(); } }
    function stop() { if (!subs.size && timer) { clearInterval(timer); timer = null; } }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
    return { subs, start, stop };
  })();

  class Channel {
    constructor(name) { this.name = name; this.items = []; this.state = "closed"; }
    on(type, filter, cb) {
      if (type === "postgres_changes" && filter && filter.table) this.items.push({ table: filter.table, event: filter.event || "*", cb });
      return this;
    }
    subscribe(cb) {
      this.items.forEach((i) => realtime.subs.add(i));
      realtime.start();
      this.state = "joined";
      if (typeof cb === "function") setTimeout(() => cb("SUBSCRIBED"), 0);
      return this;
    }
    unsubscribe() {
      this.items.forEach((i) => realtime.subs.delete(i));
      realtime.stop();
      this.state = "closed";
      return Promise.resolve("ok");
    }
  }

  // ---------- Cliente ----------
  function createClient() {
    const channels = new Set();
    const client = {
      from(table) { return new Query(table); },
      async rpc(name, args) {
        try { return { data: await call("POST", "/rpc/" + encodeURIComponent(name), args || {}), error: null }; }
        catch (e) { return { data: null, error: e }; }
      },
      channel(name) { const c = new Channel(name); channels.add(c); return c; },
      removeChannel(c) { channels.delete(c); return c ? c.unsubscribe() : Promise.resolve("ok"); },
      removeAllChannels() { const all = [...channels]; channels.clear(); return Promise.all(all.map((c) => c.unsubscribe())); },
      getChannels() { return [...channels]; },
      auth: {
        async getSession() { await auth.ready(); return { data: { session: auth.session }, error: null }; },
        async getUser() {
          await auth.ready();
          if (!auth.token()) return { data: { user: null }, error: makeError({ message: "Auth session missing!", code: "session_missing" }, 400) };
          try { const r = await call("GET", "/auth/user"); return { data: { user: r.user }, error: null }; }
          catch (e) { return { data: { user: null }, error: e }; }
        },
        onAuthStateChange(cb) {
          auth.listeners.add(cb);
          auth.ready().then(() => setTimeout(() => { try { cb("INITIAL_SESSION", auth.session); } catch (e) { console.error(e); } }, 0));
          return { data: { subscription: { id: Math.random().toString(36).slice(2), unsubscribe() { auth.listeners.delete(cb); } } } };
        },
        async signInWithPassword(creds) {
          try {
            const r = await raw("POST", "/auth/signin", { email: creds.email, password: creds.password }, null);
            auth.save(r.session); auth.emit("SIGNED_IN");
            return { data: { session: r.session, user: r.user }, error: null };
          } catch (e) { return { data: { session: null, user: null }, error: e }; }
        },
        async signUp(creds) {
          try {
            const r = await raw("POST", "/auth/signup", { email: creds.email, password: creds.password, data: (creds.options && creds.options.data) || {} }, null);
            auth.save(r.session); auth.emit("SIGNED_IN");
            return { data: { session: r.session, user: r.user }, error: null };
          } catch (e) { return { data: { session: null, user: null }, error: e }; }
        },
        async signOut() { auth.save(null); auth.emit("SIGNED_OUT"); return { error: null }; },
        async updateUser(attrs) {
          try {
            const r = await call("POST", "/auth/user", attrs || {});
            if (r.session) auth.save(r.session);
            auth.emit("USER_UPDATED");
            return { data: { user: r.user }, error: null };
          } catch (e) { return { data: { user: null }, error: e }; }
        },
        async resetPasswordForEmail(email, opts) {
          try {
            await raw("POST", "/auth/recover", { email, redirectTo: (opts && opts.redirectTo) || location.href }, null);
            return { data: {}, error: null };
          } catch (e) { return { data: null, error: e }; }
        },
        async refreshSession() { return { data: { session: auth.session, user: auth.session && auth.session.user }, error: null }; },
      },
      storage: {
        from(bucket) {
          return {
            async upload(path, file, opts) {
              opts = opts || {};
              try {
                const q = opts.upsert ? "?upsert=1" : "";
                const r = await call("POST", `/storage/object/${encodeURIComponent(bucket)}/${String(path).split("/").map(encodeURIComponent).join("/")}${q}`,
                  undefined, { "Content-Type": opts.contentType || (file && file.type) || "application/octet-stream" }, file);
                return { data: r, error: null };
              } catch (e) { return { data: null, error: e }; }
            },
            getPublicUrl(path) {
              // Ruta relativa al dominio (sin el nombre del dominio), así sigue sirviendo si el sitio cambia de dominio.
              return { data: { publicUrl: `${new URL(API, location.href).pathname.replace(/\/+$/, "")}/storage/public/${encodeURIComponent(bucket)}/${String(path).split("/").map(encodeURIComponent).join("/")}` } };
            },
            async remove(paths) {
              try { return { data: await call("POST", `/storage/remove/${encodeURIComponent(bucket)}`, { paths }), error: null }; }
              catch (e) { return { data: null, error: e }; }
            },
          };
        },
      },
    };
    return client;
  }

  window.supabase = { createClient };
  window.FNAFHSDB = { createClient, api: API };
})();
