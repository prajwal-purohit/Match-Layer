const key = "matchlayer-4";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((c) =>
        c.addAll([
          "/",
          "/js/hosted.js", "/js/app.js",
          "/js/catalogue.js",
          "/css/styles.css",
          "/assets/192.png",
          "/assets/512.png",
          "/manifest.webmanifest",
        ]),
      ),
  );
self.onfetch = (e) => {
  if (
    [
      "/",
      "/js/hosted.js", "/js/app.js",
      "/js/catalogue.js",
      "/css/styles.css",
      "/assets/192.png",
      "/assets/512.png",
      "/manifest.webmanifest",
    ].includes(new URL(e.request.url).pathname)
  )
    e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
};
