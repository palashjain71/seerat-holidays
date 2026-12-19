// ===== Business settings (edit here) =====
const WHATSAPP_NUMBER = "918700799360"; // country code + number, no spaces

// WhatsApp links with a prefilled message
document.querySelectorAll("[data-wa]").forEach((el) => {
  el.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(el.dataset.wa)}`;
  el.target = "_blank";
  el.rel = "noopener";
});

// Show a labelled placeholder when a photo file is not added yet
document.querySelectorAll(".photo img").forEach((img) => {
  const markMissing = () => img.closest(".photo").classList.add("missing");
  if (img.complete && img.naturalWidth === 0) markMissing();
  img.addEventListener("error", markMissing);
});

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Background class videos: respect reduced motion, and pause when off screen to save battery and data
document.querySelectorAll("video[autoplay]").forEach((v) => {
  if (reduceMotion) { v.removeAttribute("autoplay"); v.pause(); return; }
  new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause())).observe(v);
});

// Mobile menu
const toggle = document.querySelector(".menu-toggle");
const menu = document.getElementById("mobile-menu");
function setMenu(open) {
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  document.body.style.overflow = open ? "hidden" : "";
  if (open) {
    menu.hidden = false;
    const items = menu.querySelectorAll("li");
    const step = Math.min(60, 400 / items.length);
    items.forEach((li, i) => (li.style.transitionDelay = `${i * step}ms`));
    requestAnimationFrame(() => menu.classList.add("open"));
  } else {
    menu.classList.remove("open");
    setTimeout(() => (menu.hidden = true), 300);
  }
}
toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) setMenu(false); });

// Section reveal, once
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("in");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((el) => {
  if (reduceMotion) el.classList.add("in"); else revealObserver.observe(el);
});

// Tagline: words light up one at a time as they cross a trigger line
document.querySelectorAll("[data-reveal-words]").forEach((el) => {
  const words = el.textContent.trim().split(/\s+/);
  // Words listed in data-accent light up in gold instead of white
  const accent = new Set((el.dataset.accent || "").split(/\s+/).filter(Boolean));
  el.innerHTML = words.map((w) => `<span class="word${accent.has(w) ? " accent" : ""}">${w}</span>`).join(" ");
  if (reduceMotion) return;
  const wordObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("on");
        wordObserver.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -40% 0px" });
  el.querySelectorAll(".word").forEach((w) => wordObserver.observe(w));
});

// Highlight the current section in the nav
const navLinks = [...document.querySelectorAll(".nav-links a")];
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `/#${entry.target.id}`));
    }
  });
}, { rootMargin: "-45% 0px -50% 0px" });
["services", "reviews"].forEach((id) => {
  const s = document.getElementById(id);
  if (s) sectionObserver.observe(s);
});

document.getElementById("year").textContent = new Date().getFullYear();

// Live Instagram feed: shows the latest posts from /api/instagram (Behold feed, cached 6 hours).
// The section stays hidden if the feed is not set up or unavailable, so visitors never see an empty box.
(function instagramFeed() {
  const section = document.getElementById("instagram-live");
  const grid = section && section.querySelector("[data-insta-grid]");
  if (!grid) return;

  const load = () =>
    fetch("/api/instagram", { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const posts = (data && Array.isArray(data.posts) ? data.posts : []).filter((p) => p && p.url && p.image);
        if (posts.length < 3) return; // too few to look good: keep the section hidden
        const count = posts.length >= 6 ? 6 : 3; // full rows on desktop (3 columns)

        grid.replaceChildren(...posts.slice(0, count).map((p) => {
          const a = document.createElement("a");
          a.className = "insta-post";
          a.href = p.url;
          a.target = "_blank";
          a.rel = "noopener";
          a.setAttribute("aria-label", `Open on Instagram: ${p.alt}`);

          const img = document.createElement("img");
          img.src = p.image;
          img.alt = p.alt;
          img.width = p.width;
          img.height = p.height;
          img.loading = "lazy";
          img.decoding = "async";
          img.addEventListener("load", () => img.classList.add("loaded"));
          img.addEventListener("error", () => a.remove());
          a.append(img);

          if (p.isVideo || p.isReel || p.isCarousel) {
            const badge = document.createElement("span");
            badge.className = "insta-badge";
            badge.setAttribute("aria-hidden", "true");
            const icon = document.createElement("i");
            icon.className = p.isCarousel ? "ph-fill ph-copy" : "ph-fill ph-play";
            badge.append(icon);
            a.append(badge);
          }
          return a;
        }));

        if (data.username) {
          section.querySelectorAll("[data-insta-handle]").forEach((el) => (el.textContent = `@${data.username}`));
          section.querySelectorAll("[data-insta-profile]").forEach((el) => (el.href = data.profileUrl));
        }
        section.hidden = false;
        if (!reduceMotion) {
          section.classList.add("reveal");
          requestAnimationFrame(() => requestAnimationFrame(() => section.classList.add("in")));
        }
      })
      .catch(() => {}); // network problem: keep hidden

  // Don't compete with the hero on first load
  if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 2500 });
  else setTimeout(load, 1200);
})();

// Trip planner: checks the fields, then opens WhatsApp with the details written out
(function planner() {
  const form = document.getElementById("plan-form");
  if (!form) return;
  const when = form.elements.when, now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    when.add(new Option(d.toLocaleDateString("en-IN", { month: "short", year: "numeric" })));
  }
  const here = location.pathname.match(/^\/tours\/([a-z]+)$/);
  if (here) [...form.elements.to.options].forEach((o) => { if (o.text.toLowerCase() === here[1]) o.selected = true; });

  const check = (f) => {
    const bad = !f.checkValidity() || !f.value.trim();
    const msg = f.closest(".field").querySelector(".error");
    msg.hidden = !bad;
    msg.id = f.id + "-error";
    if (bad) f.setAttribute("aria-describedby", msg.id); else f.removeAttribute("aria-describedby");
    f.setAttribute("aria-invalid", String(bad));
    return !bad;
  };
  // The floating WhatsApp button would cover the send button, so it steps aside here
  const float = document.querySelector(".wa-float");
  new IntersectionObserver(([e]) => float.classList.toggle("away", e.isIntersecting)).observe(form);

  const fields = [...form.querySelectorAll("[required]")];
  fields.forEach((f) => f.addEventListener("change", () => check(f)));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const bad = fields.filter((f) => !check(f));
    if (bad.length) { bad[0].focus(); return; }
    const v = (n) => form.elements[n].value.trim();
    const text = ["Hi Seerat Holidays, I want a trip quote.", "Destination: " + v("to"), "Month: " + v("when"), "Travellers: " + v("people"), "Starting from: " + v("from"), v("note") && "Notes: " + v("note")].filter(Boolean).join("\n");
    window.open("https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(text), "_blank", "noopener");
  });
})();
