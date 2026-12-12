(() => {
  const box = document.getElementById("hh-live");
  if (!box) return;

  const byId = (id) => document.getElementById(id);
  const ds = box.dataset;
  const STATES = ["is-up", "is-degraded", "is-down", "is-unknown"];
  let last = null;

  function setState(el, state) {
    el.classList.remove(...STATES);
    el.classList.add(state);
  }

  function fmtAge(iso) {
    if (!iso) return { text: "", stale: true };
    const sec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
    const stale = sec > 600;
    let text;
    if (sec < 90) {
      text = ds.now || "just now";
    } else if (sec < 3600) {
      text = (ds.mins || "{n} min ago").replace("{n}", String(Math.round(sec / 60)));
    } else {
      text = (ds.hours || "{n} h ago").replace("{n}", String(Math.round(sec / 3600)));
    }
    if (stale && ds.stale) text = `${ds.stale} · ${text}`;
    return { text, stale };
  }

  function statusLabel(st) {
    if (st === "up") return ds.statusUp || "online";
    if (st === "degraded") return ds.statusDegraded || "partial";
    return ds.statusDown || "offline";
  }

  function apply(data) {
    const g = data && data.gandiol;
    if (!g) return;

    const age = fmtAge(data.updated_utc || data.received_utc);
    byId("hh-live-age").textContent = age.text;
    const dot = byId("hh-live-dot");
    dot.classList.toggle("is-stale", age.stale);
    dot.classList.toggle("is-ok", !age.stale && g.sites_online > 0);

    byId("hh-live-users-now").textContent = String(g.users_now ?? 0);
    byId("hh-live-users-24h").textContent = String(g.users_24h ?? 0);
    byId("hh-live-traffic").textContent =
      typeof g.traffic_mbps === "number" ? g.traffic_mbps.toFixed(1) : "0.0";
    byId("hh-live-sites").textContent = String(g.sites_online ?? 0);
    byId("hh-live-sites-tot").textContent = `/${g.sites_total ?? 4}`;
    byId("hh-live-links").textContent = String(g.links_up ?? 0);
    byId("hh-live-links-tot").textContent = `/${g.links_total ?? 3}`;
    box.hidden = false;

    // Color hero map nodes + update hover tooltips. An old reading says nothing about now: gray.
    if (g.sites) {
      Object.entries(g.sites).forEach(([id, s]) => {
        const el = document.querySelector(`.hh-node[data-node="${id}"]`);
        if (!el) return;
        const title = el.querySelector("title");
        if (age.stale) {
          setState(el, "is-unknown");
          if (title) title.textContent = `${s.name} · ${age.text}`;
          return;
        }
        setState(el, s.status === "up" ? "is-up" : s.status === "degraded" ? "is-degraded" : "is-down");
        if (title) {
          const u = ds.usersUnit || "users";
          const mbps = typeof s.traffic_mbps === "number" ? s.traffic_mbps.toFixed(1) : "0.0";
          title.textContent = `${s.name} · ${statusLabel(s.status)} · ${s.users_now} ${u} · ${mbps} Mbps`;
        }
      });
    }

    // Color hero map radio links (flowing when UP, static muted when DOWN or unknown)
    if (g.links) {
      Object.entries(g.links).forEach(([id, lk]) => {
        const el = document.querySelector(`.hh-link[data-link="${id}"]`);
        if (!el) return;
        setState(el, age.stale ? "is-unknown" : lk.status === "up" ? "is-up" : "is-down");
      });
    }
  }

  function load() {
    if (document.hidden) return;
    fetch("/api/live.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((d) => {
        // Without a new reading, show the last one again so that its age keeps growing.
        last = d || last;
        if (last) apply(last);
      });
  }

  load();
  setInterval(load, 60000);
})();
