(function (global) {
  "use strict";

  var ALLOWED_TAGS = {
    B: true,
    I: true,
    EM: true,
    STRONG: true,
    SUP: true,
    SUB: true
  };

  var DROPPED_TAGS = {
    SCRIPT: true,
    STYLE: true,
    TEMPLATE: true,
    NOSCRIPT: true,
    IFRAME: true,
    OBJECT: true,
    EMBED: true,
    SVG: true,
    MATH: true
  };

  function base64ToBytes(b64) {
    if (typeof atob === "function") {
      var binary = atob(b64);
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes;
    }
    if (typeof Buffer !== "undefined") {
      var buf = Buffer.from(b64, "base64");
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
    throw new Error("Base64 decoder unavailable");
  }

  function decodeBytesUtf8(bytes) {
    if (typeof TextDecoder === "function") {
      return new TextDecoder("utf-8").decode(bytes);
    }
    if (typeof Buffer !== "undefined") {
      return Buffer.from(bytes).toString("utf8");
    }
    throw new Error("UTF-8 decoder unavailable");
  }

  function decodePayload(encoded) {
    if (typeof encoded !== "string") {
      throw new TypeError("Encoded payload must be a string");
    }
    var trimmed = encoded.trim();
    if (!trimmed) {
      throw new Error("Encoded payload is empty");
    }
    var reversed = trimmed.split("").reverse().join("");
    var raw = base64ToBytes(reversed);
    if (raw.length < 16) {
      throw new Error("Encoded payload is truncated");
    }
    var salt = raw.subarray(0, 16);
    var masked = raw.subarray(16);
    var out = new Uint8Array(masked.length);
    var s = (((salt[0] << 24) | (salt[1] << 16) | (salt[2] << 8) | salt[3]) >>> 0);
    for (var i = 0; i < masked.length; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      var mask = ((s >>> 16) & 0xff) ^ salt[i % 16];
      out[i] = masked[i] ^ mask;
    }
    var jsonText = decodeBytesUtf8(out);
    return JSON.parse(jsonText);
  }

  function safeHref(url, options) {
    if (typeof url !== "string") {
      return "";
    }
    var trimmed = url.trim();
    if (!trimmed) {
      return "";
    }
    if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
      return "";
    }
    var normalized = trimmed.replace(/\s+/g, "").toLowerCase();
    if (
      normalized.indexOf("javascript:") === 0 ||
      normalized.indexOf("data:") === 0 ||
      normalized.indexOf("vbscript:") === 0 ||
      normalized.indexOf("blob:") === 0 ||
      normalized.indexOf("file:") === 0
    ) {
      return "";
    }
    if (trimmed.indexOf("//") === 0) {
      return "";
    }
    if (
      trimmed.charAt(0) === "/" ||
      trimmed.charAt(0) === "#" ||
      trimmed.charAt(0) === "?"
    ) {
      return trimmed;
    }
    if (/^https?:\/\/[^\s]+$/i.test(trimmed)) {
      return trimmed;
    }
    if (
      options &&
      options.allowMailto === true &&
      /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed)
    ) {
      return trimmed;
    }
    return "";
  }

  function appendSanitizedNodes(source, target, doc) {
    var nodes = source.childNodes;
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.nodeType === 3) {
        target.appendChild(doc.createTextNode(node.nodeValue || ""));
      } else if (node.nodeType === 1) {
        var tag = (node.tagName || "").toUpperCase();
        if (DROPPED_TAGS[tag]) {
          continue;
        }
        if (ALLOWED_TAGS[tag]) {
          var clean = doc.createElement(tag.toLowerCase());
          appendSanitizedNodes(node, clean, doc);
          target.appendChild(clean);
        } else {
          appendSanitizedNodes(node, target, doc);
        }
      }
    }
  }

  function appendSafeRichText(container, text) {
    if (!container || text === null || text === undefined) {
      return;
    }
    var str = String(text);
    var doc = container.ownerDocument || (typeof document !== "undefined" ? document : null);
    if (!doc) {
      return;
    }
    if (typeof DOMParser === "function" && str.indexOf("<") !== -1) {
      var parser = new DOMParser();
      var parsed = parser.parseFromString(str, "text/html");
      if (parsed && parsed.body) {
        appendSanitizedNodes(parsed.body, container, doc);
        return;
      }
    }
    container.appendChild(doc.createTextNode(str));
  }

  function isAutomatedBrowser() {
    return Boolean(typeof navigator !== "undefined" && navigator.webdriver === true);
  }

  function fetchAndDecode(url) {
    return fetch(url, { credentials: "same-origin" }).then(function (res) {
      if (!res.ok) {
        throw new Error("Failed to load resource: " + res.status);
      }
      return res.text();
    }).then(decodePayload);
  }

  var api = {
    decodePayload: decodePayload,
    safeHref: safeHref,
    appendSafeRichText: appendSafeRichText,
    isAutomatedBrowser: isAutomatedBrowser,
    fetchAndDecode: fetchAndDecode
  };

  if (typeof global !== "undefined") {
    global.SudisCodec = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
