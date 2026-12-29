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
