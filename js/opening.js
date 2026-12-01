/* Opening: glyph tokens resolve out of noise into the exact shape and position
   of the hero name, then hand off to the real h1. Plays once per browser session.
   Global: playOpening({nameEl, signal, reduced}) -> Promise<{played: boolean}>.

   How it lines up with the real h1: every character of the h1 is measured with a
   DOM Range (so kerning, letter-spacing and the hero's transform are already in the
   numbers) and drawn at that exact spot into an offscreen mask. Each grid cell then
   lights by how much of the letter stroke it covers. Any failure tears everything
   down and shows the h1, so the name can never stay invisible or the page locked. */
(function () {
  "use strict";
  var KEY = "opening-played";
  var GLYPHS = "01{}[]<>/=+*#%&?:;$@λΣ∂∫≈≠∞".split("");
  var LIT = 0.18; // coverage threshold for a lit cell
  var T = {
    litStart: 320, litSweep: 620, litJitter: 160, litRamp: 220,
    coolFrom: 1150, coolTo: 1550,
    handoff: 1450, noiseOutTo: 1850, coverFade: 700,
    nameIn: 1650, nameFade: 500,
    litOutFrom: 1700, litOutTo: 2150,
    end: 2200
  };
  var VIOLET = [183, 166, 255], WHITE = [242, 242, 246];

  var clamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };
  var prog = function (t, a, b) { return clamp((t - a) / (b - a), 0, 1); };
  var easeOut = function (p) { return 1 - Math.pow(1 - p, 3); };
  var easeInOut = function (p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; };
  var smooth = function (a, b, v) { var p = clamp((v - a) / (b - a), 0, 1); return p * p * (3 - 2 * p); };

  function alreadyPlayed() { try { return sessionStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
  function markPlayed() { try { sessionStorage.setItem(KEY, "1"); } catch (e) { /* private mode: play anyway */ } }

  /* One sprite per glyph, pre-rendered at device resolution, so a frame is only drawImage calls. */
  function atlas(px, rgb, D, box) {
    var out = [];
    for (var g = 0; g < GLYPHS.length; g++) {
      var c = document.createElement("canvas");
      c.width = c.height = Math.ceil(box * D);
      var q = c.getContext("2d");
      q.scale(D, D);
      q.font = "400 " + px + 'px "DM Mono", ui-monospace, monospace';
      q.textAlign = "center"; q.textBaseline = "middle";
      q.fillStyle = "rgb(" + rgb.join(",") + ")";
      q.fillText(GLYPHS[g], box / 2, box / 2 + px * 0.04);
      out.push(c);
    }
    return out;
  }
  function inkOf(sprite) {
    var d = sprite.getContext("2d").getImageData(0, 0, sprite.width, sprite.height).data, s = 0;
    for (var i = 3; i < d.length; i += 4) s += d[i];
    return s;
  }
  function glow(rgb, D, box) {
    var c = document.createElement("canvas");
    c.width = c.height = Math.ceil(box * D);
    var q = c.getContext("2d"), r = c.width / 2;
    var gr = q.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, "rgba(" + rgb.join(",") + ",1)");
    gr.addColorStop(0.35, "rgba(" + rgb.join(",") + ",.35)");
    gr.addColorStop(1, "rgba(" + rgb.join(",") + ",0)");
    q.fillStyle = gr; q.fillRect(0, 0, c.width, c.height);
    return c;
  }

  /* Where every character of the h1 really sits (client coordinates). */
  function measureChars(nameEl, font) {
    var chars = [], range = document.createRange();
    var walker = document.createTreeWalker(nameEl, NodeFilter.SHOW_TEXT, null);
    var probe = document.createElement("canvas").getContext("2d");
    probe.font = font;
    var m = probe.measureText("Ag");
    var asc = m.fontBoundingBoxAscent, dsc = m.fontBoundingBoxDescent;
    for (var node = walker.nextNode(); node; node = walker.nextNode()) {
      var dot = !!(node.parentElement && node.parentElement.closest(".hero__dot"));
      for (var i = 0; i < node.length; i++) {
        var ch = node.data[i];
        if (/\s/.test(ch)) continue;
        range.setStart(node, i); range.setEnd(node, i + 1);
        var r = range.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        var a = isFinite(asc) && asc > 0 ? asc : r.height * 0.8;
        var d = isFinite(dsc) && dsc >= 0 ? dsc : r.height * 0.2;
        // the content area (ascent + descent) is centred in the fragment box
        chars.push({ ch: ch, x: r.left, right: r.right, top: r.top, bottom: r.bottom, base: r.top + (r.height - (a + d)) / 2 + a, dot: dot });
      }
    }
    return chars;
  }

  window.playOpening = function (opts) {
    var o = opts || {};
    var nameEl = o.nameEl, signal = o.signal;
    var params = new URLSearchParams(location.search);
    if (o.reduced || !nameEl || alreadyPlayed() || params.get("motion") === "noopening" || params.get("motion") === "reduce") {
      return Promise.resolve({ played: false });
    }
    // arriving on a deep link (/#contact): the name isn't on screen, so there is nothing to resolve into
    if (location.hash.length > 1 && location.hash !== "#hero" && location.hash !== "#top") {
      return Promise.resolve({ played: false });
    }

    return new Promise(function (resolve) {
      var root = document.documentElement;
      var cover = null, cv = null, x = null, raf = 0, watchdog = 0;
      var resolved = false, finished = false, handed = false, nameShown = false, locked = false;
      var t0 = 0, started = false, skipped = false;
      var S = 10, D = 1, W = 0, H = 0, coarse = false, box = 0, gbox = 0;
      var noise = [], lit = [], base = null;
      var spN = null, spV = null, spW = null, glV = null, glW = null, bands = null;
      var lenis = window.__lenis;

      function settle(v) { if (!resolved) { resolved = true; resolve({ played: v }); } }
      function lock() {
        locked = true;
        // keep the classic scrollbar's gutter (if any) so the layout doesn't shift on unlock
        if (window.innerWidth - root.clientWidth > 0) root.style.scrollbarGutter = "stable";
        root.classList.add("opening-lock");
        try { if (lenis) lenis.stop(); } catch (e) { /* ignore */ }
      }
      function unlock() {
        if (!locked) return;
        locked = false;
        root.classList.remove("opening-lock");
        root.style.scrollbarGutter = "";
        try { if (lenis) lenis.start(); } catch (e) { /* ignore */ }
      }
      function showName(fade) {
        if (nameShown) return;
        nameShown = true;
        nameEl.style.transition = fade ? "opacity " + T.nameFade + "ms cubic-bezier(.33,0,.2,1)" : "";
        nameEl.style.opacity = "1";
        if (fade) setTimeout(function () { nameEl.style.transition = ""; nameEl.style.opacity = ""; }, T.nameFade + 60);
        else nameEl.style.opacity = "";
      }
      function detach() {
        ["pointerdown", "keydown", "wheel", "touchstart"].forEach(function (ev) { window.removeEventListener(ev, skip, true); });
        window.removeEventListener("resize", onResize);
      }
      function teardown() {
        finished = true;
        cancelAnimationFrame(raf);
        clearTimeout(watchdog);
        detach();
        if (cover) cover.remove();
        if (cv) cv.remove();
        cover = cv = null;
        unlock();
      }
      function fail() {
        try { teardown(); } catch (e) { /* keep going: the name must show */ }
        nameShown = false;
        nameEl.style.transition = "";
        nameEl.style.opacity = "";
        settle(false);
      }
      function skip() {
        if (skipped) return;
        skipped = true;
        if (started) t0 = Math.min(t0, performance.now() - T.handoff);
      }

      /* Build the mask, the coverage of every cell and the noise field. */
      function build() {
        W = cv.clientWidth; H = cv.clientHeight;
        D = Math.min(window.devicePixelRatio || 1, 2);
        cv.width = Math.round(W * D); cv.height = Math.round(H * D);
        x.setTransform(D, 0, 0, D, 0, 0);
        coarse = window.matchMedia("(pointer:coarse)").matches;

        var cs = getComputedStyle(nameEl);
        var fs = parseFloat(cs.fontSize);
        var font = cs.fontStyle + " " + cs.fontWeight + " " + fs + "px " + cs.fontFamily;
        S = clamp(Math.round(fs / 15), 7, 16);
        // keep a cell an even number of device pixels so glyphs land on the pixel grid
        if (D % 1) S = Math.max(7, Math.round(S * D / 2) * 2 / D);

        var chars = measureChars(nameEl, font);
        if (!chars.length) throw new Error("no glyphs");
        var L = Infinity, R = -Infinity, Tp = Infinity, B = -Infinity;
        chars.forEach(function (c) { L = Math.min(L, c.x); R = Math.max(R, c.right); Tp = Math.min(Tp, c.top); B = Math.max(B, c.bottom); });
        var r = nameEl.getBoundingClientRect();
        base = { left: r.left, top: r.top };
        if (B < 0 || Tp > H) return false; // name not on screen

        // mask region in whole cells, padded for overhanging glyphs
        var pad = fs * 0.25;
        var c0 = Math.floor((L - pad) / S), c1 = Math.ceil((R + pad) / S);
        var r0 = Math.floor((Tp - pad) / S), r1 = Math.ceil((B + pad) / S);
        var SS = 2; // supersample the mask for honest coverage at small cells
        var mw = Math.max(1, Math.round((c1 - c0) * S * SS)), mh = Math.max(1, Math.round((r1 - r0) * S * SS));
        var m = document.createElement("canvas");
        m.width = mw; m.height = mh;
        var q = m.getContext("2d");
        q.setTransform(SS, 0, 0, SS, -c0 * S * SS, -r0 * S * SS);
        try { q.letterSpacing = "0px"; } catch (e) { /* positions come from the DOM anyway */ }
        q.font = font; q.textAlign = "left"; q.textBaseline = "alphabetic"; q.fillStyle = "#fff";
        var dotX = Infinity;
        chars.forEach(function (c) { q.fillText(c.ch, c.x, c.base); if (c.dot) dotX = Math.min(dotX, c.x); });
        var md = q.getImageData(0, 0, mw, mh).data;

        var cellPx = S * SS, area = 255 * cellPx * cellPx;
        var covAt = {}, spanL = Infinity, spanR = -Infinity;
        lit = [];
        for (var j = r0; j < r1; j++) {
          for (var i = c0; i < c1; i++) {
            var sx = Math.round((i - c0) * cellPx), sy = Math.round((j - r0) * cellPx), sum = 0;
            for (var yy = sy; yy < Math.min(mh, sy + cellPx); yy++) {
              var row = yy * mw;
              for (var xx = sx; xx < Math.min(mw, sx + cellPx); xx++) sum += md[(row + xx) * 4 + 3];
            }
            var cov = sum / area;
            if (cov < LIT) continue;
            covAt[j * 100000 + i] = 1;
            spanL = Math.min(spanL, i); spanR = Math.max(spanR, i);
            lit.push({ i: i, j: j, cov: cov, s: smooth(LIT, 0.82, cov), dot: (i + 0.5) * S >= dotX });
          }
        }
        var span = Math.max(1, spanR - spanL);
        lit.forEach(function (c) {
          c.d = T.litStart + ((c.i - spanL) / span) * T.litSweep + Math.random() * T.litJitter;
          c.n = Math.random();
          c.g = pick(c.s);
        });

        // noise: sparse and faint, half as dense on touch screens
        var density = coarse ? 0.21 : 0.42;
        var cols = Math.ceil(W / S), rows = Math.ceil(H / S);
        noise = [];
        for (var jj = 0; jj < rows; jj++) {
          for (var ii = 0; ii < cols; ii++) {
            if (covAt[jj * 100000 + ii] || Math.random() >= density) continue;
            noise.push({ i: ii, j: jj, n: Math.random(), g: (Math.random() * GLYPHS.length) | 0 });
          }
        }
        lit.forEach(function (c) { c.pre = c.n < density; });

        // sprites
        box = Math.ceil(S * 1.6);
        gbox = Math.ceil(S * 3.4);
        spN = atlas(Math.round(S * 0.78), WHITE, D, box);
        spV = atlas(Math.round(S * 1.22 * 10) / 10, VIOLET, D, box);
        spW = atlas(Math.round(S * 1.22 * 10) / 10, WHITE, D, box);
        glV = glow(VIOLET, D, gbox);
        glW = glow(WHITE, D, gbox);
        // glyphs ordered light to dense, so weight can follow coverage
        var ink = spW.map(inkOf);
        bands = GLYPHS.map(function (_, k) { return k; }).sort(function (a, b) { return ink[a] - ink[b]; });
        lit.forEach(function (c) { c.g = pick(c.s); });
        return true;
      }
      function pick(s) {
        if (!bands) return (Math.random() * GLYPHS.length) | 0;
        var n = bands.length;
        var k = clamp(Math.round((0.5 + 0.5 * s) * (n - 1) + (Math.random() * 5 - 2.5)), 0, n - 1);
        return bands[k];
      }
      function snap(v) { return Math.round(v * D) / D; }

      function frame(now) {
        if (finished) return;
        try {
          var t = now - t0;
          var dx = 0, dy = 0;
          if (handed) { // the page can scroll again: keep the glyphs glued to the h1
            var r = nameEl.getBoundingClientRect();
            dx = r.left - base.left; dy = r.top - base.top;
          }
          x.setTransform(D, 0, 0, D, 0, 0);
          x.clearRect(0, 0, W, H);
          x.translate(dx, dy);

          var noiseA = prog(t, 0, 260) * (1 - easeInOut(prog(t, T.handoff, T.noiseOutTo)));
          var litA = 1 - easeInOut(prog(t, T.litOutFrom, T.litOutTo));
          var w = easeInOut(prog(t, T.coolFrom, T.coolTo));
          var half = box / 2, ghalf = gbox / 2;

          // 1. noise field
          if (noiseA > 0.002) {
            for (var k = 0; k < noise.length; k++) {
              var c = noise[k];
              if (Math.random() < 0.03) c.g = (Math.random() * GLYPHS.length) | 0;
              var a = (0.04 + 0.07 * Math.abs(Math.sin(now / 300 + c.n * 20))) * noiseA;
              x.globalAlpha = a;
              x.drawImage(spN[c.g], snap(c.i * S + S / 2 - half), snap(c.j * S + S / 2 - half), box, box);
            }
          }

          // 2. lit cells: soft glow (additive), then the glyph itself
          var active = [];
          for (var n = 0; n < lit.length; n++) {
            var L = lit[n], b = easeOut(prog(t, L.d, L.d + T.litRamp));
            if (b <= 0) {
              if (L.pre && noiseA > 0.002) {
                x.globalAlpha = 0.08 * noiseA;
                x.drawImage(spN[L.g], snap(L.i * S + S / 2 - half), snap(L.j * S + S / 2 - half), box, box);
              }
              continue;
            }
            // glyphs churn while they arrive, then hold still so the name reads cleanly
            if (t < T.coolFrom && Math.random() < 0.06 * (1 - b * 0.7)) L.g = pick(L.s);
            L.b = b;
            active.push(L);
          }
          if (litA > 0.002 && active.length) {
            x.globalCompositeOperation = "lighter";
            for (var g = 0; g < active.length; g++) {
              var A = active[g], ww = A.dot ? 0 : w, ga = 0.11 * A.s * A.b * litA;
              var gx = snap(A.i * S + S / 2 - ghalf), gy = snap(A.j * S + S / 2 - ghalf);
              if (ww < 1) { x.globalAlpha = ga * (1 - ww); x.drawImage(glV, gx, gy, gbox, gbox); }
              if (ww > 0) { x.globalAlpha = ga * ww * 0.6; x.drawImage(glW, gx, gy, gbox, gbox); }
            }
            x.globalCompositeOperation = "source-over";
            // a faint block per cell gives each letter its mass; glyphs sit on top.
            // Small cells (phones) lean on the blocks, since tiny glyphs read as mush.
            var blockK = 0.13 + 0.17 * clamp((11 - S) / 4, 0, 1);
            for (var u = 0; u < 2; u++) {
              x.fillStyle = u ? "#f2f2f6" : "#b7a6ff";
              for (var v = 0; v < active.length; v++) {
                var Q = active[v], qw = Q.dot ? 0 : w, qa = blockK * Q.s * Q.b * litA * (u ? qw : 1 - qw);
                if (qa < 0.004) continue;
                x.globalAlpha = qa;
                x.fillRect(snap(Q.i * S) + 1, snap(Q.j * S) + 1, S - 1, S - 1);
              }
            }
            for (var h = 0; h < active.length; h++) {
              var Z = active[h], zw = Z.dot ? 0 : w;
              var al = (0.62 + 0.38 * Z.s) * (0.3 + 0.7 * Z.b) * litA;
              var px = snap(Z.i * S + S / 2 - half), py = snap(Z.j * S + S / 2 - half);
              if (zw < 1) { x.globalAlpha = al * (1 - zw); x.drawImage(spV[Z.g], px, py, box, box); }
              if (zw > 0) { x.globalAlpha = al * zw; x.drawImage(spW[Z.g], px, py, box, box); }
            }
          }
          x.globalAlpha = 1;

          if (!handed && t >= T.handoff) handoff();
          if (!nameShown && t >= T.nameIn) showName(true);
          if (t >= T.end) { teardown(); return; }
          raf = requestAnimationFrame(frame);
        } catch (e) { fail(); }
      }

      function handoff() {
        handed = true;
        cover.classList.add("is-out");
        unlock();
        try { if (signal && typeof signal.reset === "function") signal.reset(); } catch (e) { /* field is decoration */ }
        settle(true);
      }

      function onResize() {
        try {
          if (!build()) fail();
        } catch (e) { fail(); }
      }

      try {
        // the cover goes up at once, so the name never flashes before the opening
        nameEl.style.opacity = "0";
        cover = document.createElement("div");
        cover.className = "opening";
        cover.setAttribute("aria-hidden", "true");
        cover.style.transitionDuration = T.coverFade + "ms";
        cv = document.createElement("canvas");
        cv.className = "opening__glyphs";
        cv.setAttribute("aria-hidden", "true");
        document.body.appendChild(cover);
        document.body.appendChild(cv);
        x = cv.getContext("2d");
        lock();
        ["pointerdown", "keydown", "wheel", "touchstart"].forEach(function (ev) {
          window.addEventListener(ev, skip, { capture: true, passive: true });
        });
        // never leave the name hidden or the page locked, whatever happens
        watchdog = setTimeout(fail, 6000);

        var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
        var capped = Promise.race([fonts, new Promise(function (r) { setTimeout(r, 2500); })]);
        capped.then(function () {
          if (finished) return;
          try {
            if (!build()) { fail(); return; }
            markPlayed();
            window.addEventListener("resize", onResize);
            started = true;
            t0 = performance.now();
            if (skipped) t0 -= T.handoff;
            raf = requestAnimationFrame(frame);
          } catch (e) { fail(); }
        }, fail);
      } catch (e) { fail(); }
    });
  };
})();
