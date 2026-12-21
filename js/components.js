/* components.js: elementi di interfaccia condivisi da più pagine (richiede utils.js e kg.js) */

// Voce con icona (data, luogo, ...)
function metaItem(icon, text) {
  const s = el("span", "meta-item");
  s.append(el("i", "bi " + icon), text);
  return s;
}

// Etichette (chip) per valori multipli, come categoria e ruolo
function chips(list) {
  if (!list.length) return null;
  const frag = document.createDocumentFragment();
  list.forEach(t => frag.append(el("span", "chip", t)));
  return frag;
}

// Stato di un progetto: pallino oro se "in corso", grigio negli altri casi
function statusBadge(status) {
  const s = el("span", "pj-status" + (/in corso/i.test(status) ? " is-live" : ""));
  s.append(el("i"), status[0].toUpperCase() + status.slice(1));
  return s;
}

// Miniatura di una copertina; se manca o non si carica, riquadro scuro con icona
function thumb(url) {
  const empty = () => { const d = el("div", "thumb-empty"); d.append(el("i", "bi bi-book")); return d; };
  if (!url) return empty();
  const img = new Image();
  img.alt = "";
  img.loading = "lazy";
  img.onerror = () => img.replaceWith(empty());
  img.src = url;
  return img;
}

// Riconoscimento: icona (coppa se vincitore, nastro negli altri casi), nome e risultato.
// Se c'è una motivazione, la riga è un accordion Bootstrap che la mostra
let awardCount = 0;

function awardItem(award, withDate = false) { // withDate: aggiunge la data sotto il risultato
  const outcome = KG.first(award, "outcome");
  const won = (outcome || "").trim().toLowerCase() === "vincitore";

  const text = el("span", "award-text");
  text.append(el("span", "award-name", KG.first(award, "title")));
  if (outcome) text.append(el("span", "award-outcome", outcome));
  const dt = withDate && KG.awardDate(award);
  if (dt) text.append(el("span", "award-date", KG.formatDate(dt, false)));
  const head = [el("i", "bi " + (won ? "bi-trophy" : "bi-award")), text];

  const li = el("li", "award");
  const motivation = KG.descriptions(award).find(d => /^motivazione/i.test(d.title || "") && d.content);

  if (!motivation) { // nessuna motivazione: riga semplice
    const row = el("div", "award-row");
    row.append(...head);
    li.append(row);
    return li;
  }

  const id = "award-" + (++awardCount);
  const acc = el("div", "accordion accordion-flush");  // Bootstrap: accordion
  const item = el("div", "accordion-item");
  const btn = el("button", "accordion-button collapsed");
  btn.type = "button";
  btn.dataset.bsToggle = "collapse";
  btn.dataset.bsTarget = "#" + id;
  btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-controls", id);
  btn.append(...head);

  const panel = el("div", "accordion-collapse collapse");
  panel.id = id;
  panel.append(el("div", "accordion-body", motivation.content));

  const h = el("h4", "accordion-header");
  h.append(btn);
  item.append(h, panel);
  acc.append(item);
  li.append(acc);
  return li;
}

/* ----- Card di un'opera ----- */

const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Riquadro della copertina. Con più copertine disponibili, al passaggio del mouse
// scorrono tutte (con puntini); senza copertine compare l'icona segnaposto
function coverBox(node, title) {
  const box = el("div", "opera-cover");
  const covers = KG.covers(node);
  let current = 0;

  const empty = () => {
    box.classList.add("is-empty");
    box.replaceChildren(el("i", "bi bi-book"));
  };
  if (!covers.length) { empty(); return box; }

  const img = new Image();
  img.alt = "Copertina di " + title;
  img.loading = "lazy";
  const dots = el("div", "cover-dots");

  const paint = () => {
    img.src = covers[current];
    dots.replaceChildren(...covers.map((_, i) => el("span", i === current ? "is-on" : "")));
    dots.hidden = covers.length < 2;
  };
  img.onerror = () => { // copertina non caricata: si scarta e si passa alla successiva
    covers.splice(current, 1);
    if (!covers.length) return empty();
    current %= covers.length;
    paint();
  };

  let timer = null;
  box.addEventListener("mouseenter", () => {
    if (covers.length < 2 || REDUCED_MOTION || timer) return;
    covers.forEach(u => { new Image().src = u; }); // precarica le altre
    timer = setInterval(() => { current = (current + 1) % covers.length; paint(); }, 1200);
  });
  box.addEventListener("mouseleave", () => {
    clearInterval(timer);
    timer = null;
    if (current) { current = 0; paint(); } // torna alla principale
  });

  paint();
  box.append(img, dots);
  return box;
}

// Card di una pubblicazione: copertina, titolo, editore e anno.
// Restituisce la colonna della griglia, oppure null se il nodo non ha titolo
function operaCard(node) {
  const title = KG.first(node, "title");
  if (!title) return null;

  const col = el("div", "col");
  const link = el("a", "opera");
  link.href = "pubblicazione.html?id=" + KG.id(node);
  link.append(coverBox(node, title), el("h3", "opera-title", title));

  // Riga di contesto: editore e anno
  const dt = KG.date(node);
  const context = [KG.first(node, "publisher"), dt && dt.y].filter(Boolean).join(", ");
  if (context) link.append(el("p", "opera-subtitle", context));

  col.append(link);
  return col;
}

/* ----- Media collegati (usati da evento.html e opera.html) ----- */

// Etichetta e icona dei media collegati, in base alla categoria
const MEDIA_KINDS = {
  "articolo":        ["Articolo", "bi-newspaper"],
  "post":            ["Post", "bi-chat-square-text"],
  "audio":           ["Audio", "bi-headphones"],
  "video":           ["Video", "bi-play-circle"],
  "video-instagram": ["Video Instagram", "bi-instagram"],
  "website":         ["Sito web", "bi-globe"],
  "repository":      ["Repository", "bi-github"],
  "project":         ["Progetto", "bi-diagram-3"]
};

// Raccoglie i media collegati e li divide in immagini, video YouTube e altri (card)
function collectMedia(node) {
  const id = node["@id"];
  const found = [
    ...KG.refs(node, "shownBy"), ...KG.refs(node, "isSubjectOf"),   // dichiarati dall'evento
    ...KG.referrers(id, "shows"), ...KG.referrers(id, "isAbout")    // dichiarati dal media
  ];
  const unique = [...new Map(found.map(m => [m["@id"], m])).values()];

  const out = { images: [], videos: [], cards: [] };
  unique.forEach(m => {
    const link = [...KG.values(m, "resourceLink"), m["@id"]].find(u => KG.usable(u));
    if (!link) return; // media senza link utilizzabile: si salta
    const category = KG.first(m, "category") || "";
    const source = KG.first(m, "source");
    const desc = KG.description(m);

    if (category === "immagine") out.images.push(link);
    else if (isYouTube(link) || isVideoFile(link)) out.videos.push({ url: link, title: desc?.title || source || KG.first(node, "title") });
    else out.cards.push({ link, category, source, desc });
  });
  return out;
}

// Galleria immagini: griglia di miniature; il clic apre la finestra Bootstrap con il carosello
function renderGallery(urls, title) {
  const unique = [...new Set(urls)].filter(u => KG.usable(u));
  if (!unique.length) return;

  const grid = $("gallery-grid");
  const section = $("ev-gallery");
  const slides = $("modal-slides");
  section.hidden = false;

  unique.forEach((url, i) => {
    const alt = `${title} (immagine ${i + 1})`;

    // Slide del carosello nella finestra
    const slide = el("div", "carousel-item");
    const big = new Image();
    big.className = "d-block mx-auto";
    big.alt = alt;
    big.dataset.src = url; // l'immagine grande si carica solo quando serve
    slide.append(big);
    slides.append(slide);

    // Miniatura nella griglia
    const col = el("div", "col");
    const btn = el("button", "gallery-thumb");
    btn.type = "button";
    btn.setAttribute("aria-label", `Ingrandisci l'immagine ${i + 1}`);

    const img = new Image();
    img.alt = alt;
    img.loading = "lazy";
    img.onerror = () => { // immagine non caricata: si toglie dalla griglia e dal carosello
      col.remove();
      slide.remove();
      section.hidden = !grid.children.length;
    };
    img.src = url;

    // Apre la finestra sulla slide corrispondente
    btn.addEventListener("click", () => {
      if (!big.src) big.src = big.dataset.src;
      [...slides.children].forEach(s => s.classList.toggle("active", s === slide));
      document.querySelectorAll("#galleryCarousel .carousel-control-prev, #galleryCarousel .carousel-control-next")
        .forEach(c => c.classList.toggle("d-none", slides.children.length < 2));
      bootstrap.Modal.getOrCreateInstance($("imageModal")).show();
    });

    btn.append(img);
    col.append(btn);
    grid.append(col);
  });

  // Scorrendo, la slide che arriva carica la sua immagine grande
  $("galleryCarousel").addEventListener("slide.bs.carousel", e => {
    const big = slides.children[e.to].querySelector("img");
    if (!big.src) big.src = big.dataset.src;
  });

  // Frecce della tastiera: scorrono il carosello
  $("imageModal").addEventListener("keydown", e => {
    const carousel = bootstrap.Carousel.getOrCreateInstance($("galleryCarousel"));
    if (e.key === "ArrowLeft") carousel.prev();
    if (e.key === "ArrowRight") carousel.next();
  });
}

// Video correlati: griglia (3 per riga su desktop, in colonna su telefono)
function renderVideos(videos) {
  if (!videos.length) return;
  const grid = $("video-grid");
  videos.forEach(v => {
    const col = el("div", "col");
    col.append(videoFrame(v), el("p", "video-title", v.title));
    grid.append(col);
  });
  $("ev-videos").hidden = false;
}

// Card dei media che non sono video incorporabili (articoli, post, audio, ...)
function renderMediaCards(cards) {
  if (!cards.length) return;
  const grid = $("media-grid");

  cards.forEach(c => {
    const [label, icon] = MEDIA_KINDS[c.category] || ["Link", "bi-link-45deg"];
    const col = el("div", "col");
    const card = el("div", "card media-card h-100"); // Bootstrap: card
    const body = el("div", "card-body");

    const kind = el("p", "media-kind");
    kind.append(el("i", "bi " + icon), label);

    const title = c.desc?.title || c.source || new URL(c.link, location.href).hostname;
    body.append(kind, el("h4", "card-title", title));
    if (c.desc?.content) body.append(el("p", "card-text", c.desc.content));

    const open = el("a", "media-open stretched-link"); // Bootstrap: rende cliccabile tutta la card
    open.href = c.link;
    open.target = "_blank";
    open.rel = "noopener";
    open.append("Apri ", el("i", "bi bi-box-arrow-up-right"));
    body.append(open);

    card.append(body);
    col.append(card);
    grid.append(col);
  });
  $("ev-media").hidden = false;
}

// Galleria immagini, video e card dei media collegati a un nodo (evento, opera, ...)
function renderMedia(node) {
  const media = collectMedia(node);
  renderGallery([...KG.values(node, "relatedImage"), ...media.images], KG.first(node, "title"));
  renderVideos(media.videos);
  renderMediaCards(media.cards);
}
