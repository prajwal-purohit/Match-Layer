const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const phases = [
  ["First half", 0, 45],
  ["Half-time", 45, 0, "HT"],
  ["Second half", 45, 90],
  ["Full-time", 90, 0, "FT"],
  ["Extra time · first half", 90, 105],
  ["Extra time · break", 105, 0, "ET HT"],
  ["Extra time · second half", 105, 120],
  ["After extra time", 120, 0, "AET"],
  ["Penalties", 120, 0, "PENS"],
];
const fresh = () => ({
  teams: clubs.slice(0, 2).map(([name, code, kits, logo, group], i) => ({
    name,
    code,
    kits,
    group,
    mode: i,
    color: kits[i],
    logo,
    score: 0,
    pen: 0,
  })),
  ms: 0,
  anchor: 0,
  p: 0,
  added: 0,
});
let s = fresh(),
  last = "",
  queue = Promise.resolve(),
  stream,
  selected,
  logo;
const elapsed = () => s.ms + (s.anchor ? Date.now() - s.anchor : 0);
const pad = (x) => String(x).padStart(2, "0");
function tick() {
  const t = Math.floor(elapsed() / 1000);
  if (t === tick.t && s.p === tick.p) return;
  tick.t = t;
  tick.p = s.p;
  const m = Math.floor(t / 60),
    sec = pad(t % 60),
    [, , , label] = phases[s.p];
  const raw = pad(m) + ":" + sec;
  $("#clock").textContent = raw;
  $("#timer").textContent = label || raw;
  const len = $("#timer").textContent.length;
  $("#timer").className = len > 8 ? "long" : len > 6 ? "added" : "";
}
function crest(img, src) {
  src = defaults[src] || src;
  if (img.getAttribute("src") === src) return;
  img.hidden = !src;
  img.onerror = () => (img.hidden = true);
  if (src) img.src = src;
  else img.removeAttribute("src");
}
function style(el, color) {
  el.style.setProperty("--team", color);
  let [r, g, b] = color
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16));
  el.style.setProperty(
    "--ink",
    [r, g, b]
      .map((v) => v / 255)
      .reduce(
        (sum, v, i) =>
          sum + [0.2126, 0.7152, 0.0722][i] * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
        0,
      ) > 0.179
      ? "black"
      : "white",
  );
}
function paint() {
  tick();
  $("#period").value = s.p;
  const added = s.added || 0;
  $("#addedBadge").hidden = !added;
  $("#addedBadge").textContent = added ? "+" + added : "";
  if (Number($("#minutes").value) !== added) $("#minutes").value = added || "";
  $("#running").textContent = s.anchor ? "Running" : "Paused";
  $("#start").textContent = s.anchor ? "Ⅱ   Pause clock" : "▶︎   Start clock";
  $("#quiet").checked = !!s.quiet;
  $(".bug").classList.toggle("quiet", !!s.quiet);
  $("#pens").checked = !!s.pens;
  $("#names").value = s.names || "none";
  $("#labels").hidden = !s.names || s.names === "none";
  $("#labels").classList.toggle("full", s.names === "full");
  $(".numbers").classList.toggle(
    "double",
    s.teams.some((t) => t.score > 9),
  );
  $("#tally").hidden = !s.pens;
  $("#tally").textContent = "PEN   " + s.teams.map((t) => t.pen).join(" – ");
  s.teams.forEach((t, i) => {
    const side = all(".side")[i],
      card = all(".team")[i];
    style(side, t.color);
    crest(side.querySelector("img"), t.logo);
    const b = side.querySelector("b");
    b.textContent = t.code;
    all("#labels span")[i].textContent = s.names === "full" ? t.name : t.code;
    all(".board strong")[i].textContent = t.score;
    if (card) {
      style(card, t.color);
      crest(card.querySelector("img"), t.logo);
      card.querySelector("h2").textContent = t.name;
      card.querySelector("small").textContent =
        t.code + " · " + (t.mode < 0 ? "Custom" : t.mode ? "Away kit" : "Home kit");
      card.querySelector(".num").textContent = t.score;
      card.querySelector(".pen").hidden = !s.pens;
      card.querySelector(".pen b").textContent = "PEN " + t.pen;
    }
  });
  const g = s.goal;
  if (!g) all(".flash").forEach((x) => x.remove());
  if (g && g.at !== last && Date.now() - g.at < 3650) {
    last = g.at;
    const side = all(".side")[g.i];
    const prev = side.querySelector(".flash");
    if (
      prev &&
      prev.dataset.team === s.teams[g.i].code &&
      prev.querySelector("img").getAttribute("src") ===
        (defaults[s.teams[g.i].logo] || s.teams[g.i].logo || null)
    ) {
      const animation = prev.getAnimations()[0];
      if (animation && animation.currentTime < 3210) {
        const tracks = prev.getAnimations({ subtree: true });
        if (!g.i)
          tracks.push(
            ...$(".board")
              .getAnimations({ subtree: true })
              .filter((a) => ["clockWing", "wingFill"].includes(a.animationName)),
          );
        for (const track of tracks) if (track.currentTime > 630) track.currentTime = 630;
        return;
      }
    }
    if (prev) {
      prev.remove();
      if (!g.i)
        for (const a of $(".board").getAnimations({ subtree: true }))
          if (["clockWing", "wingFill"].includes(a.animationName)) a.cancel();
    }
    const f = document.createElement("div");
    f.className = "flash";
    f.innerHTML = '<em>GOAL</em><span></span><img alt="">';
    const badge = f.querySelector("img"),
      initials = f.querySelector("span");
    initials.textContent = s.teams[g.i].code;
    badge.onload = () => {
      initials.hidden = true;
    };
    crest(badge, s.teams[g.i].logo);
    if (badge.complete && badge.naturalWidth) initials.hidden = true;
    f.dataset.team = s.teams[g.i].code;
    side.append(f);
    f.onanimationend = (e) => {
      if (e.target === f && !e.pseudoElement) f.remove();
    };
  }
}
function save() {
  paint();
  if(hosted){lastAction=Date.now();saveDraft();if(!linked)return;}
  if (!local && !hosted) return;
  const body = JSON.stringify(s);
  queue = queue.then(async () => {
    try {
      if(hosted&&!linked)return;
      const r = hosted ? await hostedPost(body) : await fetch("/state", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!r.ok) throw Error();
      if(hosted)lastWrite=Date.now();else $("#status").textContent="Local server connected · 800 × 180";
    } catch {
      if(hosted)connection(false);else $("#status").textContent = "Sync failed · check server and reload";
    }
  });
}
function connect() {
  if(hosted)return startHosted();
  if (!local) {
    paint();
    return;
  }
  stream = new EventSource("/events");
  stream.onerror = () => ($("#status").textContent = "Reconnecting…");
  stream.onmessage = (e) => {
    if (e.data !== "null") s = JSON.parse(e.data);
    paint();
    if (!obs) {
      stream.close();
      if(hosted)lastWrite=Date.now();else $("#status").textContent="Local server connected · 800 × 180";
    }
  };
}
function show(msg, link = false) {
  $("#message").textContent = msg;
  $("#url").hidden = !link;
  $("#url").value = source;
  $("#info").showModal();
  if (link) $("#url").select();
}
let source = hosted ? "" : "http://localhost:4173/overlay";
function setup() {
  $("#help").onclick = () => hosted && !linked ? show("Hosted sync is unavailable. Click Retry sync or use the local Node server.") :
    show(
      (local || hosted ? "" : "Preview only. Unzip MatchLayer and run npm start first. ") +
        "In OBS add a Browser Source, leave Local file off, paste this URL and set 800 × 180. Keep the server running or the hosted project available.",
      true,
    );
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(source);
      $("#copy").textContent = "✓ URL copied";
      setTimeout(() => ($("#copy").textContent = "Copy OBS URL"), 2500);
    } catch {
      show(
        "Copy the selected URL with Ctrl+C or ⌘C. Use an 800 × 180 Browser Source with the local server or hosted project available.",
        true,
      );
    }
  };
  $("#status").textContent = local ? "Connecting…" : "File preview · OBS needs the local server";
  $("#note").textContent = local
    ? "Manual scoring · Use one controller. Restarting Node clears the match."
    : "Preview only · Run npm start and open http://localhost:4173 for OBS sync.";
  if (local && navigator.serviceWorker)
    navigator.serviceWorker
      .register("/sw.js")
      .catch(() => ($("#note").textContent = "Service worker unavailable. Try Chrome or Edge on localhost."));
  $("#view").onclick = () =>
    ($("#view").textContent = $("#stage").classList.toggle("check") ? "Pitch view" : "▦ Transparency");
  for (const [i, team] of s.teams.entries()) {
    const card = document.createElement("article");
    card.className = "team";
    card.innerHTML =
      '<div class="row spread"><span class=tag>' +
      (i ? "Away" : "Home") +
      ' team</span><button>Edit</button></div><div class="row club"><img alt=""><div><h2></h2><small></small></div></div><div class="score row center"><button aria-label="Subtract goal">−</button><b class=num></b><button title="Silent correction" aria-label="Add without animation" style="font-size:15px">+1</button></div><button class=goal>＋ GOAL</button><div class="row center pen" hidden><button>−</button><b></b><button>+</button></div>';
    if (i) $(".grid").append(card);
    else $(".grid").prepend(card);
    function announce() {
      const stage = $("#stage");
      if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: "start" });
      s.goal = { at: Date.now(), i };
    }
    const [edit, minus, plus, goal, down, up] = card.querySelectorAll("button");
    edit.onclick = () => openTeam(i);
    function change(d, animate = false, key = "score") {
      const t = s.teams[i];
      t[key] = Math.min(99, Math.max(0, t[key] + d));
      if (animate) announce();
      save();
    }
    minus.onclick = () => change(-1);
    plus.onclick = () => change(1);
    goal.onclick = () => change(1, true);
    down.onclick = () => change(-1, false, "pen");
    up.onclick = () => change(1, false, "pen");
  }
  const minutes = $("#minutes");
  minutes.oninput = () => {
    if (!minutes.validity.valid) return;
    s.added = Number(minutes.value);
    save();
  };
  minutes.onblur = () => { minutes.value = s.added || ""; };
  $("#clearMinutes").onclick = () => {
    s.added = 0;
    minutes.value = "";
    save();
  };
  phases.forEach(([n], i) => $("#period").add(new Option(n, i)));
  $("#period").onchange = (e) => {
    s.p = +e.target.value;
    s.added = 0;
    s.anchor = 0;
    s.ms = phases[s.p][1] * 60000;
    if (s.p === 8) s.pens = true;
    save();
  };
  $("#start").onclick = () => {
    if (!phases[s.p][2]) {
      s.added = 0;
      s.p = [0, 2, 2, 4, 4, 6, 6, 6, 6][s.p];
    }
    s.ms = elapsed();
    s.anchor = s.anchor ? 0 : Date.now();
    save();
  };
  $("#adjust").onsubmit = (e) => {
    e.preventDefault();
    const [m, b] = $("#time").value.split(":").map(Number);
    s.ms = (m * 60 + b) * 1000;
    if (s.anchor) s.anchor = Date.now();
    if (!phases[s.p][2]) {
      s.added = 0;
      s.p = m < 45 ? 0 : m < 90 ? 2 : m < 105 ? 4 : 6;
    }
    $("#time").value = "";
    save();
  };
  for (let k of ["pens", "names", "quiet"])
    $("#" + k).onchange = (e) => {
      s[k] = k === "names" ? e.target.value : e.target.checked;
      save();
    };
  $("#reset").onclick = () => {
    if (confirm("Reset the clock and both tallies? Teams will stay.")) {
      const teams = s.teams;
      s = { ...fresh(), teams };
      teams.forEach((t) => (t.score = t.pen = 0));
      save();
    }
  };
}
let kits, mode, group;
function chooseKit(i) {
  mode = i;
  if (i >= 0) $("#color").value = kits[i];
  ["#homeKit", "#awayKit"].forEach((id, n) => {
    $(id).setAttribute("aria-pressed", String(n === i));
    $(id + " i").style.background = kits[n];
  });
  $("#kitNote").textContent =
    (i < 0 ? "Manual override · " : i ? "Away · " : "Home · ") +
    (group.includes("V")
      ? "2026/27 shirt colours, approximate shades"
      : group.includes("G")
        ? "Generic contrast presets · check actual kit"
        : "Suggested colours · season unverified") +
    (group.includes("N") && $("#clubname").value === "Portugal" ? " · Federation emblem" : "");
}
$("#homeKit").onclick = () => chooseKit(0);
$("#awayKit").onclick = () => chooseKit(1);
$("#color").oninput = () => chooseKit(-1);
function fill(name, code, pair, src, tags, i = selected, current) {
  $("#clubname").value = name;
  $("#abbr").value = code;
  kits = pair;
  group = tags;
  if (current) $("#color").value = current;
  chooseKit(i);
  logo = src;
  crest($("#sample"), src);
  $("#file").value = "";
}
function openTeam(i) {
  selected = i;
  const t = s.teams[i];
  $("#title").textContent = i ? "Away team" : "Home team";
  fill(t.name, t.code, t.kits, t.logo, t.group, t.mode, t.color);
  $("#query").value = "";
  search();
  $("#edit").showModal();
  $("#query").focus();
}
const clean = (x) =>
  x
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ø/g, "o")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const index = clubs.map(([name, code, c, l, g], j) => {
  const country = l ? l.split("/")[6].replaceAll("-", " ") : g.includes("E") ? "england" : "spain";
  const tag = g.includes("N")
    ? "National / representative"
    : g.includes("X")
      ? "Artwork"
      : g.includes("E")
        ? "FA Cup"
        : g.includes("B")
          ? "England · unconfirmed"
          : country;
  const short = {
    MUN: "man utd man united",
    MCI: "man city",
    ATM: "atleti atletico de madrid",
    BAR: "barca fc barcelona",
    PSG: "paris saint germain",
    BAY: "bayern munchen",
    BVB: "dortmund",
    BHA: "brighton",
    WOL: "wolves",
    TOT: "spurs",
    NEW: "newcastle",
    INT: "inter milan",
    MIL: "ac milan",
    DEP: "rc deportivo",
    POR: "",
    USA: "usa",
    NED: "holland",
  };
  return {
    j,
    name: clean(name),
    code: clean(code),
    tag,
    terms: clean(name + " " + code + " " + country + " " + (short[code] || "")),
  };
});
function search() {
  const box = $("#results");
  box.replaceChildren();
  box.scrollTop = 0;
  const q = clean($("#query").value),
    f = $("#league").value;
  const matches = index.filter(
    (x) => clubs[x.j][4].includes(f) && q.split(" ").every((w) => x.terms.includes(w)),
  );
  function rank(x) {
    return x.name === q ? 0 : x.code === q ? 1 : x.name.startsWith(q) ? 2 : 3;
  }
  if (q) matches.sort((x, y) => rank(x) - rank(y));
  $("#count").textContent =
    matches.length.toLocaleString() +
    " results · " +
    ({
      C: "* Preliminary candidates",
      E: "FA accepted list · 2026/27",
      N: "Includes regional & historical sides",
      B: "FA Cup entry unconfirmed",
      X: "Directory artwork · not club entries",
    }[f] || "Select a team to fill details");
  let n = 0;
  function more() {
    const end = Math.min(n + 45, matches.length);
    for (; n < end; n++) {
      const { j, tag } = matches[n],
        [name, code, c, l, g] = clubs[j];
      let btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = name;
      const sub = document.createElement("small");
      sub.textContent = code + " · " + tag + (l ? "" : " · upload crest");
      btn.append(sub);
      btn.onclick = () => {
        fill(name.replace(" *", ""), code, c, l, g);
        $("#clubname").scrollIntoView({ block: "nearest" });
      };
      box.append(btn);
    }
    if (n < matches.length) {
      const next = document.createElement("button");
      next.type = "button";
      next.textContent = "Show more";
      next.onclick = () => {
        next.remove();
        more();
      };
      box.append(next);
    }
  }
  more();
  if (!matches.length) box.textContent = "No match. Enter custom details below or try All Teams.";
}
$("#query").oninput = $("#league").onchange = search;
$("#clearLogo").onclick = () => {
  logo = "";
  crest($("#sample"), "");
  $("#file").value = "";
};
$("#clubname").oninput = () => {
  if (group.includes("V")) {
    group = group.replace("V", "");
    chooseKit(mode);
  }
};
$("#file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const url = URL.createObjectURL(file),
    img = new Image();
  try {
    img.src = url;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = c.height = 240;
    const ratio = 240 / Math.max(img.width, img.height),
      w = img.width * ratio,
      h = img.height * ratio;
    c.getContext("2d").drawImage(img, (240 - w) / 2, (240 - h) / 2, w, h);
    logo = c.toDataURL();
    crest($("#sample"), logo);
  } catch {
    alert("Unable to read image. Try a PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
};
$("#query").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    $("#results button")?.click();
  }
};
$("#editor").onsubmit = (e) => {
  e.preventDefault();
  s.goal = null;
  Object.assign(s.teams[selected], {
    name: $("#clubname").value.trim(),
    code: $("#abbr").value.toUpperCase().trim(),
    color: $("#color").value,
    logo,
    kits,
    mode,
    group,
  });
  $("#edit").close();
  save();
};
if (!obs) setup();
connect();
setInterval(tick, 150);
