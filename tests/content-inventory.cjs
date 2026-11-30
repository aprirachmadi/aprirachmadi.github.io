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

// Per-entry coupling: a field must belong to its own award / job, not just appear somewhere.
// 1. Lookups are bounded to the entry's section: from its heading to the next other-section heading.
// 2. Each field is assigned by nearest name: any occurrence in the section whose closest entry
//    name (gap in characters to the name's span) is this entry's name passes. Fields may sit before
//    or after the name, in any order.
// 3. Long fields (bullets, descriptions; over 60 chars) also pass when this entry's name is the
//    closest name BEFORE them. A job's name sits mid-header, so the last bullet of a long entry can be
//    nearer to the next entry's role line than to its own name.
// 4. A field that is part of the entry's own name (the year in "Satria Data ... 2024") is covered by the name.
function entryFailures(text, inv) {
  const out = [];
  const headings = Object.entries(inv.order.headings);
  for (const group of ["experience", "awards"]) {
    const h = inv.order.headings[group];
    const hs = text.indexOf(h);
    if (hs < 0) { out.push(`[${group} entry] section heading ${JSON.stringify(h)} not found`); continue; }
    let end = text.length;
    for (const [sec, other] of headings) {
      if (sec === group) continue;
      const i = text.indexOf(other, hs + 1);
      if (i >= 0 && i < end) end = i;
    }
    const sec = text.slice(hs, end);
    const names = [];
    let from = -1;
    for (const rec of inv.entries[group]) {
      const i = sec.indexOf(rec.name, from + 1);
      if (i >= 0) from = i;
      names.push(i < 0 ? null : [i, i + rec.name.length]);
    }
    const gap = (pos, len, span) => (pos + len <= span[0] ? span[0] - (pos + len) : pos >= span[1] ? pos - span[1] : 0);
    inv.entries[group].forEach((rec, k) => {
      if (!names[k]) return; // name missing: reported by the order check
      for (const f of rec.fields) {
        if (rec.name.includes(f)) continue;
        let ok = false;
        let seen = false;
        for (let pos = sec.indexOf(f); pos >= 0 && !ok; pos = sec.indexOf(f, pos + 1)) {
          seen = true;
          let best = -1;
          let bestGap = Infinity;
          names.forEach((sp, j) => {
            if (!sp) return;
            const g = gap(pos, f.length, sp);
            if (g < bestGap) { bestGap = g; best = j; }
          });
          ok = best === k;
          if (!ok && f.length > 60) {
            let prev = -1;
            names.forEach((sp, j) => { if (sp && sp[0] <= pos && (prev < 0 || sp[0] > names[prev][0])) prev = j; });
            ok = prev === k;
          }
        }
        if (!ok) out.push(`[${group} entry] ${rec.name}: ${JSON.stringify(f)} ${seen ? "belongs to a different entry" : "not found in the section"}`);
      }
    });
  }
  return out;
}

module.exports = { normalizeHtml, stripDecor, evalProjects, entryFailures };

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

  for (const m of entryFailures(text, inv)) failures.push(m);

  if (raw.includes("Dwi")) fail("name", 'the string "Dwi" still appears in index.html');

  if (failures.length) {
    console.error(failures.join("\n"));
    console.error(`\nFAIL: ${failures.length} problem(s)`);
    process.exit(1);
  }
  console.log(`OK: ${inv.required.length} strings, ${inv.requiredAttrs.length} attrs, ${inv.projects.length} projects, order intact`);
}
