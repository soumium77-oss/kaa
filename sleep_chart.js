/* 每日打卡助手 · 月历页独立睡眠记录与 7 天丰富柱形图（支持历史日期翻页补录）
 * 特性：一周 7 天全算 · 7h 达标线 · 睡眠债与早睡星轻激励（不扣萝卜币）· 时长/时段双视图
 * 独立挂载：自动插入「近 10 个工作日工时」卡片正下方，不修改主存档。
 */
(function () {
  'use strict';
  if (window.__TLD_SLEEP_LOADED__) return;
  window.__TLD_SLEEP_LOADED__ = true;

  var K_SLEEP  = 'tld_sleep_log_v1';
  var K_WALLET = 'tld_s7_wallet_v1';
  var TARGET_H = 7;
  var EARLY_SLEEP_MIN = 23 * 60 + 30; // 23:30 前入睡点亮早睡星

  var WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

  function loadJson(k, fb) {
    try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v !== null ? v : fb; } catch (e) { return fb; }
  }
  function saveJson(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function parseDateStr(s) {
    var m = String(s || '').match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return new Date();
    return new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10));
  }
  function shiftDate(s, delta) {
    var d = parseDateStr(s);
    d.setDate(d.getDate() + delta);
    return dateStr(d);
  }
  function nowHM() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function toSleepMinutes(hm) {
    if (!hm) return null;
    var p = hm.split(':');
    if (p.length < 2) return null;
    var m = parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
    return m < 12 * 60 ? m + 1440 : m; // 凌晨入睡归到当晚轴
  }
  function calcHours(sleepHM, wakeHM) {
    if (!sleepHM || !wakeHM) return null;
    var s = sleepHM.split(':'), w = wakeHM.split(':');
    if (s.length < 2 || w.length < 2) return null;
    var sm = parseInt(s[0], 10) * 60 + parseInt(s[1], 10);
    var wm = parseInt(w[0], 10) * 60 + parseInt(w[1], 10);
    var diff = wm - sm;
    if (diff <= 0) diff += 1440;
    return Math.round((diff / 60) * 10) / 10;
  }

  /* 仅正向激励：达标 +1 萝卜币进第七季独立钱包，未达标不扣币 */
  function grantRewardOnce(dayKey) {
    var w = loadJson(K_WALLET, null);
    if (!w || typeof w !== 'object') {
      w = { coins: 4, epRewarded: {}, lastVisit: '', eggDate: '', eggCount: 0, sleepRewarded: {} };
    }
    if (!w.sleepRewarded) w.sleepRewarded = {};
    if (w.sleepRewarded[dayKey]) return false;
    w.sleepRewarded[dayKey] = true;
    w.coins = (parseInt(w.coins, 10) || 0) + 1;
    saveJson(K_WALLET, w);
    return true;
  }

  /* 样式注入 */
  var CSS = [
    '#s7-sleep-card{',
    '  background:#fff;border:1px solid #d7e3ee;border-radius:18px;padding:14px 14px 12px;',
    '  margin-top:12px;margin-bottom:12px;box-shadow:0 4px 14px rgba(32,56,82,.06);',
    '  font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#1f2c3a;',
    '}',
    'body.tld-dark #s7-sleep-card{background:#182430;border-color:#2b3e50;color:#e2ebf4;}',
    '.sl-hd{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;}',
    '.sl-title{font-size:15px;font-weight:800;}',
    '.sl-sub{font-size:11.5px;color:#6c7e90;margin-top:2px;}',
    'body.tld-dark .sl-sub{color:#9ab0c4;}',
    '.sl-mode{display:inline-flex;background:#eef4f9;border-radius:999px;padding:3px;gap:2px;flex:0 0 auto;}',
    'body.tld-dark .sl-mode{background:#101922;}',
    '.sl-mode button{border:none;background:transparent;border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:700;color:#5a6e82;cursor:pointer;}',
    '.sl-mode button.on{background:#346f8a;color:#fff;}',

    '.sl-alert{padding:7px 10px;border-radius:11px;font-size:11.5px;font-weight:700;margin-bottom:9px;line-height:1.4;}',
    '.sl-alert.warn{background:#eef5fc;border:1px solid #c6def5;color:#2e5f8f;}',
    '.sl-alert.good{background:#fff4e6;border:1px solid #f5d8b3;color:#b85e16;}',
    'body.tld-dark .sl-alert.warn{background:#1a293a;border-color:#2e4a66;color:#9fc9f2;}',
    'body.tld-dark .sl-alert.good{background:#302518;border-color:#694d29;color:#f5c589;}',

    '.sl-nav{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;font-size:12px;}',
    '.sl-nav input[type=date]{border:1px solid #c9d8e6;border-radius:8px;padding:3px 7px;font-size:12px;font-weight:700;background:#fff;color:#1f2c3a;}',
    'body.tld-dark .sl-nav input[type=date]{background:#1c2936;border-color:#354a5e;color:#e6f0f8;}',

    '.sl-inputs{display:grid;grid-template-columns:1fr 1fr;gap:8px;background:#f4f8fc;border:1px solid #dce7f2;border-radius:13px;padding:9px 10px;margin-bottom:8px;}',
    'body.tld-dark .sl-inputs{background:#121c26;border-color:#263849;}',
    '.sl-inp-box{display:flex;flex-direction:column;gap:4px;}',
    '.sl-inp-lbl{font-size:11.5px;font-weight:800;color:#4a6075;display:flex;justify-content:space-between;align-items:center;}',
    'body.tld-dark .sl-inp-lbl{color:#b0c4d8;}',
    '.sl-now-btn{border:none;background:#e1edf7;color:#2f6382;border-radius:6px;padding:1px 6px;font-size:10.5px;font-weight:700;cursor:pointer;}',
    'body.tld-dark .sl-now-btn{background:#223447;color:#9fd2f0;}',
    '.sl-inputs input[type=time]{width:100%;box-sizing:border-box;border:1px solid #c9d8e6;border-radius:9px;padding:5px 7px;font-size:13.5px;font-weight:700;background:#fff;color:#1f2c3a;}',
    'body.tld-dark .sl-inputs input[type=time]{background:#1c2936;border-color:#354a5e;color:#e6f0f8;}',

    '.sl-quick{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11.5px;margin-bottom:8px;flex-wrap:wrap;}',
    '.sl-q-acts{display:flex;gap:5px;}',
    '.sl-copy-btn{border:1px solid #cbd9e6;background:#fff;color:#3d5870;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:700;cursor:pointer;}',
    'body.tld-dark .sl-copy-btn{background:#1c2936;border-color:#33485c;color:#c2d6e8;}',
    '.sl-badge{font-weight:800;padding:2px 8px;border-radius:999px;font-size:11px;display:inline-flex;align-items:center;gap:3px;}',
    '.sl-badge.ok{background:#fff0df;color:#c9671e;}',
    '.sl-badge.bad{background:#e6f0fa;color:#2f6699;}',

    '.sl-chart-wrap{position:relative;padding-left:28px;margin-top:6px;}',
    '.sl-yaxis{position:absolute;left:0;top:18px;bottom:42px;width:24px;pointer-events:none;font-size:9.5px;color:#8fa0b2;text-align:right;}',
    '.sl-yaxis span{position:absolute;right:0;transform:translateY(50%);}',
    '.sl-chart{position:relative;height:152px;padding:18px 2px 42px;border-bottom:1px solid #dce6f0;}',
    'body.tld-dark .sl-chart{border-bottom-color:#2c4052;}',
    '.sl-grid-line{position:absolute;left:0;right:0;border-top:1px dashed #e7eef5;pointer-events:none;z-index:0;}',
    'body.tld-dark .sl-grid-line{border-top-color:#243547;}',
    '.sl-ref-line{position:absolute;left:0;right:0;border-top:1.8px dashed #e07b28;pointer-events:none;z-index:1;}',
    '.sl-ref-lbl{position:absolute;right:2px;top:-15px;font-size:10.5px;font-weight:800;color:#d66d1b;}',

    '.sl-bars{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;height:100%;align-items:end;position:relative;z-index:2;}',
    '.sl-col{height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;position:relative;cursor:pointer;}',
    '.sl-bar-val{font-size:10px;font-weight:800;margin-bottom:2px;color:#4a6075;}',
    'body.tld-dark .sl-bar-val{color:#b6c9dc;}',
    '.sl-bar{width:68%;max-width:30px;min-height:4px;border-radius:7px 7px 2px 2px;transition:height .25s ease;position:relative;}',
    '.sl-bar.empty{height:3px;background:#cfdbe6;}',
    '.sl-bar.ok{background:linear-gradient(180deg,#ffa94d,#e07826);box-shadow:0 3px 8px rgba(224,120,38,.25);}',
    '.sl-bar.bad{background:linear-gradient(180deg,#77b3e6,#4282b8);}',
    '.sl-col.sel .sl-bar{outline:2px solid #2b4c6b;outline-offset:2px;}',
    '.sl-col.sel .sl-span-bar{outline:2px solid #2b4c6b;outline-offset:2px;}',

    '.sl-span-bar{position:absolute;width:64%;max-width:26px;border-radius:7px;background:linear-gradient(180deg,#4c7aa3,#f09848);display:flex;flex-direction:column;justify-content:space-between;align-items:center;padding:2px 0;box-sizing:border-box;}',
    '.sl-span-t{font-size:8.5px;font-weight:800;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.35);line-height:1;}',

    '.sl-x{position:absolute;bottom:-38px;text-align:center;line-height:1.2;font-size:10px;color:#687b8f;white-space:nowrap;}',
    '.sl-col.sel .sl-x{color:#21405c;font-weight:800;}',
    'body.tld-dark .sl-col.sel .sl-x{color:#bfe0fc;}',
    '.sl-x-dot{font-size:9px;margin-top:1px;min-height:11px;}',

    '.sl-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px;}',
    '.sl-stat-box{background:#f5f9fc;border:1px solid #e1ebf4;border-radius:11px;padding:7px 4px;text-align:center;}',
    'body.tld-dark .sl-stat-box{background:#121c26;border-color:#263849;}',
    '.sl-sb-v{font-size:13.5px;font-weight:800;color:#233a50;}',
    'body.tld-dark .sl-sb-v{color:#e6f0fa;}',
    '.sl-sb-l{font-size:10px;color:#6d8094;margin-top:1px;}'
  ].join('\n');

  var st = document.createElement('style');
  st.id = 's7-sleep-css';
  st.textContent = CSS;
  document.head.appendChild(st);

  var card = document.createElement('div');
  card.id = 's7-sleep-card';
  var viewMode = 'dur'; // 'dur' | 'span'
  var lastActiveDate = '';
  var tipText = '';

  function readSelectedDate() {
    var nodes = document.querySelectorAll('div, span, h2, h3');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.id === 's7-sleep-card' || (n.closest && n.closest('#s7-sleep-card'))) continue;
      if (n.children.length > 2) continue;
      var tx = (n.textContent || '').trim();
      var m = tx.match(/^(\d{4}-\d{2}-\d{2})\s*[•·]/);
      if (m) return m[1];
    }
    return dateStr(new Date());
  }

  function render() {
    var activeDate = lastActiveDate || readSelectedDate();
    var logs = loadJson(K_SLEEP, {});
    var cur = logs[activeDate] || { sleep: '', wake: '' };
    var curH = calcHours(cur.sleep, cur.wake);

    /* 近 7 天（含周末，以 activeDate 为最后一天） */
    var days = [];
    var sumH = 0, cntH = 0, debt = 0, earlyCnt = 0;
    for (var i = 6; i >= 0; i--) {
      var ds = shiftDate(activeDate, -i);
      var dObj = parseDateStr(ds);
      var rec = logs[ds] || {};
      var h = calcHours(rec.sleep, rec.wake);
      var isEarly = false;
      if (h !== null) {
        sumH += h; cntH++;
        if (h < TARGET_H) debt += (TARGET_H - h);
        var sm = toSleepMinutes(rec.sleep);
        if (sm !== null && sm <= EARLY_SLEEP_MIN) { isEarly = true; earlyCnt++; }
      }
      days.push({
        ds: ds, md: ds.slice(5), wk: '周' + WEEKDAYS[dObj.getDay()],
        sleep: rec.sleep || '', wake: rec.wake || '', h: h, early: isEarly
      });
    }

    /* 连续达标天数（从 activeDate 往回算） */
    var streak = 0;
    for (var s = 0; s < 30; s++) {
      var k = shiftDate(activeDate, -s);
      var r = logs[k];
      var sh = r ? calcHours(r.sleep, r.wake) : null;
      if (sh !== null && sh >= TARGET_H) streak++;
      else break;
    }

    /* 连续未达标天数 */
    var shortStreak = 0;
    for (var b = 0; b < 7; b++) {
      var kb = shiftDate(activeDate, -b);
      var rb = logs[kb];
      var bh = rb ? calcHours(rb.sleep, rb.wake) : null;
      if (bh !== null && bh < TARGET_H) shortStreak++;
      else break;
    }

    var avgH = cntH ? (sumH / cntH).toFixed(1) : '0.0';
    var debtStr = debt > 0 ? debt.toFixed(1) + 'h' : '0h';

    /* 顶部状态提醒 */
    var alertHtml = '';
    if (shortStreak >= 2) {
      alertHtml = '<div class="sl-alert warn">😴 已连续 ' + shortStreak + ' 天未满 7h，本周欠觉 ' + debtStr + '，今晚建议 23:30 前早点歇～</div>';
    } else if (streak >= 3) {
      alertHtml = '<div class="sl-alert good">🔥 太棒啦！已连续 ' + streak + ' 天睡够 7h，作息稳稳哒！</div>';
    }

    /* 图表区域 */
    var maxH = 10;
    var refPct = Math.round((TARGET_H / maxH) * 100);
    var yaxisHtml = '';
    var chartInner = '';

    if (viewMode === 'dur') {
      yaxisHtml = '<span style="bottom:0%;">0h</span>'
        + '<span style="bottom:50%;">5h</span>'
        + '<span style="bottom:70%;color:#d66d1b;font-weight:800;">7h</span>'
        + '<span style="bottom:100%;">10h</span>';
      chartInner = '<div class="sl-grid-line" style="bottom:50%;"></div>'
        + '<div class="sl-grid-line" style="bottom:100%;"></div>'
        + '<div class="sl-ref-line" style="bottom:' + refPct + '%;"><span class="sl-ref-lbl">目标 7h</span></div>'
        + '<div class="sl-bars">'
        + days.map(function (d) {
            var pct = d.h !== null ? Math.min(100, Math.round((d.h / maxH) * 100)) : 0;
            var cls = d.h === null ? 'empty' : (d.h >= TARGET_H ? 'ok' : 'bad');
            var dot = d.h === null ? '' : (d.early ? '✨' : (d.h >= TARGET_H ? '🧡' : '💤'));
            return '<div class="sl-col' + (d.ds === activeDate ? ' sel' : '') + '" data-ds="' + d.ds + '">'
              + (d.h !== null ? '<div class="sl-bar-val">' + d.h.toFixed(1) + '</div>' : '')
              + '<div class="sl-bar ' + cls + '" style="' + (d.h !== null ? 'height:' + pct + '%;' : '') + '"></div>'
              + '<div class="sl-x">' + d.md + '<br>' + d.wk + '<div class="sl-x-dot">' + dot + '</div></div>'
              + '</div>';
          }).join('')
        + '</div>';
    } else {
      /* 作息时段条：21:00 ~ 次日 11:00 */
      var minM = 21 * 60, maxM = 35 * 60, span = maxM - minM;
      function mPct(m) { return (((m - minM) / span) * 100).toFixed(1); }
      yaxisHtml = '<span style="top:0%;transform:translateY(-20%);">21点</span>'
        + '<span style="top:' + mPct(24 * 60) + '%;transform:translateY(-50%);">0点</span>'
        + '<span style="top:' + mPct(31 * 60) + '%;transform:translateY(-50%);">7点</span>'
        + '<span style="top:100%;transform:translateY(-80%);">11点</span>';
      chartInner = '<div class="sl-grid-line" style="top:' + mPct(24 * 60) + '%;"></div>'
        + '<div class="sl-grid-line" style="top:' + mPct(31 * 60) + '%;"></div>'
        + '<div class="sl-bars">'
        + days.map(function (d) {
            var barHtml = '';
            if (d.h !== null) {
              var sm = toSleepMinutes(d.sleep);
              var wp = d.wake.split(':');
              var wm = parseInt(wp[0], 10) * 60 + parseInt(wp[1], 10) + 1440;
              var topP = Math.max(0, Math.min(92, ((sm - minM) / span) * 100));
              var botP = Math.max(topP + 18, Math.min(100, ((wm - minM) / span) * 100));
              barHtml = '<div class="sl-span-bar" style="top:' + topP.toFixed(1) + '%;height:' + (botP - topP).toFixed(1) + '%;">'
                + '<span class="sl-span-t">' + d.sleep + '</span>'
                + '<span class="sl-span-t">' + d.wake + '</span>'
                + '</div>';
            } else {
              barHtml = '<div class="sl-bar empty"></div>';
            }
            var dot = d.h === null ? '' : (d.early ? '✨' : (d.h >= TARGET_H ? '🧡' : '💤'));
            return '<div class="sl-col' + (d.ds === activeDate ? ' sel' : '') + '" data-ds="' + d.ds + '">'
              + barHtml
              + '<div class="sl-x">' + d.md + '<br>' + d.wk + '<div class="sl-x-dot">' + dot + '</div></div>'
              + '</div>';
          }).join('')
        + '</div>';
    }

    var badgeHtml = '';
    if (curH !== null) {
      var curEarly = (toSleepMinutes(cur.sleep) <= EARLY_SLEEP_MIN);
      badgeHtml = curH >= TARGET_H
        ? '<span class="sl-badge ok">✅ ' + curH.toFixed(1) + 'h 达标' + (curEarly ? ' · ✨早睡' : '') + '</span>'
        : '<span class="sl-badge bad">💤 ' + curH.toFixed(1) + 'h · 缺 ' + (TARGET_H - curH).toFixed(1) + 'h</span>';
    } else {
      badgeHtml = '<span style="color:#7d8fa1;">未记录（跨零点自动算）</span>';
    }

    card.innerHTML = ''
      + '<div class="sl-hd">'
      + '  <div>'
      + '    <div class="sl-title">近 7 天睡眠与作息（含周末）</div>'
      + '    <div class="sl-sub">蓝=未满7h轻提醒（不扣币）· 橘=达标（+1币）· ✨=23:30前早睡</div>'
      + '  </div>'
      + '  <div class="sl-mode">'
      + '    <button type="button" data-m="dur" class="' + (viewMode === 'dur' ? 'on' : '') + '">时长</button>'
      + '    <button type="button" data-m="span" class="' + (viewMode === 'span' ? 'on' : '') + '">时段</button>'
      + '  </div>'
      + '</div>'
      + alertHtml
      + '<div class="sl-nav">'
      + '  <button type="button" class="sl-copy-btn" id="sl-prev-w">‹ 前7天</button>'
      + '  <input type="date" id="sl-pick-d" value="' + activeDate + '">'
      + '  <button type="button" class="sl-copy-btn" id="sl-next-w">后7天 ›</button>'
      + '</div>'
      + '<div class="sl-inputs">'
      + '  <div class="sl-inp-box">'
      + '    <div class="sl-inp-lbl"><span>🌙 入睡 (' + activeDate.slice(5) + ')</span><button type="button" class="sl-now-btn" id="sl-now-s">此刻</button></div>'
      + '    <input type="time" id="sl-inp-s" value="' + cur.sleep + '">'
      + '  </div>'
      + '  <div class="sl-inp-box">'
      + '    <div class="sl-inp-lbl"><span>☀️ 起床</span><button type="button" class="sl-now-btn" id="sl-now-w">此刻</button></div>'
      + '    <input type="time" id="sl-inp-w" value="' + cur.wake + '">'
      + '  </div>'
      + '</div>'
      + '<div class="sl-quick">'
      +    badgeHtml
      + '  <div class="sl-q-acts">'
      + '    <button type="button" class="sl-copy-btn" id="sl-copy-y">同昨天</button>'
      + ((cur.sleep || cur.wake) ? '<button type="button" class="sl-copy-btn" id="sl-clr-d">清除</button>' : '')
      + '  </div>'
      + '</div>'
      + (tipText ? '<div style="font-size:11.5px;color:#346f8a;margin-bottom:4px;font-weight:700;">' + tipText + '</div>' : '')
      + '<div class="sl-chart-wrap">'
      + '  <div class="sl-yaxis">' + yaxisHtml + '</div>'
      + '  <div class="sl-chart">' + chartInner + '</div>'
      + '</div>'
      + '<div class="sl-stats">'
      + '  <div class="sl-stat-box"><div class="sl-sb-v">' + avgH + 'h</div><div class="sl-sb-l">平均时长</div></div>'
      + '  <div class="sl-stat-box"><div class="sl-sb-v">' + (streak ? '🔥' + streak : '0') + '天</div><div class="sl-sb-l">连续达标</div></div>'
      + '  <div class="sl-stat-box"><div class="sl-sb-v">' + debtStr + '</div><div class="sl-sb-l">本周欠觉</div></div>'
      + '  <div class="sl-stat-box"><div class="sl-sb-v">✨' + earlyCnt + '天</div><div class="sl-sb-l">早睡打卡</div></div>'
      + '</div>';

    function saveEntry(sleepVal, wakeVal) {
      var all = loadJson(K_SLEEP, {});
      if (!sleepVal && !wakeVal) delete all[activeDate];
      else all[activeDate] = { sleep: sleepVal, wake: wakeVal };
      saveJson(K_SLEEP, all);
      var h = calcHours(sleepVal, wakeVal);
      if (h !== null) {
        if (h >= TARGET_H) {
          var got = grantRewardOnce(activeDate);
          tipText = got ? '🎉 睡够 7h 啦！休息室钱包 +1 萝卜币' : '✅ 今天睡眠已达标（' + h.toFixed(1) + 'h）';
        } else {
          tipText = '💤 还差 ' + (TARGET_H - h).toFixed(1) + 'h 到 7h，今晚早点歇、明天补回来～';
        }
      } else {
        tipText = '';
      }
      render();
    }

    card.querySelector('#sl-pick-d').onchange = function () {
      if (this.value) { lastActiveDate = this.value; tipText = ''; render(); }
    };
    card.querySelector('#sl-prev-w').onclick = function () {
      lastActiveDate = shiftDate(activeDate, -7); tipText = ''; render();
    };
    card.querySelector('#sl-next-w').onclick = function () {
      lastActiveDate = shiftDate(activeDate, 7); tipText = ''; render();
    };

    card.querySelector('#sl-inp-s').onchange = function () { saveEntry(this.value, card.querySelector('#sl-inp-w').value); };
    card.querySelector('#sl-inp-w').onchange = function () { saveEntry(card.querySelector('#sl-inp-s').value, this.value); };
    card.querySelector('#sl-now-s').onclick = function () { saveEntry(nowHM(), card.querySelector('#sl-inp-w').value); };
    card.querySelector('#sl-now-w').onclick = function () { saveEntry(card.querySelector('#sl-inp-s').value, nowHM()); };
    card.querySelector('#sl-copy-y').onclick = function () {
      var y = shiftDate(activeDate, -1);
      var yRec = loadJson(K_SLEEP, {})[y];
      if (!yRec || (!yRec.sleep && !yRec.wake)) { tipText = '昨天还没有记录哦'; render(); return; }
      saveEntry(yRec.sleep || '', yRec.wake || '');
    };
    var clr = card.querySelector('#sl-clr-d');
    if (clr) clr.onclick = function () { saveEntry('', ''); };

    card.querySelectorAll('.sl-mode button').forEach(function (b) {
      b.onclick = function () { viewMode = b.dataset.m; render(); };
    });
    card.querySelectorAll('.sl-col').forEach(function (col) {
      col.onclick = function () {
        lastActiveDate = col.dataset.ds;
        var rec = loadJson(K_SLEEP, {})[lastActiveDate];
        if (rec && rec.sleep && rec.wake) {
          var h = calcHours(rec.sleep, rec.wake);
          tipText = lastActiveDate.slice(5) + '：' + rec.sleep + ' 入睡 → ' + rec.wake + ' 起床（' + h.toFixed(1) + 'h）';
        } else {
          tipText = lastActiveDate.slice(5) + ' 暂无记录';
        }
        render();
      };
    });
  }

  function findWorkChartCard() {
    var nodes = document.querySelectorAll('div, section');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.id === 's7-sleep-card' || (n.closest && n.closest('#s7-sleep-card'))) continue;
      if (n.children.length > 6) continue;
      var tx = (n.textContent || '');
      if (tx.indexOf('近 10 个工作日工时') >= 0 && tx.length < 240) return n;
    }
    return null;
  }

  function mount() {
    var workCard = findWorkChartCard();
    if (!workCard || !workCard.parentElement) return;
    if (card.parentElement !== workCard.parentElement || card.previousElementSibling !== workCard) {
      workCard.parentElement.insertBefore(card, workCard.nextSibling);
      render();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
  setInterval(mount, 1200);
})();
