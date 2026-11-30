// Hero annunciator: one backlit lamp per behavior, like a control-room alarm panel.
// Red lamps are behaviors seen at least as often in the real world as in lab tests
// (the same rule as the highlighted rows in the behavior chart); blue lamps were mostly
// caught in lab tests. On load the panel runs a single "lamp test": lamps power on in
// order and the red ones flash before holding steady.
App.ready.then((data) => {
  const panel = document.getElementById("ann-panel");
  if (!panel) return;
  const SHORT = { "Cheating / reward hacking": "Cheating", "Deception / scheming": "Deception" };
  const fmt = d3.format(",");

  const lamps = data.behaviors.map((name) => {
    const list = data.incidents.filter((d) => d.behaviors.includes(name));
    const pub = list.filter((d) => d.kind === "public").length;
    return { name, total: list.length, pub, alarm: pub >= list.length - pub };
  });

  panel.innerHTML = lamps
    .map((l, i) => {
      const real = l.pub === 0 ? "None in the real world" : `${fmt(l.pub)} in the real world`;
      return `<div class="lamp ${l.alarm ? "alarm" : "calm"}" style="--i:${i}" role="img"
        aria-label="${App.esc(l.name)}: ${l.total} incidents, ${l.pub} in the real world">
        <span class="lamp-n">${fmt(l.total)}</span>
        <span class="lamp-name">${App.esc(SHORT[l.name] || l.name)}</span>
        <span class="lamp-sub">${real}</span>
      </div>`;
    })
    .join("");

  // Two frames so the "off" state paints before the power-on transition starts.
  requestAnimationFrame(() => requestAnimationFrame(() => panel.classList.add("on")));
});
