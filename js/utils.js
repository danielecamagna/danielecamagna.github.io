/* utils.js: funzioni di uso comune a tutte le pagine */

// Elemento della pagina dato l'id
const $ = id => document.getElementById(id);

// Crea un elemento HTML con classe e testo (textContent evita l'inserimento di HTML)
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text) e.textContent = text;
  return e;
}

// Accorcia un testo al termine di una parola, aggiungendo "[…]"
function truncate(text, max) {
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/\s+\S*$/, "") + " […]";
}

// Vero se il link è di YouTube
function isYouTube(link) {
  try {
    const host = new URL(link).hostname;
    return host === "youtu.be" || host.endsWith("youtube.com");
  } catch {
    return false;
  }
}

// Link a un file video (mp4, webm, ...) invece che a un servizio come YouTube
function isVideoFile(link) {
  return /\.(mp4|webm|ogv|m4v|mov)(\?|#|$)/i.test(link);
}

// Trasforma un link YouTube in link di incorporamento; gli altri restano invariati
function toEmbed(link) {
  if (!isYouTube(link)) return link;
  const u = new URL(link);
  const id = u.hostname === "youtu.be"
    ? u.pathname.slice(1)
    : (u.searchParams.get("v") || u.pathname.split("/")[2]);

  const embed = new URL("https://www.youtube.com/embed/" + id);
  const start = u.searchParams.get("start") || u.searchParams.get("t");
  if (start) embed.searchParams.set("start", parseInt(start, 10));
  if (u.searchParams.get("end")) embed.searchParams.set("end", u.searchParams.get("end"));
  embed.searchParams.set("rel", "0");
  return embed.toString();
}

// Riquadro 16:9 con il video incorporato: video = { url, title }
function videoFrame(video) {
  const frame = el("div", "ratio ratio-16x9"); // Bootstrap: proporzioni 16:9
  if (isVideoFile(video.url)) {                  // file video: lettore del browser
    const player = document.createElement("video");
    player.src = video.url;
    player.controls = true;
    player.preload = "metadata";
    player.playsInline = true;
    frame.append(player);
    return frame;
  }
  const iframe = document.createElement("iframe");
  iframe.src = toEmbed(video.url);
  iframe.title = video.title;
  iframe.loading = "lazy";
  iframe.referrerPolicy = "strict-origin-when-cross-origin"; // YouTube richiede la pagina d'origine (evita l'errore 153)
  iframe.allowFullscreen = true;
  frame.append(iframe);
  return frame;
}

// Riempie il carosello video (#videoCarousel) con una lista [{ url, title }]
function renderVideoCarousel(videos) {
  const container = document.getElementById("video-slides");

  videos.forEach((video, i) => {
    const item = el("div", "carousel-item" + (i === 0 ? " active" : ""));
    item.append(videoFrame(video), el("p", "video-title", video.title));
    container.append(item);
  });

  // Quando si cambia slide, ricarica il video che si lascia: così si ferma
  document.getElementById("videoCarousel").addEventListener("slide.bs.carousel", e => {
    const left = container.children[e.from].querySelector("iframe");
    left.src = left.src;
  });

  // Con un solo video le frecce non servono: restano invisibili per non spostare il layout
  document.querySelectorAll('[data-bs-target="#videoCarousel"]')
    .forEach(btn => btn.classList.toggle("invisible", videos.length < 2));
}

/* ----- Timeline (usata da eventi.html) ----- */

// Ogni riga ha tre colonne: testo (side), asse con pallino (axis), contenuto (main)
function row(extraClass) {
  const r = el("div", "tl-row " + extraClass);
  const side = el("div", "tl-side");
  const axis = el("div", "tl-axis");
  const main = el("div", "tl-main");
  r.append(side, axis, main);
  return { r, side, axis, main };
}

// Testo del cerchio di gruppo: mese e anno ("Dic" "2026"), solo anno, oppure "Senza data"
function groupLines(dt) {
  if (!dt) return ["Senza", "data"];
  return dt.m ? [KG.monthShort(dt.m), dt.y] : [dt.y];
}

// Riga d'intestazione di un gruppo
function monthRow(lines) {
  const { r, axis } = row("tl-month");
  const bubble = el("div", "tl-bubble");
  lines.forEach(t => bubble.append(el("span", null, t)));
  axis.append(bubble);
  return r;
}
