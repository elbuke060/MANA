/* Maná · HTML primero; esto solo lo enriquece. Sin dependencias. */
(function () {
  "use strict";

  var PER = 20, LAST = 100;                    // 20 fotogramas entre etapa y etapa
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function safe(fn, name) { try { fn(); } catch (e) { if (window.console) console.warn("Maná:", name, e); } }

  /* ---------- fotogramas: primero las etapas, luego los intermedios de a poco ---------- */
  var frames = [], watchers = [], started = false;
  function pad(n) { return ("00" + n).slice(-3); }
  function loadFrames() {
    if (started) return;
    started = true;
    var order = [], seen = {};
    [20, 10, 5, 1].forEach(function (step) {
      for (var i = 0; i <= LAST; i += step) if (!seen[i]) { seen[i] = 1; order.push(i); }
    });
    var next = 0;
    function one() {
      if (next >= order.length) return;
      var n = order[next++], im = new Image();
      im.onload = function () { frames[n] = im; watchers.forEach(function (w) { w(n); }); one(); };
      im.onerror = one;
      im.src = "assets/cafe/f" + pad(n) + ".webp";
    }
    for (var k = 0; k < 6; k++) one();
  }

  /* ---------- lienzo: mezcla los dos fotogramas más cercanos ya cargados ---------- */
  function Film(canvas, at) {
    var ctx = canvas.getContext("2d"), self = this, raf = 0;
    this.pos = at;
    this.draw = function () {
      var p = Math.max(0, Math.min(LAST, self.pos)), a = Math.floor(p), b = Math.ceil(p);
      while (a >= 0 && !frames[a]) a--;
      while (b <= LAST && !frames[b]) b++;
      if (a < 0) a = b;
      if (b > LAST) b = a;
      if (!frames[a]) return false;
      var t = a === b ? 0 : (p - a) / (b - a), w = canvas.width;
      ctx.globalCompositeOperation = "copy";
      ctx.globalAlpha = 1 - t;
      ctx.drawImage(frames[a], 0, 0, w, w);
      if (t > 0) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = t;
        ctx.drawImage(frames[b], 0, 0, w, w);
      }
      return true;
    };
    watchers.push(function (n) { if (Math.abs(n - self.pos) < PER) self.draw(); });
    this.stop = function () { cancelAnimationFrame(raf); raf = 0; };
    // Cada etapa ya trae su propia aceleración dibujada, así que el avance es constante.
    this.to = function (target, onMove, onEnd) {
      self.stop();
      var from = self.pos, dist = Math.abs(target - from);
      if (!dist) { if (onEnd) onEnd(); return; }
      var ms = dist < PER ? Math.max(260, 1400 * dist / PER) : 1400 * Math.pow(dist / PER, .55), t0 = performance.now();
      function step(now) {
        var k = Math.max(0, Math.min(1, (now - t0) / ms));
        self.pos = from + (target - from) * k;
        self.draw();
        if (onMove) onMove(self.pos);
        if (k < 1) raf = requestAnimationFrame(step);
        else { raf = 0; if (onEnd) onEnd(); }
      }
      raf = requestAnimationFrame(step);
    };
  }

  /* ---------- el café en seis etapas ---------- */
  var FIELD = [[241, 201, 189], [244, 221, 192], [214, 224, 190], [233, 193, 144], [219, 185, 158], [242, 201, 203]];
  function fieldAt(pos) {
    var s = Math.max(0, Math.min(5, pos / PER)), i = Math.min(4, Math.floor(s)), t = s - i;
    return "rgb(" + FIELD[i].map(function (c, k) { return Math.round(c + (FIELD[i + 1][k] - c) * t); }).join(",") + ")";
  }

  function initCafe() {
    var root = $("[data-cafe]"), obj = $("[data-obj]", root), canvas = $("canvas", obj);
    var stills = $$("[data-still]", obj), panels = $$("[data-panel]", root), gos = $$("[data-go]", root);
    var next = $("[data-next]", root);
    var names = ["la fruta", "la semilla", "el grano verde", "el tostado", "el molido", "tu taza"];
    var film = new Film(canvas, 0), stage = 0, moving = false;

    function fetchStill(i) {
      var im = stills[i];
      if (im && im.dataset.src) { im.src = im.dataset.src; im.removeAttribute("data-src"); }
    }
    // Al parar, la imagen grande reemplaza al fotograma.
    function settle() {
      moving = false;
      var here = stage, im = stills[here];
      fetchStill(here); fetchStill(here + 1);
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
    function tint(pos) {
      root.style.backgroundColor = fieldAt(pos);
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
      mark(i);
      wake();
      film.to(i * PER, tint, settle);
    }

    gos.forEach(function (g, i) { g.addEventListener("click", function () { go(i); }); });
    next.addEventListener("click", function () { go(stage < 5 ? stage + 1 : 0); });
    /* arrastrar la imagen también mueve el cambio */
    var drag = null;
    obj.addEventListener("pointerdown", function (e) {
      if (!e.button) drag = { x: e.clientX, pos: film.pos, on: false, t: performance.now() };
    });
    window.addEventListener("pointermove", function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x;
      if (!drag.on) {
        if (Math.abs(dx) < 8) return;
        drag.on = true; drag.x = e.clientX; drag.pos = film.pos; dx = 0;
        film.stop(); wake(); obj.classList.add("is-drag");
        try { obj.setPointerCapture(e.pointerId); } catch (err) {}
      }
      film.pos = Math.max(0, Math.min(LAST, drag.pos - dx / (obj.clientWidth * .55) * PER));
      film.draw(); tint(film.pos);
      var now = Math.round(film.pos / PER);
      if (now !== stage) mark(now);
    });
    function drop(e) {
      if (!drag) return;
      var d = drag, dx = e.clientX - d.x;
      drag = null;
      obj.classList.remove("is-drag");
      if (!d.on) return;
      var quick = e.type === "pointerup" && performance.now() - d.t < 350 && Math.abs(dx) > 20;
      var target = quick ? Math.round(d.pos / PER) + (dx < 0 ? 1 : -1) : Math.round(film.pos / PER);
      target = Math.max(0, Math.min(5, target));
      mark(target);
      film.to(target * PER, tint, settle);
    }
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", drop);

    // Los fotogramas pesan: solo se piden cuando alguien se acerca a esta parte.
    var near = new IntersectionObserver(function (es) {
      if (es[es.length - 1].isIntersecting) { near.disconnect(); loadFrames(); fetchStill(1); }
    }, { rootMargin: "700px 0px" });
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
