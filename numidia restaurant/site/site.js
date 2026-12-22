(() => {
  const nav = document.getElementById("primary-nav");
  const navToggle = document.querySelector(".nav-toggle");
  const filters = document.querySelector(".filters");
  const filterButtons = [...filters.querySelectorAll("[data-filter]")];
  const items = [...document.querySelectorAll("#menu-items [data-category]")];
  const menu = document.getElementById("menu");
  const menuTitle = document.getElementById("menu-title");
  const status = document.getElementById("menu-status");

  function setNav(open) {
    navToggle.setAttribute("aria-expanded", String(open));
  }

  navToggle.addEventListener("click", () => {
    setNav(navToggle.getAttribute("aria-expanded") !== "true");
  });
  nav.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link || navToggle.getAttribute("aria-expanded") !== "true") return;
    setNav(false);
    if (link.hash && link.origin === window.location.origin) {
      const heading = document.querySelector(`${link.hash} h2`);
      if (heading) {
        heading.tabIndex = -1;
        requestAnimationFrame(() => heading.focus({preventScroll: true}));
      }
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navToggle.getAttribute("aria-expanded") === "true") {
      setNav(false);
      navToggle.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!nav.contains(event.target) && !navToggle.contains(event.target)) setNav(false);
  });
  matchMedia("(max-width: 53.74rem)").addEventListener("change", () => setNav(false));

  function selectFilter(category) {
    let visible = 0;
    filterButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.filter === category));
    });
    items.forEach((item) => {
      item.hidden = category !== "all" && item.dataset.category !== category;
      if (!item.hidden) visible++;
    });
    status.textContent = `${visible} menu items shown.`;
  }

  filters.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-filter]");
    if (button) selectFilter(button.dataset.filter);
  });
  document.querySelectorAll("[data-menu-jump]").forEach((link) => {
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      selectFilter(link.dataset.menuJump);
      if (location.hash !== "#menu") history.pushState(null, "", "#menu");
      menuTitle.focus({preventScroll: true});
      menu.scrollIntoView();
    });
  });

  // The full menu and navigation are still usable without JavaScript.
  navToggle.hidden = false;
  filters.hidden = false;
  document.documentElement.classList.add("with-js");
})();
