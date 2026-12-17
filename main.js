/* Maná — interacciones. Sin módulos: IIFE clásico. El contenido ya está en el HTML. */
(function () {
  "use strict";

  function safe(fn, name) {
    try { fn(); } catch (e) { if (window.console) console.warn("[mana] " + name + " falló:", e); }
  }
  var root = document.documentElement;
  root.classList.remove("no-js");

  /* ---- Splash ---- */
  function initSplash() {
    var s = document.querySelector(".splash");
    if (!s) return;
    var hide = function () { s.classList.add("is-done"); };
    if (document.readyState === "complete") setTimeout(hide, 700);
    else window.addEventListener("load", function () { setTimeout(hide, 500); });
    setTimeout(hide, 2500); // red de seguridad
  }

  /* ---- Barra superior + botón flotante ---- */
  function initTopbar() {
    var bar = document.querySelector("[data-topbar]");
    var wa = document.querySelector(".wa-float");
    var ticking = false;
    function update() {
      var y = window.scrollY;
      if (bar) bar.classList.toggle("is-scrolled", y > 40);
      if (wa) wa.classList.toggle("is-visible", y > window.innerHeight * 0.7);
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  }

  /* ---- Menú móvil ---- */
  function initMenu() {
    var btn = document.querySelector("[data-menu-toggle]");
    var nav = document.getElementById("menu");
    if (!btn || !nav) return;
    function set(open) {
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      nav.classList.toggle("is-open", open);
      var bar = document.querySelector("[data-topbar]");
      if (bar) bar.classList.toggle("menu-open", open);
      document.body.style.overflow = open ? "hidden" : "";
    }
    btn.addEventListener("click", function () { set(btn.getAttribute("aria-expanded") !== "true"); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) set(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") set(false); });
  }

  /* ---- Abierto / cerrado según la hora de Arequipa (L–S 9:00–21:00) ---- */
  function initStatus() {
    var el = document.querySelector("[data-status]");
    var txt = document.querySelector("[data-status-text]");
    if (!el || !txt) return;
    function limaNow() {
      var d = new Date();
      var utc = d.getTime() + d.getTimezoneOffset() * 60000;
      return new Date(utc - 5 * 3600000); // Perú: UTC−5, sin horario de verano
    }
    function update() {
      var n = limaNow();
      var day = n.getDay(); // 0 = domingo
      var mins = n.getHours() * 60 + n.getMinutes();
      var openDay = day >= 1 && day <= 6;
      var isOpen = openDay && mins >= 540 && mins < 1260;
      el.classList.toggle("is-open", isOpen);
      el.classList.toggle("is-closed", !isOpen);
      if (isOpen) {
        txt.textContent = "Abierto ahora · hasta las 9:00 p. m.";
      } else if (openDay && mins < 540) {
        txt.textContent = "Cerrado · abrimos hoy a las 9:00 a. m.";
      } else if (day === 6 || day === 0) {
        txt.textContent = "Cerrado · abrimos el lunes a las 9:00 a. m.";
      } else {
        txt.textContent = "Cerrado · abrimos mañana a las 9:00 a. m.";
      }
    }
    update();
    setInterval(update, 60000);
  }

  /* ---- Revelado al hacer scroll ---- */
  function initReveal() {
    var items = [].slice.call(document.querySelectorAll(".reveal, .tueste-figure, .feature"));
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.05, rootMargin: "0px 0px -8% 0px" });
    items.forEach(function (el) { io.observe(el); });
    // Red de seguridad: nada queda oculto
    setTimeout(function () { items.forEach(function (el) { el.classList.add("is-in"); }); }, 6000);
  }

  /* ---- Contadores ---- */
  function initCounters() {
    var els = [].slice.call(document.querySelectorAll("[data-count-to]"));
    if (!els.length) return;
    function run(el) {
      if (el.dataset.done) return;
      el.dataset.done = "1";
      var to = parseFloat(el.getAttribute("data-count-to"));
      var start = performance.now(), dur = 1600;
      (function step(t) {
        var p = Math.min(1, (t - start) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(to * e);
        if (p < 1) requestAnimationFrame(step); else el.textContent = to;
      })(start);
    }
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { run(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.05 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---- Parallax suave en la portada ---- */
  function initParallax() {
    var bg = document.querySelector("[data-parallax]");
    if (!bg) return;
    var ticking = false;
    function update() {
      var y = window.scrollY;
      if (y < window.innerHeight * 1.2) bg.style.transform = "translate3d(0," + (y * -0.08) + "px,0)";
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
  }

  /* ---- Proceso: scroll horizontal fijado (sólo escritorio) ---- */
  function initHScroll() {
    var sec = document.querySelector("[data-hscroll]");
    var track = document.querySelector("[data-htrack]");
    var bar = document.querySelector("[data-hprogress]");
    if (!sec || !track) return;
    var mq = window.matchMedia("(min-width: 900px)");
    var dist = 0;

    function measure() {
      if (!mq.matches) {
        sec.classList.remove("is-pinned");
        sec.style.height = "";
        track.style.transform = "";
        return;
      }
      sec.classList.add("is-pinned");
      dist = Math.max(0, track.scrollWidth - window.innerWidth);
      sec.style.height = (window.innerHeight + dist) + "px";
      update();
    }
    function update() {
      if (!mq.matches) return;
      var r = sec.getBoundingClientRect();
      var total = sec.offsetHeight - window.innerHeight;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
      track.style.transform = "translate3d(" + (-dist * p) + "px,0,0)";
      if (bar) bar.style.transform = "scaleX(" + p + ")";
    }
    var ticking = false;
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(function () { update(); ticking = false; }); }
    }, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("load", measure);
    if (mq.addEventListener) mq.addEventListener("change", measure);
    measure();
  }

  /* ---- Inclinación 3D suave con halo ---- */
  function initTilt() {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    [].slice.call(document.querySelectorAll("[data-tilt]")).forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.transform = "perspective(900px) rotateY(" + ((x - 0.5) * 7) + "deg) rotateX(" + ((0.5 - y) * 7) + "deg)";
        el.style.setProperty("--mx", (x * 100) + "%");
        el.style.setProperty("--my", (y * 100) + "%");
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  /* ---- Sabores del rollo de canela ---- */
  function initFlavors() {
    var art = document.querySelector("[data-roll]");
    var label = document.querySelector("[data-roll-label]");
    var btns = [].slice.call(document.querySelectorAll("[data-flavor]"));
    if (!art || !btns.length) return;
    var names = { berry: "Frutos rojos", caramel: "Caramelo y pecanas" };
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var f = b.getAttribute("data-flavor");
        art.setAttribute("data-roll", f);
        if (label) label.textContent = names[f] || "";
        btns.forEach(function (o) {
          var on = o === b;
          o.classList.toggle("is-active", on);
          o.setAttribute("aria-pressed", on ? "true" : "false");
        });
      });
    });
  }

  /* ---- Anclas: compensar la barra fija ---- */
  function initAnchors() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = a.getAttribute("href");
      if (id.length < 2) return;
      var t = document.querySelector(id);
      if (!t) return;
      e.preventDefault();
      var y = t.getBoundingClientRect().top + window.scrollY - (id === "#inicio" ? 0 : 64);
      window.scrollTo({ top: y, behavior: "smooth" });
      history.replaceState(null, "", id);
    });
  }

  function boot() {
    safe(initSplash, "splash");
    safe(initTopbar, "topbar");
    safe(initMenu, "menu");
    safe(initStatus, "status");
    safe(initReveal, "reveal");
    safe(initCounters, "counters");
    safe(initParallax, "parallax");
    safe(initHScroll, "hscroll");
    safe(initTilt, "tilt");
    safe(initFlavors, "flavors");
    safe(initAnchors, "anchors");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
