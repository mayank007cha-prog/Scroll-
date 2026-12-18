/* =====================================================================
   Mayank — portfolio interactions
   One requestAnimationFrame loop. Every module reads layout first and
   writes styles after, so a frame never forces a second layout pass.
   Wheel scrolling is eased (like the reference site), and every animated
   value is eased towards its scroll target with frame-rate-independent
   smoothing, so 60 Hz and 120 Hz screens feel the same.
   ===================================================================== */
(function () {
  'use strict';

  var root = document.documentElement;
  var motion = root.classList.contains('motion');

  var clamp = function (v, lo, hi) {
    lo = lo === undefined ? 0 : lo;
    hi = hi === undefined ? 1 : hi;
    return Math.min(hi, Math.max(lo, v));
  };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var smoothstep = function (e0, e1, x) { var t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  var easeInOut = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeIn = function (t) { return t * t * t; };
  var slice = function (list) { return Array.prototype.slice.call(list); };
  var RAD = Math.PI / 180;
  var TAU = Math.PI * 2;

  var vw = root.clientWidth;
  var vh = window.innerHeight;
  var dtScale = 1; // this frame's length in 60 Hz frames

  // Ease `cur` towards `target`. k is the share of the gap closed per 60 Hz frame.
  function approach(cur, target, k, eps) {
    var next = cur + (target - cur) * (1 - Math.pow(1 - k, dtScale));
    return Math.abs(next - target) < (eps || 0.001) ? target : next;
  }

  // 0 when a tall section's top reaches the top of the viewport,
  // 1 when its bottom reaches the bottom of the viewport.
  function stickyProgress(rect) {
    var span = rect.height - vh;
    return span > 0 ? clamp(-rect.top / span) : (rect.top <= 0 ? 1 : 0);
  }

  // Write a style only when it changes.
  function setStyle(el, prop, value) {
    var key = '_s_' + prop;
    if (el[key] !== value) { el.style[prop] = value; el[key] = value; }
  }
  function setVar(el, name, value) {
    var key = '_v_' + name;
    if (el[key] !== value) { el.style.setProperty(name, value); el[key] = value; }
  }
  function blurValue(px) { return px > 0.05 ? 'blur(' + px.toFixed(2) + 'px)' : 'none'; }

  var modules = [];
  var anchors = {}; // id -> function returning a scroll position

  /* ---------------------------------------------------------------------
     Split text into words for the blur reveal (keeps <em> and friends)
     --------------------------------------------------------------------- */
  function splitWords(el) {
    var out = [];
    (function walk(node) {
      slice(node.childNodes).forEach(function (child) {
        if (child.nodeType === 1) { walk(child); return; }
        if (child.nodeType !== 3) return;
        var frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
          var span = document.createElement('span');
          span.className = 'w';
          span.textContent = part;
          frag.appendChild(span);
          out.push(span);
        });
        node.replaceChild(frag, child);
      });
    })(el);
    return out;
  }

  /* ---------------------------------------------------------------------
     Eased wheel scrolling (mouse and trackpad; touch stays native)
     --------------------------------------------------------------------- */
  var smooth = (function () {
    var enabled = motion && !window.matchMedia('(pointer: coarse)').matches;
    var target = window.scrollY;
    var current = target;
    var active = false;
    var maxScroll = function () { return root.scrollHeight - window.innerHeight; };

    if (enabled) {
      window.addEventListener('wheel', function (e) {
        if (e.ctrlKey || e.defaultPrevented) return;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        e.preventDefault();
        var d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? vh : 1);
        if (!active) current = target = window.scrollY;
        target = clamp(target + d, 0, maxScroll());
        active = true;
      }, { passive: false });
      // Keys, the scrollbar and find-in-page scroll natively
      window.addEventListener('scroll', function () { if (!active) current = target = window.scrollY; }, { passive: true });
      window.addEventListener('keydown', function () { active = false; });
      window.addEventListener('pointerdown', function () { active = false; });
    }

    return {
      to: function (y) {
        y = clamp(y, 0, maxScroll());
        if (enabled) {
          if (!active) current = window.scrollY;
          target = y;
          active = true;
        } else {
          window.scrollTo({ top: y, behavior: motion ? 'smooth' : 'auto' });
        }
      },
      tick: function () {
        if (!active) return;
        current = approach(current, target, 0.1, 0.5);
        window.scrollTo(0, current);
        if (current === target) active = false;
      }
    };
  })();

  // In-page links. Targets inside the pinned story map to a scroll position.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href').slice(1);
    if (!id) { e.preventDefault(); return; } // placeholder links
    if (id === 'main') return;
    var el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    var y = anchors[id] ? anchors[id]() : el.getBoundingClientRect().top + window.scrollY;
    smooth.to(y);
  });

  /* ---------------------------------------------------------------------
     The rope — many thin strings, drawn in world space on one canvas band.
     Strings run parallel and breathe in thickness along their length,
     tangle into loose loops where the rope reaches the journey and between
     chapters, roll over one another at the head while it moves, and fray
     when the rope comes to rest in the black.
     --------------------------------------------------------------------- */
  function seeded(seed) { // mulberry32: the same rope and dust on every visit
    return function () {
      seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function css(c, a) {
    return a === undefined
      ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'
      : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + a.toFixed(3) + ')';
  }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

  function createRope(cv) {
    var N = 18;
    var rnd = seeded(11);
    var strands = [];
    for (var i = 0; i < N; i++) {
      strands.push({
        u: -1 + 2 * (i + 0.5) / N + (rnd() - 0.5) * 0.05, // lane across the bundle
        th: rnd() * TAU,                                    // twist phase
        f1: 0.009 + rnd() * 0.016, p1: rnd() * TAU, w1: 0.00035 + rnd() * 0.0006,
        f2: 0.003 + rnd() * 0.006, p2: rnd() * TAU, w2: 0.0002 + rnd() * 0.0004,
        lx: rnd() * 1.4,          // how loopy this string gets in a tangle
        lw: 0.4 + rnd() * 0.55,   // line width
        a: 0.45 + rnd() * 0.55,   // opacity
        e: rnd()                  // how far short of the head this string ends
      });
    }
    strands.sort(function (a, b) { return a.a - b.a; }); // faint strings first

    var ctx = cv.getContext('2d');
    var G = null;
    var SOFT = [{ w: 2.5, a: 0.26 }, { w: 7, a: 0.11 }, { w: 15, a: 0.05 }];   // the out-of-focus glow
    var Z = { g: 0, a: 0, l: 0 };
    var P = { x: 0, y: 0 };
    var blank = true;

    function configure(g) {
      G = g;
      cv.width = Math.round(g.w * g.dpr);
      cv.height = Math.round(g.h * g.dpr);
      cv.style.width = g.w + 'px';
      cv.style.height = g.h + 'px';
      cv.style.top = g.top.toFixed(1) + 'px';
      blank = true;
    }

    // How tangled the rope is at x
    function zone(x) {
      Z.g = 0; Z.a = 0; Z.l = 0;
      for (var i = 0; i < G.zones.length; i++) {
        var z = G.zones[i];
        var d = (x - z.c) / z.w;
        if (d > -1 && d < 1) {
          var b = 0.5 + 0.5 * Math.cos(Math.PI * d);
          if (b > Z.g) Z.g = b;
          Z.a += b * z.a;
          Z.l += b * z.l;
        }
      }
    }

    // World position of string s at x. Returns true where the string curves
    // enough to need fine steps.
    function point(s, x, st) {
      var t = st.t;
      // Thin, and never quite the same thickness twice
      var half = G.t0 * 0.5 * (1 + 0.3 * Math.sin(x * 0.0029 + t * 0.00045) + 0.16 * Math.sin(x * 0.0113 - t * 0.0008));
      var y = s.u * half + Math.sin(s.th + x * 0.0055 + t * s.w1 * 0.8) * half * 0.18;
      var dx = 0;

      zone(x);
      if (Z.g > 0) {
        var a1 = x * s.f1 + s.p1 + t * s.w1;
        var w = (Math.sin(a1) * 0.62 + Math.sin(x * s.f2 + s.p2 - t * s.w2) * 0.38) * Z.a;
        y += (w - y * 0.6) * Z.g;
        dx = Math.cos(a1) * s.lx * Z.l * Z.g;
      }

      // The head: strings roll over each other as the rope pushes forward
      var hz = 1 - smoothstep(0, G.headL, st.head - x);
      if (hz > 0 && st.roll > 0.001) {
        var ph = s.th + (x - st.head) * G.kh - st.spin;
        var k = hz * st.roll;
        y += (Math.sin(ph) * half * (1 + 2.4 * hz * (1 - hz)) - y) * k;
        dx += Math.cos(ph) * half * 0.9 * k;
      }

      // The end: strings come apart and drift
      var fr = st.settle > 0 ? st.settle * smoothstep(G.endX - G.frayL, G.endX, x) : 0;
      if (fr > 0) {
        y += (s.u * half * 2 + Math.sin(x * 0.02 + s.p2 + t * 0.0006) * half * (0.8 + s.e)) * fr;
      }

      P.x = x + dx;
      P.y = G.ay + y;
      return Z.g > 0.002 || hz > 0.002 || fr > 0.002;
    }

    // How far x is inside the soft zone behind the words (0 outside, 1 inside)
    function softAt(sf, x) {
      return clamp(Math.min(x - (sf.x0 - sf.f), sf.x1 + sf.f - x) / sf.f);
    }

    // Light strings over black, ink strings over the chapters once they've
    // formed. Behind the words the sharp strings fade out (soft = false) and
    // the glow fades in (soft = true).
    function gradient(lo, hi, st, sf, soft) {
      var gr = ctx.createLinearGradient(lo, 0, hi, 0);
      var span = hi - lo;
      var xs = [];
      for (var i = 0; i <= 16; i++) xs.push(lo + span * i / 16);
      G.edges.forEach(function (b) { if (b > lo && b < hi) xs.push(b - 0.5, b + 0.5); });
      if (sf) [sf.x0 - sf.f, sf.x0, sf.x1, sf.x1 + sf.f].forEach(function (b) { if (b > lo && b < hi) xs.push(b); });
      xs.sort(function (a, b) { return a - b; });
      xs.forEach(function (x) {
        var a = !sf ? undefined : soft ? softAt(sf, x) : 1 - 0.9 * softAt(sf, x);
        gr.addColorStop(clamp((x - lo) / span), css(st.col(x), a));
      });
      return gr;
    }

    function strand(s, from, to, st, coarse, fine) {
      ctx.beginPath();
      var x = from;
      var curvy = point(s, x, st);
      ctx.moveTo(P.x, P.y);
      for (var guard = 0; guard < 9000 && x < to; guard++) {
        x = Math.min(to, x + (curvy ? fine : coarse));
        curvy = point(s, x, st);
        ctx.lineTo(P.x, P.y);
      }
      ctx.stroke();
    }

    function clear() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
    }

    function draw(st) {
      if (!G) return;
      var lo = st.camX - G.ax / st.z - 60;
      var hi = Math.min(st.head, st.camX + (G.w - G.ax) / st.z + 60);
      if (hi - lo < 1 || st.alpha < 0.003) {
        if (!blank) { clear(); blank = true; }
        return;
      }
      clear();
      blank = false;
      var k = G.dpr * st.z;
      ctx.setTransform(k, 0, 0, k, G.dpr * (G.ax - st.camX * st.z), G.dpr * (G.ay - G.ay * st.z - G.top));
      var sf = st.soft && st.soft.x1 + st.soft.f > lo && st.soft.x0 - st.soft.f < hi ? st.soft : null;
      ctx.strokeStyle = gradient(lo, hi, st, sf, false);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var coarse = 14 / st.z, fine = 3 / st.z;
      var i, s, end;
      for (i = 0; i < N; i++) {
        s = strands[i];
        end = Math.min(hi, st.head - s.e * st.stagger);
        if (end - lo < 1) continue;
        ctx.globalAlpha = s.a * st.alpha;
        ctx.lineWidth = s.lw;
        strand(s, lo, end, st, coarse, fine);
      }

      // Behind the words the rope is out of focus: a few wide, faint strokes
      if (sf) {
        var a0 = Math.max(lo, sf.x0 - sf.f), a1 = Math.min(hi, sf.x1 + sf.f);
        ctx.strokeStyle = gradient(a0, a1, st, sf, true);
        for (var k = 0; k < SOFT.length; k++) {
          for (i = k % 2; i < N; i += 2) {
            s = strands[i];
            end = Math.min(a1, st.head - s.e * st.stagger);
            if (end - a0 < 1) continue;
            ctx.globalAlpha = s.a * SOFT[k].a * st.alpha;
            ctx.lineWidth = s.lw + SOFT[k].w;
            strand(s, a0, end, st, coarse * 1.5, fine * 2);
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    return { configure: configure, draw: draw };
  }

  /* ---------------------------------------------------------------------
     Chapter backgrounds — each one assembles from small square particles
     that fly in from the top right and the bottom left as the rope passes.
     Cells nearest the rope land first, so the words arrive on solid colour.
     --------------------------------------------------------------------- */
  function createCells(cv) {
    var ctx = cv.getContext('2d');
    var G = null;
    var list = [];
    var lastKey = '';
    var FLY_A = [0.28, 0.5, 0.78, 1];      // opacity on the way in
    var FLY_W = [0.5, 0.32, 0.16, 0.04];   // share of white on the way in
    var WHITE = [255, 255, 255];

    function configure(g) {
      G = g;
      cv.width = Math.round(g.w * g.dpr);
      cv.height = Math.round(g.h * g.dpr);
      cv.style.width = g.w + 'px';
      cv.style.height = g.h + 'px';
      lastKey = '';
      var rnd = seeded(7);
      G.full = g.J + g.Yk + g.L;
      list = g.panels.map(function (p) {
        var cols = Math.max(6, Math.round(p.w / g.cs));
        var rows = Math.max(6, Math.round(g.h / g.cs));
        var cw = p.w / cols, ch = g.h / rows;
        var n = cols * rows;
        var D = new Float32Array(n), OX = new Float32Array(n), OY = new Float32Array(n), SW = new Float32Array(n);
        for (var r = 0; r < rows; r++) {
          var cy = (r + 0.5) * ch;
          var dy = Math.abs(cy - g.ay) / (g.h / 2);
          for (var c = 0; c < cols; c++) {
            var i = r * cols + c;
            D[i] = rnd() * g.J + dy * g.Yk;
            // Top half mostly from the top right, bottom half from the bottom left
            var fromTop = (cy < g.ay) !== (rnd() < 0.16);
            var r1 = (0.16 + rnd() * 0.5) * g.w;
            var r2 = (0.2 + rnd() * 0.45) * g.h;
            OX[i] = fromTop ? r1 : -r1;
            OY[i] = fromTop ? -r2 : r2;
            SW[i] = (rnd() - 0.5) * 0.4;   // how far the path bows sideways
          }
        }
        return {
          x: p.x, w: p.w, cols: cols, rows: rows, cw: cw, ch: ch,
          D: D, OX: OX, OY: OY, SW: SW,
          done: p.x + p.w + G.full,
          fill: css(p.tone),
          fly: FLY_W.map(function (m) { return css(mix(p.tone, WHITE, m)); })
        };
      });
    }

    function draw(st) {
      if (!G) return;
      var key = st.camX.toFixed(2) + '|' + st.z.toFixed(4) + '|' + st.headU.toFixed(2) + '|' + st.alpha.toFixed(3);
      if (key === lastKey) return;   // nothing has moved
      lastKey = key;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (st.alpha < 0.003) return;
      var k = G.dpr * st.z;
      ctx.setTransform(k, 0, 0, k, G.dpr * (G.ax - st.camX * st.z), G.dpr * (G.ay - G.ay * st.z));
      var lo = st.camX - G.ax / st.z, hi = st.camX + (G.w - G.ax) / st.z;

      for (var pi = 0; pi < list.length; pi++) {
        var P = list[pi];
        if (st.headU <= P.x) break;   // later chapters haven't started
        if (P.x + P.w < lo - G.w || P.x > hi + G.w) continue;
        ctx.globalAlpha = st.alpha;
        ctx.fillStyle = P.fill;
        if (st.headU >= P.done) { ctx.fillRect(P.x, 0, P.w + 1, G.h); continue; }

        var solid = new Path2D();
        var fly = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
        for (var c = 0; c < P.cols; c++) {
          var base = st.headU - (P.x + (c + 0.5) * P.cw);
          if (base <= 0) break;
          var x0 = P.x + c * P.cw;
          if (base >= G.full) { solid.rect(x0, 0, P.cw + 0.5, G.h); continue; }
          for (var r = 0; r < P.rows; r++) {
            var i = r * P.cols + c;
            var p = (base - P.D[i]) / G.L;
            if (p <= 0) continue;
            var y0 = r * P.ch;
            if (p >= 1) { solid.rect(x0, y0, P.cw + 0.5, P.ch + 0.5); continue; }
            var inv = (1 - p) * (1 - p) * (1 - p);
            var e = 1 - inv;
            var sw = Math.sin(Math.PI * e) * P.SW[i];
            var size = P.cw * (0.16 + 0.84 * e * e);
            var cx = x0 + P.cw / 2 + P.OX[i] * inv - P.OY[i] * sw;
            var cy = y0 + P.ch / 2 + P.OY[i] * inv + P.OX[i] * sw;
            fly[Math.min(3, (e * 4) | 0)].rect(cx - size / 2, cy - size / 2, size, size);
          }
        }
        ctx.fill(solid);
        for (var b = 0; b < 4; b++) {
          ctx.globalAlpha = st.alpha * FLY_A[b];
          ctx.fillStyle = P.fly[b];
          ctx.fill(fly[b]);
        }
      }
      ctx.globalAlpha = 1;
    }

    return { configure: configure, draw: draw };
  }

  /* ---------------------------------------------------------------------
     01–03 · Story
     The name turns to the tagline. The rope comes in from the left behind
     the words, and the words step back. The camera follows the rope,
     zooming in as it reaches the journey and back out while the chapters
     assemble. The rope frays in the black, then the stage fades away.
     --------------------------------------------------------------------- */
  (function story() {
    var section = document.querySelector('[data-story]');
    if (!section || !motion) return;

    var stage = section.querySelector('[data-stage]');
    var worlds = slice(section.querySelectorAll('[data-world]'));
    var backWorld = section.querySelector('.story__world--back');
    var hero = section.querySelector('[data-hero]');
    var scene = section.querySelector('[data-scene]');
    var cuboid = section.querySelector('[data-cuboid]');
    var front = section.querySelector('[data-face="front"]');
    var bottom = section.querySelector('[data-face="bottom"]');
    var nameText = front.querySelector('[data-face-text]');
    var tagText = bottom.querySelector('[data-face-text]');
    var nameSpan = nameText.querySelector('[data-fit]');
    var tagLines = slice(tagText.querySelectorAll('[data-fit]'));
    var journey = section.querySelector('[data-journey]');
    var panels = slice(section.querySelectorAll('[data-panel]'));
    var rope = createRope(section.querySelector('[data-rope]'));
    var cellsCanvas = section.querySelector('[data-cells]');
    var cells = createCells(cellsCanvas);
    var LIGHT = [229, 230, 225];
    var INK = [12, 12, 12];

    var W = 0, H = 0;
    var M = {};
    var inView = true;
    var angle = 0, angleT = 0;
    var headU = null, headUT = 0;   // the rope's head, before it stops at the end
    var prevHead = null, headVel = 0, spin = 0, roll = 0.3;

    // Fit both lines to the face, then make the cuboid as deep as it is tall
    // so the second face arrives at the size the first one left at.
    function fitHero() {
      var faceW = cuboid.offsetWidth;
      nameText.style.fontSize = '100px';
      var nameSize = 100 * faceW * 0.9 / nameSpan.offsetWidth;
      nameText.style.fontSize = nameSize.toFixed(2) + 'px';
      tagText.style.fontSize = '100px';
      var widest = 0;
      tagLines.forEach(function (l) { widest = Math.max(widest, l.offsetWidth); });
      var tagSize = 100 * faceW * 0.86 / widest;
      tagText.style.fontSize = tagSize.toFixed(2) + 'px';
      scene.style.setProperty('--ch', Math.max(nameSize * 1.04, tagSize * 2.6).toFixed(2) + 'px');
    }

    function toneOf(el) {
      var m = /#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(getComputedStyle(el).getPropertyValue('--tone'));
      return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [160, 160, 160];
    }

    // Scroll inside the section -> the head's world x, and back
    function headAt(s) { return M.h0 + Math.max(0, s - M.e0) * M.v; }
    function scrollAt(h) { return M.e0 + (h - M.h0) / M.v; }

    // Close in on the rope as it reaches the journey, then pull back out
    function zoomAt(h) {
      if (h <= M.z0 || h >= M.z2) return 1;
      if (h < M.z1) return 1 + (M.zMax - 1) * easeInOut((h - M.z0) / (M.z1 - M.z0));
      return 1 + (M.zMax - 1) * (1 - easeInOut((h - M.z1) / (M.z2 - M.z1)));
    }

    function leadAt(h) {
      var l = lerp(M.leadH, M.leadT, smoothstep(M.lt0, M.lt1, h));
      return M.endX > M.le0 ? lerp(l, M.leadE, smoothstep(M.le0, M.endX, h)) : l;
    }

    function ropeCol(x) {
      if (x < M.jx || x > M.x5) return LIGHT;
      return mix(LIGHT, INK, clamp((headU - x - 0.3 * M.pw) / (0.35 * M.pw)));
    }

    var sectionTop = function () { return section.getBoundingClientRect().top + window.scrollY; };
    anchors.top = function () { return 0; };
    anchors.journey = function () { return sectionTop() + scrollAt(M.journeyAt); };

    function measure() {
      W = stage.clientWidth;
      H = stage.clientHeight;
      var mobile = W <= 760;

      fitHero();

      // Resting pose: centre the face you see
      worlds.forEach(function (w) { w.style.transform = 'none'; w._s_transform = 'none'; });
      hero.style.transform = 'none'; hero._s_transform = 'none';
      scene.style.transform = 'none';
      cuboid.style.setProperty('--rx', '0deg');
      var sr = stage.getBoundingClientRect();
      var f = front.getBoundingClientRect();
      scene.style.transform = 'translateX(' + ((sr.left + W / 2) - (f.left + f.width / 2)).toFixed(1) + 'px)';
      cuboid.style.setProperty('--rx', angle.toFixed(3) + 'deg');

      M.ax = W / 2;                    // the camera zooms about the middle of the screen,
      M.ay = H / 2;                    // which is where the rope runs
      M.jx = journey.offsetLeft;
      M.pw = panels[0].offsetWidth;
      M.panelX = panels.map(function (p) { return M.jx + p.offsetLeft; });
      M.x5 = M.panelX[panels.length - 1] + M.pw;
      // Particle flight, scatter, and lag away from the rope. On phones a
      // chapter is nearly the screen's width, so it forms over less distance.
      var a = mobile ? 0.4 : 1;
      var L = 0.42 * a * M.pw, J = 0.3 * a * M.pw, Yk = 0.22 * a * M.pw;
      var full = L + J + Yk;           // a column is solid this far behind the head
      // The words start once most of the colour under them is in
      M.q0 = mobile ? 0.45 * M.pw + 0.6 * full : 0.95 * full;
      M.q1 = (mobile ? 0.85 : 0.7) * full;
      M.back = mobile ? 0.2 : 0.36;    // how far the words step back for the rope

      // How far right of the middle the head sits. On phones it runs off
      // screen through the journey, so each chapter has formed by the time
      // it's centred, then comes back into view to fray in the black.
      M.leadH = (mobile ? 0.34 : 0.28) * W;
      M.leadT = mobile ? 0.7 * W : M.leadH;
      M.leadE = mobile ? 0.38 * W : M.leadH;
      M.endX = mobile ? M.x5 + full + 0.6 * W : M.x5 + 0.33 * W;
      M.lt0 = M.jx - 0.5 * W;
      M.lt1 = M.jx + 0.5 * M.pw;
      M.le0 = mobile ? M.x5 + full + 0.1 * W : M.endX;
      M.camEnd = M.endX - M.leadE;
      M.journeyAt = M.jx + (mobile ? 0.5 * M.pw + M.leadT : 1.6 * M.pw);   // the first chapter, formed

      M.zMax = mobile ? 1.35 : 1.55;
      M.z0 = Math.max(M.ax + M.leadH + 0.04 * W, M.jx - 0.6 * W);
      M.z1 = M.jx + 0.08 * M.pw;
      M.z2 = M.jx + 1.15 * M.pw;

      // Scroll map, in px of scroll inside the section
      M.rot0 = 0.06 * H;
      M.rot1 = 0.9 * H;
      M.e0 = 0.84 * H;                 // the rope starts coming in
      M.h0 = -(0.05 * W + 70);         // ...from just off the left edge
      M.v = 1.1;                       // world px the head moves per px of scroll
      M.f0 = Math.max(M.x5 + full, M.endX) + 0.22 * H;   // everything has formed; hold, then fade
      M.f1 = M.f0 + 0.8 * H;
      section.style.height = Math.round(scrollAt(M.f1) + H) + 'px';

      M.faceW = f.width;               // the rope goes out of focus behind this much of the words

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var zones = [{ c: M.jx - 0.1 * M.pw, w: Math.max(0.55 * M.pw, 180), a: 0.07 * H, l: 40 }];
      for (var k = 1; k < panels.length; k++) {
        zones.push({ c: M.jx + k * M.pw, w: 0.24 * M.pw, a: 0.04 * H, l: 24 });
      }
      var headL = clamp(0.12 * W, 110, 220);
      var band = Math.round(0.7 * H);
      rope.configure({
        w: W, h: band, top: M.ay - band / 2, ax: M.ax, ay: M.ay, dpr: dpr,
        t0: mobile ? clamp(0.02 * H, 12, 18) : clamp(0.024 * H, 14, 24),
        zones: zones,
        headL: headL,
        kh: TAU / (headL * 0.9),
        endX: M.endX,
        frayL: (mobile ? 0.2 : 0.12) * W,
        edges: [M.jx, M.x5]
      });
      cells.configure({
        w: W, h: H, ax: M.ax, ay: M.ay, dpr: dpr,
        cs: mobile ? 10 : clamp(M.pw / 42, 9, 14),
        L: L, J: J, Yk: Yk,
        panels: panels.map(function (p, i) { return { x: M.panelX[i], w: M.pw, tone: toneOf(p) }; })
      });
      prevHead = null;
    }

    modules.push({
      measure: measure,
      read: function () {
        var r = section.getBoundingClientRect();
        inView = r.bottom > 0 && r.top < vh;
        var s = -r.top;
        angleT = 90 * easeInOut(clamp((s - M.rot0) / (M.rot1 - M.rot0)));
        headUT = headAt(s);
      },
      write: function (now, dt) {
        if (!inView) return;
        if (headU === null) headU = headUT;
        angle = approach(angle, angleT, 0.14);
        headU = approach(headU, headUT, 0.16, 0.05);

        var head = Math.min(headU, M.endX);
        var fade = easeInOut(clamp((headU - M.f0) / (M.f1 - M.f0)));
        var z = zoomAt(head);
        var camX = clamp(head - leadAt(head) / z, M.ax, M.camEnd);

        /* The words: the name tips away, the tagline rolls up, and once
           the rope is in they step back */
        setVar(cuboid, '--rx', angle.toFixed(3) + 'deg');
        var co = Math.cos(angle * RAD);
        var si = Math.sin(angle * RAD);
        setStyle(nameText, 'opacity', smoothstep(0.12, 0.72, co).toFixed(3));
        setStyle(tagText, 'opacity', smoothstep(0.12, 0.72, si).toFixed(3));
        setStyle(nameText, 'filter', blurValue((1 - co) * 7));
        setStyle(tagText, 'filter', blurValue((1 - si) * 7));
        var back = easeInOut(clamp((head - M.h0 - 0.04 * W) / (0.6 * W)));
        var hs = 1 - M.back * back;
        setStyle(hero, 'transform', back > 0 ? 'scale(' + hs.toFixed(4) + ')' : 'none');

        /* Camera */
        var tf = 'translate3d(' + (M.ax - camX * z).toFixed(2) + 'px,' + (M.ay - M.ay * z).toFixed(2) + 'px,0) scale(' + z.toFixed(5) + ')';
        worlds.forEach(function (w) { setStyle(w, 'transform', tf); });
        // Fade whole layers, so overlapping edges never show through
        setStyle(backWorld, 'opacity', (1 - fade).toFixed(3));
        setStyle(cellsCanvas, 'opacity', (1 - fade).toFixed(3));

        /* Rope head */
        if (prevHead === null) prevHead = head;
        headVel = lerp(headVel, (head - prevHead) / dtScale, 0.2);
        prevHead = head;
        var settle = smoothstep(M.endX - 90, M.endX, head);
        roll = approach(roll, (0.3 + Math.min(Math.abs(headVel) * 0.08, 0.7)) * (1 - settle), 0.08);
        spin += 0.0012 * dt + headVel * 0.03 * dtScale;

        /* Chapters: the words follow their background in */
        panels.forEach(function (p, i) {
          setVar(p, '--q', clamp((headU - M.panelX[i] - M.q0) / M.q1).toFixed(3));
        });

        cells.draw({ camX: camX, z: z, headU: headU, alpha: fade < 1 ? 1 : 0 });
        rope.draw({
          camX: camX, z: z, head: head,
          spin: spin, roll: roll, settle: settle,
          stagger: 24 + 80 * settle,
          alpha: 1 - fade,
          col: ropeCol,
          soft: { x0: W / 2 - 0.47 * M.faceW * hs, x1: W / 2 + 0.47 * M.faceW * hs, f: 0.12 * M.faceW * hs },
          t: now
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     04 · Case studies — each card rises into place as it scrolls in
     --------------------------------------------------------------------- */
  (function cases() {
    if (!motion) return;
    var items = slice(document.querySelectorAll('[data-case]')).map(function (el) {
      return { el: el, card: el.querySelector('.case__card'), p: 0, cur: 0, on: false };
    });

    modules.push({
      read: function () {
        items.forEach(function (it) {
          var r = it.el.getBoundingClientRect();   // the article never moves, its card does
          it.p = clamp((vh - r.top) / (0.75 * vh));
          it.on = r.top < 1.3 * vh && r.bottom > -0.3 * vh;
        });
      },
      write: function () {
        items.forEach(function (it) {
          if (!it.on && it.cur === it.p) return;
          it.cur = approach(it.cur, it.p, 0.12);
          var e = easeOut(it.cur);
          setStyle(it.card, 'opacity', e.toFixed(3));
          setStyle(it.card, 'transform', 'translate3d(0,' + ((1 - e) * 0.14 * vh).toFixed(1) + 'px,0) scale(' + (0.93 + 0.07 * e).toFixed(4) + ')');
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     05 · Film reel — a drum of frames (and their captions), tilted left
     --------------------------------------------------------------------- */
  (function reel() {
    var section = document.querySelector('[data-reel]');
    if (!section || !motion) return;
    var drum = section.querySelector('[data-reel-drum]');
    var originals = slice(drum.children);
    var total = originals.length;

    // A second copy closes the loop; screen readers get the photos once.
    originals.forEach(function (li) {
      var copy = li.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      slice(copy.querySelectorAll('img')).forEach(function (img) { img.alt = ''; });
      drum.appendChild(copy);
    });

    var parts = slice(drum.children).map(function (row) {
      return { row: row, cap: row.querySelector('.reel__cap'), frame: row.querySelector('.frame'), img: row.querySelector('.frame img') };
    });
    var step = 360 / parts.length;
    var R = 300, target = 0, angle = 0, inView = false;

    modules.push({
      measure: function () {
        var h = parts[0].row.offsetHeight;
        R = h / (2 * Math.tan(step / 2 * RAD)) + 2;
        // On phones, push the drum back so the front frame keeps its true size
        drum.style.transform = root.clientWidth <= 760 ? 'translateZ(' + (-R).toFixed(1) + 'px)' : 'none';
        section.style.height = Math.round(vh + (total - 1) * 0.8 * vh + 0.5 * vh) + 'px';
      },
      read: function () {
        var r = section.getBoundingClientRect();
        inView = r.bottom > -0.2 * vh && r.top < 1.2 * vh;
        var u = clamp((stickyProgress(r) - 0.08) / 0.84) * (total - 1);
        var f = Math.min(Math.floor(u), total - 2);
        target = step * (f + smoothstep(0.18, 0.82, u - f));
      },
      write: function () {
        if (!inView) return;
        angle = approach(angle, target, 0.12, 0.01);
        parts.forEach(function (pt, i) {
          var a = i * step - angle;
          a = ((a + 180) % 360 + 360) % 360 - 180;
          var cs = Math.cos(a * RAD);
          if (cs <= 0.03) { setStyle(pt.row, 'visibility', 'hidden'); return; }
          setStyle(pt.row, 'visibility', 'visible');
          setStyle(pt.row, 'transform', 'rotateX(' + (-a).toFixed(2) + 'deg) translateZ(' + R.toFixed(1) + 'px)');
          setStyle(pt.cap, 'opacity', Math.pow(cs, 7).toFixed(3));
          setStyle(pt.cap, 'filter', blurValue((1 - cs) * 14));
          setStyle(pt.frame, 'opacity', smoothstep(0.03, 0.45, cs).toFixed(3));
          // Frames are negatives until they turn to face you
          var neg = smoothstep(4, 22, Math.abs(a));
          setStyle(pt.img, 'filter', neg > 0.005 ? 'invert(' + neg.toFixed(3) + ') sepia(' + (neg * 0.25).toFixed(3) + ')' : 'none');
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Blur-in text, word by word
     --------------------------------------------------------------------- */
  (function blurWords() {
    if (!motion) return;
    var items = slice(document.querySelectorAll('[data-blur-words]')).map(function (el) {
      return { el: el, words: splitWords(el), p: 0, cur: 0 };
    });

    modules.push({
      read: function () {
        items.forEach(function (it) {
          var r = it.el.getBoundingClientRect();
          it.p = clamp((vh * 0.9 - r.top) / (vh * 0.45));
        });
      },
      write: function () {
        items.forEach(function (it) {
          var before = it.cur;
          it.cur = approach(it.cur, it.p, 0.1);
          if (before === it.cur && it._done) return;
          it._done = true;
          var n = it.words.length;
          it.words.forEach(function (w, i) {
            var wp = clamp((it.cur * (n + 1.2) - i) / 1.2);
            setStyle(w, 'opacity', (0.08 + 0.92 * wp).toFixed(3));
            setStyle(w, 'filter', blurValue((1 - wp) * 12));
          });
        });
      }
    });
  })();

  /* ---------------------------------------------------------------------
     07 · Interaction concepts — one card at a time
     --------------------------------------------------------------------- */
  (function concepts() {
    var section = document.querySelector('[data-concepts]');
    if (!section || !motion) return;
    var track = section.querySelector('[data-concept-track]');
    var cards = slice(section.querySelectorAll('[data-concept]'));
    var bar = section.querySelector('[data-concept-bar]');
    var stacked = window.matchMedia('(max-width: 760px)');
    var n = cards.length;
    var stepW = 0, pos = 0, target = 0, active = true, inView = false;

    function reset() {
      section.style.height = '';
      [track].concat(cards).forEach(function (el) {
        el.style.transform = ''; el.style.opacity = '';
        el._s_transform = el._s_opacity = undefined;
      });
    }

    modules.push({
      measure: function () {
        active = !stacked.matches;
        if (!active) { reset(); return; }
        stepW = cards[1].offsetLeft - cards[0].offsetLeft;
        section.style.height = Math.round(vh + (n - 1) * 0.95 * vh + 0.35 * vh) + 'px';
      },
      read: function () {
        if (!active) return;
        var r = section.getBoundingClientRect();
        inView = r.bottom > 0 && r.top < vh;
        var u = clamp((stickyProgress(r) - 0.06) / 0.82) * (n - 1);
        var f = Math.min(Math.floor(u), n - 2);
        target = f + smoothstep(0.25, 0.75, u - f);
      },
      write: function () {
        if (!active || !inView) return;
        pos = approach(pos, target, 0.12);
        setStyle(track, 'transform', 'translate3d(' + (-pos * stepW).toFixed(1) + 'px,0,0)');
        cards.forEach(function (card, i) {
          var d = Math.min(Math.abs(i - pos), 1);
          setStyle(card, 'opacity', (1 - 0.65 * d).toFixed(3));
          setStyle(card, 'transform', 'scale(' + (1 - 0.06 * d).toFixed(4) + ')');
        });
        setStyle(bar, 'transform', 'scaleX(' + ((pos + 1) / n).toFixed(4) + ')');
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Footer — MAYANK rolls up into view, like the opening face
     --------------------------------------------------------------------- */
  (function footer() {
    var el = document.querySelector('[data-footer]');
    if (!el || !motion) return;
    var scene = el.querySelector('[data-footer-scene]');
    var name = el.querySelector('[data-footer-name]');
    var span = name.querySelector('[data-fit]');
    var p = 0, cur = 0;

    modules.push({
      measure: function () {
        name.style.fontSize = '100px';
        name.style.fontSize = (100 * scene.offsetWidth * 0.96 / span.offsetWidth).toFixed(2) + 'px';
        // Perspective makes the near end larger; re-centre what you see
        name.style.translate = 'none';
        name.style.setProperty('--rx', '0deg');
        var r = span.getBoundingClientRect();
        name.style.translate = ((root.clientWidth / 2) - (r.left + r.width / 2)).toFixed(1) + 'px 0';
      },
      read: function () {
        var r = el.getBoundingClientRect();
        p = clamp((vh - r.top) / (r.height * 0.85));
      },
      write: function () {
        cur = approach(cur, p, 0.1);
        var e = easeOut(cur);
        name.style.setProperty('--rx', ((1 - e) * -80).toFixed(2) + 'deg');
        setStyle(name, 'opacity', smoothstep(0, 0.5, cur).toFixed(3));
      }
    });
  })();

  /* ---------------------------------------------------------------------
     Loop
     --------------------------------------------------------------------- */
  if (!motion) {
    // Reduced motion: hold the SVG drawing loops still (CSS covers the rest)
    slice(document.querySelectorAll('svg')).forEach(function (svg) {
      if (svg.pauseAnimations) svg.pauseAnimations();
    });
    return;
  }

  function measureAll() {
    vw = root.clientWidth;
    vh = window.innerHeight;
    modules.forEach(function (m) { if (m.measure) m.measure(); });
  }

  var last = performance.now();
  function frame(now) {
    var dt = Math.min(64, Math.max(1, now - last));
    last = now;
    dtScale = dt / 16.667;
    smooth.tick();
    for (var i = 0; i < modules.length; i++) if (modules[i].read) modules[i].read();
    for (var j = 0; j < modules.length; j++) if (modules[j].write) modules[j].write(now, dt);
    requestAnimationFrame(frame);
  }

  // Phones resize as the address bar slides; only re-measure on real changes.
  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      var w = root.clientWidth;
      var h = window.innerHeight;
      if (w !== vw || Math.abs(h - vh) > vh * 0.2) measureAll();
    }, 140);
  });

  measureAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAll);
  window.addEventListener('load', measureAll);
  requestAnimationFrame(frame);
})();
