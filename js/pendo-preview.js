/* 地頭テスト OSS デモ版 — 審査用プレビュー専用の計測（Novus by Pendo）
 *
 * このファイルを読み込むのは preview.html だけです。
 * 診断ページ（index.html）と結果コード復元ページ（report.html）は計測を読み込みません。
 *
 * 送らないもの・しないこと:
 *   - file:// で開いたときは SDK を読み込まない（通信を切っても診断から結果まで完走する）
 *   - セッションリプレイは使わない（recording.enabled: false）
 *   - クリック・入力・送信などの操作イベントは送らない（ページ表示だけを数える）
 *   - 画面の文字は送らない（excludeAllText）
 *   - URL の # 以降と ? 以降は送らない（結果コードが URL に乗っても送らない。location.transforms）
 *   - 訪問者 ID・アカウント ID は端末に残さない（disablePersistence）
 */
(function () {
  "use strict";

  var API_KEY = "23fdcb3f-a765-444c-89b9-c934cdf0c474";

  var isHttp =
    window.location &&
    (window.location.protocol === "http:" || window.location.protocol === "https:");
  if (!isHttp) {
    return;
  }

  // Pendo 標準のインストール用スニペット（SDK を非同期で読み込み、読み込み前の呼び出しを保留する）
  (function (apiKey) {
    (function (p, e, n, d, o) {
      var v, w, x, y, z;
      o = p[d] = p[d] || {};
      o._q = o._q || [];
      v = ["initialize", "identify", "updateOptions", "pageLoad", "track", "trackAgent"];
      for (w = 0, x = v.length; w < x; ++w)
        (function (m) {
          o[m] =
            o[m] ||
            function () {
              o._q[m === v[0] ? "unshift" : "push"]([m].concat([].slice.call(arguments, 0)));
            };
        })(v[w]);
      y = e.createElement(n);
      y.async = !0;
      y.src = "https://cdn.pendo.io/agent/static/" + apiKey + "/pendo.js";
      z = e.getElementsByTagName(n)[0];
      z.parentNode.insertBefore(y, z);
    })(window, document, "script", "pendo");
  })(API_KEY);

  window.pendo.initialize({
    visitor: { id: "" },
    disablePersistence: true,
    excludeAllText: true,
    location: {
      transforms: [
        { attr: "search", action: "Clear", target: "all" },
        { attr: "hash", action: "Clear", target: "all" }
      ]
    },
    recording: { enabled: false, autoStart: false },
    analytics: {
      excludeEvents: ["click", "focus", "submit", "change", "track"]
    }
  });
})();
