// Regenerates tests/content-inventory.json from the CURRENT index.html.
// Run it once, before the redesign touches index.html:  node tests/snapshot-content.cjs
// It keeps the approved transforms/removals/order already in the json (or uses the defaults below).
const fs = require("fs");
const path = require("path");
const { normalizeHtml, evalProjects } = require("./content-inventory.cjs");

const root = path.join(__dirname, "..");
const outPath = path.join(__dirname, "content-inventory.json");
const raw = fs.readFileSync(path.join(root, "index.html"), "utf8").replace(/\r\n/g, "\n");

const defaults = {
  transforms: [
    ["Apri Dwi Rachmadi", "Apri Rachmadi"],
    ["apri.rachmadi", "Apri Rachmadi"],
    ["Designed & built with retro-futurist intent.", "Designed & built from signal, not noise."],
    ["Open the Index", "See projects"],
    ["Commission Work", "Email me"],
    ["Open to work", "Open to AI engineering roles · Remote"],
  ],
  removedApproved: [
    "APR-2026 / EDITION 03 — SHOWING: ALL EXHIBITS",
    "Exhibits / AI systems / 2026",
    "Verify the work",
    "Apri Dwi Rachmadi — AI Systems",
    "Exhibits 01–16 / verified & on record",
    "© 2026 / reserved for future evidence",
    "folio 03 / 16 exhibits",
    "View all projects",
    "yolo reading ballots at 0.8% CER",
    "Statistics graduate of Universitas Diponegoro and a Bangkit Machine Learning Distinction graduate — I build models end-to-end across LLMs, computer vision, NLP, and tabular data, with a strong analytical foundation honed through national data competitions.",
  ],
  order: {
    labels: ["01 / About", "02 / Experience", "03 / Awards & Honors", "04 / Projects", "05 / Skills", "06 / Contact"],
    // section headings, used as window boundaries for the per-entry checks
    headings: {
      experience: "Where the scorecards came from.",
      awards: "Five finals. One first place. Zero by accident.",
      projects: "Sixteen exhibits. Nothing runs unaudited.",
      about: "Statistically trained. Production-hardened.",
      contact: "Let's put something on the record.",
    },
    sections: ["about", "experience", "awards", "projects", "skills", "contact"],
    experience: ["GDP Labs", "PT Salam Pacific Indonesia Lines", "Braincore", "Bangkit Academy", "Universitas Diponegoro"],
    awards: [
      "Satria Data Big Data Challenge 2024",
      "Gammafest Data Science Competition",
      "Logika UI Statistics Team Competition",
      "Pekan Raya Statistika (PRS) ASEAN Data Analysis",
      "Satria Data Big Data Challenge 2023",
      "Joints Data Mining Competition",
      "Satria Data Big Data Challenge 2022",
    ],
  },
};
let prev = {};
try { prev = JSON.parse(fs.readFileSync(outPath, "utf8")); } catch {}
const transforms = prev.transforms || defaults.transforms;
const removedApproved = prev.removedApproved || defaults.removedApproved;
const order = { ...defaults.order, ...(prev.order || {}) };

// ---- minimal HTML tree -------------------------------------------------
const VOID = new Set(["meta", "link", "img", "br", "hr", "input", "source", "wbr"]);
const RAWTEXT = new Set(["script", "style"]);
function parse(html) {
  const rootEl = { tag: "#root", attrs: {}, children: [] };
  const stack = [rootEl];
  const tagRe = /<!--[\s\S]*?-->|<!doctype[^>]*>|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gy;
  let pos = 0;
  const top = () => stack[stack.length - 1];
  while (pos < html.length) {
    const lt = html.indexOf("<", pos);
    const textEnd = lt < 0 ? html.length : lt;
    if (textEnd > pos) top().children.push({ text: html.slice(pos, textEnd) });
    if (lt < 0) break;
    tagRe.lastIndex = lt;
    const m = tagRe.exec(html);
    if (!m) { top().children.push({ text: "<" }); pos = lt + 1; continue; }
    pos = tagRe.lastIndex;
    if (!m[2]) continue; // comment / doctype
    const tag = m[2].toLowerCase();
    if (m[1]) {
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break; }
      continue;
    }
    const attrs = {};
    m[3].replace(/([^\s=\/"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g, (_, k, a, b, c) => {
      attrs[k.toLowerCase()] = a ?? b ?? c ?? "";
    });
    const el = { tag, attrs, children: [] };
    top().children.push(el);
    if (RAWTEXT.has(tag)) {
      const close = html.toLowerCase().indexOf("</" + tag, pos);
      pos = html.indexOf(">", close) + 1;
    } else if (!VOID.has(tag) && !m[0].endsWith("/>")) stack.push(el);
  }
  return rootEl;
}
const tree = parse(raw);

const find = (n, f, out = []) => { if (n.tag && f(n)) out.push(n); (n.children || []).forEach((c) => find(c, f, out)); return out; };
const byTag = (t) => find(tree, (n) => n.tag === t);

const INLINE = new Set(["b", "em", "i", "strong", "span", "a", "br", "small", "u", "code"]);
const SKIP_TAGS = new Set(["script", "style", "svg", "template", "noscript", "canvas", "head"]);
const hasLetterOrDigit = (s) => /[\p{L}\p{N}]/u.test(s);

// Elements never listed as text: scripts/svg, decor, the cursor, the boot counter, the
// static project block (covered by `projects`) and the JS-filled filter bar.
function skipped(n) {
  if (SKIP_TAGS.has(n.tag) || "data-decor" in n.attrs) return true;
  const cls = n.attrs.class || "";
  return n.attrs.id === "projectGrid" || n.attrs.id === "projectFilters" ||
    /\b(cursor|intro__inner)\b/.test(cls);
}

function render(n) {
  if (n.text !== undefined) return n.text;
  if (skipped(n) || glyphOnly(n)) return "";
  const inner = n.children.map(render).join("");
  return n.tag === "#root" ? inner : `<${n.tag}>${inner}</${n.tag}>`;
}
// Pure-glyph elements (✳ ✦ ↘ ↓; non-ASCII, no letters or digits): decoration, not information.
// ASCII punctuation such as the "." in the nav brand is kept.
function glyphOnly(n) {
  if (!n.tag || n.tag === "#root" || n.children.length === 0) return false;
  const t = normalizeHtml(n.children.map((c) => (c.text !== undefined ? c.text : renderPlain(c))).join(""));
  return t !== "" && !hasLetterOrDigit(t) && /[^\x00-\x7f]/.test(t);
}
function renderPlain(n) {
  return n.text !== undefined ? n.text : (n.children || []).map(renderPlain).join("");
}
const textOf = (n) => normalizeHtml(render(n));
// <br> is a line break in the page: list each line on its own so the order test does not depend on how the markup joins them
const textParts = (n) => render(n).split(/<br><\/br>/).map(normalizeHtml).filter(Boolean);
const allInline = (n) => n.children.every((c) => c.text !== undefined || (INLINE.has(c.tag) && allInline(c)));
const ownText = (n) => n.children.some((c) => c.text !== undefined && c.text.trim() !== "");

const strings = [];
function walk(n, out = strings) {
  if (n.text !== undefined || skipped(n) || glyphOnly(n)) return;
  const t = textOf(n);
  if (/^h[1-6]$/.test(n.tag)) { if (t) out.push(...textParts(n)); return; } // headings: whole, never fragments
  if (n.tag !== "#root" && t && allInline(n) && (ownText(n) || n.children.length === 0 || !n.children.some((c) => c.tag))) {
    out.push(...textParts(n));
    if (n.children.some((c) => c.tag)) n.children.forEach((c) => c.tag && walk(c, out)); // also the parts
    return;
  }
  n.children.forEach((c) => walk(c, out));
}
// body without the intro boot head handled below; <title> is in <head>
const body = byTag("body")[0];
walk(body);
const title = byTag("title")[0];
strings.unshift(normalizeHtml(renderPlain(title)));

// ---- attributes --------------------------------------------------------
const attrs = [];
const metas = byTag("meta").filter((m) => /^(og:|twitter:)/.test(m.attrs.property || m.attrs.name || "") || m.attrs.name === "description");
for (const m of metas) if (m.attrs.content && !/^\d+$/.test(m.attrs.content)) attrs.push(m.attrs.content);
for (const l of byTag("link")) if (["canonical", "icon", "apple-touch-icon"].includes(l.attrs.rel)) attrs.push(l.attrs.href);
// body href/src/action/placeholder, minus the static project block (covered by `projects`) and scripts
const inGrid = new Set(find(tree, (n) => n.attrs && n.attrs.id === "projectGrid").flatMap((g) => find(g, () => true)));
const attrList = [];
for (const n of find(body, () => true)) {
  if (inGrid.has(n) || n.tag === "script") continue;
  for (const k of ["href", "src", "action", "placeholder"]) {
    if (n.attrs[k] && !n.attrs[k].startsWith("#")) attrList.push(n.attrs[k]);
  }
}

// ---- transforms, removals, output -------------------------------------
const transform = (s) => transforms.reduce((acc, [from, to]) => acc.split(from).join(to), s);
const removedHit = (pre) => removedApproved.some((r) => pre.includes(r));
const uniq = (a) => [...new Set(a)];

// Section numbering is being redone (order.labels checks the new numbers), so required keeps only the words.
const stripNumber = (s) => s.replace(/^0[1-5](?: \/)? (?=\p{L})/u, "");
const required = uniq(strings.filter((s) => !removedHit(s) && !/^0[1-6]$/.test(s)).map(transform).map(stripNumber)).filter(Boolean);
const requiredAttrs = uniq([...attrs, ...attrList].filter(Boolean).map(transform));

// per-entry records: every field must appear inside that entry's own window (see content-inventory.cjs)
function entries(sectionId) {
  const sec = find(body, (n) => n.attrs.id === sectionId)[0];
  return find(sec, (n) => /\btl-item\b/.test(n.attrs.class || "")).map((item) => {
    const fields = [];
    item.children.forEach((c) => c.tag && walk(c, fields));
    return uniq(fields.map(transform).map((f) => f.replace(/^· /, ""))).filter(Boolean);
  });
}
const entryRecords = {};
for (const group of ["experience", "awards"]) {
  const lists = entries(group);
  assertSame(lists.length, order[group].length, `${group} entry count`);
  entryRecords[group] = order[group].map((name, i) => {
    if (!lists[i].some((f) => f.includes(name))) throw new Error(`${group} entry ${i} does not contain ${name}`);
    return { name, fields: lists[i] };
  });
}
function assertSame(a, b, what) { if (a !== b) throw new Error(`${what}: ${a} vs ${b}`); }

const out = {
  transforms,
  removedApproved,
  required,
  requiredAttrs,
  order,
  entries: entryRecords,
  projects: JSON.parse(JSON.stringify(evalProjects())),
};
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
console.log(`Wrote ${required.length} strings, ${requiredAttrs.length} attrs, ${out.projects.length} projects`);
