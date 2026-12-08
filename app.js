/* 하루씩: 금주·절주 기록 앱. 모든 기록은 이 기기의 localStorage 에만 저장한다. */
(function () {
  'use strict';
  var D = window.APP_DATA;
  var KEY = 'haru.v1';
  var DAY = 86400000;

  /* ---------- 저장 ---------- */
  function blank() {
    return { v: 1, profile: null, days: {}, urges: [], audits: [], pledges: {}, celebrated: 0, settings: { theme: 'blue', guideSeen: false } };
  }
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return blank();
      var o = JSON.parse(raw);
      var b = blank();
      for (var k in b) if (o[k] === undefined || o[k] === null) { if (k !== 'profile') o[k] = b[k]; }
      if (!o.settings.theme) o.settings.theme = 'blue';
      return o;
    } catch (e) { return blank(); }
  }
  var S = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; }
    catch (e) { toast('저장 공간이 부족해 기록하지 못했어요. 사진을 지우고 다시 시도해 주세요.'); return false; }
  }

  /* ---------- 날짜 ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function today() { return ymd(new Date()); }
  function addDays(s, n) { var d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
  function diffDays(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / DAY); }
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  function prettyDate(s) { var d = parseYmd(s); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DOW[d.getDay()] + '요일'; }
  function won(n) {
    n = Math.round(n);
    if (n >= 10000) { var m = Math.floor(n / 10000); var r = Math.round((n % 10000) / 1000); return m + '만' + (r ? ' ' + r + '천' : '') + ' 원'; }
    return n.toLocaleString('ko-KR') + '원';
  }

  /* ---------- 계산 ---------- */
  function stats() {
    var p = S.profile, out = { total: 0, longest: 0, current: 0, span: 0, drankDays: 0, saved: 0, urgesWon: 0, weekDry: 0 };
    if (!p) return out;
    var t = today(), d = p.firstDate, run = 0;
    if (diffDays(d, t) < 0) d = t;
    while (diffDays(d, t) >= 0) {
      out.span++;
      var rec = S.days[d];
      if (rec && rec.drank) { run = 0; out.drankDays++; }
      else { run++; out.total++; if (run > out.longest) out.longest = run; }
      d = addDays(d, 1);
    }
    out.current = run;
    out.saved = out.total * ((p.weeklyCost || 0) / 7);
    out.urgesWon = S.urges.filter(function (u) { return u.outcome === 'won'; }).length;
    var wk = weekStart(t), x = wk;
    while (diffDays(x, t) >= 0) { if (diffDays(p.firstDate, x) >= 0 && !(S.days[x] && S.days[x].drank)) out.weekDry++; x = addDays(x, 1); }
    return out;
  }
  function weekStart(s) { var d = parseYmd(s); var back = (d.getDay() + 6) % 7; return addDays(s, -back); }
  function sinceText(ms) {
    var diff = Math.max(0, Date.now() - ms);
    var h = Math.floor((diff % DAY) / 3600000), m = Math.floor((diff % 3600000) / 60000);
    return h + '시간 ' + m + '분';
  }
  function zoneOf(score) {
    var z = D.audit.zones;
    for (var i = 0; i < z.length; i++) if (score <= z[i].max) return { i: i, z: z[i] };
    return { i: z.length - 1, z: z[z.length - 1] };
  }

  /* ---------- 화면 도구 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var ICON = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    check: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 13l2 2 4-4"/>',
    set: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    wind: '<path d="M3 8h10a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
    msg: '<path d="M4 5h16v11H9l-5 4z"/>',
    back: '<path d="M15 6l-6 6 6 6"/>',
    next: '<path d="M9 6l6 6-6 6"/>',
    alert: '<path d="M12 4 2.5 20h19zM12 10v5M12 17.5v.5"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>'
  };
  function ico(k, size) {
    size = size || 24;
    return '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + ICON[k] + '</svg>';
  }
  var app = document.getElementById('app'), tabs = document.getElementById('tabs'), toastEl = document.getElementById('toast'), modalRoot = document.getElementById('modal-root');
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 3600);
  }
  function go(h) { if (location.hash === h) render(); else location.hash = h; }
  function backBtn(href, label) { return '<a class="back" href="' + href + '">' + ico('back', 20) + (label || '뒤로') + '</a>'; }
  function photoEl(size) {
    var p = S.profile, st = size ? ' style="width:' + size + 'px;height:' + size + 'px"' : '';
    if (p && p.photo) return '<img class="photo" alt="내가 고른 사진" src="' + p.photo + '"' + st + '>';
    return '<div class="photo"' + st + '>내 사진</div>';
  }
  function helplinesHtml() {
    return '<div class="grid-2">' + D.helplines.map(function (h) {
      return '<a class="tile" href="tel:' + h.tel.replace(/-/g, '') + '"><span class="tiny muted">' + esc(h.name) + '</span><span class="row gap-4" style="font-size:17px;font-weight:700">' + ico('phone', 16) + esc(h.tel) + '</span></a>';
    }).join('') + '</div>';
  }

  /* ---------- 하단 메뉴 ---------- */
  var TABS = [['#/home', 'home', '홈'], ['#/records', 'cal', '기록'], ['#/check', 'check', '검사'], ['#/settings', 'set', '설정']];
  function drawTabs(active) {
    if (!active) { tabs.hidden = true; app.classList.remove('with-tabs'); return; }
    tabs.hidden = false; app.classList.add('with-tabs');
    tabs.innerHTML = TABS.map(function (t) {
      return '<a href="' + t[0] + '"' + (t[0] === active ? ' aria-current="page"' : '') + '>' + ico(t[1]) + t[2] + '</a>';
    }).join('');
  }

  /* ---------- 화면: 처음 설정 ---------- */
  var ob = { step: 0, mode: 'quit', firstDate: today(), reason: '', weeklyCost: '', weeklyGoal: 5 };
  function viewOnboard() {
    drawTabs(null);
    var h = '';
    if (ob.step === 0) {
      h = '<div class="stack gap-16" style="padding-top:24px">' +
        '<h1 class="h1">술 때문에 힘든 날을<br>하루씩 줄여 가요</h1>' +
        '<p class="muted">가입도 결제도 없습니다. 기록은 이 기기에만 저장되고 어디로도 전송되지 않습니다.</p>' +
        '<div class="stack gap-8 mt-8"><div class="lab h2" id="mode-l">어떤 목표로 시작할까요?</div>' +
        '<div class="stack gap-8" role="radiogroup" aria-labelledby="mode-l">' +
        '<label class="opt"><input type="radio" name="mode" value="quit"' + (ob.mode === 'quit' ? ' checked' : '') + '><span><b>끊기 (금주)</b><br><span class="small muted">술을 마시지 않은 날을 이어 갑니다</span></span></label>' +
        '<label class="opt"><input type="radio" name="mode" value="cut"' + (ob.mode === 'cut' ? ' checked' : '') + '><span><b>줄이기 (절주)</b><br><span class="small muted">일주일에 안 마시는 날을 정해 지킵니다</span></span></label>' +
        '</div></div>' +
        '<button class="btn mt-16" data-act="ob-next">다음</button>' +
        '<button class="btn plain" data-act="ob-import">전에 저장한 기록 불러오기</button></div>';
    } else if (ob.step === 1) {
      h = backBtn('#/onboard', '이전').replace('href="#/onboard"', 'href="#/onboard" data-act="ob-prev"') +
        '<div class="stack gap-24 mt-8"><h1 class="h1">조금만 더 알려 주세요</h1>' +
        '<div class="field"><label for="f-date">' + (ob.mode === 'quit' ? '마지막으로 술을 마신 다음 날 (금주 시작일)' : '절주를 시작한 날') + '</label>' +
        '<input class="input" id="f-date" type="date" max="' + today() + '" value="' + esc(ob.firstDate) + '"><div class="hint">잘 모르겠으면 오늘로 두세요. 나중에 바꿀 수 있습니다.</div></div>' +
        (ob.mode === 'cut' ? '<div class="field"><label for="f-goal">일주일에 안 마실 날</label><select class="input" id="f-goal">' +
          [1, 2, 3, 4, 5, 6, 7].map(function (n) { return '<option value="' + n + '"' + (ob.weeklyGoal === n ? ' selected' : '') + '>' + n + '일</option>'; }).join('') + '</select></div>' : '') +
        '<div class="field"><label for="f-cost">일주일에 술값으로 쓰던 돈 (선택)</label>' +
        '<input class="input" id="f-cost" type="number" inputmode="numeric" min="0" step="1000" placeholder="예: 50000" value="' + esc(ob.weeklyCost) + '"><div class="hint">아낀 돈을 계산하는 데만 씁니다.</div></div>' +
        '<button class="btn" data-act="ob-next">다음</button></div>';
    } else {
      h = backBtn('#/onboard', '이전').replace('href="#/onboard"', 'href="#/onboard" data-act="ob-prev"') +
        '<div class="stack gap-24 mt-8"><h1 class="h1">왜 시작하려고 하나요?</h1>' +
        '<p class="muted">마시고 싶은 순간에 이 글을 다시 보여 드립니다. 나에게 하는 말로 적어 보세요.</p>' +
        '<div class="field"><label for="f-reason">내가 적는 이유</label>' +
        '<textarea class="input" id="f-reason" maxlength="200" placeholder="예: 주말 아침을 맑은 정신으로 보내고 싶어서">' + esc(ob.reason) + '</textarea></div>' +
        '<button class="btn" data-act="ob-done">시작하기</button>' +
        '<p class="tiny muted">이 앱은 의료기기가 아니며 질병을 진단하거나 치료하지 않습니다. 오랫동안 많이 마셔 왔다면 갑자기 끊기 전에 진료를 받으세요.</p></div>';
    }
    app.innerHTML = h;
  }

  /* ---------- 화면: 홈 ---------- */
  var homeTimer = null, quoteShift = 0;
  function viewHome() {
    drawTabs('#/home');
    var p = S.profile, st = stats(), t = today();
    var quote = D.quotes[(Math.floor(parseYmd(t).getTime() / DAY) + quoteShift) % D.quotes.length];
    var todayRec = S.days[t], pledged = !!S.pledges[t];
    var head;
    if (p.mode === 'cut') {
      head = '<div class="muted">이번 주 안 마신 날</div><h1 class="h-display">' + st.weekDry + '일<span style="font-size:24px"> / 목표 ' + (p.weeklyGoal || 5) + '일</span></h1>' +
        '<div class="bar mt-8" role="img" aria-label="이번 주 목표 ' + (p.weeklyGoal || 5) + '일 중 ' + st.weekDry + '일"><i style="width:' + Math.min(100, Math.round(st.weekDry / (p.weeklyGoal || 5) * 100)) + '%;background:var(--acc)"></i></div>' +
        '<div class="small muted mt-4">' + (todayRec && todayRec.drank ? '오늘은 마신 날로 기록했어요' : '오늘은 아직 안 마신 날이에요') + '</div>';
    } else if (st.current === 0) {
      head = '<div class="muted">괜찮아요</div><h1 class="h-display" style="font-size:44px">오늘, 다시 시작</h1>' +
        '<div class="small muted">' + (st.total > 0 ? '지금까지의 ' + st.total + '일은 그대로 남아 있어요' : '오늘 기록한 것부터가 시작입니다') + '</div>';
    } else {
      head = '<div class="muted">술 없이 지낸 지</div><h1 class="h-display">' + st.current + '일째</h1>' +
        '<div class="small muted" id="since">' + sinceText(p.streakStartAt) + ' 더 지났어요</div>';
    }
    var next = D.milestones.filter(function (m) { return m > st.current; })[0];
    var guide = S.settings.guideSeen ? '' : '<div class="card flat mt-16"><div class="h2">이렇게 써 보세요</div><ol class="small" style="margin:8px 0 0;padding-left:20px;line-height:1.7"><li>마시고 싶을 때는 "지금 마시고 싶어요" 버튼을 누르세요. 10분 타이머와 내가 적은 이유가 나옵니다.</li><li>하루에 한 번 "오늘 기록하기"로 마셨는지 적어 주세요. 마신 날이 있어도 지금까지의 기록은 지워지지 않습니다.</li><li>"검사"에서 지금의 음주 습관을 점검해 볼 수 있습니다.</li></ol><button class="btn ghost mt-12" data-act="guide-ok">알겠어요</button></div>';
    var h = '<div class="row between"><div class="muted" style="font-weight:500">' + prettyDate(t) + '</div><span class="pill">' + (p.mode === 'cut' ? '절주 모드' : '금주 모드') + '</span></div>' +
      '<div class="stack gap-4 mt-16">' + head + '</div>' + guide +
      '<div class="grid-3 mt-16">' +
      '<div class="stat"><div class="tiny muted">총 금주일</div><div class="v">' + st.total + '일</div></div>' +
      '<div class="stat"><div class="tiny muted">최장 기록</div><div class="v">' + st.longest + '일</div></div>' +
      '<div class="stat"><div class="tiny muted">' + (p.weeklyCost ? '아낀 돈' : '넘긴 순간') + '</div><div class="v" style="font-size:' + (p.weeklyCost ? '17' : '20') + 'px">' + (p.weeklyCost ? won(st.saved) : st.urgesWon + '번') + '</div></div>' +
      '</div>' +
      '<div class="card row gap-16 mt-12" style="align-items:center">' + photoEl() +
      '<div class="stack gap-4"><div class="label">내가 적은 이유</div><div style="font-size:15px">' + (p.reason ? esc(p.reason) : '<a href="#/settings">이유를 적어 두면 힘든 순간에 보여 드려요</a>') + '</div></div></div>' +
      '<div class="card soft mt-12"><div class="row between"><div class="label">오늘의 한마디</div><button class="back" style="min-height:44px;font-size:13px;padding:0 4px" data-act="quote-next">다른 말 보기</button></div><div class="mt-4" style="font-family:var(--head);font-size:16px">' + esc(quote) + '</div></div>' +
      '<div class="stack gap-8 mt-16">' +
      '<a class="btn lift" href="#/urge">지금 마시고 싶어요</a>' +
      (pledged ? '' : '<button class="btn ghost" data-act="pledge">오늘 하루 다짐하기</button>') +
      '<a class="btn ghost" href="#/log">' + (todayRec ? '오늘 기록 고치기' : '오늘 기록하기') + '</a>' +
      '</div>' +
      (pledged ? '<p class="small muted center mt-12">' + ico('ok', 16) + ' 오늘의 다짐을 했어요</p>' : '') +
      (p.mode !== 'cut' && next ? '<p class="small muted center mt-12">다음 이정표 ' + next + '일까지 ' + (next - st.current) + '일 남았어요</p>' : '') +
      '<button class="btn plain mt-8" data-act="quotes-all">응원의 말 모두 보기</button>';
    app.innerHTML = h;
    var reached = D.milestones.filter(function (m) { return m <= st.current; }), top = reached[reached.length - 1] || 0;
    if (p.mode !== 'cut' && top > (S.celebrated || 0)) {
      S.celebrated = top; save();
      setTimeout(function () {
        if (location.hash !== '#/home') return;
        openSheet('<div class="center"><div style="color:var(--acc);display:inline-block">' + ico('ok', 56) + '</div><h2 class="h1 mt-8">' + top + '일을 해냈어요</h2><p class="muted mt-8">쉬운 날만 있었던 것은 아니었을 거예요. 여기까지 온 것은 온전히 당신이 한 일입니다.</p></div><button class="btn mt-24" data-act="close-sheet">고마워요</button>');
      }, 400);
    }
    clearInterval(homeTimer);
    homeTimer = setInterval(function () {
      var el = document.getElementById('since');
      if (!el) { clearInterval(homeTimer); return; }
      el.textContent = sinceText(S.profile.streakStartAt) + ' 더 지났어요';
    }, 30000);
  }

  /* ---------- 화면: 기록하기 ---------- */
  function viewLog(date) {
    drawTabs(null);
    var p = S.profile, t = today();
    if (!date || diffDays(date, t) < 0) date = t;
    if (diffDays(p.firstDate, date) < 0) date = p.firstDate;
    var r = S.days[date] || {};
    var drank = r.drank === true;
    var h = backBtn('#/home', '홈으로') +
      '<form id="log-form" class="stack gap-24 mt-8" novalidate>' +
      '<h1 class="h1">' + (date === t ? '오늘' : prettyDate(date)) + ' 기록</h1>' +
      '<div class="field"><label for="l-date">날짜</label><input class="input" id="l-date" name="date" type="date" min="' + p.firstDate + '" max="' + t + '" value="' + date + '"></div>' +
      '<div class="field"><div class="lab" id="l-drank">이날 술을 마셨나요?</div><div class="stack gap-8" role="radiogroup" aria-labelledby="l-drank">' +
      '<label class="opt"><input type="radio" name="drank" value="no"' + (drank ? '' : ' checked') + '>마시지 않았어요</label>' +
      '<label class="opt"><input type="radio" name="drank" value="yes"' + (drank ? ' checked' : '') + '>마셨어요</label></div></div>' +
      '<div id="drank-more" class="stack gap-24"' + (drank ? '' : ' hidden') + '>' +
      '<div class="grid-2"><div class="field"><label for="l-type">종류</label><select class="input" id="l-type" name="type">' +
      D.drinkTypes.map(function (x) { return '<option' + (r.type === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="l-amt">양 (잔)</label><input class="input" id="l-amt" name="amount" type="number" inputmode="decimal" min="0" max="99" step="0.5" value="' + esc(r.amount != null ? r.amount : '') + '"></div></div>' +
      '<div class="field"><div class="lab" id="l-trig">어떤 상황이었나요?</div><div class="chips" role="radiogroup" aria-labelledby="l-trig">' +
      D.triggers.map(function (x) { return '<label class="chip"><input type="radio" name="trigger" value="' + esc(x) + '"' + (r.trigger === x ? ' checked' : '') + '><span>' + esc(x) + '</span></label>'; }).join('') + '</div></div>' +
      '</div>' +
      '<div class="field"><div class="lab" id="l-mood">오늘 기분</div><div class="chips" role="radiogroup" aria-labelledby="l-mood">' +
      D.moods.map(function (x, i) { return '<label class="chip"><input type="radio" name="mood" value="' + (i + 1) + '"' + (r.mood === i + 1 ? ' checked' : '') + '><span>' + esc(x) + '</span></label>'; }).join('') + '</div></div>' +
      '<div class="field"><label for="l-note">메모 (선택)</label><textarea class="input" id="l-note" name="note" maxlength="500" placeholder="오늘 어땠는지 한 줄만 적어도 좋아요">' + esc(r.note || '') + '</textarea></div>' +
      '<button class="btn" type="submit">저장</button>' +
      (S.days[date] ? '<button class="btn plain" type="button" data-act="log-del" data-date="' + date + '">이 날 기록 지우기</button>' : '') +
      '</form>';
    app.innerHTML = h;
  }
  function saveLog(form) {
    var f = new FormData(form), date = f.get('date') || today(), drank = f.get('drank') === 'yes';
    var p = S.profile, t = today();
    if (diffDays(date, t) < 0 || diffDays(p.firstDate, date) < 0) { toast('날짜를 다시 확인해 주세요.'); return; }
    var rec = { drank: drank, mood: f.get('mood') ? +f.get('mood') : null, note: String(f.get('note') || '').slice(0, 500) };
    if (drank) {
      rec.type = f.get('type'); rec.trigger = f.get('trigger') || null;
      var a = parseFloat(f.get('amount')); rec.amount = isNaN(a) ? null : Math.max(0, Math.min(99, a));
      var at = date === t ? Date.now() : parseYmd(addDays(date, 1)).getTime();
      if (at > p.streakStartAt) p.streakStartAt = at;
      S.celebrated = 0;
    }
    S.days[date] = rec;
    if (!drank) recomputeStreakStart();
    if (!save()) return;
    var st = stats();
    toast(drank ? '기록해 주셔서 고마워요. 총 금주일 ' + st.total + '일은 그대로 남아 있어요.' : '기록했어요. 오늘도 잘 해냈습니다.');
    go('#/home');
  }
  function recomputeStreakStart() {
    var p = S.profile, last = null;
    Object.keys(S.days).forEach(function (d) { if (S.days[d].drank && (!last || d > last)) last = d; });
    var base = parseYmd(p.firstDate).getTime();
    if (last) { var t = parseYmd(addDays(last, 1)).getTime(); if (last === today()) t = Math.min(Date.now(), Math.max(p.streakStartAt, parseYmd(last).getTime())); base = Math.max(base, t); }
    p.streakStartAt = Math.min(base, Date.now());
  }

  /* ---------- 화면: 기록(달력·통계) ---------- */
  var calMonth = null;
  function viewRecords() {
    drawTabs('#/records');
    var p = S.profile, t = today(), st = stats();
    if (!calMonth) calMonth = t.slice(0, 7);
    var y = +calMonth.slice(0, 4), m = +calMonth.slice(5, 7);
    var first = new Date(y, m - 1, 1), daysIn = new Date(y, m, 0).getDate(), lead = first.getDay();
    var cells = DOW.map(function (d) { return '<div class="dow">' + d + '</div>'; }).join('');
    for (var i = 0; i < lead; i++) cells += '<div></div>';
    for (var d = 1; d <= daysIn; d++) {
      var s = y + '-' + pad(m) + '-' + pad(d), rec = S.days[s];
      var inRange = diffDays(p.firstDate, s) >= 0 && diffDays(s, t) >= 0;
      var cls = '', mk = '', lab = m + '월 ' + d + '일';
      if (inRange) {
        if (rec && rec.drank) { cls = 'drank'; mk = '×'; lab += ', 마신 날'; }
        else { cls = 'sober'; mk = '✓'; lab += ', 안 마신 날'; }
      }
      if (s === t) cls += ' today';
      cells += '<button type="button" class="' + cls + '" data-act="cal-day" data-date="' + s + '"' + (inRange ? '' : ' disabled') + ' aria-label="' + lab + '"><span>' + d + '</span><span class="mk" aria-hidden="true">' + mk + '</span></button>';
    }
    var canNext = calMonth < t.slice(0, 7), canPrev = calMonth > p.firstDate.slice(0, 7);
    /* 주간 막대: 최근 8주 */
    var wk = weekStart(t), weeks = [];
    for (var w = 7; w >= 0; w--) {
      var ws = addDays(wk, -7 * w), dry = 0, counted = 0;
      for (var k = 0; k < 7; k++) { var x = addDays(ws, k); if (diffDays(p.firstDate, x) >= 0 && diffDays(x, t) >= 0) { counted++; if (!(S.days[x] && S.days[x].drank)) dry++; } }
      weeks.push({ label: (parseYmd(ws).getMonth() + 1) + '/' + parseYmd(ws).getDate(), dry: dry, counted: counted });
    }
    var bars = weeks.map(function (v) {
      return '<div class="w"><span>' + (v.counted ? v.dry : '') + '</span><b style="height:' + (v.counted ? Math.round(v.dry / 7 * 80) : 0) + 'px' + (v.counted ? '' : ';visibility:hidden') + '"></b>' + v.label + '</div>';
    }).join('');
    /* 상황별 */
    var trig = {};
    Object.keys(S.days).forEach(function (k2) { var r = S.days[k2]; if (r.drank && r.trigger) trig[r.trigger] = (trig[r.trigger] || 0) + 1; });
    var trigList = Object.keys(trig).sort(function (a, b) { return trig[b] - trig[a]; });
    var best = Math.max(st.longest, st.current);
    var slots = [['새벽 (0~6시)', 0], ['아침 (6~12시)', 0], ['낮 (12~18시)', 0], ['저녁·밤 (18~24시)', 0]];
    S.urges.forEach(function (u) { slots[Math.floor(new Date(u.at).getHours() / 6)][1]++; });
    var notes = Object.keys(S.days).filter(function (k4) { return S.days[k4].note; }).sort().reverse().slice(0, 10);
    var h = '<h1 class="h1">기록</h1>' +
      '<div class="card mt-16"><div class="row between"><button class="back" data-act="cal-prev"' + (canPrev ? '' : ' disabled style="opacity:.3"') + ' aria-label="이전 달">' + ico('back', 20) + '</button>' +
      '<div class="h2" aria-live="polite">' + y + '년 ' + m + '월</div>' +
      '<button class="back" data-act="cal-next"' + (canNext ? '' : ' disabled style="opacity:.3"') + ' aria-label="다음 달">' + ico('next', 20) + '</button></div>' +
      '<div class="cal mt-8">' + cells + '</div>' +
      '<div class="legend mt-12"><span><i style="background:var(--acc-soft)"></i>✓ 안 마신 날</span><span><i style="background:var(--warn-soft);border:1.5px solid var(--warn-border)"></i>× 마신 날</span></div>' +
      '<p class="tiny muted mt-8">날짜를 누르면 그날 기록을 고칠 수 있어요. 기록하지 않은 날은 안 마신 날로 셉니다.</p></div>' +
      '<div class="grid-2 mt-12">' +
      '<div class="stat"><div class="tiny muted">총 금주일</div><div class="v">' + st.total + '일</div></div>' +
      '<div class="stat"><div class="tiny muted">최장 기록</div><div class="v">' + st.longest + '일</div></div>' +
      '<div class="stat"><div class="tiny muted">넘긴 순간</div><div class="v">' + st.urgesWon + '번</div></div>' +
      '<div class="stat"><div class="tiny muted">아낀 돈</div><div class="v">' + (p.weeklyCost ? won(st.saved) : '미입력') + '</div></div></div>' +
      '<div class="card mt-12"><div class="h2">주별 안 마신 날</div><div class="weeks mt-12" role="img" aria-label="최근 8주 동안 주별로 안 마신 날 수: ' + weeks.map(function (v) { return v.label + ' ' + v.dry + '일'; }).join(', ') + '">' + bars + '</div></div>' +
      '<div class="card mt-12"><div class="h2">이정표</div><div class="miles mt-12">' +
      D.milestones.map(function (ms) { return '<div class="mile' + (best >= ms ? ' got' : '') + '">' + (best >= ms ? '✓ ' : '') + ms + '일</div>'; }).join('') + '</div></div>' +
      '<div class="card mt-12"><div class="h2">마신 날의 상황</div>' +
      (trigList.length ? '<div class="mt-8">' + trigList.map(function (k3) { return '<div class="kv"><span>' + esc(k3) + '</span><b>' + trig[k3] + '번</b></div>'; }).join('') + '</div><p class="tiny muted mt-8">자주 나오는 상황을 알면 미리 대비할 수 있어요.</p>'
        : '<p class="small muted mt-8">마신 날을 기록하면 어떤 상황에서 마시게 되는지 여기에 모아 보여 드려요.</p>') + '</div>' +
      '<div class="card mt-12"><div class="h2">마시고 싶었던 시간대</div>' +
      (S.urges.length ? '<div class="mt-8">' + slots.map(function (sl) { return '<div class="kv"><span>' + sl[0] + '</span><b>' + sl[1] + '번</b></div>'; }).join('') + '</div><p class="tiny muted mt-8">"지금 마시고 싶어요"를 누른 시각을 모은 것입니다. 자주 오는 시간대에 다른 일정을 넣어 보세요.</p>'
        : '<p class="small muted mt-8">"지금 마시고 싶어요"를 누를 때마다 시간대를 모아 보여 드려요.</p>') + '</div>' +
      '<div class="card mt-12"><div class="h2">내 메모</div>' +
      (notes.length ? '<div class="stack gap-8 mt-8">' + notes.map(function (k5) { var r5 = S.days[k5]; return '<a href="#/log?d=' + k5 + '" style="text-decoration:none;color:inherit;display:block;padding:12px 14px;border-radius:14px;background:var(--bg)"><div class="tiny muted">' + prettyDate(k5) + (r5.mood ? ' · 기분 ' + esc(D.moods[r5.mood - 1]) : '') + (r5.drank ? ' · 마신 날' : '') + '</div><div class="small mt-4">' + esc(r5.note) + '</div></a>'; }).join('') + '</div>'
        : '<p class="small muted mt-8">기록할 때 메모를 남기면 여기에 모입니다.</p>') + '</div>';
    app.innerHTML = h;
  }

  /* ---------- 화면: 지금 마시고 싶어요 ---------- */
  var urge = { end: 0, timer: null, breathTimer: null, done: false };
  var URGE_MS = 10 * 60 * 1000;
  function viewUrge() {
    drawTabs(null);
    var p = S.profile, st = stats();
    if (!urge.end || urge.done) { urge.end = Date.now() + URGE_MS; urge.done = false; }
    var h = '<div class="urge">' + backBtn('#/home', '홈으로') +
      '<h1 class="h1 mt-8">10분만 같이 기다려요</h1>' +
      '<p class="muted mt-8">마시고 싶은 마음은 시간이 지나면 약해집니다. 결정은 타이머가 끝난 뒤에 해도 늦지 않아요.</p>' +
      '<div class="ring" id="ring" role="timer" aria-live="off"><div class="t" id="ring-t">10:00</div><div class="small muted" id="ring-l">남은 시간</div></div>' +
      '<div class="card row gap-16 mt-24" style="align-items:center">' + photoEl(56) +
      '<div class="stack gap-4"><div class="label" style="color:var(--acc)">' + (p.reason && st.current > 1 ? st.current + '일 전의 ' : '') + '내가 적은 이유</div><div style="font-size:15px">' + (p.reason ? esc(p.reason) : '설정에서 이유를 적어 두면 여기에 보여 드려요') + '</div></div></div>' +
      '<div class="grid-3 mt-12">' +
      '<button class="tile" data-act="breath">' + ico('wind') + '숨 고르기</button>' +
      (p.contactTel ? '<a class="tile" href="tel:' + esc(p.contactTel.replace(/[^0-9+]/g, '')) + '">' + ico('phone') + esc(p.contactName || '전화하기') + '</a>'
        : '<button class="tile" data-act="need-contact">' + ico('phone') + '전화하기</button>') +
      '<button class="tile" data-act="refusals">' + ico('msg') + '거절하는 말</button></div>' +
      '<div style="flex:1;min-height:24px"></div>' +
      '<button class="btn acc" data-act="urge-won">넘겼어요</button>' +
      '<button class="btn plain mt-4" data-act="urge-lost">결국 마셨어요 (기록은 사라지지 않아요)</button>' +
      '</div>';
    app.innerHTML = h;
    clearInterval(urge.timer);
    tickUrge();
    urge.timer = setInterval(tickUrge, 1000);
  }
  function tickUrge() {
    var t = document.getElementById('ring-t'), ring = document.getElementById('ring');
    if (!t) { clearInterval(urge.timer); return; }
    var left = Math.max(0, urge.end - Date.now()), sec = Math.ceil(left / 1000);
    t.textContent = pad(Math.floor(sec / 60)) + ':' + pad(sec % 60);
    ring.style.setProperty('--p', Math.round((1 - left / URGE_MS) * 100) + '%');
    if (left <= 0 && !urge.done) {
      urge.done = true; clearInterval(urge.timer);
      document.getElementById('ring-l').textContent = '10분이 지났어요';
      toast('10분을 버텼어요. 지금은 마음이 어떤가요?');
    }
  }
  function openBreath() {
    var steps = [['들이마셔요', 4000, 'in'], ['잠시 멈춰요', 4000, 'in'], ['천천히 내쉬어요', 6000, 'out']], i = 0, rounds = 0;
    openSheet('<h2 class="h1">숨 고르기</h2><p class="muted mt-8">원이 커질 때 들이마시고, 작아질 때 내쉬세요. 다섯 번 반복합니다.</p>' +
      '<div class="breath" id="breath" aria-live="polite">준비</div>' +
      '<p class="center muted small" id="breath-n">1 / 5</p><button class="btn ghost mt-16" data-act="close-sheet">그만하기</button>');
    function step() {
      var el = document.getElementById('breath'); if (!el) return;
      var s = steps[i];
      el.textContent = s[0]; el.className = 'breath ' + s[2];
      urge.breathTimer = setTimeout(function () {
        i++; if (i >= steps.length) { i = 0; rounds++; var n = document.getElementById('breath-n'); if (n) n.textContent = Math.min(rounds + 1, 5) + ' / 5'; }
        if (rounds >= 5) { var e2 = document.getElementById('breath'); if (e2) { e2.textContent = '잘했어요'; e2.className = 'breath'; } return; }
        step();
      }, s[1]);
    }
    setTimeout(step, 600);
  }

  /* ---------- 화면: 검사 ---------- */
  var quiz = { i: -1, ans: [] };
  function viewCheck() {
    var A = D.audit;
    if (quiz.i < 0) {
      drawTabs('#/check');
      var last = S.audits[S.audits.length - 1];
      app.innerHTML = '<h1 class="h1">음주 위험도 검사</h1>' +
        '<p class="muted mt-8">10개 질문에 답하면 지금의 음주 습관이 어느 정도 위험한지 점검할 수 있습니다. 2분쯤 걸립니다.</p>' +
        '<div class="card flat mt-16"><p class="small">' + esc(A.intro) + '</p></div>' +
        '<button class="btn mt-16" data-act="quiz-start">검사 시작</button>' +
        (last ? '<div class="card mt-24"><div class="h2">지난 검사</div><div class="mt-8">' + S.audits.slice().reverse().slice(0, 6).map(function (a) {
          return '<div class="kv"><span>' + esc(a.date) + '</span><b>' + a.score + '점 · ' + esc(zoneOf(a.score).z.label) + '</b></div>';
        }).join('') + '</div><a class="btn ghost mt-12" href="#/result">최근 결과 다시 보기</a></div>' : '') +
        '<p class="tiny muted mt-16">이 검사는 진단이 아니라 스스로 점검해 보는 선별 검사입니다. 답변은 이 기기에만 저장됩니다.</p>';
      return;
    }
    drawTabs(null);
    var q = A.questions[quiz.i], opts = typeof q.a === 'string' ? A[q.a] : q.a, cur = quiz.ans[quiz.i];
    app.innerHTML = '<button class="back" data-act="quiz-back">' + ico('back', 20) + (quiz.i === 0 ? '그만두기' : '이전 질문') + '</button>' +
      '<div class="row between small muted mt-8"><span>음주 위험도 검사</span><b style="color:var(--ink)">10문항 중 ' + (quiz.i + 1) + '번</b></div>' +
      '<div class="bar mt-8" role="img" aria-label="진행률 ' + (quiz.i + 1) * 10 + '퍼센트"><i style="width:' + (quiz.i + 1) * 10 + '%"></i></div>' +
      '<form id="quiz-form" class="stack mt-32"><h1 class="h1" id="q-title">' + esc(q.q) + '</h1>' +
      '<p class="small muted mt-8">지난 1년을 떠올려 가장 가까운 것을 골라 주세요.</p>' +
      '<div class="stack gap-8 mt-24" role="radiogroup" aria-labelledby="q-title">' + opts.map(function (o, k) {
        return '<label class="opt"><input type="radio" name="a" value="' + k + '"' + (cur === k ? ' checked' : '') + '>' + esc(o[0]) + '</label>';
      }).join('') + '</div>' +
      '<button class="btn mt-24" type="submit">' + (quiz.i === A.questions.length - 1 ? '결과 보기' : '다음') + '</button></form>';
  }
  function quizNext(form) {
    var A = D.audit, v = new FormData(form).get('a');
    if (v === null) { toast('하나를 골라 주세요.'); return; }
    quiz.ans[quiz.i] = +v;
    if (quiz.i < A.questions.length - 1) { quiz.i++; viewCheck(); app.focus(); window.scrollTo(0, 0); return; }
    var score = 0;
    A.questions.forEach(function (q, i) { var opts = typeof q.a === 'string' ? A[q.a] : q.a; score += opts[quiz.ans[i]][1]; });
    S.audits.push({ date: today(), score: score, answers: quiz.ans.slice() });
    save(); quiz.i = -1; quiz.ans = [];
    go('#/result');
  }
  function viewResult() {
    drawTabs(null);
    var a = S.audits[S.audits.length - 1];
    if (!a) { go('#/check'); return; }
    var zz = zoneOf(a.score), z = zz.z;
    var color = z.tone === 'ok' ? 'var(--acc)' : (z.tone === 'alert' ? 'var(--alert)' : 'var(--warn)');
    var segs = D.audit.zones.map(function (x, i) { return '<i class="' + (i === zz.i ? 'on ' + z.tone : '') + '"></i>'; }).join('');
    var labs = ['낮음', '위험 음주', '해로운 음주', '의존 가능성'].map(function (x, i) { return '<div class="' + (i === zz.i ? 'on' : '') + '">' + (i === zz.i ? '▲ ' : '') + x + '</div>'; }).join('');
    var care = zz.i >= 2;
    app.innerHTML = backBtn('#/check', '검사로') +
      '<div class="small muted mt-8">검사 결과 · ' + esc(a.date) + '</div>' +
      '<div class="row gap-8 mt-4" style="align-items:baseline"><h1 class="h-display" style="font-size:56px">' + a.score + '점</h1><span class="muted">/ 40점</span></div>' +
      '<div class="row gap-8 mt-8" style="font-size:20px;font-weight:700;color:' + color + '">' + ico(z.tone === 'ok' ? 'ok' : 'alert') + esc(z.label) + '</div>' +
      '<div class="zones mt-16">' + segs + '</div><div class="zone-labels mt-8">' + labs + '</div>' +
      '<p class="mt-16" style="font-size:15px;line-height:1.6">' + esc(z.text) + '</p>' +
      '<div class="notice mt-16' + (care ? ' alert' : '') + '"><div class="t">혼자 갑자기 끊기 전에</div><p class="mt-4" style="font-size:14px;line-height:1.6">오랫동안 많이 마셔 왔다면 갑자기 끊을 때 몸에 무리가 올 수 있습니다. 손 떨림, 식은땀, 불면, 심한 불안이 있으면 끊기 전에 진료를 먼저 받으세요.</p></div>' +
      '<div class="mt-12">' + helplinesHtml() + '</div>' +
      '<a class="btn mt-24" href="#/home">홈으로</a>' +
      '<p class="tiny muted mt-12">이 결과는 진단이 아닙니다. 구간은 세계보건기구 안내서의 일반 기준을 따랐으며 사람마다 다를 수 있습니다. 이 앱은 의료기기가 아니며 질병을 진단하거나 치료하지 않습니다.</p>';
  }

  /* ---------- 화면: 설정 ---------- */
  function viewSettings() {
    drawTabs('#/settings');
    var p = S.profile, th = S.settings.theme;
    function sw(v, name, color) { return '<label class="swatch"><input type="radio" name="theme" value="' + v + '"' + (th === v ? ' checked' : '') + '><span><i style="background:' + color + '"></i>' + name + '</span></label>'; }
    app.innerHTML = '<h1 class="h1">설정</h1>' +
      '<form id="set-form" class="stack gap-24 mt-16" novalidate>' +
      '<div class="card stack gap-16"><div class="h2">내 목표</div>' +
      '<div class="field"><div class="lab" id="s-mode">목표</div><div class="chips" role="radiogroup" aria-labelledby="s-mode">' +
      '<label class="chip"><input type="radio" name="mode" value="quit"' + (p.mode === 'quit' ? ' checked' : '') + '><span>끊기 (금주)</span></label>' +
      '<label class="chip"><input type="radio" name="mode" value="cut"' + (p.mode === 'cut' ? ' checked' : '') + '><span>줄이기 (절주)</span></label></div></div>' +
      '<div class="field"><label for="s-goal">일주일에 안 마실 날 (절주 목표)</label><select class="input" id="s-goal" name="weeklyGoal">' +
      [1, 2, 3, 4, 5, 6, 7].map(function (n) { return '<option value="' + n + '"' + ((p.weeklyGoal || 5) === n ? ' selected' : '') + '>' + n + '일</option>'; }).join('') + '</select></div>' +
      '<div class="field"><label for="s-date">시작일</label><input class="input" id="s-date" name="firstDate" type="date" max="' + today() + '" value="' + p.firstDate + '"><div class="hint">시작일보다 앞선 기록은 계산에서 빠집니다.</div></div>' +
      '<div class="field"><label for="s-cost">일주일에 술값으로 쓰던 돈</label><input class="input" id="s-cost" name="weeklyCost" type="number" inputmode="numeric" min="0" step="1000" value="' + esc(p.weeklyCost || '') + '"></div></div>' +
      '<div class="card stack gap-16"><div class="h2">힘든 순간에 볼 것</div>' +
      '<div class="field"><label for="s-reason">내가 적은 이유</label><textarea class="input" id="s-reason" name="reason" maxlength="200">' + esc(p.reason || '') + '</textarea></div>' +
      '<div class="field"><div class="lab">사진</div><div class="row gap-16">' + photoEl() +
      '<div class="stack gap-8" style="flex:1"><label class="btn ghost" for="s-photo" style="cursor:pointer">사진 고르기</label><input id="s-photo" type="file" accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px">' +
      (p.photo ? '<button type="button" class="btn plain" data-act="photo-del">사진 지우기</button>' : '') + '</div></div><div class="hint">가족, 반려동물, 가고 싶은 곳처럼 나를 붙잡아 줄 사진을 고르세요. 술이 나온 사진은 피하세요.</div></div>' +
      '<div class="field"><label for="s-cname">전화할 사람 이름</label><input class="input" id="s-cname" name="contactName" maxlength="20" value="' + esc(p.contactName || '') + '" autocomplete="off"></div>' +
      '<div class="field"><label for="s-ctel">전화번호</label><input class="input" id="s-ctel" name="contactTel" type="tel" inputmode="tel" maxlength="20" value="' + esc(p.contactTel || '') + '" autocomplete="off"><div class="hint">"지금 마시고 싶어요" 화면에서 바로 걸 수 있습니다.</div></div></div>' +
      '<div class="card stack gap-12"><div class="h2">화면 색</div><div class="swatches" role="radiogroup" aria-label="화면 색">' +
      sw('blue', '파랑', '#1D5FA8') + sw('teal', '청록', '#0F766E') + sw('warm', '갈색', '#8A4B1E') + '</div></div>' +
      '<button class="btn" type="submit">저장</button></form>' +
      '<div class="card stack gap-12 mt-24"><div class="h2">도움 받을 곳</div>' + helplinesHtml() +
      '<p class="tiny muted">위급한 상황이면 119에 연락하세요.</p></div>' +
      (isNative() ? '' : '<div class="card stack gap-8 mt-12"><div class="h2">홈 화면에 추가하기</div><p class="small muted">아이폰: Safari 아래쪽의 공유 버튼을 누르고 "홈 화면에 추가"를 고르세요. 안드로이드: 브라우저 메뉴에서 "홈 화면에 추가" 또는 "앱 설치"를 누르세요. 일반 앱처럼 아이콘으로 열 수 있고, 인터넷이 없어도 동작합니다.</p></div>') +
      '<div class="card stack gap-12 mt-12"><div class="h2">내 기록 보관</div>' +
      '<p class="small muted">기록은 이 기기에만 있습니다. 휴대폰을 바꾸거나 앱 데이터를 지우기 전에 파일로 내보내 두세요.</p>' +
      '<button class="btn ghost" data-act="export">기록 내보내기</button>' +
      '<label class="btn ghost" for="imp-file" style="cursor:pointer">기록 불러오기</label><input id="imp-file" type="file" accept="application/json,.json" style="position:absolute;opacity:0;width:1px;height:1px">' +
      '<button class="btn danger" data-act="wipe">모든 기록 지우기</button></div>' +
      '<p class="tiny muted mt-16">' + esc(D.appName) + ' ' + esc(D.version) + ' · 이 앱은 의료기기가 아니며 질병을 진단하거나 치료하지 않습니다. 응원의 말은 앱에서 준비한 문구이며 실제 사용자 후기가 아닙니다.</p>';
  }
  function saveSettings(form) {
    var f = new FormData(form), p = S.profile, oldFirst = p.firstDate;
    p.mode = f.get('mode') === 'cut' ? 'cut' : 'quit';
    p.weeklyGoal = +f.get('weeklyGoal') || 5;
    var fd = f.get('firstDate');
    if (fd && diffDays(fd, today()) >= 0) p.firstDate = fd;
    var c = parseInt(f.get('weeklyCost'), 10); p.weeklyCost = isNaN(c) || c < 0 ? 0 : c;
    p.reason = String(f.get('reason') || '').slice(0, 200);
    p.contactName = String(f.get('contactName') || '').slice(0, 20);
    p.contactTel = String(f.get('contactTel') || '').replace(/[^0-9+\-]/g, '').slice(0, 20);
    S.settings.theme = f.get('theme') || 'blue';
    if (p.firstDate !== oldFirst) recomputeStreakStart();
    applyTheme();
    if (save()) { toast('저장했어요.'); viewSettings(); }
  }
  function applyTheme() {
    var th = S.settings.theme;
    if (th && th !== 'blue') document.documentElement.setAttribute('data-theme', th); else document.documentElement.removeAttribute('data-theme');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', th === 'teal' ? '#F2FAF9' : th === 'warm' ? '#FBF7F2' : '#F3F8FC');
  }
  function readPhoto(file) {
    if (!file || !/^image\//.test(file.type)) return;
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 360, sc = Math.min(1, max / Math.max(img.width, img.height));
        var cv = document.createElement('canvas'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        S.profile.photo = cv.toDataURL('image/jpeg', 0.72);
        if (save()) { toast('사진을 저장했어요.'); viewSettings(); }
      };
      img.onerror = function () { toast('이 사진은 읽을 수 없어요.'); };
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  }
  function isNative() { var c = window.Capacitor; return !!(c && c.isNativePlatform && c.isNativePlatform()); }
  function exportData() {
    if (isNative()) {
      /* 안드로이드 앱: 파일로 저장한 뒤 공유 창을 띄워 드라이브나 파일 앱에 보관하게 한다 */
      var P = window.Capacitor.Plugins, name = 'haru-backup-' + today() + '.json';
      if (!P || !P.Filesystem || !P.Share) { toast('이 기기에서는 내보내기를 쓸 수 없어요.'); return; }
      P.Filesystem.writeFile({ path: name, data: JSON.stringify(S, null, 2), directory: 'CACHE', encoding: 'utf8' })
        .then(function (r) { return P.Share.share({ title: '하루씩 기록', text: '하루씩 기록 파일', url: r.uri, dialogTitle: '기록 파일 보관할 곳 고르기' }); })
        .then(function () { toast('기록 파일을 보냈어요.'); })
        .catch(function (e) { if (!e || !/cancel/i.test(String(e.message || e))) toast('내보내지 못했어요. 다시 시도해 주세요.'); });
      return;
    }
    var blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'haru-backup-' + today() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast('기록 파일을 내려받았어요.');
  }
  function importData(file) {
    if (!file) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var o = JSON.parse(rd.result);
        if (!o || o.v !== 1 || !o.profile || typeof o.profile.firstDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.profile.firstDate) || typeof o.days !== 'object') throw new Error('bad');
        var b = blank();
        b.profile = {
          mode: o.profile.mode === 'cut' ? 'cut' : 'quit', firstDate: o.profile.firstDate,
          streakStartAt: +o.profile.streakStartAt || parseYmd(o.profile.firstDate).getTime(),
          reason: String(o.profile.reason || '').slice(0, 200), weeklyCost: +o.profile.weeklyCost || 0, weeklyGoal: +o.profile.weeklyGoal || 5,
          contactName: String(o.profile.contactName || '').slice(0, 20), contactTel: String(o.profile.contactTel || '').replace(/[^0-9+\-]/g, '').slice(0, 20),
          photo: /^data:image\/(jpeg|png);base64,/.test(o.profile.photo || '') ? o.profile.photo : null
        };
        Object.keys(o.days).forEach(function (k) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return; var r = o.days[k] || {};
          b.days[k] = { drank: r.drank === true, mood: +r.mood || null, note: String(r.note || '').slice(0, 500), type: r.type ? String(r.type).slice(0, 10) : undefined, trigger: r.trigger ? String(r.trigger).slice(0, 20) : null, amount: r.amount != null && !isNaN(+r.amount) ? +r.amount : null };
        });
        (o.urges || []).forEach(function (u) { if (u && +u.at) b.urges.push({ at: +u.at, outcome: u.outcome === 'won' ? 'won' : 'lost' }); });
        (o.audits || []).forEach(function (a) { if (a && /^\d{4}-\d{2}-\d{2}$/.test(a.date) && +a.score >= 0 && +a.score <= 40) b.audits.push({ date: a.date, score: +a.score, answers: Array.isArray(a.answers) ? a.answers.map(Number) : [] }); });
        Object.keys(o.pledges || {}).forEach(function (k) { if (/^\d{4}-\d{2}-\d{2}$/.test(k)) b.pledges[k] = true; });
        b.settings.theme = ['blue', 'teal', 'warm'].indexOf((o.settings || {}).theme) >= 0 ? o.settings.theme : 'blue';
        b.settings.guideSeen = true; S = b; recomputeStreakStart(); S.celebrated = D.milestones.filter(function (m) { return m <= stats().current; }).pop() || 0; save(); applyTheme(); toast('기록을 불러왔어요.'); go('#/home');
      } catch (e) { toast('이 파일은 불러올 수 없어요. 이 앱에서 내보낸 파일인지 확인해 주세요.'); }
    };
    rd.readAsText(file);
  }

  /* ---------- 모달 ---------- */
  var lastFocus = null;
  function openSheet(html) {
    lastFocus = document.activeElement;
    modalRoot.innerHTML = '<div class="scrim" data-act="scrim"><div class="sheet" role="dialog" aria-modal="true" tabindex="-1">' + html + '</div></div>';
    var sh = modalRoot.querySelector('.sheet'); if (sh) sh.focus();
  }
  function closeSheet() {
    clearTimeout(urge.breathTimer);
    modalRoot.innerHTML = '';
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) { }
  }

  /* ---------- 라우터 ---------- */
  function render() {
    clearInterval(homeTimer); clearInterval(urge.timer); closeSheet();
    var h = location.hash || '#/home', parts = h.split('?'), path = parts[0], q = parts[1] || '';
    if (!S.profile) { viewOnboard(); return; }
    if (path !== '#/check') { quiz.i = -1; quiz.ans = []; }
    if (path === '#/home') viewHome();
    else if (path === '#/log') { var m = q.match(/d=(\d{4}-\d{2}-\d{2})/); viewLog(m ? m[1] : null); }
    else if (path === '#/records') viewRecords();
    else if (path === '#/urge') viewUrge();
    else if (path === '#/check') viewCheck();
    else if (path === '#/result') viewResult();
    else if (path === '#/settings') viewSettings();
    else { location.hash = '#/home'; return; }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);

  /* ---------- 이벤트 ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'scrim') { if (e.target === el) closeSheet(); return; }
    if (el.tagName === 'A') e.preventDefault();
    if (act === 'ob-next') {
      if (ob.step === 0) { var mm = document.querySelector('input[name="mode"]:checked'); ob.mode = mm ? mm.value : 'quit'; }
      if (ob.step === 1) {
        var d = document.getElementById('f-date').value || today(); if (diffDays(d, today()) < 0) d = today(); ob.firstDate = d;
        var g = document.getElementById('f-goal'); if (g) ob.weeklyGoal = +g.value;
        ob.weeklyCost = document.getElementById('f-cost').value;
      }
      ob.step++; viewOnboard(); app.focus(); window.scrollTo(0, 0);
    } else if (act === 'ob-prev') { ob.step = Math.max(0, ob.step - 1); viewOnboard(); }
    else if (act === 'ob-done') {
      ob.reason = document.getElementById('f-reason').value;
      var c = parseInt(ob.weeklyCost, 10);
      var startMs = parseYmd(ob.firstDate).getTime(); if (ob.firstDate === today()) startMs = Date.now();
      S.profile = { mode: ob.mode, firstDate: ob.firstDate, streakStartAt: startMs, reason: String(ob.reason || '').slice(0, 200), weeklyCost: isNaN(c) || c < 0 ? 0 : c, weeklyGoal: ob.weeklyGoal, contactName: '', contactTel: '', photo: null };
      S.celebrated = D.milestones.filter(function (m) { return m <= stats().current; }).pop() || 0;
      save(); go('#/home'); toast('시작을 응원합니다. 하루씩 가요.');
    } else if (act === 'ob-import') {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
      inp.onchange = function () { importData(inp.files[0]); }; inp.click();
    } else if (act === 'pledge') { S.pledges[today()] = true; save(); toast('오늘 하루, 마시지 않기로 다짐했어요.'); viewHome(); }
    else if (act === 'quote-next') { quoteShift++; viewHome(); }
    else if (act === 'quotes-all') openSheet('<h2 class="h1">응원의 말</h2><p class="muted mt-8">앱에서 준비한 문구입니다. 마음에 닿는 말을 하나 골라 오늘 하루 붙잡아 보세요.</p><ul class="list mt-16">' + D.quotes.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul><button class="btn ghost mt-16" data-act="close-sheet">닫기</button>');
    else if (act === 'guide-ok') { S.settings.guideSeen = true; save(); viewHome(); }
    else if (act === 'log-del') { var dd = el.getAttribute('data-date'); delete S.days[dd]; recomputeStreakStart(); save(); toast('기록을 지웠어요.'); go('#/records'); }
    else if (act === 'cal-day') go('#/log?d=' + el.getAttribute('data-date'));
    else if (act === 'cal-prev' || act === 'cal-next') {
      var y = +calMonth.slice(0, 4), m = +calMonth.slice(5, 7) + (act === 'cal-next' ? 1 : -1);
      if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; }
      calMonth = y + '-' + pad(m); viewRecords();
    }
    else if (act === 'breath') openBreath();
    else if (act === 'refusals') openSheet('<h2 class="h1">거절하는 말</h2><p class="muted mt-8">내 상황에 맞는 말을 골라 쓰세요. 이유를 길게 설명하지 않아도 괜찮아요.</p><ul class="list mt-16">' + D.refusals.map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul><button class="btn ghost mt-16" data-act="close-sheet">닫기</button>');
    else if (act === 'need-contact') openSheet('<h2 class="h1">전화할 사람을 정해 두세요</h2><p class="muted mt-8">힘든 순간에 바로 걸 수 있도록 설정에서 이름과 번호를 저장해 두면 이 버튼으로 연결됩니다.</p><a class="btn mt-16" href="#/settings">설정으로 가기</a><div class="mt-16">' + helplinesHtml() + '</div><button class="btn plain mt-8" data-act="close-sheet">닫기</button>');
    else if (act === 'close-sheet') closeSheet();
    else if (act === 'urge-won') { S.urges.push({ at: Date.now(), outcome: 'won' }); save(); urge.end = 0; toast('방금 한 번을 넘겼어요. 이게 쌓여서 달라집니다.'); go('#/home'); }
    else if (act === 'urge-lost') { S.urges.push({ at: Date.now(), outcome: 'lost' }); save(); urge.end = 0; toast('괜찮아요. 기록하고 다시 시작하면 됩니다.'); go('#/log'); }
    else if (act === 'quiz-start') { quiz.i = 0; quiz.ans = []; viewCheck(); window.scrollTo(0, 0); }
    else if (act === 'quiz-back') { quiz.i--; viewCheck(); window.scrollTo(0, 0); }
    else if (act === 'photo-del') { S.profile.photo = null; save(); viewSettings(); }
    else if (act === 'export') exportData();
    else if (act === 'wipe') openSheet('<h2 class="h1">모든 기록을 지울까요?</h2><p class="muted mt-8">금주 기록, 검사 결과, 사진이 모두 사라지고 되돌릴 수 없습니다. 필요하면 먼저 기록을 내보내 주세요.</p><button class="btn danger mt-16" data-act="wipe-yes">네, 모두 지웁니다</button><button class="btn ghost mt-8" data-act="close-sheet">취소</button>');
    else if (act === 'wipe-yes') { localStorage.removeItem(KEY); S = blank(); ob = { step: 0, mode: 'quit', firstDate: today(), reason: '', weeklyCost: '', weeklyGoal: 5 }; applyTheme(); closeSheet(); go('#/onboard'); render(); }
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault();
    if (e.target.id === 'log-form') saveLog(e.target);
    else if (e.target.id === 'quiz-form') quizNext(e.target);
    else if (e.target.id === 'set-form') saveSettings(e.target);
  });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'drank' && t.form && t.form.id === 'log-form') { var more = document.getElementById('drank-more'); if (more) more.hidden = t.value !== 'yes'; }
    else if (t.id === 'l-date' && t.value) go('#/log?d=' + t.value);
    else if (t.id === 's-photo') readPhoto(t.files[0]);
    else if (t.id === 'imp-file') importData(t.files[0]);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modalRoot.firstChild) closeSheet(); });

  /* ---------- 시작 ---------- */
  applyTheme();
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !isNative()) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
  }
  /* 안드로이드 뒤로 가기 버튼: 창 닫기 → 이전 질문 → 홈 → 앱 내리기 순서 */
  if (isNative() && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
    var NApp = window.Capacitor.Plugins.App;
    NApp.addListener('backButton', function () {
      var h = (location.hash || '#/home').split('?')[0];
      if (modalRoot.firstChild) closeSheet();
      else if (!S.profile) { if (ob.step > 0) { ob.step--; viewOnboard(); } else NApp.minimizeApp(); }
      else if (h === '#/check' && quiz.i >= 0) { quiz.i--; viewCheck(); window.scrollTo(0, 0); }
      else if (h === '#/result') go('#/check');
      else if (h !== '#/home') go('#/home');
      else NApp.minimizeApp();
    });
  }
  window.__haru = { stats: stats, state: function () { return S; } };
})();
