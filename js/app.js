/* 地頭テスト OSS デモ版 — index.html UI コントローラ（オフライン完結・file:// 直接起動対応） */
(function () {
  "use strict";

  var engine = window.JiatamaDemoEngine;
  var state = {
    data: null,
    index: 0,
    responses: {},
    summary: null
  };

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

  function summaryProperties(summary) {
    var props = {
      total_questions: summary.totalQuestions,
      attempted_count: summary.attemptedCount,
      skipped_count: summary.skippedCount,
      matched_count: summary.matchedCount
    };
    if (summary.simpleRatePercent !== null) {
      props.simple_rate_percent = summary.simpleRatePercent;
    }
    return props;
  }

  function showScreen(id) {
    var screens = document.querySelectorAll(".screen");
    for (var i = 0; i < screens.length; i++) {
      screens[i].classList.remove("active");
    }
    var target = byId(id);
    if (target) target.classList.add("active");
    window.scrollTo(0, 0);
  }

  function showAlert(msg) {
    var el = byId("q-alert");
    if (!el) return;
    if (!msg) {
      el.textContent = "";
      el.classList.remove("show");
    } else {
      el.textContent = msg;
      el.classList.add("show");
    }
  }

  function loadDemoData(callback) {
    var fallback = window.JIATAMA_DEMO_DATA;
    var isHttp =
      window.location &&
      (window.location.protocol === "http:" || window.location.protocol === "https:");

    if (!isHttp || typeof window.fetch !== "function") {
      callback(fallback, "embedded");
      return;
    }

    window
      .fetch("data/sample-questions.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (json) {
        callback(json, "json");
      })
      .catch(function () {
        callback(fallback, "embedded-fallback");
      });
  }

  function renderQuestion() {
    var questions = state.data.questions;
    var q = questions[state.index];
    showAlert("");

    byId("q-progress").textContent =
      "ダミー設問 " + (state.index + 1) + " / " + questions.length + "（" + q.category + "）";
    byId("q-title").textContent = q.title;
    byId("q-instruction").textContent = q.instruction;
    byId("q-material").textContent = q.material;

    var area = byId("q-input-area");
    area.innerHTML = "";

    var existing = state.responses[q.id] || null;

    if (q.type === "single-choice") {
      var ul = document.createElement("ul");
      ul.className = "choices";
      for (var i = 0; i < q.choices.length; i++) {
        (function (choice) {
          var li = document.createElement("li");
          var btn = document.createElement("button");
          btn.type = "button";
          btn.textContent = choice.label;
          btn.setAttribute("data-choice-id", choice.id);
          if (existing && !existing.skipped && existing.value === choice.id) {
            btn.classList.add("selected");
          }
          btn.addEventListener("click", function () {
            var all = ul.querySelectorAll("button");
            for (var k = 0; k < all.length; k++) all[k].classList.remove("selected");
            btn.classList.add("selected");
            state.responses[q.id] = { skipped: false, value: choice.id };
            showAlert("");
          });
          li.appendChild(btn);
          ul.appendChild(li);
        })(q.choices[i]);
      }
      area.appendChild(ul);
    } else if (q.type === "multi-select") {
      var selectedMap = {};
      if (existing && !existing.skipped && Array.isArray(existing.values)) {
        for (var j = 0; j < existing.values.length; j++) {
          selectedMap[existing.values[j]] = true;
        }
      }
      var list = document.createElement("ul");
      list.className = "checklist";
      for (var m = 0; m < q.choices.length; m++) {
        (function (choice) {
          var li = document.createElement("li");
          var box = document.createElement("span");
          box.className = "box";
          box.textContent = selectedMap[choice.id] ? "✓" : "";
          var label = document.createElement("span");
          label.textContent = choice.label;
          if (selectedMap[choice.id]) li.classList.add("selected");

          li.addEventListener("click", function () {
            if (selectedMap[choice.id]) {
              delete selectedMap[choice.id];
              li.classList.remove("selected");
              box.textContent = "";
            } else {
              selectedMap[choice.id] = true;
              li.classList.add("selected");
              box.textContent = "✓";
            }
            state.responses[q.id] = {
              skipped: false,
              values: Object.keys(selectedMap)
            };
            showAlert("");
          });

          li.appendChild(box);
          li.appendChild(label);
          list.appendChild(li);
        })(q.choices[m]);
      }
      area.appendChild(list);
    } else if (q.type === "passage-mark") {
      var markedMap = {};
      if (existing && !existing.skipped && Array.isArray(existing.values)) {
        for (var p = 0; p < existing.values.length; p++) {
          markedMap[existing.values[p]] = true;
        }
      }

      var countNote = document.createElement("p");
      countNote.className = "note";
      countNote.id = "mark-count-note";
      function updateCount() {
        countNote.textContent = "現在の印付け数：" + Object.keys(markedMap).length + "箇所";
      }
      updateCount();
      area.appendChild(countNote);

      var passage = document.createElement("div");
      passage.className = "passage";
      for (var s = 0; s < q.segments.length; s++) {
        (function (seg) {
          var span = document.createElement("span");
          span.className = "seg" + (markedMap[seg.id] ? " marked" : "");
          span.textContent = seg.text;
          span.setAttribute("data-seg-id", seg.id);
          span.addEventListener("click", function () {
            if (markedMap[seg.id]) {
              delete markedMap[seg.id];
              span.classList.remove("marked");
            } else {
              markedMap[seg.id] = true;
              span.classList.add("marked");
            }
            state.responses[q.id] = {
              skipped: false,
              values: Object.keys(markedMap)
            };
            updateCount();
            showAlert("");
          });
          passage.appendChild(span);
        })(q.segments[s]);
      }
      area.appendChild(passage);
    }

    var nextBtn = byId("btn-q-next");
    nextBtn.textContent =
      state.index === questions.length - 1 ? "結果を見る（デモ集計）" : "次のダミー設問へ";
  }

  function hasValidAnswer(q, resp) {
    if (!resp) return false;
    if (resp.skipped) return true;
    if (q.type === "single-choice") return Boolean(resp.value);
    if (q.type === "multi-select" || q.type === "passage-mark") {
      return Array.isArray(resp.values) && resp.values.length > 0;
    }
    return false;
  }

  function renderResult() {
    var summary = engine.evaluateDemoSession(state.data.questions, state.responses);
    state.summary = summary;

    // Track Event：全設問の集計と結果コード発行が完了した時点で1回送信
    trackEvent("Demo test completed", summaryProperties(summary));

    byId("result-notice").textContent = summary.notice;
    byId("result-score-main").textContent =
      "デモ一致数：" +
      summary.matchedCount +
      " / " +
      summary.totalQuestions +
      " 問" +
      (summary.simpleRatePercent !== null
        ? "（回答済み " + summary.attemptedCount + " 問中 " + summary.simpleRatePercent + "%）"
        : "（すべて未挑戦）");
    byId("result-score-sub").textContent =
      "回答済み：" +
      summary.attemptedCount +
      " 問 ／ 未挑戦（わからない）：" +
      summary.skippedCount +
      " 問（単純加算によるデモ表示）";

    byId("result-code").textContent = summary.resultCode;

    var reportLink = byId("btn-open-report");
    if (reportLink) {
      reportLink.href = "report.html#" + encodeURIComponent(summary.resultCode);
    }

    var tbody = byId("result-table-body");
    tbody.innerHTML = "";
    for (var i = 0; i < summary.perQuestion.length; i++) {
      var item = summary.perQuestion[i];
      var tr = document.createElement("tr");

      var td1 = document.createElement("td");
      td1.textContent = item.title;

      var td2 = document.createElement("td");
      var badge = document.createElement("span");
      if (item.status === "matched") {
        badge.className = "badge badge-ok";
        badge.textContent = "一致（+1）";
      } else if (item.status === "skipped") {
        badge.className = "badge badge-skip";
        badge.textContent = "未挑戦";
      } else {
        badge.className = "badge badge-ng";
        badge.textContent = "不一致（0）";
      }
      td2.appendChild(badge);

      var td3 = document.createElement("td");
      td3.textContent = item.explanation;

      tr.appendChild(td1);
      tr.appendChild(td2);
      tr.appendChild(td3);
      tbody.appendChild(tr);
    }

    showScreen("scr-result");
  }

  function init() {
    loadDemoData(function (data) {
      state.data = data;

      var topBanner = byId("top-demo-banner");
      if (topBanner && data && data.notice) {
        topBanner.textContent = data.notice;
      }

      byId("btn-start").addEventListener("click", function () {
        state.index = 0;
        state.responses = {};
        renderQuestion();
        showScreen("scr-question");
      });

      byId("btn-q-next").addEventListener("click", function () {
        var q = state.data.questions[state.index];
        var resp = state.responses[q.id];
        if (!hasValidAnswer(q, resp)) {
          showAlert("回答を選ぶか、「わからない（未挑戦）」を押して次へ進んでください。");
          return;
        }
        if (state.index < state.data.questions.length - 1) {
          state.index++;
          renderQuestion();
        } else {
          renderResult();
        }
      });

      byId("btn-q-skip").addEventListener("click", function () {
        var q = state.data.questions[state.index];
        state.responses[q.id] = { skipped: true };
        if (state.index < state.data.questions.length - 1) {
          state.index++;
          renderQuestion();
        } else {
          renderResult();
        }
      });

      byId("btn-retry").addEventListener("click", function () {
        state.index = 0;
        state.responses = {};
        showScreen("scr-top");
      });

      byId("btn-copy-code").addEventListener("click", function () {
        var code = byId("result-code").textContent;
        var note = byId("copy-note");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard
            .writeText(code)
            .then(function () {
              note.textContent = "デモ用結果コードをコピーしました。";
              // Track Event：クリップボードへの書き込みが成功した場合のみ送信
              trackEvent("Result code copied", state.summary ? summaryProperties(state.summary) : {});
            })
            .catch(function () {
              note.textContent = "クリップボードへのコピーに失敗しました。手動で選択してコピーしてください。";
            });
        } else {
          note.textContent = "このブラウザでは自動コピーに未対応です。上のコードを手動でコピーしてください。";
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
