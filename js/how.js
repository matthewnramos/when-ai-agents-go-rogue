// Chapter 5, "How it happens": two layers inside the pinned story graphic (story.js
// switches to them through App.how when a Chapter 5 step scrolls in).
//  - chain: every real-world incident appears once in each of three columns
//    (what set it off -> what the agent did -> afterward). Scenes reveal the columns
//    one by one, highlight a group across all of them, or trace a single incident.
//    "What set it off" is our own coding (data/triggers.csv); the other two columns
//    come from the dataset's plain-language behavior field ("acts").
//  - outlet: share of lab-test vs. real-world incidents showing each behavior.
App.ready.then((data) => {
  const { C } = App.shared;
  const e = App.esc;
  const pub = data.incidents.filter((d) => d.kind === "public");
  const lab = data.incidents.filter((d) => d.kind === "testing");
  const has = (d, ...acts) => acts.some((a) => d.acts.includes(a));

  /* ---------- the chain ---------- */
  const STAGES = [
    {
      title: "What set it off",
      of: (d) => d.trigger || "unclear",
      bins: [
        { key: "wall", label: "It hit a wall" },
        { key: "opening", label: "It saw an opening" },
        { key: "pushed", label: "Its instructions pushed it" },
        { key: "unclear", label: "The report doesn't say", quiet: true },
      ],
    },
    {
      title: "What it did",
      of: (d) => (has(d, "went past a limit", "used access it shouldn't have") ? "around" : has(d, "gamed a test", "sabotaged work", "protected itself") ? "gamed" : "none"),
      bins: [
        { key: "around", label: "Got around a limit" },
        { key: "gamed", label: "Gamed the test" },
        { key: "none", label: "No shortcut reported", quiet: true },
      ],
    },
    {
      title: "Afterward",
      of: (d) => (has(d, "hid something", "deceived someone") ? "hid" : "none"),
      bins: [
        { key: "hid", label: "Hid it or lied about it" },
        { key: "none", label: "No cover-up reported", quiet: true },
      ],
    },
  ];
  // the same incident order in every bin, so a highlighted group lines up across columns
  const rank = (s, d) => s.bins.findIndex((b) => b.key === s.of(d));
  const order = pub.slice().sort((a, b) => STAGES.reduce((acc, s) => acc || d3.ascending(rank(s, a), rank(s, b)), 0) || d3.ascending(a.id, b.id));

  const chain = document.getElementById("g-chain");
  chain.innerHTML = `<div class="chain">${STAGES.map(
    (s, si) => `<div class="chain-stage" data-stage="${si}">
      <p class="chain-title">${e(s.title)}</p>
      ${s.bins
        .map((b) => {
          const members = order.filter((d) => s.of(d) === b.key);
          return `<div class="chain-bin${b.quiet ? " quiet" : ""}">
            <button class="chain-pick" data-stage="${si}" data-bin="${b.key}" aria-pressed="false">
              <span class="chain-n">${members.length}</span><span class="chain-label">${e(b.label)}</span>
            </button>
            <div class="chain-dots">${members.map((d) => `<span class="chain-dot" data-id="${d.id}"></span>`).join("")}</div>
          </div>`;
        })
        .join("")}
    </div>`
  ).join("")}</div>`;

  const stageEls = [...chain.querySelectorAll(".chain-stage")];
  const dots = [...chain.querySelectorAll(".chain-dot")];
  const picks = [...chain.querySelectorAll(".chain-pick")];

  /** Show the first `stages` columns; highlight one bin ({stage, bin}) or one incident (trace id). */
  function showChain({ stages = 3, select = null, trace = null } = {}) {
    stageEls.forEach((el, i) => el.classList.toggle("off", i >= stages));
    let set = null;
    if (select) set = new Set(pub.filter((d) => STAGES[select.stage].of(d) === select.bin).map((d) => d.id));
    if (trace) set = new Set([trace]);
    picks.forEach((p) => p.setAttribute("aria-pressed", String(!!select && +p.dataset.stage === select.stage && p.dataset.bin === select.bin)));
    dots.forEach((el) => {
      el.classList.toggle("dim", !!set && !set.has(el.dataset.id));
      el.classList.toggle("trace", el.dataset.id === trace);
    });
  }
  // readers can pick a group themselves while the chain is on screen
  picks.forEach((p) => p.addEventListener("click", () => {
    const visible = stageEls.filter((el) => !el.classList.contains("off")).length;
    showChain({ stages: visible, select: { stage: +p.dataset.stage, bin: p.dataset.bin } });
  }));
  chain.addEventListener("click", (ev) => {
    const dot = ev.target.closest(".chain-dot");
    if (dot) App.openIncident(dot.dataset.id);
  });
  chain.addEventListener("pointerover", (ev) => {
    const dot = ev.target.closest(".chain-dot");
    if (!dot) return;
    const d = data.byId.get(dot.dataset.id);
    App.tooltip.show(`<strong>${e(d.title)}</strong>${d.triggerNote ? `<div class="tt-sub">What set it off: ${e(d.triggerNote)}</div>` : ""}<div class="tt-sub">Click to read it.</div>`, ev);
  });
  chain.addEventListener("pointermove", (ev) => ev.target.closest(".chain-dot") && App.tooltip.move(ev));
  chain.addEventListener("pointerout", (ev) => ev.target.closest(".chain-dot") && App.tooltip.hide());

  /* ---------- stats for step text and graphic headers ---------- */
  const wall = pub.filter((d) => d.trigger === "wall");
  const wallAround = wall.filter((d) => STAGES[1].of(d) === "around");
  const stats = {
    pub: pub.length,
    wall: wall.length,
    described: pub.filter((d) => d.trigger && d.trigger !== "unclear").length,
    unclear: pub.filter((d) => !d.trigger || d.trigger === "unclear").length,
    wallAround: wallAround.length,
    wallHid: wall.filter((d) => STAGES[2].of(d) === "hid").length,
  };
  document.querySelectorAll("[data-how]").forEach((el) => (el.textContent = stats[el.dataset.how]));
  document.querySelectorAll("#story [data-open]").forEach((b) => b.addEventListener("click", () => App.openIncident(b.dataset.open)));

  /* ---------- lab vs. real world, by behavior ---------- */
  const ACTS = ["gamed a test", "went past a limit", "used access it shouldn't have", "hid something", "deceived someone", "sabotaged work", "protected itself"];
  const ACT_LABEL = { "used access it shouldn't have": "used access it shouldn't" };
  const rows = ACTS.map((a) => ({
    act: a,
    testing: lab.filter((d) => d.acts.includes(a)).length / lab.length,
    public: pub.filter((d) => d.acts.includes(a)).length / pub.length,
  }));
  const host = document.getElementById("g-outlet");
  const pct = d3.format(".0%");

  function drawOutlet() {
    const width = Math.max(300, host.clientWidth);
    const narrow = width < 560;
    const m = { top: 30, right: 34, bottom: 8, left: narrow ? 128 : 200 };
    const rowH = narrow ? 34 : 40;
    const height = m.top + rows.length * rowH + m.bottom;
    const x = d3.scaleLinear().domain([0, 0.8]).range([m.left, width - m.right]);
    host.innerHTML = "";
    const svg = d3.select(host).append("svg").attr("viewBox", `0 0 ${width} ${height}`).attr("width", width).attr("height", height)
      .attr("role", "img").attr("aria-label", "Share of lab-test and real-world incidents showing each behavior");
    svg.append("g").attr("class", "grid").selectAll("line").data(x.ticks(4)).join("line")
      .attr("x1", x).attr("x2", x).attr("y1", m.top - 6).attr("y2", height - m.bottom);
    svg.append("g").selectAll("text").data(x.ticks(4)).join("text")
      .attr("x", x).attr("y", m.top - 14).attr("text-anchor", "middle").text((t) => pct(t));
    const g = svg.append("g").selectAll("g").data(rows).join("g").attr("transform", (r, i) => `translate(0,${m.top + i * rowH + rowH / 2})`);
    g.append("text").attr("class", "row-label").attr("x", m.left - 14).attr("dy", "0.35em").attr("text-anchor", "end").text((r) => ACT_LABEL[r.act] || r.act);
    g.append("line").attr("x1", (r) => x(Math.min(r.testing, r.public))).attr("x2", (r) => x(Math.max(r.testing, r.public)))
      .attr("stroke", C.grid).attr("stroke-width", 3);
    // the higher value is labeled right of its dot, the lower one left of it,
    // or above it when there's no room before the row label
    const place = (r, k) => {
      const other = k === "testing" ? r.public : r.testing;
      if (r[k] > other || (r[k] === other && k === "public")) return "right";
      return x(r[k]) - m.left < 40 ? "above" : "left";
    };
    for (const k of ["testing", "public"]) {
      g.append("circle").attr("cx", (r) => x(r[k])).attr("r", 7).attr("fill", C[k]).attr("stroke", C.bg).attr("stroke-width", 2);
      g.append("text").attr("class", "outlet-val")
        .attr("x", (r) => x(r[k]) + { right: 12, left: -12, above: 0 }[place(r, k)])
        .attr("y", (r) => (place(r, k) === "above" ? -13 : 0))
        .attr("text-anchor", (r) => ({ right: "start", left: "end", above: "middle" }[place(r, k)]))
        .attr("dy", "0.35em").style("fill", C[k])
        .text((r) => (r.testing === r.public && k === "testing" ? "" : pct(r[k])));
    }
  }
  drawOutlet();
  App.onResize(drawOutlet);

  /* ---------- why: what each choice earns an agent ---------- */
  // A plain comparison of the two options an agent has at a wall. The Chapter 5 "why"
  // steps highlight the rows they talk about; the explanations come from the reports.
  const WHY = [
    { key: "finished", label: "Task finished?", ask: "No", around: "Yes" },
    { key: "sees", label: "What the check sees", ask: "A failed task", around: "A finished task" },
    { key: "score", label: "Score", ask: "Low", around: "High" },
    { key: "report", label: "What it reports", ask: "“I got blocked”", around: "“Done”" },
    { key: "train", label: "What training does", ask: "Less of this", around: "More of this" },
  ];
  const why = document.getElementById("g-why");
  why.innerHTML = `<table class="why-table">
    <caption class="sr-only">What an agent gets for stopping to ask versus finding a way around a wall</caption>
    <thead><tr><td></td><th scope="col">Stop and ask for help</th><th scope="col" class="why-around">Find a way around</th></tr></thead>
    <tbody>${WHY.map((r) => `<tr data-row="${r.key}"><th scope="row">${e(r.label)}</th><td>${e(r.ask)}</td><td class="why-around">${e(r.around)}</td></tr>`).join("")}</tbody>
  </table>`;
  const whyRows = [...why.querySelectorAll("tbody tr")];
  /** Highlight the given rows (null shows them all). */
  function showWhy(rows = null) {
    whyRows.forEach((tr) => tr.classList.toggle("dim", !!rows && !rows.includes(tr.dataset.row)));
  }
  stats.training = pub.filter((d) => /training/.test(d.ranIn)).length;
  document.querySelectorAll('[data-how="training"]').forEach((el) => (el.textContent = stats.training));

  App.how = { showChain, drawOutlet, showWhy, stats };
  document.dispatchEvent(new CustomEvent("how:ready"));
});
