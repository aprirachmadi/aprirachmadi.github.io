// Checks that the static projects block in index.html matches PROJECTS in site.js,
// and that the static skills index matches SKILLS + PROJECTS (rendered by the same
// skillIndexHTML() code site.js runs, cut from its SKILLS:RENDER markers).
// The static block (spotlight, two cards, 16 index rows with open details) is what
// crawlers, link previews and no-JS readers see; site.js replaces it on load.
//   node tests/static-projects-sync.cjs          # check, exit 1 on drift
//   node tests/static-projects-sync.cjs --write  # regenerate the static block
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const siteJs = fs.readFileSync(path.join(root, "site.js"), "utf8");
const indexPath = path.join(root, "index.html");
const rawIndex = fs.readFileSync(indexPath, "utf8");
const crlf = rawIndex.includes("\r\n");
const indexHtml = rawIndex.replace(/\r\n/g, "\n");

function grab(name, closer) {
  const marker = `const ${name} = `;
  const start = siteJs.indexOf(marker) + marker.length;
  const end = siteJs.indexOf(closer, start) + closer.length;
  return eval("(" + siteJs.slice(start, end).replace(/;$/, "") + ")");
}

const PROJECTS = grab("PROJECTS", "\n]");
const CATEGORY_LABELS = grab("CATEGORY_LABELS", "\n}");
const LINK_LABELS = grab("LINK_LABELS", "\n}");
const SKILLS = grab("SKILLS", "\n]");
const renderSrc = siteJs.slice(siteJs.indexOf("/* SKILLS:RENDER:START"), siteJs.indexOf("/* SKILLS:RENDER:END */"));
const { skillIndexHTML, rolesFromHTML } = new Function(renderSrc + "\nreturn { skillIndexHTML, rolesFromHTML };")();

const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clean = (arr) => (arr || []).map((s) => (s || "").trim()).filter(Boolean);
const cat = (p) => esc(CATEGORY_LABELS[p.categories[0]] || p.categories[0]);
const I = "        ";

// Mirrors linkButtons() in site.js
function links(p) {
  const a = (p.links || []).map((l) => {
    const ext = l.url.startsWith("projects/") ? "" : ' target="_blank" rel="noopener"';
    return `<a class="btn" href="${esc(l.url)}"${ext}>${esc(LINK_LABELS[l.type] || l.type)}</a>`;
  });
  return `<div class="project__actions">${a.join("")}</div>`;
}
const img = (p, cls) => `<img class="${cls}" src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy">`;
const tagRow = (p) =>
  `<div class="pcard__top"><span class="project__tag">${cat(p)}</span>${p.year ? `<span class="project__year">${esc(p.year)}</span>` : ""}</div>`;

function block(heading, items) {
  const c = clean(items);
  if (!c.length) return "";
  return `<div class="project__block"><h4>${heading}</h4><ul>${c.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`;
}

// Mirrors buildDetail() in site.js, rendered open (no inert)
function detail(p) {
  const meta = [["Role", p.role], ["Team", p.team], ["Dataset", p.dataset], ["Methods", p.methods]].filter(([, v]) => v);
  const main = [
    p.image ? img(p, "project__img") : "",
    p.sub ? `<p class="project__sub">${esc(p.sub)}</p>` : "",
    `<p class="project__lede">${esc(p.description)}</p>`,
    `<h4>Project Overview</h4>`,
    `<p class="project__detail-desc">${esc(p.longDescription || p.description)}</p>`,
    meta.length
      ? `<dl class="project__meta">${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`
      : "",
    block("Features", p.feats),
    (p.tech || []).length ? `<div class="project__tech">${p.tech.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : "",
  ].join("");
  const side = [
    (p.links || []).length ? links(p) : "",
    block("Outcomes &amp; Impact", p.outcomes),
    block("Challenges", p.challenges),
    block("Results", p.results),
  ].join("");
  return `<div class="project__detail" id="pd-${p.id}" role="region" aria-labelledby="pt-${p.id}"><div class="project__detail-clip"><div class="project__detail-grid"><div>${main}</div><div>${side}</div></div></div></div>`;
}

function spotlight(p) {
  return [
    `${I}<div class="proj-spotlight" id="projectSpotlight">`,
    `${I}  <article class="pspot rv" data-id="${p.id}">`,
    `${I}    <div class="pspot__media">${p.image ? img(p, "pspot__img") : ""}${p.metric ? `<p class="pspot__metric">${esc(p.metric)}</p>` : ""}</div>`,
    `${I}    <div class="pspot__body">${tagRow(p)}<h3 class="pspot__title">${esc(p.title)}</h3>${p.sub ? `<p class="project__sub">${esc(p.sub)}</p>` : ""}<p class="pspot__desc">${esc(p.description)}</p>${links(p)}</div>`,
    `${I}  </article>`,
    `${I}</div>`,
  ].join("\n");
}

function card(p) {
  return `${I}  <article class="pcard rv" data-id="${p.id}"><div class="pcard__media">${p.image ? img(p, "pcard__img") : ""}</div>${tagRow(p)}<h3 class="pcard__title">${esc(p.title)}</h3>${p.metric ? `<p class="pcard__metric">${esc(p.metric)}</p>` : ""}<p class="pcard__desc">${esc(p.description)}</p>${links(p)}</article>`;
}

function row(p, i) {
  const n = String(i + 1).padStart(2, "0");
  return [
    `${I}  <article class="prow" data-id="${p.id}" data-categories="${esc(p.categories.join("|"))}"${p.featured ? ' data-featured="true"' : ""}>`,
    `${I}    <div class="prow__toggle" id="pt-${p.id}"><span class="prow__n">${n}</span><span class="prow__title">${esc(p.title)}</span><span class="prow__cat">${cat(p)}</span><span class="prow__year">${esc(p.year || "")}</span><span class="prow__metric">${esc(p.metric || "")}</span>${p.featured ? '<span class="prow__feat">Featured</span>' : ""}</div>`,
    `${I}    ${detail(p)}`,
    `${I}  </article>`,
  ].join("\n");
}

const expected = [
  spotlight(PROJECTS[0]),
  `${I}<div class="proj-cards" id="projectCards">`,
  PROJECTS.slice(1, 3).map(card).join("\n"),
  `${I}</div>`,
  `${I}<div class="proj-filters" id="projectFilters"></div>`,
  `${I}<div class="projects" id="projectIndex">`,
  PROJECTS.map(row).join("\n"),
  `${I}</div>`,
].join("\n") + "\n";

const startMarker = "<!-- PROJECTS:STATIC:START -->\n";
const endMarker = "        <!-- PROJECTS:STATIC:END -->";
const start = indexHtml.indexOf(startMarker) + startMarker.length;
const end = indexHtml.indexOf(endMarker);
if (start < startMarker.length || end < 0) throw new Error("PROJECTS:STATIC markers not found in index.html");

// ---- skills index (static copy for no-JS) ----
const SI = "        ";
const expSection = indexHtml.slice(indexHtml.indexOf('id="experience"'), indexHtml.indexOf('id="awards"'));
const skillsExpected = skillIndexHTML(SKILLS, PROJECTS, rolesFromHTML(expSection)).split("\n").map((l) => SI + l).join("\n") + "\n";
const skStartMarker = "<!-- SKILLS:STATIC:START -->\n";
const skEndMarker = "        <!-- SKILLS:STATIC:END -->";
const skStart = indexHtml.indexOf(skStartMarker) + skStartMarker.length;
const skEnd = indexHtml.indexOf(skEndMarker);
if (skStart < skStartMarker.length || skEnd < 0) throw new Error("SKILLS:STATIC markers not found in index.html");

if (process.argv.includes("--write")) {
  let out = indexHtml.slice(0, skStart) + skillsExpected + indexHtml.slice(skEnd);
  const ps = out.indexOf(startMarker) + startMarker.length;
  const pe = out.indexOf(endMarker);
  out = out.slice(0, ps) + expected + out.slice(pe);
  fs.writeFileSync(indexPath, crlf ? out.replace(/\n/g, "\r\n") : out);
  console.log(`Wrote static projects block (${PROJECTS.length} rows) to index.html`);
  process.exit(0);
}

const actual = indexHtml.slice(start, end);
const fail = (m) => { console.error(m); process.exit(1); };
if (actual !== expected) {
  console.error("Static projects block in index.html is out of sync with PROJECTS in site.js.");
  fail("Run: node tests/static-projects-sync.cjs --write");
}
const ids = [...actual.matchAll(/<article class="prow" data-id="([^"]+)"/g)].map((m) => m[1]);
if (ids.length !== 16 || ids.join() !== PROJECTS.map((p) => p.id).join()) fail("Static rows are not the 16 PROJECTS ids in order");
if (ids[0] !== "tilik-agent") fail("First static row is not tilik-agent");
if (!actual.includes('<article class="pspot rv" data-id="tilik-agent">')) fail("Spotlight is not tilik-agent");
if (/inert/.test(actual)) fail("Static details must be open (no inert)");
// skills: in sync, every tool of every domain present, and every used-in link resolves to a project row
if (indexHtml.slice(skStart, skEnd) !== skillsExpected) {
  console.error("Static skills index in index.html is out of sync with SKILLS / PROJECTS in site.js.");
  fail("Run: node tests/static-projects-sync.cjs --write");
}
const skHtml = indexHtml.slice(skStart, skEnd);
const toolCount = SKILLS.reduce((a, g) => a + g.tools.length, 0);
const rowsHtml = [...skHtml.matchAll(/<th class="si__tool" scope="row" role="rowheader">([^<]+)<\/th>/g)].map((m) => m[1]);
if (rowsHtml.length !== toolCount) fail(`Skills index has ${rowsHtml.length} tool rows, expected ${toolCount}`);
for (const g of SKILLS) for (const t of g.tools) if (!rowsHtml.includes(esc(t))) fail(`Skills index is missing ${t}`);
for (const m of skHtml.matchAll(/href="#pt-([^"]+)"/g)) if (!actual.includes(`id="pt-${m[1]}"`)) fail(`Skills link #pt-${m[1]} has no project row`);
console.log(`OK: static projects block matches PROJECTS (${ids.length} rows, spotlight tilik-agent)`);
console.log(`OK: static skills index matches SKILLS (${toolCount} tools, ${SKILLS.length} domains, ${(skHtml.match(/href="#pt-/g) || []).length} project links)`);
