/* portfolio.js: elenco dei progetti (portfolio.html)

   Regole
   1. Elementi: ogni Project con titolo, dal più recente (data più recente tra le sue date); senza data in fondo.
   2. Card: anteprima, titolo, sottotitolo, periodo e stato. Il contesto non compare (è nella scheda).
   3. Anteprima: proporzione fissa 4:3, immagine intera (senza tagli) su fondo chiaro, perché le copertine
      possono essere quadrate, orizzontali o loghi; senza copertina, icona segnaposto.
   4. Ogni card rimanda a progetto.html?id=... */

function projectCard(project) {
  const title = KG.first(project, "title");

  const col = el("div", "col");
  const card = el("a", "pj-card");
  card.href = "progetto.html?id=" + KG.id(project);

  // Anteprima: se l'immagine non si carica, resta il segnaposto
  const preview = el("div", "pj-thumb is-empty");
  preview.append(el("i", "bi bi-diagram-3"));
  const url = KG.firstUsable(project, "cover");
  if (url) {
    const img = new Image();
    img.alt = "Immagine di " + title;
    img.onload = () => { preview.classList.remove("is-empty"); preview.replaceChildren(img); };
    img.src = url;
  }

  const body = el("div", "pj-card-body");
  body.append(el("h3", "pj-card-title", title));
  const subtitle = KG.first(project, "subtitle");
  if (subtitle) body.append(el("p", "pj-card-subtitle", subtitle));

  const meta = el("p", "pj-card-meta");
  const period = KG.period(project, false);
  const status = KG.first(project, "status");
  if (period) meta.append(el("span", null, period));
  if (status) meta.append(statusBadge(status));
  if (meta.children.length) body.append(meta);

  card.append(preview, body);
  col.append(card);
  return col;
}

(async function () {
  const status = $("pf-status");
  try {
    await KG.load();
  } catch (err) {
    console.error(err);
    status.textContent = "Non è stato possibile caricare i progetti.";
    status.hidden = false;
    return;
  }

  const latest = p => Math.max(-1, ...KG.dates(p).map(d => d.sort));
  const projects = KG.ofType("Project").filter(p => KG.first(p, "title")).sort((a, b) => latest(b) - latest(a));

  if (!projects.length) {
    status.textContent = "Nessun progetto disponibile.";
    status.hidden = false;
    return;
  }
  $("pf-grid").replaceChildren(...projects.map(projectCard));
})();
