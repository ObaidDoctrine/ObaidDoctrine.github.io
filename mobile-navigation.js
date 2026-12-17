(() => {
  "use strict";

  const MOBILE_BREAKPOINT = 760;

  function isMobile() {
    return window.matchMedia("(max-width:" + MOBILE_BREAKPOINT + "px)").matches;
  }

  function setBodyLock(locked) {
    if (!isMobile()) {
      document.documentElement.classList.remove("od-mobile-menu-open");
      document.body.classList.remove("od-mobile-menu-open");
      return;
    }
    document.documentElement.classList.toggle("od-mobile-menu-open", locked);
    document.body.classList.toggle("od-mobile-menu-open", locked);
  }

  function closeDetails(details) {
    if (!details) return;
    details.removeAttribute("open");
    const summary = details.querySelector(":scope > summary");
    if (summary) summary.setAttribute("aria-expanded", "false");
    setBodyLock(false);
  }

  function initExistingMobile(details) {
    const summary = details.querySelector(":scope > summary");
    if (!summary) return;

    // Never allow a server-rendered/open <details> menu to cover the page on mobile.
    if (isMobile() && details.open) {
      details.removeAttribute("open");
    }
    summary.setAttribute("aria-expanded", details.open ? "true" : "false");
    setBodyLock(false);

    summary.addEventListener("click", () => {
      requestAnimationFrame(() => {
        summary.setAttribute("aria-expanded", details.open ? "true" : "false");
        setBodyLock(details.open);
      });
    });

    details.addEventListener("toggle", () => {
      summary.setAttribute("aria-expanded", details.open ? "true" : "false");
      setBodyLock(details.open);
    });

    details.querySelectorAll(".mobile-panel a").forEach(link => {
      link.addEventListener("click", () => closeDetails(details));
    });
  }

  function initLegacyNav(header, nav) {
    if (header.querySelector(":scope > .od-mobile-nav-toggle")) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "od-mobile-nav-toggle";
    button.setAttribute("aria-label", "Open navigation menu");
    button.setAttribute("aria-expanded", "false");
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

    nav.classList.add("od-legacy-mobile-nav");
    nav.setAttribute("aria-hidden", isMobile() ? "true" : "false");
    header.insertBefore(button, nav);

    const setOpen = open => {
      nav.classList.toggle("od-mobile-nav-open", open);
      button.classList.toggle("od-mobile-nav-open", open);
      button.setAttribute("aria-expanded", open ? "true" : "false");
      button.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
      nav.setAttribute("aria-hidden", open || !isMobile() ? "false" : "true");
      setBodyLock(open);
    };

    button.addEventListener("click", () => setOpen(!nav.classList.contains("od-mobile-nav-open")));

    nav.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("click", event => {
      if (!isMobile() || !nav.classList.contains("od-mobile-nav-open")) return;
      if (!header.contains(event.target)) setOpen(false);
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") setOpen(false);
    });

    window.addEventListener("resize", () => {
      if (!isMobile()) setOpen(false);
      else if (!nav.classList.contains("od-mobile-nav-open")) nav.setAttribute("aria-hidden", "true");
    });
  }

  function initLanguageSwitch() {
    if (document.querySelector(".od-side-menu")) return;

    const path = window.location.pathname || "/";
    const isUrdu = path === "/ur" || path.startsWith("/ur/");
    const prefix = isUrdu ? "/ur" : "";

    // Keep the visible language selector in the current page language.
    document.querySelectorAll(".site-header .lang a, .site-header .od-language-switch a").forEach(link => {
      const targetIsUrdu = /^(?:\/ur(?:\/|$))/.test(new URL(link.href, window.location.origin).pathname);
      link.textContent = isUrdu ? (targetIsUrdu ? "اردو" : "انگریزی") : (targetIsUrdu ? "Urdu" : "English");
    });

    // Normalize legacy header language links as well as the modern selector.
    document.querySelectorAll(".site-header a[href]").forEach(link => {
      const text = link.textContent.trim();
      if (isUrdu && text === "English") link.textContent = "انگریزی";
      if (!isUrdu && text === "اردو") link.textContent = "Urdu";
    });

    // Translate the repeated English brand strapline on Urdu pages.
    if (isUrdu) {
      document.querySelectorAll(".site-header .brand small").forEach(node => {
        if (/BETTER\s+MIND/i.test(node.textContent)) {
          node.textContent = "بہتر ذہن • بہتر کردار • بہتر زندگی";
        }
      });
    }

    const label = isUrdu ? {
      menu: "مینو کھولیں", close: "مینو بند کریں", home: "ہوم", psychology: "نفسیات",
      behaviour: "انسانی رویّے", relationships: "تعلقات", family: "شادی اور خاندان",
      articles: "مضامین", tests: "مائنڈ ٹیسٹس", research: "تحقیق", about: "ہمارے بارے میں",
      contact: "رابطہ", privacy: "پرائیویسی پالیسی", terms: "شرائط و ضوابط",
      language: "زبان تبدیل کریں", other: "انگریزی"
    } : {
      menu: "Open menu", close: "Close menu", home: "Home", psychology: "Psychology",
      behaviour: "Human Behaviour", relationships: "Relationships", family: "Marriage & Family",
      articles: "Articles", tests: "Mind Tests", research: "Research Insights", about: "About",
      contact: "Contact", privacy: "Privacy Policy", terms: "Terms & Conditions",
      language: "Language", other: "Urdu"
    };

    const englishPath = isUrdu ? path.replace(/^\/ur(?=\/|$)/, "") || "/" : path;
    const urduPath = isUrdu ? path : (path === "/" ? "/ur/" : "/ur" + path);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "od-side-menu-toggle";
    button.setAttribute("aria-label", label.menu);
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "od-side-menu-panel");
    button.innerHTML = '<span aria-hidden="true">☰</span><small>' + (isUrdu ? "مینو" : "Menu") + '</small>';

    // Reuse the language switch already present in the site header.
    // Inject a floating switch only on legacy pages that do not have one.
    const hasNativeLanguageSwitch = !!document.querySelector(".site-header .lang, .site-header .od-language-switch");
    let languageBar = null;
    if (!hasNativeLanguageSwitch) {
      languageBar = document.createElement("div");
      languageBar.className = "od-visible-language-switch";
      languageBar.setAttribute("aria-label", "Choose language");
      languageBar.innerHTML = '<a href="' + englishPath + '"' + (!isUrdu ? ' aria-current="page"' : '') + '>' + (isUrdu ? 'انگریزی' : 'English') + '</a><a href="' + urduPath + '"' + (isUrdu ? ' aria-current="page"' : '') + '>' + (isUrdu ? 'اردو' : 'Urdu') + '</a>';
    }

    const overlay = document.createElement("div");
    overlay.className = "od-side-menu-overlay";
    overlay.hidden = true;

    const panel = document.createElement("aside");
    panel.className = "od-side-menu";
    panel.id = "od-side-menu-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "od-side-menu-heading");
    panel.setAttribute("aria-label", "OBAID DOCTRINE navigation");
    panel.setAttribute("dir", isUrdu ? "rtl" : "ltr");
    panel.hidden = true;
    const links = [
      ["home", prefix + "/"], ["psychology", prefix + "/psychology/"],
      ["behaviour", prefix + "/human-behaviour/"], ["relationships", prefix + "/relationships/"],
      ["family", prefix + "/marriage-family/"], ["articles", prefix + "/articles/"],
      ["tests", prefix + "/mind-tests/"], ["research", prefix + "/research-insights/"],
      ["about", prefix + "/about/"], ["contact", prefix + "/contact/"],
      ["privacy", prefix + "/privacy-policy/"], ["terms", prefix + "/terms-and-conditions/"]
    ];
    panel.innerHTML = '<div class="od-side-menu-heading" id="od-side-menu-heading"><strong>OBAID DOCTRINE</strong><button type="button" class="od-side-menu-close" aria-label="' + label.close + '">×</button></div>' +
      '<nav>' + links.map(item => '<a href="' + item[1] + '">' + label[item[0]] + '</a>').join("") + '</nav>' +
      '<div class="od-side-menu-languages"><span>' + label.language + '</span><a href="' + englishPath + '">' + (isUrdu ? 'انگریزی' : 'English') + '</a><a href="' + urduPath + '">' + (isUrdu ? 'اردو' : 'Urdu') + '</a></div>';

    const style = document.createElement("style");
    style.textContent = `
      .od-side-menu-toggle {
        position:fixed!important; right:12px!important; top:12px!important; z-index:2147483000!important;
        display:flex!important; flex-direction:column!important; align-items:center!important; justify-content:center!important;
        gap:3px!important; width:52px!important; min-height:54px!important; padding:7px 5px!important;
        border:1px solid rgba(244,119,33,.32)!important; border-radius:16px!important; background:#fff!important;
        color:#171717!important; box-shadow:0 4px 18px rgba(0,0,0,.18)!important; cursor:pointer!important;
        font:700 20px/1 system-ui,sans-serif!important;
      }
      .od-side-menu-toggle small { font-size:10px!important; line-height:1.2!important; }
      .od-visible-language-switch {
        position:fixed!important; top:18px!important; right:72px!important; z-index:2147483000!important;
        display:flex!important; align-items:center!important; gap:4px!important; padding:4px!important;
        border:1px solid rgba(244,119,33,.30)!important; border-radius:13px!important;
        background:#fff!important; box-shadow:0 4px 18px rgba(0,0,0,.14)!important;
        font:700 12px/1.2 system-ui,sans-serif!important;
      }
      .od-visible-language-switch a {
        display:block!important; padding:8px 9px!important; border-radius:9px!important;
        color:#171717!important; text-decoration:none!important; white-space:nowrap!important;
      }
      .od-visible-language-switch a[aria-current="page"] { background:#FFF0E5!important; }

      .od-side-menu-overlay { position:fixed!important; inset:0!important; z-index:2147483001!important; background:rgba(23,23,23,.48)!important; }
      .od-side-menu {
        position:fixed!important; z-index:2147483002!important; top:0!important; right:0!important; bottom:0!important;
        width:min(330px,86vw)!important; max-height:100dvh!important; overflow-y:auto!important; box-sizing:border-box!important;
        padding:18px!important; background:#FFFAF5!important; color:#24201D!important; box-shadow:-12px 0 35px rgba(0,0,0,.2)!important;
        font:500 15px/1.5 system-ui,sans-serif!important; direction:${isUrdu ? "rtl" : "ltr"}!important;
      }
      .od-side-menu[hidden], .od-side-menu-overlay[hidden] { display:none!important; }
      .od-side-menu-heading { display:flex!important; justify-content:space-between!important; align-items:center!important; gap:12px!important; padding:4px 0 16px!important; border-bottom:1px solid #EAD8C9!important; color:#171717!important; }
      .od-side-menu-close { width:38px!important; height:38px!important; border:0!important; border-radius:10px!important; background:#FFF0E5!important; color:#171717!important; font-size:28px!important; cursor:pointer!important; }
      .od-side-menu nav { display:flex!important; flex-direction:column!important; gap:5px!important; padding:14px 0!important; }
      .od-side-menu nav a { display:block!important; padding:10px 12px!important; border-radius:10px!important; color:#171717!important; background:#fff!important; text-decoration:none!important; font-size:14px!important; font-weight:700!important; }
      .od-side-menu nav a:hover { background:#FFF0E5!important; }
      .od-side-menu-languages { display:flex!important; flex-wrap:wrap!important; align-items:center!important; gap:8px!important; padding-top:14px!important; border-top:1px solid #EAD8C9!important; font-size:13px!important; }
      .od-side-menu-languages span { flex-basis:100%!important; font-weight:800!important; }
      .od-side-menu-languages a { padding:8px 11px!important; border-radius:9px!important; background:#F47721!important; color:#171717!important; text-decoration:none!important; font-weight:800!important; }
      @media(max-width:760px){ .od-side-menu-toggle { right:8px!important; top:12px!important; width:46px!important; min-height:50px!important; border-radius:14px!important; } .od-visible-language-switch { right:62px!important; top:17px!important; } .od-visible-language-switch a { padding:8px 7px!important; } }
    `;
    document.head.appendChild(style);
    document.body.appendChild(button);
    if (languageBar) document.body.appendChild(languageBar);
    document.body.appendChild(overlay);
    document.body.appendChild(panel);

    const setOpen = open => {
      const wasOpen = !panel.hidden;
      panel.hidden = !open;
      overlay.hidden = !open;
      button.setAttribute("aria-expanded", open ? "true" : "false");
      button.setAttribute("aria-label", open ? label.close : label.menu);
      button.innerHTML = open ? '<span aria-hidden="true">×</span><small>' + (isUrdu ? "بند" : "Close") + '</small>' : '<span aria-hidden="true">☰</span><small>' + (isUrdu ? "مینو" : "Menu") + '</small>';
      document.body.style.overflow = open ? "hidden" : "";
      if (open) {
        requestAnimationFrame(() => panel.querySelector(".od-side-menu-close")?.focus());
      } else if (wasOpen) {
        button.focus();
      }
    };
    button.addEventListener("click", () => setOpen(panel.hidden));
    panel.querySelector(".od-side-menu-close").addEventListener("click", () => setOpen(false));
    overlay.addEventListener("click", () => setOpen(false));
    panel.querySelectorAll("a").forEach(link => link.addEventListener("click", () => setOpen(false)));
    document.addEventListener("keydown", event => {
      if (panel.hidden) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = [...panel.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')]
        .filter(el => !el.hasAttribute("hidden") && el.getAttribute("aria-hidden") !== "true");
      if (!focusable.length) {
        event.preventDefault();
        panel.querySelector(".od-side-menu-close")?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function init() {
    initLanguageSwitch();
    document.querySelectorAll(".site-header").forEach(header => {
      const details = header.querySelector(":scope > details.mobile");
      if (details) {
        initExistingMobile(details);
        return;
      }

      const nav = header.querySelector(":scope > nav");
      if (nav) initLegacyNav(header, nav);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();

/* OBAID DOCTRINE — accessible page-specific visual covers (2026-12-17). */
(() => {
  "use strict";
  const covers = {
  "/psychology": {
    "src": "/assets/visuals/psychology-en.svg",
    "alt": "An original scientific illustration of the mind, neural connections and mental processes."
  },
  "/human-behaviour": {
    "src": "/assets/visuals/human-behaviour-en.svg",
    "alt": "An illustration of a person shaped by surrounding context and behavioural influences."
  },
  "/relationships": {
    "src": "/assets/visuals/relationships-en.svg",
    "alt": "An illustration of two people connected through communication and mutual understanding."
  },
  "/marriage-family": {
    "src": "/assets/visuals/marriage-family-en.svg",
    "alt": "An illustration of family relationships, care and a shared home."
  },
  "/self-improvement": {
    "src": "/assets/visuals/self-improvement-en.svg",
    "alt": "An illustration of gradual personal growth, learning and developing habits."
  },
  "/society-life": {
    "src": "/assets/visuals/society-life-en.svg",
    "alt": "An illustration of people, communities and the social structures around everyday life."
  },
  "/research-insights": {
    "src": "/assets/visuals/research-insights-en.svg",
    "alt": "An illustration of research evidence, data inspection and careful analysis."
  },
  "/ur/psychology": {
    "src": "/assets/visuals/psychology-ur.svg",
    "alt": "ذہن، دماغی روابط اور نفسیاتی عمل کی وضاحتی تصویر۔"
  },
  "/ur/human-behaviour": {
    "src": "/assets/visuals/human-behaviour-ur.svg",
    "alt": "انسانی رویے اور اس پر اثر انداز ہونے والے حالات کی وضاحتی تصویر۔"
  },
  "/ur/relationships": {
    "src": "/assets/visuals/relationships-ur.svg",
    "alt": "باہمی گفتگو، تعلق اور ایک دوسرے کو سمجھنے کی وضاحتی تصویر۔"
  },
  "/ur/marriage-family": {
    "src": "/assets/visuals/marriage-family-ur.svg",
    "alt": "خاندانی تعلقات، دیکھ بھال اور مشترکہ گھر کی وضاحتی تصویر۔"
  },
  "/ur/self-improvement": {
    "src": "/assets/visuals/self-improvement-ur.svg",
    "alt": "ذاتی نشوونما، سیکھنے اور بہتر عادات اپنانے کی وضاحتی تصویر۔"
  },
  "/ur/society-life": {
    "src": "/assets/visuals/society-life-ur.svg",
    "alt": "افراد، برادریوں اور معاشرتی ڈھانچوں کی وضاحتی تصویر۔"
  },
  "/ur/research-insights": {
    "src": "/assets/visuals/research-insights-ur.svg",
    "alt": "تحقیقی شواہد، اعداد و شمار اور محتاط تجزیے کی وضاحتی تصویر۔"
  },
  "/learning-lab.html": {
    "src": "/assets/visuals/learning-lab-en.svg",
    "alt": "An illustration of an open book and a light that represents learning and discovery."
  },
  "/learning-lab": {
    "src": "/assets/visuals/learning-lab-en.svg",
    "alt": "An illustration of an open book and a light that represents learning and discovery."
  },
  "/mind-tests/communication-style": {
    "src": "/assets/mind-tests/communication-style.png",
    "alt": "communication style educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  },
  "/mind-tests/conflict-style": {
    "src": "/assets/mind-tests/conflict-style.png",
    "alt": "conflict style educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  },
  "/mind-tests/decision-making-style": {
    "src": "/assets/mind-tests/decision-making-style.png",
    "alt": "decision making style educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  },
  "/mind-tests/emotional-intelligence": {
    "src": "/assets/mind-tests/emotional-intelligence.png",
    "alt": "emotional intelligence educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  },
  "/mind-tests/motivation-goals": {
    "src": "/assets/mind-tests/motivation-goals.png",
    "alt": "motivation goals educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  },
  "/mind-tests/personality-traits": {
    "src": "/assets/mind-tests/personality-traits.png",
    "alt": "personality traits educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  },
  "/mind-tests/relationship-communication": {
    "src": "/assets/mind-tests/relationship-communication.png",
    "alt": "relationship communication educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  },
  "/mind-tests/resilience-adaptability": {
    "src": "/assets/mind-tests/resilience-adaptability.png",
    "alt": "resilience adaptability educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  },
  "/mind-tests/self-awareness": {
    "src": "/assets/mind-tests/self-awareness.png",
    "alt": "self awareness educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  },
  "/mind-tests/stress-response": {
    "src": "/assets/mind-tests/stress-response.png",
    "alt": "stress response educational self-reflection test cover.",
    "width": 1200,
    "height": 630
  }
};

  const urTestCovers = {
    "/ur/mind-tests/emotional-intelligence": { src: "/assets/visuals/mind-test-emotional-intelligence-ur.svg", alt: "جذبات کو پہچاننے، سمجھنے اور مناسب جواب دینے کی تعلیمی مشق۔" },
    "/ur/mind-tests/communication-style": { src: "/assets/visuals/mind-test-communication-style-ur.svg", alt: "گفتگو اور اظہار کے مختلف انداز سمجھنے کی تعلیمی مشق۔" },
    "/ur/mind-tests/self-awareness": { src: "/assets/visuals/mind-test-self-awareness-ur.svg", alt: "اپنے خیالات، احساسات اور رویوں کو پہچاننے کی تعلیمی مشق۔" },
    "/ur/mind-tests/conflict-style": { src: "/assets/visuals/mind-test-conflict-style-ur.svg", alt: "اختلاف کے دوران ردعمل اور حل کے انداز سمجھنے کی تعلیمی مشق۔" },
    "/ur/mind-tests/motivation-goals": { src: "/assets/visuals/mind-test-motivation-goals-ur.svg", alt: "مقاصد، حوصلے اور پیش رفت کے انداز سمجھنے کی تعلیمی مشق۔" },
    "/ur/mind-tests/stress-response": { src: "/assets/visuals/mind-test-stress-response-ur.svg", alt: "دباؤ کے دوران اپنے ردعمل کو سمجھنے کی تعلیمی مشق۔" },
    "/ur/mind-tests/resilience-adaptability": { src: "/assets/visuals/mind-test-resilience-adaptability-ur.svg", alt: "مشکل حالات سے سنبھلنے اور تبدیلی سے مطابقت کی تعلیمی مشق۔" },
    "/ur/mind-tests/decision-making-style": { src: "/assets/visuals/mind-test-decision-making-style-ur.svg", alt: "فیصلہ سازی کے انداز اور ترجیحات سمجھنے کی تعلیمی مشق۔" },
    "/ur/mind-tests/relationship-communication": { src: "/assets/visuals/mind-test-relationship-communication-ur.svg", alt: "تعلقات میں گفتگو اور باہمی سمجھ بوجھ کے انداز کی تعلیمی مشق۔" },
    "/ur/mind-tests/personality-traits": { src: "/assets/visuals/mind-test-personality-traits-ur.svg", alt: "شخصیت کے عمومی رجحانات پر غور کرنے کی تعلیمی مشق۔" }
  };
  const rawPath = window.location.pathname || "/";
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath;
  const item = covers[path] || urTestCovers[path];
  if (!item) return;
  const isLearningLab = path === "/learning-lab.html" || path === "/learning-lab";
  const hero = isLearningLab
    ? document.querySelector("main.wrap")
    : document.querySelector("main .page-hero, main .pillar-hero, main .hero");
  if (!hero || hero.querySelector(".od-visual-figure")) return;
  const figure = document.createElement("figure");
  figure.className = "od-visual-figure";
  const image = document.createElement("img");
  image.src = item.src; image.alt = item.alt;
  image.width = item.width || 1200; image.height = item.height || 675;
  image.loading = "eager"; image.decoding = "async";
  image.setAttribute("fetchpriority", "high");
  figure.appendChild(image);
  if (isLearningLab) {
    hero.classList.add("od-lab-has-visual");
    const lead = hero.querySelector(":scope > .lead");
    if (lead) lead.after(figure); else hero.prepend(figure);
  } else {
    hero.classList.add("od-has-visual");
    hero.appendChild(figure);
  }
})();
