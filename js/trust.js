// Chapter 6, "Would you trust it?": the final decision. Readers pick one of three ways to
// run an agent on critical infrastructure. Every option shows what you get and what it
// costs, all three appear after a pick (the reader's first), and the page doesn't say
// which is right. The numbers in the text ([data-how]) are filled in by how.js.
(() => {
  const section = document.getElementById("trust");
  if (!section) return;
  const results = document.getElementById("rule-results");
  const buttons = [...section.querySelectorAll(".rule")];
  const articles = [...results.querySelectorAll(".rule-result")];

  function pick(rule) {
    buttons.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.rule === rule)));
    articles.forEach((a) => a.classList.toggle("chosen", a.dataset.rule === rule));
    const first = results.hidden;
    results.hidden = false;
    if (first) results.scrollIntoView({ behavior: App.reducedMotion ? "auto" : "smooth", block: "nearest" });
  }
  buttons.forEach((b) => b.addEventListener("click", () => pick(b.dataset.rule)));
  // arrow keys move between the options, as in any radio group
  section.querySelector(".rules").addEventListener("keydown", (ev) => {
    const i = buttons.indexOf(document.activeElement);
    if (i < 0 || !["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(ev.key)) return;
    ev.preventDefault();
    const step = ev.key === "ArrowRight" || ev.key === "ArrowDown" ? 1 : buttons.length - 1;
    const next = buttons[(i + step) % buttons.length];
    next.focus();
    pick(next.dataset.rule);
  });
  section.querySelectorAll("[data-open]").forEach((b) => b.addEventListener("click", () => App.openIncident(b.dataset.open)));
})();
