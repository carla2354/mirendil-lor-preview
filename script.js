// ── Light / dark mode toggle ──────────────────────────────────────
const root = document.documentElement;
const modeToggle = document.getElementById("mode-toggle");

const stored = localStorage.getItem("mirendil-theme");
if (stored === "dark") {
  root.setAttribute("data-theme", "dark");
  modeToggle.setAttribute("aria-pressed", "true");
}

modeToggle.addEventListener("click", () => {
  const isDark = root.getAttribute("data-theme") === "dark";
  if (isDark) {
    root.removeAttribute("data-theme");
    localStorage.setItem("mirendil-theme", "light");
  } else {
    root.setAttribute("data-theme", "dark");
    localStorage.setItem("mirendil-theme", "dark");
  }
  modeToggle.setAttribute("aria-pressed", String(!isDark));
});

// ── Mobile menu toggle ────────────────────────────────────────────
const sidebar = document.querySelector(".sidebar");
const navToggle = document.getElementById("nav-toggle");
if (sidebar && navToggle) {
  const setMenu = (open) => {
    sidebar.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };
  navToggle.addEventListener("click", () =>
    setMenu(!sidebar.classList.contains("is-open"))
  );
  sidebar.querySelectorAll(".nav__item").forEach((item) =>
    item.addEventListener("click", () => setMenu(false))
  );
}

// ── Brand logo: scroll to top without leaving a #top in the URL ───
const brand = document.querySelector('.brand[href="#top"]');
if (brand) {
  brand.addEventListener("click", (event) => {
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
    history.replaceState(null, "", window.location.pathname + window.location.search);
  });
}

// ── Back link: return to wherever the reader came from ────────────
// Posts default to "← News" and top-level pages (Join us) default to
// "← Home". If the reader arrived from the home page (the Featured list),
// send them back there instead. If they arrived from the Series A
// announcement, which links out to other posts and to Join us, send them
// back to that post. Only same-origin referrers count, so direct visits
// and external links keep the default.
const SERIES_A_PATH = "/mirendil-lor-preview/news/series-a/";
const backLink = document.querySelector(".back");
if (backLink && document.referrer) {
  try {
    const from = new URL(document.referrer);
    const href = backLink.getAttribute("href");
    const isPostBack = backLink.closest(".news-article") && href === "/mirendil-lor-preview/news/";
    // The News index is where the Series A post's own back arrow lands, so
    // never point it back at the post or the two pages would loop.
    const isHomeBack = href === "/" && window.location.pathname !== "/mirendil-lor-preview/news/";
    if (from.origin === window.location.origin && from.pathname !== window.location.pathname) {
      if (from.pathname === "/" && isPostBack) {
        backLink.setAttribute("href", "/");
        backLink.setAttribute("aria-label", "Back to home");
      } else if (from.pathname === SERIES_A_PATH && (isPostBack || isHomeBack)) {
        backLink.setAttribute("href", SERIES_A_PATH);
        backLink.setAttribute("aria-label", "Back to Mirendil Raises $1B to Democratize Frontier AI R&D");
      }
    }
  } catch (_) {
    /* malformed referrer: keep the default */
  }
}

// ── Scroll-spy: highlight the nav item for the section in view ────
const navItems = Array.from(document.querySelectorAll(".nav__item"));
const sections = navItems
  .map((item) => document.getElementById(item.dataset.target))
  .filter(Boolean);

const setActive = (id) => {
  navItems.forEach((item) =>
    item.classList.toggle("is-active", item.dataset.target === id)
  );
};

const firstId = sections.length ? sections[0].id : null;
const lastId = sections.length ? sections[sections.length - 1].id : null;

// True when the page is scrolled to (or within a pixel of) the very bottom.
const atBottom = () =>
  window.innerHeight + Math.ceil(window.scrollY) >=
  document.documentElement.scrollHeight - 1;

// When a nav item is clicked we lock its active state (since short sections
// near the bottom all settle at the same scroll position, the scroll position
// alone can't tell which one the user meant). A real user-initiated scroll
// releases the lock so the scroll-spy can take over again.
let lockedId = null;
const releaseLock = () => {
  lockedId = null;
};
["wheel", "touchstart", "keydown"].forEach((evt) =>
  window.addEventListener(evt, releaseLock, { passive: true })
);

const observer = new IntersectionObserver(
  (entries) => {
    if (lockedId) return;
    // The last (short) section may never reach the viewport centre, so when
    // we hit the bottom of the page, keep its nav item active.
    if (atBottom() && lastId) {
      setActive(lastId);
      return;
    }
    entries
      .filter((e) => e.isIntersecting)
      .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
      .slice(0, 1)
      .forEach((e) => setActive(e.target.id));
  },
  { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.25, 0.5, 1] }
);

sections.forEach((section) => observer.observe(section));

window.addEventListener(
  "scroll",
  () => {
    if (lockedId) return;
    if (atBottom() && lastId) setActive(lastId);
  },
  { passive: true }
);

// Smooth-scroll for in-page nav links, with immediate + sticky active feedback.
  navItems.forEach((item) => {
    item.addEventListener("click", (event) => {
      const id = item.dataset.target;
      const target = id && document.getElementById(id);
      if (!target) return;
      // Off-page links (e.g. News → /news/) keep scroll-spy highlighting via
      // data-target, but navigate normally instead of scrolling in-place.
      const href = item.getAttribute("href") || "";
      if (href && !href.startsWith("#")) return;
      event.preventDefault();
      lockedId = id;
      setActive(id);

      if (id === lastId) {
        // Last section: scroll all the way to the bottom of the page.
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: "smooth",
        });
      } else if (id === firstId) {
        // First section (Mirendil): back to the top.
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        // Middle section: rest it at the bottom of the viewport with
        // only a sliver of the following section showing.
        const peek = 120;
        const bottomDoc = target.getBoundingClientRect().bottom + window.scrollY;
        const top = Math.max(0, bottomDoc - window.innerHeight + peek);
        window.scrollTo({ top, behavior: "smooth" });
      }
    });
  });

