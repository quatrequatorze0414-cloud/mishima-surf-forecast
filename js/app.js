(function () {
  "use strict";

  var SETTINGS_KEY = "msf_settings_v1";
  var DEFAULT_SETTINGS = {
    coreStartHour: 4,
    coreEndHour: 11,
    waveWarnM: 1.5,
    onshoreWarnMs: 5.0,
    theme: "light",
    fontSize: "standard",
    spotId: "mishima"
  };

  function makeEmptySpotState() {
    return {
      rawDays: [],
      week: [],
      bestDayIndex: -1,
      source: "loading",       // loading | live | cache | demo
      fetchedAtLabel: "--:--",
      error: null
    };
  }

  var state = {
    settings: loadSettings(),
    spotId: "mishima",
    spotsData: {
      mishima: makeEmptySpotState(),
      heisaura: makeEmptySpotState()
    },
    rawDays: [],
    week: [],
    bestDayIndex: -1,
    selectedIndex: 0,
    activeTab: "detail",     // detail | compare | guide
    hourlyMode: "morning",   // morning (dynamic) | all (0-21h, 3h step)
    source: "loading",       // loading | live | cache | demo
    fetchedAtLabel: "--:--",
    error: null,
    isLoading: false,
    userPickedDay: false
  };
  state.spotId = state.settings.spotId === "heisaura" ? "heisaura" : "mishima";

  function getCurrentSpot() {
    return window.MSF_Spots.get(state.spotId);
  }

  function syncActiveSpotPointers() {
    var sd = state.spotsData[state.spotId] || makeEmptySpotState();
    state.rawDays = sd.rawDays;
    state.week = sd.week;
    state.bestDayIndex = sd.bestDayIndex;
    state.source = sd.source;
    state.fetchedAtLabel = sd.fetchedAtLabel;
    state.error = sd.error;
  }

  function $(id) {
    return document.getElementById(id);
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return cloneObj(DEFAULT_SETTINGS);
      var parsed = JSON.parse(raw);
      return {
        coreStartHour: clampInt(parsed.coreStartHour, 3, 6, 4),
        coreEndHour: clampInt(parsed.coreEndHour, 9, 14, 11),
        waveWarnM: clampFloat(parsed.waveWarnM, 0.8, 2.5, 1.5),
        onshoreWarnMs: clampFloat(parsed.onshoreWarnMs, 3.0, 9.0, 5.0),
        theme: parsed.theme === "dark" ? "dark" : "light",
        fontSize: parsed.fontSize === "large" ? "large" : "standard",
        spotId: parsed.spotId === "heisaura" ? "heisaura" : "mishima"
      };
    } catch (e) {
      return cloneObj(DEFAULT_SETTINGS);
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    } catch (e) {}
  }

  function cloneObj(o) {
    var out = {};
    for (var k in o) {
      if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k];
    }
    return out;
  }

  function clampInt(v, mn, mx, fb) {
    var n = parseInt(v, 10);
    if (!Number.isFinite(n)) return fb;
    return Math.max(mn, Math.min(mx, n));
  }

  function clampFloat(v, mn, mx, fb) {
    var n = parseFloat(v);
    if (!Number.isFinite(n)) return fb;
    return Math.max(mn, Math.min(mx, n));
  }

  function esc(str) {
    return String(str === null || str === undefined ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtNum(val, digits, fallback) {
    if (typeof val !== "number" || !Number.isFinite(val)) return fallback || "--";
    return val.toFixed(digits);
  }

  function applyTheme() {
    document.documentElement.setAttribute("data-theme", state.settings.theme);
    document.documentElement.setAttribute("data-font", state.settings.fontSize || "standard");
    var btn = $("btn-theme");
    if (btn) {
      btn.textContent = state.settings.theme === "dark" ? "日光" : "夜明";
      btn.setAttribute("aria-label", state.settings.theme === "dark" ? "日光モードに切替" : "夜明け前ダークモードに切替");
    }
  }

  function recomputeWeek() {
    var spots = window.MSF_Spots.LIST;
    for (var si = 0; si < spots.length; si++) {
      var sp = spots[si];
      var sd = state.spotsData[sp.id];
      if (!sd || !sd.rawDays || sd.rawDays.length === 0) continue;
      var res = window.MSF_Scoring.evaluateWeek(sd.rawDays, state.settings, sp);
      sd.week = res.days;
      sd.bestDayIndex = res.bestDayIndex;
    }
    syncActiveSpotPointers();
    if (!state.userPickedDay && state.week.length > 0) {
      var todayKey = window.MSF_Astro.getJSTNow().dateKey;
      for (var ti = 0; ti < state.week.length; ti++) {
        if (state.week[ti].dateKey === todayKey) {
          state.selectedIndex = ti;
          break;
        }
      }
    }
    if (state.selectedIndex >= state.week.length && state.week.length > 0) {
      state.selectedIndex = 0;
    }
  }

  function renderSpotSwitch() {
    var curSpot = getCurrentSpot();
    var titleEl = $("brand-title-text");
    var subEl = $("brand-sub-text");
    if (titleEl) titleEl.textContent = curSpot.titleName;
    if (subEl) subEl.textContent = curSpot.areaLabel;

    var spots = window.MSF_Spots.LIST;
    for (var i = 0; i < spots.length; i++) {
      var sp = spots[i];
      var btn = $("spot-btn-" + sp.id);
      if (!btn) continue;
      var active = (sp.id === state.spotId);
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");

      var pill = btn.querySelector(".spot-score-pill");
      if (pill) {
        var sd = state.spotsData[sp.id];
        var dayItem = (sd && sd.week && sd.week[state.selectedIndex]) ? sd.week[state.selectedIndex] : null;
        pill.textContent = dayItem ? (dayItem.rank.mark + " " + dayItem.score + "点") : "--";
      }
    }
  }

  function renderStatusBanner() {
    var bar = $("data-status-bar");
    if (!bar) return;
    if (state.source === "loading") {
      bar.className = "status-bar status-loading";
      bar.innerHTML = "<span>最新の海況データを取得中...</span>";
      return;
    }
    if (state.source === "live") {
      bar.className = "status-bar status-live";
      bar.innerHTML = "<span>Open-Meteo 最新予報</span><span>" + esc(state.fetchedAtLabel) + " 更新</span>";
      return;
    }
    if (state.source === "cache") {
      bar.className = "status-bar status-cache";
      bar.innerHTML = "<span>キャッシュ表示中（オフライン等）</span><span>" + esc(state.fetchedAtLabel) + " 時点</span>";
      return;
    }
    bar.className = "status-bar status-demo";
    bar.innerHTML = "<span>模擬データ表示中（オフライン・未取得）</span><span>接続後に更新</span>";
  }

  function renderWeekBar() {
    var wrap = $("week-strip");
    if (!wrap) return;
    var todayKey = window.MSF_Astro.getJSTNow().dateKey;
    var html = state.week.map(function (d, idx) {
      var isSel = idx === state.selectedIndex;
      var cls = "day-chip rank-" + d.rank.code + (isSel ? " is-selected" : "") + (d.isBestDay ? " is-best-day" : "");
      var wdCls = d.weekdayIndex === 0 ? "wd-sun" : (d.weekdayIndex === 6 ? "wd-sat" : "");
      var tag = d.isBestDay ? '<span class="chip-best">★ベスト</span>' :
        (d.dateKey === todayKey ? '<span class="chip-today">今日</span>' : '<span class="chip-spacer">&nbsp;</span>');
      var waveStr = fmtNum(d.core.waveAvg, 1, "--") + "m";
      var relShort = d.core.relWind.shortLabel;
      return '<button type="button" class="' + cls + '" data-day-idx="' + idx + '" aria-pressed="' + (isSel ? "true" : "false") + '">' +
        tag +
        '<span class="chip-date">' + d.month + "/" + d.day + '<em class="chip-wd ' + wdCls + '">' + d.weekday + '</em></span>' +
        '<span class="chip-mark">' + d.rank.mark + '</span>' +
        '<span class="chip-score">' + d.score + '点</span>' +
        '<span class="chip-meta">' + waveStr + '</span>' +
        '<span class="chip-wind wind-tone-' + d.core.relWind.badgeTone + '">' + esc(relShort) + '</span>' +
        "</button>";
    }).join("");
    wrap.innerHTML = html;

    var btns = wrap.querySelectorAll("[data-day-idx]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function () {
        var idx = parseInt(this.getAttribute("data-day-idx"), 10);
        if (Number.isFinite(idx)) {
          state.selectedIndex = idx;
          state.userPickedDay = true;
          state.activeTab = "detail";
          renderAll();
        }
      });
    }
  }

  function renderTabs() {
    var tabs = ["detail", "compare", "guide"];
    tabs.forEach(function (t) {
      var btn = $("tab-btn-" + t);
      var panel = $("panel-" + t);
      var active = state.activeTab === t;
      if (btn) {
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      }
      if (panel) {
        panel.hidden = !active;
      }
    });
  }

  function buildDayHeaderLabel(d) {
    var astro = window.MSF_Astro;
    var tp = astro.parseDateKey(astro.getJSTNow().dateKey);
    var dp = astro.parseDateKey(d.dateKey);
    var diffDays = Math.round((Date.UTC(dp.year, dp.month - 1, dp.day) - Date.UTC(tp.year, tp.month - 1, tp.day)) / 86400000);
    if (diffDays === 0) return "今日";
    if (diffDays === 1) return "翌日";
    if (diffDays === 2) return "明後日";
    if (diffDays > 2) return diffDays + "日後";
    if (diffDays === -1) return "昨日";
    return Math.abs(diffDays) + "日前";
  }

  function renderDetailPanel() {
    var container = $("detail-card-host");
    if (!container) return;
    var d = state.week[state.selectedIndex];
    if (!d) {
      container.innerHTML = '<div class="card empty-card">データを読み込み中です...</div>';
      return;
    }

    var jstNow = window.MSF_Astro.getJSTNow();
    var isToday = (d.dateKey === jstNow.dateKey);
    var relDayLabel = buildDayHeaderLabel(d);
    var wdCls = d.weekdayIndex === 0 ? "wd-sun" : (d.weekdayIndex === 6 ? "wd-sat" : "");
    var charts = window.MSF_Charts;

    // 警告/ベストバナー
    var bannerHtml = "";
    if (d.alertBanner) {
      bannerHtml = '<div class="alert-banner alert-' + d.alertBanner.tone + '">' +
        '<span class="alert-icon" aria-hidden="true">' + (d.alertBanner.tone === "best" ? "★" : "!") + '</span>' +
        '<div class="alert-body">' +
        '<div class="alert-title">' + esc(d.alertBanner.title) + '</div>' +
        (d.alertBanner.sub ? '<div class="alert-sub">' + esc(d.alertBanner.sub) + '</div>' : "") +
        "</div></div>";
    }

    // 波高メーター割合 (0〜2.5m基準)
    var wavePct = d.core.waveAvg !== null ? Math.min(100, Math.round((d.core.waveAvg / 2.5) * 100)) : 0;
    var waveCardTone = (d.core.waveMax || 0) >= 2.0 ? "kpi-bad" : ((d.core.waveMax || 0) >= state.settings.waveWarnM ? "kpi-warn" : "kpi-normal");
    var waveStatusText = (d.core.waveMax || 0) >= 2.0 ? "危険" : ((d.core.waveMax || 0) >= state.settings.waveWarnM ? "注意" : "良好");

    // 風カードトーン（バナー・1日最大と統一: 突風16m/s以上で赤、12m/s以上で黄）
    var windCardTone = (d.core.windMax || 0) >= 10 || (d.core.gustMax || 0) >= 16.0 || (d.core.relWind.category === "onshore" && (d.core.windMax || 0) >= state.settings.onshoreWarnMs)
      ? "kpi-bad" : ((d.core.gustMax || 0) >= 12.0 || (d.core.windMax || 0) >= 6.5 ? "kpi-warn" : "kpi-normal");

    // 水温前日比
    var sstDiffStr = "";
    if (d.core.sstDiff !== null) {
      var sign = d.core.sstDiff > 0 ? "+" : "";
      sstDiffStr = "前日比 " + sign + d.core.sstDiff.toFixed(1) + "℃";
    } else {
      sstDiffStr = "海面水温";
    }
    var sstPct = d.core.sstAvg !== null ? Math.max(5, Math.min(95, Math.round(((d.core.sstAvg - 12) / 14) * 100))) : 50;

    // 気圧表示
    var pressStr = d.core.pressure !== null ? d.core.pressure + "hPa" : "--";
    var pressSub = d.core.pressureTrend.arrow + " " + d.core.pressureTrend.label +
      (d.core.pressureTrend.delta !== null ? " (" + (d.core.pressureTrend.delta > 0 ? "+" : "") + d.core.pressureTrend.delta.toFixed(1) + ")" : "");

    // 満干潮文字列
    var highStr = d.tide.highs.length > 0 ? d.tide.highs.map(function (e) { return e.timeStr + " (" + e.cm + "cm)"; }).join(" / ") : "なし";
    var lowStr = d.tide.lows.length > 0 ? d.tide.lows.map(function (e) { return e.timeStr + " (" + e.cm + "cm)"; }).join(" / ") : "なし";

    // スコア内訳バー
    var bd = d.scoreBreakdown;
    var scoreNote = d.capReason ? "※安全上限適用: " + d.capReason : "朝" + d.coreStartHour + "〜" + d.coreEndHour + "時の総合評価";

    // 時間帯テーブル
    var hourlyTableHtml = buildHourlyTable(d, isToday, jstNow.hour);

    var html = '<article class="card detail-card">' +
      '<div class="detail-head">' +
        '<div class="detail-head-left">' +
          '<h2 class="detail-title">' +
            '<span class="rel-day">' + esc(relDayLabel) + '</span> ' +
            '<span class="abs-date">' + d.month + "/" + d.day + '</span> ' +
            '<span class="wd ' + wdCls + '">(' + d.weekday + ')</span> ' +
            '<span class="tide-name-badge">' + esc(d.moon.tideName) + '</span>' +
          '</h2>' +
          '<div class="detail-sub">' +
            '<span>狙い窓 ' + d.coreStartHour + ':00〜' + d.coreEndHour + ':00</span>' +
            '<span>薄明 ' + d.sun.dawnStr + ' / 日の出 ' + d.sun.sunriseStr + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="detail-head-right">' +
          '<span class="rank-pill pill-' + d.rank.code + '">' + esc(d.rank.badgeText) + '</span>' +
          '<span class="score-pill"><strong>' + d.score + '</strong><small>/100</small></span>' +
        '</div>' +
      '</div>' +

      bannerHtml +

      '<div class="kpi-grid">' +
        // 1. 波高・周期・波向
        '<div class="kpi-box ' + waveCardTone + '">' +
          '<div class="kpi-label"><span>波高・' + waveStatusText + '</span><span class="kpi-trend">' + d.core.waveTrend.arrow + esc(d.core.waveTrend.label) + '</span></div>' +
          '<div class="kpi-val">' + fmtNum(d.core.waveAvg, 2) + '<small>m</small></div>' +
          '<div class="meter-track"><div class="meter-fill meter-wave" style="width:' + wavePct + '%"></div></div>' +
          '<div class="kpi-foot">' +
            '<span>最大 ' + fmtNum(d.core.waveMax, 2) + 'm</span>' +
            '<span>周期 ' + fmtNum(d.core.periodAvg, 1) + 's</span>' +
            '<span>' + esc(d.core.waveCompass) + '・' + esc(d.core.relWave.shortLabel) + '</span>' +
          '</div>' +
        '</div>' +

        // 2. 風・スポット海岸ミニコンパス
        '<div class="kpi-box ' + windCardTone + '">' +
          '<div class="kpi-label"><span>風（' + d.coreStartHour + '〜' + d.coreEndHour + '時）</span><span class="rel-wind-badge wind-tone-' + d.core.relWind.badgeTone + '">' + esc(d.core.relWind.shortLabel) + '</span></div>' +
          '<div class="kpi-wind-row">' +
            charts.coastCompassSVG(d.core.windDirDeg, d.core.waveDirDeg, 48, getCurrentSpot()) +
            '<div class="kpi-wind-nums">' +
              '<div class="kpi-val">' + fmtNum(d.core.windAvg, 1) + '<small>m/s</small></div>' +
              '<div class="kpi-subline">' + esc(d.core.windCompass) + '・<strong>' + esc(d.core.relWind.label) + '</strong></div>' +
              '<div class="kpi-subline gust-line">突風 ' + fmtNum(d.core.gustMax, 1) + 'm/s</div>' +
            '</div>' +
          '</div>' +
        '</div>' +

        // 3. 天気・朝気温・体感・濁り
        '<div class="kpi-box">' +
          '<div class="kpi-label"><span>天気（朝）</span><span class="turb-badge turb-' + d.core.turbidity.tone + '">' + esc(d.core.turbidity.shortLabel) + '</span></div>' +
          '<div class="kpi-wx-row">' +
            charts.weatherIconSVG(d.morningHour.weatherIcon, 26) +
            '<div class="kpi-val">' + (d.core.tempMin !== null ? d.core.tempMin : "--") + '<small>℃</small></div>' +
          '</div>' +
          '<div class="kpi-foot">' +
            '<span>' + esc(d.morningHour.weatherLabel) + '・降水' + d.core.precipProbMax + '%</span>' +
            '<span>体感 ' + (d.core.feelsLikeMin !== null ? d.core.feelsLikeMin : "--") + '℃</span>' +
            '<span>日差 ' + (d.dayMax.tempMax !== null ? d.dayMax.tempMax : "--") + '/' + (d.dayMax.tempMin !== null ? d.dayMax.tempMin : "--") + '℃</span>' +
            '<span>前日雨 ' + d.core.turbidity.rainMm + 'mm</span>' +
          '</div>' +
        '</div>' +

        // 4. 水温・気圧
        '<div class="kpi-box">' +
          '<div class="kpi-label"><span>水温・気圧</span><span class="kpi-trend">' + esc(pressStr) + '</span></div>' +
          '<div class="kpi-val kpi-sst">' + fmtNum(d.core.sstAvg, 1) + '<small>℃</small></div>' +
          '<div class="meter-track"><div class="meter-fill meter-sst" style="width:' + sstPct + '%"></div></div>' +
          '<div class="kpi-foot">' +
            '<span>' + esc(sstDiffStr) + '</span>' +
            '<span>気圧 ' + esc(pressSub) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +

      // 実戦コメント
      '<div class="advice-box">' +
        '<span class="advice-label">サーフメモ</span>' +
        '<p class="advice-text">' + esc(d.advice) + '</p>' +
      '</div>' +

      // 潮位・活性（全幅）＋ 天文・ピーク（3列ストリップ）
      '<div class="marine-stack">' +
        '<div class="tide-full">' +
          '<div class="section-mini-head">' +
            '<span>潮位・活性 <small>布良</small></span>' +
            '<span class="tide-now-val">朝潮位 ' + d.core.morningTideInfo.cm + 'cm <small>' + esc(d.core.morningTideInfo.state) + '</small></span>' +
          '</div>' +
          '<div class="tide-chart-wrap">' + charts.tideActivityChartSVG(d, isToday, jstNow.minutesOfDay) + '</div>' +
          '<div class="legend-row">' +
            '<span><i class="lg-line lg-tide"></i>潮位</span>' +
            '<span><i class="lg-line lg-act"></i>魚活性(推定)</span>' +
            '<span><i class="lg-box lg-core"></i>狙い帯</span>' +
          '</div>' +
          '<div class="act-summary">' +
            '朝活性 <strong>' + d.activity.morningScore + '</strong>（' + esc(d.activity.morningLabel) + '）／ ピーク <strong>' + d.activity.peakTimeStr + '</strong>頃（' + d.activity.peakScore + '）' +
          '</div>' +
          '<div class="tide-times">' +
            '<span><strong>満潮</strong> ' + esc(highStr) + '</span>' +
            '<span><strong>干潮</strong> ' + esc(lowStr) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="astro-strip">' +
          '<div class="astro-block">' +
            '<div class="astro-label">薄明・出/入</div>' +
            charts.sunArcSVG(d.sun, isToday, jstNow.minutesOfDay) +
            '<div class="astro-main">出 ' + d.sun.sunriseStr + '</div>' +
            '<div class="astro-sub">薄明 ' + d.sun.dawnStr + '</div>' +
            '<div class="astro-sub">入 ' + d.sun.sunsetStr + '</div>' +
          '</div>' +

          '<div class="astro-block">' +
            '<div class="astro-label">月・潮</div>' +
            '<div class="moon-stack">' +
              charts.moonPhaseSVG(d.moon.elongDeg, 28) +
              '<div class="astro-main">' + esc(d.moon.tideName) + ' ' + d.moon.illumination + '%</div>' +
              '<div class="astro-sub">月齢 ' + d.moon.age.toFixed(1) + '</div>' +
            '</div>' +
          '</div>' +

          '<div class="astro-block">' +
            '<div class="astro-label">1日最大</div>' +
            '<div class="peak-line"><span>波</span><strong class="' + ((d.dayMax.waveVal || 0) >= 2.0 ? "txt-bad" : ((d.dayMax.waveVal || 0) >= state.settings.waveWarnM ? "txt-warn" : "")) + '">' + fmtNum(d.dayMax.waveVal, 2) + 'm</strong><small>' + d.dayMax.waveHour + '時</small></div>' +
            '<div class="peak-line"><span>風</span><strong>' + fmtNum(d.dayMax.windVal, 1) + '</strong><small>' + d.dayMax.windHour + '時</small></div>' +
            '<div class="peak-line"><span>突</span><strong class="' + ((d.dayMax.gustVal || 0) >= 16.0 ? "txt-bad" : ((d.dayMax.gustVal || 0) >= 12.0 ? "txt-warn" : "")) + '">' + fmtNum(d.dayMax.gustVal, 1) + '</strong><small>' + d.dayMax.gustHour + '時</small></div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      // 時間帯別テーブル
      '<div class="hourly-section">' +
        '<div class="hourly-head">' +
          '<h3 class="hourly-title">時間帯ごとの波・風・潮位</h3>' +
          '<div class="seg-toggle" role="group" aria-label="時間帯表示切替">' +
            '<button type="button" class="seg-btn ' + (state.hourlyMode === "morning" ? "is-active" : "") + '" data-hmode="morning">午前1h</button>' +
            '<button type="button" class="seg-btn ' + (state.hourlyMode === "all" ? "is-active" : "") + '" data-hmode="all">終日3h</button>' +
          '</div>' +
        '</div>' +
        '<div class="hourly-scroll">' + hourlyTableHtml + '</div>' +
        '<div class="hourly-note">※矢印は風の吹いていく向き（上が北）／ 下段の「突」は最大瞬間風速(m/s)</div>' +
      '</div>' +

      // スコア内訳
      '<div class="breakdown-section">' +
        '<div class="breakdown-head"><span>スコア内訳（' + esc(scoreNote) + '）</span><span>' + d.score + ' / 100</span></div>' +
        '<div class="bd-grid">' +
          bdItem("波の釣りやすさ", bd.wave, 35) +
          bdItem("風・キャスト適性", bd.wind, 30) +
          bdItem("朝マヅメ潮動き", bd.tide, 20) +
          bdItem("天気・気圧・濁り", bd.env, 15) +
        '</div>' +
      '</div>' +
    '</article>';

    container.innerHTML = html;

    var hBtns = container.querySelectorAll("[data-hmode]");
    for (var i = 0; i < hBtns.length; i++) {
      hBtns[i].addEventListener("click", function () {
        state.hourlyMode = this.getAttribute("data-hmode");
        renderDetailPanel();
      });
    }
  }

  function bdItem(label, val, max) {
    var pct = Math.round((val / max) * 100);
    return '<div class="bd-item">' +
      '<div class="bd-lbl"><span>' + esc(label) + '</span><span>' + val + '/' + max + '</span></div>' +
      '<div class="meter-track"><div class="meter-fill meter-bd" style="width:' + pct + '%"></div></div>' +
      "</div>";
  }

  function buildHourlyTable(d, isToday, nowHour) {
    var indices = [];
    if (state.hourlyMode === "morning") {
      var sH = Math.max(0, Math.min(3, d.coreStartHour - 1));
      var eH = Math.min(23, Math.max(12, d.coreEndHour));
      for (var hi = sH; hi <= eH; hi++) {
        indices.push(hi);
      }
    } else {
      indices = [0, 3, 6, 9, 12, 15, 18, 21];
    }
    var charts = window.MSF_Charts;

    var cols = indices.map(function (hr) {
      var h = d.hours[hr];
      if (!h) return "";
      var isCore = hr >= d.coreStartHour && hr <= d.coreEndHour;
      var isNow = isToday && hr === nowHour;
      var cls = "hr-col" + (isCore ? " is-core" : "") + (isNow ? " is-now" : "");
      var wTone = (h.waveHeight || 0) >= 2.0 ? "txt-bad" : ((h.waveHeight || 0) >= state.settings.waveWarnM ? "txt-warn" : "");
      var gTone = (h.windGusts || 0) >= 16.0 ? "txt-bad" : ((h.windGusts || 0) >= 12.0 ? "txt-warn" : "");
      var tideSym = h.tideRate >= 4 ? "↗" : (h.tideRate <= -4 ? "↘" : "→");

      return '<div class="' + cls + '">' +
        '<div class="hr-time">' + hr + '時</div>' +
        '<div class="hr-wx">' + charts.weatherIconSVG(h.weatherIcon, 20) + '</div>' +
        '<div class="hr-temp">' + (h.temp !== null ? Math.round(h.temp) + "°" : "--") + '</div>' +
        '<div class="hr-prob">' + (h.precipProb !== null ? Math.round(h.precipProb) + "%" : "--") + '</div>' +
        '<div class="hr-sep"></div>' +
        '<div class="hr-wave ' + wTone + '">' + fmtNum(h.waveHeight, 1) + '<small>m</small></div>' +
        '<div class="hr-per">' + fmtNum(h.wavePeriod, 0) + 's</div>' +
        '<div class="hr-sep"></div>' +
        '<div class="hr-arrow wind-tone-' + h.relWind.badgeTone + '">' + charts.windArrowSVG(h.windDir, 15, "") + '</div>' +
        '<div class="hr-rel wind-tone-' + h.relWind.badgeTone + '">' + esc(h.relWind.shortLabel) + '</div>' +
        '<div class="hr-ws">' + fmtNum(h.windSpeed, 1) + '</div>' +
        '<div class="hr-gust ' + gTone + '">突' + fmtNum(h.windGusts, 0) + '</div>' +
        '<div class="hr-sep"></div>' +
        '<div class="hr-tide">' + h.tideCm + '<small>cm</small></div>' +
        '<div class="hr-tdir">' + tideSym + '</div>' +
      '</div>';
    }).join("");

    return '<div class="hr-grid hr-mode-' + state.hourlyMode + '">' + cols + '</div>';
  }

  function renderComparePanel() {
    var host = $("compare-host");
    if (!host) return;
    if (state.week.length === 0) {
      host.innerHTML = '<div class="card empty-card">読み込み中...</div>';
      return;
    }

    var rows = state.week.map(function (d, idx) {
      var wdCls = d.weekdayIndex === 0 ? "wd-sun" : (d.weekdayIndex === 6 ? "wd-sat" : "");
      var bestTag = d.isBestDay ? '<span class="cmp-best-badge">★今週ベスト</span>' : "";
      return '<button type="button" class="cmp-row rank-border-' + d.rank.code + '" data-cmp-idx="' + idx + '">' +
        '<div class="cmp-date-col">' +
          '<div class="cmp-date">' + d.month + "/" + d.day + '<span class="' + wdCls + '">(' + d.weekday + ')</span></div>' +
          '<div class="cmp-tide-name">' + esc(d.moon.tideName) + ' ' + bestTag + '</div>' +
        '</div>' +
        '<div class="cmp-rank-col">' +
          '<span class="rank-pill pill-' + d.rank.code + '">' + d.rank.mark + ' ' + d.score + '点</span>' +
          '<span class="cmp-trend">' + d.core.waveTrend.arrow + esc(d.core.waveTrend.label) + '</span>' +
        '</div>' +
        '<div class="cmp-metrics">' +
          '<div><small>波(最大)</small><strong>' + fmtNum(d.core.waveAvg, 1) + '<span class="cmp-sub">(' + fmtNum(d.core.waveMax, 1) + ')m</span></strong></div>' +
          '<div><small>周期</small><strong>' + fmtNum(d.core.periodAvg, 1) + 's</strong></div>' +
          '<div><small>風・向き</small><strong class="wind-tone-' + d.core.relWind.badgeTone + '">' + fmtNum(d.core.windAvg, 1) + ' ' + esc(d.core.relWind.shortLabel) + '</strong></div>' +
          '<div><small>朝水温</small><strong>' + fmtNum(d.core.sstAvg, 1) + '℃</strong></div>' +
        '</div>' +
        '<div class="cmp-foot">' +
          '<span>薄明 ' + d.sun.dawnStr + ' / 出 ' + d.sun.sunriseStr + '</span>' +
          '<span>降水 ' + d.core.precipProbMax + '% / 突風 ' + fmtNum(d.core.gustMax, 1) + 'm/s</span>' +
          '<span>' + esc(d.core.turbidity.shortLabel) + '</span>' +
        '</div>' +
      '</button>';
    }).join("");

    host.innerHTML = '<div class="cmp-header">' +
      '<h2>今週の出撃カレンダー比較</h2>' +
      '<p>対象時間: <strong>' + state.settings.coreStartHour + ':00〜' + state.settings.coreEndHour + ':00</strong>（行をタップすると詳細を表示）</p>' +
      '</div>' +
      '<div class="cmp-list">' + rows + '</div>';

    var btns = host.querySelectorAll("[data-cmp-idx]");
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener("click", function () {
        var idx = parseInt(this.getAttribute("data-cmp-idx"), 10);
        if (Number.isFinite(idx)) {
          state.selectedIndex = idx;
          state.userPickedDay = true;
          state.activeTab = "detail";
          renderAll();
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    }
  }

  function renderGuidePanel() {
    var host = $("guide-host");
    if (!host) return;
    var spot = getCurrentSpot();
    var isHeisa = (spot.id === "heisaura");

    var spotCardHtml = isHeisa
      ? '<div class="card guide-card">' +
          '<h2>平砂浦海岸（館山市）サーフ特性</h2>' +
          '<dl class="guide-dl">' +
            '<dt>海岸の向き・方位</dt><dd>南西向き（法線 215° / 海岸線 125°SE〜305°NW）。<strong>北東〜東風（35°付近）が完全オフショア（追い風）</strong>で、三島海岸でジャンクになる北東風の日でも面が整いやすい好条件になります。南西〜南風は向かい風（オンショア）。</dd>' +
            '<dt>主要エリア</dt><dd>全長約5kmの遠浅ビーチ。旧ファミリーパーク／アロハガーデンたてやま下の<strong>巴川河口周辺</strong>はベイトが集まりやすく、ヒラメ・マゴチ・シーバスの一級ポイントです。</dd>' +
            '<dt>濁りと河口水量</dt><dd>前日24hの降水量が 5mm超でやや濁り、20mm超で濁り・流木に注意。雨後は河口脇のアピール系カラーや波動強めのルアーが有効。</dd>' +
            '<dt>安全・マナー</dt><dd>外洋に開けているため、台風時や南西うねりではサイズが一気に上がり離岸流も強まります。サーフィンの超メジャーポイントでもあるため、サーファーとの距離を十分に確保し、現地の有料駐車場・ルールに従ってください。</dd>' +
          '</dl>' +
        '</div>'
      : '<div class="card guide-card">' +
          '<h2>三島海岸（南房総市）サーフ特性</h2>' +
          '<dl class="guide-dl">' +
            '<dt>海岸の向き・方位</dt><dd>南東〜東向き（法線 125° / 海岸線 35°NE〜215°SW）。<strong>北西〜西風（305°付近）が完全オフショア（追い風）</strong>で飛距離・面ともに良好。南東〜南風は向かい風（オンショア）。</dd>' +
            '<dt>主要エリア</dt><dd>丸山川河口周辺〜道の駅ローズマリー公園前。河口の両脇は地形変化が付きやすく、フラットフィッシュ（ヒラメ・マゴチ）やシーバスの実績ポイント。</dd>' +
            '<dt>濁りと河口水量</dt><dd>前日24hの降水量が 5mm超でやや濁り、20mm超で濁り・流木に注意。雨後はアピール系（チャート・ゴールド）や波動強めのルアーが有効。</dd>' +
            '<dt>安全・マナー</dt><dd>外房〜南房総の遠浅サーフは<strong>長周期うねり時の突然のセット波・離岸流</strong>に注意。人気サーフィンエリアでもあるため、サーファーとの距離を十分に確保し、現地の駐車ルールに従ってください。</dd>' +
          '</dl>' +
        '</div>';

    var compareGuideHtml =
      '<div class="card guide-card">' +
        '<h2>三島海岸 ⇔ 平砂浦 風向き使い分け</h2>' +
        '<dl class="guide-dl">' +
          '<dt>北西〜西の風（冬に多い）</dt><dd><strong>三島海岸 ◎（追い風）</strong> ／ 平砂浦 △（横風・右→左）。まず三島海岸をチェックするのが鉄則です。</dd>' +
          '<dt>北東〜東の風</dt><dd><strong>平砂浦 ◎（追い風）</strong> ／ 三島海岸 △（横風・左→右）。三島が釣りにくい北東風の日は平砂浦が狙い目です。</dd>' +
          '<dt>南〜南西・南東の風</dt><dd>両海岸とも向かい風（オンショア）になりやすく、波が立ちやすいため無理な釣行は控えましょう。</dd>' +
        '</dl>' +
      '</div>';

    host.innerHTML =
      spotCardHtml +
      compareGuideHtml +
      '<div class="card guide-card">' +
        '<h2>季節別ターゲット目安（共通）</h2>' +
        '<ul class="guide-list">' +
          '<li><strong>晩秋〜冬（11〜2月）:</strong> ヒラメ・シーバス・座布団クラス。朝マヅメのオフショア＋下げ始めが好機。防寒・ウエーダー浸水対策必須。</li>' +
          '<li><strong>春（3〜5月）:</strong> マゴチ・ヒラメ・シロギス始まり。南風（オンショア）が強まりやすいので午前早めが有利。</li>' +
          '<li><strong>夏〜初秋（6〜10月）:</strong> マゴチ・シロギス・青物（ワカシ・ショゴ・イナダ）・イシモチ。台風うねりに注意。</li>' +
        '</ul>' +
      '</div>' +
      '<div class="card guide-card">' +
        '<h2>一次情報・公式リンク（オンライン時）</h2>' +
        '<div class="link-list">' +
          '<a class="ext-link" href="https://www.data.jma.go.jp/kaiyou/db/tide/suisan/suisan.php?stn=MR" target="_blank" rel="noopener noreferrer">気象庁｜潮位表（布良）<span>→</span></a>' +
          '<a class="ext-link" href="https://www.jma.go.jp/bosai/warning/#area_type=offices&area_code=120000" target="_blank" rel="noopener noreferrer">気象庁｜千葉県 警報・注意報<span>→</span></a>' +
          '<a class="ext-link" href="https://www6.kaiho.mlit.go.jp/03kanku/chiba/" target="_blank" rel="noopener noreferrer">海上保安庁 MICS｜千葉沿岸ライブ風・波<span>→</span></a>' +
          '<a class="ext-link" href="https://www.river.go.jp/" target="_blank" rel="noopener noreferrer">国交省｜川の防災情報（雨量・水位）<span>→</span></a>' +
        '</div>' +
      '</div>' +
      '<div class="card guide-card disclaimer-card">' +
        '<h2>データ出典と限界</h2>' +
        '<p>天気・風・突風・気圧・波浪・水温は <strong>Open-Meteo Weather / Marine API</strong>（約8km解像度モデル）を使用しています。潮位・満干潮は気象庁「布良」公開調和定数を用いた<strong>9分潮天文潮位</strong>（気象潮・気圧・黒潮蛇行の偏差は非反映）です。</p>' +
        '<p>局地的な地形波・離岸流・セット波はモデル値より大きくなることがあります。本アプリは釣行計画の参考用であり、最終判断は必ず公式気象情報と現場目視で行ってください。</p>' +
      '</div>';
  }

  function renderAll() {
    applyTheme();
    syncActiveSpotPointers();
    renderSpotSwitch();
    renderStatusBanner();
    renderWeekBar();
    renderTabs();
    renderDetailPanel();
    renderComparePanel();
    renderGuidePanel();
  }

  function openSettings() {
    $("set-start-hour").value = String(state.settings.coreStartHour);
    $("set-end-hour").value = String(state.settings.coreEndHour);
    $("set-wave-warn").value = state.settings.waveWarnM.toFixed(1);
    $("set-onshore-warn").value = state.settings.onshoreWarnMs.toFixed(1);
    $("set-font-size").value = state.settings.fontSize || "standard";
    $("settings-modal").hidden = false;
  }

  function closeSettings() {
    $("settings-modal").hidden = true;
  }

  function bindControls() {
    // 2スポット切替ボタン
    window.MSF_Spots.LIST.forEach(function (sp) {
      var sBtn = $("spot-btn-" + sp.id);
      if (sBtn) {
        sBtn.addEventListener("click", function () {
          if (state.spotId === sp.id) return;
          state.spotId = sp.id;
          state.settings.spotId = sp.id;
          saveSettings();
          syncActiveSpotPointers();
          renderAll();
        });
      }
    });

    ["detail", "compare", "guide"].forEach(function (t) {
      var btn = $("tab-btn-" + t);
      if (btn) {
        btn.addEventListener("click", function () {
          state.activeTab = t;
          renderTabs();
        });
      }
    });

    var btnRefresh = $("btn-refresh");
    if (btnRefresh) {
      btnRefresh.addEventListener("click", function () {
        loadData(true);
      });
    }

    var btnTheme = $("btn-theme");
    if (btnTheme) {
      btnTheme.addEventListener("click", function () {
        state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
        saveSettings();
        applyTheme();
      });
    }

    var btnSettings = $("btn-settings");
    if (btnSettings) btnSettings.addEventListener("click", openSettings);
    var btnCloseSet = $("btn-close-settings");
    if (btnCloseSet) btnCloseSet.addEventListener("click", closeSettings);
    var modalBg = $("settings-modal");
    if (modalBg) {
      modalBg.addEventListener("click", function (e) {
        if (e.target === modalBg) closeSettings();
      });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        var sm = $("settings-modal");
        if (sm && !sm.hidden) closeSettings();
      }
    });

    var btnSaveSet = $("btn-save-settings");
    if (btnSaveSet) {
      btnSaveSet.addEventListener("click", function () {
        var st = clampInt($("set-start-hour").value, 3, 6, 4);
        var en = clampInt($("set-end-hour").value, Math.max(st + 2, 9), 14, 11);
        state.settings.coreStartHour = st;
        state.settings.coreEndHour = en;
        state.settings.waveWarnM = clampFloat($("set-wave-warn").value, 0.8, 2.5, 1.5);
        state.settings.onshoreWarnMs = clampFloat($("set-onshore-warn").value, 3.0, 9.0, 5.0);
        state.settings.fontSize = $("set-font-size").value === "large" ? "large" : "standard";
        saveSettings();
        recomputeWeek();
        renderAll();
        closeSettings();
      });
    }

    // 日別カードのスワイプで日送り（横スクロール領域や操作要素内は無効化）
    var swipeHost = $("panel-detail");
    if (swipeHost) {
      var touchStartX = 0;
      var touchStartY = 0;
      var swipeIgnored = false;
      swipeHost.addEventListener("touchstart", function (e) {
        if (!e.touches || e.touches.length !== 1) {
          swipeIgnored = true;
          return;
        }
        var t = e.target;
        if (t && t.closest && t.closest(".hourly-scroll, .hourly-section, button, select, input, a")) {
          swipeIgnored = true;
          return;
        }
        swipeIgnored = false;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      }, { passive: true });
      swipeHost.addEventListener("touchend", function (e) {
        if (swipeIgnored) {
          swipeIgnored = false;
          return;
        }
        var t = e.target;
        if (t && t.closest && t.closest(".hourly-scroll, .hourly-section")) {
          return;
        }
        if (!e.changedTouches || e.changedTouches.length !== 1) return;
        var dx = e.changedTouches[0].clientX - touchStartX;
        var dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          if (dx < 0 && state.selectedIndex < state.week.length - 1) {
            state.selectedIndex++;
            state.userPickedDay = true;
            renderAll();
          } else if (dx > 0 && state.selectedIndex > 0) {
            state.selectedIndex--;
            state.userPickedDay = true;
            renderAll();
          }
        }
      }, { passive: true });
    }
  }

  function loadData(forceRefresh) {
    if (state.isLoading) return;
    state.isLoading = true;
    var btn = $("btn-refresh");
    if (btn) btn.classList.add("is-spinning");

    var spots = window.MSF_Spots.LIST;
    var tasks = spots.map(function (sp) {
      return window.MSF_API.fetchForecastData(sp, forceRefresh);
    });

    Promise.all(tasks).then(function (results) {
      for (var i = 0; i < results.length; i++) {
        var res = results[i];
        var sid = res.spotId || spots[i].id;
        state.spotsData[sid] = {
          rawDays: res.rawDays,
          week: [],
          bestDayIndex: -1,
          source: res.source,
          fetchedAtLabel: res.fetchedAtLabel,
          error: res.error
        };
      }
      recomputeWeek();
      renderAll();
    }).finally(function () {
      state.isLoading = false;
      if (btn) btn.classList.remove("is-spinning");
    });
  }

  function registerSW() {
    if (window.MSF_STANDALONE) return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    }
  }

  function init() {
    applyTheme();
    bindControls();

    // 各スポットのキャッシュがあれば即描画してから裏で最新を並列取得
    var hasAnyCache = false;
    var spots = window.MSF_Spots.LIST;
    for (var i = 0; i < spots.length; i++) {
      var sp = spots[i];
      var cached = window.MSF_API.loadCache(sp.id);
      if (cached) {
        hasAnyCache = true;
        state.spotsData[sp.id] = {
          rawDays: cached.rawDays,
          week: [],
          bestDayIndex: -1,
          source: "cache",
          fetchedAtLabel: window.MSF_API.formatFetchedAt(cached.fetchedAt),
          error: null
        };
      }
    }
    if (hasAnyCache) {
      recomputeWeek();
      renderAll();
    } else {
      renderSpotSwitch();
      renderStatusBanner();
    }

    loadData(false);
    registerSW();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.MSF_App = {
    state: state,
    refresh: function () { loadData(true); }
  };
})();
