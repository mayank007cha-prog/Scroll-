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
     The rope — many strings, drawn on two canvases
     One canvas sits behind the cuboid and one in front, split at the hole,
     so the rope disappears into the hollow cuboid and comes out of it.
     Strings run parallel, tangle into loose loops at the joins between
     chapters, roll over one another at the head while it is moving, and
     fray when the rope comes to rest in the black.
     --------------------------------------------------------------------- */
  function createRope(cvBack, cvFront) {
    var N = 18;
    var seed = 11;
    function rnd() { // mulberry32: the same rope on every visit
      seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    var strands = [];
    for (var i = 0; i < N; i++) {
      strands.push({
        u: -1 + 2 * (i + 0.5) / N + (rnd() - 0.5) * 0.05, // lane across the bundle
        th: rnd() * TAU,                                    // twist phase
        f1: 0.009 + rnd() * 0.016, p1: rnd() * TAU, w1: 0.00035 + rnd() * 0.0006,
        f2: 0.003 + rnd() * 0.006, p2: rnd() * TAU, w2: 0.0002 + rnd() * 0.0004,
        lx: rnd() * 1.4,          // how loopy this string gets in a tangle
        lw: 0.7 + rnd() * 0.8,    // line width
        a: 0.45 + rnd() * 0.55,   // opacity
        e: rnd()                  // how far short of the head this string ends
      });
    }
    strands.sort(function (a, b) { return a.a - b.a; }); // faint strings first

    var ctxB = cvBack.getContext('2d');
    var ctxF = cvFront.getContext('2d');
    var G = null;
    var LIGHT = [229, 230, 225];
    var INK = [12, 12, 12];
    var Z = { g: 0, a: 0, l: 0 };
    var P = { x: 0, y: 0 };
    var backClear = true;

    function css(c) { return 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')'; }
    function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

    function configure(g) {
      G = g;
      [cvBack, cvFront].forEach(function (cv) {
        cv.width = Math.round(g.w * g.dpr);
        cv.height = Math.round(g.h * g.dpr);
        cv.style.width = g.w + 'px';
        cv.style.height = g.h + 'px';
        cv.style.top = g.top.toFixed(1) + 'px';
      });
      ctxB.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
      ctxF.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
      backClear = false;
    }

    // Bundle thickness along the rope (world x)
    function thick(x) {
      if (x <= G.leftX) return lerp(G.tL * 1.3, G.tL, clamp((x + 80) / (G.leftX + 80)));
      if (x <= G.holeX) return lerp(G.tL, G.tR, (x - G.leftX) / Math.max(1, G.holeX - G.leftX));
      if (x <= G.jx) return lerp(G.tR, G.tR * 1.08, (x - G.holeX) / Math.max(1, G.jx - G.holeX));
      return G.tT + (G.tR * 1.08 - G.tT) * (1 - smoothstep(G.jx - 0.1 * G.pw, G.jx + 0.8 * G.pw, x));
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

    // Screen position of string s at world x. Returns true where the string
    // curves enough to need fine steps.
    function point(s, x, st) {
      var half = thick(x) * 0.5;
      var t = st.t;
      var y = s.u * half + Math.sin(s.th + x * 0.0055 + t * s.w1 * 0.8) * half * 0.12;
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
        y += (s.u * half * 1.6 + Math.sin(x * 0.02 + s.p2 + t * 0.0006) * half * (0.6 + s.e)) * fr;
      }

      P.x = x + dx - st.cam;
      P.y = G.cy + y;
      return Z.g > 0.002 || hz > 0.002 || fr > 0.002;
    }

    // Light strings over black, ink strings over the pastel chapters
    function paint(ctx, st) {
      var gr = ctx.createLinearGradient(0, 0, G.w, 0);
      var lastCol = mix(INK, LIGHT, st.fall);
      var x0 = st.cam;
      var colAt = function (x) {
        if (x < G.jx) return LIGHT;
        if (x < G.x4) return INK;
        if (x < G.x5) return lastCol;
        return LIGHT;
      };
      gr.addColorStop(0, css(colAt(x0 + 0.5)));
      [G.jx, G.x4, G.x5].forEach(function (b) {
        var o = (b - x0) / G.w;
        if (o > 0.002 && o < 0.998) {
          gr.addColorStop(o - 0.001, css(colAt(b - 0.5)));
          gr.addColorStop(o, css(colAt(b + 0.5)));
        }
      });
      gr.addColorStop(1, css(colAt(x0 + G.w - 0.5)));
      return gr;
    }

    function drawRange(ctx, xa, xb, st, tip) {
      ctx.clearRect(0, 0, G.w, G.h);
      if (xb - xa < 1) return;
      ctx.strokeStyle = paint(ctx, st);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var i = 0; i < N; i++) {
        var s = strands[i];
        var start = tip ? xa + Math.abs(s.u) * 6 : xa;
        var end = Math.min(xb, st.head - s.e * st.stagger);
        if (end - start < 1) continue;
        ctx.globalAlpha = s.a * st.alpha;
        ctx.lineWidth = s.lw;
        ctx.beginPath();
        var x = start;
        var fine = point(s, x, st);
        ctx.moveTo(P.x, P.y);
        for (var guard = 0; guard < 6000 && x < end; guard++) {
          x = Math.min(end, x + (fine ? 3 : 14));
          fine = point(s, x, st);
          ctx.lineTo(P.x, P.y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function draw(st) {
      if (!G) return;
      var lo = st.cam - 80;
      var hi = Math.min(st.head, st.cam + G.w + 80);
      if (G.holeX > lo) {
        drawRange(ctxB, lo, Math.min(G.holeX, hi), st, false);
        backClear = false;
      } else if (!backClear) {
        ctxB.clearRect(0, 0, G.w, G.h);
        backClear = true;
      }
      var from = Math.max(G.holeX, lo);
      drawRange(ctxF, from, hi, st, from === G.holeX);
    }

    return { configure: configure, draw: draw };
  }

  /* ---------------------------------------------------------------------
     01–04 · Story: cuboid → rope → journey → case studies
     --------------------------------------------------------------------- */
  (function story() {
    var section = document.querySelector('[data-story]');
    if (!section || !motion) return;

    var stage = section.querySelector('[data-stage]');
    var worlds = slice(section.querySelectorAll('[data-world]'));
    var scene = section.querySelector('[data-scene]');
    var cuboid = section.querySelector('[data-cuboid]');
    var front = section.querySelector('[data-face="front"]');
    var bottom = section.querySelector('[data-face="bottom"]');
    var nameText = front.querySelector('[data-face-text]');
    var tagText = bottom.querySelector('[data-face-text]');
    var nameSpan = nameText.querySelector('[data-fit]');
    var tagLines = slice(tagText.querySelectorAll('[data-fit]'));
    var holeR = section.querySelector('[data-hole="right"]');
    var holeL = section.querySelector('[data-hole="left"]');
    var journey = section.querySelector('[data-journey]');
    var panels = slice(section.querySelectorAll('[data-panel]'));
    var lastPanel = panels[panels.length - 1];
    var casesTitle = section.querySelector('[data-cases-title]');
    var caseEls = slice(section.querySelectorAll('[data-case]'));
    var cue = section.querySelector('[data-cue]');
    var rope = createRope(section.querySelector('[data-rope="back"]'), section.querySelector('[data-rope="front"]'));

    var W = 0, H = 0;
    var M = {};
    var inView = true;
    var s = 0;
    var angle = 0, angleT = 0;
    var cam = 0, camT = 0;
    var c = -3, cT = -3;
    var head = 0, prevHead = null, headVel = 0, spin = 0, roll = 0.3;

    // Fit both lines to the face, then make the cuboid as deep as it is tall
    // so the second face arrives at the size the first one left at.
    function fitHero() {
      var faceW = cuboid.offsetWidth;
      nameText.style.fontSize = '100px';
      var nameSize = 100 * faceW * 0.88 / nameSpan.offsetWidth;
      nameText.style.fontSize = nameSize.toFixed(2) + 'px';
      tagText.style.fontSize = '100px';
      var widest = 0;
      tagLines.forEach(function (l) { widest = Math.max(widest, l.offsetWidth); });
      var tagSize = 100 * faceW * 0.84 / widest;
      tagText.style.fontSize = tagSize.toFixed(2) + 'px';
      scene.style.setProperty('--ch', Math.max(nameSize * 1.04, tagSize * 2.6).toFixed(2) + 'px');
    }

    function shade(el, facing) {
      var g = Math.round(14 + 10 * Math.max(0, facing));
      setStyle(el, 'backgroundColor', 'rgb(' + g + ',' + g + ',' + g + ')');
    }

    // Open a chapter like a shutter from the rope: it grows taller as the
    // head moves through it, and its right edge is a rounded end that
    // travels with the head until the head has passed.
    function shutter(h, w, band) {
      var open = easeInOut(clamp(h / (0.55 * w)));
      var half = band + (H / 2 - band) * open;
      var top = (H / 2 - half).toFixed(1) + 'px';
      if (h >= w) return open >= 1 ? 'none' : 'inset(' + top + ' 0 ' + top + ' 0)';
      var r = Math.min(half, 0.12 * H).toFixed(1) + 'px';
      return 'inset(' + top + ' ' + (w - h).toFixed(1) + 'px ' + top + ' 0 round 0 ' + r + ' ' + r + ' 0)';
    }

    function camToScroll(target) {
      // invert cam = camEnd * (0.8p + 0.2 smoothstep(p)) by bisection
      var lo = 0, hi = 1;
      for (var i = 0; i < 30; i++) {
        var mid = (lo + hi) / 2;
        var v = M.camEnd * (0.8 * mid + 0.2 * smoothstep(0, 1, mid));
        if (v < target) lo = mid; else hi = mid;
      }
      return M.pan0 + lo * (M.pan1 - M.pan0);
    }
    var sectionTop = function () { return section.getBoundingClientRect().top + window.scrollY; };
    anchors.top = function () { return 0; };
    anchors.journey = function () { return sectionTop() + camToScroll(M.jx - 0.02 * W); };
    anchors.work = function () { return sectionTop() + M.c0 + 1.6 * M.cardSpan; };

    function measure() {
      W = stage.clientWidth;
      H = stage.clientHeight;
      var mobile = W <= 760;

      fitHero();

      // Resting pose, camera at zero: centre the cuboid and its visible end
      worlds.forEach(function (w) { w.style.transform = 'none'; w._s_transform = 'none'; });
      scene.style.transform = 'none';
      cuboid.style.setProperty('--rx', '0deg');
      var sr = stage.getBoundingClientRect();
      var f = front.getBoundingClientRect();
      var cap = holeR.parentNode.getBoundingClientRect();
      var shift = (sr.left + W / 2) - (Math.min(f.left, cap.left) + Math.max(f.right, cap.right)) / 2;
      scene.style.transform = 'translateX(' + shift.toFixed(1) + 'px)';

      var hr = holeR.getBoundingClientRect();
      var hl = holeL.getBoundingClientRect();
      M.holeX = hr.left + hr.width / 2 - sr.left;
      M.leftX = hl.left + hl.width / 2 - sr.left;
      M.ropeY = hr.top + hr.height / 2 - sr.top;
      cuboid.style.setProperty('--rx', angle.toFixed(3) + 'deg');

      M.jx = journey.offsetLeft;
      M.pw = panels[0].offsetWidth;
      M.panelX = panels.map(function (p) { return M.jx + p.offsetLeft; });
      M.x4 = M.panelX[panels.length - 1];
      M.x5 = M.x4 + M.pw;
      M.camEnd = M.x5 - (mobile ? 0.3 : 0.24) * W;
      M.endX = M.camEnd + (mobile ? 0.66 : 0.52) * W;
      M.lead = mobile ? 0.84 : 0.78;
      M.tT = clamp(0.046 * H, 30, 48);

      journey.style.perspective = Math.round(0.62 * W) + 'px';
      lastPanel.style.setProperty('--depth', Math.round(0.1 * W) + 'px');

      // Scroll map, in px of scroll inside the section
      M.rot0 = 0.12 * H;
      M.rot1 = 1.12 * H;
      M.pan0 = 1.3 * H;
      M.pan1 = M.pan0 + M.camEnd;          // one pixel of scroll, one pixel of travel
      M.cardSpan = 0.85 * H;
      M.c0 = M.pan1 + 0.2 * H;             // card counter c = -1.6 here
      section.style.height = Math.round(M.c0 + 4.3 * M.cardSpan + H) + 'px';

      var zones = [{ c: M.jx + (mobile ? 0.3 : 0) * M.pw, w: Math.max(0.45 * M.pw, 170), a: 0.085 * H, l: 54 }];
      for (var k = 1; k < panels.length; k++) {
        zones.push({ c: M.jx + k * M.pw, w: 0.26 * M.pw, a: 0.05 * H, l: 30 });
      }
      var headL = clamp(0.13 * W, 120, 240);
      rope.configure({
        w: W,
        h: Math.round(Math.min(H, Math.max(380, 0.64 * H))),
        top: M.ropeY,
        cy: Math.round(Math.min(H, Math.max(380, 0.64 * H))) / 2,
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        leftX: M.leftX, holeX: M.holeX, jx: M.jx, pw: M.pw, x4: M.x4, x5: M.x5, endX: M.endX,
        tL: hl.height * 0.5, tR: hr.height * 0.5, tT: M.tT,
        zones: zones,
        headL: headL,
        kh: TAU / (headL * 0.9),
        frayL: (mobile ? 0.2 : 0.12) * W
      });
      prevHead = null;
    }

    modules.push({
      measure: measure,
      read: function () {
        var r = section.getBoundingClientRect();
        inView = r.bottom > 0 && r.top < vh;
        s = -r.top;
        angleT = 90 * easeInOut(clamp((s - M.rot0) / (M.rot1 - M.rot0)));
        var pp = clamp((s - M.pan0) / (M.pan1 - M.pan0));
        camT = M.camEnd * (0.8 * pp + 0.2 * smoothstep(0, 1, pp));
        cT = (s - M.c0) / M.cardSpan - 1.6;
      },
      write: function (now, dt) {
        if (!inView) return;
        angle = approach(angle, angleT, 0.14);
        cam = approach(cam, camT, 0.16, 0.05);
        c = approach(c, cT, 0.16);

        /* Hero */
        cuboid.style.setProperty('--rx', angle.toFixed(3) + 'deg');
        var co = Math.cos(angle * RAD);
        var si = Math.sin(angle * RAD);
        setStyle(nameText, 'opacity', smoothstep(0.12, 0.72, co).toFixed(3));
        setStyle(tagText, 'opacity', smoothstep(0.12, 0.72, si).toFixed(3));
        setStyle(nameText, 'filter', blurValue((1 - co) * 7));
        setStyle(tagText, 'filter', blurValue((1 - si) * 7));
        shade(front, 0.6 * si + 0.8 * co);     // light from above and in front
        shade(bottom, 0.8 * si - 0.6 * co);
        if (cue) setStyle(cue, 'opacity', (0.6 * (1 - clamp(s / (0.08 * H)))).toFixed(3));

        /* Camera */
        var tx = 'translate3d(' + (-cam).toFixed(2) + 'px,0,0)';
        worlds.forEach(function (w) { setStyle(w, 'transform', tx); });
        setStyle(journey, 'perspectiveOrigin', (cam + W / 2 - M.jx).toFixed(1) + 'px 50%');

        /* Rope head: off to the right in the hero, then leading the camera */
        var pp = clamp(cam / M.camEnd);
        var lead = lerp(1.12, M.lead, smoothstep(0, 0.16, pp));
        head = Math.min(cam + lead * W, M.endX);
        if (prevHead === null) prevHead = head;
        headVel = lerp(headVel, (head - prevHead) / dtScale, 0.2);
        prevHead = head;
        var settle = smoothstep(M.endX - 90, M.endX, head);
        roll = approach(roll, (0.3 + Math.min(Math.abs(headVel) * 0.08, 0.7)) * (1 - settle), 0.08);
        spin += 0.0012 * dt + headVel * 0.03 * dtScale;

        /* Chapters open behind the head */
        panels.forEach(function (p, i) {
          var h = head - M.panelX[i];
          var clip = h <= 0 ? 'inset(50% 0 50% 0)' : shutter(h, M.pw, M.tT / 2 + 10);
          setStyle(p, 'clipPath', clip);
          setStyle(p, 'webkitClipPath', clip);
          setVar(p, '--q', clamp((h - 0.12 * M.pw) / (0.75 * M.pw)).toFixed(3));
        });

        /* The last card tips over the edge, then falls away */
        var fa = easeInOut(smoothstep(M.camEnd - 0.3 * W, M.camEnd, cam));
        var fb = easeIn(smoothstep(-1.5, -0.3, c));
        setStyle(lastPanel, 'transform', (fa > 0 || fb > 0)
          ? 'translate3d(0,' + ((fa * 0.04 + fb) * H).toFixed(1) + 'px,0) rotateZ(' + (fa * 3 + fb * 14).toFixed(2) + 'deg) rotateX(' + (-(fa * 7 + fb * 30)).toFixed(2) + 'deg)'
          : 'none');

        /* Case studies */
        var ti = smoothstep(-1.45, -1.0, c);
        setStyle(casesTitle, 'opacity', ti.toFixed(3));
        setStyle(casesTitle, 'filter', blurValue((1 - ti) * 12));
        setStyle(casesTitle, 'transform', 'translate3d(0,' + ((1 - ti) * 24).toFixed(1) + 'px,0)');
        caseEls.forEach(function (el, i) {
          var t = c - i;
          var y, sc = 1, o = 1, blur = 0, rot = 0;
          if (t <= -1) {
            y = 1.1 * H;
          } else if (t < 0) {
            var e = easeOut(t + 1);
            y = (1 - e) * H;
            rot = (1 - e) * 4;
          } else {
            var k = Math.min(t, 2);
            y = -k * 0.04 * H;
            sc = 1 - 0.06 * k;
            o = 1 - 0.42 * k;
            blur = k * 2.2;
          }
          setStyle(el, 'transform', 'translate3d(0,' + y.toFixed(1) + 'px,0) scale(' + sc.toFixed(4) + ') rotate(' + rot.toFixed(2) + 'deg)');
          setStyle(el, 'opacity', clamp(o).toFixed(3));
          setStyle(el, 'filter', blurValue(blur));
          setStyle(el, 'pointerEvents', t > -0.15 && t < 0.5 ? 'auto' : 'none');
        });

        rope.draw({
          cam: cam,
          head: head,
          spin: spin,
          roll: roll,
          settle: settle,
          stagger: 24 + 80 * settle,
          fall: smoothstep(0.05, 0.4, fb),
          alpha: 1 - 0.8 * smoothstep(-1.4, -0.4, c),
          t: now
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
    var count = section.querySelector('[data-reel-count]');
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
    var R = 300, target = 0, angle = 0, inView = false, shown = '';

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
        var idx = (Math.round(angle / step) % total) + 1;
        var label = (idx < 10 ? '0' : '') + idx;
        if (label !== shown) { count.textContent = label; shown = label; }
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
    var count = section.querySelector('[data-concept-count]');
    var bar = section.querySelector('[data-concept-bar]');
    var stacked = window.matchMedia('(max-width: 760px)');
    var n = cards.length;
    var stepW = 0, pos = 0, target = 0, active = true, inView = false, shown = '';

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
        var idx = Math.round(pos) + 1;
        var label = '0' + idx;
        if (label !== shown) { count.textContent = label; shown = label; }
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
