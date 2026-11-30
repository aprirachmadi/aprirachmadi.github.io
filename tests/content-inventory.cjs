// Content guard for the home redesign: every visible string recorded in
// tests/content-inventory.json must still be in index.html (after the approved
// transforms), unless it is listed in removedApproved.
//   node tests/content-inventory.cjs
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.join(__dirname, "..");

// Remove every element carrying data-decor, with its contents (depth-aware).
function stripDecor(html) {
  const open = /<([a-zA-Z][\w-]*)\b(?:"[^"]*"|'[^']*'|[^>"'])*?\bdata-decor\b(?:"[^"]*"|'[^']*'|[^>"'])*>/;
  const voids = new Set(["img", "br", "hr", "input", "meta", "link", "source", "wbr"]);
  for (;;) {
    const m = open.exec(html);
    if (!m) return html;
    const tag = m[1].toLowerCase();
    let end = m.index + m[0].length;
    if (!voids.has(tag) && !m[0].endsWith("/>")) {
      const re = new RegExp(`<(/?)${tag}\\b(?:"[^"]*"|'[^']*'|[^>"'])*>`, "gi");
      re.lastIndex = end;
      let depth = 1;
      let t;
      while (depth > 0 && (t = re.exec(html))) {
        depth += t[1] ? -1 : t[0].endsWith("/>") ? 0 : 1;
        end = t.index + t[0].length;
      }
    }
    html = html.slice(0, m.index) + html.slice(end);
  }
}

function normalizeHtml(html) {
  let s = String(html).replace(/\r\n/g, "\n");
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<(script|style|template)\b[\s\S]*?<\/\1\s*>/gi, "");
  s = stripDecor(s);
  s = s.replace(/<[^>]*>/g, "");
  s = s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|nbsp);|&#39;/gi, (m, e) => {
    if (m === "&#39;") return "'";
    const k = e.toLowerCase();
    if (k === "amp") return "&";
    if (k === "lt") return "<";
    if (k === "gt") return ">";
    if (k === "quot") return '"';
    if (k === "nbsp") return " ";
    const cp = k[1] === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return String.fromCodePoint(cp);
  });
  return s.replace(/\s+/g, " ").trim();
}

function evalProjects() {
  const siteJs = fs.readFileSync(path.join(root, "site.js"), "utf8");
  const marker = "const PROJECTS = ";
  const start = siteJs.indexOf(marker) + marker.length;
  const end = siteJs.indexOf("\n]", start) + 2;
  return eval("(" + siteJs.slice(start, end).replace(/;$/, "") + ")");
}

module.exports = { normalizeHtml, stripDecor, evalProjects };

if (require.main === module) {
  const inv = JSON.parse(fs.readFileSync(path.join(__dirname, "content-inventory.json"), "utf8"));
  const raw = fs.readFileSync(path.join(root, "index.html"), "utf8").replace(/\r\n/g, "\n");
  const text = normalizeHtml(raw);
  const failures = [];
  const fail = (group, msg) => failures.push(`[${group}] ${msg}`);

  for (const s of inv.required) if (!text.includes(s)) fail("missing text", JSON.stringify(s));
  for (const a of inv.requiredAttrs) if (!raw.includes(a)) fail("missing attr", JSON.stringify(a));

  const projects = evalProjects();
  try {
    assert.deepStrictEqual(projects, inv.projects);
  } catch (e) {
    fail("projects", "PROJECTS in site.js differs from the snapshot: " + e.message.split("\n")[0]);
  }
  if (projects[0].id !== "tilik-agent") fail("projects", `PROJECTS[0].id is ${projects[0].id}, expected tilik-agent`);

  let at = -1;
  for (const id of inv.order.sections) {
    const i = raw.indexOf(`id="${id}"`);
    if (i < 0) fail("section order", `id="${id}" not found`);
    else if (i < at) fail("section order", `id="${id}" is out of order (expected ${inv.order.sections.join(" > ")})`);
    else at = i;
  }
  for (const group of ["experience", "awards"]) {
    let pos = -1;
    for (const name of inv.order[group]) {
      const i = text.indexOf(name, pos + 1);
      if (i < 0) fail(`${group} order`, `${JSON.stringify(name)} not found after the previous entry`);
      else pos = i;
    }
  }
  let lp = -1;
  for (const label of inv.order.labels) {
    const i = text.indexOf(label, lp + 1);
    if (i < 0) fail("section labels", `${JSON.stringify(label)} not found after the previous label`);
    else lp = i;
  }

  // Per-entry coupling: each field of an award / job must sit inside that entry's own window.
  // Window = from the entry start to the next entry start, or to the nearest other-section heading.
  const headings = Object.entries(inv.order.headings);
  for (const group of ["experience", "awards"]) {
    const starts = [];
    let from = -1;
    for (const rec of inv.entries[group]) {
      let i = text.indexOf(rec.name, from + 1);
      if (i < 0) { starts.push(-1); continue; }
      from = i;
      if (group === "experience") {
        // the role is written just before the organisation; pull the start back to it
        const role = rec.fields[0];
        const j = text.lastIndexOf(role, i);
        if (j >= 0 && i - j < 300) i = j;
      }
      starts.push(i);
    }
    inv.entries[group].forEach((rec, k) => {
      if (starts[k] < 0) return; // name missing: already reported by the order check
      let end = text.length;
      const next = starts.slice(k + 1).find((x) => x > starts[k]);
      if (next !== undefined) end = next;
      for (const [sec, h] of headings) {
        if (sec === group) continue;
        const hi = text.indexOf(h, starts[k] + 1);
        if (hi >= 0 && hi < end) end = hi;
      }
      const win = text.slice(starts[k], end);
      for (const f of rec.fields) if (!win.includes(f)) fail(`${group} entry`, `${rec.name}: ${JSON.stringify(f)} not inside its entry`);
    });
  }

  if (raw.includes("Dwi")) fail("name", 'the string "Dwi" still appears in index.html');

  if (failures.length) {
    console.error(failures.join("\n"));
    console.error(`\nFAIL: ${failures.length} problem(s)`);
    process.exit(1);
  }
  console.log(`OK: ${inv.required.length} strings, ${inv.requiredAttrs.length} attrs, ${inv.projects.length} projects, order intact`);
}
