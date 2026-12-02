import "server-only"

/**
 * The website chat bubble (plan/repo/polish/jawaf-complete-round.md task I2): the JavaScript served at
 * /j/<slug>/api/widget.js. A site owner pastes ONE tag:
 *
 *   <script src="https://app.bolihq.com/j/<slug>/api/widget.js" async></script>
 *
 * It draws a round button in the corner (the bot's accent) and, on the first press, an iframe of /j/<slug>/embed in a
 * panel above it. Everything visible is built with createElement / textContent inside a shadow root, so the host
 * page's CSS cannot reach it and no value is ever parsed as HTML. The script holds no secret: only the bot's slug,
 * display name and colours. Whether it may run on a site is decided on the SERVER (the route answers a no-op script
 * to a page whose Referer is not on the list; the embed page sends `frame-ancestors <that page's origin>` and refuses
 * an origin that is not on the list). `data-position="left"` on the tag moves the button to the left corner.
 */

export interface WidgetScriptInput {
    /** This app's origin (https://app.bolihq.com), no trailing slash. */
    appOrigin: string
    slug: string
    name: string
    accent: string
    accentInk: string
}

const HEX = /^#[0-9a-f]{6}$/i

/** JSON that is safe inside a <script> (no "</script>", no U+2028 / U+2029 line breaks). */
function jsonForScript(v: unknown): string {
    return JSON.stringify(v)
        .replace(/</g, "\\u003c")
        .replace(/>/g, "\\u003e")
        .replace(/&/g, "\\u0026")
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029")
}

export function widgetScript(input: WidgetScriptInput): string {
    const config = {
        origin: input.appOrigin,
        slug: input.slug,
        name: input.name.slice(0, 80),
        accent: HEX.test(input.accent) ? input.accent : "#1d64a3",
        ink: HEX.test(input.accentInk) ? input.accentInk : "#ffffff",
    }
    // Plain ES5 so it runs on any site's browser list; one IIFE, nothing leaks into the page's globals but a marker.
    return `/* Jawaf chat bubble - Boli. https://bolihq.com */
(function () {
  "use strict";
  var C = ${jsonForScript(config)};
  var w = window;
  w.__jawafWidgets = w.__jawafWidgets || {};
  if (w.__jawafWidgets[C.slug]) return;
  w.__jawafWidgets[C.slug] = true;
  var tag = document.currentScript;
  var left = !!(tag && tag.getAttribute("data-position") === "left");
  var SVG = "http://www.w3.org/2000/svg";

  function icon(paths) {
    var s = document.createElementNS(SVG, "svg");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("width", "26");
    s.setAttribute("height", "26");
    s.setAttribute("fill", "none");
    s.setAttribute("stroke", "currentColor");
    s.setAttribute("stroke-width", "2");
    s.setAttribute("stroke-linecap", "round");
    s.setAttribute("stroke-linejoin", "round");
    s.setAttribute("aria-hidden", "true");
    for (var i = 0; i < paths.length; i++) {
      var p = document.createElementNS(SVG, "path");
      p.setAttribute("d", paths[i]);
      s.appendChild(p);
    }
    return s;
  }

  function mount() {
    var host = document.createElement("div");
    host.setAttribute("data-jawaf-widget", C.slug);
    var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    var side = left ? "left" : "right";
    var style = document.createElement("style");
    style.textContent =
      ":host{all:initial}" +
      ".jw-btn{position:fixed;bottom:20px;" + side + ":20px;z-index:2147483646;width:56px;height:56px;border:0;border-radius:999px;" +
      "display:flex;align-items:center;justify-content:center;cursor:pointer;background:" + C.accent + ";color:" + C.ink + ";" +
      "box-shadow:0 6px 24px rgba(0,0,0,.18),0 1px 3px rgba(0,0,0,.12);transition:transform .15s ease}" +
      ".jw-btn:hover{transform:scale(1.05)}.jw-btn:focus-visible{outline:3px solid " + C.accent + ";outline-offset:3px}" +
      ".jw-panel{position:fixed;bottom:88px;" + side + ":20px;z-index:2147483647;width:380px;height:min(640px,calc(100vh - 112px));" +
      "border-radius:18px;overflow:hidden;background:#f7f5f0;box-shadow:0 12px 48px rgba(0,0,0,.22),0 2px 6px rgba(0,0,0,.1);" +
      "opacity:0;transform:translateY(8px);transition:opacity .16s ease,transform .16s ease;display:none}" +
      ".jw-panel.jw-open{opacity:1;transform:none}" +
      ".jw-panel iframe{display:block;width:100%;height:100%;border:0}" +
      "@media (max-width:480px){.jw-panel{inset:0;width:100%;height:100%;border-radius:0}.jw-panel.jw-open~.jw-btn{display:none}}" +
      "@media (prefers-reduced-motion:reduce){.jw-btn,.jw-panel{transition:none}}";
    root.appendChild(style);

    var panel = document.createElement("div");
    panel.className = "jw-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Chat with " + C.name);
    root.appendChild(panel);

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "jw-btn";
    btn.setAttribute("aria-label", "Chat with " + C.name);
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("title", "Chat with " + C.name);
    var chat = icon(["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"]);
    var close = icon(["M18 6 6 18", "M6 6l12 12"]);
    btn.appendChild(chat);
    root.appendChild(btn);

    var frame = null;
    var open = false;
    function setOpen(next) {
      open = next;
      if (open && !frame) {
        frame = document.createElement("iframe");
        frame.src = C.origin + "/j/" + encodeURIComponent(C.slug) + "/embed?h=" + encodeURIComponent(location.origin);
        frame.title = "Chat with " + C.name;
        frame.setAttribute("allow", "microphone");
        panel.appendChild(frame);
      }
      btn.replaceChild(open ? close : chat, open ? chat : close);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? "Close the chat" : "Chat with " + C.name);
      if (open) {
        panel.style.display = "block";
        requestAnimationFrame(function () { panel.className = "jw-panel jw-open"; });
      } else {
        panel.className = "jw-panel";
        setTimeout(function () { if (!open) panel.style.display = "none"; }, 170);
        btn.focus();
      }
    }
    btn.addEventListener("click", function () { setOpen(!open); });
    // The embed's own Close button (shown on a phone, where the panel covers the page) asks to close. Only messages
    // from OUR iframe and OUR origin count.
    w.addEventListener("message", function (e) {
      if (!frame || e.source !== frame.contentWindow || e.origin !== C.origin) return;
      var d = e.data;
      if (d && d.type === "jawaf:close" && open) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && open) setOpen(false);
    });
    document.body.appendChild(host);
  }

  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
`
}

/** What a site that is not on the list gets: a script that does nothing (and says why in the console's source view). */
export const WIDGET_NOT_ALLOWED = "/* Jawaf: this website is not on the bot's allowed list. The owner can add it in Jawaf > Share > Website. */\n"
