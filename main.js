/* Maná · HTML primero; esto solo lo enriquece. Sin dependencias. */
(function () {
  "use strict";

  var PER = 40, LAST = 200;                    // posiciones entre etapa y etapa; hay más imágenes donde hay más movimiento
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function safe(fn, name) { try { fn(); } catch (e) { if (window.console) console.warn("Maná:", name, e); } }

  /* ---------- fotogramas ----------
     Se descargan una vez y se dejan ya decodificados los de las etapas vecinas,
     para que al tocar un paso no haya que decodificar nada en plena animación. */
  var SIZE = window.innerWidth < 821 ? 480 : 640;
  var blobs = [], bmps = [], busy = [], watchers = [], lo = 0, hi = PER, started = false;
  function exists(n) { var k = n % PER; return n % 2 === 0 || (k >= 8 && k <= 32); }
  function decode(n) {
    if (!blobs[n] || bmps[n] || busy[n] || !window.createImageBitmap) return;
    busy[n] = 1;
    createImageBitmap(blobs[n], { resizeWidth: SIZE, resizeHeight: SIZE, resizeQuality: "high" })
      .catch(function () { return createImageBitmap(blobs[n]); })
      .then(function (b) {
        busy[n] = 0;
        if (n < lo || n > hi) { if (b.close) b.close(); return; }
        bmps[n] = b;
        watchers.forEach(function (w) { w(n); });
      }, function () { busy[n] = 0; });
  }
  function keep(from, to) {
    lo = Math.max(0, Math.min(from, to)); hi = Math.min(LAST, Math.max(from, to));
    for (var n = 0; n <= LAST; n++) {
      if (n >= lo && n <= hi) decode(n);
      else if (bmps[n]) { if (bmps[n].close) bmps[n].close(); bmps[n] = null; }
    }
  }
  function loadFrames() {
    if (started || !window.fetch) return;
    started = true;
    var order = [], seen = {}, next = 0;
    function add(n) { if (!seen[n] && exists(n)) { seen[n] = 1; order.push(n); } }
    for (var s = 0; s <= LAST; s += PER) add(s);
    for (s = 0; s < LAST; s += PER) [8, 4, 2, 1].forEach(function (step) { for (var i = s; i <= s + PER; i += step) add(i); });
    function one() {
      if (next >= order.length) return;
      var n = order[next++];
      fetch("assets/cafe/c" + pad(n) + ".webp").then(function (r) { if (!r.ok) throw 0; return r.blob(); })
        .then(function (b) { blobs[n] = b; if (n >= lo && n <= hi) decode(n); }).catch(function () {}).then(one);
    }
    for (var k = 0; k < 10; k++) one();
  }
  function pad(n) { return ("00" + n).slice(-3); }

  /* Las imágenes traen dibujado un arranque y un freno muy largos (6u⁵−15u⁴+10u³).
     Aquí se deshace esa curva para que el movimiento responda al instante. */
  function unease(v) {
    var a = 0, b = 1, u = .5;
    for (var i = 0; i < 16; i++) { u = (a + b) / 2; if (u * u * u * (u * (u * 6 - 15) + 10) < v) a = u; else b = u; }
    return u;
  }
  function place(m) {                           // m: 0 a 5, en etapas
    var i = Math.min(4, Math.floor(m)), v = m - i;
    return (i + (v <= 0 ? 0 : v >= 1 ? 1 : unease(v))) * PER;
  }

  /* ---------- lienzo: mezcla los dos fotogramas más cercanos ya listos ---------- */
  function Film(canvas) {
    var ctx = canvas.getContext("2d"), self = this, raf = 0;
    canvas.width = canvas.height = SIZE;
    this.m = 0;
    this.draw = function () {
      var p = place(Math.max(0, Math.min(5, self.m))), a = Math.floor(p), b = Math.ceil(p);
      while (a >= 0 && !bmps[a]) a--;
      while (b <= LAST && !bmps[b]) b++;
      if (a < 0) a = b;
      if (b > LAST) b = a;
      if (!bmps[a]) return false;
      var t = a === b ? 0 : (p - a) / (b - a);
      ctx.globalCompositeOperation = "copy";
      ctx.globalAlpha = 1 - t;
      ctx.drawImage(bmps[a], 0, 0, SIZE, SIZE);
      if (t > 0) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = t;
        ctx.drawImage(bmps[b], 0, 0, SIZE, SIZE);
      }
      return true;
    };
    watchers.push(function (n) { if (!raf && Math.abs(n - place(self.m)) < PER) self.draw(); });
    this.stop = function () { cancelAnimationFrame(raf); raf = 0; };
    this.to = function (target, onMove, onEnd) {
      self.stop();
      var from = self.m, dist = Math.abs(target - from), t0 = 0;
      if (!dist) { onEnd(); return; }
      var ms = dist <= 1 ? Math.max(220, 720 * dist) : 720 * Math.pow(dist, .5);
      function step(now) {
        if (!t0) t0 = now - 16;
        var k = Math.min(1, (now - t0) / ms), q = 1 - k;
        // arranca enseguida y se asienta suave
        self.m = from + (target - from) * (.4 * k * k * (3 - 2 * k) + .6 * (1 - q * q * q));
        self.draw();
        onMove(self.m);
        if (k < 1) raf = requestAnimationFrame(step);
        else { raf = 0; self.m = target; onEnd(); }
      }
      raf = requestAnimationFrame(step);
    };
  }

  /* ---------- el café en seis etapas ---------- */
  var FIELD = [[241, 201, 189], [244, 221, 192], [214, 224, 190], [233, 193, 144], [219, 185, 158], [242, 201, 203]];
  function fieldAt(m) {
    var s = Math.max(0, Math.min(5, m)), i = Math.min(4, Math.floor(s)), t = s - i;
    return "rgb(" + FIELD[i].map(function (c, k) { return Math.round(c + (FIELD[i + 1][k] - c) * t); }).join(",") + ")";
  }

  function initCafe() {
    var root = $("[data-cafe]"), obj = $("[data-obj]", root), canvas = $("canvas", obj);
    var stills = $$("[data-still]", obj), panels = $$("[data-panel]", root), gos = $$("[data-go]", root);
    var next = $("[data-next]", root);
    var names = ["la fruta", "la semilla", "el grano verde", "el tostado", "el molido", "tu taza"];
    var film = new Film(canvas), stage = 0, moving = false;

    function fetchStill(i) {
      var im = stills[i];
      if (im && im.dataset.src) { im.src = im.dataset.src; im.removeAttribute("data-src"); }
    }
    // Al parar, la imagen grande reemplaza al fotograma.
    function settle() {
      moving = false;
      var here = stage, im = stills[here];
      fetchStill(here); fetchStill(here + 1);
      keep((here - 1) * PER, (here + 1) * PER);
      function show() {
        if (moving || stage !== here) return;
        stills.forEach(function (s, k) { s.classList.toggle("is-on", k === here); });
        obj.classList.add("is-still");
      }
      if (im.decode) im.decode().then(show, function () {}); else if (im.complete) show(); else im.onload = show;
    }
    function wake() {
      moving = true;
      // Si aún no hay fotogramas, la imagen fija se queda hasta que llegue el primero.
      if (film.draw()) obj.classList.remove("is-still");
    }
    function tint(m) {
      root.style.backgroundColor = fieldAt(m);
      if (moving && obj.classList.contains("is-still") && film.draw()) obj.classList.remove("is-still");
    }
    function mark(i) {
      stage = i;
      panels.forEach(function (p, k) { p.classList.toggle("is-on", k === i); });
      gos.forEach(function (g, k) { if (k === i) g.setAttribute("aria-current", "step"); else g.removeAttribute("aria-current"); });
      next.textContent = i < 5 ? "Siguiente: " + names[i + 1] : "Ver otra vez";
    }
    function go(i) {
      if (i === stage && !moving) return;
      fetchStill(i);
      keep(Math.min(i, Math.floor(film.m)) * PER, Math.max(i, Math.ceil(film.m)) * PER);
      mark(i);
      wake();
      film.to(i, tint, settle);
    }

    gos.forEach(function (g, i) { g.addEventListener("click", function () { go(i); }); });
    next.addEventListener("click", function () { go(stage < 5 ? stage + 1 : 0); });
    /* arrastrar la imagen también mueve el cambio */
    var drag = null;
    obj.addEventListener("pointerdown", function (e) {
      if (!e.button) drag = { x: e.clientX, m: film.m, on: false, t: performance.now() };
    });
    window.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (!drag.on) {
        if (Math.abs(dx) < 8) return;
        drag.on = true; drag.x += dx > 0 ? 8 : -8; drag.m = film.m; dx = e.clientX - drag.x;
        keep(0, LAST);
        film.stop(); wake(); obj.classList.add("is-drag");
        try { obj.setPointerCapture(e.pointerId); } catch (err) {}
      }
      film.m = Math.max(0, Math.min(5, drag.m - dx / (obj.clientWidth * .55)));
      film.draw(); tint(film.m);
      var now = Math.round(film.m);
      if (now !== stage) mark(now);
    });
    function drop(e) {
      if (!drag) return;
      var d = drag, dx = e.clientX - d.x;
      drag = null;
      obj.classList.remove("is-drag");
      if (!d.on) return;
      // Basta un gesto corto: cambia de etapa con mover una quinta parte.
      var moved = film.m - d.m, quick = e.type === "pointerup" && performance.now() - d.t < 350 && Math.abs(dx) > 20;
      var target = quick ? Math.round(d.m) + (dx < 0 ? 1 : -1) : moved > 0 ? Math.ceil(film.m - .2) : Math.floor(film.m + .2);
      target = Math.max(0, Math.min(5, target));
      mark(target);
      film.to(target, tint, settle);
    }
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);

    // Los fotogramas pesan: solo se piden cuando alguien se acerca a esta parte.
    var near = new IntersectionObserver(function (es) {
      if (es[es.length - 1].isIntersecting) { near.disconnect(); loadFrames(); fetchStill(1); }
    }, { rootMargin: "1400px 0px" });
    near.observe(root);

    mark(0);
    obj.classList.add("is-still");
    $("[data-panels]", root).setAttribute("aria-live", "polite");
  }

  function initRoll() {
    var root = $("[data-roll]"), link = $("[data-roll-link]", root), btns = $$("[data-flavor]", root);
    var MSG = { berry: "frutos rojos", caramel: "caramelo con pecanas" };
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var f = b.dataset.flavor;
        root.dataset.roll = f;
        btns.forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
        $$(".roll-art img", root).forEach(function (im) { im.setAttribute("aria-hidden", String(!im.classList.contains("r-" + f))); });
        link.href = "https://wa.me/51933917960?text=" + encodeURIComponent("Hola Maná, quisiera separar un rollo de canela de " + MSG[f]);
      });
    });
  }

  /* ---------- aparición de fotos ---------- */
  function initRise() {
    if (!("IntersectionObserver" in window)) return;
    var els = $$(".shelf li, .roll-art");
    $$(".shelf").forEach(function (s) {
      $$("li", s).forEach(function (li, i) { li.style.setProperty("--d", [0, .07, .12, .16][i] + "s"); });
    });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { threshold: .04 });
    els.forEach(function (el) { el.classList.add("rise"); io.observe(el); });
  }

  function initBar() {
    var bar = $(".bar"), top = document.createElement("i");
    top.style.cssText = "position:absolute;top:0;left:0;height:24px;width:1px;pointer-events:none";
    document.body.prepend(top);
    new IntersectionObserver(function (es) {
      bar.classList.toggle("is-solid", !es[es.length - 1].isIntersecting);
    }).observe(top);
  }

  /* ---------- abierto / cerrado, hora de Arequipa (UTC−5) ---------- */
  function initStatus() {
    var now = new Date(Date.now() - 5 * 3600 * 1000);
    var day = now.getUTCDay(), h = now.getUTCHours() + now.getUTCMinutes() / 60;
    var open = day >= 1 && day <= 6 && h >= 9 && h < 21, text;
    if (open) text = "Abierto ahora, hasta las 9 p. m.";
    else {
      var next = day >= 1 && day <= 6 && h < 9 ? "hoy" : (day === 6 || day === 0) ? "el lunes" : "mañana";
      text = "Cerrado ahora. Abrimos " + next + " a las 9 a. m.";
    }
    $$("[data-status]").forEach(function (el) { el.textContent = text; el.classList.toggle("is-open", open); });
  }

  safe(initStatus, "estado");
  safe(initCafe, "café");
  safe(initRoll, "rollo");
  safe(initRise, "aparición");
  safe(initBar, "barra");
})();
