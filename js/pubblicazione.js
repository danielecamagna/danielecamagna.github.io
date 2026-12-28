/* pubblicazione.js: riempie pubblicazione.html con la pubblicazione indicata nell'indirizzo (?id=...)

   Regole
   1. Sinistra della copertina: titolo, sottotitolo, autore, editore, data, categoria.
      Destra: ISBN, DOI, URI, "Contiene", Leggi (o link alla risorsa), pulsanti di acquisto con i loghi dei negozi.
   2. "Leggi" compare solo con open = true. Su desktop la copertina si trasforma nel lettore
      (metà centrale della pagina, con schermo intero); su telefono e dispositivi touch apre direttamente la fonte.
   3. Opere di una pubblicazione: quelle che la hanno come hasManifestation e quelle contenute (antologia).
      "Contiene": le opere contenute, con la categoria al posto del tipo. Hanno un link solo se hanno una
      pubblicazione propria.
   4. Riconoscimenti: della pubblicazione e delle sue opere, dal più recente (un premio senza data
      usa la data degli eventi in cui è stato assegnato). Ed eventi di presentazione: delle stesse.
   5. Elementi correlati: solo nodi collegati con relatedTo (in entrambe le direzioni) alla pubblicazione
      o alle sue opere. Hanno un link solo se esiste una scheda di destinazione.
   6. Video: media della pubblicazione, delle sue opere, degli eventi in cui è presentata,
      dei premi ricevuti e degli eventi in cui sono stati assegnati.
      Galleria e articoli: relatedImage e media della pubblicazione e delle sue opere.
   7. Progetto collegato: i Project che la indicano come hasDocumentation.
   8. Riconoscimenti: quelli della pubblicazione (e delle opere con lo stesso titolo) senza etichetta;
      quelli di ogni altra opera contenuta sotto "Riconoscimenti a <titolo>".
   9. Un'opera non pubblicata usa lo stesso template, senza i campi che non ha (editore, ISBN, acquisto...).
  10. Scheda "piatta" (opere non pubblicate, spettacoli): fascia di stelle sotto l'header e copertina nella sua
      proporzione, come i progetti. Se l'elemento ha un video (media con shows/isAbout), il tasto play sulla
      copertina lo apre al posto della copertina (YouTube o file .mp4/.webm).
  11. Spettacolo: un elemento collegato con relatedTo e category "spettacolo" ha un pulsante sotto "Leggi".
   Le parti comuni con progetto.html sono in scheda.js. */

// Collegati (relatedTo) con una di queste categorie diventano un pulsante sotto "Leggi"
// (compaiono comunque anche tra gli Elementi correlati)
const SHOW_CATEGORIES = ["spettacolo", "corto"];

// Logo dei negozi riconosciuti (file in assets/); gli altri negozi compaiono con il nome
const STORES = [["amazon", "Amazon"], ["amzn", "Amazon"], ["ibs", "IBS"], ["feltrinelli", "Feltrinelli"],
                ["mondadori", "Mondadori Store"], ["libraccio", "Libraccio"], ["hoepli", "Hoepli"]];
const STORE_LOGOS = { "Amazon": "assets/amazon-logo-white.svg", "IBS": "assets/ibs-logo.svg" };

function storeName(url) {
  const host = new URL(url).hostname;
  const found = STORES.find(([key]) => host.includes(key));
  return found ? found[1] : host.replace(/^www\./, "");
}

// Autore: testo, oppure IRI di un individuo ("…/DanieleCamagna" diventa "Daniele Camagna")
function authorName(v) {
  if (!/^https?:/.test(v)) return v;
  return decodeURIComponent(v.split("/").pop()).replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2");
}

const doiLink = v => (/^https?:/.test(v) ? v : "https://doi.org/" + v);

/* ----- Testata: copertina, dati e pulsanti ----- */

// Pulsante di acquisto: logo del negozio se disponibile, altrimenti il nome
function buyButton(url) {
  const name = storeName(url);
  const a = el("a", "btn-buy");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  a.setAttribute("aria-label", "Acquista su " + name);
  if (STORE_LOGOS[name]) {
    const img = new Image();
    img.src = STORE_LOGOS[name];
    img.alt = name;
    a.append(img);
  } else {
    a.append(name);
  }
  return a;
}

function renderHead(pub, contained) {
  const title = KG.first(pub, "title");
  document.title = title + " | Daniele Camagna";
  $("pub-title").textContent = title;
  const subtitle = KG.first(pub, "subtitle");
  $("pub-subtitle").textContent = subtitle || "";
  $("pub-subtitle").hidden = !subtitle;

  // Colonna di sinistra
  const left = $("pub-fields");
  const authors = KG.values(pub, "hasAuthor").map(authorName).join(", ");
  const dt = KG.date(pub);
  addField(left, "Autore", authors);
  addField(left, "Editore", KG.first(pub, "publisher"));
  addField(left, "Data", dt && KG.formatDate(dt));
  addField(left, "Categoria", chips(KG.values(pub, "category")));

  // Colonna di destra
  const right = $("pub-links");
  const doi = KG.first(pub, "doi");
  const uri = KG.firstUsable(pub, "uri");
  addField(right, "ISBN", KG.first(pub, "isbn"));
  addField(right, "DOI", doi && extLink(doiLink(doi), doi));
  addField(right, "URI", uri && extLink(uri, new URL(uri).hostname.replace(/^www\./, "")));

  if (contained.length) right.append(containsBlock(contained));

  const read = KG.readLink(pub);
  const info = KG.firstUsable(pub, "resourceLink");
  const actions = el("div", "pub-actions");
  if (read && isTouchLayout()) {
    actions.append(linkButton(read, "Leggi", "bi-book-half", true)); // su telefono: direttamente alla fonte
  } else if (read) {
    const b = el("button", "btn-store is-primary");
    b.type = "button";
    b.append(el("i", "bi bi-book-half"), "Leggi");
    b.addEventListener("click", () => openReader(read));
    actions.append(b);
  } else if (info) {
    actions.append(linkButton(info, "Maggiori informazioni", "bi-box-arrow-up-right"));
  }
  // Spettacolo (o altre categorie di SHOW_CATEGORIES) collegato: pulsante verso la sua scheda
  const related = unique([...KG.refs(pub, "relatedTo"), ...KG.referrers(pub["@id"], "relatedTo")]);
  related.filter(n => KG.first(n, "title") && SHOW_CATEGORIES.includes((KG.first(n, "category") || "").toLowerCase())).forEach(n => {
    const cat = KG.first(n, "category");
    const a = el("a", "btn-store");
    a.href = "pubblicazione.html?id=" + KG.id(n);
    a.append(el("i", "bi bi-play-circle"), cat[0].toUpperCase() + cat.slice(1));
    if (actions.children.length) actions.append(el("br"));   // va a capo
    actions.append(a);
  });
  if (actions.children.length) right.append(actions);

  // Progetti che hanno questa pubblicazione come documentazione
  const projects = KG.referrers(pub["@id"], "hasDocumentation").filter(n => KG.isType(n, "Project") && KG.first(n, "title"));
  if (projects.length) {
    const list = el("div");
    projects.forEach(n => {
      const a = el("a", null, KG.first(n, "title"));
      a.href = "progetto.html?id=" + KG.id(n);
      list.append(a, el("br"));
    });
    addField(right, "Progetto collegato", list);
  }

  const buys = KG.values(pub, "purchaseLink").filter(u => KG.usable(u));
  if (buys.length) {
    const row = el("div", "pub-buy");
    buys.forEach(u => row.append(buyButton(u)));
    addField(right, "Acquista online", row);
  }
}

// Sezione "Contiene": le opere dentro la pubblicazione, con la loro categoria
function containsBlock(works) {
  const box = el("div", "pub-field pub-contains");
  box.append(el("p", "pub-label", "Contiene"));
  const list = el("ul", "contains-list list-unstyled");
  works.forEach(w => {
    const own = KG.publications(w)[0]; // link solo se l'opera ha una pubblicazione propria
    const row = el(own ? "a" : "div", "contains-item");
    if (own) row.href = "pubblicazione.html?id=" + KG.id(own);
    row.append(el("span", "contains-type", categoryOf(w)), el("span", "contains-title", KG.first(w, "title")));
    const li = el("li");
    li.append(row);
    list.append(li);
  });
  box.append(list);
  return box;
}

function renderCover(pub) {
  const box = $("pub-cover");
  const title = KG.first(pub, "title");
  const empty = () => { box.classList.add("is-empty"); box.replaceChildren(el("i", "bi bi-book")); };
  const url = KG.cover(pub);
  if (!url) return empty();
  const img = new Image();
  img.alt = "Copertina di " + title;
  img.onerror = empty;
  img.src = url;
  box.append(img);
}

/* ----- Avvio ----- */
(async function () {
  const status = $("pub-status");
  try {
    await KG.load();
  } catch (err) {
    console.error(err);
    status.textContent = "Non è stato possibile caricare la pubblicazione.";
    return;
  }

  const id = new URLSearchParams(location.search).get("id");
  const pub = id && KG.node(id);
  // La scheda vale per una pubblicazione e, se non è stata pubblicata, per un'opera (CreativeWork)
  const isPub = pub && KG.isType(pub, "Publication");
  if (!pub || !(isPub || KG.isType(pub, "CreativeWork"))) {
    const back = el("a", null, "Torna alle pubblicazioni");
    back.href = "pubblicazioni.html";
    status.append("Pubblicazione non trovata. ", back);
    return;
  }

  // Un'opera premiata e non pubblicata si raggiunge da Premi: è quella la voce evidenziata nel menu
  if (!isPub && KG.awardsOf(pub).length) {
    document.querySelector('.navbar-nav [aria-current]')?.removeAttribute("aria-current");
    document.querySelector('.navbar-nav [href="premi.html"]')?.setAttribute("aria-current", "page");
  }

  const works = isPub ? KG.worksOf(pub) : [];
  const nodes = [pub, ...works];
  const awards = KG.sortAwards(unique(nodes.flatMap(n => KG.awardsOf(n))));
  const direct = new Set(KG.referrers(pub["@id"], "hasManifestation").map(w => w["@id"]));
  const contained = works.filter(w => !direct.has(w["@id"])); // opere dentro la pubblicazione
  const events = unique(nodes.flatMap(n => KG.refs(n, "presentedAt"))).filter(e => KG.first(e, "title")).sort(byDateDesc);

  // Scheda piatta per le opere (e gli spettacoli): niente effetto di scorrimento, copertina nella sua proporzione
  const flat = !isPub;
  document.body.classList.toggle("page-strip", flat);
  const mainVideo = flat ? collectMedia(pub).videos[0] : null;

  renderHead(pub, contained);
  if (flat) renderFlexCover(pub, "bi-book", mainVideo?.url);
  else renderCover(pub);
  setupReader();
  renderDescription(pub);
  // Premi della pubblicazione, poi quelli delle sue opere: un'opera con titolo diverso ha il suo gruppo
  const sameTitle = w => KG.first(w, "title").trim().toLowerCase() === KG.first(pub, "title").trim().toLowerCase();
  renderAwardGroups([
    { awards: KG.sortAwards(unique([...KG.awardsOf(pub), ...works.filter(sameTitle).flatMap(w => KG.awardsOf(w))])) },
    ...works.filter(w => !sameTitle(w)).map(w => ({ work: w, awards: KG.sortAwards(KG.awardsOf(w)) }))
  ]);
  renderEvents(events);
  renderRelated([pub, ...works]);
  renderAllMedia([pub, ...works], KG.first(pub, "title"), events, awards, () => true,
                 v => !mainVideo || v.url !== mainVideo.url); // il video principale è già sulla copertina
  $("pub-article").hidden = false;
})();
