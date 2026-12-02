/* KORIDOR — dil seçimi, menüler, sayfa yönlendirme, sektör dosyaları, önizleme ve form gönderimi */

(function () {
  const SUPPORTED = ["tr", "en", "ru"];

  function storedLang() {
    try { return localStorage.getItem("koridor-lang"); } catch (e) { return null; }
  }
  function storeLang(lang) {
    try { localStorage.setItem("koridor-lang", lang); } catch (e) { /* tarayıcı izin vermiyorsa sorun değil */ }
  }

  function pickInitialLang() {
    const fromUrl = new URLSearchParams(location.search).get("lang");
    if (SUPPORTED.includes(fromUrl)) return fromUrl;
    const saved = storedLang();
    if (SUPPORTED.includes(saved)) return saved;
    const browser = (navigator.language || "tr").slice(0, 2).toLowerCase();
    if (browser === "ru") return "ru";
    if (browser === "tr") return "tr";
    return "en";
  }

  function applyLang(lang) {
    const dict = I18N[lang] || I18N.tr;
    document.documentElement.lang = lang;

    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      const key = el.getAttribute("data-i18n");
      if (dict[key] !== undefined) el.textContent = dict[key];
    });
    document.querySelectorAll("[data-i18n-html]").forEach(function (el) {
      const key = el.getAttribute("data-i18n-html");
      if (dict[key] !== undefined) el.innerHTML = dict[key];
    });

    const titleKey = document.body.getAttribute("data-title-key") || "meta.title";
    if (dict[titleKey]) document.title = dict[titleKey];
    const meta = document.querySelector('meta[name="description"]');
    if (meta && dict["meta.desc"]) meta.setAttribute("content", dict["meta.desc"]);

    document.querySelectorAll(".lang-switch button").forEach(function (b) {
      b.classList.toggle("active", b.dataset.lang === lang);
      b.setAttribute("aria-pressed", b.dataset.lang === lang ? "true" : "false");
    });

    const formLang = document.getElementById("form-lang");
    if (formLang) formLang.value = lang;

    storeLang(lang);
    window.__koridorLang = lang;
    document.dispatchEvent(new CustomEvent("koridor:lang", { detail: lang }));
  }

  document.querySelectorAll(".lang-switch button").forEach(function (b) {
    b.addEventListener("click", function () { applyLang(b.dataset.lang); });
  });
  applyLang(pickInitialLang());

  /* Mobil menü */
  const toggle = document.getElementById("menu-toggle");
  const nav = document.getElementById("main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.querySelectorAll("a").forEach(function (a) {
      a.addEventListener("click", function () {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* Sektörler / Koridorlar açılır panelleri (tıklayınca açılır; Esc, dış tıklama ve sayfa değişiminde kapanır) */
  const triggers = Array.from(document.querySelectorAll(".nav-trigger"));
  function closeMenus(except) {
    triggers.forEach(function (b) {
      if (b === except) return;
      b.setAttribute("aria-expanded", "false");
      const panel = document.getElementById(b.getAttribute("aria-controls"));
      if (panel) panel.hidden = true;
    });
    document.body.classList.toggle("mega-open", !!except);
  }
  triggers.forEach(function (b) {
    b.addEventListener("click", function () {
      const open = b.getAttribute("aria-expanded") !== "true";
      closeMenus(open ? b : null);
      b.setAttribute("aria-expanded", open ? "true" : "false");
      const panel = document.getElementById(b.getAttribute("aria-controls"));
      if (panel) panel.hidden = !open;
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    const openBtn = triggers.find(function (b) { return b.getAttribute("aria-expanded") === "true"; });
    if (openBtn) { closeMenus(null); openBtn.focus(); }
  });
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".nav-drop")) closeMenus(null);
  });
  document.querySelectorAll(".mega a").forEach(function (a) {
    a.addEventListener("click", function () { closeMenus(null); });
  });

  /* Çok sayfalı görünüm: URL hash'ine göre yalnızca ilgili sayfayı göster */
  const pages = Array.from(document.querySelectorAll(".page"));
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const ALIASES = { "": "ana-sayfa", "top": "ana-sayfa", "vizyon": "vizyonumuz", "hedefler": "hedeflerimiz" };
  const pageIds = pages.map(function (p) { return p.id; });

  const SECTOR_SLUGS = (typeof SECTOR_LIST !== "undefined") ? SECTOR_LIST : [];
  function resolve(hash) {
    let id = decodeURIComponent((hash || "").replace(/^#/, ""));
    if (ALIASES[id] !== undefined) id = ALIASES[id];
    if (id === "sektor" || id === "sektorler") return { page: "sektor", target: null, sector: SECTOR_SLUGS[0] };
    const m = /^sektor-([a-z]+)$/.exec(id);
    if (m && SECTOR_SLUGS.includes(m[1])) return { page: "sektor", target: null, sector: m[1] };
    if (pageIds.includes(id)) return { page: id, target: null };
    const el = id && document.getElementById(id);
    const owner = el && el.closest(".page");
    if (owner) return { page: owner.id, target: el };
    return { page: "ana-sayfa", target: null };
  }

  function showPage(initial) {
    if (!pages.length) return;
    const r = resolve(location.hash);
    pages.forEach(function (p) {
      const on = p.id === r.page;
      p.classList.toggle("active", on);
      p.hidden = !on;
    });
    navLinks.forEach(function (l) {
      const pagesFor = l.dataset.pages ? l.dataset.pages.split(" ") : [(l.getAttribute("href") || "").slice(1)];
      const on = pagesFor.includes(r.page);
      l.classList.toggle("active", on);
      if (l.tagName === "A") { if (on) l.setAttribute("aria-current", "page"); else l.removeAttribute("aria-current"); }
    });
    document.querySelectorAll(".mega a").forEach(function (a) {
      const on = a.getAttribute("href") === location.hash && location.hash !== "";
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    closeMenus(null);
    if (r.page === "sektor") renderSector(r.sector);
    if (r.target) {
      r.target.scrollIntoView({ block: "start" });
    } else {
      window.scrollTo(0, 0);
    }
    if (!initial) {
      const heading = document.querySelector("#" + r.page + " h1, #" + r.page + " h2");
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
    }
  }
  window.addEventListener("hashchange", function () { showPage(false); });

  /* Sektör giriş dosyası: tek şablon, SECTORS verisinden doldurulur */
  let sfSector = SECTOR_SLUGS[0];
  let sfMarket = "ru";
  function tt(key) {
    const dict = I18N[window.__koridorLang] || I18N.tr;
    return dict[key] !== undefined ? dict[key] : (I18N.tr[key] || "");
  }
  function fillList(id, items) {
    const ul = document.getElementById(id);
    if (!ul) return;
    ul.replaceChildren();
    items.forEach(function (txt) { const li = document.createElement("li"); li.textContent = txt; ul.appendChild(li); });
  }
  function renderSector(slug) {
    if (typeof SECTORS === "undefined" || !document.getElementById("sf-title")) return;
    if (slug) sfSector = slug;
    const data = (SECTORS[window.__koridorLang] || SECTORS.tr)[sfSector];
    if (!data) return;
    const name = tt("sec." + sfSector);
    const available = !data.only || data.only === sfMarket;
    document.getElementById("sf-title").textContent = name;
    document.getElementById("sf-intro").textContent = tt("sf.intro").replace("{s}", name);
    document.querySelectorAll(".sf-markets .chip").forEach(function (c) {
      c.setAttribute("aria-pressed", c.dataset.market === sfMarket ? "true" : "false");
    });
    document.getElementById("sf-available").hidden = !available;
    fillList("sf-channels", data.ch);
    const common = sfMarket === "az" ? [1, 2, 3, 4, 5] : [1, 2, 3];
    fillList("sf-checks", data.chk.concat(data[sfMarket] ? [data[sfMarket]] : [], common.map(function (n) { return tt("sf." + sfMarket + ".c" + n); })));
    document.getElementById("sf-scope").textContent = data.ex || tt("sf.scope.default");
    document.getElementById("sf-scope-num").textContent = available ? "03" : "01";
    const na = document.getElementById("sf-na");
    na.hidden = available;
    na.textContent = available ? "" : (data.na || "");
    document.getElementById("sf-toaz").hidden = available;
    const cta = document.getElementById("sf-cta");
    cta.hidden = !available;
    document.getElementById("sf-cta-text").textContent = tt("sf.cta").replace("{s}", name);
    const others = document.getElementById("sf-others");
    others.replaceChildren();
    SECTOR_SLUGS.forEach(function (s) {
      if (s === sfSector) return;
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = "#sektor-" + s;
      a.textContent = tt("sec." + s);
      li.appendChild(a);
      others.appendChild(li);
    });
  }
  document.querySelectorAll(".sf-markets .chip").forEach(function (c) {
    c.addEventListener("click", function () { sfMarket = c.dataset.market; renderSector(); });
  });
  const toAz = document.getElementById("sf-toaz");
  if (toAz) toAz.addEventListener("click", function () { sfMarket = "az"; renderSector(); });
  document.addEventListener("koridor:lang", function () { if (location.hash.indexOf("#sektor") === 0) renderSector(); });

  const MARKET_VALUE = { ru: "rusya", az: "azerbaycan" };
  function prefillForm(values) {
    Object.keys(values).forEach(function (id) {
      const field = document.getElementById(id);
      if (field && values[id]) field.value = values[id];
    });
    const first = document.querySelector('#contact-form input[name="ad-soyad"]');
    if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 300);
  }
  /* Sektör dosyası CTA'sı: ziyaretçi sektörünü kendisi seçtiği için sektör ve pazar alanları doldurulur */
  const sfCta = document.getElementById("sf-cta");
  if (sfCta) sfCta.addEventListener("click", function () {
    prefillForm({ "form-sector-select": sfSector, "form-market": MARKET_VALUE[sfMarket] });
  });
  document.querySelectorAll(".corridor-cta").forEach(function (a) {
    a.addEventListener("click", function () { prefillForm({ "form-market": a.dataset.market }); });
  });

  /* "Size nasıl yardımcı olabiliriz?" kartları: formdaki ihtiyaç alanını önceden seç */
  document.querySelectorAll(".help-card[data-need]").forEach(function (card) {
    card.addEventListener("click", function () {
      const need = document.getElementById("form-need");
      if (need) need.value = card.dataset.need;
      const first = document.querySelector('#contact-form input[name="ad-soyad"]');
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 300);
    });
  });
  showPage(true);

  /* Header: kaydırınca arka plan */
  const header = document.querySelector(".site-header");
  function onScroll() { if (header) header.classList.toggle("scrolled", window.scrollY > 20); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* Form gönderimi (Netlify Forms) */
  const form = document.getElementById("contact-form");
  const status = document.getElementById("form-status");
  if (form && status) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const dict = I18N[window.__koridorLang] || I18N.tr;
      const btn = form.querySelector('button[type="submit"]');
      status.className = "form-status";
      status.textContent = dict["form.sending"];
      if (btn) btn.disabled = true;

      fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(new FormData(form)).toString()
      })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          status.className = "form-status ok";
          status.textContent = dict["form.success"];
          form.reset();
          const formLang = document.getElementById("form-lang");
          if (formLang) formLang.value = window.__koridorLang;
          const formSector = document.getElementById("form-sector");
          if (formSector) formSector.value = "";
        })
        .catch(function () {
          status.className = "form-status err";
          status.textContent = dict["form.error"];
        })
        .finally(function () { if (btn) btn.disabled = false; });
    });
  }

  /* Ürün önizlemesi: sakin ve sabit açılır. Pazar veya sektör değişince sağ panelde 0,8 saniyelik tek satırlık tarama görünür,
     ardından sonuç yumuşakça açılır; soldaki adaylar arasında geçiş beklemesiz ve anındadır. */
  const demoApp = document.getElementById("demo-app");
  const demoBody = document.getElementById("demo-body");
  const sectorTabs = Array.from(document.querySelectorAll("#demo-app [data-sector]"));
  const marketTabs = Array.from(document.querySelectorAll("#demo-app [data-market]"));
  const demoCta = document.getElementById("demo-cta");
  const SECTOR_VALUE = { otel: "otel-mobilyasi", ambalaj: "endustriyel-ambalaj", kimya: "yapi-kimyasallari" };
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const demo = { market: "ru", sector: "kimya", selected: 0, picked: false };
  const SCAN_MS = 800;
  let scanTimer = null;

  function t(key) {
    const dict = I18N[window.__koridorLang] || I18N.tr;
    return dict[key] !== undefined ? dict[key] : (I18N.tr[key] || "");
  }
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function companies() {
    const src = demo.market === "az" ? (typeof DEMO_DATA_AZ !== "undefined" && DEMO_DATA_AZ) : (typeof DEMO_DATA !== "undefined" && DEMO_DATA);
    const data = src && (src[window.__koridorLang] || src.tr);
    return data && data[demo.sector] ? data[demo.sector].companies : [];
  }
  /* Bulgu türü: yaptırım işareti → üst grup; sicil işareti → Rusya'da sicil değişikliği, Azerbaycan'da eksik ortaklık bilgisi */
  function kind(c) {
    if (c.sanc.flag) return "group";
    if (c.reg.flag) return demo.market === "az" ? "owner" : "change";
    return "ok";
  }
  function syncTabs() {
    sectorTabs.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.sector === demo.sector ? "true" : "false"); });
    marketTabs.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.market === demo.market ? "true" : "false"); });
  }

  function panel(c) {
    const k = kind(c);
    const art = el("article", "sim-panel");
    const head = el("header", "sim-head");
    const h3 = el("h3", "sim-name", c.name);
    h3.appendChild(el("span", "sim-code", " · " + c.code));
    head.appendChild(h3);
    head.appendChild(el("p", "sim-meta", c.city + " · " + t("demo.founded") + " " + c.year));
    art.appendChild(head);

    const fit = el("section", "sim-sec");
    fit.appendChild(el("p", "sim-label", t("demo.h.fit")));
    fit.appendChild(el("p", "sim-text", c.fit));
    art.appendChild(fit);

    const risk = el("section", "sim-sec");
    risk.appendChild(el("p", "sim-label", t("demo.h.risk")));
    const line = el("p", "sim-text sim-risk");
    line.appendChild(el("span", "sim-dot " + (k === "ok" ? "ok" : "warn"), ""));
    line.lastChild.setAttribute("aria-hidden", "true");
    line.appendChild(document.createTextNode(t("demo.risk." + k)));
    risk.appendChild(line);
    risk.appendChild(el("p", "sim-stamp", t("demo.stamp." + demo.market) + " · " + t("demo.stamp.scan") + " · " + c.date));
    art.appendChild(risk);

    /* Karar özeti: müşterinin eline geçecek ticari sonuç, tek satır */
    const verdict = el("p", "sim-verdict");
    verdict.appendChild(el("span", "sim-verdict-k", t("demo.verdict")));
    verdict.appendChild(el("span", "sim-verdict-v", t("demo.verdict." + k)));
    art.appendChild(verdict);
    return art;
  }

  function scanLine() {
    const p = el("p", "sim-scan");
    p.setAttribute("role", "status");
    p.appendChild(el("span", "sim-scan-text", t("demo.scan")));
    const bar = el("span", "sim-scan-bar");
    bar.setAttribute("aria-hidden", "true");
    p.appendChild(bar);
    return p;
  }
  function render(scanning) {
    const list = companies();
    if (!list.length || !demoBody) return;
    clearTimeout(scanTimer);
    syncTabs();
    /* Tarama sırasında panel yüksekliği korunur; sayfa zıplamaz */
    const prev = demoBody.querySelector(".sim-slot");
    const prevH = prev ? prev.offsetHeight : 0;
    demoBody.replaceChildren();
    const grid = el("div", "sim-grid");
    const ul = el("ul", "sim-list");
    list.forEach(function (c, i) {
      const k = kind(c);
      const li = el("li");
      const b = el("button", "sim-item");
      b.type = "button";
      b.setAttribute("aria-pressed", i === demo.selected ? "true" : "false");
      const dot = el("span", "sim-dot " + (k === "ok" ? "ok" : "warn"));
      dot.setAttribute("aria-hidden", "true");
      b.appendChild(dot);
      const txt = el("span", "sim-item-text");
      const name = el("span", "sim-item-name", c.name);
      name.appendChild(el("span", "sim-code", " · " + c.code));
      txt.appendChild(name);
      txt.appendChild(el("span", "sim-item-meta", c.city + " · " + t("demo.founded") + " " + c.year));
      txt.appendChild(el("span", "sim-item-status " + (k === "ok" ? "ok" : "warn"), k === "ok" ? t("demo.st.ok") : t("demo.st.flag")));
      b.appendChild(txt);
      b.addEventListener("click", function () { select(i); });
      li.appendChild(b);
      ul.appendChild(li);
    });
    grid.appendChild(ul);
    const slot = el("div", "sim-slot");
    if (scanning) {
      if (prevH) slot.style.minHeight = prevH + "px";
      slot.appendChild(scanLine());
    } else {
      slot.appendChild(panel(list[demo.selected] || list[0]));
    }
    grid.appendChild(slot);
    demoBody.appendChild(grid);
  }
  /* Pazar veya sektör değişimi: önce tarama satırı, 0,8 saniye sonra sonuç (hareket azaltma tercihinde anında) */
  function rescan() {
    if (reduceMotion) { render(); return; }
    render(true);
    scanTimer = setTimeout(function () {
      const slot = demoBody.querySelector(".sim-slot");
      if (!slot) return;
      slot.replaceChildren(panel(companies()[demo.selected] || companies()[0]));
      slot.style.minHeight = "";
    }, SCAN_MS);
  }
  /* Aday seçimi: bekleme yok, panel anında değişir */
  function select(i) {
    if (i === demo.selected && !demoBody.querySelector(".sim-scan")) return;
    clearTimeout(scanTimer);
    demo.selected = i;
    const list = companies();
    demoBody.querySelectorAll(".sim-item").forEach(function (b, j) { b.setAttribute("aria-pressed", j === i ? "true" : "false"); });
    const slot = demoBody.querySelector(".sim-slot");
    if (!slot) { render(); return; }
    slot.style.minHeight = "";
    slot.replaceChildren(panel(list[i]));
  }

  if (demoApp && demoBody) {
    sectorTabs.forEach(function (b) {
      b.addEventListener("click", function () {
        demo.picked = true;
        if (demo.sector === b.dataset.sector) return;
        demo.sector = b.dataset.sector; demo.selected = 0;
        rescan();
      });
    });
    marketTabs.forEach(function (b) {
      b.addEventListener("click", function () {
        if (demo.market === b.dataset.market) return;
        demo.market = b.dataset.market; demo.selected = 0;
        rescan();
      });
    });
    document.addEventListener("koridor:lang", function () { render(); });
    render();
  }
  if (demoCta) {
    demoCta.addEventListener("click", function () {
      const formSector = document.getElementById("form-sector");
      /* Yalnızca ziyaretçi bir sektör seçtiyse kaydedilir; açılıştaki varsayılan sektör veri sayılmaz */
      if (formSector && demo.picked) formSector.value = SECTOR_VALUE[demo.sector] || "";
      const first = document.querySelector('#contact-form input[name="ad-soyad"]');
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 700);
    });
  }

  /* Rapor içeriği sekmeleri (klavye: sol/sağ ok, Home, End) */
  const tabs = Array.from(document.querySelectorAll(".rep-tab"));
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      const on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () { selectTab(tab, false); });
    tab.addEventListener("keydown", function (e) {
      let next = null;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") next = tabs[(i + 1) % tabs.length];
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === "Home") next = tabs[0];
      else if (e.key === "End") next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });
})();
