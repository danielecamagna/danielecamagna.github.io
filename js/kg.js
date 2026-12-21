/* kg.js: carica il knowledge graph (JSON-LD) e offre funzioni per interrogarlo.
   Si usa in tutte le pagine. */

const ONT  = "http://github.com/danielecamagna/ontology/";        // prefisso delle proprietà
const DATA = "http://github.com/danielecamagna/knowledge-graph/"; // prefisso degli individui

// Domini usati come segnaposto nel grafo (link non ancora definitivi): vengono ignorati
const PLACEHOLDER_HOSTS = ["njh.me"];

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
              "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

const KG = {
  nodes: new Map(), // tutti i nodi del grafo, indicizzati per @id

  /* ----- Caricamento e accesso ai nodi ----- */

  // Legge il file JSON-LD e indicizza i nodi
  async load(url = "data/knowledge-graph.json") {
    const res = await fetch(url, { cache: "no-cache" }); // ricontrolla ogni volta se il file è cambiato
    if (!res.ok) throw new Error("Impossibile leggere " + url);
    const json = await res.json();
    const graph = Array.isArray(json) ? json : (json["@graph"] || []);
    graph.forEach(n => this.nodes.set(n["@id"], n));
  },

  // Trova un nodo: accetta l'id breve ("vallecupola") o l'IRI completo
  node(id) {
    const full = /^(https?:|_:)/.test(id) ? id : DATA + id;
    return this.nodes.get(full);
  },

  // Id breve di un nodo (la parte dopo il prefisso degli individui)
  id(node) {
    return node["@id"].replace(DATA, "");
  },

  // Tutti i nodi di una classe (es. "Event")
  ofType(type) {
    return [...this.nodes.values()].filter(n => (n["@type"] || []).includes(ONT + type));
  },

  /* ----- Lettura delle proprietà ----- */

  // Tutti i valori di una proprietà (lista vuota se assente)
  values(node, prop) {
    if (!node) return [];
    return (node[ONT + prop] || []).map(v => v["@value"] ?? v["@id"]);
  },

  // Primo valore di una proprietà (undefined se assente)
  first(node, prop) {
    return this.values(node, prop)[0];
  },

  // Nodi collegati tramite una proprietà (es. hasManifestation, partOf)
  refs(node, prop) {
    return this.values(node, prop).map(id => this.nodes.get(id)).filter(Boolean);
  },

  // Nodi che puntano a "id" tramite una proprietà (collegamento inverso)
  referrers(id, prop) {
    return [...this.nodes.values()].filter(n => this.values(n, prop).includes(id));
  },

  /* ----- Link e immagini ----- */

  // Vero se il link è utilizzabile (non vuoto, non segnaposto)
  usable(url) {
    if (String(url).startsWith("_:")) return false; // id di nodo anonimo, non un link
    try {
      const u = new URL(url, location.href);
      return /^https?:$/.test(u.protocol) && !PLACEHOLDER_HOSTS.includes(u.hostname);
    } catch {
      return false;
    }
  },

  // Primo valore utilizzabile di una proprietà (es. un cover valido)
  firstUsable(node, prop) {
    return this.values(node, prop).find(u => this.usable(u));
  },

  /* ----- Opere e pubblicazioni ----- */

  // Vero se il nodo è della classe indicata (es. "Publication")
  isType(node, type) {
    return (node["@type"] || []).includes(ONT + type);
  },

  // Copertine disponibili di un'opera, in ordine di priorità: 1) proprie,
  // 2) delle pubblicazioni dirette (hasManifestation, nell'ordine del JSON),
  // 3) delle antologie che la contengono (partOf). La prima è la principale
  covers(node, seen = new Set()) {
    if (!node || seen.has(node["@id"])) return []; // evita cicli
    seen.add(node["@id"]);
    const list = this.values(node, "cover").filter(u => this.usable(u));
    for (const prop of ["hasManifestation", "partOf"]) {
      for (const linked of this.refs(node, prop)) list.push(...this.covers(linked, seen));
    }
    return [...new Set(list)];
  },

  // Copertina principale (null se non ce ne sono)
  cover(node) {
    return this.covers(node)[0] ?? null;
  },

  // Pubblicazioni dirette di un'opera
  publications(node) {
    return this.refs(node, "hasManifestation");
  },

  // Nodi che contengono l'opera (partOf, anche su più livelli)
  containers(node, seen = new Set()) {
    const out = [];
    for (const c of this.refs(node, "partOf")) {
      if (seen.has(c["@id"])) continue;
      seen.add(c["@id"]);
      out.push(c, ...this.containers(c, seen));
    }
    return out;
  },

  // Pubblicazioni delle antologie che contengono l'opera
  collections(node) {
    const pubs = this.containers(node)
      .flatMap(c => this.isType(c, "Publication") ? [c] : this.publications(c));
    return [...new Map(pubs.map(p => [p["@id"], p])).values()];
  },

  // Opere contenute in un'antologia
  worksIn(pub) {
    const holders = [pub, ...this.referrers(pub["@id"], "hasManifestation")];
    const works = holders.flatMap(h => this.referrers(h["@id"], "partOf"));
    return [...new Map(works.map(w => [w["@id"], w])).values()];
  },

  // Opere di una pubblicazione: quelle che la hanno come hasManifestation
  // e quelle contenute in essa (antologia)
  worksOf(pub) {
    const direct = this.referrers(pub["@id"], "hasManifestation");
    const all = [...direct, ...this.worksIn(pub)].filter(w => this.isType(w, "CreativeWork"));
    return [...new Map(all.map(w => [w["@id"], w])).values()];
  },

  // Pubblicazione a cui rimandare per un'opera: la prima diretta, altrimenti la prima antologia
  mainPublication(work) {
    return this.publications(work)[0] ?? this.collections(work)[0] ?? null;
  },

  // Pubblicazione leggibile online: open = true e resourceLink utilizzabile
  readLink(pub) {
    const open = this.first(pub, "open");
    return open === true || open === "true" ? this.firstUsable(pub, "resourceLink") : null;
  },

  // Data di un premio: la sua, altrimenti la più recente tra gli eventi in cui è stato assegnato
  awardSort(award) {
    const own = this.date(award)?.sort;
    if (own) return own;
    return Math.max(-1, ...this.refs(award, "awardedAt").map(e => this.date(e)?.sort ?? -1));
  },

  // ----- Eventi: luogo, orario preciso e stato rispetto a oggi -----

  statusLabels: { future: "Prossimamente", today: "Oggi", past: "Passato" },

  // Luogo: place può avere più valori, un testo e/o il link a una mappa
  placeInfo(node) {
    const isMap = v => {
      try {
        const u = new URL(v);
        const h = u.hostname.replace(/^www\./, "");
        return h === "maps.app.goo.gl" || h === "maps.apple.com" || h.endsWith("openstreetmap.org") || /^maps\.google\./.test(h)
          || ((h.endsWith("google.com") || h === "goo.gl") && /^\/maps/.test(u.pathname));
      } catch { return false; }
    };
    const vals = this.values(node, "place");
    return { text: vals.find(v => !isMap(v)) || null, maps: vals.find(isMap) || null };
  },

  // Istante preciso da "AAAA-MM-GGTHH:MM" (con o senza fuso; senza fuso vale l'ora di Roma)
  parseInstant(text) {
    text = (text || "").trim();
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?(Z|[+-]\d{2}:\d{2})?$/.exec(text);
    if (!m) return null;
    if (m[6]) { const d = new Date(text); return isNaN(d) ? null : d; }

    const [y, mo, d, h, mi] = m.slice(1, 6).map(Number);
    const wall = Date.UTC(y, mo - 1, d, h, mi);
    const offset = t => {                         // scarto di Roma rispetto a UTC (in minuti) all'istante t
      const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Rome", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit"
      }).formatToParts(new Date(t)).map(x => [x.type, x.value]));
      return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(t / 60000) * 60000) / 60000;
    };
    return new Date(wall - offset(wall - offset(wall) * 60000) * 60000);
  },

  // Inizio e fine precisi di un evento ({ start, end|null }), oppure null se le date non hanno l'ora
  timeInfo(node) {
    const list = this.values(node, "date").filter(v => /T\d{2}:\d{2}/.test(v))
      .map(v => this.parseInstant(v)).filter(Boolean).sort((a, b) => a - b);
    return list.length ? { start: list[0], end: list[1] || null } : null;
  },

  // "18:30" oppure "18:30 – 20:00" (fine nello stesso giorno)
  timeText(ti) {
    const hm = d => d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Rome" });
    const day = d => d.toLocaleDateString("it-IT", { timeZone: "Europe/Rome" });
    return ti.end && day(ti.end) === day(ti.start) ? `${hm(ti.start)} – ${hm(ti.end)}` : hm(ti.start);
  },

  // "future" | "today" | "past" rispetto a oggi; null se il periodo incompleto (mese, anno) contiene oggi
  eventStatus(node) {
    const now = new Date();
    const romeDay = d => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" }); // "AAAA-MM-GG"
    const ti = this.timeInfo(node);
    if (ti) {
      const end = ti.end || new Date(ti.start.getTime() + 3600000);
      if (now > end) return "past";
      return romeDay(ti.start) === romeDay(now) ? "today" : "future";
    }
    const dt = this.date(node);
    if (!dt) return null;
    const today = +romeDay(now).replaceAll("-", "");
    const first = dt.y * 10000 + (dt.m || 1) * 100 + (dt.d || 1);
    const last = dt.d ? first : dt.m ? dt.y * 10000 + dt.m * 100 + 31 : dt.y * 10000 + 1231;
    if (last < today) return "past";
    if (first > today) return "future";
    return dt.d ? "today" : null;
  },

  // Data da mostrare per un premio: la sua, altrimenti quella più recente tra gli eventi
  // in cui è stato assegnato (null se non ce n'è nessuna)
  awardDate(award) {
    const own = this.date(award);
    if (own) return own;
    return this.refs(award, "awardedAt").map(e => this.date(e)).filter(Boolean)
      .sort((a, b) => b.sort - a.sort)[0] ?? null;
  },

  // Chi ha ricevuto un premio: indicato dal premio (awardedTo) o dal destinatario
  // (receivedAward, received). L'autore e gli eventi non contano come destinatari
  recipients(award, withProjects = false) {
    const id = award["@id"];
    const found = [
      ...this.refs(award, "awardedTo"),
      ...this.referrers(id, "receivedAward"), ...this.referrers(id, "received")
    ];
    return [...new Map(found.map(n => [n["@id"], n])).values()]
      .filter(n => this.first(n, "title") && !this.isType(n, "Author") && !this.isType(n, "Event")
        && (withProjects || !this.isType(n, "Project")));
  },

  // Premi dal più recente al più remoto (quelli senza data in fondo)
  sortAwards(list) {
    return [...list].sort((a, b) => this.awardSort(b) - this.awardSort(a));
  },

  // Premi di un'opera: indicati dal premio (awardedTo) o dall'opera (receivedAward, received)
  awardsOf(node) {
    const found = [
      ...this.referrers(node["@id"], "awardedTo"),
      ...this.refs(node, "receivedAward"), ...this.refs(node, "received")
    ];
    return [...new Map(found.map(a => [a["@id"], a])).values()].filter(a => this.first(a, "title"));
  },

  /* ----- Date ----- */

  // Legge la data (completa, solo anno-mese o solo anno). Restituisce null se assente
  // Legge una data "AAAA", "AAAA-MM" o "AAAA-MM-GG"
  parseDate(text) {
    const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(text || "");
    if (!m) return null;
    const y = +m[1], mo = +(m[2] || 0), d = +(m[3] || 0);
    return {
      y, m: mo, d,
      sort: y * 10000 + mo * 100 + d,      // per ordinare
      group: mo ? `${y}-${m[2]}` : String(y) // per raggruppare per mese
    };
  },
  date(node) {
    return this.parseDate(this.first(node, "date"));
  },
  // Tutte le date di un nodo, dalla più antica (un progetto può avere inizio e fine)
  dates(node) {
    return this.values(node, "date").map(v => this.parseDate(v)).filter(Boolean).sort((a, b) => a.sort - b.sort);
  },
  // Periodo come testo: "marzo 2023 – giugno 2024"; con una sola data "dal ..." se in corso
  period(node, withMonth = true) {
    const d = this.dates(node);
    if (!d.length) return null;
    const f = x => (withMonth ? this.formatDate(x, false) : String(x.y));
    const a = f(d[0]), b = f(d[d.length - 1]);
    if (a !== b) return `${a} – ${b}`;
    return /in corso/i.test(this.first(node, "status") || "") ? "dal " + a : a;
  },
  // Mese abbreviato con l'iniziale maiuscola ("Nov")
  monthShort(m) {
    const s = MESI[m - 1].slice(0, 3);
    return s[0].toUpperCase() + s.slice(1);
  },
  formatDate(dt, withDay = true) {
    if (dt.d && withDay) return `${dt.d} ${MESI[dt.m - 1]} ${dt.y}`;
    if (dt.m) return `${MESI[dt.m - 1]} ${dt.y}`;
    return String(dt.y);
  },

  /* ----- Descrizione ----- */

  // Tutte le descrizioni (nodi Caption) di un nodo: [{ title, content }].
  // Alcuni nodi usano "caption" al posto di "content": si leggono entrambi
  descriptions(node) {
    return this.refs(node, "hasDescription")
      .map(d => ({
        title: this.first(d, "title"),
        content: this.first(d, "content") ?? this.first(d, "caption")
      }))
      .filter(d => d.title || d.content);
  },

  // Prima descrizione, oppure null
  description(node) {
    return this.descriptions(node)[0] ?? null;
  },

  /* ----- Eventi ----- */

  // Tutti gli eventi con titolo, dal più recente al più remoto (senza data in fondo)
  events() {
    return this.ofType("Event")
      .filter(n => this.first(n, "title"))
      .sort((a, b) => (this.date(b)?.sort ?? -1) - (this.date(a)?.sort ?? -1));
  }
};
