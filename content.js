(() => {
  "use strict";

  const CLASS_NAME = "cstimer-abid-notation";
  const HOST_CLASS_NAME = "cstimer-abid-notation-host";
  const OVERLAY_CLASS_NAME = "cstimer-abid-notation-overlay";
  const FONT_FAMILY = "CSTimerAbidKompact";
  const DEFAULT_MODE = "abid";
  const MODE_CLASS_PREFIX = "cstimer-notation-mode-";
  const ORIGINAL_ATTR = "data-cstimer-abid-original";
  const SCRAMBLE_SELECTORS = [
    "#scramble",
    ".scramble",
    "[id*='scramble' i]",
    "[class*='scramble' i]"
  ].join(",");
  const PUA_RE = /[\ue000-\ue015]/;
  const MOVE_PAIR_RE = /-?\d+\s*,\s*-?\d+/g;
  const ALLOWED_CHARS_RE = /^[\s\d(),/\\|_\-]+$/;

  const normalDigit = (digit) => String.fromCodePoint(0xe000 + digit);
  const singleBarDigit = (digit) => String.fromCodePoint(0xe006 + digit);
  const bothNegativeRightDigit = (digit) => String.fromCodePoint(0xe00b + digit);
  const bothNegativeLeftDigit = (digit) => String.fromCodePoint(0xe010 + digit);
  let notationMode = DEFAULT_MODE;

  const WCA_TO_KARN = new Map([
    ["6,0", "U2"], ["6,3", "U2D"], ["6,-3", "U2D'"], ["6,6", "U2D2"],
    ["0,6", "D2"], ["3,6", "UD2"], ["-3,6", "U'D2"],
    ["3,0", "U"], ["-3,0", "U'"], ["0,3", "D"], ["0,-3", "D'"],
    ["3,-3", "E"], ["-3,3", "E'"], ["3,3", "e"], ["-3,-3", "e'"],
    ["2,-1", "u"], ["-2,1", "u'"], ["-1,2", "d"], ["1,-2", "d'"],
    ["4,1", "F"], ["-4,-1", "F'"], ["1,4", "f"], ["-1,-4", "f'"],
    ["2,-4", "T"], ["-2,4", "T'"], ["4,-2", "t"], ["-4,2", "t'"],
    ["2,2", "m"], ["-2,-2", "m'"], ["1,1", "M"], ["-1,-1", "M'"],
    ["5,-1", "u2"], ["-5,1", "u2'"], ["-1,5", "d2"], ["1,-5", "d2'"],
    ["5,2", "K"], ["-5,-2", "K'"], ["2,5", "k"], ["-2,-5", "k'"]
  ]);

  const WCA_TO_KARN_OCS = new Map([
    ["6,0", "U2"], ["6,3", "U2D"], ["6,-3", "U2D'"], ["6,6", "U2D2"],
    ["0,6", "D2"], ["3,6", "UD2"], ["-3,6", "U'D2"],
    ["3,0", "U"], ["-3,0", "U'"], ["0,3", "D"], ["0,-3", "D'"],
    ["3,-3", "E"], ["-3,3", "E'"], ["3,3", "e"], ["-3,-3", "e'"],
    ["-2,1", "u'"], ["2,-1", "u"]
  ]);

  const HIGH_KARN = [
    ["U U' U U'", "U4"], ["U' U U' U", "U4'"],
    ["D D' D D'", "D4"], ["D' D D' D", "D4'"],
    ["u u' u u'", "u4"], ["u' u u' u", "u4'"],
    ["d d' d d'", "d4"], ["d' d d' d", "d4'"],
    ["U U' U", "U3"], ["U' U U'", "U3'"],
    ["D D' D", "D3"], ["D' D D'", "D3'"],
    ["u u' u", "u3"], ["u' u u'", "u3'"],
    ["d d' d", "d3"], ["d' d d'", "d3'"],
    ["F F' F", "F3"], ["F' F F'", "F3'"],
    ["f f' f", "f3"], ["f' f f'", "f3'"],
    ["U U'", "W"], ["U' U", "W'"],
    ["D D'", "B"], ["D' D", "B'"],
    ["u u'", "w"], ["u' u", "w'"],
    ["d d'", "b"], ["d' d", "b'"],
    ["F F'", "F2"], ["F' F", "F2'"],
    ["f f'", "f2"], ["f' f", "f2'"],
    ["U U", "UU"], ["U' U'", "UU'"],
    ["D D", "DD"], ["D' D'", "DD'"]
  ].sort((a, b) => b[0].length - a[0].length);

  const HIGH_KARN_OCS = [
    ["U U' U U'", "U4"], ["U' U U' U", "U4'"],
    ["D D' D D'", "D4"], ["D' D D' D", "D4'"],
    ["U U' U", "U3"], ["U' U U'", "U3'"],
    ["D D' D", "D3"], ["D' D D'", "D3'"],
    ["U U'", "W"], ["U' U", "W'"],
    ["D D'", "B"], ["D' D", "B'"],
    ["U U", "UU"], ["U' U'", "UU'"],
    ["D D", "DD"], ["D' D'", "DD'"],
    ["u u'", "w"], ["u' u", "w'"],
    ["u u' u", "u3"], ["u' u u'", "u3'"],
    ["u u' u u'", "u4"], ["u' u u' u", "u4'"]
  ].sort((a, b) => b[0].length - a[0].length);

  const SOLVED_SLOTS = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0];

  function installFontFace() {
    const fontUrl = chrome.runtime.getURL("kompact-font.ttf");
    const style = document.createElement("style");
    style.id = "cstimer-abid-font-face";
    style.textContent = `
      @font-face {
        font-family: "${FONT_FAMILY}";
        src: url("${fontUrl}") format("truetype");
        font-display: block;
      }

      .${MODE_CLASS_PREFIX}abid .${OVERLAY_CLASS_NAME} {
        font-family: "${FONT_FAMILY}", monospace !important;
        font-variant-ligatures: none !important;
      }

      .${MODE_CLASS_PREFIX}clean .${OVERLAY_CLASS_NAME},
      .${MODE_CLASS_PREFIX}karn .${OVERLAY_CLASS_NAME},
      .${MODE_CLASS_PREFIX}cskarn .${OVERLAY_CLASS_NAME} {
        font-family: Arial, sans-serif !important;
      }

      .${HOST_CLASS_NAME} {
        position: relative !important;
        color: transparent !important;
        font-size: 0 !important;
        line-height: 0 !important;
      }

      .${HOST_CLASS_NAME} > *:not(.${OVERLAY_CLASS_NAME}) {
        color: transparent !important;
        font-size: 0 !important;
        line-height: 0 !important;
      }

      .${OVERLAY_CLASS_NAME} {
        color: var(--cstimer-abid-color, currentColor) !important;
        display: block !important;
        font-size: var(--cstimer-abid-font-size, 1em) !important;
        line-height: var(--cstimer-abid-line-height, normal) !important;
        pointer-events: none !important;
        position: static !important;
        text-align: inherit !important;
        white-space: inherit !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function mapNumber(value, mapper) {
    return String(Math.abs(value))
      .split("")
      .map((digit) => mapper(Number(digit)))
      .join("");
  }

  function abidify(text) {
    return text.replace(/(-?\d+)\s*,\s*(-?\d+)/g, (_match, first, second) => {
      const top = Number(first);
      const bottom = Number(second);
      if (top < 0 && bottom < 0) {
        return mapNumber(top, bothNegativeRightDigit) + mapNumber(bottom, bothNegativeLeftDigit);
      }
      return (
        mapNumber(top, top < 0 ? singleBarDigit : normalDigit) +
        mapNumber(bottom, bottom < 0 ? singleBarDigit : normalDigit)
      );
    });
  }

  function abidSpacing(text) {
    const firstIndex = text.length - text.trimStart().length;
    const lastIndex = text.length - 1 - (text.length - text.trimEnd().length);
    let output = "";

    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (char !== "/") {
        output += char;
        continue;
      }

      output += index === firstIndex || index === lastIndex ? "/" : " ";
    }

    return output;
  }

  function normalizeScrambleText(text) {
    return text
      .replace(/[()]/g, "")
      .replace(/\s*,\s*/g, ",")
      .replace(/\s*\/\s*/g, "/")
      .replace(/\s*_\s*/g, "_")
      .replace(/\s+/g, " ")
      .trim();
  }

  function plainNumericToken(token) {
    return token.replace(/,/g, "");
  }

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // Converters leave the key-move marker ("_") in the output; the render pass
  // turns it into the mode's special-move indicator: an underlined slash for
  // clean, a "* " for abid/karn/cskarn. Collapse the double space that the
  // standalone marker token of karn/cskarn leaves behind.
  function toOverlayHtml(converted) {
    const escaped = escapeHtml(converted);
    if (notationMode === "clean") return escaped.replace(/_/g, "<u>/</u>");
    return escaped.replace(/_/g, "* ").replace(/ {2,}/g, " ");
  }

  // csTimer sizes the scramble on its innermost text element: #scrambleTxt
  // carries the "scramble size" factor and its child div carries the optional
  // "auto scramble size" factor. Capture from the deepest text-bearing element
  // so the overlay matches what the native scramble actually renders at.
  function deepestTextElement(element) {
    let deepest = element;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement?.closest(`.${OVERLAY_CLASS_NAME}`)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      }
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement) deepest = node.parentElement;
    }
    return deepest;
  }

  function parseMoves(text) {
    const normalized = normalizeScrambleText(text).replace(/[\\|]/g, "/");
    const moves = [];
    let current = "";
    let currentSeparator = "";

    for (const char of normalized) {
      if (char === "/" || char === "_") {
        const token = current.trim();
        if (token) moves.push({ token, before: currentSeparator, after: char });
        current = "";
        currentSeparator = char;
      } else if (/\s/.test(char)) {
        const token = current.trim();
        if (token) {
          moves.push({ token, before: currentSeparator, after: " " });
          currentSeparator = " ";
          current = "";
        }
      } else {
        current += char;
      }
    }

    const token = current.trim();
    if (token) moves.push({ token, before: currentSeparator, after: "" });
    return moves;
  }

  function applyHighKarnString(text, highTable = HIGH_KARN) {
    let changed = true;
    while (changed) {
      changed = false;
      for (const [from, to] of highTable) {
        const next = ` ${text} `.replaceAll(` ${from} `, ` ${to} `).trim();
        if (next !== text) {
          text = next;
          changed = true;
          break;
        }
      }
    }
    return text;
  }

  function applyHighKarn(tokens, highTable = HIGH_KARN) {
    return applyHighKarnString(tokens.join(" "), highTable);
  }

  function karnify(text) {
    const normalized = normalizeScrambleText(text).replace(/[\\|]/g, "/");
    const moves = parseMoves(text);
    if (!moves.length) return text;

    const startsSlice = moves[0].before === "/" || moves[0].before === "_";
    const endsSlice = moves[moves.length - 1].after === "/" || moves[moves.length - 1].after === "_";
    const leadingMarker = normalized.startsWith("_") ? "_" : normalized.startsWith("/") ? "/" : "";
    const trailingMarker = normalized.endsWith("_") ? "_" : normalized.endsWith("/") ? "/" : "";

    const converted = moves.map((move, index) => {
      const first = index === 0 && !startsSlice;
      const last = index === moves.length - 1 && !endsSlice;
      if (first || last) return { value: plainNumericToken(move.token), karn: false };
      const karn = WCA_TO_KARN.get(move.token);
      return { value: karn || plainNumericToken(move.token), karn: Boolean(karn) };
    });

    // Key moves stay visible as "_" markers between the turns they separate;
    // high-karn merges runs of turns inside each segment but never across a
    // marker (the reference solver has no key-move concept and merges across,
    // so algs with key moves diverge from it by design here).
    const parts = [];
    for (let index = 0; index < converted.length; index += 1) {
      parts.push(converted[index].value);
      if (index < converted.length - 1 && moves[index].after === "_") parts.push("_");
    }

    const result = (leadingMarker && !converted[0].karn ? leadingMarker : "")
      + applyHighKarnString(parts.join(" "))
      + (trailingMarker && !converted[converted.length - 1].karn ? trailingMarker : "");
    return result;
  }

  function topTurn(slots, amount) {
    const turns = ((amount % 12) + 12) % 12;
    for (let turn = 0; turn < turns; turn += 1) {
      const last = slots[11];
      for (let index = 11; index > 0; index -= 1) slots[index] = slots[index - 1];
      slots[0] = last;
    }
  }

  function bottomTurn(slots, amount) {
    const turns = ((amount % 12) + 12) % 12;
    for (let turn = 0; turn < turns; turn += 1) {
      const last = slots[23];
      for (let index = 23; index > 12; index -= 1) slots[index] = slots[index - 1];
      slots[12] = last;
    }
  }

  function sliceSlots(slots) {
    for (let index = 6; index < 12; index += 1) {
      const tmp = slots[index];
      slots[index] = slots[index + 6];
      slots[index + 6] = tmp;
    }
  }

  function layerIsSquare(slots, base) {
    for (let rem = 0; rem < 3; rem += 1) {
      let ok = true;
      for (let index = 0; index < 12; index += 1) {
        if (slots[base + index] !== (index % 3 === rem ? 1 : 0)) {
          ok = false;
          break;
        }
      }
      if (ok) return true;
    }
    return false;
  }

  function inCubeshape(slots) {
    return layerIsSquare(slots, 0) && layerIsSquare(slots, 12);
  }

  function applyTurnToken(slots, token) {
    const match = /^(-?\d+),(-?\d+)$/.exec(token);
    if (!match) return;
    topTurn(slots, Number(match[1]));
    bottomTurn(slots, Number(match[2]));
  }

  function cskarnify(text) {
    const normalized = normalizeScrambleText(text).replace(/[\\|]/g, "/");
    const moves = parseMoves(text);
    if (!moves.length) return text;
    const slots = [...SOLVED_SLOTS];

    const startsSlice = moves[0].before === "/" || moves[0].before === "_";
    const endsSlice = moves[moves.length - 1].after === "/" || moves[moves.length - 1].after === "_";
    const leadingMarker = normalized.startsWith("_") ? "_" : normalized.startsWith("/") ? "/" : "";
    const trailingMarker = normalized.endsWith("_") ? "_" : normalized.endsWith("/") ? "/" : "";

    // A leading slice is counted once for the leading slice char and once for
    // the slash-boundary before the first move group, matching the reference
    // solver's cubeshape tracking.
    if (startsSlice) sliceSlots(slots);

    const converted = [];
    const segmentKinds = [];
    const karnFlags = [];

    for (let index = 0; index < moves.length; index += 1) {
      const move = moves[index];
      if (move.before === "/" || move.before === "_") sliceSlots(slots);

      const isCS = inCubeshape(slots);
      const table = isCS ? WCA_TO_KARN : WCA_TO_KARN_OCS;
      const karn = table.get(move.token);

      let value;
      if (index === 0 && !startsSlice) value = plainNumericToken(move.token);
      else if (index === moves.length - 1 && !endsSlice) value = plainNumericToken(move.token);
      else value = karn || plainNumericToken(move.token);

      converted.push(value);
      segmentKinds.push(isCS ? "cs" : "ocs");
      karnFlags.push(Boolean(karn));
      applyTurnToken(slots, move.token);
    }

    const pieces = [];
    let segment = [];
    let segmentKind = "cs";
    for (let index = 0; index < converted.length; index += 1) {
      if (index > 0 && moves[index - 1].after === "_") {
        pieces.push(applyHighKarn(segment, segmentKind === "ocs" ? HIGH_KARN_OCS : HIGH_KARN));
        pieces.push("_");
        segment = [];
      }
      segmentKind = segmentKinds[index] || "cs";
      segment.push(converted[index]);
    }
    if (segment.length) pieces.push(applyHighKarn(segment, segmentKind === "ocs" ? HIGH_KARN_OCS : HIGH_KARN));

    let result = pieces.filter(Boolean).join(" ");
    if (leadingMarker && !karnFlags[0]) result = leadingMarker + result;
    if (trailingMarker && !karnFlags[karnFlags.length - 1]) result = result + trailingMarker;
    return result;
  }

  function isSquareOneScramble(text) {
    const trimmed = text.trim();
    if (trimmed.length < 20 || trimmed.length > 700) return false;
    if (PUA_RE.test(trimmed)) return false;
    if (!ALLOWED_CHARS_RE.test(trimmed)) return false;

    const slashCount = (trimmed.match(/\//g) || []).length;
    if (slashCount < 3) return false;

    const pairs = trimmed.match(MOVE_PAIR_RE) || [];
    if (pairs.length < 4) return false;

    const withoutPairs = trimmed.replace(MOVE_PAIR_RE, "");
    if (!/^[\s()/\\|_\-]*$/.test(withoutPairs)) return false;

    return true;
  }

  function toAbidNotation(text) {
    return abidify(abidSpacing(normalizeScrambleText(text)));
  }

  // "Clean" numeric notation: strip all commas and put a space around every
  // separator. "/a,b/c,d/" -> "/ ab / cd /". A "word" is "token + space +
  // separator", so the space inside a word is non-breaking: wrapping can only
  // occur at the breakable space between a separator and the next token. Key
  // moves keep the "_" marker so the render pass underlines them.
  function toCleanNotation(text) {
    const moves = parseMoves(text);
    if (!moves.length) return text;

    const words = [];
    for (let index = 0; index < moves.length; index += 1) {
      const move = moves[index];
      const hasLeadingSeparator = index === 0 && (move.before === "/" || move.before === "_");
      let word = hasLeadingSeparator ? move.before + "\u00A0" : "";
      word += plainNumericToken(move.token);
      if (move.after === "/" || move.after === "_") {
        word += "\u00A0" + move.after;
      }
      words.push(word);
    }
    return words.join(" ");
  }

  function toDisplayNotation(text) {
    switch (notationMode) {
      case "native":
        return text;
      case "clean":
        return toCleanNotation(text);
      case "karn":
        return karnify(text);
      case "cskarn":
        return cskarnify(text);
      case "abid":
      default:
        return toAbidNotation(text);
    }
  }

  function rawTextOf(element) {
    const texts = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        return node.parentElement?.closest(`.${OVERLAY_CLASS_NAME}`)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      }
    });
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      let value = node.nodeValue || "";
      // csTimer stores the Square-1 key move as backtick markup in the raw
      // scramble (`/`). For display, scrStd renders that as <u>/</u>. The text
      // content is still just "/", so detect the underline element and encode it
      // as "_" internally; abid renders "_" as " ∙", all other modes render it
      // back to an underlined slash via toOverlayHtml.
      if (node.parentElement?.closest("u")) value = value.replace(/\//g, "_");
      texts.push(value);
    }
    return texts.join("");
  }

  function ensureOverlay(element) {
    let overlay = element.querySelector(`:scope > .${OVERLAY_CLASS_NAME}`);
    if (!(overlay instanceof HTMLElement)) {
      overlay = document.createElement("span");
      overlay.className = OVERLAY_CLASS_NAME;
      overlay.setAttribute("aria-hidden", "true");
      element.appendChild(overlay);
    }
    return overlay;
  }

  const MODE_NAMES = ["native", "abid", "karn", "cskarn", "clean"];
  const MODE_CLASSES = MODE_NAMES.map((mode) => `${MODE_CLASS_PREFIX}${mode}`);

  function clearOverlay(element) {
    element.classList.remove(HOST_CLASS_NAME);
    element.classList.remove(...MODE_CLASSES);
    element.style.removeProperty("--cstimer-abid-color");
    element.style.removeProperty("--cstimer-abid-font-size");
    element.style.removeProperty("--cstimer-abid-line-height");
    const overlay = element.querySelector(`:scope > .${OVERLAY_CLASS_NAME}`);
    overlay?.remove();
  }

  function convertElement(element) {
    if (!(element instanceof HTMLElement)) return;
    if (element.closest("input, textarea, select, [contenteditable='true']")) return;

    const text = rawTextOf(element);
    if (!isSquareOneScramble(text) || notationMode === "native") {
      clearOverlay(element);
      return;
    }

    const converted = toDisplayNotation(text);
    if (converted === text) return;

    element.setAttribute(ORIGINAL_ATTR, text.trim());
    element.setAttribute("title", text.trim());
    const wasHost = element.classList.contains(HOST_CLASS_NAME);
    if (wasHost) element.classList.remove(HOST_CLASS_NAME);
    const style = getComputedStyle(deepestTextElement(element));
    element.style.setProperty("--cstimer-abid-color", style.color);
    element.style.setProperty("--cstimer-abid-font-size", style.fontSize);
    element.style.setProperty("--cstimer-abid-line-height", style.lineHeight);
    element.classList.add(HOST_CLASS_NAME);
    element.classList.remove(...MODE_CLASSES);
    element.classList.add(`${MODE_CLASS_PREFIX}${notationMode}`);
    const overlay = ensureOverlay(element);
    const html = toOverlayHtml(converted);
    // Compare against the last string we wrote, not the innerHTML readback:
    // Chrome serializes non-breaking spaces (clean mode) as "&nbsp;", so the
    // readback never equals our html and would re-render forever, freezing the
    // page in an observer feedback loop.
    if (overlay._cstimerAbidHtml !== html) {
      overlay._cstimerAbidHtml = html;
      overlay.innerHTML = html;
    }
  }

  function candidateElements(root) {
    const elements = [];
    if (root instanceof HTMLElement && root.matches(SCRAMBLE_SELECTORS)) elements.push(root);
    if (root.querySelectorAll) elements.push(...root.querySelectorAll(SCRAMBLE_SELECTORS));
    return elements;
  }

  function scan(root = document) {
    for (const element of candidateElements(root)) convertElement(element);
  }

  function setNotationMode(mode) {
    notationMode = MODE_NAMES.includes(mode) ? mode : DEFAULT_MODE;
    scan();
  }

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "childList") {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE && !node.closest(`.${OVERLAY_CLASS_NAME}`)) scan(node);
          if (node.nodeType === Node.TEXT_NODE && node.parentElement && !node.parentElement.closest(`.${OVERLAY_CLASS_NAME}`)) {
            convertElement(node.parentElement.closest(SCRAMBLE_SELECTORS) || node.parentElement);
          }
        }
      } else if (mutation.type === "characterData"
          && mutation.target.parentElement
          && !mutation.target.parentElement.closest(`.${OVERLAY_CLASS_NAME}`)) {
        convertElement(mutation.target.parentElement.closest(SCRAMBLE_SELECTORS) || mutation.target.parentElement);
      }
    }
  });

  installFontFace();
  chrome.storage.sync.get({ notationMode: DEFAULT_MODE }, ({ notationMode: storedMode }) => {
    setNotationMode(storedMode);
  });
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "sync" || !changes.notationMode) return;
    setNotationMode(changes.notationMode.newValue);
  });
  // Belt-and-suspenders: converge to the stored mode even if an onChanged
  // event is missed or the startup get races a popup change. This also heals
  // tabs whose content script predates the current code.
  setInterval(() => {
    chrome.storage.sync.get({ notationMode: DEFAULT_MODE }, ({ notationMode: storedMode }) => {
      if (MODE_NAMES.includes(storedMode) && storedMode !== notationMode) setNotationMode(storedMode);
    });
  }, 1000);
  scan();
  observer.observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true
  });

  // csTimer resizes the scramble via viewport-relative units and the auto
  // scramble size, so re-capture the overlay size when the window changes.
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(scan, 100);
  });
})();
