/* 地頭テスト OSS デモ版 — report.html 結果コード復元コントローラ（オフライン完結） */
(function () {
  "use strict";

  var engine = window.JiatamaDemoEngine;

  function byId(id) {
    return document.getElementById(id);
  }

  // Pendo Track Event 送信（Pendo エージェント未読み込み時は何もしない・計測失敗で画面動作を止めない）
  function trackEvent(name, properties) {
    try {
      if (window.pendo && typeof window.pendo.track === "function") {
        window.pendo.track(name, properties);
      }
    } catch (e) {
      // 計測の失敗はアプリの動作に影響させない
    }
  }

  function showAlert(msg) {
    var el = byId("report-alert");
    if (!el) return;
    if (!msg) {
      el.textContent = "";
      el.classList.remove("show");
    } else {
      el.textContent = msg;
      el.classList.add("show");
    }
  }

  function renderDecoded(rawCode, source) {
    var out = byId("report-output");
    var decoded = engine.decodeDemoCode(rawCode);
    if (!decoded.ok) {
      out.style.display = "none";
      showAlert(decoded.error);
      return;
    }

    showAlert("");
    out.style.display = "block";
    byId("rep-notice").textContent = decoded.notice;
    byId("rep-code").textContent = decoded.code;
    byId("rep-date").textContent = decoded.date;
    byId("rep-summary").textContent =
      "デモ一致数：" +
      decoded.matchedCount +
      " / " +
      decoded.totalQuestions +
      " 問（回答済み " +
      decoded.attemptedCount +
      " 問 ／ 未挑戦 " +
      decoded.skippedCount +
      " 問" +
      (decoded.simpleRatePercent !== null
        ? " ／ 単純一致率 " + decoded.simpleRatePercent + "%"
        : "") +
      "）";

    var tbody = byId("rep-status-body");
    tbody.innerHTML = "";
    for (var i = 0; i < decoded.statuses.length; i++) {
      var st = decoded.statuses[i];
      var tr = document.createElement("tr");

      var td1 = document.createElement("td");
      td1.textContent = "ダミー設問 " + (i + 1);

      var td2 = document.createElement("td");
      var badge = document.createElement("span");
      if (st === "matched") {
        badge.className = "badge badge-ok";
        badge.textContent = "一致（+1）";
      } else if (st === "skipped") {
        badge.className = "badge badge-skip";
        badge.textContent = "未挑戦";
      } else {
        badge.className = "badge badge-ng";
        badge.textContent = "不一致（0）";
      }
      td2.appendChild(badge);

      tr.appendChild(td1);
      tr.appendChild(td2);
      tbody.appendChild(tr);
    }

    // Track Event：形式・チェックサム検証を通過し、レポートを表示した時点で送信
    var props = {
      restore_source: source,
      total_questions: decoded.totalQuestions,
      attempted_count: decoded.attemptedCount,
      skipped_count: decoded.skippedCount,
      matched_count: decoded.matchedCount
    };
    if (decoded.simpleRatePercent !== null) {
      props.simple_rate_percent = decoded.simpleRatePercent;
    }
    trackEvent("Result code restored", props);
  }

  function init() {
    var input = byId("code-input");
    byId("btn-decode").addEventListener("click", function () {
      renderDecoded(input.value, "manual");
    });

    if (window.location && window.location.hash && window.location.hash.length > 1) {
      var hashCode = decodeURIComponent(window.location.hash.slice(1));
      input.value = hashCode;
      renderDecoded(hashCode, "url_hash");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
