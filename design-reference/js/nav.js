/* Nav scroll state and mobile menu. Markup:
   header.nav > .nav__bar > .nav__name, button.nav__toggle[aria-controls], nav.nav__menu */
(function () {
  "use strict";

  var header = document.querySelector("[data-nav]");
  if (!header) return;

  function onScroll() {
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  var toggle = header.querySelector(".nav__toggle");
  var menu = header.querySelector(".nav__menu");
  var name = header.querySelector(".nav__name");
  if (!toggle || !menu) return;

  var mobile = window.matchMedia("(max-width: 767.98px)");
  var inerted = [];
  var open = false;

  header.classList.add("nav--enhanced");

  function setInert() {
    var others = Array.prototype.filter.call(document.body.children, function (el) {
      return el !== header && el.tagName !== "SCRIPT";
    });
    if (name) others.push(name);
    inerted = others.filter(function (el) { return !el.inert; });
    inerted.forEach(function (el) { el.inert = true; });
  }

  function clearInert() {
    inerted.forEach(function (el) { el.inert = false; });
    inerted = [];
  }

  function setOpen(next, restoreFocus) {
    if (next === open) return;
    open = next;
    header.classList.toggle("is-open", open);
    document.documentElement.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "Close" : "Menu";
    if (open) {
      setInert();
      var first = menu.querySelector("a, button");
      if (first) first.focus();
    } else {
      clearInert();
      if (restoreFocus) toggle.focus();
    }
  }

  toggle.addEventListener("click", function () { setOpen(!open, true); });

  document.addEventListener("keydown", function (event) {
    if (open && event.key === "Escape") {
      event.preventDefault();
      setOpen(false, true);
    }
  });

  // Following a link closes the menu; focus is left to the browser's navigation.
  menu.addEventListener("click", function (event) {
    if (event.target.closest("a")) setOpen(false, false);
  });

  mobile.addEventListener("change", function () {
    if (!mobile.matches) setOpen(false, false);
  });
})();
