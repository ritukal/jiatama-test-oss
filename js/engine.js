/*
 * 地頭テスト OSS デモ版 — 公開用診断エンジン（汎用デモ採点・結果コード生成/復元）
 *
 * 注意：
 * - 本ファイルは公開コードの動作確認用サンプルです。
 * - 本番の『地頭テスト』の設問・採点データ・秘密の配点重み・評価基準は一切含みません。
 * - 外部通信は一切行いません。ブラウザ単体および Node.js で完結動作します。
 */
(function (root) {
  "use strict";

  var DEMO_NOTICE =
    "OSS デモ版（ダミー問題）：この結果表示・スコア計算は公開コードの動作確認用サンプルであり、本番の『地頭テスト』の設問・採点データ・評価基準とは一切異なります。";

  function normalizeSet(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    var out = [];
    for (var i = 0; i < arr.length; i++) {
      var v = String(arr[i]);
      if (!seen[v]) {
        seen[v] = true;
        out.push(v);
      }
    }
    out.sort();
    return out;
  }

  function arraysEqual(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  /**
   * 1問あたりの汎用デモ判定（単純一致のみ・本番配点ロジック不使用）
   */
  function evaluateQuestion(question, response) {
    var status = "unmatched";
    if (!response || response.skipped) {
      return {
        id: question.id,
        title: question.title,
        category: question.category,
        status: "skipped",
        matched: false,
        point: 0,
        explanation: question.demoExplanation || ""
      };
    }

    var matched = false;
    if (question.type === "single-choice") {
      matched = String(response.value || "") === String(question.demoAnswer);
    } else if (question.type === "multi-select" || question.type === "passage-mark") {
      var expected = normalizeSet(question.demoAnswer);
      var actual = normalizeSet(response.values || []);
      matched = arraysEqual(expected, actual);
    }

    status = matched ? "matched" : "unmatched";
    return {
      id: question.id,
      title: question.title,
      category: question.category,
      status: status,
      matched: matched,
      point: matched ? 1 : 0,
      explanation: question.demoExplanation || ""
    };
  }

  function simpleChecksum(str) {
    var sum = 0;
    for (var i = 0; i < str.length; i++) {
      sum = (sum + str.charCodeAt(i) * (i + 1)) % 97;
    }
    return (sum < 10 ? "0" : "") + String(sum);
  }

  function formatDateYMD(dateObj) {
    var d = dateObj instanceof Date ? dateObj : new Date();
    var y = d.getFullYear();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return (
      String(y) +
      (m < 10 ? "0" : "") +
      String(m) +
      (day < 10 ? "0" : "") +
      String(day)
    );
  }

  /**
   * デモ用結果コード生成（DEMO1-YYYYMMDD-M<一致>-A<回答>-T<全問>-<状態列>-<チェックサム>）
   */
  function encodeDemoCode(summary, dateObj) {
    var ymd = formatDateYMD(dateObj);
    var bits = summary.perQuestion
      .map(function (item) {
        if (item.status === "matched") return "1";
        if (item.status === "skipped") return "S";
        return "0";
      })
      .join("");
    var body =
      "DEMO1-" +
      ymd +
      "-M" +
      summary.matchedCount +
      "-A" +
      summary.attemptedCount +
      "-T" +
      summary.totalQuestions +
      "-" +
      bits;
    return body + "-" + simpleChecksum(body);
  }

  /**
   * デモ用結果コード復元
   */
  function decodeDemoCode(rawCode) {
    var cleaned = String(rawCode || "")
      .trim()
      .toUpperCase();
    var re = /^(DEMO1-(\d{8})-M(\d+)-A(\d+)-T(\d+)-([01S]+))-(\d{2})$/;
    var m = cleaned.match(re);
    if (!m) {
      return {
        ok: false,
        error: "デモ用結果コードの形式が正しくありません（例: DEMO1-20261206-M3-A3-T3-111-XX）。"
      };
    }
    var body = m[1];
    var expectedCs = simpleChecksum(body);
    if (m[7] !== expectedCs) {
      return {
        ok: false,
        error: "結果コードのチェックサムが一致しません。入力内容を確認してください。"
      };
    }

    var ymd = m[2];
    var matchedCount = parseInt(m[3], 10);
    var attemptedCount = parseInt(m[4], 10);
    var totalQuestions = parseInt(m[5], 10);
    var bits = m[6];

    if (bits.length !== totalQuestions || attemptedCount > totalQuestions || matchedCount > attemptedCount) {
      return {
        ok: false,
        error: "結果コード内の数値整合性が取れません。"
      };
    }

    var statuses = [];
    for (var i = 0; i < bits.length; i++) {
      var ch = bits.charAt(i);
      statuses.push(ch === "1" ? "matched" : ch === "S" ? "skipped" : "unmatched");
    }

    var simpleRatePercent =
      attemptedCount > 0 ? Math.round((matchedCount / attemptedCount) * 100) : null;

    return {
      ok: true,
      notice: DEMO_NOTICE,
      code: cleaned,
      date: ymd.slice(0, 4) + "-" + ymd.slice(4, 6) + "-" + ymd.slice(6, 8),
      matchedCount: matchedCount,
      attemptedCount: attemptedCount,
      skippedCount: totalQuestions - attemptedCount,
      totalQuestions: totalQuestions,
      simpleRatePercent: simpleRatePercent,
      statuses: statuses
    };
  }

  /**
   * セッション全体の汎用デモ集計（単純加算・回答完了表示のみ）
   */
  function evaluateDemoSession(questions, responsesById, dateObj) {
    var list = Array.isArray(questions) ? questions : [];
    var map = responsesById || {};
    var perQuestion = [];
    var matchedCount = 0;
    var attemptedCount = 0;
    var skippedCount = 0;

    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      var res = evaluateQuestion(q, map[q.id]);
      perQuestion.push(res);
      if (res.status === "skipped") {
        skippedCount++;
      } else {
        attemptedCount++;
        if (res.matched) matchedCount++;
      }
    }

    var simpleRatePercent =
      attemptedCount > 0 ? Math.round((matchedCount / attemptedCount) * 100) : null;

    var summary = {
      notice: DEMO_NOTICE,
      totalQuestions: list.length,
      attemptedCount: attemptedCount,
      skippedCount: skippedCount,
      matchedCount: matchedCount,
      simpleRatePercent: simpleRatePercent,
      perQuestion: perQuestion
    };

    summary.resultCode = encodeDemoCode(summary, dateObj);
    return summary;
  }

  var api = {
    DEMO_NOTICE: DEMO_NOTICE,
    evaluateQuestion: evaluateQuestion,
    evaluateDemoSession: evaluateDemoSession,
    encodeDemoCode: encodeDemoCode,
    decodeDemoCode: decodeDemoCode
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.JiatamaDemoEngine = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
