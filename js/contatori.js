/* contatori.js: contatori numerici animati (premi.html)

   Regole
   1. Elemento: la sezione #contatori; i blocchi (numero + etichetta) li crea showCounters.
   2. Animazione: da 0 al valore, in 1,2 secondi con rallentamento finale, quando il blocco è visibile
      (a ogni cambio di vista ripartono).
   3. Accessibilità: con "riduci animazioni" attivo il valore finale compare subito.
   4. Uso: premi.js chiama showCounters([{ n, label }, ...]); i contatori possono essere 3 o 4.
   5. Rimozione: eliminare questo file, il blocco HTML "CONTATORI" e il blocco CSS "CONTATORI";
      premi.js controlla che showCounters esista e continua a funzionare. */

let counterObserver = null;

// Anima un numero da 0 a "target" dentro l'elemento "node"
function animateCount(node, target) {
  const fmt = n => n.toLocaleString("it-IT");
  if (REDUCED_MOTION || target === 0) { node.textContent = fmt(target); return; }

  const duration = 1200;
  const start = performance.now();
  const step = now => {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 3);            // rallentamento finale (easeOutCubic)
    node.textContent = fmt(Math.round(target * eased));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Mostra i contatori [{ n, label }] e li anima quando il blocco è visibile
function showCounters(items) {
  const box = document.getElementById("contatori");
  if (!box) return;
  if (counterObserver) counterObserver.disconnect();

  box.className = "pr-counters n" + items.length;
  box.style.setProperty("--n", items.length);
  box.replaceChildren(...items.map(it => {
    const c = el("div", "pr-counter");
    c.append(el("span", "pr-num", "0"), el("span", "pr-num-label", it.label));
    return c;
  }));

  const nums = [...box.querySelectorAll(".pr-num")];
  const run = () => nums.forEach((n, i) => animateCount(n, items[i].n));
  if (!("IntersectionObserver" in window)) return run();

  counterObserver = new IntersectionObserver((entries, obs) => {
    if (entries.some(e => e.isIntersecting)) { obs.disconnect(); run(); }
  }, { threshold: 0.4 });
  counterObserver.observe(box);
}
