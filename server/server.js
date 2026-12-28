// Single local controller. OBS receives snapshots over server-sent events.
const http = require("node:http"),
  fs = require("node:fs");
const peers = new Set();
let state = null;
http
  .createServer((q, r) => {
    const host = q.headers.host;
    if (!["localhost:4173", "127.0.0.1:4173"].includes(host)) return r.writeHead(403).end();
    r.setHeader("Cache-Control", "no-store");
    if (q.url === "/events") {
      r.writeHead(200, { "Content-Type": "text/event-stream" });
      peers.add(r);
      r.write("data: " + state + "\n\n");
      r.on("close", () => peers.delete(r));
      return;
    }
    if (
      q.url === "/state" &&
      q.method === "POST" &&
      q.headers.origin === "http://" + host &&
      q.headers["content-type"] === "application/json"
    ) {
      let data = "";
      q.setEncoding("utf8");
      q.on("data", (s) => {
        data += s;
        if (data.length > 2000000) q.destroy();
      });
      q.on("end", () => {
        try {
          JSON.parse(data);
        } catch {
          return r.writeHead(400).end();
        }
        state = data;
        for (const p of peers) p.write("data: " + state + "\n\n");
        r.writeHead(204).end();
      });
      return;
    }
    const f = {
      "/js/hosted.js":"js/hosted.js",
      "/js/app.js": "js/app.js",
      "/js/catalogue.js": "js/catalogue.js",
      "/css/styles.css": "css/styles.css",
      "/": "index.html",
      "/overlay": "index.html",
      "/sw.js": "sw.js",
      "/manifest.webmanifest": "manifest.webmanifest",
      "/assets/192.png": "assets/192.png",
      "/assets/512.png": "assets/512.png",
    }[q.url];
    if (typeof f !== "string") return r.writeHead(404).end();
    r.setHeader(
      "Content-Type",
      {
        html: "text/html; charset=utf-8",
        css: "text/css",
        js: "text/javascript",
        webmanifest: "application/manifest+json",
        png: "image/png",
      }[f.split(".").pop()],
    );
    fs.createReadStream(__dirname + "/../public/" + f).pipe(r);
  })
  .listen(4173, "127.0.0.1", () => console.log("MatchLayer  http://localhost:4173"));
