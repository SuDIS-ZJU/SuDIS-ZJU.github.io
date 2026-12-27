(function () {
  "use strict";

  function codec() {
    return window.SudisCodec;
  }

  function normalizeGroups(payload, configuredGroups) {
    if (
      payload &&
      Array.isArray(payload.groups) &&
      payload.groups.length > 0 &&
      typeof payload.groups[0] === "object" &&
      payload.groups[0] !== null
    ) {
      return payload.groups.map(function (g) {
        return {
          name: g.name || g.title || "",
          members: Array.isArray(g.members) ? g.members : []
        };
      }).filter(function (g) { return g.members.length > 0; });
    }

    var members = [];
    if (Array.isArray(payload)) {
      members = payload;
    } else if (payload && Array.isArray(payload.members)) {
      members = payload.members;
    } else if (payload && Array.isArray(payload.people)) {
      members = payload.people;
    }

    var order = [];
    if (payload && Array.isArray(payload.user_groups) && payload.user_groups.length > 0) {
      order = payload.user_groups.slice();
    } else if (
      payload &&
      Array.isArray(payload.groups) &&
      payload.groups.length > 0 &&
      typeof payload.groups[0] === "string"
    ) {
      order = payload.groups.slice();
    } else if (Array.isArray(configuredGroups) && configuredGroups.length > 0) {
      order = configuredGroups.slice();
    }

    var buckets = {};
    for (var i = 0; i < members.length; i++) {
      var m = members[i];
      if (!m) {
        continue;
      }
      var mGroups = [];
      if (Array.isArray(m.user_groups) && m.user_groups.length > 0) {
        mGroups = m.user_groups;
      } else if (typeof m.user_group === "string" && m.user_group.trim()) {
        mGroups = [m.user_group.trim()];
      } else if (typeof m.group === "string" && m.group.trim()) {
        mGroups = [m.group.trim()];
      } else {
        mGroups = ["Members"];
      }
      for (var gi = 0; gi < mGroups.length; gi++) {
        var gName = String(mGroups[gi]);
        if (!buckets[gName]) {
          buckets[gName] = [];
          if (order.indexOf(gName) === -1) {
            order.push(gName);
          }
        }
        buckets[gName].push(m);
      }
    }

    var result = [];
    for (var oi = 0; oi < order.length; oi++) {
      var name = String(order[oi]);
      if (buckets[name] && buckets[name].length > 0) {
        result.push({ name: name, members: buckets[name] });
      }
    }
    return result;
  }

  function socialLabel(entry) {
    if (!entry) {
      return "Link";
    }
    if (entry.label || entry.name) {
      return String(entry.label || entry.name);
    }
    var icon = String(entry.icon || "").toLowerCase();
    var map = {
      envelope: "Email",
      "google-scholar": "Google Scholar",
      github: "GitHub",
      twitter: "Twitter",
      linkedin: "LinkedIn",
      orcid: "ORCID",
      dblp: "DBLP",
      home: "Homepage",
      globe: "Website"
    };
    return map[icon] || (icon ? icon : "Link");
  }

  function formatStringList(val) {
    if (!val) {
      return [];
    }
    if (Array.isArray(val)) {
      return val.map(function (item) {
        if (typeof item === "string") {
          return item;
        }
        if (item && typeof item === "object") {
          return item.name || item.title || item.organization || item.place || "";
        }
        return "";
      }).filter(Boolean);
    }
    if (typeof val === "string" && val.trim()) {
      return [val.trim()];
    }
    return [];
  }

  function resolvePubUrl(pub) {
    var c = codec();
    if (!pub) {
      return "";
    }
    if (typeof pub.id === "string" && pub.id.trim()) {
      var cleanId = pub.id.trim();
      var anchor = cleanId.indexOf("pub-") === 0 ? cleanId : "pub-" + cleanId;
      return c.safeHref("/en/publication/#" + encodeURIComponent(anchor));
    }
    if (typeof pub.anchor === "string" && pub.anchor.trim()) {
      return c.safeHref("/en/publication/#" + encodeURIComponent(pub.anchor.trim()));
    }
    if (typeof pub.url === "string" && pub.url.trim()) {
      var u = pub.url.trim();
      var m = u.match(/\/(?:en\/)?publication\/([^/#?]+)\/?$/i);
      if (m) {
        var slug = m[1].replace(/^paper-/, "");
        return c.safeHref("/en/publication/#pub-" + encodeURIComponent(slug));
      }
      return c.safeHref(u);
    }
    return "";
  }

  function appendSection(panel, title, contentBuilder) {
    var block = document.createElement("div");
    block.className = "people-detail-section";
    var heading = document.createElement("h4");
    heading.className = "people-detail-heading";
    heading.textContent = title;
    block.appendChild(heading);
    contentBuilder(block);
    panel.appendChild(block);
  }

  function buildDetailPanel(member, panelId, lang) {
    var c = codec();
    var panel = document.createElement("div");
    panel.id = panelId;
    panel.className = "people-detail-panel";
    panel.hidden = true;

    var orgs = Array.isArray(member.organizations) ? member.organizations : [];
    if (orgs.length > 0) {
      appendSection(panel, lang === "zh" ? "所属单位" : "Affiliations", function (sec) {
        var list = document.createElement("ul");
        list.className = "people-detail-list";
        for (var i = 0; i < orgs.length; i++) {
          var org = orgs[i];
          var li = document.createElement("li");
          var name = typeof org === "string" ? org : (org && org.name ? org.name : "");
          var href = org && org.url ? c.safeHref(org.url) : "";
          if (href) {
            var a = document.createElement("a");
            a.href = href;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.textContent = name;
            li.appendChild(a);
          } else {
            li.textContent = name;
          }
          list.appendChild(li);
        }
        sec.appendChild(list);
      });
    }

    var interests = formatStringList(member.interests);
    if (interests.length > 0) {
      appendSection(panel, lang === "zh" ? "研究方向" : "Interests", function (sec) {
        var p = document.createElement("p");
        p.className = "people-detail-text";
        c.appendSafeRichText(p, interests.join(" · "));
        sec.appendChild(p);
      });
    }

    var internships = formatStringList(member.internships);
    if (internships.length > 0) {
      appendSection(panel, lang === "zh" ? "实习经历" : "Internships", function (sec) {
        var ul = document.createElement("ul");
        ul.className = "people-detail-list";
        for (var i = 0; i < internships.length; i++) {
          var li = document.createElement("li");
          li.textContent = internships[i];
          ul.appendChild(li);
        }
        sec.appendChild(ul);
      });
    }

    var employment = member.first_employment || member.employment || "";
    if (typeof employment === "string" && employment.trim()) {
      appendSection(panel, lang === "zh" ? "毕业去向" : "First Employment", function (sec) {
        var p = document.createElement("p");
        p.className = "people-detail-text";
        p.textContent = employment.trim();
        sec.appendChild(p);
      });
    }

    var social = Array.isArray(member.social) ? member.social : [];
    var safeSocial = [];
    for (var si = 0; si < social.length; si++) {
      var entry = social[si];
      if (!entry || !entry.link) {
        continue;
      }
      var href = c.safeHref(entry.link, { allowMailto: true });
      if (href) {
        safeSocial.push({ label: socialLabel(entry), href: href });
      }
    }
    if (safeSocial.length > 0) {
      appendSection(panel, lang === "zh" ? "链接" : "Links", function (sec) {
        var row = document.createElement("div");
        row.className = "people-detail-links";
        for (var i = 0; i < safeSocial.length; i++) {
          var a = document.createElement("a");
          a.className = "btn btn-sm btn-outline-primary mr-2 mb-2";
          a.href = safeSocial[i].href;
          if (/^https?:\/\//i.test(safeSocial[i].href)) {
            a.target = "_blank";
            a.rel = "noopener noreferrer";
          }
          a.textContent = safeSocial[i].label;
          row.appendChild(a);
        }
        sec.appendChild(row);
      });
    }

    var bio = member.bio || member.about || "";
    if (bio) {
      appendSection(panel, lang === "zh" ? "简介" : "Biography", function (sec) {
        var paras = Array.isArray(bio) ? bio : String(bio).split(/\n\s*\n/);
        for (var pi = 0; pi < paras.length; pi++) {
          var text = String(paras[pi] || "").trim();
          if (!text) {
            continue;
          }
          var p = document.createElement("p");
          p.className = "people-detail-text";
          c.appendSafeRichText(p, text);
          sec.appendChild(p);
        }
      });
    }

    var pubs = Array.isArray(member.publications) ? member.publications : [];
    if (pubs.length > 0) {
      appendSection(panel, lang === "zh" ? "代表论文" : "Publications", function (sec) {
        var ul = document.createElement("ul");
        ul.className = "people-detail-list people-detail-pubs";
        for (var i = 0; i < pubs.length; i++) {
          var pub = pubs[i];
          if (!pub) {
            continue;
          }
          var li = document.createElement("li");
          var pubHref = resolvePubUrl(pub);
          if (pubHref) {
            var a = document.createElement("a");
            a.href = pubHref;
            if (/^https?:\/\//i.test(pubHref)) {
              a.target = "_blank";
              a.rel = "noopener noreferrer";
            }
            c.appendSafeRichText(a, pub.title || "");
            li.appendChild(a);
          } else {
            c.appendSafeRichText(li, pub.title || "");
          }
          var metaParts = [];
          if (pub.venue) {
            metaParts.push(pub.venue);
          }
          if (pub.year) {
            metaParts.push(String(pub.year));
          }
          if (Array.isArray(pub.rankings) && pub.rankings.length > 0) {
            metaParts.push(pub.rankings.join(" · "));
          }
          if (metaParts.length > 0) {
            var metaSpan = document.createElement("span");
            metaSpan.className = "people-pub-meta";
            metaSpan.textContent = " — " + metaParts.join(", ");
            li.appendChild(metaSpan);
          }
          ul.appendChild(li);
        }
        sec.appendChild(ul);
      });
    }

    return panel;
  }

  function hasDetails(panel) {
    return panel.childNodes.length > 0;
  }

  function renderDirectory(root, payload, configuredGroups, lang) {
    root.textContent = "";
    var groups = normalizeGroups(payload, configuredGroups);
    var cardsById = {};

    for (var gi = 0; gi < groups.length; gi++) {
      var group = groups[gi];
      var section = document.createElement("div");
      section.className = "people-group-section mb-4";

      if (groups.length > 1 && group.name) {
        var h2 = document.createElement("h2");
        h2.className = "mb-4";
        h2.textContent = group.name;
        section.appendChild(h2);
      }

      var grid = document.createElement("div");
      grid.className = "row justify-content-center people-group-grid";

      for (var mi = 0; mi < group.members.length; mi++) {
        var member = group.members[mi];
        if (!member) {
          continue;
        }
        var slug = String(member.slug || member.id || (member.name || member.title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
        var cardId = slug ? "member-" + slug : "";
        var panelId = slug ? "member-panel-" + slug + "-" + gi + "-" + mi : "member-panel-" + gi + "-" + mi;

        var col = document.createElement("div");
        col.className = group.members.length === 1
          ? "col-12 col-sm-8 col-md-5 col-lg-4 people-person people-person-card"
          : "col-12 col-sm-6 col-md-4 col-lg-3 people-person people-person-card";
        if (cardId && !cardsById[cardId]) {
          col.id = cardId;
        }

        var name = String(member.name || member.title || "");
        var panel = buildDetailPanel(member, panelId, lang);
        var expandable = hasDetails(panel);

        var trigger = document.createElement(expandable ? "button" : "div");
        trigger.className = "people-person-trigger";
        if (expandable) {
          trigger.type = "button";
          trigger.setAttribute("aria-expanded", "false");
          trigger.setAttribute("aria-controls", panelId);
        }

        var portrait = document.createElement("div");
        portrait.className = "portrait-title";

        var nameEl = document.createElement("h3");
        nameEl.className = "people-member-name";
        nameEl.textContent = name;
        portrait.appendChild(nameEl);

        if (member.role) {
          var roleEl = document.createElement("p");
          roleEl.className = "people-member-role";
          roleEl.textContent = String(member.role);
          portrait.appendChild(roleEl);
        }

        if (member.supervision === "co_supervised") {
          var badge = document.createElement("span");
          badge.className = "supervision-badge";
          badge.textContent = lang === "zh" ? "联合指导" : "Co-supervised";
          portrait.appendChild(badge);
        }

        if (expandable) {
          var indicator = document.createElement("span");
          indicator.className = "people-expand-indicator";
          indicator.setAttribute("aria-hidden", "true");
          indicator.textContent = "▾";
          portrait.appendChild(indicator);
        }

        trigger.appendChild(portrait);
        col.appendChild(trigger);

        if (expandable) {
          col.appendChild(panel);
          (function (cardEl, btnEl, detailEl) {
            btnEl.addEventListener("click", function () {
              var open = btnEl.getAttribute("aria-expanded") === "true";
              var next = !open;
              btnEl.setAttribute("aria-expanded", String(next));
              detailEl.hidden = !next;
              cardEl.classList.toggle("is-expanded", next);
            });
          })(col, trigger, panel);
        }

        if (cardId && !cardsById[cardId]) {
          cardsById[cardId] = { col: col, trigger: trigger, panel: panel, expandable: expandable };
        }

        grid.appendChild(col);
      }

      section.appendChild(grid);
      root.appendChild(section);
    }

    function applyHash() {
      var hash = window.location.hash || "";
      if (!hash || hash.indexOf("#member-") !== 0) {
        return;
      }
      var id = "";
      try {
        id = decodeURIComponent(hash.slice(1));
      } catch (e) {
        return;
      }
      var entry = cardsById[id];
      if (!entry) {
        return;
      }
      if (entry.expandable) {
        entry.trigger.setAttribute("aria-expanded", "true");
        entry.panel.hidden = false;
        entry.col.classList.add("is-expanded");
      }
      if (typeof entry.col.scrollIntoView === "function") {
        entry.col.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      entry.col.classList.add("pub-highlight");
      window.setTimeout(function () {
        entry.col.classList.remove("pub-highlight");
      }, 2500);
    }

    applyHash();
    window.addEventListener("hashchange", applyHash);
  }

  function renderGate(root, lang, onUnlock) {
    root.textContent = "";
    var wrap = document.createElement("div");
    wrap.className = "pub-gate text-center my-4";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-outline-primary pub-gate-btn";
    btn.textContent = lang === "zh" ? "查看团队成员" : "View team directory";
    btn.addEventListener("click", function (event) {
      if (!event.isTrusted) {
        return;
      }
      btn.disabled = true;
      onUnlock();
    });
    wrap.appendChild(btn);
    root.appendChild(wrap);
  }

  function renderError(root, lang) {
    root.textContent = "";
    var p = document.createElement("p");
    p.className = "text-muted text-center my-4";
    p.textContent = lang === "zh"
      ? "暂时无法加载团队目录。"
      : "Unable to load the team directory right now.";
    root.appendChild(p);
  }

  function init() {
    var root = document.getElementById("people-directory-root");
    if (!root || !codec()) {
      return;
    }
    var src = root.getAttribute("data-people-src");
    if (!src) {
      return;
    }
    var lang = root.getAttribute("data-lang") || "en";
    var configuredGroups = [];
    try {
      var rawGroups = root.getAttribute("data-user-groups");
      if (rawGroups) {
        var parsed = JSON.parse(rawGroups);
        if (Array.isArray(parsed)) {
          configuredGroups = parsed;
        }
      }
    } catch (e) {
      configuredGroups = [];
    }

    function load() {
      codec().fetchAndDecode(src).then(function (payload) {
        renderDirectory(root, payload, configuredGroups, lang);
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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
