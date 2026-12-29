(function () {
  "use strict";

  // 三島海岸（南東向きオープンサーフ）物理定数
  var COAST_NORMAL_DEG = 125;   // 陸→沖の外向き法線方位（南東）
  var OFFSHORE_FROM_DEG = 305;  // 完全オフショア（北西から吹く追い風）
  var COAST_AXIS_NE = 35;       // 海岸線の北東端
  var COAST_AXIS_SW = 215;      // 海岸線の南西端

  var COMPASS_16 = [
    "北", "北北東", "北東", "東北東",
    "東", "東南東", "南東", "南南東",
    "南", "南南西", "南西", "西南西",
    "西", "西北西", "北西", "北北西"
  ];

  function degToCompass(deg) {
    if (typeof deg !== "number" || !Number.isFinite(deg)) return "--";
    var norm = ((deg % 360) + 360) % 360;
    return COMPASS_16[Math.round(norm / 22.5) % 16];
  }

  // 風向（吹いてくる方位 from）をスポット海岸に対する相対風向へ分類
  function classifyRelativeWind(windFromDeg, spot) {
    var offshoreDeg = (spot && typeof spot.offshoreFromDeg === "number") ? spot.offshoreFromDeg : OFFSHORE_FROM_DEG;
    if (typeof windFromDeg !== "number" || !Number.isFinite(windFromDeg)) {
      return {
        category: "unknown",
        label: "不明",
        shortLabel: "--",
        diffDeg: 0,
        badgeTone: "neutral",
        castImpact: 0
      };
    }
    var diff = ((windFromDeg - offshoreDeg + 540) % 360) - 180;
    var abs = Math.abs(diff);
    // diff > 0: 北〜東寄り（海岸を正面に見て左→右へ抜ける側）
    // diff < 0: 南西〜西寄り（右→左へ抜ける側）
    if (abs <= 35) {
      return {
        category: "offshore",
        label: "追い風",
        shortLabel: "追い風",
        english: "オフショア",
        diffDeg: Math.round(diff),
        badgeTone: "good",
        castImpact: 1.0 // 最高
      };
    }
    if (abs <= 65) {
      return {
        category: "side_off",
        label: "斜め追い風",
        shortLabel: "斜追",
        english: "サイドオフ",
        diffDeg: Math.round(diff),
        badgeTone: "good",
        castImpact: 0.78
      };
    }
    if (abs <= 115) {
      var sideDir = diff > 0 ? "左→右" : "右→左";
      return {
        category: "side",
        label: "横風(" + sideDir + ")",
        shortLabel: "横風",
        english: "サイド",
        sideDir: sideDir,
        diffDeg: Math.round(diff),
        badgeTone: "warn",
        castImpact: 0.45
      };
    }
    if (abs <= 145) {
      return {
        category: "side_on",
        label: "斜め向かい風",
        shortLabel: "斜向",
        english: "サイドオン",
        diffDeg: Math.round(diff),
        badgeTone: "warn",
        castImpact: 0.22
      };
    }
    return {
      category: "onshore",
      label: "向かい風",
      shortLabel: "向かい風",
      english: "オンショア",
      diffDeg: Math.round(diff),
      badgeTone: "bad",
      castImpact: 0.0
    };
  }

  // 波向き（来る方位 from）と海岸法線の関係
  function classifyRelativeWave(waveFromDeg, spot) {
    var normalDeg = (spot && typeof spot.coastNormalDeg === "number") ? spot.coastNormalDeg : COAST_NORMAL_DEG;
    if (typeof waveFromDeg !== "number" || !Number.isFinite(waveFromDeg)) {
      return { label: "不明", shortLabel: "--", diffDeg: 0 };
    }
    var diff = ((waveFromDeg - normalDeg + 540) % 360) - 180;
    var abs = Math.abs(diff);
    if (abs <= 35) {
      return { label: "正面うねり", shortLabel: "正面", diffDeg: Math.round(diff) };
    }
    if (abs <= 95) {
      var side = diff > 0 ? "右斜めうねり" : "左斜めうねり";
      return { label: side, shortLabel: "斜め", diffDeg: Math.round(diff) };
    }
    return { label: "陸寄り(沖出し)", shortLabel: "沖出し", diffDeg: Math.round(diff) };
  }

  function classifyWavePeriod(periodSec) {
    if (typeof periodSec !== "number" || !Number.isFinite(periodSec)) {
      return { label: "--", quality: "unknown", shortLabel: "--" };
    }
    if (periodSec >= 10.5) {
      return { label: "長周期うねり", quality: "long", shortLabel: "長周期" };
    }
    if (periodSec >= 7.0) {
      return { label: "標準うねり", quality: "mid", shortLabel: "標準" };
    }
    return { label: "風波・短周期", quality: "short", shortLabel: "風波" };
  }

  function classifyTurbidity(prev24hRainMm) {
    var rain = (typeof prev24hRainMm === "number" && Number.isFinite(prev24hRainMm)) ? prev24hRainMm : 0;
    if (rain >= 20) {
      return {
        level: "heavy",
        label: "濁り・流木注意",
        shortLabel: "濁り強",
        rainMm: Math.round(rain * 10) / 10,
        tone: "bad"
      };
    }
    if (rain >= 5) {
      return {
        level: "moderate",
        label: "やや濁り目安",
        shortLabel: "やや濁",
        rainMm: Math.round(rain * 10) / 10,
        tone: "warn"
      };
    }
    return {
      level: "clear",
      label: "クリア目安",
      shortLabel: "クリア",
      rainMm: Math.round(rain * 10) / 10,
      tone: "good"
    };
  }

  function wmoToInfo(code) {
    var c = (typeof code === "number" && Number.isFinite(code)) ? Math.round(code) : 0;
    if (c === 0) return { label: "快晴", icon: "sun" };
    if (c === 1) return { label: "晴れ", icon: "sun" };
    if (c === 2) return { label: "薄曇り", icon: "partly" };
    if (c === 3) return { label: "曇り", icon: "cloud" };
    if (c === 45 || c === 48) return { label: "霧", icon: "fog" };
    if (c >= 51 && c <= 57) return { label: "霧雨", icon: "rain" };
    if (c >= 61 && c <= 65) return { label: "雨", icon: "rain" };
    if (c >= 66 && c <= 67) return { label: "みぞれ", icon: "rain" };
    if (c >= 71 && c <= 77) return { label: "雪", icon: "snow" };
    if (c >= 80 && c <= 82) return { label: "にわか雨", icon: "rain" };
    if (c >= 85 && c <= 86) return { label: "雪", icon: "snow" };
    if (c >= 95) return { label: "雷雨", icon: "thunder" };
    return { label: "晴れ", icon: "partly" };
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // 風速冷却を考慮した体感温度（℃）
  function calcFeelsLikeC(tempC, windMs) {
    if (typeof tempC !== "number" || !Number.isFinite(tempC)) return null;
    var wMs = (typeof windMs === "number" && Number.isFinite(windMs)) ? Math.max(0, windMs) : 0;
    if (tempC <= 14.0 && wMs >= 1.3) {
      var vKmh = wMs * 3.6;
      var vPow = Math.pow(vKmh, 0.16);
      return 13.12 + 0.6215 * tempC - 11.37 * vPow + 0.3965 * tempC * vPow;
    }
    return tempC - (wMs >= 3.0 ? Math.min(3.5, (wMs - 2.0) * 0.4) : 0);
  }

  function avgValid(arr) {
    var sum = 0;
    var cnt = 0;
    for (var i = 0; i < arr.length; i++) {
      if (typeof arr[i] === "number" && Number.isFinite(arr[i])) {
        sum += arr[i];
        cnt++;
      }
    }
    return cnt > 0 ? sum / cnt : null;
  }

  function maxValid(arr) {
    var mx = -Infinity;
    var found = false;
    for (var i = 0; i < arr.length; i++) {
      if (typeof arr[i] === "number" && Number.isFinite(arr[i])) {
        if (arr[i] > mx) mx = arr[i];
        found = true;
      }
    }
    return found ? mx : null;
  }

  function minValid(arr) {
    var mn = Infinity;
    var found = false;
    for (var i = 0; i < arr.length; i++) {
      if (typeof arr[i] === "number" && Number.isFinite(arr[i])) {
        if (arr[i] < mn) mn = arr[i];
        found = true;
      }
    }
    return found ? mn : null;
  }

  // 円周平均（角度 deg）
  function avgAngle(degs) {
    var sx = 0;
    var sy = 0;
    var cnt = 0;
    for (var i = 0; i < degs.length; i++) {
      if (typeof degs[i] === "number" && Number.isFinite(degs[i])) {
        var r = degs[i] * Math.PI / 180;
        sx += Math.cos(r);
        sy += Math.sin(r);
        cnt++;
      }
    }
    if (cnt === 0) return null;
    var a = Math.atan2(sy, sx) * 180 / Math.PI;
    return (a + 360) % 360;
  }

  // 1時間毎の魚活性推定（0〜100）
  function calcFishActivitySeries(hours, sun, tide, pressureDeltaCore) {
    var points = [];
    var dawnMin = (sun.dawnMin !== null) ? sun.dawnMin : 360;
    var srMin = (sun.sunriseMin !== null) ? sun.sunriseMin : 390;
    var ssMin = (sun.sunsetMin !== null) ? sun.sunsetMin : 1020;
    var duskMin = (sun.duskMin !== null) ? sun.duskMin : 1050;

    // 30分刻みで滑らかに生成
    for (var m = 0; m <= 1440; m += 30) {
      var hrFloat = m / 60;
      var hIdx = Math.min(23, Math.floor(hrFloat));
      var hData = hours[hIdx] || {};
      var tideInfo = window.MSF_Astro.getTideInfoAt(tide, m);

      var score = 26;

      // 朝マヅメ（市民薄明の30分前 〜 日の出後90分）
      var amCenter = (dawnMin + srMin) / 2 + 20;
      var amDist = Math.abs(m - amCenter);
      if (amDist < 120) {
        score += 34 * Math.exp(-(amDist * amDist) / (2 * 52 * 52));
      }

      // 夕マヅメ（日の入前60分 〜 薄明終了）
      var pmCenter = (ssMin + duskMin) / 2 - 15;
      var pmDist = Math.abs(m - pmCenter);
      if (pmDist < 110) {
        score += 24 * Math.exp(-(pmDist * pmDist) / (2 * 48 * 48));
      }

      // 潮動き（変化速度 5〜22 cm/h が好条件）
      var absRate = Math.abs(tideInfo.rate);
      if (absRate >= 4) {
        score += Math.min(22, absRate * 1.15);
      } else {
        score -= 5; // 潮止まり
      }

      // 潮回りボーナス（大潮・中潮はやや上振れ）
      // pressureDeltaCore が緩やかな下降なら活性UP
      if (typeof pressureDeltaCore === "number" && Number.isFinite(pressureDeltaCore)) {
        if (pressureDeltaCore <= -1.5 && pressureDeltaCore >= -6.0) {
          score += 7;
        } else if (pressureDeltaCore < -6.0) {
          score -= 4; // 急低下は荒れ前
        }
      }

      // 波高による適性（0.6〜1.2m の適度なサラシがプラス、2.0m超は大幅マイナス）
      var wh = hData.waveHeight;
      if (typeof wh === "number" && Number.isFinite(wh)) {
        if (wh >= 0.5 && wh <= 1.25) {
          score += 8;
        } else if (wh > 1.75 && wh < 2.2) {
          score -= 10;
        } else if (wh >= 2.2) {
          score -= 22;
        } else if (wh < 0.35) {
          score -= 3;
        }
      }

      // 強風・強雨ペナルティ
      var ws = hData.windSpeed;
      if (typeof ws === "number" && ws >= 8) score -= 10;
      if (typeof ws === "number" && ws >= 12) score -= 15;
      var pr = hData.precipitation;
      if (typeof pr === "number" && pr >= 3) score -= 8;

      points.push({
        min: m,
        score: Math.round(clamp(score, 5, 98))
      });
    }

    var peak = points[0];
    for (var i = 1; i < points.length; i++) {
      if (points[i].score > peak.score) {
        peak = points[i];
      }
    }
    return {
      series: points,
      peakMin: peak.min,
      peakTimeStr: window.MSF_Astro.formatClockMin(peak.min),
      peakScore: peak.score
    };
  }

  function getActivityLabel(score) {
    if (score >= 70) return "高い";
    if (score >= 55) return "やや高い";
    if (score >= 38) return "普通";
    return "低め";
  }

  function getRankFromScore(score) {
    if (score >= 75) return { code: "best", mark: "◎", label: "ベスト", badgeText: "◎ ベスト", tone: "best" };
    if (score >= 58) return { code: "good", mark: "○", label: "良好", badgeText: "○ 良好", tone: "good" };
    if (score >= 35) return { code: "warn", mark: "△", label: "注意", badgeText: "△ 注意", tone: "warn" };
    return { code: "bad", mark: "×", label: "荒れ", badgeText: "× 荒れ", tone: "bad" };
  }

  // 単日分のサーフ評価
  function evaluateDay(dayRaw, prevDayRaw, settings, spot) {
    var useSpot = spot || (window.MSF_Spots ? window.MSF_Spots.get("mishima") : null);
    var riverName = (useSpot && useSpot.riverName) ? useSpot.riverName : "丸山川河口";
    var startHour = clamp(parseInt(settings.coreStartHour, 10) || 4, 0, 12);
    var endHour = clamp(parseInt(settings.coreEndHour, 10) || 11, startHour + 1, 18);
    var waveWarnM = (typeof settings.waveWarnM === "number") ? settings.waveWarnM : 1.5;
    var onshoreWarnMs = (typeof settings.onshoreWarnMs === "number") ? settings.onshoreWarnMs : 5.0;

    var astro = window.MSF_Astro;
    var sunLat = (useSpot && typeof useSpot.weatherLat === "number") ? useSpot.weatherLat : astro.DEFAULT_LAT;
    var sunLon = (useSpot && typeof useSpot.weatherLon === "number") ? useSpot.weatherLon : astro.DEFAULT_LON;
    var sun = astro.calcSunTimes(dayRaw.dateKey, sunLat, sunLon);
    var moon = astro.calcMoonPhase(dayRaw.dateKey, Math.round((startHour + endHour) / 2));
    var tide = astro.calcDayTide(dayRaw.dateKey);
    var wd = astro.getWeekdayJa(dayRaw.dateKey);

    var hours = dayRaw.hours || [];
    // 各時間に相対風向・相対波向・潮位情報を付与
    var enrichedHours = hours.map(function (h, idx) {
      var relW = classifyRelativeWind(h.windDir, useSpot);
      var relWave = classifyRelativeWave(h.waveDir, useSpot);
      var tideInfo = astro.getTideInfoAt(tide, idx * 60);
      var wmo = wmoToInfo(h.weatherCode);
      return {
        hour: idx,
        timeStr: astro.pad2(idx) + ":00",
        temp: h.temp,
        precipProb: h.precipProb,
        precipitation: h.precipitation,
        weatherCode: h.weatherCode,
        weatherLabel: wmo.label,
        weatherIcon: wmo.icon,
        windSpeed: h.windSpeed,
        windDir: h.windDir,
        windCompass: degToCompass(h.windDir),
        windGusts: h.windGusts,
        relWind: relW,
        pressure: h.pressure,
        cloudCover: h.cloudCover,
        waveHeight: h.waveHeight,
        waveDir: h.waveDir,
        waveCompass: degToCompass(h.waveDir),
        wavePeriod: h.wavePeriod,
        wavePeakPeriod: h.wavePeakPeriod,
        windWaveHeight: h.windWaveHeight,
        swellWaveHeight: h.swellWaveHeight,
        swellWaveDir: h.swellWaveDir,
        swellWavePeriod: h.swellWavePeriod,
        sst: h.sst,
        relWave: relWave,
        tideCm: tideInfo.cm,
        tideRate: tideInfo.rate,
        tideState: tideInfo.state
      };
    });

    // コア時間帯（例: 4:00〜11:00 含む）
    var coreHours = enrichedHours.slice(startHour, endHour + 1);

    var coreWaveAvg = avgValid(coreHours.map(function (h) { return h.waveHeight; }));
    var coreWaveMax = maxValid(coreHours.map(function (h) { return h.waveHeight; }));
    var coreWaveMin = minValid(coreHours.map(function (h) { return h.waveHeight; }));
    var corePeriodAvg = avgValid(coreHours.map(function (h) { return h.wavePeriod; }));
    var coreSwellMax = maxValid(coreHours.map(function (h) { return h.swellWaveHeight; }));
    var coreWaveDirAvg = avgAngle(coreHours.map(function (h) { return h.waveDir; }));
    var coreWindAvg = avgValid(coreHours.map(function (h) { return h.windSpeed; }));
    var coreWindMax = maxValid(coreHours.map(function (h) { return h.windSpeed; }));
    var coreGustMax = maxValid(coreHours.map(function (h) { return h.windGusts; }));
    var coreWindDirAvg = avgAngle(coreHours.map(function (h) { return h.windDir; }));
    var coreTempAvg = avgValid(coreHours.map(function (h) { return h.temp; }));
    var coreTempMin = minValid(coreHours.map(function (h) { return h.temp; }));
    var coreFeelsLikeMin = minValid(coreHours.map(function (h) { return calcFeelsLikeC(h.temp, h.windSpeed); }));
    var corePrecipProbMax = maxValid(coreHours.map(function (h) { return h.precipProb; }));
    var corePrecipMax = maxValid(coreHours.map(function (h) { return h.precipitation; }));
    var coreSstAvg = avgValid(coreHours.map(function (h) { return h.sst; }));
    var coreRelWind = classifyRelativeWind(coreWindDirAvg, useSpot);
    var coreRelWave = classifyRelativeWave(coreWaveDirAvg, useSpot);
    var corePeriodInfo = classifyWavePeriod(corePeriodAvg);

    // 1日全体の日最高・最低気温・最大波高/風速とピーク時刻
    var dayTempMax = maxValid(enrichedHours.map(function (h) { return h.temp; }));
    var dayTempMin = minValid(enrichedHours.map(function (h) { return h.temp; }));
    var dayPrecipProbMax = maxValid(enrichedHours.map(function (h) { return h.precipProb; }));

    var dayWavePeak = { value: -Infinity, hour: 0 };
    var dayWindPeak = { value: -Infinity, hour: 0 };
    var dayGustPeak = { value: -Infinity, hour: 0 };
    enrichedHours.forEach(function (h) {
      if (typeof h.waveHeight === "number" && h.waveHeight > dayWavePeak.value) {
        dayWavePeak = { value: h.waveHeight, hour: h.hour };
      }
      if (typeof h.windSpeed === "number" && h.windSpeed > dayWindPeak.value) {
        dayWindPeak = { value: h.windSpeed, hour: h.hour };
      }
      if (typeof h.windGusts === "number" && h.windGusts > dayGustPeak.value) {
        dayGustPeak = { value: h.windGusts, hour: h.hour };
      }
    });

    // コア時間帯の波トレンド（前半 vs 後半）
    var half = Math.max(1, Math.floor(coreHours.length / 2));
    var waveEarly = avgValid(coreHours.slice(0, half).map(function (h) { return h.waveHeight; }));
    var waveLate = avgValid(coreHours.slice(coreHours.length - half).map(function (h) { return h.waveHeight; }));
    var waveTrend = { code: "flat", arrow: "→", label: "横ばい", diff: 0 };
    if (waveEarly !== null && waveLate !== null) {
      var wdVal = waveLate - waveEarly;
      waveTrend.diff = Math.round(wdVal * 100) / 100;
      if (wdVal >= 0.25) {
        waveTrend = { code: "rising", arrow: "↗", label: "後半上がる", diff: waveTrend.diff };
      } else if (wdVal <= -0.25) {
        waveTrend = { code: "falling", arrow: "↘", label: "落ち着く", diff: waveTrend.diff };
      }
    }

    // 気圧トレンド（コア時間帯の開始 vs 終了、または0時 vs 9時）
    var pStart = enrichedHours[startHour] ? enrichedHours[startHour].pressure : null;
    var pEnd = enrichedHours[endHour] ? enrichedHours[endHour].pressure : null;
    var pDelta = (pStart !== null && pEnd !== null) ? Math.round((pEnd - pStart) * 10) / 10 : null;
    var pressureTrend = { label: "横ばい", arrow: "→", delta: pDelta, tone: "neutral" };
    if (pDelta !== null) {
      if (pDelta >= 2.0) pressureTrend = { label: "上昇傾向", arrow: "↗", delta: pDelta, tone: "good" };
      else if (pDelta <= -2.5) pressureTrend = { label: "下降注意", arrow: "↘", delta: pDelta, tone: "bad" };
      else if (pDelta <= -1.0) pressureTrend = { label: "緩やか下降", arrow: "↘", delta: pDelta, tone: "warn" };
    }

    // 前日24h降水量による濁り目安
    var prev24hRain = 0;
    if (prevDayRaw && Array.isArray(prevDayRaw.hours)) {
      prevDayRaw.hours.forEach(function (ph) {
        if (typeof ph.precipitation === "number" && Number.isFinite(ph.precipitation)) {
          prev24hRain += ph.precipitation;
        }
      });
    }
    var turbidity = classifyTurbidity(prev24hRain);

    // 水温前日比
    var prevSst = null;
    if (prevDayRaw && Array.isArray(prevDayRaw.hours)) {
      prevSst = avgValid(prevDayRaw.hours.slice(startHour, endHour + 1).map(function (ph) { return ph.sst; }));
    }
    var sstDiff = (coreSstAvg !== null && prevSst !== null) ? Math.round((coreSstAvg - prevSst) * 10) / 10 : null;

    // 朝マヅメ（日の出付近）の代表データ
    var srHour = sun.sunriseMin !== null ? clamp(Math.round(sun.sunriseMin / 60), 0, 23) : 6;
    var morningHour = enrichedHours[srHour] || enrichedHours[6] || enrichedHours[0];

    // 魚活性曲線
    var activity = calcFishActivitySeries(enrichedHours, sun, tide, pDelta);
    var coreActScores = [];
    for (var m = startHour * 60; m <= endHour * 60; m += 30) {
      var ai = Math.min(activity.series.length - 1, Math.round(m / 30));
      coreActScores.push(activity.series[ai].score);
    }
    var coreActPeak = maxValid(coreActScores) || 50;
    var morningActIdx = Math.min(activity.series.length - 1, Math.round(((sun.sunriseMin || 390) / 30)));
    var morningActScore = activity.series[morningActIdx].score;

    // ---- 100点 サーフフィッシング総合スコア計算 ----
    // 1. 波の釣りやすさ (35点)
    var waveScore = 22;
    var refWave = coreWaveMax !== null ? (coreWaveAvg * 0.65 + coreWaveMax * 0.35) : null;
    if (refWave !== null) {
      if (refWave >= 0.45 && refWave <= 1.05) waveScore = 35;
      else if (refWave > 1.05 && refWave <= 1.35) waveScore = 28;
      else if (refWave >= 0.25 && refWave < 0.45) waveScore = 30;
      else if (refWave > 1.35 && refWave <= 1.6) waveScore = 17;
      else if (refWave > 1.6 && refWave <= 1.95) waveScore = 9;
      else if (refWave > 1.95) waveScore = 2;
      else waveScore = 26;
    }
    // 長周期うねりボーナス/注意（波が高めの時の長周期うねりはセット波が危険）
    if (corePeriodAvg !== null) {
      if (corePeriodAvg >= 11.0 && coreWaveMax >= 1.3) waveScore -= 5;
      else if (corePeriodAvg >= 7.5 && corePeriodAvg <= 10.5 && coreWaveMax <= 1.2) waveScore += 2;
      else if (corePeriodAvg < 6.0 && coreWaveMax >= 1.0) waveScore -= 3;
    }
    waveScore = clamp(waveScore, 0, 35);

    // 2. 風・キャスト適性 (30点)
    var windScore = 18;
    var wAvg = coreWindAvg !== null ? coreWindAvg : 3.0;
    var wMax = coreWindMax !== null ? coreWindMax : wAvg;
    var gMax = coreGustMax !== null ? coreGustMax : wMax;
    var ci = coreRelWind.castImpact; // 0(オンショア) 〜 1(オフショア)

    if (wAvg <= 2.5) windScore = 29;
    else if (wAvg <= 4.0) windScore = 20 + ci * 9;
    else if (wAvg <= 6.0) windScore = 10 + ci * 14;
    else if (wAvg <= 8.0) windScore = 4 + ci * 10;
    else windScore = 2;

    if (gMax >= 14.0) windScore -= 10;
    else if (gMax >= 11.0) windScore -= 6;
    else if (gMax >= 9.0) windScore -= 3;
    if (coreRelWind.category === "onshore" && wMax >= onshoreWarnMs) {
      windScore -= 6;
    }
    windScore = clamp(Math.round(windScore), 0, 30);

    // 3. 朝マヅメ潮動き (20点)
    var tideMoveAvg = avgValid(coreHours.map(function (h) { return Math.abs(h.tideRate); })) || 8;
    var tideScore = 10;
    if (moon.tideName === "大潮") tideScore = 13;
    else if (moon.tideName === "中潮") tideScore = 12;
    else if (moon.tideName === "若潮") tideScore = 10;
    else if (moon.tideName === "小潮") tideScore = 8;
    else tideScore = 7;

    if (tideMoveAvg >= 12) tideScore += 7;
    else if (tideMoveAvg >= 8) tideScore += 5;
    else if (tideMoveAvg >= 5) tideScore += 3;
    // 朝マヅメに満干潮の前後があればプラス
    var hasMorningEvent = tide.events.some(function (ev) {
      return ev.min >= (startHour * 60) && ev.min <= (endHour * 60);
    });
    if (hasMorningEvent) tideScore += 2;
    tideScore = clamp(tideScore, 0, 20);

    // 4. 天気・気圧・濁り (15点)
    var envScore = 11;
    var prMax = corePrecipMax || 0;
    if (prMax === 0 && (corePrecipProbMax || 0) <= 20) envScore = 14;
    else if (prMax < 1.0) envScore = 11;
    else if (prMax < 3.0) envScore = 7;
    else envScore = 3;

    if (turbidity.level === "heavy") envScore -= 4;
    else if (turbidity.level === "moderate") envScore -= 1;
    if (pDelta !== null && pDelta <= -5.0) envScore -= 3;
    envScore = clamp(envScore, 0, 15);

    var rawTotal = Math.round(waveScore + windScore + tideScore + envScore);
    var totalScore = rawTotal;
    var capReason = null;

    // ---- ハード安全上限 ----
    var isOnshoreStrong = (coreRelWind.category === "onshore" || coreRelWind.category === "side_on") && (coreWindMax || 0) >= 8.0;
    var hasDangerWave = (coreWaveMax || 0) >= 2.0;
    var hasDangerWind = (coreWindMax || 0) >= 10.0;
    var hasDangerGust = (coreGustMax || 0) >= 16.0;

    var hasWarnWave = (coreWaveMax || 0) >= waveWarnM;
    var hasWarnGust = (coreGustMax || 0) >= 12.0;
    var hasWarnRain = (corePrecipMax || 0) >= 3.0;
    var hasWarnOnshore = (coreRelWind.category === "onshore" && (coreWindMax || 0) >= onshoreWarnMs);

    if (hasDangerWave || hasDangerWind || hasDangerGust || isOnshoreStrong) {
      if (totalScore > 29) totalScore = 29;
      if (hasDangerWave) capReason = "波が最大" + coreWaveMax.toFixed(2) + "m（危険水準）";
      else if (hasDangerWind) capReason = "強風" + coreWindMax.toFixed(1) + "m/s（危険水準）";
      else if (hasDangerGust) capReason = "突風最大" + coreGustMax.toFixed(1) + "m/s（強風危険）";
      else capReason = "強い向かい風（荒れ模様）";
    } else if (hasWarnWave || hasWarnGust || hasWarnRain || hasWarnOnshore) {
      if (totalScore > 57) totalScore = 57;
      if (hasWarnWave) capReason = "波が最大" + coreWaveMax.toFixed(2) + "mと高め";
      else if (hasWarnGust) capReason = "突風最大" + coreGustMax.toFixed(1) + "m/sに注意";
      else if (hasWarnOnshore) capReason = "向かい風" + coreWindMax.toFixed(1) + "m/sで釣りにくい";
      else capReason = "強い雨予報";
    }

    var rank = getRankFromScore(totalScore);

    // 1日全体が昼以降荒れるかの事前通知
    var afternoonWaveWarning = null;
    if (dayWavePeak.hour > endHour && dayWavePeak.value >= waveWarnM && (coreWaveMax || 0) < waveWarnM) {
      afternoonWaveWarning = dayWavePeak.hour + "時頃から波" + dayWavePeak.value.toFixed(2) + "mへ上昇。午前中の早上がりが安心";
    }

    // 警告バナー & 実戦コメント生成
    var alertInfo = buildAlertAndAdvice({
      rank: rank,
      capReason: capReason,
      coreWaveAvg: coreWaveAvg,
      coreWaveMax: coreWaveMax,
      corePeriodAvg: corePeriodAvg,
      corePeriodInfo: corePeriodInfo,
      coreWindAvg: coreWindAvg,
      coreWindMax: coreWindMax,
      coreGustMax: coreGustMax,
      coreRelWind: coreRelWind,
      waveTrend: waveTrend,
      dayWavePeak: dayWavePeak,
      dayWindPeak: dayWindPeak,
      afternoonWaveWarning: afternoonWaveWarning,
      turbidity: turbidity,
      pressureTrend: pressureTrend,
      moon: moon,
      tide: tide,
      startHour: startHour,
      endHour: endHour,
      sun: sun,
      riverName: riverName
    });

    // 朝マヅメの潮状態要約
    var morningTideInfo = astro.getTideInfoAt(tide, sun.sunriseMin !== null ? sun.sunriseMin : 390);
    var tideDirSummary = morningTideInfo.state;
    if (morningTideInfo.nextEvent) {
      var neType = morningTideInfo.nextEvent.type === "high" ? "満潮" : "干潮";
      tideDirSummary += "・次" + neType + morningTideInfo.nextEvent.timeStr + "(" + morningTideInfo.nextEvent.cm + "cm)";
    }

    return {
      spotId: useSpot ? useSpot.id : "mishima",
      dateKey: dayRaw.dateKey,
      month: astro.parseDateKey(dayRaw.dateKey).month,
      day: astro.parseDateKey(dayRaw.dateKey).day,
      weekday: wd.label,
      weekdayIndex: wd.index,
      sun: sun,
      moon: moon,
      tide: tide,
      hours: enrichedHours,
      coreStartHour: startHour,
      coreEndHour: endHour,
      core: {
        waveAvg: coreWaveAvg !== null ? Math.round(coreWaveAvg * 100) / 100 : null,
        waveMax: coreWaveMax !== null ? Math.round(coreWaveMax * 100) / 100 : null,
        waveMin: coreWaveMin !== null ? Math.round(coreWaveMin * 100) / 100 : null,
        periodAvg: corePeriodAvg !== null ? Math.round(corePeriodAvg * 10) / 10 : null,
        periodInfo: corePeriodInfo,
        swellMax: coreSwellMax !== null ? Math.round(coreSwellMax * 100) / 100 : null,
        waveDirDeg: coreWaveDirAvg,
        waveCompass: degToCompass(coreWaveDirAvg),
        relWave: coreRelWave,
        waveTrend: waveTrend,
        windAvg: coreWindAvg !== null ? Math.round(coreWindAvg * 10) / 10 : null,
        windMax: coreWindMax !== null ? Math.round(coreWindMax * 10) / 10 : null,
        gustMax: coreGustMax !== null ? Math.round(coreGustMax * 10) / 10 : null,
        windDirDeg: coreWindDirAvg,
        windCompass: degToCompass(coreWindDirAvg),
        relWind: coreRelWind,
        tempAvg: coreTempAvg !== null ? Math.round(coreTempAvg) : null,
        tempMin: coreTempMin !== null ? Math.round(coreTempMin) : null,
        feelsLikeMin: coreFeelsLikeMin !== null ? Math.round(coreFeelsLikeMin) : null,
        precipProbMax: corePrecipProbMax !== null ? Math.round(corePrecipProbMax) : 0,
        precipMax: corePrecipMax !== null ? Math.round(corePrecipMax * 10) / 10 : 0,
        sstAvg: coreSstAvg !== null ? Math.round(coreSstAvg * 10) / 10 : null,
        sstDiff: sstDiff,
        pressure: pStart !== null ? Math.round(pStart) : null,
        pressureTrend: pressureTrend,
        turbidity: turbidity,
        tideDirSummary: tideDirSummary,
        morningTideInfo: morningTideInfo
      },
      morningHour: morningHour,
      dayMax: {
        tempMax: dayTempMax !== null ? Math.round(dayTempMax) : null,
        tempMin: dayTempMin !== null ? Math.round(dayTempMin) : null,
        precipProbMax: dayPrecipProbMax !== null ? Math.round(dayPrecipProbMax) : 0,
        waveVal: dayWavePeak.value > -Infinity ? Math.round(dayWavePeak.value * 100) / 100 : null,
        waveHour: dayWavePeak.hour,
        windVal: dayWindPeak.value > -Infinity ? Math.round(dayWindPeak.value * 10) / 10 : null,
        windHour: dayWindPeak.hour,
        gustVal: dayGustPeak.value > -Infinity ? Math.round(dayGustPeak.value * 10) / 10 : null,
        gustHour: dayGustPeak.hour
      },
      activity: {
        series: activity.series,
        peakMin: activity.peakMin,
        peakTimeStr: activity.peakTimeStr,
        peakScore: activity.peakScore,
        morningScore: morningActScore,
        morningLabel: getActivityLabel(morningActScore),
        corePeakScore: coreActPeak
      },
      score: totalScore,
      rawScore: rawTotal,
      scoreBreakdown: {
        wave: waveScore,
        wind: windScore,
        tide: tideScore,
        env: envScore
      },
      rank: rank,
      capReason: capReason,
      alertBanner: alertInfo.banner,
      advice: alertInfo.advice,
      afternoonWaveWarning: afternoonWaveWarning
    };
  }

  function buildAlertAndAdvice(ctx) {
    var banner = null;
    var parts = [];

    if (ctx.rank.code === "bad") {
      banner = {
        tone: "bad",
        title: (ctx.capReason || "荒れ模様の予報") + "。この日はサーフ釣行を避けるのが無難です",
        sub: "1日最大波 " + (ctx.dayWavePeak.value > -Infinity ? ctx.dayWavePeak.value.toFixed(2) + "m(" + ctx.dayWavePeak.hour + "時頃)" : "--") +
          " ／ 最大風 " + (ctx.dayWindPeak.value > -Infinity ? ctx.dayWindPeak.value.toFixed(1) + "m/s(" + ctx.dayWindPeak.hour + "時頃)" : "--")
      };
    } else if (ctx.rank.code === "warn") {
      banner = {
        tone: "warn",
        title: (ctx.capReason || "海況に注意") + "。波足・離岸流・突風を現地で慎重に確認してください",
        sub: ctx.afternoonWaveWarning || ("波の推移: " + ctx.waveTrend.arrow + " " + ctx.waveTrend.label + " ／ 突風最大 " + (ctx.coreGustMax !== null ? ctx.coreGustMax.toFixed(1) : "--") + "m/s")
      };
    } else if (ctx.afternoonWaveWarning) {
      banner = {
        tone: "info",
        title: ctx.afternoonWaveWarning,
        sub: "朝マヅメ〜午前中のうちに勝負するのがおすすめです"
      };
    } else if (ctx.rank.code === "best") {
      banner = {
        tone: "best",
        title: "絶好のサーフ日和！夜明け前〜午前中の釣行に最適なコンディションです",
        sub: ctx.coreRelWind.label + "・波" + (ctx.coreWaveAvg !== null ? ctx.coreWaveAvg.toFixed(2) : "--") + "m（" + ctx.corePeriodInfo.label + "）"
      };
    }

    // 実戦コメント
    if (ctx.coreRelWind.category === "offshore" || ctx.coreRelWind.category === "side_off") {
      if ((ctx.coreWindMax || 0) >= 7.0 || (ctx.coreGustMax || 0) >= 13.0) {
        parts.push(ctx.coreRelWind.label + "ですが強風・突風で糸ふけや飛砂が大きく、釣りにくい条件です。");
      } else {
        parts.push(ctx.coreRelWind.label + "で飛距離が出やすく波の面も整いやすい条件です。");
      }
    } else if (ctx.coreRelWind.category === "onshore" || ctx.coreRelWind.category === "side_on") {
      parts.push(ctx.coreRelWind.label + "のため、シンキングペンシルやメタルジグなど風を切るルアーが有利です。");
    } else if (ctx.coreRelWind.category === "side") {
      parts.push("横風(" + (ctx.coreRelWind.sideDir || "") + ")のため、糸ふけ対策と風向きに斜めに流すキャストが有効です。");
    }

    if (ctx.waveTrend.code === "falling") {
      parts.push("朝のうちは波が高めでも後半に向けて落ち着く傾向です。");
    } else if (ctx.waveTrend.code === "rising") {
      parts.push("時間帯が進むと波が上がる傾向なので、早朝勝負＆早上がりが安心です。");
    }

    if (ctx.turbidity.level === "heavy") {
      parts.push("前日の雨量が多く" + (ctx.riverName || "河口") + "周辺は濁り・流木に注意。");
    } else if (ctx.turbidity.level === "moderate") {
      parts.push("前日の雨で河口付近はやや濁りが入る可能性あり（アピール系カラー推奨）。");
    }

    if (ctx.corePeriodInfo.quality === "long" && (ctx.coreWaveMax || 0) >= 1.2) {
      parts.push("長周期うねりで不意のセット波が奥まで這い上がるため波打ち際に注意。");
    }

    if (parts.length === 0) {
      parts.push("朝マヅメ(" + ctx.sun.dawnStr + "薄明〜" + ctx.sun.sunriseStr + "日の出)の潮変わりを軸に組み立てましょう。");
    }

    return {
      banner: banner,
      advice: parts.slice(0, 2).join("")
    };
  }

  function evaluateWeek(rawDays, settings, spot) {
    var evaluated = [];
    for (var i = 0; i < rawDays.length; i++) {
      // rawDays[0] は前日（past_days=1）、表示対象は 1〜7 の7日間
      if (rawDays.length >= 8 && i === 0) continue;
      var prev = i > 0 ? rawDays[i - 1] : null;
      evaluated.push(evaluateDay(rawDays[i], prev, settings, spot));
    }
    // 7日までに制限
    var week = evaluated.slice(0, 7);

    // ベスト日選出（△注意以上の中で最高スコア。全部×ならnull）
    var bestIdx = -1;
    var bestScore = -1;
    for (var j = 0; j < week.length; j++) {
      if (week[j].rank.code !== "bad" && week[j].score > bestScore) {
        bestScore = week[j].score;
        bestIdx = j;
      }
    }
    week.forEach(function (d, idx) {
      d.isBestDay = (idx === bestIdx);
    });

    return {
      days: week,
      bestDayIndex: bestIdx
    };
  }

  window.MSF_Scoring = {
    COAST_NORMAL_DEG: COAST_NORMAL_DEG,
    OFFSHORE_FROM_DEG: OFFSHORE_FROM_DEG,
    degToCompass: degToCompass,
    classifyRelativeWind: classifyRelativeWind,
    classifyRelativeWave: classifyRelativeWave,
    classifyWavePeriod: classifyWavePeriod,
    classifyTurbidity: classifyTurbidity,
    wmoToInfo: wmoToInfo,
    calcFeelsLikeC: calcFeelsLikeC,
    evaluateDay: evaluateDay,
    evaluateWeek: evaluateWeek
  };
})();
