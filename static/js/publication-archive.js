(function () {
  "use strict";

  var TYPE_LABELS = {
    "paper-conference": "Conference paper",
    "inproceedings": "Conference paper",
    "conference": "Conference paper",
    "paper-journal": "Journal article",
    "article-journal": "Journal article",
    "journal": "Journal article",
    "paper-preprint": "Preprint",
    "preprint": "Preprint",
    "paper-demo": "Demo",
    "demo": "Demo",
    "paper-workshop": "Workshop",
    "workshop": "Workshop",
    "paper-tutorial": "Tutorial",
    "tutorial": "Tutorial"
  };

  function codec() {
    return window.SudisCodec;
  }

  function extractItems(payload) {
    if (Array.isArray(payload)) {
      return payload;
    }
    if (payload && Array.isArray(payload.items)) {
      return payload.items;
    }
    if (payload && Array.isArray(payload.publications)) {
      return payload.publications;
    }
    return [];
  }

  function getYear(item) {
    if (item && item.year !== undefined && item.year !== null && String(item.year).trim() !== "") {
      return String(item.year).trim();
    }
    if (item && item.date) {
      var m = String(item.date).match(/\d{4}/);
      if (m) {
        return m[0];
      }
    }
    return "";
  }

  function getTypes(item) {
    if (!item) {
      return [];
    }
    if (Array.isArray(item.publication_types) && item.publication_types.length > 0) {
      return item.publication_types.map(function (t) { return String(t); });
    }
    if (Array.isArray(item.types) && item.types.length > 0) {
      return item.types.map(function (t) { return String(t); });
    }
    if (typeof item.publication_types === "string" && item.publication_types.trim()) {
      return [item.publication_types.trim()];
    }
    if (typeof item.type === "string" && item.type.trim()) {
      return [item.type.trim()];
    }
    if (typeof item.kind === "string" && item.kind.trim()) {
      return [item.kind.trim()];
    }
    return [];
  }

  function typeLabel(code) {
    var key = String(code || "").toLowerCase();
    return TYPE_LABELS[key] || String(code || "");
  }

  function getAuthors(item) {
    if (!item) {
      return [];
    }
    if (Array.isArray(item.authors)) {
      return item.authors.map(function (a) {
        return typeof a === "string" ? a : (a && a.name ? String(a.name) : "");
      }).filter(Boolean);
    }
    if (typeof item.authors === "string" && item.authors.trim()) {
      return item.authors.split(/,\s*/).filter(Boolean);
    }
    return [];
  }

  function getRankings(item) {
    if (!item) {
      return [];
    }
    if (Array.isArray(item.venue_rankings)) {
      return item.venue_rankings;
    }
    if (Array.isArray(item.rankings)) {
      return item.rankings;
    }
    return [];
  }

  function getAnchor(item) {
    if (item && typeof item.anchor === "string" && item.anchor.trim()) {
      return item.anchor.trim();
    }
    if (item && typeof item.id === "string" && item.id.trim()) {
      var clean = item.id.trim();
      return clean.indexOf("pub-") === 0 ? clean : "pub-" + clean;
    }
    return "";
  }

  function buildSearchText(item) {
    var parts = [
      item.title || "",
      item.venue || item.publication || "",
      item.venue_short || "",
      getYear(item),
      getAuthors(item).join(" "),
      getRankings(item).join(" "),
      getTypes(item).map(typeLabel).join(" ")
    ];
    return parts.join(" ").toLowerCase();
  }

  function appendDivider(parent) {
    var sep = document.createElement("span");
    sep.className = "middot-divider";
    parent.appendChild(sep);
  }

  function renderAuthorList(container, item) {
    var authors = getAuthors(item);
    var members = (item && item.author_members && typeof item.author_members === "object")
      ? item.author_members
      : {};
    var c = codec();

    for (var i = 0; i < authors.length; i++) {
      if (i > 0) {
        container.appendChild(document.createTextNode(", "));
      }
      var name = authors[i];
      var slug = members[name];
      if (slug && typeof slug === "string") {
        var href = c.safeHref("/en/people/#member-" + encodeURIComponent(slug.trim()));
        if (href) {
          var a = document.createElement("a");
          a.href = href;
          a.textContent = name;
          container.appendChild(a);
          continue;
        }
      }
      var span = document.createElement("span");
      span.textContent = name;
      container.appendChild(span);
    }
  }

  function collectLinks(item) {
    var result = [];
    var c = codec();
    if (!item) {
      return result;
    }
    var seen = {};
    function pushLink(label, rawUrl) {
      var href = c.safeHref(rawUrl);
      if (!href || seen[href]) {
        return;
      }
      seen[href] = true;
      result.push({ label: label, href: href });
    }
    if (Array.isArray(item.links)) {
      for (var i = 0; i < item.links.length; i++) {
        var l = item.links[i];
        if (l && l.url) {
          pushLink(l.name || l.label || "Link", l.url);
        }
      }
    }
    if (item.url_pdf) {
      pushLink("PDF", item.url_pdf);
    }
    if (item.url_code) {
      pushLink("Code", item.url_code);
    }
    if (item.url_dataset) {
      pushLink("Dataset", item.url_dataset);
    }
    if (item.url_project) {
      pushLink("Project", item.url_project);
    }
    if (item.url) {
      pushLink("URL", item.url);
    }
    if (item.doi) {
      var doiStr = String(item.doi).trim();
      var doiUrl = /^https?:\/\//i.test(doiStr) ? doiStr : "https://doi.org/" + doiStr;
      pushLink("DOI", doiUrl);
    }
    return result;
  }

  function buildCard(item, lang, compact) {
    var c = codec();
    var wrapper = document.createElement("div");
    wrapper.className = "media stream-item view-compact pub-item";
    var anchor = getAnchor(item);
    if (anchor) {
      wrapper.id = anchor;
    }

    var body = document.createElement("div");
    body.className = "media-body";

    var titleEl = document.createElement("div");
    titleEl.className = "section-subheading article-title mb-0 mt-0";
    var primaryHref = "";
    if (compact && anchor) {
      primaryHref = "/en/publication/#" + encodeURIComponent(anchor);
    } else if (item && item.url) {
      primaryHref = c.safeHref(item.url);
    } else if (item && item.doi) {
      var doiStr = String(item.doi).trim();
      primaryHref = c.safeHref(/^https?:\/\//i.test(doiStr) ? doiStr : "https://doi.org/" + doiStr);
    }

    if (primaryHref) {
      var titleLink = document.createElement("a");
      titleLink.href = primaryHref;
      if (!compact && /^https?:\/\//i.test(primaryHref)) {
        titleLink.target = "_blank";
        titleLink.rel = "noopener noreferrer";
      }
      c.appendSafeRichText(titleLink, item.title || "");
      titleEl.appendChild(titleLink);
    } else {
      c.appendSafeRichText(titleEl, item.title || "");
    }
    body.appendChild(titleEl);

    var summaryText = item.summary || item.abstract || "";
    if (!compact && summaryText) {
      var summaryEl = document.createElement("div");
      summaryEl.className = "article-style pub-summary";
      c.appendSafeRichText(summaryEl, summaryText);
      body.appendChild(summaryEl);
    }

    var meta = document.createElement("div");
    meta.className = "stream-meta article-metadata";

    var authors = getAuthors(item);
    if (authors.length > 0) {
      var authorsDiv = document.createElement("div");
      renderAuthorList(authorsDiv, item);
      meta.appendChild(authorsDiv);
    }

    var pubMeta = document.createElement("div");
    pubMeta.className = "publication-meta";
    var venue = item.venue || item.publication || "";
    var year = getYear(item);
    if (venue) {
      var venueSpan = document.createElement("span");
      venueSpan.className = "publication-venue";
      venueSpan.textContent = venue;
      pubMeta.appendChild(venueSpan);
      if (year) {
        pubMeta.appendChild(document.createTextNode(", " + year));
      }
    } else if (year) {
      pubMeta.appendChild(document.createTextNode(year));
    }

    var types = getTypes(item);
    for (var ti = 0; ti < types.length; ti++) {
      appendDivider(pubMeta);
      var kindSpan = document.createElement("span");
      kindSpan.className = "publication-kind pub-badge";
      kindSpan.textContent = typeLabel(types[ti]);
      pubMeta.appendChild(kindSpan);
    }

    if (item.accepted) {
      appendDivider(pubMeta);
      var statusSpan = document.createElement("span");
      statusSpan.className = "publication-status pub-badge";
      statusSpan.textContent = "Accepted";
      pubMeta.appendChild(statusSpan);
    }

    if (item.venue_short) {
      appendDivider(pubMeta);
      var shortSpan = document.createElement("span");
      shortSpan.textContent = String(item.venue_short);
      pubMeta.appendChild(shortSpan);
    }

    var rankings = getRankings(item);
    if (rankings.length > 0) {
      appendDivider(pubMeta);
      var rankSpan = document.createElement("span");
      rankSpan.className = "publication-rankings";
      var prefix = lang === "zh" ? "等级：" : "Rankings: ";
      rankSpan.textContent = prefix + rankings.join(" · ");
      pubMeta.appendChild(rankSpan);
    }

    meta.appendChild(pubMeta);
    body.appendChild(meta);

    if (!compact) {
      var links = collectLinks(item);
      if (links.length > 0) {
        var btnLinks = document.createElement("div");
        btnLinks.className = "btn-links";
        for (var li = 0; li < links.length; li++) {
          var linkEl = document.createElement("a");
          linkEl.className = "btn btn-outline-primary btn-page-header btn-sm";
          linkEl.href = links[li].href;
          if (/^https?:\/\//i.test(links[li].href)) {
            linkEl.target = "_blank";
            linkEl.rel = "noopener noreferrer";
          }
          linkEl.textContent = links[li].label;
          btnLinks.appendChild(linkEl);
        }
        body.appendChild(btnLinks);
      }
    }

    wrapper.appendChild(body);
    return wrapper;
  }

  function highlightHashTarget() {
    var hash = window.location.hash || "";
    if (!hash || hash.indexOf("#pub-") !== 0) {
      return;
    }
    var targetId = "";
    try {
      targetId = decodeURIComponent(hash.slice(1));
    } catch (e) {
      return;
    }
    var target = document.getElementById(targetId);
    if (!target) {
      return;
    }
    if (typeof target.scrollIntoView === "function") {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    target.classList.add("pub-highlight");
    window.setTimeout(function () {
      target.classList.remove("pub-highlight");
    }, 2500);
  }

  function renderGate(container, lang, onUnlock) {
    container.textContent = "";
    var wrap = document.createElement("div");
    wrap.className = "pub-gate text-center my-4";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-outline-primary pub-gate-btn";
    btn.textContent = lang === "zh" ? "查看论文列表" : "View publications";
    btn.addEventListener("click", function (event) {
      if (!event.isTrusted) {
        return;
      }
      btn.disabled = true;
      onUnlock();
    });
    wrap.appendChild(btn);
    container.appendChild(wrap);
  }

  function renderError(container, lang) {
    container.textContent = "";
    var p = document.createElement("p");
    p.className = "text-muted my-3";
    p.textContent = lang === "zh"
      ? "暂时无法加载论文数据。"
      : "Unable to load publication data right now.";
    container.appendChild(p);
  }

  function initHomeWidget(root) {
    var src = root.getAttribute("data-recent-src");
    if (!src) {
      return;
    }
    var lang = root.getAttribute("data-lang") || "en";
    var count = parseInt(root.getAttribute("data-count") || "3", 10);
    if (!count || count < 1) {
      count = 3;
    }

    function load() {
      codec().fetchAndDecode(src).then(function (payload) {
        var items = extractItems(payload).slice(0, count);
        root.textContent = "";
        for (var i = 0; i < items.length; i++) {
          root.appendChild(buildCard(items[i], lang, true));
        }
      }).catch(function () {
        renderError(root, lang);
      });
    }

    if (codec().isAutomatedBrowser()) {
      renderGate(root, lang, load);
    } else {
      load();
    }
  }

  function initFullPage(root) {
    var recentSrc = root.getAttribute("data-recent-src");
    var archiveSrc = (root.getAttribute("data-archive-src") || "").trim();
    var lang = root.getAttribute("data-lang") || "en";
    var searchInput = document.getElementById("publication-search");
    var typeSelect = document.getElementById("publication-type-filter");
    var yearSelect = document.getElementById("publication-year-filter");
    var arrowBtn = document.getElementById("publication-archive-toggle");
    var archiveContainer = document.getElementById("publication-archive-container");
    var archiveLabelBtn = document.getElementById("publication-archive-label-btn");
    var archivePanel = document.getElementById("publication-archive-panel");

    if (!recentSrc) {
      return;
    }

    var state = {
      recent: [],
      archive: [],
      archiveLoaded: false,
      archiveExpanded: false
    };

    function currentFilterPool() {
      if (state.archiveExpanded && state.archive.length > 0) {
        return state.recent.concat(state.archive);
      }
      return state.recent;
    }

    function populateFilters() {
      var pool = currentFilterPool();
      var typeCounts = {};
      var yearCounts = {};

      for (var i = 0; i < pool.length; i++) {
        var types = getTypes(pool[i]);
        for (var ti = 0; ti < types.length; ti++) {
          var t = types[ti];
          typeCounts[t] = (typeCounts[t] || 0) + 1;
        }
        var y = getYear(pool[i]);
        if (y) {
          yearCounts[y] = (yearCounts[y] || 0) + 1;
        }
      }

      if (typeSelect) {
        var prevType = typeSelect.value || "*";
        typeSelect.textContent = "";
        var allTypeOpt = document.createElement("option");
        allTypeOpt.value = "*";
        allTypeOpt.textContent = (lang === "zh" ? "类型" : "Type") + " (" + pool.length + ")";
        typeSelect.appendChild(allTypeOpt);

        Object.keys(typeCounts).sort(function (a, b) {
          return typeLabel(a).localeCompare(typeLabel(b));
        }).forEach(function (t) {
          var opt = document.createElement("option");
          opt.value = t;
          opt.textContent = typeLabel(t) + " (" + typeCounts[t] + ")";
          typeSelect.appendChild(opt);
        });
        typeSelect.value = typeCounts[prevType] ? prevType : "*";
      }

      if (yearSelect) {
        var prevYear = yearSelect.value || "*";
        yearSelect.textContent = "";
        var allYearOpt = document.createElement("option");
        allYearOpt.value = "*";
        allYearOpt.textContent = (lang === "zh" ? "年份" : "Year") + " (" + pool.length + ")";
        yearSelect.appendChild(allYearOpt);

        Object.keys(yearCounts).sort(function (a, b) {
          return b.localeCompare(a);
        }).forEach(function (y) {
          var opt = document.createElement("option");
          opt.value = y;
          opt.textContent = y + " (" + yearCounts[y] + ")";
          yearSelect.appendChild(opt);
        });
        yearSelect.value = yearCounts[prevYear] ? prevYear : "*";
      }
    }

    function matchesFilters(item) {
      var q = searchInput ? (searchInput.value || "").trim().toLowerCase() : "";
      var typeVal = typeSelect ? typeSelect.value : "*";
      var yearVal = yearSelect ? yearSelect.value : "*";

      if (typeVal && typeVal !== "*") {
        if (getTypes(item).indexOf(typeVal) === -1) {
          return false;
        }
      }
      if (yearVal && yearVal !== "*") {
        if (getYear(item) !== yearVal) {
          return false;
        }
      }
      if (q) {
        if (buildSearchText(item).indexOf(q) === -1) {
          return false;
        }
      }
      return true;
    }

    function renderList(targetEl, items) {
      targetEl.textContent = "";
      var matched = 0;
      for (var i = 0; i < items.length; i++) {
        if (!matchesFilters(items[i])) {
          continue;
        }
        targetEl.appendChild(buildCard(items[i], lang, false));
        matched++;
      }
      if (matched === 0) {
        var empty = document.createElement("p");
        empty.className = "text-muted my-3";
        empty.textContent = lang === "zh" ? "没有匹配的记录。" : "No matching publications found.";
        targetEl.appendChild(empty);
      }
    }

    function renderAll() {
      renderList(root, state.recent);
      if (archivePanel && state.archiveExpanded) {
        renderList(archivePanel, state.archive);
      }
    }

    function syncArchiveUI() {
      if (arrowBtn) {
        arrowBtn.setAttribute("aria-expanded", String(state.archiveExpanded));
        arrowBtn.textContent = state.archiveExpanded ? "▾" : "▸";
      }
      if (archiveLabelBtn) {
        archiveLabelBtn.setAttribute("aria-expanded", String(state.archiveExpanded));
      }
      if (archiveContainer) {
        archiveContainer.hidden = !state.archiveLoaded;
      }
      if (archivePanel) {
        archivePanel.hidden = !state.archiveExpanded;
      }
    }

    function toggleArchive(event) {
      if (!event || !event.isTrusted) {
        return;
      }
      if (!archiveSrc) {
        return;
      }
      if (!state.archiveLoaded) {
        codec().fetchAndDecode(archiveSrc).then(function (payload) {
          state.archive = extractItems(payload);
          state.archiveLoaded = true;
          state.archiveExpanded = true;
          syncArchiveUI();
          populateFilters();
          renderAll();
          highlightHashTarget();
        }).catch(function () {
          if (archivePanel) {
            renderError(archivePanel, lang);
            archivePanel.hidden = false;
          }
          if (archiveContainer) {
            archiveContainer.hidden = false;
          }
        });
        return;
      }
      state.archiveExpanded = !state.archiveExpanded;
      syncArchiveUI();
      populateFilters();
      renderAll();
    }

    function loadRecent() {
      codec().fetchAndDecode(recentSrc).then(function (payload) {
        state.recent = extractItems(payload);
        populateFilters();
        renderAll();
        highlightHashTarget();
        if (archiveSrc && arrowBtn) {
          arrowBtn.hidden = false;
        }
      }).catch(function () {
        renderError(root, lang);
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", renderAll);
    }
    if (typeSelect) {
      typeSelect.addEventListener("change", renderAll);
    }
    if (yearSelect) {
      yearSelect.addEventListener("change", renderAll);
    }
    if (arrowBtn) {
      arrowBtn.hidden = !archiveSrc;
      arrowBtn.addEventListener("click", toggleArchive);
    }
    if (archiveLabelBtn) {
      archiveLabelBtn.addEventListener("click", toggleArchive);
    }

    window.addEventListener("hashchange", highlightHashTarget);

    if (codec().isAutomatedBrowser()) {
      renderGate(root, lang, loadRecent);
    } else {
      loadRecent();
    }
  }

  function init() {
    if (!codec()) {
      return;
    }
    var fullRoot = document.getElementById("publication-list-root");
    if (fullRoot) {
      initFullPage(fullRoot);
    }
    var homeRoot = document.getElementById("home-latest-publications");
    if (homeRoot) {
      initHomeWidget(homeRoot);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
