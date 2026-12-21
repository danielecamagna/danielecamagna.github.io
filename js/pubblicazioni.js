/* pubblicazioni.js: elenco delle pubblicazioni (pubblicazioni.html)

   Regole
   1. Elementi: ogni Publication con titolo, dalla più recente; senza data in fondo.
   2. Copertina: quella della pubblicazione; se manca, icona segnaposto.
   3. Filtro: una sola riga, generata dalle categorie delle pubblicazioni presenti nel grafo
      ("Tutte" e le categorie, dalla più frequente). Il numero indica gli elementi di ogni voce.
   4. La categoria scelta è nell'indirizzo (?categoria=...). */

// Nomi al plurale delle categorie più comuni; le altre usano il valore del grafo
const TIPI = {
  antologia: "Antologie", racconto: "Racconti", romanzo: "Romanzi", saggio: "Saggi",
  paper: "Paper", articolo: "Articoli", recensione: "Recensioni"
};

let items = [];
let current = "tutte";

// Voci del filtro: Tutte e categorie dalla più frequente
function categories() {
  const freq = new Map();
  items.forEach(p => KG.values(p, "category").forEach(c => freq.set(c, (freq.get(c) || 0) + 1)));
  return [["tutte", "Tutte", items.length],
    ...[...freq].sort((a, b) => b[1] - a[1])
      .map(([c, n]) => [c, TIPI[c] ?? c[0].toUpperCase() + c.slice(1), n])];
}

function render() {
  const f = document.activeElement?.dataset?.key; // dopo il ridisegno si rimette il focus

  document.getElementById("filter-categoria").replaceChildren(...categories().map(([key, label, n]) => {
    const b = el("button", "filter-chip" + (key === current ? " is-active" : ""));
    b.type = "button";
    b.dataset.key = key;
    b.setAttribute("aria-pressed", key === current);
    b.append(label, el("span", "count", String(n)));
    b.addEventListener("click", () => { current = key; render(); });
    return b;
  }));

  const shown = items.filter(p => current === "tutte" || KG.values(p, "category").includes(current));
  document.getElementById("opere-grid").replaceChildren(...shown.map(operaCard).filter(Boolean));
  document.getElementById("opere-status").hidden = shown.length > 0;

  // Categoria nell'indirizzo, senza ricaricare la pagina
  history.replaceState(null, "", location.pathname + (current !== "tutte" ? "?categoria=" + encodeURIComponent(current) : ""));
  if (f) document.querySelector(`[data-key="${f}"]`)?.focus();
}

(async function () {
  try {
    await KG.load();
  } catch (err) {
    console.error(err);
    const status = document.getElementById("opere-status");
    status.textContent = "Non è stato possibile caricare le pubblicazioni.";
    status.hidden = false;
    return;
  }

  items = KG.ofType("Publication").filter(p => KG.first(p, "title"))
    .sort((a, b) => (KG.date(b)?.sort ?? -1) - (KG.date(a)?.sort ?? -1));

  const wanted = new URLSearchParams(location.search).get("categoria");
  if (categories().some(([key]) => key === wanted)) current = wanted;
  render();
})();
