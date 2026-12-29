(function () {
  "use strict";

  var DEG2RAD = Math.PI / 180;
  var RAD2DEG = 180 / Math.PI;
  var ZENITH_SUN = 90.833;
  var ZENITH_CIVIL = 96.0;
  var SYNODIC_MONTH = 29.530588853;

  // 三島海岸（丸山川河口）代表座標 & 布良（MR）潮汐参照子午線
  var DEFAULT_LAT = 35.0040;
  var DEFAULT_LON = 139.9761;
  var MERA_L_REF = 139.83;
  var MERA_Z0 = 93.0; // 潮位表基準面に対する平均水面 (cm)

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function formatClockMin(min) {
    if (typeof min !== "number" || !Number.isFinite(min)) {
      return "--:--";
    }
    var total = ((Math.round(min) % 1440) + 1440) % 1440;
    var hh = Math.floor(total / 60);
    var mm = total % 60;
    return pad2(hh) + ":" + pad2(mm);
  }

  function normDeg360(deg) {
    var r = deg % 360;
    return r < 0 ? r + 360 : r;
  }

  function julianDayUTC(year, month, day) {
    var y = year;
    var m = month;
    if (m <= 2) {
      y -= 1;
      m += 12;
    }
    var A = Math.floor(y / 100);
    var B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
  }

  function julianCentury(jd) {
    return (jd - 2451545.0) / 36525.0;
  }

  // JST年月日を "YYYY-MM-DD" から安全にパース
  function parseDateKey(dateKey) {
    if (typeof dateKey === "string") {
      var m = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (m) {
        return {
          year: parseInt(m[1], 10),
          month: parseInt(m[2], 10),
          day: parseInt(m[3], 10)
        };
      }
    }
    var d = (dateKey instanceof Date) ? dateKey : new Date(dateKey);
    if (!Number.isFinite(d.getTime())) {
      d = new Date();
    }
    var jst = new Date(d.getTime() + 9 * 3600000);
    return {
      year: jst.getUTCFullYear(),
      month: jst.getUTCMonth() + 1,
      day: jst.getUTCDate()
    };
  }

  function makeDateKey(year, month, day) {
    return year + "-" + pad2(month) + "-" + pad2(day);
  }

  function addDaysToKey(dateKey, deltaDays) {
    var p = parseDateKey(dateKey);
    var utcMs = Date.UTC(p.year, p.month - 1, p.day) + deltaDays * 86400000;
    var d = new Date(utcMs);
    return makeDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }

  function getWeekdayJa(dateKey) {
    var p = parseDateKey(dateKey);
    var d = new Date(Date.UTC(p.year, p.month - 1, p.day));
    var names = ["日", "月", "火", "水", "木", "金", "土"];
    return {
      index: d.getUTCDay(),
      label: names[d.getUTCDay()]
    };
  }

  function getJSTNow() {
    var now = new Date();
    var jst = new Date(now.getTime() + 9 * 3600000);
    return {
      year: jst.getUTCFullYear(),
      month: jst.getUTCMonth() + 1,
      day: jst.getUTCDate(),
      hour: jst.getUTCHours(),
      minute: jst.getUTCMinutes(),
      minutesOfDay: jst.getUTCHours() * 60 + jst.getUTCMinutes(),
      dateKey: makeDateKey(jst.getUTCFullYear(), jst.getUTCMonth() + 1, jst.getUTCDate()),
      clockStr: pad2(jst.getUTCHours()) + ":" + pad2(jst.getUTCMinutes())
    };
  }

  // ---- NOAA 太陽位置アルゴリズム ----
  function solarParamsAtJD(jd) {
    var T = julianCentury(jd);
    var L0 = normDeg360(280.46646 + T * (36000.76983 + 0.0003032 * T));
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var Mrad = M * DEG2RAD;
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(Mrad) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
      Math.sin(2 * Mrad) * (0.019993 - 0.000101 * T) +
      Math.sin(3 * Mrad) * 0.000289;
    var sunTrueLon = L0 + C;
    var omega = 125.04 - 1934.136 * T;
    var sunAppLon = sunTrueLon - 0.00569 - 0.00478 * Math.sin(omega * DEG2RAD);
    var sec = 21.448 - T * (46.8150 + T * (0.00059 - T * 0.001813));
    var meanObliq = 23.0 + (26.0 + sec / 60.0) / 60.0;
    var obliqCorr = meanObliq + 0.00256 * Math.cos(omega * DEG2RAD);
    var obliqRad = obliqCorr * DEG2RAD;
    var sinDecl = Math.sin(obliqRad) * Math.sin(sunAppLon * DEG2RAD);
    var declRad = Math.asin(Math.max(-1, Math.min(1, sinDecl)));
    var y = Math.tan(obliqRad / 2);
    y = y * y;
    var L0rad = L0 * DEG2RAD;
    var eqTime = 4.0 * RAD2DEG * (
      y * Math.sin(2.0 * L0rad) -
      2.0 * e * Math.sin(Mrad) +
      4.0 * e * y * Math.sin(Mrad) * Math.cos(2.0 * L0rad) -
      0.5 * y * y * Math.sin(4.0 * L0rad) -
      1.25 * e * e * Math.sin(2.0 * Mrad)
    );
    return {
      declRad: declRad,
      eqTime: eqTime
    };
  }

  function hourAngleDeg(latRad, declRad, zenithDeg) {
    var denom = Math.cos(latRad) * Math.cos(declRad);
    if (Math.abs(denom) < 1e-12) {
      return null;
    }
    var cosH = Math.cos(zenithDeg * DEG2RAD) / denom - Math.tan(latRad) * Math.tan(declRad);
    if (cosH > 1 || cosH < -1) {
      return null;
    }
    return Math.acos(cosH) * RAD2DEG;
  }

  function calcEventMin(jd0, lon, tzOffsetHours, latRad, zenithDeg, isMorning) {
    var approxUTCMin = 720 - 4 * lon;
    var params0 = solarParamsAtJD(jd0 + approxUTCMin / 1440);
    var ha0 = hourAngleDeg(latRad, params0.declRad, zenithDeg);
    if (ha0 === null) {
      return null;
    }
    var firstUTCMin = 720 - 4 * (lon + (isMorning ? ha0 : -ha0)) - params0.eqTime;
    var params1 = solarParamsAtJD(jd0 + firstUTCMin / 1440);
    var ha1 = hourAngleDeg(latRad, params1.declRad, zenithDeg);
    if (ha1 === null) {
      return null;
    }
    var refinedUTCMin = 720 - 4 * (lon + (isMorning ? ha1 : -ha1)) - params1.eqTime;
    return refinedUTCMin + tzOffsetHours * 60;
  }

  function calcSunTimes(dateKey, lat, lon) {
    var p = parseDateKey(dateKey);
    var useLat = (typeof lat === "number" && Number.isFinite(lat)) ? lat : DEFAULT_LAT;
    var useLon = (typeof lon === "number" && Number.isFinite(lon)) ? lon : DEFAULT_LON;
    var jd0 = julianDayUTC(p.year, p.month, p.day);
    var latRad = useLat * DEG2RAD;
    var tzOffset = 9;

    var noonParams0 = solarParamsAtJD(jd0 + (720 - 4 * useLon) / 1440);
    var noonUTC0 = 720 - 4 * useLon - noonParams0.eqTime;
    var noonParams1 = solarParamsAtJD(jd0 + noonUTC0 / 1440);
    var solarNoonMin = 720 - 4 * useLon - noonParams1.eqTime + tzOffset * 60;

    var dawnMin = calcEventMin(jd0, useLon, tzOffset, latRad, ZENITH_CIVIL, true);
    var sunriseMin = calcEventMin(jd0, useLon, tzOffset, latRad, ZENITH_SUN, true);
    var sunsetMin = calcEventMin(jd0, useLon, tzOffset, latRad, ZENITH_SUN, false);
    var duskMin = calcEventMin(jd0, useLon, tzOffset, latRad, ZENITH_CIVIL, false);

    return {
      dawnMin: dawnMin,
      sunriseMin: sunriseMin,
      solarNoonMin: solarNoonMin,
      sunsetMin: sunsetMin,
      duskMin: duskMin,
      dawnStr: formatClockMin(dawnMin),
      sunriseStr: formatClockMin(sunriseMin),
      solarNoonStr: formatClockMin(solarNoonMin),
      sunsetStr: formatClockMin(sunsetMin),
      duskStr: formatClockMin(duskMin)
    };
  }

  // ---- 月齢・輝面率・気象庁方式 潮回り判定 ----
  function getAstroElementsUTC(utcMs) {
    var j2000Ms = Date.UTC(2000, 0, 1, 12, 0, 0);
    var daysSinceJ2000 = (utcMs - j2000Ms) / 86400000.0;
    var T = daysSinceJ2000 / 36525.0;
    var s = normDeg360(218.3164477 + 481267.88123421 * T); // 月の平均黄経
    var h = normDeg360(280.4664567 + 36000.76982779 * T);  // 太陽の平均黄経
    var p = normDeg360(83.3532465 + 4069.0137287 * T);     // 月の近地点黄経
    var N = normDeg360(125.0445479 - 1934.1362891 * T);    // 月の昇交点黄経
    var Msun = normDeg360(357.5291092 + 35999.0502909 * T);
    var Mmoon = normDeg360(134.9633964 + 477198.8675055 * T);
    return {
      T: T,
      s: s,
      h: h,
      p: p,
      N: N,
      Msun: Msun,
      Mmoon: Mmoon
    };
  }

  function calcMoonPhase(dateKey, hourJST) {
    var p = parseDateKey(dateKey);
    var hr = (typeof hourJST === "number" && Number.isFinite(hourJST)) ? hourJST : 6;
    // JST -> UTC
    var utcMs = Date.UTC(p.year, p.month - 1, p.day, 0, 0, 0) + (hr - 9) * 3600000;
    var el = getAstroElementsUTC(utcMs);

    // 太陽・月の視黄経（簡易中心差＋出差・二均差補正で月齢精度向上）
    var Ms = el.Msun * DEG2RAD;
    var Mm = el.Mmoon * DEG2RAD;
    var Dmean = normDeg360(el.s - el.h);
    var Drad = Dmean * DEG2RAD;

    var sunLon = el.h + 1.9148 * Math.sin(Ms) + 0.0200 * Math.sin(2 * Ms);
    var moonLon = el.s +
      6.2886 * Math.sin(Mm) +
      1.2740 * Math.sin(2 * Drad - Mm) +
      0.6583 * Math.sin(2 * Drad) +
      0.2136 * Math.sin(2 * Mm) -
      0.1856 * Math.sin(Ms);

    var elong = normDeg360(moonLon - sunLon); // 0=新月, 180=満月
    var age = (elong / 360.0) * SYNODIC_MONTH;
    var illumination = Math.round(((1 - Math.cos(elong * DEG2RAD)) / 2) * 100);

    // 気象庁方式: 朔(0°)/望(180°)との離角で潮回り判定
    // 正午の月齢ではなく当日の基準時刻(JST 12:00)に近い判定を使う
    var elongNoon = elong;
    if (hr !== 12) {
      var utcNoon = Date.UTC(p.year, p.month - 1, p.day, 3, 0, 0); // 12:00 JST = 03:00 UTC
      var elN = getAstroElementsUTC(utcNoon);
      var MsN = elN.Msun * DEG2RAD;
      var MmN = elN.Mmoon * DEG2RAD;
      var DN = normDeg360(elN.s - elN.h) * DEG2RAD;
      var sLN = elN.h + 1.9148 * Math.sin(MsN) + 0.0200 * Math.sin(2 * MsN);
      var mLN = elN.s + 6.2886 * Math.sin(MmN) + 1.2740 * Math.sin(2 * DN - MmN) +
        0.6583 * Math.sin(2 * DN) + 0.2136 * Math.sin(2 * MmN) - 0.1856 * Math.sin(MsN);
      elongNoon = normDeg360(mLN - sLN);
    }

    var tideName = getTideNameFromElong(elongNoon);
    var phaseLabel = getMoonPhaseLabel(age);

    return {
      age: Math.round(age * 10) / 10,
      elongDeg: elong,
      illumination: illumination,
      tideName: tideName,
      phaseLabel: phaseLabel
    };
  }

  // 気象庁方式の潮回り近似（朔・望基準の離角帯）
  function getTideNameFromElong(elongDeg) {
    var d = normDeg360(elongDeg);
    // 0°=新月, 180°=満月
    if (d < 36 || d >= 348 || (d >= 168 && d < 216)) {
      return "大潮";
    }
    if ((d >= 36 && d < 72) || (d >= 132 && d < 168) || (d >= 216 && d < 252) || (d >= 312 && d < 348)) {
      return "中潮";
    }
    if ((d >= 72 && d < 108) || (d >= 252 && d < 288)) {
      return "小潮";
    }
    if ((d >= 108 && d < 120) || (d >= 288 && d < 300)) {
      return "長潮";
    }
    return "若潮";
  }

  function getMoonPhaseLabel(age) {
    if (age < 1.8 || age >= 27.8) return "新月";
    if (age < 6.4) return "三日月";
    if (age < 8.4) return "上弦";
    if (age < 13.8) return "十三夜";
    if (age < 16.0) return "満月";
    if (age < 21.0) return "十六夜・更待";
    if (age < 23.0) return "下弦";
    return "有明月";
  }

  // ---- 気象庁「布良(MR)」調和定数による9分潮 天文潮位計算 ----
  function calcTideCmAtUTC(utcMs, z0Offset) {
    var el = getAstroElementsUTC(utcMs);
    var d = new Date(utcMs);
    var ut = d.getUTCHours() + d.getUTCMinutes() / 60.0 + d.getUTCSeconds() / 3600.0;
    var Nr = el.N * DEG2RAD;

    // 節点因子 f, u (Schureman 近似)
    var fM2 = 1.0 - 0.037 * Math.cos(Nr);
    var uM2 = -2.1 * Math.sin(Nr);
    var fK1 = 1.006 + 0.115 * Math.cos(Nr) - 0.009 * Math.cos(2 * Nr);
    var uK1 = -8.9 * Math.sin(Nr) + 0.7 * Math.sin(2 * Nr);
    var fO1 = 1.009 + 0.187 * Math.cos(Nr) - 0.015 * Math.cos(2 * Nr);
    var uO1 = 10.8 * Math.sin(Nr) - 1.3 * Math.sin(2 * Nr);
    var fK2 = 1.024 + 0.286 * Math.cos(Nr) + 0.008 * Math.cos(2 * Nr);
    var uK2 = -17.7 * Math.sin(Nr) + 0.7 * Math.sin(2 * Nr);

    var Tl = 15.0 * ut + MERA_L_REF;
    var h = el.h;
    var s = el.s;
    var p = el.p;

    var z = (typeof z0Offset === "number" && Number.isFinite(z0Offset)) ? z0Offset : MERA_Z0;
    // 主要4分潮（気象庁公式 布良）
    z += fM2 * 35.61 * Math.cos((2 * (Tl + h - s) + uM2 - 140.10) * DEG2RAD);
    z += 1.0 * 16.96 * Math.cos((2 * Tl - 169.29) * DEG2RAD);
    z += fK1 * 23.20 * Math.cos(((Tl + h + 90.0) + uK1 - 176.45) * DEG2RAD);
    z += fO1 * 18.12 * Math.cos(((Tl + h - 2 * s - 90.0) + uO1 - 157.43) * DEG2RAD);
    // 副分潮・年周潮（平衡潮比率補正）
    z += fM2 * 6.45 * Math.cos((2 * (Tl + h - s) - (s - p) + uM2 - 133.0) * DEG2RAD);
    z += fK2 * 4.62 * Math.cos((2 * (Tl + h) + uK2 - 166.0) * DEG2RAD);
    z += 1.0 * 7.60 * Math.cos(((Tl - h - 90.0) - 174.0) * DEG2RAD);
    z += fO1 * 3.55 * Math.cos(((Tl + h - 3 * s + p - 90.0) + uO1 - 150.0) * DEG2RAD);
    z += 1.0 * 8.12 * Math.cos((h - 155.0) * DEG2RAD);
    return z;
  }

  function calcTideCmAtJST(dateKey, minutesFromMidnight) {
    var p = parseDateKey(dateKey);
    var utcMs = Date.UTC(p.year, p.month - 1, p.day, 0, 0, 0) + (minutesFromMidnight - 540) * 60000;
    return calcTideCmAtUTC(utcMs);
  }

  // 1日分の潮位データ（10分刻み・満干潮・変化速度付き）
  function calcDayTide(dateKey) {
    var p = parseDateKey(dateKey);
    var baseUtcMs = Date.UTC(p.year, p.month - 1, p.day, 0, 0, 0) - 540 * 60000; // JST 00:00

    // 満干潮の端検出のため前後1時間余裕を持って5分刻み評価
    var raw = [];
    var stepExt = 5;
    for (var m = -60; m <= 1500; m += stepExt) {
      raw.push({
        min: m,
        cm: calcTideCmAtUTC(baseUtcMs + m * 60000)
      });
    }

    var highs = [];
    var lows = [];
    for (var i = 1; i < raw.length - 1; i++) {
      var prev = raw[i - 1].cm;
      var curr = raw[i].cm;
      var next = raw[i + 1].cm;
      var curMin = raw[i].min;
      if (curMin < 0 || curMin >= 1440) {
        continue;
      }
      if (curr > prev && curr >= next) {
        highs.push({
          min: curMin,
          timeStr: formatClockMin(curMin),
          cm: Math.round(curr)
        });
      } else if (curr < prev && curr <= next) {
        lows.push({
          min: curMin,
          timeStr: formatClockMin(curMin),
          cm: Math.round(curr)
        });
      }
    }

    // 10分刻みシリーズ（0〜1440分: 145点）
    var series = [];
    var minCm = Infinity;
    var maxCm = -Infinity;
    for (var t = 0; t <= 1440; t += 10) {
      var cm = calcTideCmAtUTC(baseUtcMs + t * 60000);
      var cmPrev = calcTideCmAtUTC(baseUtcMs + (t - 15) * 60000);
      var cmNext = calcTideCmAtUTC(baseUtcMs + (t + 15) * 60000);
      var rateCmPerHour = (cmNext - cmPrev) * 2.0; // 30分差 -> 1時間あたり
      if (cm < minCm) minCm = cm;
      if (cm > maxCm) maxCm = cm;
      series.push({
        min: t,
        hour: t / 60,
        cm: Math.round(cm * 10) / 10,
        rate: Math.round(rateCmPerHour * 10) / 10
      });
    }

    // 1時間ごとの簡易ルックアップ
    var hourly = [];
    for (var h = 0; h < 24; h++) {
      var minH = h * 60;
      var cmH = calcTideCmAtUTC(baseUtcMs + minH * 60000);
      var cmHPrev = calcTideCmAtUTC(baseUtcMs + (minH - 20) * 60000);
      var cmHNext = calcTideCmAtUTC(baseUtcMs + (minH + 20) * 60000);
      var rateH = (cmHNext - cmHPrev) * 1.5;
      var state = getTideStateFromRate(rateH);
      hourly.push({
        hour: h,
        cm: Math.round(cmH),
        rate: Math.round(rateH * 10) / 10,
        state: state
      });
    }

    // 全極値を時刻順でまとめたイベント配列
    var events = [];
    highs.forEach(function (ev) {
      events.push({ type: "high", min: ev.min, timeStr: ev.timeStr, cm: ev.cm });
    });
    lows.forEach(function (ev) {
      events.push({ type: "low", min: ev.min, timeStr: ev.timeStr, cm: ev.cm });
    });
    events.sort(function (a, b) { return a.min - b.min; });

    // 日較差（最大 - 最小）
    var rangeCm = Math.round(maxCm - minCm);

    return {
      dateKey: dateKey,
      station: "布良(MR)基準",
      z0: MERA_Z0,
      series: series,
      hourly: hourly,
      highs: highs,
      lows: lows,
      events: events,
      minCm: Math.round(minCm),
      maxCm: Math.round(maxCm),
      rangeCm: rangeCm
    };
  }

  function getTideStateFromRate(rateCmPerHour) {
    if (rateCmPerHour >= 4) return "上げ潮";
    if (rateCmPerHour <= -4) return "下げ潮";
    return "潮止まり";
  }

  function getTideInfoAt(dayTide, minutesOfDay) {
    var clamped = Math.max(0, Math.min(1440, minutesOfDay));
    var idx = Math.min(dayTide.series.length - 1, Math.round(clamped / 10));
    var pt = dayTide.series[idx];
    var nextEvent = null;
    for (var i = 0; i < dayTide.events.length; i++) {
      if (dayTide.events[i].min > clamped) {
        nextEvent = dayTide.events[i];
        break;
      }
    }
    return {
      cm: Math.round(pt.cm),
      rate: pt.rate,
      state: getTideStateFromRate(pt.rate),
      nextEvent: nextEvent
    };
  }

  var MISHIMA_SPOT = {
    id: "mishima",
    name: "三島海岸",
    shortName: "三島海岸",
    titleName: "三島海岸 サーフ海況",
    areaLabel: "南房総・丸山川河口（朝特化）",
    riverName: "丸山川河口",
    weatherLat: 35.0040,
    weatherLon: 139.9761,
    marineLat: 34.9950,
    marineLon: 139.9900,
    coastNormalDeg: 125,
    offshoreFromDeg: 305,
    tideStation: "布良(MR)基準"
  };

  var HEISAURA_SPOT = {
    id: "heisaura",
    name: "平砂浦海岸",
    shortName: "平砂浦",
    titleName: "平砂浦 サーフ海況",
    areaLabel: "館山・巴川河口（朝特化）",
    riverName: "巴川河口",
    weatherLat: 34.9393,
    weatherLon: 139.8197,
    marineLat: 34.9250,
    marineLon: 139.8080,
    coastNormalDeg: 215,
    offshoreFromDeg: 35,
    tideStation: "布良(MR)基準"
  };

  window.MSF_Spots = {
    LIST: [MISHIMA_SPOT, HEISAURA_SPOT],
    BY_ID: {
      mishima: MISHIMA_SPOT,
      heisaura: HEISAURA_SPOT
    },
    DEFAULT_ID: "mishima",
    get: function (id) {
      return (id && this.BY_ID[id]) ? this.BY_ID[id] : MISHIMA_SPOT;
    }
  };

  window.MSF_Astro = {
    DEFAULT_LAT: DEFAULT_LAT,
    DEFAULT_LON: DEFAULT_LON,
    MERA_Z0: MERA_Z0,
    pad2: pad2,
    formatClockMin: formatClockMin,
    parseDateKey: parseDateKey,
    makeDateKey: makeDateKey,
    addDaysToKey: addDaysToKey,
    getWeekdayJa: getWeekdayJa,
    getJSTNow: getJSTNow,
    calcSunTimes: calcSunTimes,
    calcMoonPhase: calcMoonPhase,
    calcTideCmAtJST: calcTideCmAtJST,
    calcDayTide: calcDayTide,
    getTideStateFromRate: getTideStateFromRate,
    getTideInfoAt: getTideInfoAt
  };
})();
