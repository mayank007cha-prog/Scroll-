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
     Small helpers for the story
     --------------------------------------------------------------------- */
  function seeded(seed) { // mulberry32: the same rope and particles on every visit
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
  // Smooth minimum: like Math.min, but eases into the limit
  function smin(a, b, k) { var h = clamp(0.5 + 0.5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); }
  // 0 below 0, then a gentle start that settles into a straight line
  function ramp(d, r) { return d <= 0 ? 0 : d < r ? d * d / (2 * r) : d - r / 2; }
  // A smooth curve through rising points that never overshoots (Fritsch–Butland)
  function monotone(xs, ys) {
    var n = xs.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0] * 0.5;
    m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
      var j = 0;
      while (x > xs[j + 1]) j++;
      var h = xs[j + 1] - xs[j], t = (x - xs[j]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[j] + (t3 - 2 * t2 + t) * h * m[j] +
        (-2 * t3 + 3 * t2) * ys[j + 1] + (t3 - t2) * h * m[j + 1];
    };
  }

  /* ---------------------------------------------------------------------
     The camera — one pinhole camera shared by the CSS 3D words and the
     canvases. World units are CSS px: x right, y down, z towards you.
     --------------------------------------------------------------------- */
  function createCamera() {
    var c = {
      F: 1400, W: 0, H: 0,
      cx: 0, cy: 0, cz: 0,          // position
      rx: 1, ry: 0, rz: 0,          // screen right
      ux: 0, uy: 1, uz: 0,          // screen down
      fx: 0, fy: 0, fz: -1          // looking along
    };
    // Look at (ax, ay, az) from distance d, turned by yaw and pitch (radians)
    c.set = function (ax, ay, az, yaw, pitch, d) {
      var cp = Math.cos(pitch);
      c.fx = Math.sin(yaw) * cp; c.fy = Math.sin(pitch); c.fz = -Math.cos(yaw) * cp;
      var n = Math.sqrt(c.fz * c.fz + c.fx * c.fx);
      c.rx = -c.fz / n; c.ry = 0; c.rz = c.fx / n;
      c.ux = c.ry * c.fz - c.rz * c.fy;
      c.uy = c.rz * c.fx - c.rx * c.fz;
      c.uz = c.rx * c.fy - c.ry * c.fx;
      c.cx = ax - d * c.fx; c.cy = ay - d * c.fy; c.cz = az - d * c.fz;
    };
    // World point -> screen px. out.d is the depth (small or negative: behind you)
    c.project = function (x, y, z, out) {
      var qx = x - c.cx, qy = y - c.cy, qz = z - c.cz;
      var d = qx * c.fx + qy * c.fy + qz * c.fz;
      out.d = d;
      if (d <= 1) return d;
      var k = c.F / d;
      out.k = k;
      out.x = c.W / 2 + (qx * c.rx + qy * c.ry + qz * c.rz) * k;
      out.y = c.H / 2 + (qx * c.ux + qy * c.uy + qz * c.uz) * k;
      return d;
    };
    // The same view as a CSS matrix, for an element whose origin is the
    // centre of a box with `perspective: F`
    c.css = function () {
      var bx = -c.fx, by = -c.fy, bz = -c.fz;
      var tx = -(c.rx * c.cx + c.ry * c.cy + c.rz * c.cz);
      var ty = -(c.ux * c.cx + c.uy * c.cy + c.uz * c.cz);
      var tz = -(bx * c.cx + by * c.cy + bz * c.cz) + c.F;
      return 'matrix3d(' + [
        c.rx, c.ux, bx, 0,
        c.ry, c.uy, by, 0,
        c.rz, c.uz, bz, 0,
        tx, ty, tz, 1
      ].map(function (v) { return v.toFixed(5); }).join(',') + ')';
    };
    return c;
  }

  /* ---------------------------------------------------------------------
     The rope's route, by distance along it (s):
     1. straight down the cuboid's long axis, from far behind it
     2. a quarter turn to the right, into the journey's plane
     3. straight along the journey
     4. a tight quarter turn up, round the last chapter's corner
     5. straight up its edge and out of frame
     --------------------------------------------------------------------- */
  function createPath() {
    var P = {}, g = null;
    P.build = function (geo) {
      g = P.g = geo;
      P.sA1 = g.Zt0 - g.Z0;
      P.sS2 = P.sA1 + Math.PI * g.R1 / 2;
      P.sA2 = P.sS2 + (g.xE2 - g.R1);
      P.sS3 = P.sA2 + Math.PI * g.R2 / 2;
    };
    // Position, plus two directions across the rope (a, b)
    P.at = function (s, o) {
      var t, c, n;
      if (s < P.sA1) {
        o.x = 0; o.y = 0; o.z = g.Z0 + s;
        o.ax = 1; o.ay = 0; o.az = 0; o.bx = 0; o.by = 1; o.bz = 0;
      } else if (s < P.sS2) {
        t = (s - P.sA1) / g.R1; c = Math.cos(t); n = Math.sin(t);
        o.x = g.R1 - g.R1 * c; o.y = 0; o.z = g.Zt0 + g.R1 * n;
        o.ax = c; o.ay = 0; o.az = -n; o.bx = 0; o.by = 1; o.bz = 0;
      } else if (s < P.sA2) {
        o.x = g.R1 + (s - P.sS2); o.y = 0; o.z = g.Zp;
        o.ax = 0; o.ay = 0; o.az = -1; o.bx = 0; o.by = 1; o.bz = 0;
      } else if (s < P.sS3) {
        t = (s - P.sA2) / g.R2; c = Math.cos(t); n = Math.sin(t);
        o.x = g.xE2 + g.R2 * n; o.y = -g.R2 + g.R2 * c; o.z = g.Zp;
        o.ax = 0; o.ay = 0; o.az = -1; o.bx = n; o.by = c; o.bz = 0;
      } else {
        o.x = g.xE2 + g.R2; o.y = -g.R2 - (s - P.sS3); o.z = g.Zp;
        o.ax = 0; o.ay = 0; o.az = -1; o.bx = 1; o.by = 0; o.bz = 0;
      }
      return o;
    };
    // The longest step that still draws a curve smoothly
    P.maxStep = function (s) {
      if (s > P.sA1 - 2 && s < P.sS2) return g.R1 * 0.07;
      if (s > P.sA2 - 2 && s < P.sS3) return g.R2 * 0.1;
      return 1e9;
    };
    P.sAtX = function (x) { return P.sS2 + (x - g.R1); };   // along the journey
    P.xAt = function (s) { return g.R1 + (s - P.sS2); };    // ...extended past its end
    return P;
  }

  /* ---------------------------------------------------------------------
     The rope — a bundle of thin strings drawn in 3D. Loose and slowly
     twisting where it comes through the cuboid, drawn tight into one fine
     straight line along the journey. Strings roll over one another at the
     head while it moves. Strokes are batched by width, colour and opacity,
     so a frame is a few dozen draw calls.
     --------------------------------------------------------------------- */
  function createRope(cv) {
    var ctx = cv.getContext('2d');
    var N = 14;
    var rnd = seeded(11);
    var strands = [];
    for (var i = 0; i < N; i++) {
      strands.push({
        ang: TAU * i / N + (rnd() - 0.5) * 0.6,    // where it sits round the bundle
        rad: 0.35 + 0.65 * Math.sqrt(rnd()),        // and how far out
        f1: 0.003 + rnd() * 0.005, p1: rnd() * TAU, w1: 0.0003 + rnd() * 0.0005,
        f2: 0.0015 + rnd() * 0.003, p2: rnd() * TAU,
        lw: 0.5 + rnd() * 0.55,                     // line width, world px
        a: 0.5 + rnd() * 0.5,                       // opacity
        e: rnd()                                    // how far short of the head it ends
      });
    }
    var SOFT = [{ w: 2.5, a: 0.26 }, { w: 7, a: 0.11 }, { w: 15, a: 0.05 }];   // out of focus
    var TWIST = TAU / 1500;
    var NEAR = 24, CHUNK = 26, STEP = 7;
    var G = null, cam = null, path = null;
    var COL = [];
    var C = {}, pr = { x: 0, y: 0, d: 0, k: 1 };
    var wx = 0, wy = 0;
    var B = {}, keys = [];
    var XS = new Float32Array(4100), YS = new Float32Array(4100);
    var cn = 0, cS = 0, cD = 0, cX = 0, cWX = 0, cWY = 0, cLen = 0;
    var blank = true;

    function configure(g, camera, p) {
      G = g; cam = camera; path = p;
      cv.width = Math.round(g.w * g.dpr);
      cv.height = Math.round(g.h * g.dpr);
      cv.style.width = g.w + 'px';
      cv.style.height = g.h + 'px';
      COL = [];
      for (var m = 0; m <= 8; m++) COL.push(css(mix(g.light, g.ink, m / 8)));
      blank = true;
    }

    function clear() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
    }

    // World position of string sd at s, projected into pr
    function point(sd, s, st) {
      path.at(s, C);
      var t = st.t;
      var lo = st.loose(s);
      var r = st.radius(s) * (1 + 0.2 * lo * Math.sin(s * 0.0033 + t * 0.0005));
      // The whole bundle rolls as it moves, so the twist travels along it
      var ang = sd.ang + s * TWIST + st.spin + lo * 0.55 * Math.sin(s * sd.f2 + sd.p2 + t * sd.w1);
      var rad = sd.rad * (1 + 0.24 * lo * Math.sin(s * sd.f1 + sd.p1 + t * sd.w1 * 1.3));
      var hz = st.roll > 0.001 ? 1 - smoothstep(0, st.headL, st.s1 - s) : 0;
      if (hz > 0) {
        ang += hz * st.roll * (s - st.s1) * st.kh;   // the loose end fans out a little
        rad *= 1 + 1.3 * hz * (1 - hz) * st.roll + 0.5 * hz * hz * st.roll;
      }
      var ox = Math.cos(ang) * rad * r, oy = Math.sin(ang) * rad * r;
      wx = C.x + ox * C.ax + oy * C.bx;
      wy = C.y + ox * C.ay + oy * C.by;
      cam.project(wx, wy, C.z + ox * C.az + oy * C.bz, pr);
    }

    function softAt(sf, x) {
      return sf.k * clamp(Math.min(x - (sf.x0 - sf.f), sf.x1 + sf.f - x) / sf.f);
    }

    function bucket(lw, a, m) {
      var lq = Math.max(2, Math.round(lw * 8));
      var aq = Math.round(Math.min(1, a) * 24);
      if (aq <= 0) return null;
      var key = lq * 1000 + aq * 10 + m;
      var b = B[key];
      if (!b) { b = B[key] = { p: new Path2D(), lw: lq / 8, a: aq / 24, m: m }; keys.push(key); }
      return b;
    }
    function add(b) {
      if (!b) return;
      b.p.moveTo(XS[0], YS[0]);
      for (var i = 1; i < cn; i++) b.p.lineTo(XS[i], YS[i]);
    }

    // Style a run of points by its middle, and file it with its look-alikes
    function flush(sd, idx, st, s, d, x, ex, ey) {
      if (cn < 2) return;
      var dm = (cD + d) / 2;
      var k = G.F / dm;
      var lw = sd.lw * k;
      var al = sd.a * st.alpha * st.alphaAt((cS + s) / 2) * (1 - smoothstep(G.fog0, G.fog1, dm));
      if (lw < 0.45) { al *= lw / 0.45; lw = 0.45; }
      if (lw > 7) lw = 7;
      if (al < 0.01) return;
      var m = Math.round(clamp(st.mixAt((cWX + ex) / 2, (cWY + ey) / 2)) * 8);
      var soft = st.soft ? softAt(st.soft, (cX + x) / 2) : 0;
      add(bucket(lw, al * (1 - 0.9 * soft), m));
      if (soft > 0.01) {
        for (var q = 0; q < SOFT.length; q++) {
          if ((idx + q) % 2) continue;
          add(bucket(lw + SOFT[q].w * Math.min(k, 2), al * SOFT[q].a * soft, m));
        }
      }
    }

    function walk(sd, idx, a, b, st) {
      var s = a;
      var brk = st.breakAfter(a);
      var ld = 0, lx = 0, lwx = 0, lwy = 0;
      cn = 0;
      for (var guard = 0; guard < 8000; guard++) {
        point(sd, s, st);
        if (pr.d <= NEAR) {
          flush(sd, idx, st, s, ld, lx, lwx, lwy);
          cn = 0;
        } else {
          if (cn === 0) { cS = s; cD = pr.d; cX = pr.x; cWX = wx; cWY = wy; cLen = 0; }
          else cLen += Math.abs(pr.x - XS[cn - 1]) + Math.abs(pr.y - YS[cn - 1]);
          XS[cn] = pr.x; YS[cn] = pr.y; cn++;
          ld = pr.d; lx = pr.x; lwx = wx; lwy = wy;
          if (cn > 1 && (cLen >= CHUNK || s >= brk || cn >= 4096)) {
            flush(sd, idx, st, s, pr.d, pr.x, wx, wy);
            XS[0] = pr.x; YS[0] = pr.y; cn = 1;
            cS = s; cD = pr.d; cX = pr.x; cWX = wx; cWY = wy; cLen = 0;
          }
        }
        if (s >= brk) brk = st.breakAfter(s);
        if (s >= b) break;
        var dd = Math.max(pr.d, NEAR);
        var ds = clamp(STEP * dd / G.F, 1.2, 600);
        if (st.s1 - s < st.headL * 1.2) ds = Math.min(ds, 3 * dd / G.F + 0.5);
        ds = Math.min(ds, path.maxStep(s));
        var ns = Math.min(b, s + ds);
        if (ns > brk) ns = brk;
        s = ns;
      }
      flush(sd, idx, st, s, ld, lx, lwx, lwy);
      cn = 0;
    }

    // The stretch of rope near enough the screen to be worth drawing
    function visible(st) {
      var m = 160, sa = -1, sb = -1, s = st.s0, prev = st.s0, ds = 0;
      for (var guard = 0; guard < 4000; guard++) {
        path.at(s, C);
        cam.project(C.x, C.y, C.z, pr);
        if (pr.d > NEAR && pr.x > -m && pr.x < G.w + m && pr.y > -m && pr.y < G.h + m) {
          if (sa < 0) sa = prev;
          sb = s;
        }
        if (s >= st.s1) break;
        ds = Math.min(clamp(24 * Math.max(pr.d, NEAR) / G.F, 3, 900), path.maxStep(s) * 4);
        prev = s;
        s = Math.min(st.s1, s + ds);
      }
      return sa < 0 ? null : [sa, Math.min(st.s1, sb + ds + 1)];
    }

    function draw(st) {
      if (!G) return;
      var range = st.alpha > 0.003 && st.s1 - st.s0 > 1 ? visible(st) : null;
      if (!range) {
        if (!blank) { clear(); blank = true; }
        return;
      }
      clear();
      blank = false;
      ctx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
      B = {}; keys = [];
      for (var i = 0; i < N; i++) {
        var sd = strands[i];
        var end = Math.min(range[1], st.s1 - sd.e * st.stagger);
        var start = Math.max(range[0], st.s0);
        if (end - start > 0.5) walk(sd, i, start, end, st);
      }
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';
      for (var j = 0; j < keys.length; j++) {
        var b = B[keys[j]];
        ctx.globalAlpha = b.a;
        ctx.lineWidth = b.lw;
        ctx.strokeStyle = COL[b.m];
        ctx.stroke(b.p);
      }
      ctx.globalAlpha = 1;
    }

    return { configure: configure, draw: draw };
  }

  /* ---------------------------------------------------------------------
     Chapter backgrounds — each one assembles from small square particles
     that fly in from the top right and the bottom left, and scatters back
     the way it came at the end. Cells nearest the rope land first and
     leave first. Drawn flat: the journey only shows once it faces you.
     --------------------------------------------------------------------- */
  function createCells(cv) {
    var ctx = cv.getContext('2d');
    var G = null;
    var list = [];
    var lastKey = '';
    var FLY_A = [0.28, 0.5, 0.78, 1];      // opacity in flight
    var FLY_W = [0.5, 0.32, 0.16, 0.04];   // share of white in flight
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
      var top = -g.ph / 2;
      list = g.panels.map(function (p) {
        var cols = Math.max(6, Math.round(p.w / g.cs));
        var rows = Math.max(6, Math.round(g.ph / g.cs));
        var cw = p.w / cols, ch = g.ph / rows;
        var n = cols * rows;
        var D = new Float32Array(n), OX = new Float32Array(n), OY = new Float32Array(n), SW = new Float32Array(n);
        for (var r = 0; r < rows; r++) {
          var cy = top + (r + 0.5) * ch;
          var dy = Math.abs(cy) / (g.ph / 2);
          for (var c = 0; c < cols; c++) {
            var i = r * cols + c;
            D[i] = rnd() * g.J + dy * g.Yk;
            // Top half mostly from the top right, bottom half from the bottom
            // left. Short flights, so the particles stay near the chapter.
            var fromTop = (cy < 0) !== (rnd() < 0.12);
            var r1 = (0.05 + rnd() * 0.22) * g.w;
            var r2 = (0.08 + rnd() * 0.34) * g.h;
            OX[i] = fromTop ? r1 : -r1;
            OY[i] = fromTop ? -r2 : r2;
            SW[i] = (rnd() - 0.5) * 0.4;   // how far the path bows sideways
          }
        }
        return {
          x: p.x, w: p.w, cols: cols, rows: rows, cw: cw, ch: ch,
          D: D, OX: OX, OY: OY, SW: SW,
          fill: css(p.tone),
          fly: FLY_W.map(function (m) { return css(mix(p.tone, WHITE, m)); })
        };
      });
    }

    // st: k, ox, oy (screen = o + world * k), inAt(x), outAt(x), key, off
    function draw(st) {
      if (!G) return;
      if (st.key === lastKey) return;   // nothing has moved
      lastKey = st.key;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (st.off) return;
      var k = st.k, dpr = G.dpr;
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * st.ox, dpr * st.oy);
      var lo = -st.ox / k - 0.3 * G.w, hi = (G.w - st.ox) / k + 0.3 * G.w;
      var full = G.full, L = G.L, top = -G.ph / 2, pad = 1 / k;

      for (var pi = 0; pi < list.length; pi++) {
        var P = list[pi];
        if (P.x + P.w < lo || P.x > hi) continue;
        var xl = P.x + P.cw / 2, xr = P.x + P.w - P.cw / 2;
        if (st.outAt(xr) >= full + L) continue;                       // all gone
        ctx.globalAlpha = 1;
        ctx.fillStyle = P.fill;
        if (Math.min(st.inAt(xl), st.inAt(xr)) >= full && st.outAt(xl) <= 0) {
          ctx.fillRect(P.x, top, P.w + pad, G.ph);                    // all in
          continue;
        }
        var solid = new Path2D();
        var fly = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
        for (var c = 0; c < P.cols; c++) {
          var x0 = P.x + c * P.cw;
          if (x0 + P.cw < lo || x0 > hi) continue;
          var xc = x0 + P.cw / 2;
          var bi = st.inAt(xc), bo = st.outAt(xc);
          if (bi <= 0 || bo >= full + L) continue;
          if (bi >= full && bo <= 0) { solid.rect(x0, top, P.cw + pad, G.ph); continue; }
          for (var r = 0; r < P.rows; r++) {
            var i = r * P.cols + c;
            var d = P.D[i];
            var p = Math.min((bi - d) / L, 1 - (bo - d) / L);
            if (p <= 0) continue;
            var y0 = top + r * P.ch;
            if (p >= 1) { solid.rect(x0, y0, P.cw + pad, P.ch + pad); continue; }
            var inv = (1 - p) * (1 - p) * (1 - p);
            var e = 1 - inv;
            var sw = Math.sin(Math.PI * e) * P.SW[i];
            var size = P.cw * (0.16 + 0.84 * e * e);
            var cx = xc + P.OX[i] * inv - P.OY[i] * sw;
            var cy = y0 + P.ch / 2 + P.OY[i] * inv + P.OX[i] * sw;
            fly[Math.min(3, (e * 4) | 0)].rect(cx - size / 2, cy - size / 2, size, size);
          }
        }
        ctx.fill(solid);
        for (var b = 0; b < 4; b++) {
          ctx.globalAlpha = FLY_A[b];
          ctx.fillStyle = P.fly[b];
          ctx.fill(fly[b]);
        }
      }
      ctx.globalAlpha = 1;
    }

    return { configure: configure, draw: draw };
  }

  /* ---------------------------------------------------------------------
     01–03 · Story — one camera, one shot
     A. The name turns to the tagline on the invisible cuboid.
     B. The rope comes in from the back left down the cuboid's hollow
        middle, behind the words; the camera eases back a little.
     C. The camera swings round to meet the rope head on; the words slide
        off to the left and fade.
     D. The rope turns right and the camera pulls back with it, square to
        the journey, whose first screen assembles at once.
     E. The camera follows the rope through the journey; each chapter
        assembles at the right of the screen as the rope draws it in.
     F. At the last chapter the rope turns up its edge and out of frame.
     G. The rope's tail follows it out, and the chapters scatter.
     --------------------------------------------------------------------- */
  (function story() {
    var section = document.querySelector('[data-story]');
    if (!section || !motion) return;

    var stage = section.querySelector('[data-stage]');
    var view = section.querySelector('[data-view]');
    var hero = section.querySelector('[data-hero]');
    var cuboid = section.querySelector('[data-cuboid]');
    var front = section.querySelector('[data-face="front"]');
    var bottom = section.querySelector('[data-face="bottom"]');
    var nameText = front.querySelector('[data-face-text]');
    var tagText = bottom.querySelector('[data-face-text]');
    var nameSpan = nameText.querySelector('[data-fit]');
    var tagLines = slice(tagText.querySelectorAll('[data-fit]'));
    var plane = section.querySelector('[data-plane]');
    var panels = slice(section.querySelectorAll('[data-panel]'));
    var cam = createCamera();
    var path = createPath();
    var rope = createRope(section.querySelector('[data-rope]'));
    var cells = createCells(section.querySelector('[data-cells]'));
    var LIGHT = [229, 230, 225];
    var INK = [12, 12, 12];

    var W = 0, H = 0;
    var M = {};
    var inView = true;
    var ts = null, tsT = 0;          // scroll inside the section, eased
    var headS = null;                // scroll -> how far along the route the head is
    var prevHead = null, headVel = 0, spin = 0, roll = 0.4;
    var breaks = [];
    var HP = {}, Q = {};
    var pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, d: 1 };

    // Fit both lines to the face; the cuboid is as deep as a face is tall,
    // so the second face arrives at the size the first one left at.
    function fitHero() {
      var faceW = cuboid.offsetWidth;
      nameText.style.fontSize = '100px';
      var nameSize = 100 * faceW * 0.92 / nameSpan.offsetWidth;
      nameText.style.fontSize = nameSize.toFixed(2) + 'px';
      tagText.style.fontSize = '100px';
      var widest = 0;
      tagLines.forEach(function (l) { widest = Math.max(widest, l.offsetWidth); });
      var tagSize = 100 * faceW * 0.9 / widest;
      tagText.style.fontSize = tagSize.toFixed(2) + 'px';
      var ch = Math.max(nameSize * 0.86, tagSize * 2.25);
      hero.style.setProperty('--ch', ch.toFixed(2) + 'px');
      return { cw: faceW, ch: ch };
    }

    function toneOf(el) {
      var m = /#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(getComputedStyle(el).getPropertyValue('--tone'));
      return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [160, 160, 160];
    }

    function mkPose(x, y, z, yaw, pitch, d) { return { x: x, y: y, z: z, yaw: yaw, pitch: pitch, d: d }; }
    function mixPose(a, b, e) {
      pose.x = lerp(a.x, b.x, e); pose.y = lerp(a.y, b.y, e); pose.z = lerp(a.z, b.z, e);
      pose.yaw = lerp(a.yaw, b.yaw, e); pose.pitch = lerp(a.pitch, b.pitch, e); pose.d = lerp(a.d, b.d, e);
      return pose;
    }

    // Aim the opening shot so the face you see sits in the middle
    function centreHero(cw, ch, yaw, pitch, F) {
      var ax = -ch / 2, ay = 0, az = 0;
      for (var it = 0; it < 16; it++) {
        cam.set(ax, ay, az, yaw, pitch, F);
        var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (var c = 0; c < 4; c++) {
          cam.project(-ch / 2, (c & 1 ? 1 : -1) * ch / 2, (c & 2 ? 1 : -1) * cw / 2, Q);
          x0 = Math.min(x0, Q.x); x1 = Math.max(x1, Q.x);
          y0 = Math.min(y0, Q.y); y1 = Math.max(y1, Q.y);
        }
        var dx = (x0 + x1) / 2 - W / 2, dy = (y0 + y1) / 2 - H / 2;
        ax += dx * cam.rx + dy * cam.ux;
        ay += dx * cam.ry + dy * cam.uy;
        az += dx * cam.rz + dy * cam.uz;
      }
      return { x: ax, y: ay, z: az };
    }

    // Where along the cuboid's axis the head is just off the left edge
    function entryZ(P0, margin) {
      var lo = path.g.Z0, hi = 0;
      cam.set(P0.x, P0.y, P0.z, P0.yaw, P0.pitch, P0.d);
      for (var it = 0; it < 40; it++) {
        var mid = (lo + hi) / 2;
        cam.project(0, 0, mid, Q);
        if (Q.d > 1 && Q.x > -margin) hi = mid; else lo = mid;
      }
      return lo;
    }

    // Scroll at which the head reaches s
    function scrollAtHead(s) {
      var lo = M.k0, hi = M.k4 + 60 * H;
      for (var it = 0; it < 50; it++) {
        var mid = (lo + hi) / 2;
        if (headS(mid) < s) lo = mid; else hi = mid;
      }
      return hi;
    }

    function breakAfter(s) {
      for (var i = 0; i < breaks.length; i++) if (breaks[i] > s + 1e-6) return breaks[i];
      return Infinity;
    }

    var sectionTop = function () { return section.getBoundingClientRect().top + window.scrollY; };
    anchors.top = function () { return 0; };
    anchors.journey = function () { return sectionTop() + M.g1; };

    function measure() {
      W = stage.clientWidth;
      H = stage.clientHeight;
      var mobile = W <= 760;
      var dims = fitHero();
      var cw = dims.cw, ch = dims.ch;
      var F = 1.25 * cw;               // the old cuboid's perspective
      M.F = F;
      cam.F = F; cam.W = W; cam.H = H;
      view.style.perspective = F.toFixed(1) + 'px';
      M.cw = cw; M.ch = ch;

      /* The world: the cuboid's centre is the origin and its long axis runs
         along z. The rope comes down that axis from far behind, meets the
         camera head on at Zh, then turns right into the journey's plane. */
      M.Zh = 0.85 * cw;
      M.R1 = clamp(0.2 * W, 120, 320);
      M.Zp = M.Zh + M.R1;
      M.xJ = M.R1;                     // the first chapter starts where the rope runs straight
      M.pw = panels[0].offsetWidth;
      M.panelX = panels.map(function (p) { return M.xJ + p.offsetLeft; });
      M.x5 = M.panelX[panels.length - 1] + M.pw;
      M.rHero = clamp(0.0105 * H, 6, 11);              // bundle radius through the cuboid
      M.rLine = mobile ? 1.2 : clamp(0.0016 * H, 1.2, 1.8);  // ...and along the journey
      M.R2 = clamp(0.05 * H, 28, 52);
      var xRise = M.x5 + M.rLine + 4;                  // runs up just outside the last chapter
      path.build({ Z0: -6.5 * cw, Zt0: M.Zh, R1: M.R1, Zp: M.Zp, R2: M.R2, xE2: xRise - M.R2 });
      breaks = [path.sA1, path.sS2, path.sAtX(M.x5), path.sA2, path.sS3].sort(function (a, b) { return a - b; });

      // Particles: flight, scatter, and lag away from the rope
      var a = mobile ? 0.4 : 1;
      M.L = 0.42 * a * M.pw; M.J = 0.3 * a * M.pw; M.Yk = 0.22 * a * M.pw;
      M.full = M.L + M.J + M.Yk;
      M.groupEnd = M.xJ + W;           // everything on the journey's first screen forms together

      // Camera poses
      var yaw0 = 56 * RAD, pitch0 = (mobile ? 3 : 4) * RAD;
      var aim = centreHero(cw, ch, yaw0, pitch0, F);
      M.P0 = mkPose(aim.x, aim.y, aim.z, yaw0, pitch0, F);
      M.P1 = mkPose(aim.x, aim.y, aim.z, yaw0, pitch0, F * (mobile ? 1.12 : 1.2));
      M.P2 = mkPose(0, 0, M.Zh, 12 * RAD, 10 * RAD, 0.22 * F);
      M.P2b = mkPose(0, 0, M.Zh, 12 * RAD, 10 * RAD, 0.2 * F);
      M.cam0 = M.xJ + W / 2;           // journey: the first chapter's edge on the screen's edge
      M.lead = (mobile ? 0.62 : 0.38) * W;   // the head, right of the middle
      M.camEnd = M.x5 + W / 2 - W * (mobile ? 0.93 : 0.62);   // the last chapter's edge stops here
      M.v = 1.1;                       // world px per px of scroll along the journey

      // Scroll map, in px of scroll inside the section
      M.rot0 = 0.06 * H; M.rot1 = 0.9 * H;       // A
      M.k0 = 0.84 * H;                           // B: the rope starts in
      M.k1 = M.k0 + 1.1 * H;                     // C: the camera starts round
      M.k2 = M.k1 + 0.95 * H;                    // head on
      M.k3 = M.k2 + 0.3 * H;                     // D: the turn
      M.k4 = M.k3 + 1.3 * H;                     // E: the journey
      M.g0 = M.k3 + 0.7 * (M.k4 - M.k3);         // the first screen of chapters forms
      M.g1 = M.k4 + 0.15 * H;

      // The head is still short of its place when the journey starts, so the
      // camera holds still until the first screen has formed
      M.hold = (M.g1 - M.k4 + 0.2 * H) * M.v;
      var z0 = path.g.Z0;
      var hs4 = path.sAtX(M.cam0 + M.lead - M.hold);
      headS = monotone(
        [M.k0, M.k1, M.k2, M.k3, M.k4, M.k4 + H],
        [entryZ(M.P0, 0.04 * W + 30) - z0, cw / 2 - z0, M.Zh - 0.05 * cw - z0, path.sA1, hs4, hs4 + M.v * H]
      );

      // F, G: out the top, then the tail follows
      M.r0 = Math.max(
        scrollAtHead(path.sS3 + 0.7 * H),                          // the head is well out of frame
        scrollAtHead(path.sAtX(M.camEnd + M.lead + 0.12 * W))      // and the camera has stopped
      );
      M.r1 = M.r0 + 1.0 * H;
      M.tail0 = path.sAtX(M.camEnd - W / 2 - 80);
      M.tail1 = Math.max(path.sS3 + 0.62 * H, path.sAtX(M.x5) + M.full + M.L + 20);   // gone, and the chapters with it
      // The section lets go while the last particles leave, so the case
      // studies arrive under them instead of after a blank screen
      M.end = M.r0 + 0.8 * (M.r1 - M.r0);
      section.style.height = Math.round(M.end + H) + 'px';

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      M.headL = clamp(0.1 * W, 90, 170);
      rope.configure({
        w: W, h: H, dpr: dpr, F: F,
        fog0: 2.4 * F, fog1: 5.2 * F,
        light: LIGHT, ink: INK
      }, cam, path);
      cells.configure({
        w: W, h: H, ph: H, dpr: dpr,
        cs: mobile ? 10 : clamp(M.pw / 38, 10, 15),
        L: M.L, J: M.J, Yk: M.Yk,
        panels: panels.map(function (p, i) { return { x: M.panelX[i], w: M.pw, tone: toneOf(p) }; })
      });
      prevHead = null;
    }

    // The camera at scroll t, with the head at hp
    function poseAt(t, hs, hp) {
      if (t <= M.k0) return mixPose(M.P0, M.P0, 0);
      if (t <= M.k1) return mixPose(M.P0, M.P1, easeInOut((t - M.k0) / (M.k1 - M.k0)));
      if (t <= M.k2) return mixPose(M.P1, M.P2, easeInOut((t - M.k1) / (M.k2 - M.k1)));
      if (t <= M.k3) return mixPose(M.P2, M.P2b, smoothstep(M.k2, M.k3, t));
      if (t <= M.k4) {
        // Pull back from the head and square up to the journey. Halfway,
        // the aim hands over to a spot that keeps the first chapter's edge
        // on the screen's left edge, so you never see it inside the frame.
        var u = (t - M.k3) / (M.k4 - M.k3);
        var e = easeInOut(u), ea = smoothstep(0, 0.55, u), w = smoothstep(0.15, 0.7, u);
        pose.d = lerp(M.P2b.d, M.F, e);
        pose.yaw = lerp(M.P2b.yaw, 0, ea);
        pose.pitch = lerp(M.P2b.pitch, 0, ea);
        pose.x = lerp(hp.x, M.xJ + (W / 2) * pose.d / M.F, w);
        pose.y = lerp(hp.y, 0, w);
        pose.z = lerp(hp.z, M.Zp, w);
        return pose;
      }
      pose.yaw = 0; pose.pitch = 0; pose.d = M.F; pose.y = 0; pose.z = M.Zp;
      var x = M.cam0 + ramp(path.xAt(hs) - M.lead - M.cam0, 0.15 * W);
      pose.x = smin(x, M.camEnd, 0.25 * W);
      return pose;
    }

    modules.push({
      measure: measure,
      read: function () {
        var r = section.getBoundingClientRect();
        inView = r.bottom > 0 && r.top < vh;
        tsT = clamp(-r.top, 0, M.r1);
      },
      write: function (now) {
        if (!inView) return;
        if (ts === null) ts = tsT;
        ts = approach(ts, tsT, 0.14, 0.05);
        var t = ts;

        /* Rope head and tail */
        var hs = headS(t);
        path.at(hs, HP);
        var ru = clamp((t - M.r0) / (M.r1 - M.r0));
        var tail = t <= M.r0 ? -1e9 : lerp(M.tail0, M.tail1, ru * ru * (2 - ru));   // eases in, leaves at speed
        if (prevHead === null) prevHead = hs;
        headVel = lerp(headVel, (hs - prevHead) / dtScale, 0.2);
        prevHead = hs;
        roll = approach(roll, 0.3 + Math.min(Math.abs(headVel) * 0.06, 0.7), 0.08);
        spin = (spin + 0.004 * dtScale + headVel * 0.0012 * dtScale) % TAU;

        /* Camera */
        var p = poseAt(t, hs, HP);
        cam.set(p.x, p.y, p.z, p.yaw, p.pitch, p.d);
        var square = Math.abs(p.yaw) < 1e-4 && Math.abs(p.pitch) < 1e-4;

        /* The words: the name tips away and the tagline rolls up; then
           they slide off to the left as the camera swings round */
        var angle = 90 * easeInOut(clamp((t - M.rot0) / (M.rot1 - M.rot0)));
        var co = Math.cos(angle * RAD), si = Math.sin(angle * RAD);
        var away = smoothstep(M.k1 + 0.05 * H, M.k1 + 0.55 * H, t);
        var nameO = smoothstep(0.12, 0.72, co);
        var tagO = smoothstep(0.12, 0.72, si) * (1 - away);
        var heroOn = nameO > 0.002 || tagO > 0.002;
        setStyle(hero, 'visibility', heroOn ? 'visible' : 'hidden');
        if (heroOn) {
          setStyle(hero, 'transform', cam.css());
          setVar(cuboid, '--rx', angle.toFixed(3) + 'deg');
          setStyle(nameText, 'opacity', nameO.toFixed(3));
          setStyle(tagText, 'opacity', tagO.toFixed(3));
          setStyle(nameText, 'filter', blurValue((1 - co) * 7));
          setStyle(tagText, 'filter', blurValue((1 - si) * 7 + away * 8));
        }

        /* Behind the words the rope goes out of focus */
        var soft = null;
        if (tagO > 0.01) {
          cam.project(-M.ch / 2, 0, -M.cw / 2, Q); var xa = Q.x;
          cam.project(-M.ch / 2, 0, M.cw / 2, Q); var xb = Q.x;
          var x0 = Math.min(xa, xb), x1 = Math.max(xa, xb);
          soft = { x0: x0 + 0.03 * (x1 - x0), x1: x1 - 0.03 * (x1 - x0), f: 0.1 * (x1 - x0), k: tagO };
        }

        /* Chapters: the first screen forms at once, the rest as the rope
           draws them in at the right; all scatter after the rope's tail */
        var gp = easeInOut(clamp((t - M.g0) / (M.g1 - M.g0)));
        var headX = path.xAt(hs);
        var inAt = function (x) { return x < M.groupEnd ? gp * (1.25 * M.full + 2) : headX - x; };   // overshoots, so the words land too
        var outAt = function (x) { return tail - path.sAtX(x); };
        var formed = square && (gp > 0 || t > M.k4);
        var k = square ? M.F / (cam.cz - M.Zp) : 1;
        var ox = W / 2 - cam.cx * k, oy = H / 2 - cam.cy * k;

        setStyle(plane, 'visibility', formed ? 'visible' : 'hidden');
        if (formed) {
          setStyle(plane, 'transform', 'translate3d(' + (ox + M.xJ * k).toFixed(2) + 'px,' + (oy - (H / 2) * k).toFixed(2) + 'px,0) scale(' + k.toFixed(5) + ')');
          panels.forEach(function (el, i) {
            var qi = clamp((inAt(M.panelX[i] + 0.35 * M.pw) - 0.85 * M.full) / (0.3 * M.full));
            var qo = 1 - clamp(outAt(M.panelX[i] + 0.3 * M.pw) / (0.35 * M.full));
            setVar(el, '--q', Math.min(qi, qo).toFixed(3));
          });
        }
        cells.draw({
          off: !formed,
          k: k, ox: ox, oy: oy, inAt: inAt, outAt: outAt,
          key: formed ? [k.toFixed(4), ox.toFixed(1), oy.toFixed(1), gp.toFixed(4), hs.toFixed(1), tail.toFixed(1)].join('|') : 'off'
        });

        /* The rope */
        var fu = smoothstep(M.k3 + 0.05 * (M.k4 - M.k3), M.k3 + 0.65 * (M.k4 - M.k3), t);   // its way in fades once it has turned
        var sFade = fu > 0 ? lerp(path.sA1 - 1.5 * M.cw, path.sS2 - 0.35 * W, fu) : -1e9;
        var fadeLen = 0.3 * W;
        var taper0 = path.sA1 - 0.2 * W, taper1 = path.sS2;
        rope.draw({
          s0: Math.max(0, tail, sFade), s1: hs,
          t: now, alpha: 1,
          radius: function (s) { return lerp(M.rHero, M.rLine, smoothstep(taper0, taper1, s)); },
          loose: function (s) { return 1 - smoothstep(taper0, taper1, s); },
          alphaAt: function (s) { return clamp((s - sFade) / fadeLen); },
          mixAt: function (x, y) {
            if (!formed || x < M.xJ || x > M.x5 || y < -H / 2 || y > H / 2) return 0;
            return clamp((inAt(x) - 0.6 * M.full) / (0.4 * M.full)) * (1 - clamp(outAt(x) / (0.5 * M.full)));
          },
          soft: soft,
          roll: roll, spin: spin, headL: M.headL, kh: TAU / (M.headL * 2.6),
          stagger: clamp(0.02 * W, 14, 30),
          breakAfter: breakAfter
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
          setStyle(card, 'opacity', (1 - 0.7 * d).toFixed(3));
          setStyle(card, 'transform', 'scale(' + (1 - 0.05 * d).toFixed(4) + ')');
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
