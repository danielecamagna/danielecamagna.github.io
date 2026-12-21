/* progetto.js: riempie progetto.html con il progetto indicato nell'indirizzo (?id=...)

   Regole
   1. Sinistra della copertina: titolo, sottotitolo, periodo, categoria.
      Destra: contesto e stato, icone delle piattaforme, documentazione.
   2. Periodo: con due date sono inizio e fine (si ordinano da sole); con una sola e stato "in corso": "dal ...".
   3. Copertina: quella del progetto, intera e nella sua proporzione (quadrata, orizzontale, logo);
      senza copertina, riquadro con icona.
   4. Piattaforme: i media del progetto riconosciuti dalla categoria (project, website, github) o dal dominio
      (vedi PLATFORMS). Diventano icone e non compaiono più tra gli articoli e media.
   5. Documentazione: documentationLink apre un lettore al posto della copertina (su telefono e touch apre la fonte);
      hasDocumentation (una pubblicazione) è un pulsante grande col titolo che porta alla sua scheda.
   6. Sotto: descrizione, riconoscimenti, presentazioni, elementi correlati, video, galleria, articoli e media.
      Le parti comuni con la scheda pubblicazione sono in scheda.js. */

// Piattaforme riconosciute: categoria del media e/o dominio del link. Per aggiungerne una, copiare una riga.
const PLATFORMS = [
  { label: "Progetto su DHDK", categories: ["project"], hosts: ["projects.dharc.unibo.it"], logo: "assets/unibo.svg" },
  { label: "Sito ufficiale",   categories: ["website"], hosts: [],                           icon: "bi-globe" },
  { label: "Repository GitHub", categories: ["github", "repository"], hosts: ["github.com"], icon: "bi-github" }
];

function platformOf({ link, category }) {
  const byCategory = PLATFORMS.find(p => p.categories.includes(category));
  if (byCategory) return byCategory;
  const host = new URL(link, location.href).hostname;
  return PLATFORMS.find(p => p.hosts.some(h => host === h || host.endsWith("." + h)));
}

// Icona di una piattaforma: stemma o icona Bootstrap, con testo accessibile
function platformButton(p, link) {
  const a = el("a", "pj-platform");
  a.href = link;
  a.target = "_blank";
  a.rel = "noopener";
  a.title = p.label;
  a.setAttribute("aria-label", p.label);
  if (p.logo) {
    const img = new Image();
    img.src = p.logo;
    img.alt = "";
    a.append(img);
  } else {
    a.append(el("i", "bi " + p.icon));
  }
  return a;
}

// Pulsante grande verso la scheda della pubblicazione usata come documentazione
function docPublication(pub) {
  const a = el("a", "pj-doc-pub");
  a.href = "pubblicazione.html?id=" + KG.id(pub);
  const text = el("span", "pj-doc-text");
  text.append(el("span", "pj-doc-label", "Documentazione"), el("span", "pj-doc-title", KG.first(pub, "title")));
  a.append(el("i", "bi bi-file-earmark-text"), text, el("i", "bi bi-arrow-right"));
  return a;
}

function renderHead(project) {
  const title = KG.first(project, "title");
  document.title = title + " | Daniele Camagna";
  $("pub-title").textContent = title;
  const subtitle = KG.first(project, "subtitle");
  $("pub-subtitle").textContent = subtitle || "";
  $("pub-subtitle").hidden = !subtitle;

  // Sinistra
  const left = $("pub-fields");
  addField(left, "Periodo", KG.period(project));
  addField(left, "Categoria", chips(KG.values(project, "category")));

  // Destra: contesto e stato
  const right = $("pub-links");
  const context = KG.first(project, "context");
  addField(right, "Contesto", context && context[0].toUpperCase() + context.slice(1));
  const status = KG.first(project, "status");
  addField(right, "Stato", status && statusBadge(status));

  // Destra: piattaforme (dai media del progetto)
  const platforms = collectMedia(project).cards.map(c => [platformOf(c), c.link]).filter(([p]) => p);
  if (platforms.length) {
    const row = el("div", "pj-platforms");
    platforms.forEach(([p, link]) => row.append(platformButton(p, link)));
    addField(right, "Piattaforme", row);
  }

  // Destra: documentazione
  const actions = el("div", "pub-actions pj-docs");
  const docLink = KG.firstUsable(project, "documentationLink");
  if (docLink && isTouchLayout()) {
    actions.append(linkButton(docLink, "Leggi la documentazione", "bi-file-earmark-text", true));
  } else if (docLink) {
    const b = el("button", "btn-store is-primary");
    b.type = "button";
    b.append(el("i", "bi bi-file-earmark-text"), "Leggi la documentazione");
    b.addEventListener("click", () => openReader(docLink));
    actions.append(b);
  }
  KG.refs(project, "hasDocumentation").filter(p => KG.first(p, "title")).forEach(p => actions.append(docPublication(p)));
  if (actions.children.length) right.append(actions);
}

/* ----- Avvio ----- */
(async function () {
  const status = $("pub-status");
  try {
    await KG.load();
  } catch (err) {
    console.error(err);
    status.textContent = "Non è stato possibile caricare il progetto.";
    return;
  }

  const id = new URLSearchParams(location.search).get("id");
  const project = id && KG.node(id);
  if (!project || !KG.isType(project, "Project")) {
    const back = el("a", null, "Torna al portfolio");
    back.href = "portfolio.html";
    status.append("Progetto non trovato. ", back);
    return;
  }

  const awards = KG.sortAwards(KG.awardsOf(project));
  const events = unique(KG.refs(project, "presentedAt")).filter(e => KG.first(e, "title")).sort(byDateDesc);

  renderHead(project);
  renderFlexCover(project, "bi-diagram-3");
  setupReader();
  renderDescription(project);
  renderAwards(awards);
  renderEvents(events);
  renderRelated([project]);
  renderAllMedia([project], KG.first(project, "title"), events, awards, c => !platformOf(c)); // le piattaforme sono già icone
  $("pub-article").hidden = false;
})();

