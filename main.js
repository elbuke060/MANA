/* Maná — movimiento e interacción. IIFE clásico, sin librerías.
   Todo el contenido está en el HTML; esto solo lo anima. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.remove("no-js");
  root.classList.add("js");

  function safe(fn, name) {
    try { fn(); } catch (e) { if (window.console) console.warn("[mana] " + name, e); }
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* Un solo bucle de scroll para todo lo que depende de la posición */
  var onScroll = [];
  var ticking = false;
  function frame() {
    ticking = false;
    for (var i = 0; i < onScroll.length; i++) onScroll[i]();
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);

  /* ---- Barra: fondo al bajar ---- */
  function initBar() {
    var bar = document.querySelector("[data-bar]");
    if (!bar) return;
    onScroll.push(function () { bar.classList.toggle("is-solid", window.scrollY > 24); });
  }

  /* ---- Abierto o cerrado, con la hora de Arequipa (UTC−5). L–S 9:00–21:00 ---- */
  function initStatus() {
    var short = document.querySelector("[data-status]");
    var long = document.querySelector("[data-status-long]");
    function update() {
      var d = new Date();
      var n = new Date(d.getTime() + d.getTimezoneOffset() * 60000 - 5 * 3600000);
      var day = n.getDay(), m = n.getHours() * 60 + n.getMinutes();
      var workday = day >= 1 && day <= 6;
      var open = workday && m >= 540 && m < 1260;
      var text, next;
      if (open) {
        text = "Abierto ahora, hasta las 9 p. m.";
      } else {
        next = (workday && m < 540) ? "hoy" : (day === 6 || day === 0) ? "el lunes" : "mañana";
        text = "Cerrado ahora. Abrimos " + next + " a las 9 a. m.";
      }
      [short, long].forEach(function (el) {
        if (!el) return;
        el.textContent = text;
        el.classList.toggle("is-open", open);
        el.classList.toggle("is-closed", !open);
      });
    }
    update();
    setInterval(update, 60000);
  }

  /* ---- Revelados al entrar en pantalla (una vez) ---- */
  function initReveal() {
    var items = [].slice.call(document.querySelectorAll(".reveal, .reveal-img"));
    function show(el) { el.classList.add("is-in"); }
    if (!("IntersectionObserver" in window)) { items.forEach(show); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.05, rootMargin: "0px 0px -10% 0px" });
    items.forEach(function (el) { io.observe(el); });
    setTimeout(function () { items.forEach(show); }, 6000); // red de seguridad
  }

  /* ---- La frase se llena de color palabra por palabra con el scroll ---- */
  function initFill() {
    var el = document.querySelector("[data-fill]");
    if (!el) return;
    var red = ["fruta", "roja."];
    var words = el.textContent.trim().split(/\s+/);
    el.setAttribute("aria-label", el.textContent.trim());
    el.textContent = "";
    var spans = words.map(function (w, i) {
      var s = document.createElement("span");
      s.className = "w" + (red.indexOf(w) > -1 ? " is-red" : "");
      s.textContent = w;
      s.setAttribute("aria-hidden", "true");
      el.appendChild(s);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
      return s;
    });
    var last = -1;
    onScroll.push(function () {
      var r = el.getBoundingClientRect(), vh = window.innerHeight;
      // empieza cuando la frase entra por abajo; termina cuando su final pasa el 45 % de la pantalla
      var p = clamp((vh * 0.85 - r.top) / (r.height + vh * 0.4), 0, 1);
      var n = Math.round(p * spans.length);
      if (n === last) return;
      last = n;
      for (var i = 0; i < spans.length; i++) spans[i].classList.toggle("is-lit", i < n);
    });
  }

  /* ---- El grano pasa de verde a tostado mientras lees los pasos ---- */
  function initRoast() {
    var sec = document.querySelector("[data-roast]");
    if (!sec) return;
    var bean = sec.querySelector(".bean");
    var label = sec.querySelector("[data-bean-label]");
    var steps = [].slice.call(sec.querySelectorAll("[data-step]"));
    var list = sec.querySelector(".roast-steps");
    var names = ["Grano verde", "Tostándose", "Reposando", "Listo para moler"];
    var stops = [
      [0.00, [154, 174, 107]],  // verde
      [0.30, [201, 161, 94]],   // dorado
      [0.55, [138, 84, 40]],    // marrón
      [0.80, [74, 44, 23]],     // tostado
      [1.00, [58, 34, 20]]
    ];
    function color(p) {
      for (var i = 1; i < stops.length; i++) {
        if (p <= stops[i][0]) {
          var a = stops[i - 1], b = stops[i], t = (p - a[0]) / (b[0] - a[0]);
          return "rgb(" + a[1].map(function (c, k) { return Math.round(c + (b[1][k] - c) * t); }).join(",") + ")";
        }
      }
      return "rgb(58,34,20)";
    }
    var current = -1;
    onScroll.push(function () {
      var vh = window.innerHeight, mid = vh / 2;
      var r = list.getBoundingClientRect();
      var first = steps[0].getBoundingClientRect(), lastR = steps[steps.length - 1].getBoundingClientRect();
      var start = first.top + first.height / 2, end = lastR.top + lastR.height / 2;
      var p = clamp((mid - start) / (end - start), 0, 1);
      bean.style.setProperty("--bean", color(p));
      bean.style.setProperty("--tilt", (-24 + p * 34) + "deg");
      bean.style.setProperty("--shine", (0.3 - p * 0.2).toFixed(3));
      // paso activo: el más cercano al centro de la pantalla
      var best = 0, dist = Infinity;
      steps.forEach(function (li, i) {
        var b = li.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - mid);
        if (d < dist) { dist = d; best = i; }
      });
      if (r.bottom < 0 || r.top > vh) return;
      if (best !== current) {
        current = best;
        steps.forEach(function (li, i) { li.classList.toggle("is-on", i === best); });
        if (label) label.textContent = names[best];
      }
    });
  }

  /* ---- Carta: al pasar o tocar un plato, su foto aparece en el marco ---- */
  function initMenu() {
    var list = document.querySelector("[data-menu]");
    var frame = document.querySelector(".menu-frame");
    if (!list || !frame) return;
    var btns = [].slice.call(list.querySelectorAll("[data-pick]"));
    var imgs = [].slice.call(frame.querySelectorAll("img"));
    var fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    function pick(i) {
      btns.forEach(function (b, k) { b.setAttribute("aria-pressed", k === i ? "true" : "false"); });
      imgs.forEach(function (im, k) { im.classList.toggle("is-on", k === i); });
    }
    btns.forEach(function (b, i) {
      b.addEventListener("click", function () { pick(i); });
      b.addEventListener("focus", function () { pick(i); });
      b.addEventListener("pointerenter", function () { if (fine.matches) pick(i); });
    });
    // precargar las fotos para que el cambio sea inmediato
    window.addEventListener("load", function () { imgs.forEach(function (im) { im.loading = "eager"; }); });
  }

  /* ---- Rollo de canela: sabores y espiral que se dibuja con el scroll ---- */
  function initRoll() {
    var art = document.querySelector("[data-roll]");
    var btns = [].slice.call(document.querySelectorAll("[data-flavor]"));
    if (!art) return;
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        art.setAttribute("data-roll", b.getAttribute("data-flavor"));
        btns.forEach(function (o) {
          var on = o === b;
          o.classList.toggle("is-on", on);
          o.setAttribute("aria-pressed", on ? "true" : "false");
        });
      });
    });
    var svg = art.querySelector("svg");
    var sec = art.closest("section");
    onScroll.push(function () {
      var r = sec.getBoundingClientRect(), vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return;
      var p = clamp((vh - r.top) / (vh * 0.9), 0, 1);           // dibujo: al entrar
      var q = clamp((vh - r.top) / (r.height + vh), 0, 1);      // giro: todo el recorrido
      svg.style.setProperty("--draw", Math.round(1100 * (1 - p)));
      svg.style.setProperty("--spin", (q * 70 - 20).toFixed(2) + "deg");
    });
  }

  safe(initBar, "bar");
  safe(initStatus, "status");
  safe(initReveal, "reveal");
  safe(initFill, "fill");
  safe(initRoast, "roast");
  safe(initMenu, "menu");
  safe(initRoll, "roll");
  frame();
  window.addEventListener("load", request);
})();
