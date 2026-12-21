/* premi.js: pagina Premi (premi.html)

   Regole
   1. Premi: ogni nodo Award con titolo. Destinatari: awardedTo, receivedAward, received
      (KG.recipients); l'autore e gli eventi non contano.
   2. Ordine: dal premio più recente; senza data in fondo. Data del premio: la sua oppure,
      se manca, quella più recente degli eventi in cui è stato assegnato (KG.awardDate).
      La data mostrata nella timeline è però solo quella del premio.
   3. Tre viste (?vista=opere, ?vista=pubblicazioni; senza indirizzo: timeline):
      - Timeline (predefinita): un premio per riga. Sinistra: bollino col logo e, sotto, la data del premio.
        Centro: titolo, sottotitolo, categoria, risultato, istituzioni, caption del premio (con titoletto).
        Destra: una card per ogni destinatario e la card "Eventi" con i link alle pagine degli eventi.
      - Opere: una riga per ogni opera premiata (non pubblicazione): opera | riconoscimenti | pubblicazioni.
      - Pubblicazioni: una riga per ogni pubblicazione premiata in quanto tale: pubblicazione | riconoscimenti.
   4. Link: una pubblicazione porta alla sua scheda; un'opera senza pubblicazioni porta alla propria scheda
      (pubblicazione.html); un'opera già pubblicata non è cliccabile (lo sono le sue pubblicazioni).
   5. Copertina: solo quella propria (cover); senza, la card non ha il riquadro.
   6. I progetti (Project) non compaiono qui: i loro premi sono nella scheda del progetto.
   7. La vista Pubblicazioni compare solo se c'è almeno una pubblicazione premiata.
   8. Telefono: timeline con solo bollino, data, premio, risultato e opera; il resto (sottotitolo, categoria,
      istituzioni, caption, eventi) in un accordion. Opere e Pubblicazioni: solo il nome, il resto si apre.
      Gli elementi dell'accordion hanno la classe pr-extra e il pulsante pr-toggle.
   9. Contatori sotto i pulsanti, diversi per vista: blocchi tra i commenti INIZIO/FINE CONTATORI (vedi contatori.js). */

let awards = [];   // premi ordinati
let workRows = []; // [{ node, awards, last, pubs }] per la vista Opere
let pubRows = [];  // [{ node, awards, last }] per la vista Pubblicazioni

/* ===== Dati ===== */

const uniqueById = list => [...new Map(list.map(n => [n["@id"], n])).values()];
const byDateDesc = (a, b) => (KG.date(b)?.sort ?? -1) - (KG.date(a)?.sort ?? -1);

// Pubblicazioni di un destinatario (opera o pubblicazione)
function publicationsOf(node) {
  if (KG.isType(node, "Publication")) return [node];
  return uniqueById([...KG.publications(node), ...KG.collections(node)])
    .filter(p => KG.first(p, "title")).sort(byDateDesc);
}

// Scheda di destinazione: la pubblicazione, o l'opera se non ha pubblicazioni; altrimenti nessun link
function targetOf(node) {
  const isPub = KG.isType(node, "Publication");
  return isPub || !publicationsOf(node).length ? "pubblicazione.html?id=" + KG.id(node) : null;
}

// Copertina propria (senza ripiego su quella della pubblicazione); null se manca o non si carica
function ownCover(node, title) {
  const url = KG.firstUsable(node, "cover");
  if (!url) return null;
  const box = el("div", "pr-cover");
  const img = new Image();
  img.alt = "Copertina di " + title;
  img.loading = "lazy";
  img.onerror = () => box.remove();
  img.src = url;
  box.append(img);
  return box;
}

// Categoria leggibile ("racconto", "antologia", ...)
const categoryOf = node => KG.values(node, "category").join(" · ");

/* ===== Elementi comuni ===== */

// Card orizzontale di un'opera o pubblicazione: copertina (se c'è), categoria, titolo
function workCard(node, extraClass = "") {
  const title = KG.first(node, "title");
  const href = targetOf(node);
  const card = el(href ? "a" : "div", "pr-card " + extraClass);
  if (href) card.href = href;

  const cover = ownCover(node, title);
  const body = el("div", "pr-card-body");
  const cat = categoryOf(node);
  if (cat) body.append(el("span", "pr-cat", cat));
  body.append(el("span", "pr-card-title", title));

  if (cover) card.append(cover);
  card.append(body);
  return card;
}

// Voce di pubblicazione: miniatura, titolo, editore e anno
function pubItem(pub) {
  const a = el("a", "pr-pub");
  a.href = "pubblicazione.html?id=" + KG.id(pub);
  a.append(thumb(KG.cover(pub)));

  const text = el("span", "pr-pub-text");
  text.append(el("span", "pr-pub-title", KG.first(pub, "title")));
  const dt = KG.date(pub);
  const ctx = [KG.first(pub, "publisher"), dt && dt.y].filter(Boolean).join(", ");
  if (ctx) text.append(el("span", "pr-pub-ctx", ctx));
  a.append(text);
  return a;
}

/* ===== Vista Timeline ===== */

// Bollino: logo (cover) del premio dentro un cerchio; senza logo, coppa o nastro in base al risultato
function awardBadge(award) {
  const won = (KG.first(award, "outcome") || "").trim().toLowerCase() === "vincitore";
  const badge = el("div", "pr-badge");
  const empty = () => { badge.classList.add("is-empty"); badge.replaceChildren(el("i", "bi " + (won ? "bi-trophy" : "bi-award"))); };

  const url = KG.firstUsable(award, "cover");
  if (!url) { empty(); return badge; }
  const img = new Image();
  img.alt = "Logo di " + KG.first(award, "title");
  img.onerror = empty;
  img.src = url;
  badge.append(img);
  return badge;
}

// Card "Eventi": gli eventi in cui il premio è stato assegnato, ognuno con il link alla sua pagina
function eventsCard(award) {
  const events = KG.refs(award, "awardedAt").filter(e => KG.first(e, "title")).sort(byDateDesc);
  if (!events.length) return null;

  const box = el("div", "pr-events pr-extra");
  box.append(el("h4", "pr-events-title", "Eventi"));
  const list = el("ul", "list-unstyled mb-0");
  events.forEach(e => {
    const li = el("li");
    const dt = KG.date(e);
    if (dt) li.append(el("span", "pr-event-date", KG.formatDate(dt, true)));
    const a = el("a", null, KG.first(e, "title"));
    a.href = "evento.html?id=" + KG.id(e);
    li.append(a);
    list.append(li);
  });
  box.append(list);
  return box;
}

// Riga di un premio: [bollino e data] [testo] [opere ed eventi]
function awardRow(award) {
  const rowEl = el("article", "pr-award");

  // Sinistra: bollino e, sotto, la data del premio (solo la sua, mai quella degli eventi)
  const lead = el("div", "pr-lead");
  lead.append(awardBadge(award));
  const dt = KG.date(award);
  if (dt) lead.append(el("p", "pr-lead-date", KG.formatDate(dt, true)));

  // Centro: titolo, sottotitolo, categoria, risultato, istituzioni
  const text = el("div", "pr-award-text");
  text.append(el("h3", "pr-award-title", KG.first(award, "title")));
  const subtitle = KG.first(award, "subtitle");
  if (subtitle) text.append(el("p", "pr-award-sub pr-extra", subtitle));
  const category = KG.values(award, "category").join(" · ");
  if (category) text.append(el("span", "pr-cat pr-extra", category));

  const outcome = KG.first(award, "outcome");
  if (outcome) {
    const won = outcome.trim().toLowerCase() === "vincitore";
    const p = el("p", "pr-outcome");
    p.append(el("i", "bi " + (won ? "bi-trophy" : "bi-award")), outcome);
    text.append(p);
  }
/*  text.append(toggleButton("Dettagli")); */
  KG.values(award, "institution").forEach(name => {
    const p = el("p", "pr-inst pr-extra");
    p.append(el("i", "bi bi-bank"), name);
    text.append(p);
  });

  // Caption del premio (di solito la motivazione), ognuna col suo titoletto
  KG.descriptions(award).forEach(d => {
    const box = el("div", "pr-caption pr-extra");
    if (d.title) box.append(el("h4", "pr-caption-title", d.title));
    if (d.content) box.append(el("p", null, d.content));
    text.append(box);
  });

  // Destra: una card per destinatario, poi la card degli eventi
  const side = el("div", "pr-award-side");
  KG.recipients(award).forEach(node => side.append(workCard(node)));
  const events = eventsCard(award);
  if (events) side.append(events);

  rowEl.append(lead, text, side);
  return rowEl;
}

function renderTimeline() {
  $("vista-timeline").replaceChildren(...awards.map(awardRow));
}

/* ===== Viste Opere e Pubblicazioni ===== */

// Raggruppa i premi per destinatario: [{ node, awards (dal più recente), last }], dal premio più recente
function groupByRecipient(keep) {
  const map = new Map();
  awards.forEach(a => KG.recipients(a).filter(keep).forEach(n => {
    if (!map.has(n["@id"])) map.set(n["@id"], { node: n, awards: [] });
    map.get(n["@id"]).awards.push(a);
  }));
  return [...map.values()]
    .map(r => ({ ...r, awards: KG.sortAwards(r.awards), last: Math.max(...r.awards.map(a => KG.awardSort(a))) }))
    .sort((a, b) => b.last - a.last);
}

function buildRows() {
  workRows = groupByRecipient(n => !KG.isType(n, "Publication")).map(r => ({ ...r, pubs: publicationsOf(r.node) }));
  pubRows = groupByRecipient(n => KG.isType(n, "Publication"));
}

// Pulsante dell'accordion (solo telefono); lo script in fondo apre e chiude la riga
function toggleButton(label) {
  const b = el("button", "pr-toggle d-md-none");
  b.type = "button";
  b.setAttribute("aria-expanded", "false");
  if (label) b.append(label);
  else b.setAttribute("aria-label", "Mostra i dettagli");
  b.append(el("i", "bi bi-chevron-down"));
  return b;
}

// Cella con etichetta (visibile solo su telefono, dove le colonne si impilano)
function cell(label, extra = false) {
  const c = el("div", "pr-cell" + (extra ? " pr-extra" : ""));
  c.append(el("span", "pr-label d-md-none", label));
  return c;
}

function awardsCell(r) {
  const c = cell("Riconoscimenti", true);
  const list = el("ul", "list-unstyled mb-0");
  r.awards.forEach(a => list.append(awardItem(a, true)));
  c.append(list);
  return c;
}

function renderWorkRows() {
  $("pr-rows-opere").replaceChildren(...workRows.map(r => {
    const row = el("article", "pr-row");

    const work = cell("Opera");
    work.classList.add("pr-head-cell");
    work.append(workCard(r.node), toggleButton());

    const pubs = cell("Pubblicazioni", true);
    if (r.pubs.length) r.pubs.forEach(p => pubs.append(pubItem(p)));
    else pubs.append(el("span", "pr-none", "Non pubblicata"));

    row.append(work, awardsCell(r), pubs);
    return row;
  }));
}

function renderPubRows() {
  $("pr-rows-pubblicazioni").replaceChildren(...pubRows.map(r => {
    const row = el("article", "pr-row is-two");
    const pub = cell("Pubblicazione");
    pub.classList.add("pr-head-cell");
    pub.append(workCard(r.node), toggleButton());
    row.append(pub, awardsCell(r));
    return row;
  }));
}

/* ===== Selettore di vista ===== */

const VIEWS = ["timeline", "opere", "pubblicazioni"];

function setView(view, push = true) {
  VIEWS.forEach(v => { $("vista-" + v).hidden = v !== view; });
  document.querySelectorAll(".pr-switch [data-view]").forEach(b => {
    const on = b.dataset.view === view;
    b.classList.toggle("is-active", on);
    b.setAttribute("aria-pressed", on);
  });
  if (push) history.replaceState(null, "", location.pathname + (view === "timeline" ? "" : "?vista=" + view));

  /* INIZIO CONTATORI */
  if (typeof showCounters === "function") showCounters(counterItems(view));
  /* FINE CONTATORI */
}

/* INIZIO CONTATORI: valori per vista, calcolati sui dati; per rimuoverli eliminare questo blocco */
const isWin = a => (KG.first(a, "outcome") || "").trim().toLowerCase() === "vincitore";

function counterItems(view) {
  const count = (list, label) => ({ n: list.length, label });
  if (view === "opere") {
    const aw = uniqueById(workRows.flatMap(r => r.awards));
    const pubs = uniqueById(workRows.flatMap(r => r.pubs));
    return [count(workRows, "opere premiate"), count(aw, "riconoscimenti ricevuti"),
            count(aw.filter(isWin), "vittorie"), count(pubs, "pubblicazioni di opere premiate")];
  }
  if (view === "pubblicazioni") {
    const aw = uniqueById(pubRows.flatMap(r => r.awards));
    return [count(pubRows, "pubblicazioni premiate"), count(aw, "riconoscimenti ricevuti"), count(aw.filter(isWin), "vittorie")];
  }
  // timeline: tutto, in totale
  return [{ n: workRows.length + pubRows.length, label: "opere premiate" }, count(awards, "riconoscimenti ricevuti"),
          count(awards.filter(isWin), "vittorie")];
}
/* FINE CONTATORI */

(async function () {
  const status = $("pr-status");
  try {
    await KG.load();
  } catch (err) {
    console.error(err);
    status.textContent = "Non è stato possibile caricare i riconoscimenti.";
    status.hidden = false;
    return;
  }

  // Esclusi i premi assegnati solo a progetti (compaiono nella scheda del progetto)
  const onlyProjects = a => { const r = KG.recipients(a, true); return r.length && r.every(n => KG.isType(n, "Project")); };
  awards = KG.sortAwards(KG.ofType("Award").filter(a => KG.first(a, "title") && !onlyProjects(a)));
  if (!awards.length) {
    status.textContent = "Nessun riconoscimento disponibile.";
    status.hidden = false;
    return;
  }

  buildRows();
  renderTimeline();
  renderWorkRows();
  renderPubRows();

  // Senza pubblicazioni premiate la vista non compare (né il suo pulsante)
  document.querySelector('.pr-switch [data-view="pubblicazioni"]').hidden = !pubRows.length;

  document.querySelectorAll(".pr-switch [data-view]").forEach(b =>
    b.addEventListener("click", () => setView(b.dataset.view)));
  const wanted = new URLSearchParams(location.search).get("vista");
  const available = v => VIEWS.includes(v) && (v !== "pubblicazioni" || pubRows.length > 0);
  setView(available(wanted) ? wanted : "timeline", false);

  // Accordion su telefono: apre e chiude i dettagli della riga
  document.addEventListener("click", e => {
    const b = e.target.closest(".pr-toggle");
    if (!b) return;
    const open = b.closest(".pr-award, .pr-row").classList.toggle("is-open");
    b.setAttribute("aria-expanded", open);
  });
})();
