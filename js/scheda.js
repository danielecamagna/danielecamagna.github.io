/* scheda.js: parti comuni alle schede pubblicazione.html e progetto.html (richiede utils.js, kg.js e components.js)

   Regole
   1. Struttura attesa: gli stessi id della scheda pubblicazione (pub-row, pub-cover, pub-frame, pub-title,
      pub-fields, pub-links, pub-description, pub-awards, pub-events, pub-related e i blocchi dei media).
   2. Lettore: la copertina si trasforma in un frame con la fonte incorporata (schermo intero, X, Esc).
   3. Elementi correlati: solo relatedTo, in entrambe le direzioni. Il link esiste solo se c'è una scheda. */

const TYPE_LABELS = { Publication: "Pubblicazione", CreativeWork: "Opera", Project: "Progetto",
                      Event: "Evento", Award: "Riconoscimento" };

const categoryOf = n => KG.first(n, "category") ?? TYPE_LABELS[Object.keys(TYPE_LABELS).find(t => KG.isType(n, t))] ?? "Elemento";

const unique = list => [...new Map(list.map(n => [n["@id"], n])).values()];

const byDateDesc = (a, b) => (KG.date(b)?.sort ?? -1) - (KG.date(a)?.sort ?? -1);

function addField(box, label, content) {
  if (!content) return;
  const f = el("div", "pub-field");
  const v = el("div", "pub-value");
  v.append(content);
  f.append(el("p", "pub-label", label), v);
  box.append(f);
}

function extLink(url, text) {
  const a = el("a", null, text);
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}

function linkButton(url, label, icon, primary) {
  const a = el("a", "btn-store" + (primary ? " is-primary" : ""));
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  a.append(el("i", "bi " + icon), label);
  return a;
}

function isTouchLayout() {
  return window.matchMedia("(max-width: 991.98px), (pointer: coarse)").matches;
}

// Apre il lettore al posto della copertina: pagina/PDF in un frame, video di YouTube o file video nel player
function openReader(url) {
  const video = isVideoFile(url);
  const row = $("pub-row"), frame = $("pub-frame"), player = $("pub-video");
  row.classList.toggle("is-video", video || isYouTube(url));   // proporzioni 16:9 per ogni video
  frame.hidden = video;
  if (player) player.hidden = !video;
  if (video && player) {
    player.src = url;
    player.play().catch(() => {});                // se il browser blocca l'avvio, resta il tasto play del player
  } else {
    frame.src = isYouTube(url) ? toEmbed(url).replace("www.youtube.com", "www.youtube-nocookie.com") + "&autoplay=1" : url;
  }
  row.classList.add("is-reading");
}

function closeReader() {
  if (document.fullscreenElement) document.exitFullscreen();
  $("pub-row").classList.remove("is-reading");
  $("pub-video")?.pause();
  setTimeout(() => { $("pub-frame").src = "about:blank"; $("pub-video")?.removeAttribute("src"); }, 500); // dopo la dissolvenza
}

function setupReader() {
  const reader = document.querySelector(".pub-reader");
  const full = $("pub-full");
  $("pub-close").addEventListener("click", closeReader);
  addEventListener("keydown", e => {
    if (e.key === "Escape" && $("pub-row").classList.contains("is-reading") && !document.fullscreenElement) closeReader();
  });

  // Schermo intero del lettore; l'icona cambia quando è attivo
  if (!document.fullscreenEnabled) { full.hidden = true; return; }
  full.addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else reader.requestFullscreen();
  });
  document.addEventListener("fullscreenchange", () => {
    const on = document.fullscreenElement === reader;
    full.querySelector("i").className = "bi " + (on ? "bi-fullscreen-exit" : "bi-arrows-fullscreen");
    full.setAttribute("aria-label", on ? "Esci dallo schermo intero" : "Schermo intero");
  });
}

// Copertina nella sua proporzione (tra 2:3 e 3,2:1), senza cornice; senza immagine, riquadro quadrato.
// playUrl (facoltativo): video da avviare con un tasto play sopra la copertina
function renderFlexCover(node, icon, playUrl) {
  const box = $("pub-cover");
  const title = KG.first(node, "title");
  const addPlay = () => {
    if (!playUrl) return;
    const b = el("button", "pub-play");
    b.type = "button";
    b.setAttribute("aria-label", "Riproduci il video");
    const disc = el("span", "video-play");
    disc.append(el("i", "bi bi-play-fill"));
    b.append(disc);
    b.addEventListener("click", () => openReader(playUrl));
    box.append(b);
  };
  const empty = () => {
    box.style.setProperty("--ratio", 1);
    box.classList.add("pj-cover", "is-empty");
    box.replaceChildren(el("i", "bi " + icon));
    addPlay();
  };

  const url = KG.firstUsable(node, "cover");
  if (!url) return empty();
  const img = new Image();
  img.alt = "Immagine di " + title;
  img.onerror = empty;
  img.onload = () => {
    box.style.setProperty("--ratio", Math.min(Math.max(img.naturalWidth / img.naturalHeight, 2 / 3), 3.2));
    box.classList.add("pj-cover");
    box.replaceChildren(img);
    addPlay();
  };
  img.src = url;
}

function renderDescription(pub) {
  const box = $("pub-description");
  KG.descriptions(pub).forEach(d => {
    if (d.title) box.append(el("h3", "block-title", d.title));
    (d.content || "").split(/\n{2,}/).filter(Boolean).forEach(p => box.append(el("p", null, p)));
  });
}

function renderAwards(awards) {
  awards.forEach(a => $("pub-awards-list").append(awardItem(a)));
  $("pub-awards").hidden = !awards.length;
}

// Premi raggruppati: [{ work?, awards }]. Il gruppo di un'opera diversa dalla scheda ha il titolo
// "Riconoscimenti a <opera>"; un premio già mostrato non si ripete
function renderAwardGroups(groups) {
  const list = $("pub-awards-list");
  const shown = new Set();
  groups.forEach(g => {
    const fresh = g.awards.filter(a => !shown.has(a["@id"]));
    if (!fresh.length) return;
    if (g.work) {
      const head = el("li", "awards-group");
      head.append("Riconoscimenti a ", el("em", null, KG.first(g.work, "title")));
      list.append(head);
    }
    fresh.forEach(a => { shown.add(a["@id"]); list.append(awardItem(a)); });
  });
  $("pub-awards").hidden = !shown.size;
}

function renderEvents(events) {
  events.forEach(e => {
    const li = el("li");
    const a = el("a");
    a.href = "evento.html?id=" + KG.id(e);
    const dt = KG.date(e);
    if (dt) a.append(el("span", "when", KG.formatDate(dt)));
    a.append(el("span", "what", KG.first(e, "title")));
    li.append(a);
    $("pub-events-list").append(li);
  });
  $("pub-events").hidden = !events.length;
}

function targetPage(n) {
  if (KG.isType(n, "Publication")) return "pubblicazione.html?id=" + KG.id(n);
  if (KG.isType(n, "Event")) return "evento.html?id=" + KG.id(n);
  if (KG.isType(n, "CreativeWork")) {
    const pub = KG.mainPublication(n);
    return pub ? "pubblicazione.html?id=" + KG.id(pub) : null;
  }
  if (KG.isType(n, "Project")) return "progetto.html?id=" + KG.id(n);
  return null; // i premi non hanno una pagina
}

function relatedCard(n) {
  const page = targetPage(n);
  const card = el(page ? "a" : "div", "related-card");
  if (page) card.href = page;

  const cover = KG.isType(n, "Publication") || KG.isType(n, "CreativeWork") ? KG.cover(n) : KG.firstUsable(n, "cover");
  const text = el("div");
  text.append(el("p", "related-type", categoryOf(n)), el("p", "related-title", KG.first(n, "title")));
  card.append(thumb(cover), text);

  const col = el("div", "col");
  col.append(card);
  return col;
}

function renderRelated(nodes) {
  const own = new Set(nodes.map(n => n["@id"]));
  const found = [];
  nodes.forEach(n => found.push(...KG.refs(n, "relatedTo"), ...KG.referrers(n["@id"], "relatedTo")));

  const related = unique(found).filter(n => !own.has(n["@id"]) && KG.first(n, "title"));
  related.forEach(n => $("pub-related-grid").append(relatedCard(n)));
  $("pub-related").hidden = !related.length;
}

function renderAllMedia(own, title, events, awards, keepCard = () => true, keepVideo = () => true) {
  const awardEvents = awards.flatMap(a => KG.refs(a, "awardedAt"));
  const sources = unique([...own, ...events, ...awards, ...awardEvents]);

  const videos = new Map();
  sources.forEach(n => collectMedia(n).videos.filter(keepVideo).forEach(v => videos.set(toEmbed(v.url), v)));

  const images = own.flatMap(n => [...KG.values(n, "relatedImage"), ...collectMedia(n).images]);
  const cards = new Map();
  own.forEach(n => collectMedia(n).cards.filter(keepCard).forEach(c => cards.set(c.link, c)));

  renderGallery(images, title);
  renderVideos([...videos.values()]);
  renderMediaCards([...cards.values()]);
}
