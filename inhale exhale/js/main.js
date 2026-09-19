const SHOPS = {
  broad: {
    name: "South Broad",
    lat: 39.9455,
    lng: -75.1654,
    schedule: Array(7).fill([10 * 60, 22 * 60]),
  },
  fairmount: {
    name: "Fairmount",
    lat: 39.9696,
    lng: -75.1630,
    schedule: [null, ...Array(6).fill([10 * 60, 19 * 60])],
  },
};

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const AGE_STORAGE_KEY = "ie_philly_age_verified_at";
const AGE_VALID_FOR = 30 * 24 * 60 * 60 * 1000;
const ageGate = document.getElementById("age-gate");
const ageDenied = document.getElementById("age-denied");
const header = document.getElementById("header");
const nav = document.getElementById("nav");
const toggle = document.getElementById("nav-toggle");
const year = document.getElementById("year");
const pageContent = document.querySelectorAll(".header, main, .footer, .dock");

if (year) year.textContent = new Date().getFullYear();

function setPageInert(isInert) {
  pageContent.forEach((element) => {
    element.inert = isInert;
  });
}

function formatTime(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const suffix = hour >= 12 ? "pm" : "am";
  const displayHour = hour % 12 || 12;
  return `${displayHour}${minute ? `:${String(minute).padStart(2, "0")}` : ""}${suffix}`;
}

function nowInPhilly() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    day: dayMap[map.weekday],
    mins: Number(map.hour) * 60 + Number(map.minute),
  };
}

function shopState(key) {
  const shop = SHOPS[key];
  const { day, mins } = nowInPhilly();
  const today = shop.schedule[day];

  if (today && mins >= today[0] && mins < today[1]) {
    return { open: true, label: `Open · closes ${formatTime(today[1])}` };
  }

  if (today && mins < today[0]) {
    return { open: false, label: `Closed · opens ${formatTime(today[0])}` };
  }

  for (let offset = 1; offset <= 7; offset += 1) {
    const nextDay = (day + offset) % 7;
    const hours = shop.schedule[nextDay];
    if (hours) {
      const dayLabel = offset === 1 ? "tomorrow" : DAY_NAMES[nextDay];
      return { open: false, label: `Closed · opens ${dayLabel} ${formatTime(hours[0])}` };
    }
  }

  return { open: false, label: "Closed" };
}

function paintHours() {
  document.querySelectorAll("[data-shop]").forEach((el) => {
    const key = el.dataset.shop;
    if (!SHOPS[key]) return;
    const { open, label } = shopState(key);
    const dot = el.querySelector("[data-dot]");
    const text = el.querySelector("[data-label]");
    const badge = el.querySelector("[data-badge]");
    if (dot) {
      dot.classList.toggle("is-open", open);
      dot.classList.toggle("is-closed", !open);
    }
    if (text) text.textContent = label;
    if (badge) {
      badge.textContent = open ? "Open now" : "Closed now";
      badge.classList.toggle("is-open", open);
      badge.classList.toggle("is-closed", !open);
    }
  });
}

function haversine(a, b) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

document.getElementById("near-btn")?.addEventListener("click", () => {
  if (!navigator.geolocation) {
    document.getElementById("near-btn").textContent = "Location is not available";
    return;
  }
  const btn = document.getElementById("near-btn");
  btn.textContent = "Finding you…";
  btn.disabled = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      let best = "broad";
      let bestD = Infinity;
      Object.entries(SHOPS).forEach(([key, shop]) => {
        const d = haversine(here, shop);
        if (d < bestD) {
          bestD = d;
          best = key;
        }
      });
      document.querySelectorAll(".place").forEach((card) => {
        card.classList.toggle("is-nearest", card.dataset.shop === best);
      });
      const miles = (bestD * 0.621371).toFixed(1);
      btn.textContent = `Nearest: ${SHOPS[best].name} · ${miles} mi`;
      btn.disabled = false;
      document.getElementById("locations")?.scrollIntoView({ behavior: "smooth" });
    },
    () => {
      btn.textContent = "Choose a location below";
      btn.disabled = false;
    },
    { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
  );
});

document.getElementById("age-yes")?.addEventListener("click", () => {
  try {
    localStorage.setItem(AGE_STORAGE_KEY, String(Date.now()));
    localStorage.removeItem("ie_philly_21");
  } catch {
    // The site still works when storage is disabled.
  }
  document.body.classList.remove("gate-open");
  setPageInert(false);
  ageGate?.classList.add("is-gone");
  setTimeout(() => ageGate?.remove(), 520);
});

document.getElementById("age-no")?.addEventListener("click", () => {
  ageDenied.hidden = false;
  document.getElementById("age-back")?.focus();
});

document.getElementById("age-back")?.addEventListener("click", () => {
  ageDenied.hidden = true;
  document.getElementById("age-no")?.focus();
});

let ageVerifiedAt = 0;
try {
  ageVerifiedAt = Number(localStorage.getItem(AGE_STORAGE_KEY));
} catch {
  ageVerifiedAt = 0;
}

if (ageVerifiedAt && Date.now() - ageVerifiedAt < AGE_VALID_FOR) {
  ageGate?.remove();
} else {
  document.body.classList.add("gate-open");
  setPageInert(true);
  document.getElementById("age-yes")?.focus();
}

toggle?.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  toggle.setAttribute("aria-expanded", String(open));
});

nav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    nav.classList.remove("is-open");
    toggle?.setAttribute("aria-expanded", "false");
  });
});

document.addEventListener("click", (event) => {
  if (!nav?.classList.contains("is-open")) return;
  if (nav.contains(event.target) || toggle?.contains(event.target)) return;
  nav.classList.remove("is-open");
  toggle?.setAttribute("aria-expanded", "false");
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (nav?.classList.contains("is-open")) {
    nav.classList.remove("is-open");
    toggle?.setAttribute("aria-expanded", "false");
    toggle?.focus();
  }
});

window.addEventListener("scroll", () => {
  header?.classList.toggle("is-scrolled", window.scrollY > 12);
}, { passive: true });

paintHours();
setInterval(paintHours, 60 * 1000);
