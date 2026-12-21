/* eventi.js: costruisce la timeline di eventi.html a partire dai nodi Event del grafo */

const timeline = document.getElementById("timeline");

// Riga di un evento: data e luogo a sinistra, card a destra
function eventRow(node) {
  const { r, side, main } = row("tl-entry");

  // Data (il giorno è in evidenza solo se noto)
  const dt = KG.date(node);
  if (dt) {
    const p = el("p", "tl-date");
    if (dt.d) p.append(el("span", "tl-day", dt.d), " ");
    p.append(KG.formatDate(dt, false));
    side.append(p);
  }

  // Etichetta solo sugli eventi che devono ancora avvenire
  const status = KG.eventStatus(node);
  if (status === "future" || status === "today") side.append(el("p", "event-status is-" + status, KG.statusLabels[status]));

  // Luogo
  const place = KG.placeInfo(node).text;
  if (place) {
    const p = el("p", "tl-place");
    p.append(el("i", "bi bi-geo-alt"), place);
    side.append(p);
  }

  // Card: copertina, titolo, sottotitolo, estratto della descrizione
  const card = el("article", "tl-card");

  const cover = KG.firstUsable(node, "cover");
  if (cover) {
    const img = new Image();
    img.className = "tl-cover";
    img.alt = "";
    img.loading = "lazy";
    img.onerror = () => img.remove(); // copertina non caricata: la card resta senza immagine
    img.src = cover;
    card.append(img);
  }

  const body = el("div", "tl-body");
  const title = el("h3", "tl-title");
  const link = el("a", "stretched-link", KG.first(node, "title")); // Bootstrap: rende cliccabile tutta la card
  link.href = "evento.html?id=" + KG.id(node);
  title.append(link);
  body.append(title);

  const subtitle = KG.first(node, "subtitle");
  if (subtitle) body.append(el("p", "tl-subtitle", subtitle));

  const text = KG.description(node)?.content;
  if (text) body.append(el("p", "tl-excerpt", truncate(text, 160)));

  const more = el("span", "tl-more", "Scopri di più ");
  more.append(el("i", "bi bi-arrow-right"));
  body.append(more);

  card.append(body);
  main.append(card);
  return r;
}

(async function () {
  try {
    await KG.load();
  } catch (err) {
    console.error(err);
    timeline.append(el("p", "msg-error", "Non è stato possibile caricare gli eventi."));
    return;
  }

  const events = KG.events();
  if (!events.length) {
    timeline.append(el("p", "msg-error", "Nessun evento disponibile."));
    return;
  }

  // Un cerchio di intestazione ogni volta che cambia il mese
  let current;
  events.forEach(node => {
    const dt = KG.date(node);
    const group = dt ? dt.group : "none";
    if (group !== current) {
      timeline.append(monthRow(groupLines(dt)));
      current = group;
    }
    timeline.append(eventRow(node));
  });
})();
