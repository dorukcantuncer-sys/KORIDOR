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
    const summary = document.getElementById("ornek-ozet");
    const wantSummary = summary && r.target === summary;
    if (summary && summary.open && !wantSummary) summary.close();
    const scrollTarget = wantSummary ? document.getElementById("rapor") : r.target;
    if (scrollTarget) {
      scrollTarget.scrollIntoView({ block: "start" });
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
    if (wantSummary && !summary.open && typeof summary.showModal === "function") summary.showModal();
  }
  window.addEventListener("hashchange", function () { showPage(false); });

  /* Örnek yönetici özeti penceresi: kapatınca adres Hakkımızda'ya döner */
  const summaryDlg = document.getElementById("ornek-ozet");
  if (summaryDlg) {
    summaryDlg.addEventListener("close", function () {
      if (location.hash === "#ornek-ozet") history.replaceState(null, "", "#hakkimizda");
    });
    summaryDlg.addEventListener("click", function (e) { if (e.target === summaryDlg) summaryDlg.close(); });
    const closeBtn = document.getElementById("close-summary");
    if (closeBtn) closeBtn.addEventListener("click", function () { summaryDlg.close(); });
  }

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

  /* Ürün simülasyonu: sorgu → üç adımlı tarama → bölünmüş ekranda aday listesi ve inceleme dosyası.
     Görünür olunca kendiliğinden oynar; kullanıcı herhangi bir seçeneğe tıklayınca kontrol ona geçer. */
  const demoApp = document.getElementById("demo-app");
  const demoBody = document.getElementById("demo-body");
  const demoQuery = document.getElementById("demo-query");
  const demoAuto = document.getElementById("demo-auto");
  const demoReplay = document.getElementById("demo-replay");
  const chips = Array.from(document.querySelectorAll(".demo-chips .chip[data-sector]"));
  const marketChips = Array.from(document.querySelectorAll(".demo-markets .chip"));
  const demoCta = document.getElementById("demo-cta");
  const SECTOR_VALUE = { otel: "otel-mobilyasi", ambalaj: "endustriyel-ambalaj", kimya: "yapi-kimyasallari" };
  const AUTO_STEP_MS = 1500;
  const USER_STEP_MS = 550;
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const demo = { market: "ru", sector: null, selected: 0, auto: false, busy: false, played: false, touched: false };
  let timers = [];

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
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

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
  function queryText() {
    return [t("demo.mk." + demo.market), t("demo.s." + demo.sector), t("demo.hs." + demo.sector), t("demo.chpl")].join(" · ");
  }

  function syncChips() {
    chips.forEach(function (c) { c.setAttribute("aria-pressed", c.dataset.sector === demo.sector ? "true" : "false"); });
    marketChips.forEach(function (c) { c.setAttribute("aria-pressed", c.dataset.market === demo.market ? "true" : "false"); });
  }
  function updateSummary() {
    const mk = document.getElementById("demo-market");
    if (mk) mk.textContent = t("demo.bar.market." + demo.market);
    const out = document.getElementById("demo-summary");
    if (out) out.textContent = demo.sector
      ? t("demo.bar.sector") + ": " + t("demo.s." + demo.sector) + " · " + t("demo.bar.count")
      : t("demo.bar.none");
  }
  function setQuery(text, typing, done) {
    demoQuery.replaceChildren();
    const span = el("span", "demo-query-value");
    demoQuery.appendChild(span);
    demoQuery.appendChild(el("span", "demo-caret"));
    if (!typing) { span.textContent = text; if (done) done(); return; }
    const per = Math.max(12, Math.min(28, 1100 / text.length));
    let i = 0;
    (function step() {
      i = Math.min(text.length, i + 2);
      span.textContent = text.slice(0, i);
      if (i < text.length) later(step, per * 2); else if (done) later(done, 350);
    })();
  }

  function renderScan(doneCount) {
    demoBody.replaceChildren();
    const wrap = el("div", "demo-scan");
    const bar = el("div", "demo-progress");
    const fill = el("span");
    fill.style.width = Math.round((doneCount / 3) * 100) + "%";
    bar.appendChild(fill);
    wrap.appendChild(bar);
    const list = el("ol", "demo-steps");
    for (let i = 1; i <= 3; i++) {
      const li = el("li", i <= doneCount ? "done" : (i === doneCount + 1 ? "active" : ""));
      li.appendChild(el("span", "dot"));
      li.appendChild(el("span", "", t("demo.step." + i)));
      list.appendChild(li);
    }
    wrap.appendChild(list);
    demoBody.appendChild(wrap);
  }
  function scan(stepMs, done) {
    demo.busy = true;
    demoBody.setAttribute("aria-busy", "true");
    let n = 0;
    renderScan(0);
    (function tick() {
      later(function () {
        n++;
        if (n < 3) { renderScan(n); tick(); }
        else { renderScan(3); later(function () { demo.busy = false; demoBody.removeAttribute("aria-busy"); done(); }, 260); }
      }, stepMs);
    })();
  }

  function section(label, body) {
    const s = el("section", "df-sec");
    s.appendChild(el("p", "df-label", label));
    if (typeof body === "string") s.appendChild(el("p", "df-text", body)); else s.appendChild(body);
    return s;
  }
  function renderFile(c) {
    const k = kind(c);
    const file = el("article", "demo-file" + (k === "ok" ? "" : " review"));
    file.setAttribute("aria-label", t("demo.file") + ": " + c.name);
    const head = el("header", "df-head");
    const titles = el("div");
    titles.appendChild(el("p", "df-kicker", t("demo.file")));
    const h3 = el("h3", "", c.name);
    h3.appendChild(el("span", "dcard-code", " · " + c.code));
    titles.appendChild(h3);
    titles.appendChild(el("p", "dcard-meta", c.city + " · " + t("demo.founded") + " " + c.year));
    head.appendChild(titles);
    const draft = el("a", "demo-draft", t("demo.draft"));
    draft.href = "#ornek-ozet";
    head.appendChild(draft);
    file.appendChild(head);

    file.appendChild(section(t("demo.fit"), c.fit));
    file.appendChild(section(t("demo.h.reg"), t("demo.reg." + k)));
    const sanc = el("div");
    const lists = el("ul", "df-lists");
    ["EU", "UK OFSI", "US OFAC", "UN"].forEach(function (name, i) {
      const warn = k === "group" && i === 0;
      const li = el("li", warn ? "warn" : "ok");
      li.appendChild(el("span", "df-list-name", name));
      li.appendChild(el("span", "df-list-state", warn ? t("demo.review") : t("demo.nomatch")));
      lists.appendChild(li);
    });
    sanc.appendChild(lists);
    sanc.appendChild(el("p", "df-text", t("demo.sanc." + k)));
    file.appendChild(section(t("demo.h.sanc"), sanc));
    const note = el("div", "df-note" + (k === "ok" ? " ok" : " warn"));
    note.appendChild(el("p", "df-label", t("demo.h.note")));
    note.appendChild(el("p", "df-note-text", t("demo.note." + k)));
    file.appendChild(note);
    file.appendChild(el("p", "df-stamp", t("demo.stamp." + demo.market) + " · " + t("demo.stamp.scan") + ": EU / UK OFSI / US OFAC / UN · " + c.date));
    return file;
  }
  function renderResults() {
    const list = companies();
    if (!list.length) return;
    const flagged = list.find(function (c) { return kind(c) !== "ok"; });
    demoBody.replaceChildren();

    const band = el("div", "demo-band");
    band.appendChild(el("p", "demo-band-label", t("demo.sig.label")));
    band.appendChild(el("p", "demo-band-text", t("demo.sig.lead") + t("demo.sig.ch." + demo.market + "." + demo.sector) + ". " + (flagged ? t("demo.sig.find." + kind(flagged)) : "")));
    demoBody.appendChild(band);

    const split = el("div", "demo-split");
    const side = el("div", "demo-list");
    side.appendChild(el("p", "df-label", t("demo.list")));
    list.forEach(function (c, i) {
      const k = kind(c);
      const b = el("button", "dl-item" + (k === "ok" ? "" : " review"));
      b.type = "button";
      b.setAttribute("aria-pressed", i === demo.selected ? "true" : "false");
      const name = el("span", "dl-name", c.name);
      name.appendChild(el("span", "dcard-code", " · " + c.code));
      b.appendChild(name);
      b.appendChild(el("span", "dl-meta", c.city + " · " + t("demo.founded") + " " + c.year));
      b.appendChild(el("span", "dl-badge " + (k === "ok" ? "ok" : "warn"), k === "ok" ? t("demo.st.ok") : t("demo.st.flag")));
      b.addEventListener("click", function () { takeControl(); demo.selected = i; renderResults(); });
      side.appendChild(b);
    });
    split.appendChild(side);
    split.appendChild(renderFile(list[demo.selected] || list[0]));
    demoBody.appendChild(split);
  }

  function run(stepMs, typing, after) {
    clearTimers();
    syncChips();
    updateSummary();
    demo.selected = 0;
    setQuery(queryText(), typing, function () {
      scan(stepMs, function () { renderResults(); if (after) after(); });
    });
  }
  function showAutoHint(on) { if (demoAuto) demoAuto.hidden = !on; demoApp.classList.toggle("is-auto", on); }
  function takeControl() {
    if (!demo.auto) return;
    demo.auto = false;
    clearTimers();
    showAutoHint(false);
    if (demo.busy) { demo.busy = false; demoBody.removeAttribute("aria-busy"); }
  }
  function finalState() {
    demo.market = "ru"; demo.sector = "kimya"; demo.selected = 1;
    syncChips(); updateSummary();
    setQuery(queryText(), false);
    renderResults();
  }
  function play() {
    clearTimers();
    demo.played = true;
    if (reduceMotion) { finalState(); return; }
    demo.auto = true;
    showAutoHint(true);
    demo.market = "ru";
    demo.sector = "kimya";
    run(AUTO_STEP_MS, true, function () {
      later(function () {
        if (!demo.auto) return;
        demo.selected = 1;
        renderResults();
        const pick = demoBody.querySelector(".dl-item[aria-pressed='true']");
        if (pick) pick.classList.add("pulse");
        later(function () { demo.auto = false; showAutoHint(false); }, 1200);
      }, 2600);
    });
  }

  if (demoApp && demoBody) {
    chips.forEach(function (c) {
      c.addEventListener("click", function () {
        demo.touched = true; takeControl();
        demo.sector = c.dataset.sector;
        run(USER_STEP_MS, false);
      });
    });
    marketChips.forEach(function (c) {
      c.addEventListener("click", function () {
        demo.touched = true; takeControl();
        demo.market = c.dataset.market;
        if (demo.sector) run(USER_STEP_MS, false); else { syncChips(); updateSummary(); }
      });
    });
    /* Pencere içindeki her tıklama (Tekrar oynat hariç) otomatik oynatmayı durdurur */
    demoApp.addEventListener("click", function (e) {
      if (!e.target.closest("#demo-replay")) { demo.touched = true; takeControl(); }
    }, true);
    if (demoReplay) demoReplay.addEventListener("click", function () { demo.touched = true; demo.auto = false; play(); });
    document.addEventListener("koridor:lang", function () {
      updateSummary();
      if (demo.sector) setQuery(queryText(), false);
      if (demo.sector && !demo.busy) renderResults();
    });
    updateSummary();
    if (reduceMotion) {
      finalState();
    } else if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting && !demo.played && !demo.touched) { play(); io.disconnect(); }
        });
      }, { threshold: 0.35 });
      io.observe(demoApp);
    }
  }
  if (demoCta) {
    demoCta.addEventListener("click", function () {
      const formSector = document.getElementById("form-sector");
      if (formSector && demo.sector) formSector.value = SECTOR_VALUE[demo.sector] || "";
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
