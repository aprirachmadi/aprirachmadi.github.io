/* Scroll motion: Lenis, scramble, reveals, counters, marquee,
   scroll-fill statement and stacking cards.
   Globals: initMotion({reduced, signal}), scrambleTo, countUp, revealAll, runHeroIntro, window.__lenis.
   Ported from the approved mock-up (motion-v3). Under reduced motion nothing
   scrambles, counts, drifts or smooth-scrolls: everything is simply shown. */

const SCRAMBLE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%&*/<>{}";
let motionReduced = false;
let heroHeld = true; // hero .rv elements are revealed by runHeroIntro, not by the sweep
window.__lenis = null;

/* ---------- scramble ---------- */
function scrambleTo(el, text, opts) {
  const o = opts || {};
  const speed = o.speed || 2;
  const delay = o.delay || 0;
  el.setAttribute("aria-label", text); // accessible name is final before any animation
  const dot = el.querySelector(".hero__dot"); // hero name keeps its trailing dot
  const dotNode = dot ? dot.cloneNode(true) : null;
  const token = (el._scrToken = (el._scrToken || 0) + 1);
  const put = (s) => {
    el.textContent = s;
    if (dotNode) el.appendChild(dotNode.cloneNode(true));
  };
  if (motionReduced) { put(text); return Promise.resolve(); }
  return new Promise((resolve) => {
    let f = 0;
    const total = text.length * speed + 18;
    const run = () => {
      if (el._scrToken !== token) return resolve(); // superseded by a newer scramble
      f++;
      if (f >= total) { put(text); return resolve(); }
      let out = "";
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        out += c === " " || f > i * speed + 12 ? c : SCRAMBLE_CHARS[(Math.random() * SCRAMBLE_CHARS.length) | 0];
      }
      put(out);
      requestAnimationFrame(run);
    };
    setTimeout(run, delay);
  });
}

/* ---------- count up ---------- */
function countUp(el) {
  if (el._counted) return;
  el._counted = true;
  const to = Number(el.dataset.count);
  const suffix = el.dataset.suffix || "";
  const final = to + suffix;
  if (motionReduced || !isFinite(to)) { el.textContent = final; return; }
  const t0 = performance.now();
  const d = 1400;
  el.textContent = 0 + suffix;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / d);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = p >= 1 ? final : Math.round(to * e) + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------- reveals ---------- */
function revealEl(el) {
  el.classList.add("on");
  el.querySelectorAll("[data-count]").forEach(countUp);
}

function revealAll(reach) {
  const lim = window.innerHeight * (typeof reach === "number" ? reach : 0.92);
  document.querySelectorAll(".rv:not(.on)").forEach((el) => {
    if (heroHeld && el.closest(".hero")) return;
    if (el.getBoundingClientRect().top < lim) revealEl(el);
  });
}

/* ---------- hero intro (own function so the opening can call it) ---------- */
function splitLede(lede) {
  if (lede._orig === undefined) lede._orig = lede.innerHTML;
  else lede.innerHTML = lede._orig;
  // 1. wrap every word, remembering its formatting wrapper (b / .hero__punch)
  const words = [];
  let space = true; // was the previous token whitespace? (punctuation after </b> must stay glued)
  const walk = (node, wrap) => {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) {
        n.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) space = true;
          else { words.push({ w: t, wrap, glue: !space }); space = false; }
        });
      } else if (n.nodeType === 1) walk(n, n);
    });
  };
  walk(lede, null);
  const make = (item) => {
    const s = document.createElement("span");
    s.className = "lw";
    if (item.wrap) { const c = item.wrap.cloneNode(false); c.textContent = item.w; s.appendChild(c); }
    else s.textContent = item.w;
    return s;
  };
  lede.textContent = "";
  const probes = words.map((it, i) => {
    const s = make(it);
    if (i && !it.glue) lede.appendChild(document.createTextNode(" "));
    lede.appendChild(s);
    return s;
  });
  // 2. group by wrapped line
  const lines = [];
  let lastTop = null;
  probes.forEach((s, i) => {
    const top = s.offsetTop;
    if (lastTop === null || Math.abs(top - lastTop) > 4) { lines.push([]); lastTop = top; }
    lines[lines.length - 1].push(i);
  });
  // 3. rebuild as .line > span
  lede.textContent = "";
  lines.forEach((idx) => {
    const line = document.createElement("span");
    line.className = "line";
    const inner = document.createElement("span");
    idx.forEach((i, k) => {
      if (k && !words[i].glue) inner.appendChild(document.createTextNode(" "));
      inner.appendChild(make(words[i]).firstChild || make(words[i]));
    });
    line.appendChild(inner);
    lede.appendChild(line);
  });
}

function runHeroIntro(opts) {
  const o = opts || {};
  const hero = document.getElementById("hero");
  if (!hero) { heroHeld = false; return; }
  const nameEl = hero.querySelector(".hero__name");
  const rvs = [...hero.querySelectorAll(".rv")];
  if (motionReduced) {
    heroHeld = false;
    rvs.forEach((el) => el.classList.add("on"));
    return;
  }
  const lede = hero.querySelector(".hero__lede");
  if (lede) {
    splitLede(lede);
    let w = window.innerWidth, tm;
    window.addEventListener("resize", () => {
      clearTimeout(tm);
      tm = setTimeout(() => {
        if (window.innerWidth === w) return;
        w = window.innerWidth;
        const on = lede.classList.contains("on");
        lede.style.transition = "none";
        splitLede(lede);
        if (on) lede.classList.add("on");
        requestAnimationFrame(() => { lede.style.transition = ""; });
      }, 200);
    });
  }
  if (nameEl && o.scrambleName) scrambleTo(nameEl, nameEl.getAttribute("aria-label") || "Apri Rachmadi", { speed: 2, delay: 150 });
  const at = (ms, fn) => setTimeout(fn, ms);
  const show = (sel, ms) => hero.querySelectorAll(sel).forEach((el) => at(ms, () => el.classList.add("on")));
  show(".hero__eyebrow", 300);
  show(".hero__status", 450);
  show(".hero__lede", 500);
  show(".hero__cta", 800);
  show(".hero__socials", 900);
  show(".hero__proof-head", 600);
  show(".hero__row", 700); // CSS staggers the rows by .1s each
  show(".hero__meta", 1100);
  at(700, () => hero.querySelectorAll("[data-count]").forEach(countUp));
  at(1500, () => { heroHeld = false; revealAll(); });
}

/* ---------- headings ---------- */
function initHeadingScramble() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      io.unobserve(el);
      const text = el.textContent;
      el.style.minHeight = el.offsetHeight + "px"; // scrambled glyphs must not reflow the section
      scrambleTo(el, text, { speed: 1 }).then(() => { el.style.minHeight = ""; });
    });
  }, { threshold: 0.2 });
  document.querySelectorAll("[data-scramble]").forEach((el) => io.observe(el));
}

/* ---------- marquee ---------- */
function initMarquee(reduced) {
  const track = document.querySelector(".marquee__track");
  if (!track) return null;
  const unit = track.innerHTML;
  track.innerHTML = unit + " " + unit + " " + unit;
  if (reduced) return null;
  const host = track.closest(".marquee");
  let visible = true;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(host);
  let mx = 0, lastY = window.scrollY, vel = 0, dir = 1;
  return function frame() {
    const y = window.scrollY, dy = y - lastY;
    lastY = y;
    vel += (dy - vel) * 0.1;
    if (Math.abs(dy) > 0.5) dir = dy > 0 ? 1 : -1;
    if (!visible) return;
    mx -= (0.6 + Math.abs(vel) * 0.35) * dir;
    const w = track.scrollWidth / 3;
    if (mx < -w) mx += w;
    if (mx > 0) mx -= w;
    track.style.transform = "translateX(" + mx + "px)";
  };
}

/* ---------- scroll-fill statement ---------- */
function initFill(reduced) {
  const text = document.getElementById("aboutText");
  const section = document.querySelector(".statement");
  const pills = [...document.querySelectorAll(".statement .pill")];
  if (!text || !section) return () => {};
  if (reduced) { pills.forEach((p) => p.classList.add("on")); return () => {}; }
  const split = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) frag.appendChild(document.createTextNode(t));
          else {
            const s = document.createElement("span");
            s.className = "w" + (node.classList && node.classList.contains("hl") ? " hl" : "");
            s.textContent = t;
            frag.appendChild(s);
          }
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.classList.contains("pill")) split(n);
    });
  };
  split(text);
  const words = [...text.querySelectorAll(".w")];
  pills.forEach((p) => { p._w = words.findIndex((w) => w.textContent.startsWith(p.dataset.at)); });
  return function update() {
    const r = section.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    let p;
    if (r.bottom <= 0) p = 2; // entirely above the viewport: everything filled
    else p = (total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1) * 1.08;
    const n = p >= 1.08 ? words.length : Math.floor(p * words.length);
    words.forEach((w, i) => w.classList.toggle("on", i < n));
    pills.forEach((pl) => pl.classList.toggle("on", n >= words.length || n > pl._w + 3));
  };
}

/* ---------- stacking cards ---------- */
function initStack(reduced) {
  const cards = [...document.querySelectorAll(".skill-card")];
  if (reduced || !cards.length) return () => {};
  // inline scale must follow the scroll exactly, so the reveal transition only covers opacity
  cards.forEach((c) => { c.style.transition = "opacity 1s var(--ease)"; });
  return function update() {
    cards.forEach((c, i) => {
      const next = cards[i + 1];
      if (!next) { c.style.transform = ""; c.style.filter = ""; return; }
      const nextTop = next.getBoundingClientRect().top;
      const q = Math.min(1, Math.max(0, 1 - (nextTop - 110) / (window.innerHeight * 0.6)));
      if (q === 0) { c.style.transform = ""; c.style.filter = ""; return; }
      c.style.transform = "scale(" + (1 - q * 0.06) + ")";
      c.style.filter = "brightness(" + (1 - q * 0.45) + ")";
    });
  };
}

/* ---------- hero scroll ---------- */
function initHeroScroll() {
  const inner = document.querySelector(".hero__inner");
  const nameEl = document.querySelector(".hero__name");
  const canvas = document.getElementById("signalCanvas");
  return function update() {
    const p = Math.min(1, window.scrollY / window.innerHeight);
    if (inner) { inner.style.transform = "translateY(" + -p * 120 + "px)"; inner.style.opacity = 1 - p * 1.1; }
    if (nameEl) nameEl.style.letterSpacing = -0.055 + p * 0.06 + "em";
    if (canvas) canvas.style.transform = "scale(" + (1 + p * 0.15) + ")";
  };
}

/* ---------- init ---------- */
function initMotion(opts) {
  const reduced = !!(opts && opts.reduced);
  motionReduced = reduced;

  // reduced: show everything now, no animation of any kind
  if (reduced) {
    heroHeld = false;
    document.querySelectorAll(".rv").forEach((el) => el.classList.add("on"));
    document.querySelectorAll("[data-count]").forEach(countUp);
    initFill(true);
    initMarquee(true);
    runHeroIntro({ scrambleName: false });
    return;
  }

  const useLenis = typeof Lenis === "function" && new URLSearchParams(location.search).get("motion") !== "nolenis";
  let lenis = null;
  if (useLenis) {
    try { lenis = new Lenis({ lerp: 0.085, smoothWheel: true }); } catch (e) { lenis = null; }
  }
  window.__lenis = lenis;

  const marquee = initMarquee(false);
  const fill = initFill(false);
  const stack = initStack(false);
  const hero = initHeroScroll();

  const onScroll = () => { hero(); fill(); stack(); revealAll(); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  const loop = (t) => {
    if (lenis) lenis.raf(t);
    if (marquee) marquee();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  // reveal on view (the sweep in onScroll is the safety net for fast scrolls)
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      revealEl(e.target);
    });
  }, { threshold: 0.2 });
  document.querySelectorAll(".rv").forEach((el) => { if (!el.closest(".hero")) io.observe(el); });

  initHeadingScramble();

  // anchor links: Lenis when present, native otherwise; always sweep after the jump
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (ev) => {
      const href = a.getAttribute("href");
      const target = href.length > 1 ? document.querySelector(href) : null;
      if (lenis && target) {
        ev.preventDefault();
        lenis.scrollTo(target, { offset: -80, onComplete: () => { onScroll(); revealAll(1.5); } });
      }
      [300, 900, 1600].forEach((ms) => setTimeout(() => { onScroll(); revealAll(1.5); }, ms));
    });
  });

  onScroll();
  // the tokens opening (js/opening.js) plays first; once it hands off, the hero intro
  // continues. When it doesn't play (repeat visit, deep link, error), the name scrambles in.
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  let opening;
  try {
    const nameEl = document.querySelector(".hero__name");
    opening = typeof playOpening === "function" && nameEl
      ? Promise.resolve(playOpening({ nameEl, signal: opts && opts.signal, reduced }))
      : Promise.resolve({ played: false });
  } catch (e) {
    opening = Promise.resolve({ played: false });
  }
  opening
    .catch(() => ({ played: false }))
    .then((r) => fontsReady.then(() => runHeroIntro({ scrambleName: !(r && r.played) })));
  setTimeout(() => { heroHeld = false; revealAll(); }, 6000); // safety: never leave the hero hidden
}
