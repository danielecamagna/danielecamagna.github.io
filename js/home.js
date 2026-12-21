/* home.js: comportamenti della home (index.html). Il contenuto è scritto a mano nell'HTML.

   Regole
   1. Carosello (#heroCarousel): solo scenico; con "riduci animazioni" attivo resta fermo.
   2. Video (.video-card con un pulsante .video-cover): al clic la copertina diventa il video,
      che si carica solo in quel momento.
      - data-youtube="link": video YouTube (indirizzo senza cookie, parte da solo);
        se manca l'<img> si usa la miniatura di YouTube.
      - data-video="file.mp4": video proprio.
      Un <a class="video-cover"> è un normale link e non usa questo script. */

// 1. Carosello
if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  bootstrap.Carousel.getOrCreateInstance("#heroCarousel").pause();
}

// 2. Video
document.querySelectorAll(".video-card").forEach(card => {
  const cover = card.querySelector("button.video-cover");
  if (!cover) return;

  const title = card.querySelector("figcaption")?.textContent.trim() || "Video";
  const youtube = card.dataset.youtube;

  // Miniatura automatica di YouTube quando non c'è un'immagine
  if (youtube && !cover.querySelector("img")) {
    const id = new URL(toEmbed(youtube)).pathname.split("/").pop();
    const img = new Image();
    img.alt = "";
    img.src = "https://img.youtube.com/vi/" + id + "/hqdefault.jpg";
    cover.prepend(img);
  }

  cover.addEventListener("click", () => {
    let player;
    if (youtube) {
      player = videoFrame({ url: youtube, title });
      const frame = player.querySelector("iframe");
      frame.loading = "eager";
      frame.allow = "autoplay; fullscreen";
      frame.src = frame.src.replace("www.youtube.com", "www.youtube-nocookie.com") + "&autoplay=1";
    } else {
      player = el("div", "ratio ratio-16x9");
      const video = document.createElement("video");
      video.src = card.dataset.video;
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      player.append(video);
    }
    cover.replaceWith(player);
  });
});
