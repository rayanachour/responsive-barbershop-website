(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Navigation ---------- */
  const nav = $("#primary-nav");
  const navToggle = $(".nav-toggle");
  const setNav = (open) => navToggle.setAttribute("aria-expanded", String(open));
  const navOpen = () => navToggle.getAttribute("aria-expanded") === "true";

  navToggle.addEventListener("click", () => setNav(!navOpen()));
  nav.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link || !navOpen()) return;
    setNav(false);
    if (link.hash && link.origin === location.origin) {
      const heading = $(`${link.hash} h2`);
      if (heading) {
        heading.tabIndex = -1;
        requestAnimationFrame(() => heading.focus({preventScroll: true}));
      }
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navOpen()) {
      setNav(false);
      navToggle.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!nav.contains(event.target) && !navToggle.contains(event.target)) setNav(false);
  });
  matchMedia("(max-width: 59.99rem)").addEventListener("change", () => setNav(false));

  /* ---------- Menu filters ---------- */
  const filters = $(".filters");
  const filterButtons = $$("[data-filter]");
  const items = $$("#menu-items > li");
  const menuTitle = $("#menu-title");
  items.forEach((item, i) => item.style.setProperty("--dish", `dish-${i}`));

  let transition = null;
  function selectFilter(category) {
    const matches = (item) => category === "all" || item.dataset.category === category;
    filterButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.filter === category)));
    const count = items.filter(matches).length;
    $("#menu-status").textContent = `${count} menu items shown.`;
    const apply = () => items.forEach((item) => { item.hidden = !matches(item); });
    transition?.skipTransition();
    if (!document.startViewTransition || still.matches) return apply();
    document.documentElement.classList.add("filtering");
    const current = transition = document.startViewTransition(apply);
    current.finished.finally(() => {
      if (transition !== current) return;
      transition = null;
      document.documentElement.classList.remove("filtering");
    });
  }

  filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (button) selectFilter(button.dataset.filter);
  });
  $$("[data-menu-jump]").forEach((link) => link.addEventListener("click", (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectFilter(link.dataset.menuJump);
    if (location.hash !== "#menu") history.pushState(null, "", "#menu");
    menuTitle.focus({preventScroll: true});
    $("#menu").scrollIntoView();
  }));

  /* ---------- Hours, always in Philadelphia time ---------- */
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const minutes = (text) => { const [h, m] = text.split(":").map(Number); return h * 60 + m; };
  const hours = DAYS.map(() => []);
  $$("[data-days]").forEach((row) => row.dataset.days.split(" ").forEach((day) => {
    hours[day] = row.dataset.hours.split(" ").map((range) => range.split("-").map(minutes));
  }));
  const clock = (m) => {
    if (m % 1440 === 0) return "midnight";
    const h = Math.floor(m / 60) % 24, rest = m % 60;
    return `${h % 12 || 12}${rest ? `:${String(rest).padStart(2, "0")}` : ""} ${h < 12 ? "AM" : "PM"}`;
  };
  const philly = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  });
  function phillyParts(date) {
    const p = Object.fromEntries(philly.formatToParts(date).map(({type, value}) => [type, Number(value)]));
    return {...p, weekday: new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay(), now: p.hour * 60 + p.minute};
  }
  // The real moment a Philadelphia wall-clock time happens, daylight saving included.
  function phillyTime(year, month, day, minute) {
    const wall = Date.UTC(year, month - 1, day, 0, minute);
    let guess = wall;
    for (let i = 0; i < 2; i++) {
      const p = phillyParts(new Date(guess));
      guess += wall - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    }
    return guess;
  }

  function openState(date) {
    const {weekday, now} = phillyParts(date);
    const current = hours[weekday].find(([from, to]) => now >= from && now < to);
    if (current) return {open: true, text: "Open now", more: `, until ${clock(current[1])}`};
    const later = hours[weekday].find(([from]) => from > now);
    if (later && now >= hours[weekday][0][1]) return {open: false, text: `Opens at ${clock(later[0])}`, more: ""};
    const next = later ?? hours[(weekday + 1) % 7][0];
    return {open: false, text: "Closed", more: `, opens at ${clock(next[0])}`};
  }

  /* ---------- Today, by the visitor's own calendar ---------- */
  function showToday(date) {
    const day = date.getDay();
    const special = {
      4: ["Sardine day.", "Fresh Mediterranean sardine platter, Thursdays only."],
      5: ["Couscous day.", "The Friday special. Call ahead and ask for a portion."],
    }[day] ?? ["The grill is on.", day === 6 ? "Next up: sardines on Thursday, couscous on Friday." : "Coming up: sardines on Thursday, couscous on Friday."];
    $("[data-today-day]").textContent = `Today, ${DAYS[day]}`;
    $("[data-today-title]").textContent = special[0];
    $("[data-today-text]").textContent = special[1];
    $("[data-today-hours]").textContent = hours[day].map(([from, to]) => `${clock(from)} to ${clock(to)}`).join(", then ");
    items.forEach((item) => item.classList.toggle("is-today", Number(item.dataset.day) === day));
    $("[data-today]").hidden = false;
  }

  /* ---------- Friday countdown ---------- */
  function showCountdown(date) {
    const p = phillyParts(date);
    const isFriday = p.weekday === 5;
    $$(".rim").forEach((rim) => {
      // The rim fills up from Saturday to Friday.
      rim.classList.toggle("is-lit", (Number(rim.dataset.day) + 1) % 7 <= (p.weekday + 1) % 7);
      rim.classList.toggle("is-now", Number(rim.dataset.day) === p.weekday);
    });
    const label = $("[data-countdown-label]"), count = $("[data-count]");
    if (isFriday) {
      label.textContent = "It’s Friday.";
      count.textContent = "Couscous is on.";
    } else {
      const target = phillyTime(p.year, p.month, p.day + ((5 - p.weekday + 7) % 7), hours[5][0][0]);
      const left = Math.max(1, Math.ceil((target - date) / 60000));
      const parts = [[Math.floor(left / 1440), "day"], [Math.floor(left / 60) % 24, "hour"], [left % 60, "minute"]];
      label.textContent = "Until the doors open on Friday";
      count.replaceChildren(...parts.map(([n, unit]) => {
        const part = document.createElement("span"), number = document.createElement("b");
        number.textContent = n;
        part.append(number, ` ${unit}${n === 1 ? "" : "s"} `);
        return part;
      }));
    }
    $("[data-countdown]").hidden = false;
  }

  function refresh() {
    const date = new Date();
    const state = openState(date);
    $$("[data-open-badge]").forEach((badge) => {
      badge.classList.toggle("is-open", state.open);
      badge.querySelector("[data-open-text]").textContent = state.text;
      badge.querySelector("[data-open-more]").textContent = state.more;
      badge.hidden = false;
    });
    showToday(date);
    showCountdown(date);
  }
  refresh();
  setInterval(refresh, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });

  /* ---------- Copy address ---------- */
  const copyButton = $("[data-copy]");
  const copyLabel = $("[data-copy-label]");
  let copyTimer;
  copyButton.addEventListener("click", async () => {
    let message = "Address copied";
    try {
      await navigator.clipboard.writeText("Numidia Algeria, 2340 S Hemberger St, Philadelphia, PA 19145");
    } catch {
      getSelection().selectAllChildren($("#address"));
      message = "Address selected";
    }
    copyLabel.textContent = message;
    $("[data-copy-status]").textContent = message;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyLabel.textContent = "Copy address"; $("[data-copy-status]").textContent = ""; }, 2500);
  });

  // Everything above is an extra: menu, hours, and links all work without JavaScript.
  [navToggle, filters, copyButton].forEach((el) => { el.hidden = false; });
  document.documentElement.classList.add("with-js");
})();
