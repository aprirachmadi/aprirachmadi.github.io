/* Signal (hero) and Tokens (contact) canvas fields.
   initSignalField(canvas, {reduced}) and initTokenField(canvas, {reduced, mark, host})
   both return {start(), stop()} and keep canvas.dataset.running in sync.
   The Signal handle also has reset(): clear the trails so the field builds from empty. */
(function () {
  "use strict";
  var clamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };

  /* Shared run control: runs only when started, on screen and the tab is visible. */
  function makeRunner(canvas, frame, onEnter) {
    var started = false, onScreen = false, raf = 0, running = false;
    function update() {
      var want = started && onScreen && !document.hidden;
      if (want === running) return;
      running = want;
      canvas.dataset.running = String(running);
      if (running) loop(); else { cancelAnimationFrame(raf); raf = 0; }
    }
    function loop() { frame(); if (running) raf = requestAnimationFrame(loop); }
    canvas.dataset.running = "false";
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        var on = es[es.length - 1].isIntersecting;
        if (on && !onScreen && onEnter) onEnter();
        onScreen = on; update();
      }, { threshold: 0.3 }).observe(canvas);
    } else onScreen = true;
    document.addEventListener("visibilitychange", update);
    return {
      start: function () { started = true; update(); },
      stop: function () { started = false; update(); }
    };
  }

  window.initSignalField = function (canvas, opts) {
    opts = opts || {};
    var x = canvas.getContext("2d"), W = 0, H = 0, P = [], t = 0;
    function spawn() { return { x: Math.random() * W, y: Math.random() * H, l: 0, m: 80 + Math.random() * 180 }; }
    function count() {
      var n = Math.round(clamp(W * H / 1400, 250, 1000));
      return window.matchMedia("(pointer:coarse)").matches ? Math.round(n / 2) : n;
    }
    function size() {
      var D = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * D; canvas.height = H * D;
      x.setTransform(D, 0, 0, D, 0, 0);
      x.globalCompositeOperation = "source-over";
      x.fillStyle = "#07070b"; x.fillRect(0, 0, W, H);
      P = []; for (var i = 0, n = count(); i < n; i++) P.push(spawn());
    }
    var ang = function (px, py, tt) {
      var s = .0021;
      return Math.sin(px * s + tt * .12) * 1.6 + Math.cos(py * s * 1.3 - tt * .09) * 1.4 + Math.sin((px + py) * s * .6) * .8;
    };
    function step(render) {
      t += .016;
      if (render) {
        x.globalCompositeOperation = "source-over";
        x.fillStyle = "rgba(7,7,11,.035)"; x.fillRect(0, 0, W, H);
        x.globalCompositeOperation = "lighter"; x.lineWidth = 1.1;
      }
      for (var i = 0; i < P.length; i++) {
        var p = P[i], a = ang(p.x, p.y, t);
        var nx = p.x + Math.cos(a) * 1.4, ny = p.y + Math.sin(a) * 1.4;
        if (render) {
          var hue = 175 + (p.y / H) * 85, f = Math.sin(Math.PI * p.l / p.m);
          x.strokeStyle = "hsla(" + hue + ",85%,64%," + (.36 * f) + ")";
          x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(nx, ny); x.stroke();
        }
        p.x = nx; p.y = ny; p.l++;
        if (p.l > p.m || p.x < 0 || p.x > W || p.y < 0 || p.y > H) P[i] = spawn();
      }
    }
    function settle() { size(); for (var i = 0; i < 240; i++) step(true); step(true); }
    var rt;
    window.addEventListener("resize", function () {
      clearTimeout(rt);
      rt = setTimeout(opts.reduced ? settle : size, 120);
    });
    if (opts.reduced) {
      settle();
      canvas.dataset.running = "false";
      return { start: function () {}, stop: function () {}, reset: function () {} };
    }
    size();
    var run = makeRunner(canvas, function () { step(true); });
    run.reset = function () {
      x.globalCompositeOperation = "source-over";
      x.fillStyle = "#07070b"; x.fillRect(0, 0, W, H);
      P = []; for (var i = 0, n = count(); i < n; i++) P.push(spawn());
    };
    return run;
  };

  window.initTokenField = function (canvas, opts) {
    opts = opts || {};
    var mark = opts.mark || "AR", host = opts.host || canvas.parentElement;
    var x = canvas.getContext("2d"), S = 16, W = 0, H = 0, cols = 0, rows = 0, cells = [], f = 0;
    var G = "01{}[]<>/=+*#%&?:;$@λΣ∂∫≈≠∞".split("");
    var rg = function () { return G[(Math.random() * G.length) | 0]; };
    var mx = -9999, my = -9999;
    function size() {
      var D = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = W * D; canvas.height = H * D;
      x.setTransform(D, 0, 0, D, 0, 0);
      cols = Math.ceil(W / S); rows = Math.ceil(H / S);
      cells = [];
      if (cols < 1 || rows < 1) return; // hidden or zero-size canvas: nothing to draw until the next resize
      var m = document.createElement("canvas"); m.width = cols; m.height = rows;
      var q = m.getContext("2d");
      q.fillStyle = "#fff";
      q.font = '500 ' + Math.floor(Math.min(rows * .5, cols * .3)) + 'px "Space Grotesk",sans-serif';
      q.textBaseline = "middle"; q.textAlign = "center";
      var narrow = window.innerWidth < 820;
      q.fillText(mark, cols * (narrow ? .5 : .74), rows * (narrow ? .3 : .5));
      var d = q.getImageData(0, 0, cols, rows).data;
      cells = [];
      for (var j = 0; j < rows; j++) for (var i = 0; i < cols; i++) {
        var on = d[(j * cols + i) * 4] > 100;
        cells.push({ i: i, j: j, on: on, g: rg(), b: opts.reduced && on ? 1 : 0, delay: on ? i * .9 + Math.random() * 30 : 0 });
      }
    }
    function draw(still) {
      if (!still) f++;
      x.clearRect(0, 0, W, H);
      x.font = '11px "DM Mono",monospace'; x.textAlign = "center"; x.textBaseline = "middle";
      for (var n = 0; n < cells.length; n++) {
        var k = cells[n];
        if (!still && Math.random() < .004) k.g = rg();
        var px = k.i * S + S / 2, py = k.j * S + S / 2;
        var hv = Math.max(0, 1 - Math.hypot(px - mx, py - my) / 140);
        if (!still) k.b += ((k.on && f > k.delay ? 1 : 0) - k.b) * .05;
        var a = .06 + k.b * .75 + hv * .55;
        x.fillStyle = (k.b > .5 || hv > .35) ? "rgba(183,166,255," + Math.min(a, 1) + ")" : "rgba(242,242,246," + a + ")";
        x.fillText(k.g, px, py);
      }
    }
    var ready = (document.fonts ? document.fonts.ready : Promise.resolve());
    var rt;
    function resize() { size(); if (opts.reduced) draw(true); }
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(resize, 120); });
    if (opts.reduced) {
      canvas.dataset.running = "false";
      ready.then(resize);
      return { start: function () {}, stop: function () {} };
    }
    host.addEventListener("pointermove", function (e) {
      var r = canvas.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top;
    });
    host.addEventListener("pointerleave", function () { mx = my = -9999; });
    size();
    ready.then(size);
    return makeRunner(canvas, function () { draw(false); }, function () {
      f = 0; for (var i = 0; i < cells.length; i++) cells[i].b = 0;
    });
  };
})();
