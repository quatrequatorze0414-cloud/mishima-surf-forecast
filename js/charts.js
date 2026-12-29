(function () {
  "use strict";

  function el(tag, attrs, inner) {
    var s = "<" + tag;
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== null && attrs[k] !== undefined) {
          s += " " + k + '="' + String(attrs[k]).replace(/"/g, "&quot;") + '"';
        }
      }
    }
    if (inner === undefined || inner === null) {
      return s + "/>";
    }
    return s + ">" + inner + "</" + tag + ">";
  }

  // 天気アイコンSVG
  function weatherIconSVG(iconKey, size) {
    var sz = size || 22;
    if (iconKey === "sun") {
      return '<svg class="wx-svg wx-sun" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round">' +
        '<circle cx="12" cy="12" r="4.2" fill="currentColor" fill-opacity="0.18"/>' +
        '<line x1="12" y1="2.4" x2="12" y2="5.1"/><line x1="12" y1="18.9" x2="12" y2="21.6"/>' +
        '<line x1="2.4" y1="12" x2="5.1" y2="12"/><line x1="18.9" y1="12" x2="21.6" y2="12"/>' +
        '<line x1="5.2" y1="5.2" x2="7.1" y2="7.1"/><line x1="16.9" y1="16.9" x2="18.8" y2="18.8"/>' +
        '<line x1="18.8" y1="5.2" x2="16.9" y2="7.1"/><line x1="7.1" y1="16.9" x2="5.2" y2="18.8"/>' +
        "</svg>";
    }
    if (iconKey === "partly") {
      return '<svg class="wx-svg wx-partly" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        '<circle cx="9.2" cy="8.8" r="3.1" stroke="#e08b1b" fill="#f7b942" fill-opacity="0.32"/>' +
        '<line x1="9.2" y1="3.4" x2="9.2" y2="4.4" stroke="#e08b1b"/>' +
        '<line x1="4.1" y1="8.8" x2="5.1" y2="8.8" stroke="#e08b1b"/>' +
        '<line x1="5.4" y1="5.1" x2="6.1" y2="5.8" stroke="#e08b1b"/>' +
        '<line x1="13" y1="5.1" x2="12.3" y2="5.8" stroke="#e08b1b"/>' +
        '<path d="M8.5 18.5h8.2a3.3 3.3 0 0 0 .4-6.58A4.6 4.6 0 0 0 8.3 13a2.8 2.8 0 0 0 .2 5.5Z" fill="#dce5e8" fill-opacity="0.5" stroke="#64748b"/>' +
        "</svg>";
    }
    if (iconKey === "rain") {
      return '<svg class="wx-svg wx-rain" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M6.8 14.5h10a3.4 3.4 0 0 0 .4-6.77A4.9 4.9 0 0 0 7.7 8.4a3.1 3.1 0 0 0-.9 6.1Z" fill="#cbd5e1" fill-opacity="0.45" stroke="#475569"/>' +
        '<line x1="9" y1="17.5" x2="7.8" y2="20.4" stroke="#2563eb"/>' +
        '<line x1="13" y1="17.5" x2="11.8" y2="20.4" stroke="#2563eb"/>' +
        '<line x1="17" y1="17.5" x2="15.8" y2="20.4" stroke="#2563eb"/>' +
        "</svg>";
    }
    if (iconKey === "snow") {
      return '<svg class="wx-svg wx-snow" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M6.8 14.5h10a3.4 3.4 0 0 0 .4-6.77A4.9 4.9 0 0 0 7.7 8.4a3.1 3.1 0 0 0-.9 6.1Z" fill="#dbeafe" fill-opacity="0.55" stroke="#475569"/>' +
        '<circle cx="9" cy="18.2" r="1.2" fill="#38bdf8" stroke="none"/>' +
        '<circle cx="12.5" cy="20.1" r="1.2" fill="#38bdf8" stroke="none"/>' +
        '<circle cx="16" cy="18.2" r="1.2" fill="#38bdf8" stroke="none"/>' +
        "</svg>";
    }
    if (iconKey === "thunder") {
      return '<svg class="wx-svg wx-thunder" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M6.8 14h10a3.4 3.4 0 0 0 .4-6.77A4.9 4.9 0 0 0 7.7 7.9a3.1 3.1 0 0 0-.9 6.1Z" fill="#94a3b8" fill-opacity="0.45" stroke="#334155"/>' +
        '<polyline points="12.5 14 9.8 18 12.6 18 10.8 21.8" stroke="#d97706" fill="none"/>' +
        "</svg>";
    }
    if (iconKey === "fog") {
      return '<svg class="wx-svg wx-fog" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round">' +
        '<line x1="4" y1="9" x2="20" y2="9"/><line x1="6" y1="13" x2="18" y2="13"/><line x1="4" y1="17" x2="19" y2="17"/>' +
        "</svg>";
    }
    // cloud / default
    return '<svg class="wx-svg wx-cloud" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M6.8 17.5h10.2a3.6 3.6 0 0 0 .4-7.18A5 5 0 0 0 7.8 11.2a3.2 3.2 0 0 0-1 6.3Z" fill="#cbd5e1" fill-opacity="0.45"/>' +
      "</svg>";
  }

  // 風向矢印（風が吹いていく向き = from + 180° を指す）
  function windArrowSVG(fromDeg, size, colorClass) {
    var sz = size || 16;
    var toDeg = (typeof fromDeg === "number" && Number.isFinite(fromDeg)) ? ((fromDeg + 180) % 360) : 0;
    return '<svg class="wind-arrow ' + (colorClass || "") + '" width="' + sz + '" height="' + sz + '" viewBox="0 0 20 20" aria-hidden="true">' +
      '<g transform="rotate(' + toDeg + ' 10 10)">' +
      '<path d="M10 2.2 L14.6 15.6 L10 12.6 L5.4 15.6 Z" fill="currentColor"/>' +
      "</g></svg>";
  }

  // スポット海岸 相対風向・波向ミニコンパスSVG（法線・オフショア方位対応）
  function coastCompassSVG(windFromDeg, waveFromDeg, size, spot) {
    var sz = size || 62;
    var cx = 36;
    var cy = 36;
    var r = 30;
    var normalDeg = (spot && typeof spot.coastNormalDeg === "number") ? spot.coastNormalDeg : 125;
    var offshoreDeg = (spot && typeof spot.offshoreFromDeg === "number") ? spot.offshoreFromDeg : 305;
    var spotName = (spot && spot.name) ? spot.name : "三島海岸";

    // 海岸線端点（法線 ±90°）: aDeg -> bDeg の時計回り側が海
    var aDeg = (normalDeg - 90 + 360) % 360;
    var bDeg = (normalDeg + 90) % 360;
    var rad = Math.PI / 180;
    var x1 = cx + r * Math.sin(aDeg * rad);
    var y1 = cy - r * Math.cos(aDeg * rad);
    var x2 = cx + r * Math.sin(bDeg * rad);
    var y2 = cy - r * Math.cos(bDeg * rad);

    // 陸側半円と海側半円
    var seaPath = "M " + x1.toFixed(1) + " " + y1.toFixed(1) +
      " A " + r + " " + r + " 0 0 1 " + x2.toFixed(1) + " " + y2.toFixed(1) + " Z";
    var landPath = "M " + x2.toFixed(1) + " " + y2.toFixed(1) +
      " A " + r + " " + r + " 0 0 1 " + x1.toFixed(1) + " " + y1.toFixed(1) + " Z";

    // 陸・海ラベル位置（Nラベルと干渉しないよう y を調整）
    var landX = cx + 17 * Math.sin(offshoreDeg * rad);
    var landY = Math.max(21, Math.min(54, cy - 17 * Math.cos(offshoreDeg * rad) + 3));
    var seaX = cx + 17 * Math.sin(normalDeg * rad);
    var seaY = Math.max(21, Math.min(54, cy - 17 * Math.cos(normalDeg * rad) + 3));

    // 風矢印（吹いてくる方向から中心を通って吹いていく方向へ）
    var windSvg = "";
    if (typeof windFromDeg === "number" && Number.isFinite(windFromDeg)) {
      var wTo = (windFromDeg + 180) % 360;
      windSvg = '<g transform="rotate(' + wTo + ' ' + cx + ' ' + cy + ')">' +
        '<line x1="' + cx + '" y1="' + (cy + 16) + '" x2="' + cx + '" y2="' + (cy - 17) + '" stroke="var(--teal-strong)" stroke-width="2.6" stroke-linecap="round"/>' +
        '<polygon points="' + cx + ',' + (cy - 22) + ' ' + (cx - 5.2) + ',' + (cy - 12) + ' ' + (cx + 5.2) + ',' + (cy - 12) + '" fill="var(--teal-strong)"/>' +
        "</g>";
    }

    // 波向マーカー（海側から来る方向の外周ドット）
    var waveSvg = "";
    if (typeof waveFromDeg === "number" && Number.isFinite(waveFromDeg)) {
      waveSvg = '<g transform="rotate(' + waveFromDeg + ' ' + cx + ' ' + cy + ')">' +
        '<circle cx="' + cx + '" cy="' + (cy - r + 2) + '" r="3.4" fill="#2563eb" stroke="#ffffff" stroke-width="1.2"/>' +
        "</g>";
    }

    return '<svg class="coast-compass" width="' + sz + '" height="' + sz + '" viewBox="0 0 72 72" role="img" aria-label="' + spotName + 'に対する風と波の向き">' +
      el("path", { d: landPath, fill: "#e6dcc3" }) +
      el("path", { d: seaPath, fill: "#bfe3ea" }) +
      el("line", { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), stroke: "#8f7a56", "stroke-width": 1.6 }) +
      el("circle", { cx: cx, cy: cy, r: r, fill: "none", stroke: "var(--border-strong)", "stroke-width": 1.2 }) +
      el("text", { x: cx, y: 13, "text-anchor": "middle", "font-size": 9, "font-weight": 800, fill: "#4a5751" }, "N") +
      el("text", { x: landX.toFixed(1), y: landY.toFixed(1), "text-anchor": "middle", "font-size": 8.5, "font-weight": 800, fill: "#6e5833" }, "陸") +
      el("text", { x: seaX.toFixed(1), y: seaY.toFixed(1), "text-anchor": "middle", "font-size": 8.5, "font-weight": 800, fill: "#11505b" }, "海") +
      waveSvg +
      windSvg +
      "</svg>";
  }

  // 月相SVG
  function moonPhaseSVG(elongDeg, size) {
    var sz = size || 30;
    var r = 12;
    var cx = 15;
    var cy = 15;
    var e = ((elongDeg % 360) + 360) % 360;
    var rad = e * Math.PI / 180;
    var isWaxing = e <= 180;
    var cosE = Math.cos(rad);
    var rx = Math.abs(cosE) * r;
    // 明るい部分のパス
    var litPath = "";
    if (e < 5 || e > 355) {
      litPath = "";
    } else if (e > 175 && e < 185) {
      litPath = "M " + cx + " " + (cy - r) + " A " + r + " " + r + " 0 1 1 " + cx + " " + (cy + r) +
        " A " + r + " " + r + " 0 1 1 " + cx + " " + (cy - r) + " Z";
    } else {
      var sweepOuter = isWaxing ? 1 : 0;
      var sweepInner = isWaxing ? (cosE >= 0 ? 0 : 1) : (cosE >= 0 ? 1 : 0);
      litPath = "M " + cx + " " + (cy - r) +
        " A " + r + " " + r + " 0 0 " + sweepOuter + " " + cx + " " + (cy + r) +
        " A " + rx.toFixed(2) + " " + r + " 0 0 " + sweepInner + " " + cx + " " + (cy - r) + " Z";
    }
    return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 30 30" aria-hidden="true">' +
      el("circle", { cx: cx, cy: cy, r: r, fill: "#334155", stroke: "var(--border-strong)", "stroke-width": 1 }) +
      (litPath ? el("path", { d: litPath, fill: "#e6b83f" }) : "") +
      "</svg>";
  }

  // 日の出・日の入アークSVG
  function sunArcSVG(sun, isToday, nowMin) {
    var sr = sun.sunriseMin !== null ? sun.sunriseMin : 405;
    var ss = sun.sunsetMin !== null ? sun.sunsetMin : 995;
    var w = 112;
    var h = 44;
    var xStart = 12;
    var xEnd = 100;
    var yBase = 36;
    var rx = (xEnd - xStart) / 2;
    var ry = 28;
    var cx = (xStart + xEnd) / 2;

    var progress = 0.08;
    if (isToday && typeof nowMin === "number") {
      progress = Math.max(0, Math.min(1, (nowMin - sr) / Math.max(1, ss - sr)));
    }
    var theta = Math.PI * (1 - progress);
    var dotX = cx + rx * Math.cos(theta);
    var dotY = yBase - ry * Math.sin(theta);

    var arcPath = "M " + xStart + " " + yBase + " A " + rx + " " + ry + " 0 0 1 " + xEnd + " " + yBase;

    return '<svg class="sun-arc" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" aria-hidden="true">' +
      el("line", { x1: 6, y1: yBase, x2: w - 6, y2: yBase, stroke: "var(--border-strong)", "stroke-width": 1.2 }) +
      el("path", { d: arcPath, fill: "none", stroke: "#d99228", "stroke-width": 1.8, "stroke-dasharray": "3 3" }) +
      el("circle", { cx: xStart, cy: yBase, r: 2.8, fill: "#e09f3e" }) +
      el("circle", { cx: xEnd, cy: yBase, r: 2.8, fill: "#c86d42" }) +
      (isToday ? el("circle", { cx: dotX.toFixed(1), cy: dotY.toFixed(1), r: 4.0, fill: "#f59e0b", stroke: "#ffffff", "stroke-width": 1.4 }) : "") +
      "</svg>";
  }

  // 潮位＆魚活性＋夜明け前〜午前コア帯ハイライト SVGグラフ（左右Y軸付き）
  function tideActivityChartSVG(dayEval, isToday, nowMin) {
    var W = 360;
    var H = 144;
    var padL = 28;
    var padR = 24;
    var padT = 24;
    var padB = 24;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var tide = dayEval.tide;
    var minCm = Math.floor(Math.min(tide.minCm - 8, 0) / 50) * 50;
    var maxCm = Math.ceil(Math.max(tide.maxCm + 10, 150) / 50) * 50;
    var range = Math.max(50, maxCm - minCm);

    function xOf(min) {
      return padL + (min / 1440) * plotW;
    }
    function yTide(cm) {
      return padT + plotH - ((cm - minCm) / range) * plotH;
    }
    function yAct(score) {
      return padT + plotH - (score / 100) * plotH;
    }

    // 左Y軸（潮位 cm：50cm刻み水平グリッド＋ラベル）
    var yTideGrid = "";
    for (var tv = minCm; tv <= maxCm; tv += 50) {
      var gy = yTide(tv).toFixed(1);
      var isZero = (tv === 0);
      yTideGrid += el("line", {
        x1: padL, y1: gy, x2: W - padR, y2: gy,
        stroke: isZero ? "var(--border-strong)" : "var(--border-subtle)",
        "stroke-width": isZero ? 1.0 : 0.75,
        "stroke-dasharray": isZero ? null : "2 2",
        opacity: isZero ? 0.7 : 0.85
      }) + el("text", {
        x: padL - 4, y: (parseFloat(gy) + 3).toFixed(1),
        "text-anchor": "end", "font-size": 9, "font-weight": 600,
        fill: "var(--teal-strong)"
      }, String(tv));
    }
    var leftUnit = el("text", {
      x: padL - 4, y: padT - 9,
      "text-anchor": "end", "font-size": 8.5, "font-weight": 700,
      fill: "var(--teal-strong)"
    }, "cm");

    // 右Y軸（魚活性 0〜100）
    var yActLabels = [0, 50, 100].map(function (av) {
      var ay = yAct(av).toFixed(1);
      return el("text", {
        x: W - padR + 4, y: (parseFloat(ay) + 3).toFixed(1),
        "text-anchor": "start", "font-size": 9, "font-weight": 600,
        fill: "#b45309"
      }, String(av));
    }).join("");
    var rightUnit = el("text", {
      x: W - padR + 4, y: padT - 9,
      "text-anchor": "start", "font-size": 8.5, "font-weight": 700,
      fill: "#b45309"
    }, "活性");

    // コア時間帯ハイライト帯
    var csX = xOf(dayEval.coreStartHour * 60);
    var ceX = xOf(dayEval.coreEndHour * 60);

    // 潮位パス
    var tPts = tide.series.map(function (pt, idx) {
      return (idx === 0 ? "M " : "L ") + xOf(pt.min).toFixed(1) + " " + yTide(pt.cm).toFixed(1);
    }).join(" ");
    var tArea = tPts + " L " + xOf(1440).toFixed(1) + " " + (padT + plotH) +
      " L " + xOf(0).toFixed(1) + " " + (padT + plotH) + " Z";

    // 魚活性パス
    var aPts = dayEval.activity.series.map(function (pt, idx) {
      return (idx === 0 ? "M " : "L ") + xOf(pt.min).toFixed(1) + " " + yAct(pt.score).toFixed(1);
    }).join(" ");

    // 満干潮ドット
    var evDots = tide.events.map(function (ev) {
      var cx = xOf(ev.min).toFixed(1);
      var cy = yTide(ev.cm).toFixed(1);
      var fill = ev.type === "high" ? "#ffffff" : "var(--teal-strong)";
      return el("circle", { cx: cx, cy: cy, r: 3.1, fill: fill, stroke: "var(--teal-strong)", "stroke-width": 1.6 });
    }).join("");

    // 市民薄明・日の出マーカー
    var dawnLine = "";
    if (dayEval.sun.dawnMin !== null) {
      var dx = xOf(dayEval.sun.dawnMin).toFixed(1);
      dawnLine = el("line", { x1: dx, y1: padT, x2: dx, y2: padT + plotH, stroke: "#6366f1", "stroke-width": 1.1, "stroke-dasharray": "2 2", opacity: 0.75 });
    }
    var srLine = "";
    if (dayEval.sun.sunriseMin !== null) {
      var srx = xOf(dayEval.sun.sunriseMin).toFixed(1);
      srLine = el("line", { x1: srx, y1: padT, x2: srx, y2: padT + plotH, stroke: "#d97706", "stroke-width": 1.4, "stroke-dasharray": "3 2", opacity: 0.85 }) +
        el("text", { x: srx, y: padT - 6, "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: "#b45309" }, "出" + dayEval.sun.sunriseStr);
    }

    // 活性ピークドット
    var pkX = xOf(dayEval.activity.peakMin).toFixed(1);
    var pkY = yAct(dayEval.activity.peakScore).toFixed(1);

    // 当日の現在時刻線
    var nowLine = "";
    if (isToday && typeof nowMin === "number") {
      var nx = xOf(nowMin).toFixed(1);
      var nowInfo = window.MSF_Astro.getTideInfoAt(tide, nowMin);
      nowLine = el("line", { x1: nx, y1: padT, x2: nx, y2: padT + plotH, stroke: "#c2410c", "stroke-width": 1.5 }) +
        el("circle", { cx: nx, cy: yTide(nowInfo.cm).toFixed(1), r: 3.4, fill: "#c2410c", stroke: "#ffffff", "stroke-width": 1.1 });
    }

    // 横軸目盛（3時間刻み）
    var ticks = [0, 3, 6, 9, 12, 15, 18, 21, 24].map(function (h) {
      var tx = xOf(h * 60).toFixed(1);
      var anchor = h === 0 ? "start" : (h === 24 ? "end" : "middle");
      var isMajor = (h % 6 === 0);
      return el("line", { x1: tx, y1: padT + plotH, x2: tx, y2: padT + plotH + (isMajor ? 4 : 3), stroke: "var(--border-strong)", "stroke-width": isMajor ? 1.1 : 0.9 }) +
        el("text", { x: tx, y: H - 6, "text-anchor": anchor, "font-size": 9.5, "font-weight": isMajor ? 700 : 500, fill: isMajor ? "var(--text-sub)" : "var(--text-muted)" }, h + "時");
    }).join("");

    // 基準線（3時間ごとグリッド：6の倍数は実線、3/9/15/21は薄い破線）
    var vGrid = [3, 6, 9, 12, 15, 18, 21].map(function (h) {
      var gx = xOf(h * 60).toFixed(1);
      var isMajor = (h % 6 === 0);
      return el("line", {
        x1: gx, y1: padT, x2: gx, y2: padT + plotH,
        stroke: "var(--border-subtle)",
        "stroke-width": isMajor ? 1 : 0.8,
        "stroke-dasharray": isMajor ? null : "2 3",
        opacity: isMajor ? 1 : 0.75
      });
    }).join("");

    return '<svg class="tide-svg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="潮位と魚活性カーブ（左軸：潮位cm、右軸：活性0〜100）">' +
      el("rect", { x: csX.toFixed(1), y: padT, width: (ceX - csX).toFixed(1), height: plotH, fill: "var(--core-band)", rx: 3 }) +
      yTideGrid +
      vGrid +
      el("line", { x1: padL, y1: padT + plotH, x2: W - padR, y2: padT + plotH, stroke: "var(--border-strong)", "stroke-width": 1 }) +
      el("path", { d: tArea, fill: "var(--teal-fill)" }) +
      el("path", { d: tPts, fill: "none", stroke: "var(--teal-strong)", "stroke-width": 2.2, "stroke-linejoin": "round" }) +
      el("path", { d: aPts, fill: "none", stroke: "#d97706", "stroke-width": 1.9, "stroke-dasharray": "4 3", "stroke-linejoin": "round" }) +
      dawnLine +
      srLine +
      evDots +
      el("circle", { cx: pkX, cy: pkY, r: 3.1, fill: "#f59e0b", stroke: "#ffffff", "stroke-width": 1.1 }) +
      nowLine +
      leftUnit +
      rightUnit +
      yActLabels +
      ticks +
      el("text", { x: (ceX - 5).toFixed(1), y: padT + 11, "text-anchor": "end", "font-size": 9, "font-weight": 700, fill: "var(--teal-strong)", opacity: 0.9 }, "狙い時間") +
      "</svg>";
  }

  window.MSF_Charts = {
    weatherIconSVG: weatherIconSVG,
    windArrowSVG: windArrowSVG,
    coastCompassSVG: coastCompassSVG,
    moonPhaseSVG: moonPhaseSVG,
    sunArcSVG: sunArcSVG,
    tideActivityChartSVG: tideActivityChartSVG
  };
})();
