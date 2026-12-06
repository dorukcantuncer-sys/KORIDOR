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

  /* Koridorlar paneli içindeki "Yurtdışı Koridorlar" grubu: tıklayınca Rusya ve Azerbaycan kanallarını açar/kapatır */
  const groupButtons = Array.from(document.querySelectorAll(".mega-group"));
  function setGroup(btn, open) {
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    const sub = document.getElementById(btn.getAttribute("aria-controls"));
    if (sub) sub.hidden = !open;
  }
  groupButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setGroup(btn, btn.getAttribute("aria-expanded") !== "true");
    });
  });

  function closeMenus(except) {
    triggers.forEach(function (b) {
      if (b === except) return;
      b.setAttribute("aria-expanded", "false");
      const panel = document.getElementById(b.getAttribute("aria-controls"));
      if (panel) {
        panel.hidden = true;
        panel.querySelectorAll(".mega-group").forEach(function (g) { setGroup(g, false); });
      }
    });
    document.body.classList.toggle("mega-open", !!except);
  }
  triggers.forEach(function (b) {
    b.addEventListener("click", function () {
      const open = b.getAttribute("aria-expanded") !== "true";
      closeMenus(open ? b : null);
      b.setAttribute("aria-expanded", open ? "true" : "false");
      const panel = document.getElementById(b.getAttribute("aria-controls"));
      if (panel) {
        panel.hidden = !open;
        /* Bir koridor sayfasındaysak ilgili grup açık gelsin */
        if (open) {
          panel.querySelectorAll(".mega-group").forEach(function (g) {
            const sub = document.getElementById(g.getAttribute("aria-controls"));
            if (sub && sub.querySelector('[aria-current="page"]')) setGroup(g, true);
          });
        }
      }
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
    const first = document.querySelector('#contact-form input[name="ad"]');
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
      const first = document.querySelector('#contact-form input[name="ad"]');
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
    /* Kullanıcı alanı düzeltince kırmızı işareti kaldır */
    function clearInvalid(e) {
      const el = e.target;
      if (!el.classList || !el.classList.contains("invalid")) return;
      const ok = el.type === "checkbox" ? el.checked : el.value.trim() !== "";
      if (ok) { el.classList.remove("invalid"); el.setAttribute("aria-invalid", "false"); }
    }
    form.addEventListener("input", clearInvalid);
    form.addEventListener("change", clearInvalid);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const dict = I18N[window.__koridorLang] || I18N.tr;

      /* Zorunlu alan kontrolü: boş (veya sadece boşluk) alan varsa gönderme */
      let firstBad = null;
      let emailBad = false;
      form.querySelectorAll("[required]").forEach(function (el) {
        let bad;
        if (el.type === "checkbox") bad = !el.checked;
        else bad = el.value.trim() === "";
        if (!bad && el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim())) { bad = true; emailBad = true; }
        el.classList.toggle("invalid", bad);
        el.setAttribute("aria-invalid", bad ? "true" : "false");
        if (bad && !firstBad) firstBad = el;
      });
      if (firstBad) {
        status.className = "form-status err";
        status.textContent = (emailBad && firstBad.type === "email") ? dict["form.invalidEmail"] : dict["form.required"];
        firstBad.focus();
        return;
      }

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

  /* Ürün önizlemesi: sektör seç → tarama animasyonu → temsili şirket kartları */
  const demoBody = document.getElementById("demo-body");
  const chips = Array.from(document.querySelectorAll(".demo-chips .chip[data-sector]"));
  const demoCta = document.getElementById("demo-cta");
  const SECTOR_VALUE = { otel: "otel-mobilyasi", ambalaj: "endustriyel-ambalaj", kimya: "yapi-kimyasallari" };
  const STEP_MS = 520;
  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let demoSector = null;
  let demoMarket = "ru";
  let demoRun = 0;
  const marketChips = Array.from(document.querySelectorAll(".demo-markets .chip"));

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

  function renderScan(doneCount) {
    demoBody.replaceChildren();
    const wrap = el("div", "demo-scan");
    const bar = el("div", "demo-progress");
    const fill = el("span");
    fill.style.width = Math.round((doneCount / 5) * 100) + "%";
    bar.appendChild(fill);
    wrap.appendChild(bar);
    const list = el("ol", "demo-steps");
    for (let i = 1; i <= 5; i++) {
      const state = i <= doneCount ? "done" : (i === doneCount + 1 ? "active" : "");
      const li = el("li", state);
      li.appendChild(el("span", "dot"));
      li.appendChild(el("span", "", t(i === 1 ? "demo.scan.1." + demoMarket : "demo.scan." + i)));
      list.appendChild(li);
    }
    wrap.appendChild(list);
    demoBody.appendChild(wrap);
  }

  function updateSummary() {
    const mk = document.getElementById("demo-market");
    if (mk) mk.textContent = t("demo.bar.market." + demoMarket);
    const out = document.getElementById("demo-summary");
    if (!out) return;
    out.textContent = demoSector
      ? t("demo.bar.sector") + ": " + t("demo.s." + demoSector) + " · " + t("demo.bar.count")
      : t("demo.bar.none");
  }

  function pill(item) {
    return el("span", "dpill" + (item.flag ? " flag" : ""), item.text);
  }

  function renderResults() {
    const source = demoMarket === "az" ? (typeof DEMO_DATA_AZ !== "undefined" && DEMO_DATA_AZ) : (typeof DEMO_DATA !== "undefined" && DEMO_DATA);
    const data = source && (source[window.__koridorLang] || source.tr);
    if (!data || !data[demoSector]) return;
    const sector = data[demoSector];
    demoBody.replaceChildren();

    const grid = el("div", "demo-cards");
    sector.companies.forEach(function (c) {
      const review = c.reg.flag || c.sanc.flag;
      const card = el("article", "dcard" + (review ? " review" : ""));

      const head = el("header", "dcard-head");
      const title = el("h3", "", c.name);
      title.appendChild(el("span", "dcard-code", " · " + c.code));
      head.appendChild(title);
      head.appendChild(el("p", "dcard-meta", c.city + " · " + t("demo.founded") + " " + c.year));
      card.appendChild(head);

      const fit = el("div", "dcard-fit");
      fit.appendChild(el("p", "dcard-label", t("demo.fit")));
      fit.appendChild(el("p", "dcard-why", c.fit));
      card.appendChild(fit);

      const pills = el("div", "dcard-pills");
      pills.appendChild(pill(c.reg));
      pills.appendChild(pill(c.sanc));
      card.appendChild(pills);

      card.appendChild(el("p", "dcard-source", t("demo.src") + " · " + c.date));
      grid.appendChild(card);
    });
    demoBody.appendChild(grid);
  }

  function runDemo(sector) {
    demoSector = sector;
    const run = ++demoRun;
    chips.forEach(function (c) { c.setAttribute("aria-pressed", c.dataset.sector === sector ? "true" : "false"); });
    updateSummary();
    if (reduceMotion) { renderResults(); return; }
    demoBody.setAttribute("aria-busy", "true");
    let done = 0;
    renderScan(done);
    (function tick() {
      setTimeout(function () {
        if (run !== demoRun) return;
        done++;
        if (done < 5) { renderScan(done); tick(); }
        else { demoBody.removeAttribute("aria-busy"); renderResults(); }
      }, STEP_MS);
    })();
  }

  if (demoBody && chips.length) {
    chips.forEach(function (c) { c.addEventListener("click", function () { runDemo(c.dataset.sector); }); });
    marketChips.forEach(function (c) {
      c.addEventListener("click", function () {
        demoMarket = c.dataset.market;
        marketChips.forEach(function (m) { m.setAttribute("aria-pressed", m === c ? "true" : "false"); });
        if (demoSector) runDemo(demoSector); else updateSummary();
      });
    });
    document.addEventListener("koridor:lang", function () {
      updateSummary();
      if (demoSector && !demoBody.hasAttribute("aria-busy")) renderResults();
    });
    updateSummary();
  }
  if (demoCta) {
    demoCta.addEventListener("click", function () {
      const formSector = document.getElementById("form-sector");
      if (formSector && demoSector) formSector.value = SECTOR_VALUE[demoSector] || "";
      const first = document.querySelector('#contact-form input[name="ad"]');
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
