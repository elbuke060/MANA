/* Maná · movimiento. IIFE clásico, sin librerías.
   Todo el contenido está en el HTML; esto solo lo anima.
   Firma: un solo valor de tueste (0 = verde, 1 = espresso) colorea la página entera. */
(function () {
  "use strict";
  var root = document.documentElement;
  root.classList.remove("no-js");
  root.classList.add("js");

  function safe(fn, name) { try { fn(); } catch (e) { if (window.console) console.warn("[maná] " + name, e); } }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  var vh = window.innerHeight;
  var fine = window.matchMedia("(pointer: fine)").matches;
  var desktop = window.matchMedia("(min-width: 821px)");
  var ticks = [];
  var queued = false;

  function frame() {
    queued = false;
    for (var i = 0; i < ticks.length; i++) ticks[i]();
  }
  function request() { if (!queued) { queued = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", function () { vh = window.innerHeight; request(); });

  /* progreso 0..1 de una sección alta con escenario fijo */
  function pinProgress(el) {
    var r = el.getBoundingClientRect();
    var span = r.height - vh;
    return span > 0 ? clamp(-r.top / span, 0, 1) : (r.top < 0 ? 1 : 0);
  }

  /* ---------- colores del tueste ---------- */
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function ramp(stops, t) {
    for (var i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        var a = stops[i - 1], b = stops[i], k = (t - a[0]) / (b[0] - a[0] || 1);
        return [0, 1, 2].map(function (c) { return Math.round(a[1][c] + (b[1][c] - a[1][c]) * k); });
      }
    }
    return stops[stops.length - 1][1];
  }
  function S(list) { return list.map(function (s) { return [s[0], hex(s[1])]; }); }
  var GROUND = S([[0, "#e8edd9"], [.35, "#f0ead8"], [.55, "#dfcbab"], [.7, "#7a553b"], [.85, "#3a2517"], [1, "#1d120c"]]);
  var BEAN = S([[0, "#9fb26e"], [.3, "#cdb06a"], [.5, "#b4763c"], [.7, "#7a4524"], [.9, "#55301a"], [1, "#4a2a17"]]);
  function lum(c) {
    var v = c.map(function (x) { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); });
    return .2126 * v[0] + .7152 * v[1] + .0722 * v[2];
  }
  function rgb(c) { return "rgb(" + c.join(",") + ")"; }
  var DARK_INK = [31, 22, 14], LIGHT_INK = [247, 239, 226];
  var GREEN_INK = [31, 38, 22];
  var meta = document.querySelector('meta[name="theme-color"]');
  var lastLevel = -1;

  function paint(level) {
    if (Math.abs(level - lastLevel) < .002) return;
    lastLevel = level;
    var g = ramp(GROUND, level);
    var L = lum(g);
    var dark = (1.05 / (L + .05)) < ((L + .05) / (lum(DARK_INK) + .05)); // ¿se lee mejor la tinta oscura?
    var ink = dark ? (level < .2 ? GREEN_INK : DARK_INK) : LIGHT_INK;
    var soft = ink.map(function (c, i) { return Math.round(c + (g[i] - c) * .3); });
    var s = root.style;
    s.setProperty("--ground", rgb(g));
    s.setProperty("--ink", rgb(ink));
    s.setProperty("--ink-soft", rgb(soft));
    s.setProperty("--line", "rgba(" + ink.join(",") + ",.18)");
    s.setProperty("--bean", rgb(ramp(BEAN, level)));
    s.setProperty("--r", level.toFixed(4));
    if (meta) meta.setAttribute("content", rgb(g));
  }

  /* ---------- LLEGADA: planos con profundidad (scroll + puntero) ---------- */
  function initArrive() {
    var sec = document.querySelector("[data-arrive]");
    if (!sec) return;
    var planes = [].slice.call(sec.querySelectorAll("[data-depth]")).map(function (el) {
      return { el: el, d: parseFloat(el.getAttribute("data-depth")) || 0 };
    });
    var cup = sec.querySelector(".card-cup");
    var mark = sec.querySelector(".wordmark");
    var px = 0, py = 0, tx = 0, ty = 0, moving = false;

    function place() {
      var p = pinProgress(sec);
      var lift = vh * .28;
      for (var i = 0; i < planes.length; i++) {
        var o = planes[i];
        var y = -p * o.d * lift + py * o.d * 12;
        var x = px * o.d * 18;
        o.el.style.translate = x.toFixed(1) + "px " + y.toFixed(1) + "px";
      }
      if (cup) cup.style.rotate = (-4 + p * 7).toFixed(2) + "deg";
      if (mark) mark.style.scale = (1 + p * .08).toFixed(3);
      sec.classList.toggle("is-away", p >= 1);
    }
    ticks.push(place);

    if (fine) {
      sec.addEventListener("pointermove", function (e) {
        tx = (e.clientX / window.innerWidth - .5) * 2;
        ty = (e.clientY / vh - .5) * 2;
        if (!moving) { moving = true; requestAnimationFrame(ease); }
      });
    }
    function ease() {
      px += (tx - px) * .08;
      py += (ty - py) * .08;
      place();
      if (Math.abs(tx - px) > .002 || Math.abs(ty - py) > .002) requestAnimationFrame(ease);
      else moving = false;
    }
  }

  /* ---------- TUESTE: cuatro pasos tocables que avanzan solos al llegar ---------- */
  function initRoast() {
    var sec = document.querySelector("[data-roast]");
    if (!sec) return;
    var stage = sec.querySelector(".roast-stage");
    var tabs = [].slice.call(sec.querySelectorAll('[role="tab"]'));
    var panels = [].slice.call(sec.querySelectorAll('[role="tabpanel"]'));
    var current = 0, played = false;

    function show(i, focus) {
      current = i;
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
        var bar = t.querySelector(".bar");
        if (bar) { bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = ""; }
      });
      panels.forEach(function (p, k) { p.classList.toggle("is-on", k === i); });
      stage.setAttribute("data-stage", String(i));
      if (focus) tabs[i].focus();
    }
    function stop() { sec.classList.remove("is-playing"); }

    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { stop(); show(i); });
      t.addEventListener("keydown", function (e) {
        var k = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
        if (!k) return;
        e.preventDefault(); stop();
        show((current + k + tabs.length) % tabs.length, true);
      });
      var bar = t.querySelector(".bar");
      if (bar) bar.addEventListener("animationend", function () {
        if (!sec.classList.contains("is-playing")) return;
        if (current < tabs.length - 1) show(current + 1);
        else stop();
      });
    });

    /* arranca solo la primera vez que la sección se ve bien */
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting && !played) {
          played = true; show(0); sec.classList.add("is-playing"); io.disconnect();
        }
      }, { threshold: .45 });
      io.observe(sec.querySelector(".roast-body"));
    }

    /* color de la página: verde en la portada, crema en esta parte, espresso después */
    ticks.push(function () {
      var r = sec.getBoundingClientRect();
      var before = clamp((vh - r.top) / (vh * .7), 0, 1) * .35;
      var after = clamp((vh * .9 - r.bottom) / (vh * .7), 0, 1);
      paint(after > 0 ? .35 + after * .65 : before);
    });
  }

  /* ---------- CARTA: la vitrina pasa de lado (solo computadora) ---------- */
  function initCase() {
    var sec = document.querySelector("[data-case]");
    var track = sec && sec.querySelector("[data-track]");
    if (!track) return;
    var items = [].slice.call(track.children);
    var travel = 0;
    function size() {
      if (!desktop.matches) {
        sec.style.height = ""; track.style.transform = "";
        items.forEach(function (it) { it.style.translate = ""; });
        travel = 0; root.classList.remove("rail-quiet"); return;
      }
      travel = Math.max(0, track.scrollWidth - window.innerWidth);
      sec.style.height = (travel + vh * 1.15) + "px";
    }
    size();
    window.addEventListener("resize", size);
    if (desktop.addEventListener) desktop.addEventListener("change", size);
    window.addEventListener("load", size);
    ticks.push(function () {
      if (!travel) return;
      var p = pinProgress(sec);
      var rr = sec.getBoundingClientRect();
      root.classList.toggle("rail-quiet", rr.top < vh * .6 && rr.bottom > vh * .4);
      track.style.transform = "translate3d(" + (-p * travel).toFixed(1) + "px,0,0)";
      for (var i = 0; i < items.length; i++) {
        var dir = i % 2 ? 1 : -1;
        items[i].style.translate = "0 " + (dir * (p - .5) * 46).toFixed(1) + "px";
      }
    });
  }

  /* ---------- ROLLO ---------- */
  function initRoll() {
    var art = document.querySelector("[data-roll]");
    if (!art) return;
    var svg = art.querySelector("svg");
    var sec = art.closest("section");
    var buttons = [].slice.call(document.querySelectorAll("[data-flavor]"));
    buttons.forEach(function (b) {
      b.addEventListener("click", function () {
        art.setAttribute("data-roll", b.getAttribute("data-flavor"));
        buttons.forEach(function (o) {
          var on = o === b;
          o.classList.toggle("is-on", on);
          o.setAttribute("aria-pressed", on ? "true" : "false");
        });
      });
    });
    ticks.push(function () {
      var r = sec.getBoundingClientRect();
      var p = clamp((vh - r.top) / (vh * .9), 0, 1);
      svg.style.setProperty("--draw", (1200 * (1 - p)).toFixed(0));
      svg.style.setProperty("--spin", (-30 + p * 30).toFixed(2) + "deg");
    });
  }

  /* ---------- revelados ---------- */
  function initReveal() {
    var els = [].slice.call(document.querySelectorAll(".in, .wipe"));
    if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("is-in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { threshold: .05, rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (e) { io.observe(e); });
    setTimeout(function () { els.forEach(function (e) { e.classList.add("is-in"); }); }, 6000);
  }

  /* ---------- riel: dónde estás y a qué punto de tueste ---------- */
  function initRail() {
    var links = [].slice.call(document.querySelectorAll("[data-rail] a"));
    var targets = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
    ticks.push(function () {
      var on = 0;
      for (var i = 0; i < targets.length; i++) {
        if (targets[i] && targets[i].getBoundingClientRect().top <= vh * .5) on = i;
      }
      links.forEach(function (a, i) {
        a.classList.toggle("is-on", i === on);
        a.classList.toggle("is-past", i < on);
        if (i === on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
    });
  }

  /* ---------- abierto / cerrado, hora de Arequipa (UTC−5) ---------- */
  function initStatus() {
    var now = new Date(Date.now() - 5 * 3600 * 1000);
    var day = now.getUTCDay(), h = now.getUTCHours() + now.getUTCMinutes() / 60;
    var open = day >= 1 && day <= 6 && h >= 9 && h < 21;
    var text, next;
    if (open) text = "Abierto ahora, hasta las 9 p. m.";
    else {
      if (day >= 1 && day <= 6 && h < 9) next = "hoy";
      else if (day === 6 || day === 0) next = "el lunes";
      else next = "mañana";
      text = "Cerrado ahora. Abrimos " + next + " a las 9 a. m.";
    }
    [].forEach.call(document.querySelectorAll("[data-status], [data-status-long]"), function (el) {
      el.textContent = text;
      el.classList.toggle("is-open", open);
    });
  }

  safe(initStatus, "estado");
  safe(initArrive, "llegada");
  safe(initRoast, "tueste");
  safe(initCase, "carta");
  safe(initRoll, "rollo");
  safe(initRail, "riel");
  safe(initReveal, "revelado");
  paint(0);
  request();
})();
