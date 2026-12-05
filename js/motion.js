/* Scroll motion: Lenis, scramble, reveals, counters, hero intro,
   scroll-fill statement.
   Globals: initMotion({reduced, signal}), scrambleTo, decodeIn, rollIn, countUp, revealAll, runHeroIntro, window.__lenis.
   Ported from the approved mock-up (motion-v3). Under reduced motion nothing
   scrambles, counts, smooth-scrolls: everything is simply shown. */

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
    inner.style.transitionDelay = (lines.indexOf(idx) * 0.08).toFixed(2) + "s";
    line.appendChild(inner);
    lede.appendChild(line);
  });
}

/* Decode a label in place: an sr-only copy keeps the real text for assistive tech
   (its accessible text is final before anything moves) while an aria-hidden copy
   scrambles in at ~25ms per character. The original markup is restored at the end. */
function decodeIn(el, speed) {
  if (motionReduced || !el || el._decoding) return Promise.resolve();
  el._decoding = true;
  const orig = el.innerHTML;
  // Scrambled glyphs are wider than the final text and can wrap to a second line;
  // hold the final height so nothing around the label jumps while it decodes.
  const hold = el.offsetHeight;
  if (hold) { el.style.height = hold + "px"; el.style.overflow = "hidden"; }
  const jobs = [];
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3 && n.textContent.trim()) {
        const text = n.textContent;
        const box = document.createElement("span");
        const sr = document.createElement("span");
        sr.className = "sr-only";
        sr.textContent = text;
        const vis = document.createElement("span");
        vis.setAttribute("aria-hidden", "true");
        box.append(sr, vis);
        n.replaceWith(box);
        jobs.push(scrambleTo(vis, text, { speed: speed || 1.5 }));
      } else if (n.nodeType === 1 && !n.classList.contains("dot")) walk(n);
    });
  };
  walk(el);
  return Promise.all(jobs).then(() => {
    el.innerHTML = orig;
    el.style.height = "";
    el.style.overflow = "";
    el._decoding = false;
  });
}

/* Digits roll through glyphs and lock in left to right (hero proof only). */
function rollIn(el) {
  el._counted = true; // countUp must never take this one over
  const final = (el.dataset.count || "") + (el.dataset.suffix || "");
  if (motionReduced || !final) { if (final) el.textContent = final; return Promise.resolve(); }
  const chars = final.split("");
  const t0 = performance.now();
  return new Promise((resolve) => {
    const step = (t) => {
      const dt = t - t0;
      let done = true;
      el.textContent = chars.map((c, i) => {
        if (!/\d/.test(c)) return c;
        if (dt >= 700 + i * 220) return c;
        done = false;
        return String((Math.floor(dt / 55) + i * 7 + Number(c)) % 10);
      }).join("");
      if (done) { el.textContent = final; resolve(); } else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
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

  // The supporting cast starts once the name has landed, so each element gets its own moment.
  // One easing family (CSS --ease-x); decode, mask and digit roll carry the motion, not fades.
  const D = o.scrambleName ? 700 : 550;
  const at = (ms, fn) => setTimeout(fn, ms + D);
  const q = (sel) => [...hero.querySelectorAll(sel)];
  const rows = q(".hero__row");
  rows.forEach((r) => r.classList.add("is-wait")); // key labels wait for their number
  const label = (el, ms) => el && at(ms, () => { el.classList.add("on"); decodeIn(el, 2.6); });

  label(hero.querySelector(".hero__eyebrow"), 120);
  const status = hero.querySelector(".hero__status");
  if (status) at(220, () => {
    status.classList.add("on");
    decodeIn(status, 2.6).then(() => { const d = status.querySelector(".dot"); if (d) d.classList.add("ping"); });
  });
  if (lede) at(260, () => lede.classList.add("on"));
  label(hero.querySelector(".hero__wins"), 480);
  label(hero.querySelector(".hero__proof-head"), 380);
  rows.forEach((row, i) => at(520 + i * 160, () => {
    row.classList.add("on");
    const num = row.querySelector("[data-count]");
    (num ? rollIn(num) : Promise.resolve()).then(() => {
      row.classList.remove("is-wait");
      decodeIn(row.querySelector(".hero__key"), 1.6);
    });
  }));
  q(".hero__cta").forEach((el) => at(600, () => el.classList.add("on")));
  q(".hero__cta").forEach((el) => at(1050, () => el.classList.add("sweep")));
  q(".hero__socials").forEach((el) => at(700, () => el.classList.add("on")));
  label(hero.querySelector(".hero__meta"), 900);
  at(1500, () => { heroHeld = false; revealAll(); });
  at(6000, () => rows.forEach((r) => r.classList.remove("is-wait"))); // safety
}

/* ---------- headings ---------- */
function initHeadingScramble() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      io.unobserve(el);
      const text = el.textContent;
      // scrambled glyphs are wider and can add a line; hold the exact height so nothing below moves
      el.style.height = el.offsetHeight + "px";
      el.style.overflow = "clip";
      el.style.overflowClipMargin = "0.15em"; // keep descenders
      scrambleTo(el, text, { speed: 1 }).then(() => { el.style.height = el.style.overflow = el.style.overflowClipMargin = ""; });
    });
  }, { threshold: 0.2 });
  document.querySelectorAll("[data-scramble]").forEach((el) => io.observe(el));
}

/* ---------- scroll-fill statement ----------
   Lights by phrase, not by word: a phrase ends at a word ending in : , or .
   Every word of a phrase carries the same index and lights with it. */
function initFill(reduced) {
  const text = document.getElementById("aboutText");
  const section = document.querySelector(".statement");
  const pills = [...document.querySelectorAll(".statement .pill")];
  if (!text || !section) return () => {};
  if (reduced) { pills.forEach((p) => p.classList.add("on")); return () => {}; }
  let ph = 0;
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
            s._ph = ph;
            if (/[:,.]$/.test(t)) ph++;
            frag.appendChild(s);
          }
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && !n.classList.contains("pill")) split(n);
    });
  };
  split(text);
  const words = [...text.querySelectorAll(".w")];
  const phrases = words.length ? words[words.length - 1]._ph + 1 : 0;
  pills.forEach((p) => {
    const w = words.find((x) => x.textContent.startsWith(p.dataset.at));
    p._ph = w ? w._ph : phrases - 1;
  });
  let lastN = -1;
  return function update() {
    const r = section.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    let p;
    if (r.bottom <= 0) p = 2; // entirely above the viewport: everything lit
    else p = (total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1) * 1.1;
    const n = p >= 1 ? phrases : Math.floor(p * phrases); // phrases lit
    if (n === lastN) return;
    lastN = n;
    words.forEach((w) => w.classList.toggle("on", w._ph < n));
    pills.forEach((pl) => pl.classList.toggle("on", pl._ph < n));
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
    runHeroIntro({ scrambleName: false });
    return;
  }

  const useLenis = typeof Lenis === "function" && new URLSearchParams(location.search).get("motion") !== "nolenis";
  let lenis = null;
  if (useLenis) {
    try { lenis = new Lenis({ lerp: 0.085, smoothWheel: true }); } catch (e) { lenis = null; }
  }
  window.__lenis = lenis;

  const fill = initFill(false);
  const hero = initHeroScroll();

  const onScroll = () => { hero(); fill(); revealAll(); };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  const loop = (t) => {
    if (lenis) lenis.raf(t);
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
  // delegated, so links rendered later (the skills index) are covered too
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest && ev.target.closest('a[href^="#"]');
    if (!a || ev.defaultPrevented) return;
    const href = a.getAttribute("href");
    let target = null;
    try { target = href.length > 1 ? document.querySelector(href) : null; } catch (e) { target = null; }
    if (lenis && target) {
      ev.preventDefault();
      if (history.replaceState) history.replaceState(null, "", href);
      lenis.scrollTo(target, { offset: -80, onComplete: () => { onScroll(); revealAll(1.5); } });
    }
    [300, 900, 1600].forEach((ms) => setTimeout(() => { onScroll(); revealAll(1.5); }, ms));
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
