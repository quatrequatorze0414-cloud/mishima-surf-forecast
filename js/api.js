(function () {
  "use strict";

  var CACHE_PREFIX = "msf_cache_v1_";
  var LEGACY_CACHE_KEY = "msf_cache_v1";

  function resolveSpot(spotOrId) {
    if (spotOrId && typeof spotOrId === "object" && spotOrId.id) {
      return spotOrId;
    }
    if (window.MSF_Spots) {
      return window.MSF_Spots.get(typeof spotOrId === "string" ? spotOrId : "mishima");
    }
    return {
      id: "mishima",
      weatherLat: 35.0040,
      weatherLon: 139.9761,
      marineLat: 34.9950,
      marineLon: 139.9900
    };
  }

  function buildUrlsForSpot(spotOrId) {
    var s = resolveSpot(spotOrId);
    var forecastUrl = "https://api.open-meteo.com/v1/forecast" +
      "?latitude=" + s.weatherLat.toFixed(4) + "&longitude=" + s.weatherLon.toFixed(4) +
      "&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,surface_pressure,cloud_cover" +
      "&wind_speed_unit=ms&timezone=Asia%2FTokyo&forecast_days=7&past_days=1";
    // 沖合海上セルを明示指定し、cell_selection=sea で陸上nullを回避
    var marineUrl = "https://marine-api.open-meteo.com/v1/marine" +
      "?latitude=" + s.marineLat.toFixed(4) + "&longitude=" + s.marineLon.toFixed(4) +
      "&hourly=wave_height,wave_direction,wave_period,wave_peak_period,wind_wave_height,swell_wave_height,swell_wave_direction,swell_wave_period,sea_surface_temperature" +
      "&cell_selection=sea&timezone=Asia%2FTokyo&forecast_days=7&past_days=1";
    return {
      forecastUrl: forecastUrl,
      marineUrl: marineUrl
    };
  }

  var _defaultUrls = buildUrlsForSpot("mishima");
  var FORECAST_URL = _defaultUrls.forecastUrl;
  var MARINE_URL = _defaultUrls.marineUrl;

  function fetchWithTimeout(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = null;
      var controller = (typeof AbortController !== "undefined") ? new AbortController() : null;
      if (timeoutMs > 0) {
        timer = setTimeout(function () {
          if (done) return;
          done = true;
          if (controller) {
            try { controller.abort(); } catch (e) {}
          }
          reject(new Error("timeout"));
        }, timeoutMs);
      }
      var opts = controller ? { signal: controller.signal } : {};
      fetch(url, opts).then(function (resp) {
        if (!resp.ok) {
          throw new Error("HTTP " + resp.status);
        }
        return resp.json();
      }).then(function (json) {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        resolve(json);
      }).catch(function (err) {
        if (done) return;
        done = true;
        if (timer) clearTimeout(timer);
        reject(err);
      });
    });
  }

  function safeVal(arr, idx) {
    if (!Array.isArray(arr) || idx < 0 || idx >= arr.length) return null;
    var v = arr[idx];
    return (typeof v === "number" && Number.isFinite(v)) ? v : null;
  }

  function mergeResponses(weatherJson, marineJson) {
    var wh = (weatherJson && weatherJson.hourly) ? weatherJson.hourly : null;
    var mh = (marineJson && marineJson.hourly) ? marineJson.hourly : null;
    if (!wh || !Array.isArray(wh.time)) {
      throw new Error("天気データ形式エラー");
    }

    // 海象データは時刻文字列でマップ化して確実に整合
    var marineMap = {};
    if (mh && Array.isArray(mh.time)) {
      for (var mi = 0; mi < mh.time.length; mi++) {
        marineMap[mh.time[mi]] = {
          waveHeight: safeVal(mh.wave_height, mi),
          waveDir: safeVal(mh.wave_direction, mi),
          wavePeriod: safeVal(mh.wave_period, mi),
          wavePeakPeriod: safeVal(mh.wave_peak_period, mi),
          windWaveHeight: safeVal(mh.wind_wave_height, mi),
          swellWaveHeight: safeVal(mh.swell_wave_height, mi),
          swellWaveDir: safeVal(mh.swell_wave_direction, mi),
          swellWavePeriod: safeVal(mh.swell_wave_period, mi),
          sst: safeVal(mh.sea_surface_temperature, mi)
        };
      }
    }

    var byDate = {};
    var dateOrder = [];
    for (var i = 0; i < wh.time.length; i++) {
      var ts = wh.time[i]; // "2026-12-26T00:00"
      var dateKey = ts.slice(0, 10);
      var hour = parseInt(ts.slice(11, 13), 10);
      if (!byDate[dateKey]) {
        byDate[dateKey] = {
          dateKey: dateKey,
          hours: new Array(24)
        };
        dateOrder.push(dateKey);
      }
      var mObj = marineMap[ts] || {};
      byDate[dateKey].hours[hour] = {
        temp: safeVal(wh.temperature_2m, i),
        precipProb: safeVal(wh.precipitation_probability, i),
        precipitation: safeVal(wh.precipitation, i),
        weatherCode: safeVal(wh.weather_code, i),
        windSpeed: safeVal(wh.wind_speed_10m, i),
        windDir: safeVal(wh.wind_direction_10m, i),
        windGusts: safeVal(wh.wind_gusts_10m, i),
        pressure: safeVal(wh.surface_pressure, i),
        cloudCover: safeVal(wh.cloud_cover, i),
        waveHeight: (mObj.waveHeight !== undefined) ? mObj.waveHeight : null,
        waveDir: (mObj.waveDir !== undefined) ? mObj.waveDir : null,
        wavePeriod: (mObj.wavePeriod !== undefined) ? mObj.wavePeriod : null,
        wavePeakPeriod: (mObj.wavePeakPeriod !== undefined) ? mObj.wavePeakPeriod : null,
        windWaveHeight: (mObj.windWaveHeight !== undefined) ? mObj.windWaveHeight : null,
        swellWaveHeight: (mObj.swellWaveHeight !== undefined) ? mObj.swellWaveHeight : null,
        swellWaveDir: (mObj.swellWaveDir !== undefined) ? mObj.swellWaveDir : null,
        swellWavePeriod: (mObj.swellWavePeriod !== undefined) ? mObj.swellWavePeriod : null,
        sst: (mObj.sst !== undefined) ? mObj.sst : null
      };
    }

    // 欠損時間を近傍で埋めないがオブジェクトだけは保証
    return dateOrder.map(function (dk) {
      var hrs = byDate[dk].hours;
      for (var h = 0; h < 24; h++) {
        if (!hrs[h]) {
          hrs[h] = {
            temp: null, precipProb: null, precipitation: null, weatherCode: 0,
            windSpeed: null, windDir: null, windGusts: null, pressure: null, cloudCover: null,
            waveHeight: null, waveDir: null, wavePeriod: null, wavePeakPeriod: null,
            windWaveHeight: null, swellWaveHeight: null, swellWaveDir: null, swellWavePeriod: null, sst: null
          };
        }
      }
      return { dateKey: dk, hours: hrs };
    });
  }

  function saveCache(rawDays, fetchedAtIso, spotOrId) {
    var s = resolveSpot(spotOrId);
    try {
      var payload = {
        spotId: s.id,
        fetchedAt: fetchedAtIso,
        rawDays: rawDays
      };
      localStorage.setItem(CACHE_PREFIX + s.id, JSON.stringify(payload));
    } catch (e) {
      // 容量制限等は無視
    }
  }

  function loadCache(spotOrId) {
    var s = resolveSpot(spotOrId);
    try {
      var txt = localStorage.getItem(CACHE_PREFIX + s.id);
      if (!txt && s.id === "mishima") {
        txt = localStorage.getItem(LEGACY_CACHE_KEY);
      }
      if (!txt) return null;
      var obj = JSON.parse(txt);
      if (!obj || !Array.isArray(obj.rawDays) || obj.rawDays.length < 7) return null;
      return obj;
    } catch (e) {
      return null;
    }
  }

  function formatFetchedAt(isoStr) {
    if (!isoStr) return "--:--";
    var d = new Date(isoStr);
    if (!Number.isFinite(d.getTime())) return "--:--";
    var jst = new Date(d.getTime() + 9 * 3600000);
    var mo = jst.getUTCMonth() + 1;
    var da = jst.getUTCDate();
    var hh = window.MSF_Astro.pad2(jst.getUTCHours());
    var mm = window.MSF_Astro.pad2(jst.getUTCMinutes());
    return mo + "/" + da + " " + hh + ":" + mm;
  }

  // 初回オフラインかつキャッシュ無し時のみの明示的な模擬データ（当日〜7日後＋前日）
  function buildOfflineDemoDays(spotOrId) {
    var s = resolveSpot(spotOrId);
    var isHeisa = (s.id === "heisaura");
    var astro = window.MSF_Astro;
    var todayKey = astro.getJSTNow().dateKey;
    // パターン: 前日, 今日, +1, +2, +3, +4, +5, +6
    var profiles = isHeisa ? [
      { wh: 1.2, wp: 8.8, wd: 210, ws: 4.1, wdir: 35, gust: 7.4, tMin: 5, tMax: 12, rain: 0.4, wmo: 2, p: 1015, sst: 18.6 },
      { wh: 1.85, wp: 10.6, wd: 220, ws: 5.5, wdir: 45, gust: 10.8, tMin: 4, tMax: 11, rain: 0.0, wmo: 1, p: 1009, sst: 18.5 },
      { wh: 1.05, wp: 9.2, wd: 205, ws: 2.3, wdir: 30, gust: 4.9, tMin: 2, tMax: 10, rain: 0.0, wmo: 0, p: 1016, sst: 18.4 },
      { wh: 0.95, wp: 8.1, wd: 215, ws: 2.8, wdir: 250, gust: 5.2, tMin: 3, tMax: 11, rain: 0.0, wmo: 0, p: 1022, sst: 18.3 },
      { wh: 0.88, wp: 7.9, wd: 200, ws: 2.9, wdir: 50, gust: 5.1, tMin: 4, tMax: 12, rain: 0.0, wmo: 1, p: 1020, sst: 18.2 },
      { wh: 1.35, wp: 7.1, wd: 225, ws: 6.2, wdir: 215, gust: 11.4, tMin: 6, tMax: 13, rain: 1.2, wmo: 61, p: 1012, sst: 18.1 },
      { wh: 0.82, wp: 8.9, wd: 195, ws: 2.2, wdir: 35, gust: 4.2, tMin: 3, tMax: 10, rain: 0.0, wmo: 0, p: 1023, sst: 18.0 },
      { wh: 0.92, wp: 8.4, wd: 200, ws: 2.6, wdir: 20, gust: 4.8, tMin: 4, tMax: 11, rain: 0.0, wmo: 2, p: 1019, sst: 17.9 }
    ] : [
      { wh: 1.4, wp: 8.5, wd: 155, ws: 4.5, wdir: 260, gust: 8.0, tMin: 5, tMax: 12, rain: 0.4, wmo: 2, p: 1015, sst: 18.9 },
      { wh: 2.35, wp: 11.2, wd: 195, ws: 7.2, wdir: 15, gust: 14.5, tMin: 4, tMax: 11, rain: 0.0, wmo: 1, p: 1009, sst: 18.8 },
      { wh: 1.35, wp: 9.8, wd: 190, ws: 2.6, wdir: 345, gust: 6.2, tMin: 2, tMax: 9, rain: 0.0, wmo: 0, p: 1016, sst: 18.7 },
      { wh: 0.85, wp: 8.4, wd: 135, ws: 2.1, wdir: 310, gust: 4.1, tMin: 3, tMax: 11, rain: 0.0, wmo: 0, p: 1022, sst: 18.6 },
      { wh: 1.05, wp: 8.0, wd: 125, ws: 3.4, wdir: 280, gust: 5.8, tMin: 4, tMax: 12, rain: 0.0, wmo: 1, p: 1020, sst: 18.5 },
      { wh: 1.25, wp: 6.8, wd: 140, ws: 5.8, wdir: 135, gust: 10.2, tMin: 6, tMax: 13, rain: 1.2, wmo: 61, p: 1012, sst: 18.4 },
      { wh: 0.78, wp: 9.2, wd: 120, ws: 2.4, wdir: 300, gust: 4.5, tMin: 3, tMax: 10, rain: 0.0, wmo: 0, p: 1023, sst: 18.3 },
      { wh: 1.10, wp: 8.6, wd: 130, ws: 3.2, wdir: 20, gust: 5.9, tMin: 4, tMax: 11, rain: 0.0, wmo: 2, p: 1019, sst: 18.2 }
    ];

    var out = [];
    for (var d = -1; d <= 6; d++) {
      var dk = astro.addDaysToKey(todayKey, d);
      var pf = profiles[d + 1];
      var hrs = [];
      for (var h = 0; h < 24; h++) {
        var diurnal = Math.sin(((h - 5) / 24) * Math.PI * 2);
        var temp = pf.tMin + (pf.tMax - pf.tMin) * ((diurnal + 1) / 2);
        // 翌日は昼から波が上がる、当日は朝〜昼がピーク
        var waveShape = (d === 1) ? (h * 0.035) : (d === 0 ? Math.cos((h - 10) * 0.22) * 0.55 : Math.sin(h * 0.25) * 0.12);
        var wh = Math.max(0.35, pf.wh + waveShape);
        var windShape = Math.sin(((h - 9) / 24) * Math.PI * 2) * 1.1;
        var ws = Math.max(0.8, pf.ws + windShape);
        var gust = Math.max(ws + 1.2, pf.gust + windShape * 1.4);
        var rain = (h >= 5 && h <= 10) ? pf.rain : pf.rain * 0.3;
        var prProb = pf.rain > 0 ? Math.min(90, Math.round(pf.rain * 55 + 20)) : (pf.wmo === 2 ? 20 : 5);
        hrs.push({
          temp: Math.round(temp * 10) / 10,
          precipProb: prProb,
          precipitation: Math.round(rain * 10) / 10,
          weatherCode: pf.wmo,
          windSpeed: Math.round(ws * 10) / 10,
          windDir: (pf.wdir + Math.round(Math.sin(h * 0.4) * 12) + 360) % 360,
          windGusts: Math.round(gust * 10) / 10,
          pressure: Math.round((pf.p + Math.cos(h * 0.2) * 1.2) * 10) / 10,
          cloudCover: pf.wmo === 0 ? 5 : (pf.wmo === 1 ? 25 : (pf.wmo === 2 ? 60 : 95)),
          waveHeight: Math.round(wh * 100) / 100,
          waveDir: (pf.wd + Math.round(Math.sin(h * 0.3) * 8) + 360) % 360,
          wavePeriod: Math.round((pf.wp + Math.sin(h * 0.2) * 0.6) * 10) / 10,
          wavePeakPeriod: Math.round((pf.wp + 1.5) * 10) / 10,
          windWaveHeight: Math.round(wh * 0.42 * 100) / 100,
          swellWaveHeight: Math.round(wh * 0.72 * 100) / 100,
          swellWaveDir: pf.wd,
          swellWavePeriod: Math.round((pf.wp + 0.8) * 10) / 10,
          sst: pf.sst
        });
      }
      out.push({ dateKey: dk, hours: hrs });
    }
    return out;
  }

  function fetchForecastData(spotOrId, forceRefresh) {
    // 後方互換: fetchForecastData(true) 呼び出しにも対応
    var spot = resolveSpot((typeof spotOrId === "boolean") ? "mishima" : spotOrId);
    var urls = buildUrlsForSpot(spot);
    var cached = loadCache(spot.id);
    var pWeather = fetchWithTimeout(urls.forecastUrl, 12000);
    var pMarine = fetchWithTimeout(urls.marineUrl, 12000);

    return Promise.all([pWeather, pMarine]).then(function (results) {
      var rawDays = mergeResponses(results[0], results[1]);
      var fetchedAt = new Date().toISOString();
      saveCache(rawDays, fetchedAt, spot.id);
      return {
        spotId: spot.id,
        source: "live",
        fetchedAt: fetchedAt,
        fetchedAtLabel: formatFetchedAt(fetchedAt),
        rawDays: rawDays,
        error: null
      };
    }).catch(function (err) {
      if (cached) {
        return {
          spotId: spot.id,
          source: "cache",
          fetchedAt: cached.fetchedAt,
          fetchedAtLabel: formatFetchedAt(cached.fetchedAt),
          rawDays: cached.rawDays,
          error: String(err && err.message ? err.message : err)
        };
      }
      return {
        spotId: spot.id,
        source: "demo",
        fetchedAt: new Date().toISOString(),
        fetchedAtLabel: formatFetchedAt(new Date().toISOString()),
        rawDays: buildOfflineDemoDays(spot.id),
        error: String(err && err.message ? err.message : err)
      };
    });
  }

  window.MSF_API = {
    FORECAST_URL: FORECAST_URL,
    MARINE_URL: MARINE_URL,
    buildUrlsForSpot: buildUrlsForSpot,
    loadCache: loadCache,
    formatFetchedAt: formatFetchedAt,
    fetchForecastData: fetchForecastData,
    buildOfflineDemoDays: buildOfflineDemoDays
  };
})();
