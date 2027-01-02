(() => {
  const form = document.getElementById("article-search-form");
  const input = document.getElementById("article-search-input");
  const clear = document.getElementById("article-search-clear");
  const status = document.getElementById("article-search-status");
  const empty = document.getElementById("article-search-empty");
  const list = document.querySelector(".article-list");
  if (!form || !input || !clear || !status || !empty || !list) return;

  const isUrdu = document.documentElement.lang.toLowerCase().startsWith("ur");
  const originalNodes = [...list.childNodes];
  let pagefind = null;
  let requestNumber = 0;
  let fallback = false;

  function restoreList() {
    list.replaceChildren(...originalNodes);
    empty.style.display = "none";
    status.textContent = isUrdu
      ? originalNodes.filter(node => node.nodeType === Node.ELEMENT_NODE).length + " مضامین"
      : originalNodes.filter(node => node.nodeType === Node.ELEMENT_NODE).length + " articles";
  }

  function localFallback(query) {
    fallback = true;
    const cards = [...list.querySelectorAll(":scope > a")];
    let visible = 0;
    cards.forEach(card => {
      const match = !query || card.textContent.toLocaleLowerCase().includes(query.toLocaleLowerCase());
      card.hidden = !match;
      if (match) visible++;
    });
    empty.style.display = query && visible === 0 ? "block" : "none";
    status.textContent = isUrdu
      ? visible + " متعلقہ مضامین"
      : visible + " matching articles";
  }

  async function getPagefind() {
    if (!pagefind) {
      const module = await import("/pagefind/pagefind.js");
      await module.init();
      pagefind = module;
    }
    return pagefind;
  }

  async function search() {
    const query = input.value.trim();
    const currentRequest = ++requestNumber;
    if (!query) {
      fallback = false;
      restoreList();
      return;
    }

    status.textContent = isUrdu ? "تلاش جاری ہے…" : "Searching…";
    empty.style.display = "none";

    try {
      const engine = await getPagefind();
      const response = await engine.search(query);
      if (currentRequest !== requestNumber) return;

      const records = await Promise.all(response.results.slice(0, 30).map(result => result.data()));
      if (currentRequest !== requestNumber) return;

      const cards = records.map(record => {
        const card = document.createElement("a");
        card.className = "article-card";
        card.href = record.url;
        const heading = document.createElement("h2");
        heading.textContent = record.meta?.title || record.title || record.url;
        const excerpt = document.createElement("p");
        const parsed = new DOMParser().parseFromString(record.excerpt || "", "text/html");
        excerpt.textContent = parsed.body.textContent || "";
        card.append(heading, excerpt);
        return card;
      });

      list.replaceChildren(...cards);
      empty.style.display = cards.length ? "none" : "block";
      status.textContent = isUrdu
        ? cards.length + " نتائج"
        : cards.length + " results";
      fallback = false;
    } catch (error) {
      if (currentRequest !== requestNumber) return;
      restoreList();
      localFallback(query);
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    search();
  });
  input.addEventListener("input", search);
  clear.addEventListener("click", () => {
    input.value = "";
    requestNumber++;
    fallback = false;
    restoreList();
    input.focus();
  });

  restoreList();
})();