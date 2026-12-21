/* evento.js: riempie evento.html con i dati dell'evento indicato nell'indirizzo (?id=...) */

/* ----- Sezioni della pagina ----- */

// Pulsante-link e pulsante-azione della fascia con giorno, luogo e calendario
function metaAction(icon, label, href, onClick) {
  const a = el("a", "event-action");
  a.append(el("i", "bi " + icon), label);
  if (href) { a.href = href; a.target = "_blank"; a.rel = "noopener"; }
  else { a.href = "#"; a.addEventListener("click", e => { e.preventDefault(); onClick(); }); }
  return a;
}

/* ----- File del calendario (.ics) ----- */
const icsText = s => String(s).replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
const icsFold = line => { // le righe del formato .ics non superano i 75 caratteri
  const out = [];
  while (line.length > 74) { out.push(line.slice(0, 74)); line = " " + line.slice(74); }
  return [...out, line].join("\r\n");
};

function downloadIcs(node) {
  const ti = KG.timeInfo(node);
  const end = ti.end || new Date(ti.start.getTime() + 3600000);   // senza fine: un'ora
  const stamp = d => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const place = KG.placeInfo(node);
  const description = [KG.first(node, "subtitle"), place.maps && "Mappa: " + place.maps, location.href].filter(Boolean).join("\n");

  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Daniele Camagna//Sito//IT", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", "UID:" + KG.id(node) + "@danielecamagna", "DTSTAMP:" + stamp(new Date()),
    "DTSTART:" + stamp(ti.start), "DTEND:" + stamp(end), "SUMMARY:" + icsText(KG.first(node, "title")),
    place.text ? "LOCATION:" + icsText(place.text) : null, "DESCRIPTION:" + icsText(description), "URL:" + location.href,
    "END:VEVENT", "END:VCALENDAR"].filter(Boolean);

  const a = el("a");
  a.href = URL.createObjectURL(new Blob([lines.map(icsFold).join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" }));
  a.download = KG.id(node) + ".ics";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function renderHead(node) {
  const title = KG.first(node, "title");
  document.title = title + " | Daniele Camagna";
  $("ev-title").textContent = title;

  const subtitle = KG.first(node, "subtitle");
  $("ev-subtitle").textContent = subtitle || "";
  $("ev-subtitle").hidden = !subtitle;

  // Stato rispetto a oggi: si aggiorna da solo a ogni apertura della pagina
  const status = KG.eventStatus(node);
  const badge = $("ev-status");
  badge.hidden = !status;
  if (status) { badge.textContent = KG.statusLabels[status]; badge.className = "event-status is-" + status; }

  // Giorno (e ora), luogo e, se i dati sono precisi, mappa e calendario
  const meta = $("ev-meta");
  const dt = KG.date(node);
  const ti = KG.timeInfo(node);
  const place = KG.placeInfo(node);
  if (dt) meta.append(metaItem("bi-calendar-event", KG.formatDate(dt) + (ti ? " · ore " + KG.timeText(ti) : "")));
  if (place.text) meta.append(metaItem("bi-geo-alt", place.text));
  if (place.maps) meta.append(metaAction("bi-map", "Apri in Maps", place.maps));
  if (ti) meta.append(metaAction("bi-calendar-plus", "Aggiungi al calendario", null, () => downloadIcs(node)));
  meta.hidden = !meta.children.length;
}

function renderCover(node) {
  const url = KG.firstUsable(node, "cover");
  if (!url) return;
  const img = new Image();
  img.className = "event-cover";
  img.alt = "Locandina: " + KG.first(node, "title");
  img.onerror = () => img.remove();
  // Locandina verticale: sta accanto al testo invece di occupare tutta la colonna
  img.onload = () => $("ev-main").classList.toggle("has-portrait", img.naturalHeight > img.naturalWidth * 1.1);
  img.src = url;
  $("ev-cover").append(img);
}

function renderDescription(node) {
  const desc = KG.description(node);
  if (!desc) return;
  const box = $("ev-description");
  if (desc.title) box.append(el("h3", "block-title", desc.title));
  (desc.content || "").split(/\n{2,}/).filter(Boolean)
    .forEach(par => box.append(el("p", null, par)));
}

function renderDetails(node) {
  const dl = $("ev-dl");
  const add = (label, content) => {
    if (!content) return; // campo assente: la riga non compare
    const dd = el("dd");
    dd.append(content);
    dl.append(el("dt", null, label), dd);
  };
  add("Categoria", chips(KG.values(node, "category")));
  add("Ruolo", chips(KG.values(node, "role")));
  $("ev-details").hidden = !dl.children.length;
}

// Opere presentate: le opere che hanno questo evento in "presentedAt"
function renderWorks(node) {
  const works = KG.referrers(node["@id"], "presentedAt").filter(w => KG.first(w, "title"));
  if (!works.length) return;
  const list = $("ev-works-list");
  works.forEach(w => {
    const target = KG.mainPublication(w) || w; // la pubblicazione dell'opera; se non esiste, la scheda dell'opera
    const li = el("li");
    const row = el("a");
    row.href = "pubblicazione.html?id=" + KG.id(target);
    row.append(thumb(KG.cover(w)), el("span", null, KG.first(w, "title")));
    li.append(row);
    list.append(li);
  });
  $("ev-works").hidden = false;
}

// Evento precedente (più vecchio) e successivo (più recente)
function renderNav(node) {
  const list = KG.events();
  const i = list.indexOf(node);
  const setup = (id, target, label) => {
    const a = $(id);
    a.classList.toggle("invisible", !target);
    if (!target) return;
    a.href = "evento.html?id=" + KG.id(target);
    a.setAttribute("aria-label", `${label}: ${KG.first(target, "title")}`);
    a.title = KG.first(target, "title");
  };
  setup("ev-prev", list[i + 1], "Evento precedente");
  setup("ev-next", list[i - 1], "Evento successivo");
}

// Riconoscimenti: i premi (Award) assegnati in questo evento, con risultato e motivazione
function renderAwards(node) {
  const awards = KG.sortAwards(KG.referrers(node["@id"], "awardedAt").filter(a => KG.first(a, "title")));
  if (!awards.length) return;
  const list = $("ev-awards-list");

  awards.forEach(a => list.append(awardItem(a)));
  $("ev-awards").hidden = false;
}

/* ----- Avvio ----- */
(async function () {
  const status = $("event-status");
  try {
    await KG.load();
  } catch (err) {
    console.error(err);
    status.textContent = "Non è stato possibile caricare l'evento.";
    return;
  }

  const id = new URLSearchParams(location.search).get("id");
  const node = id && KG.node(id);
  if (!node || !(node["@type"] || []).includes(ONT + "Event")) {
    const back = el("a", null, "Torna a tutti gli eventi");
    back.href = "eventi.html";
    status.append("Evento non trovato. ", back);
    return;
  }

  renderHead(node);
  renderCover(node);
  renderDescription(node);
  // Senza locandina né descrizione la colonna di sinistra non serve: i dettagli prendono il suo posto
  if (!$("ev-cover").children.length && !$("ev-description").children.length) {
    $("ev-main").hidden = true;
    $("ev-aside").className = "col-lg-6";
  }
  renderDetails(node);
  renderWorks(node);
  renderAwards(node);
  renderNav(node);

  renderMedia(node);

  $("event-article").hidden = false;
})();
