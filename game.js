if (typeof LANG !== "undefined" && LANG === "en" && typeof DIFF !== "undefined") { var _dn = { veryEasy: "Very Easy", easy: "Easy", medium: "Medium", hard: "Hard", veryHard: "Very Hard" }; for (var _k in _dn) if (DIFF[_k]) DIFF[_k].label = _dn[_k]; }
/* Makarya — arayüz ve akış */
var S = newState();
var CUR = null;          // o anki seçim: {e, c, idx, b, res, roll, mini}
var MG = { timers: [], raf: null, done: false };
var SAVE_KEY = "makarya-kayit-v5", META_KEY = "makarya-meta-v1";
var VOICE_COLORS = { "Akıl": "#3b6ea5", "Çene": "#b0572b", "Kurnazlık": "#8a6d1c", "Cesaret": "#b3322a", "Pişkinlik": "#8e3f86", "İtibar": "#5f7d6a", "Gönül": "#b4466e", "Dayanıklılık": "#6b5a48", "Sosyal Radar": "#2f7f86" };
var GIRL_OPEN = false;  // kız karakter görselleri tamamlanınca true yap
var ROMAN = { 1: "I", 2: "II", 3: "III", 4: "IV", 5: "V", 6: "VI", 7: "VII", 8: "VIII", 9: "IX", 10: "X" };
var app = document.getElementById("app");

/* ── yardımcılar ── */
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
function cloneStats() { return Object.assign({}, S.stats); }
function signed(v) { return v > 0 ? "+" + v : String(v); }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
function loadSave() { try { var raw = localStorage.getItem(SAVE_KEY); if (raw && raw.indexOf("Vicdan") >= 0) raw = raw.replace(/"Vicdan"/g, '"İtibar"').replace(/"İç Pusula"/g, '"Sözü Senet"'); var s = JSON.parse(raw); if (s && s.stats && s.stats["Gönül"] == null) { var gv = BASE_STAT + ((FAMILIES[s.family] || {}).mods || {})["Gönül"] || BASE_STAT; [s.stats, s.famStats].concat(Object.values(s.chStart || {})).forEach(function (o) { if (o && o["Gönül"] == null) o["Gönül"] = gv; }); } if (s && s.v === 5 && s.family && s.plan && s.plan.length && s.screen !== "final") return s; } catch (e) {} return null; }
function loadMeta() { try { var m = JSON.parse(localStorage.getItem(META_KEY)); if (m && m.deaths) return m; } catch (e) {} return { lives: 0, deaths: [], titles: {} }; }
function saveMeta(m) { try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (e) {} }
var SEEN_EVENTS = (function () { try { return loadMeta().seen || {}; } catch (e) { return {}; } })();
function toggleBig() { var on = !document.documentElement.classList.contains("big"); document.documentElement.classList.toggle("big", on); try { localStorage.setItem("makarya-big", on ? "1" : "0"); } catch (e) {} }
try { if (localStorage.getItem("makarya-big") === "1") document.documentElement.classList.add("big"); } catch (e) {}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }

var IMG_Q = "?i=20261019a"; /* görseller değişince artır: tarayıcı önbelleği eski resmi göstermesin */
function withExt(base) { return [base + ".webp" + IMG_Q, base + ".png" + IMG_Q, base + ".jpg" + IMG_Q]; }
function sceneSrcs(id) {
  var e = EV_BY_ID[id], out = withExt((S.gender === "kiz" ? "img/kiz/sahne/" : "img/sahne/") + id);
  return e && e.place ? out.concat(withExt("img/mekan/" + e.place)) : out;
}
function famSrcs(name) { return withExt((S.gender === "kiz" ? "img/kiz/aile/" : "img/aile/") + FAMILIES[name].slug); }
function imgTag(srcs, cls) {
  return '<img class="' + (cls || "artImg") + '" alt="" src="' + esc(srcs[0]) + '" data-alt="' + esc(srcs.slice(1).join("|")) + '" onerror="imgFail(this)">';
}
function imgFail(el) {
  var rest = (el.getAttribute("data-alt") || "").split("|").filter(Boolean);
  if (rest.length) { el.setAttribute("data-alt", rest.slice(1).join("|")); el.src = rest[0]; }
  else el.remove();
}
function art(srcs, icon, kicker, title, text, tall) {
  return '<div class="art' + (tall ? " tall" : "") + '"><div class="artIcon">' + icon + "</div>" + imgTag(srcs) +
    '<div class="artCaption">' + (kicker ? '<div class="artMeta">' + esc(kicker) + "</div>" : "") + "<h1>" + esc(title) + "</h1>" + (text ? "<p>" + esc(text) + "</p>" : "") + "</div></div>";
}
var SND_KEY = null;
function sndOnce(key, fn) { if (SND_KEY === key) return; SND_KEY = key; fn(); }
function toggleSnd() { var on = Snd.toggle(); var b = document.getElementById("sndBtn"); if (b) b.textContent = on ? "🔊" : "🔇"; }
function topbar(title) {
  return '<div class="topbar"><button class="topBtn" onclick="toggleBig()" aria-label="Yazı boyutu" style="font-size:13px">Aa</button><div class="brandWord">' + esc(title) +
    '</div><div class="topR"><button class="topBtn" id="sndBtn" onclick="toggleSnd()" aria-label="Ses">' + (Snd.isMuted() ? "🔇" : "🔊") + '</button><button class="topBtn" onclick="showRules()" aria-label="Kurallar">?</button></div></div>' +
    hudBar() + '<div class="progress"><i style="width:' + (S.plan && S.plan.length ? Math.round(100 * S.pi / S.plan.length) : 0) + '%"></i></div>';
}
function hudBar() {
  if (!S || !S.family || !S.plan || !S.plan.length || S.screen === "start" || S.screen === "family") return "";
  var e = null; try { e = curEvent(S); } catch (x) {}
  var age = S.dead ? S.dead.age : e ? eventAge(S, e) : "";
  var top = STATS.slice().sort(function (a, b) { return S.stats[b] - S.stats[a]; })[0];
  return '<div class="hud" role="button" tabindex="0" onclick="showCharacter()" title="Karakteri aç"><span title="Yaş">🎂 ' + esc(age) + '</span><span title="Aile">🏠 ' + esc(S.family) + '</span><span title="Aile desteği">🤝 ' + esc(DESTEK[destekOf(S)]) + '</span><span title="En gelişmiş özellik">' +
    STAT_ICONS[top] + " " + esc(top) + " " + S.stats[top] + '</span><span title="Maddi durum">💰 ' + esc(TIERS[varlikOf(S)]) + "</span></div>";
}
function shell(title, artHtml, panelHtml) {
  app.innerHTML = '<div class="screen">' + topbar(title) + artHtml + '<div class="panel">' + panelHtml + "</div></div>";
}
function chTitle(ch) { return "Bölüm " + ROMAN[ch] + " · " + CHAPTERS[ch].name; }

function render() {
  stopMini();
  var f = { start: renderStart, family: renderFamily, familyResult: renderFamilyResult, event: renderEvent, check: renderCheck,
    minigame: renderMini, result: renderResult, chapterEnd: renderChapterEnd, final: renderFinal }[S.screen] || renderStart;
  f();
  scrollHint();
  if (["familyResult", "event", "result", "chapterEnd", "final"].indexOf(S.screen) >= 0) save();
}

/* ── başlangıç ── */
function renderStart() {
  var sv = loadSave(), saveHtml = "";
  if (sv) {
    var e = EV_BY_ID[sv.plan[Math.min(sv.pi, sv.plan.length - 1)]];
    saveHtml = '<div class="saveCard"><div><b>▶ ' + T("Kaldığın yer") + '</b><small>' + esc(sv.family) + " ailesi · " + esc(eventAge(sv, e)) + " · " + esc(e.title) +
      '</small></div><button onclick="resume()">' + T("DEVAM ET") + '</button></div>';
  }
  shell("Makarya", art(["img/baslangic.webp"], "🌇", "HAYAT ZARI", "Makarya", T("Aynı şehir, birbirinden çok farklı hayatlar."), true),
    saveHtml + '<div class="sectionTitle">' + T("Bir hayat başlıyor.") + '</div>' +
    '<div class="sectionSub">' + T("Hayatındaki pek çok şeyi seçemeyeceksin. Ama bu kez bazı cevapları sen vereceksin.") + '</div>' +
    '<div class="genderRow"><button class="genderBtn kiz soon" disabled><span>👧</span> Kız<em>Yakında</em></button>' +
    '<button class="genderBtn erkek" onclick="startGame(\'erkek\')"><span>👦</span> Erkek</button></div>' +
    '<div class="row"><button class="secondary" onclick="showTutorial()">' + T("Nasıl oynanır?") + '</button>' +
    (loadMeta().lives ? '<button class="secondary" onclick="showGraveyard()">🪦 Koleksiyon</button>' : "") + "</div>" +
    '<div class="muted">Kız karakterin hikâyesi hazırlanıyor.</div>' +
    '<div class="row langRow"><button class="secondary" onclick="toggleCurtain()" title="Sahne ekranı">🎬 ' + (curtainOff() ? "Kapalı" : "Açık") + '</button><button class="secondary' + (LANG === "tr" ? " on" : "") + '" onclick="setLang(\'tr\')">TR</button>' + '<button class="secondary' + (LANG === "en" ? " on" : "") + '" onclick="setLang(\'en\')">EN</button>' + '</div>');
}
function resume() {
  var sv = loadSave(); if (!sv) return; S = sv; CUR = null;
  var e = curEvent(S);
  if (S.screen === "result" && S.last) restoreCur();
  else if ((S.screen === "check" || S.screen === "minigame") && S.lock) {
    CUR = { e: e, c: e.choices[S.lock.idx], idx: S.lock.idx };
    if (S.screen === "check") CUR.b = needBreakdown(S, e, CUR.c);
  } else if (S.screen === "check" || S.screen === "minigame" || S.screen === "result") S.screen = "event";
  render();
}
function restoreCur() {
  var e = curEvent(S), L = S.last;
  CUR = { e: e, c: e.choices[L.idx], idx: L.idx, res: L.res, roll: L.roll, mini: L.mini, b: { need: L.need } };
}
/* Sonuç uygulandığı anda kaydedilir: sayfayı yenileyerek seçim geri alınamaz */
function commit() {
  S.last = { idx: CUR.idx, res: CUR.res, roll: CUR.roll == null ? null : CUR.roll, mini: CUR.mini == null ? null : CUR.mini, need: CUR.b ? CUR.b.need : null };
  S.lock = null; S.screen = "result"; save();
}
function startGame(g, ok) {
  if (g === "kiz" && !GIRL_OPEN) return;
  if (!ok && loadSave()) { modal("<h2>Yeni hayat?</h2><p>Yarım kalan hayatın silinecek. Devam etmek istersen vazgeç, başlangıç ekranındaki “Kaldığın yer” kartını kullan.</p>" +
    '<button class="secondary" onclick="this.closest(\'.modal\').remove();startGame(\'' + g + '\',true)">Sil ve yeni başla</button>'); return; }
  clearSave(); S = newState(); S.gender = g; S.screen = "family"; render(); showTutorialAsk(); }

/* ── aile kurası ── */
function renderFamily() {
  var names = Object.keys(FAMILIES);
  shell("Aile Kurası", art(["img/aile-secimi.webp"], "🎲", "AİLE KURASI", "Aileni seç.", "Ailen, yol boyunca sana güç verecek. Şaka yaptık; rastgele geliyor."),
    '<div class="familyGrid">' + names.map(function (n, i) {
      return '<div class="familyMini" id="fm' + i + '"><b>' + esc(n) + "</b>" + esc(FAMILIES[n].subtitle) + "</div>";
    }).join("") + '</div><button class="primary" id="rollFam" onclick="rollFamily()">🎲 HAYATA ATIL</button>');
}
function rollFamily() {
  var btn = document.getElementById("rollFam"); if (!btn || btn.disabled) return; btn.disabled = true;
  var names = Object.keys(FAMILIES), pick = Math.floor(Math.random() * names.length);
  var steps = 14 + pick + names.length * 1, k = 0, delay = 60;
  (function tick() {
    names.forEach(function (_, i) { var el = document.getElementById("fm" + i); if (el) el.classList.toggle("hot", i === k % names.length); });
    if (k >= steps && k % names.length === pick) {
      setTimeout(function () { applyFamily(S, names[pick]); S.screen = "familyResult"; render(); }, 650);
      return;
    }
    k++; delay = Math.min(260, delay * 1.09); setTimeout(tick, delay);
  })();
}
function renderFamilyResult() {
  var f = FAMILIES[S.family];
  var stats = STATS.map(function (k) {
    var d = S.stats[k] - BASE_STAT;
    return '<div class="statCard"><span>' + STAT_ICONS[k] + " " + k + "</span><b>" + S.stats[k] + (d ? ' <span class="delta ' + (d > 0 ? "pos" : "neg") + '">' + signed(d) + "</span>" : "") + "</b></div>";
  }).join("");
  var traits = f.traits.map(function (t) {
    var eff = Object.keys(t.stats).map(function (k) { return k + " kontrollerinde hedef " + signed(-t.stats[k]); }).join(", ");
    return '<div class="famTrait ' + (t.good ? "good" : "bad") + '"><span>' + (t.good ? "✓ " : "! ") + esc(t.name) + "<small>" + esc(t.desc) + " " + esc(eff) + "</small></span></div>";
  }).join("");
  shell("Makarya", art(famSrcs(S.family), "🏠", "AİLE BELİRLENDİ", S.family + " Ailesi", f.subtitle),
    '<div class="sectionTitle">Başlangıç Profilin</div><div class="sectionSub">Ailen dokuz özelliğini baştan şekillendiriyor.</div>' +
    '<div class="statGrid">' + stats + '</div><div class="idCard"><div class="idTitle">AİLEDEN GELEN HUYLAR</div>' + traits + "</div>" +
    '<button class="primary" onclick="beginGame()">HİKÂYEYE BAŞLA</button>');
}
function beginGame() { S.ch = 1; S.chFlags = { 1: S.flags.slice() }; S.plan = buildPlan(S, 1); S.pi = 0; S.chStart[1] = cloneStats(); S.chTraits[1] = S.traits.slice(); S.screen = "event"; render(); }

/* ── olay ── */
function directSummary(c) {
  return Object.keys(c.direct).map(function (k) { return STAT_ICONS[k] + " " + k + " " + signed(c.direct[k]); }).join(" · ");
}
/* Seçim kartı: açan sebep başta; LEHİNE / ALEYHİNE (numarasız) ve BAŞARIRSAN ayrı satırlarda */
function pvChip(cls, html) { return '<span class="pv ' + cls + '">' + html + "</span>"; }
function pvRow(label, chips) { return chips.length ? '<div class="pvRow"><span class="pvLbl">' + label + "</span>" + chips.join("") + "</div>" : ""; }
function choiceCard(e, c, idx) {
  var rib = "", ribK = "";
  if (c.reqFlag === "evli") rib = "";
  else if (c.reqFlag && /^(hat|meslek)-/.test(c.reqFlag)) { ribK = "hat"; rib = "🧭 Hattından · " + (FLAG_LABELS[c.reqFlag] || "").replace(/\.$/, ""); }
  else if (c.reqFlag) { ribK = "past"; rib = "📜 Geçmişten açıldı · " + (FLAG_LABELS[c.reqFlag] || "eski bir seçimin"); }
  else if (c.reqVoice) { ribK = "voice"; rib = STAT_ICONS[c.reqVoice] + " Bu seçeneği " + c.reqVoice + " açtı"; }
  else if (c.req) { ribK = "badge"; rib = "🏅 “" + c.req + "” rozeti sayesinde açık"; }
  else if (c.reqVarlik >= 2) { ribK = "money"; rib = "💰 Cebin buna yetiyor · " + TIERS[varlikOf(S)]; }
  else if (c.reqDestek != null) { ribK = "family"; rib = "🏠 Ailen arkanda"; }
  else if (c.reqStat) { ribK = "stat"; rib = Object.keys(c.reqStat).map(function (k) { return STAT_ICONS[k] + " " + (k === "İtibar" ? "İtibarın sayesinde açık" : k + " sayesinde açık"); }).join(" · "); }
  var help = [], hurt = [], earn = [], risk = [], sub, chance;
  if (c.direct) {
    sub = "Kesin sonuç, zar yok";
    chance = '<div class="chance hi">✓<small>' + T("kesin") + "</small></div>";
    Object.keys(c.direct).forEach(function (k) { earn.push(pvChip("pvSure", STAT_ICONS[k] + " " + esc(k) + " <b>" + signed(c.direct[k]) + "</b>")); });
  } else {
    var b = needBreakdown(S, e, c), d = DIFF[c.diff], famHelp = false;
    b.rows.forEach(function (r) {
      if (r.kind === "family" || (r.kind === "famtrait" && r.val < 0)) famHelp = true;
      else if (r.kind === "famtrait") hurt.push(pvChip("pvHurt", "⚠️ " + esc(r.label)));
      else if (r.kind === "trait") help.push(pvChip("pvHelp", "🏅 " + esc(r.label)));
      else if (r.kind === "cesaret") help.push(pvChip("pvHelp", "🔥 Güçlü “Cesaret”: yol değiştirme"));
      else if (r.kind === "stat") (r.val < 0 ? help : hurt).push(pvChip(r.val < 0 ? "pvHelp" : "pvHurt", r.icon + " " + (r.val < 0 ? "Güçlü" : "Zayıf") + " “" + esc(c.stat) + "”"));
    });
    if (famHelp) help.unshift(pvChip("pvHelp", "🏠 " + esc(e.fam ? FAMILIES[S.family].tagLine[e.fam] : S.family + " ailesi")));
    sub = d.label + " · " + STAT_ICONS[c.stat] + " " + c.stat + (c.mini ? " · 🎮 Mini oyun" : " · Hedef " + b.need + "+");
    if (c.mini) chance = '<div class="chance">🎮<small>beceri</small></div>';
    else {
      var p = Math.round(successChance(b.need) * 100);
      chance = '<div class="chance ' + (p >= 65 ? "hi" : p < 40 ? "lo" : "") + '">' + pctS(p) + "<small>" + T("şans") + "</small></div>";
    }
    earn.push(pvChip("pvSure", STAT_ICONS[c.stat] + " " + esc(c.stat) + " <b>+" + d.succ + '</b> <span class="pvDim">(' + T("kritik") + " +" + d.crit + ")</span>"));
  }
  if (c.trait && S.traits.indexOf(c.trait) < 0) earn.push(pvChip("pvEarn", "🏅 " + esc(c.trait)));
  if (c.varlik != null && c.varlik > varlikOf(S)) earn.push(pvChip("pvEarn", "💰 Maddi durum → " + TIERS[c.varlik]));
  if (c.varlikKayip && varlikOf(S) > 0) earn.push(pvChip("pvHurt", "💰 Maddi durum ↓ " + TIERS[Math.max(0, varlikOf(S) - c.varlikKayip)]));
  if (c.paraFail && varlikOf(S) > 0) risk.push(pvChip("pvHurt", "💰 Başarısızsan maddi durum ↓"));
  if (c.risk) risk.push(pvChip("pvHurt", "☠️ " + T("Ölüm riski") + " " + pctS(Math.round(c.risk.p * 100))));
  var hapisIn = function (k) { return c[k] && flagList(c[k]).indexOf("hapis") >= 0; };
  if (hapisIn("flag")) risk.push(pvChip("pvHurt", "⛓️ Hapis"));
  else if (hapisIn("flagFail")) risk.push(pvChip("pvHurt", "⛓️ Başarısızlıkta hapis"));
  else if (hapisIn("flagBad")) risk.push(pvChip("pvHurt", "⛓️ Kritik hatada hapis"));
  var dd = destekDelta(S, c), aile = [];
  if (dd && !(dd > 0 && destekOf(S) === 2) && !(dd < 0 && destekOf(S) === 0))
    aile.push(pvChip(dd < 0 ? "pvHurt" : "pvHelp", "🏠 Aile desteği " + (dd < 0 ? "−" : "+") + Math.abs(dd)));
  return '<button class="choice' + (rib ? " pvPast pvK-" + ribK : "") + '" onclick="choose(' + idx + ')"><div class="choiceIcon">' + (c.stat ? STAT_ICONS[c.stat] : "✦") +
    '</div><div class="choiceMain">' + (rib ? '<span class="pvRib pvRib-' + ribK + '">' + esc(rib) + "</span>" : "") + "<b>" + esc(c.t) + "</b><small>" + esc(sub) + "</small>" +
    pvRow("Lehine", help) + pvRow("Aleyhine", hurt) + pvRow(c.direct ? "Sonuç" : "Başarırsan", earn) + pvRow("Aile", aile) + pvRow("Risk", risk) +
    "</div>" + chance + "</button>";
}
/* ── Kavşak: hayatın büyük dönüm noktaları (giriş ekranı, özel başlık, "Yol seçildi") ── */
var KAVSAK_TOPLAM = 12;
function lifelineHtml(cur) {
  var done = S.kavsak || [], h = "";
  h += '<span class="kvDot org"></span>';
  for (var i = 1; i <= KAVSAK_TOPLAM; i++) {
    h += '<span class="kvSeg' + (done.indexOf(i) >= 0 || i <= cur ? " on" : "") + '"></span>';
    h += '<span class="kvDot' + (i === cur && done.indexOf(i) < 0 ? " now" : done.indexOf(i) >= 0 ? " on" + (i === cur ? " last" : "") : "") + '"></span>';
  }
  var passed = done.length;
  return '<div class="kvLine">' + h + '</div><div class="kvLineLbl"><span>Doğum</span><span>' +
    (passed ? passed + " / " + KAVSAK_TOPLAM + " kavşak geçildi" : "Hayat çizgin · " + KAVSAK_TOPLAM + " kavşak") + "</span><span>Son söz</span></div>";
}
/* Kavşak görseli: aynı sahne ikiye bölünür; sol "Kazanırsan", sağ "Kazanamazsan" ihtimalini taşır */
function forkArt(e) {
  var Y = (typeof KAVSAK_YOL !== "undefined" && KAVSAK_YOL[e.id]) || null;
  if (Y) {
    var win = !!e.kavsakKazan;
    var L = win ? "<b>↗ Kazanırsan</b>" + esc(e.kavsakKazan) : "<b>" + esc(Y.l[0]) + "</b>" + esc(Y.l[1]);
    var R = win ? "<b>↘ Kazanamazsan</b>" + esc(e.kavsakKaybet || "") : "<b>" + esc(Y.r[0]) + "</b>" + esc(Y.r[1]);
    return '<div class="forkArt fkNew"><div class="fk fkL">' + imgTag(["img/kavsak/" + e.id + "-l.webp" + IMG_Q], "fkImg") + '<div class="fkTxt">' + L + '</div></div>' +
      '<div class="fk fkR">' + imgTag(["img/kavsak/" + e.id + "-r.webp" + IMG_Q], "fkImg") + '<div class="fkTxt">' + R + '</div></div><div class="fkSeam"></div><div class="fkSign">⑂</div></div>';
  }
  var srcs = sceneSrcs(e.id);
  var L = e.kavsakKazan ? "<b>↗ Kazanırsan</b>" + esc(e.kavsakKazan) : "<b>↗ Bir yol</b>Seçtiğin yol hayatını belirler.";
  var R = e.kavsakKazan ? "<b>↘ Kazanamazsan</b>" + esc(e.kavsakKaybet || "") : "<b>↘ Başka yol</b>Bir daha dönüş yok.";
  return '<div class="forkArt"><div class="fk fkL">' + imgTag(srcs, "fkImg") + '<div class="fkTxt">' + L + '</div></div>' +
    '<div class="fk fkR">' + imgTag(srcs, "fkImg") + '<div class="fkTxt">' + R + '</div></div><div class="fkSeam"></div><div class="fkSign">⑂</div></div>';
}
function kavsakBring(e) {
  var chips = [], seen = {};
  function add(key, html) { if (!seen[key]) { seen[key] = 1; chips.push(html); } }
  (e.recall || []).forEach(function (r) { if (S.flags.indexOf(r.flag) >= 0 && FLAG_LABELS[r.flag]) add("f" + r.flag, pvChip("pvHelpD", "📜 " + esc(FLAG_LABELS[r.flag].replace(/\.$/, "")))); });
  e.choices.forEach(function (c) {
    if (c.reqFlag && S.flags.indexOf(c.reqFlag) >= 0) add("f" + c.reqFlag, pvChip("pvHelpD", "📜 " + esc((FLAG_LABELS[c.reqFlag] || "Geçmişin").replace(/\.$/, ""))));
    if (c.req && S.traits.indexOf(c.req) >= 0) add("t" + c.req, pvChip("pvHelpD", "🏅 “" + esc(c.req) + "” rozeti"));
    if (c.stat) {
      S.traits.forEach(function (t) { if (((TRAITS[t] || {}).bonus || {})[c.stat]) add("t" + t, pvChip("pvHelpD", "🏅 “" + esc(t) + "” rozeti")); });
      if (familyEventBonus(S, e, c.stat)) add("fam", pvChip("pvHelpD", "🏠 " + esc(S.family) + " ailesi"));
    }
  });
  return chips;
}
function renderGate(e) {
  var fork = forkArt(e);
  var bring = kavsakBring(e);
  app.innerHTML = '<div class="screen">' + topbar(chTitle(e.ch)) + '<div class="kvGate">' +
    "<div>" + lifelineHtml(e.kavsak) + "</div>" +
    '<div><div class="kvKick">Kavşak ' + e.kavsak + " / " + KAVSAK_TOPLAM + '</div><h1 class="kvTitle">' + esc(e.title) + '</h1><div class="kvAge">' + esc(eventAge(S, e)) + "</div></div>" + fork +
    '<p class="kvText">' + esc(e.kavsakGiris || e.text) + "</p>" +
    '<div class="kvBring"><div class="kvBringT">Geçmişinden yanına aldıkların</div>' +
    (bring.length ? '<div class="pvRow">' + bring.join("") + "</div>" : '<div class="kvMuted">Yanında sadece kendin varsın.</div>') + "</div>" +
    '<button class="kvBtn" onclick="S.gateFor=\'' + e.id + '\';render()">HAZIRIM</button></div></div>';
}
function kavsakHead(e) {
  return '<div class="kvHead">' + forkArt(e) + '<div class="kvHeadRow"><span class="kvKick">Kavşak ' + e.kavsak + " · " + esc(eventAge(S, e)) + '</span><span class="kvStake">Geri dönüş yok</span></div>' +
    '<h2>' + esc(e.title) + "</h2><p>" + esc(e.text) + "</p></div>";
}
/* Arka plan (doğal) ölümün nedeni: seçimden bağımsız, yaşa bağlı rastgele risk */
function deathWhy(res) {
  if (!res.natural) return "";
  var pc = res.deathP != null ? (res.deathP * 100).toFixed(1).replace(".", ",") : "";
  return '<div class="deathWhy">Bu, seçiminin sonucu değil: yaşa bağlı arka plan riski. Bu yaşta her olayda yaklaşık %' + pc + ' ölüm payı var; zar kötü geldi. Dayanıklılığın ve alışkanlıkların bu payı azaltır ya da artırır.</div>';
}
/* Aile desteği değiştiğinde sonuç ekranında büyük, açıklamalı kart */
function famShiftHtml(res) {
  if (!res || !res.destek || !S.family) return "";
  var now = destekOf(S), was = clamp(now - res.destek, 0, 2), up = res.destek > 0;
  var p0 = Math.round(DESTEK_ETKI[was] * 100), p1 = Math.round(DESTEK_ETKI[now] * 100);
  var good = FAMILIES[S.family].traits.filter(function (t) { return t.good; }).map(function (t) { return esc(t.name); }).join(", ");
  var line = up ? "Ailenin iyi huyları yeniden güçleniyor: etki %" + p0 + " → %" + p1 + (good ? " (" + good + ")" : "") + "."
    : now === 0 ? "Aile küstü. İyi huyların neredeyse hiç işlemiyor: etki %" + p0 + " → %" + p1 + (good ? " (" + good + ")" : "") + ". Kötü huylar aynen sürüyor."
    : "Ailenin iyi huyları zayıfladı: etki %" + p0 + " → %" + p1 + (good ? " (" + good + ")" : "") + ". Kötü huylar aynen sürüyor.";
  return '<div class="famShift ' + (up ? "up" : "down") + '"><div class="fsL">🏠 AİLE DESTEĞİ ' + (up ? "YÜKSELDİ" : "DÜŞTÜ") + '</div><div class="fsV">' + DESTEK[was] + " → <b>" + DESTEK[now] + '</b></div><div class="fsD">' + line + "</div></div>";
}
function renderKavsakResult() {
  var e = CUR.e, c = CUR.c, res = CUR.res, o = res.outcome, win = o === "crit" || o === "win";
  sndOnce(res, function () { Snd.kavsak(); setTimeout(function () { Snd.outcome(o); }, 700); });
  var title = kavsakPath(e, c, o);
  var roll = CUR.roll != null ? '<div class="kvRoll"><div class="kvDie">' + CUR.roll + "</div><span>Hedef " + CUR.b.need + "+<br>" + OUT_LABEL[o] + "</span></div>"
    : CUR.mini != null ? '<div class="kvRoll"><div class="kvDie small">%' + Math.round(CUR.mini * 100) + "</div><span>Mini oyun<br>" + OUT_LABEL[o] + "</span></div>" : "";
  var chips = res.deltas.map(function (d) { return pvChip(d[1] < 0 ? "pvHurt" : "pvSure", STAT_ICONS[d[0]] + " " + esc(d[0]) + " <b>" + signed(d[1]) + "</b>"); })
    .concat(res.traits.map(function (t) { return pvChip("pvEarn", "🏅 " + esc(t)); }))
    .concat(res.varlik ? [pvChip(res.varlik < 0 ? "pvHurt" : "pvEarn", "💰 Maddi durum " + (res.varlik < 0 ? "↓ " : "↑ ") + TIERS[varlikOf(S)])] : []);
  app.innerHTML = '<div class="screen">' + topbar("Yol seçildi") + '<div class="kvGate kvDone' + (win || o === "direct" ? "" : " kvLost") + '">' +
    "<div>" + lifelineHtml(e.kavsak) + "</div>" +
    '<div class="kvStamp">YOL SEÇİLDİ</div><h1 class="kvTitle center">' + esc(title) + '</h1><p class="kvText center">' + esc(res.text) + "</p>" + roll +
    (chips.length ? '<div class="pvRow center o-' + o + '">' + chips.join("") + "</div>" : "") + famShiftHtml(res) +
    (res.death ? '<div class="deathCard"><div class="l">☠️ HAYAT BURADA SONA ERDİ</div><div class="d">' + esc(res.death) + "</div>" + deathWhy(res) + "</div>" +
      '<button class="kvBtn" onclick="advance()">🪦 MEZAR TAŞINI GÖR</button>' : '<button class="kvBtn" onclick="advance()">DEVAM ET</button>') + "</div></div>";
}
/* Sahne perdesi: olay önce tam ekran görsel + başlık/metinle açılır; “Devam” seçeneklere geçirir */
var CURTAIN_KEY = null, CURTAIN_PEND = null;
function curtainOff() { try { return localStorage.getItem("makarya-perde") === "0"; } catch (x) { return false; } }
function toggleCurtain() { try { localStorage.setItem("makarya-perde", curtainOff() ? "1" : "0"); } catch (x) {} render(); }
function openScene() { CURTAIN_KEY = CURTAIN_PEND; render(); }
function curCtx(e) {
  var X = eventCtx(e), body = X.karne + X.recall + X.bond;
  return body ? '<div class="curRule"><span>Hatırladıkların</span></div><div class="curCtx">' + body + "</div>" : "";
}
function renderCurtain(e, ck) {
  CURTAIN_PEND = ck;
  var src = sceneSrcs(e.id);
  app.innerHTML = '<div class="screen curtain">' + topbar(chTitle(e.ch)) +
    '<div class="curtainArt" onclick="openScene()">' + imgTag(src, "curBg") +
    '<div class="curFrame"><div class="artIcon">' + e.icon + "</div>" + imgTag(src, "curImg") + "</div>" +
    '<div class="curCap"><h1>' + esc(e.title) + "</h1><p>" + esc(e.text) + "</p>" + curCtx(e) + "</div>" +
    '<div class="curBar"><button class="curNext" onclick="event.stopPropagation();openScene()">' + T("Devam") + " ›</button></div></div></div>";
}
function eventCtx(e) {
  /* Aynı hafızayı açan bir seçenek kartta zaten gösteriliyorsa yukarıdaki "Geçmişten" kutusu tekrar etmesin */
  var shownFlags = e.choices.filter(function (c) { return c.reqFlag && hasReq(S, c, e); }).map(function (c) { return c.reqFlag; });
  var recall = (e.recall || []).filter(function (r) { return S.flags.indexOf(r.flag) >= 0 && shownFlags.indexOf(r.flag) < 0; })
    .map(function (r) { return '<div class="recall"><b>GEÇMİŞTEN</b>' + esc(r.text) + "</div>"; }).join("");
  var voices = eventVoices(S, e).filter(function (v) { return v.pass || v.fail; }).map(function (v) {
    return '<div class="voice' + (v.pass ? "" : " off") + '" style="--vc:' + VOICE_COLORS[v.stat] + '"><b>' + VOICE_NAMES[v.stat] + ' <em class="vChar">' + esc(VOICE_CHAR[v.stat] || "") + '</em>' +
      ' <i>[' + DIFF[v.diff].label + " · " + (v.pass ? "Başarılı" : "Başarısız") + "]</i></b>" + esc(v.pass ? v.text : v.fail) + "</div>";
  }).join("");
  var karne = "";
  if (e.id === "karne-gunu") {
    var K = karneOf(S); save();
    var KT = { iyi: ["⭐", "Karne iyi", "Pekiyiler ve iyiler ağır basıyor."], orta: ["📄", "Karne ortada", "Birkaç iyi, birkaç eh; zayıf yok ama övünç de yok."], kotu: ["⚠️", "Karne kötü", "Zayıf notlar var ve imza bekliyor."] }[K.g];
    karne = '<div class="recall karneBox karne-' + K.g + '"><b>' + KT[0] + " " + KT[1].toUpperCase() + " · ZAR " + K.roll + (K.pts ? (K.pts > 0 ? " +" : " ") + K.pts : "") + "</b>" + KT[2] + " Bu, şimdiye kadarki seçimlerin ve zarın sonucu.</div>";
  }
  var bond = bondLine(e, recall);
  /* Ev etkisi yalnızca gerçekten bir seçeneğe yansıyorsa gösterilir: hangi özellikte kaç puan hedef düştüğüyle birlikte */
  var famLine = "";
  if (e.fam && S.family) {
    var fx = {}, cut = false;
    e.choices.forEach(function (c) {
      if (!c.stat || !hasReq(S, c, e)) return;
      var raw = familyEventBonus(S, e, c.stat), fb = famScale(S, raw);
      if (raw > fb) cut = true;
      if (fb > 0) fx[c.stat] = Math.max(fx[c.stat] || 0, fb);
    });
    var ks = Object.keys(fx);
    if (ks.length) famLine = '<div class="famLine"><span>🏠</span><span>' + esc(FAMILIES[S.family].lines[e.fam]) + '<span class="famFx">' +
      ks.map(function (k) { return "<em>" + STAT_ICONS[k] + " " + esc(k) + " kontrolü: hedef −" + fx[k] + "</em>"; }).join("") +
      (cut ? "<small>Aile desteği düşük olduğu için etki azaldı.</small>" : "") + "</span></span></div>";
  }
  return { karne: karne, recall: recall, bond: bond, voices: voices, famLine: famLine };
}
function renderEvent() {
  var e = curEvent(S);
  if (e.kavsak && S.gateFor !== e.id) return renderGate(e);
  var ck = S.ch + "|" + S.pi + "|" + e.id;
  if (!e.kavsak && !curtainOff() && CURTAIN_KEY !== ck) return renderCurtain(e, ck);
  var X = eventCtx(e), karne = X.karne, recall = X.recall, bond = X.bond, voices = X.voices, famLine = X.famLine;
  var choices = e.choices.map(function (c, idx) {
    if (!hasReq(S, c, e)) {
      /* Sürpriz politikası: geçmişe bağlı kapılar yalnızca kavşakta, belirsiz bir gerekçeyle kilitli görünür */
      var why = lockedWhy(S, c, e);
      if (!why) return "";
      return '<div class="choice locked"><div class="choiceIcon">🔒</div><div class="choiceMain"><b>' + esc(c.t) +
        "</b><small>" + esc(why) + "</small></div></div>";
    }
    return choiceCard(e, c, idx);
  }).join("");
  shell(chTitle(e.ch), e.kavsak ? kavsakHead(e) : art(sceneSrcs(e.id), e.icon, "", e.title, e.text), karne + recall + bond + choices);
}
/* Karakter bağı: olayın türüne uyan, daha önce yaşanmış bir hafızayı kısa bir satırla hatırlatır (aynı hafıza hayatta en çok iki kez). */
var BOND = {
  home: ["kediGeldi", "kardesli", "alcili-kol", "kendi-odasi", "karne-iyi", "karne-kotu"],
  money: ["ilkKelimePara", "teneffus-tuccari", "tepsiTekeli", "oyun-faturasi", "borclu", "taki-defteri", "dijital-paraci"],
  social: ["baskan", "cesurPark", "sirVerdi", "lakapli", "camKirildi", "sokak-yasagi", "mahalle-cocugu", "takim-oyuncusu", "yuruyus-grubu"],
  education: ["fuar-birincisi", "yz-odevci", "dershaneli", "iyi-lise", "karne-iyi", "karne-kotu", "ai-kopyaci", "kariyer-degisti"]
};
/* Her hafıza yalnızca konusu olayla gerçekten örtüşüyorsa hatırlanır (olay başlığı + metninde anahtar sözcük aranır). */
var BOND_KW = {
  kediGeldi: /kedi|evcil|köpek|veteriner/i, kardesli: /kardeş/i, "alcili-kol": /hastane|ilaç kutu|ağaç|voleybol|alçı/i,
  "kendi-odasi": /odası|odan|boş oda|taşın|kendi kapın/i, "karne-iyi": /karne|sınav kâğıdı|deneme sonuç|veli toplantı|öğretmenler günü/i, "karne-kotu": /karne|sınav kâğıdı|deneme sonuç|veli toplantı|öğretmenler günü/i,
  ilkKelimePara: /harçlık|bozuk para|cüzdan|market kasa|kasada|ilk kelime/i, "teneffus-tuccari": /kantin|tezgâh|ikinci el|satış|esnaf/i, tepsiTekeli: /tepsi|kış boyu/i,
  "oyun-faturasi": /oyun|satın alma|kart ekstre/i, borclu: /borç|asgari|taksit|kredi/i, "taki-defteri": /takı|düğün|nikâh/i, "dijital-paraci": /dijital para|kripto|borsa/i,
  baskan: /başkan|temsilci|seçim|oy verme/i, cesurPark: /haraç|kavga|arka duvar|büyük çocuk|köşedeki/i, sirVerdi: /sır|dedikodu|söylenti/i,
  lakapli: /gülüyorlar|lakap|takma ad|eski sınıf|buluşma/i, camKirildi: /komşu|apartman|aidat|genel kurul|cam\b/i, "sokak-yasagi": /sokak|haraç/i,
  "mahalle-cocugu": /mahalle|sokakta oyun|sokak mı/i, "takim-oyuncusu": /takım|seçme|turnuva|voleybol|maç/i, "yuruyus-grubu": /yürüyüş|emekli grup/i,
  "fuar-birincisi": /bilim fuar|fuar/i, "yz-odevci": /yapay zek.*ödev|ödev asistan|ödev.*yapay zek/i, dershaneli: /dershane|deneme/i, "iyi-lise": /lise sınav|tercih|lise.*sınav/i, "ai-kopyaci": /yapay zek.*ödev|ödev asistan/i, "kariyer-degisti": /meslek|kariyer|yeniden öğren/i
};
function bondOk(f, e) { var r = BOND_KW[f]; return !!r && r.test((e.title || "") + " " + (e.text || "")); }

function bondLine(e, recallHtml) {
  if (!e.fam || recallHtml || e.kavsak || e.ch < 2 || e.id === "karne-gunu") return "";
  S.bondN = S.bondN || {}; S.bondAt = S.bondAt || {};
  if (S.bondAt[e.id]) return S.bondAt[e.id] === "-" ? "" : S.bondAt[e.id];
  var out = "-", pool = (BOND[e.fam] || []).filter(function (f) { return S.flags.indexOf(f) >= 0 && (S.bondN[f] || 0) < 2 && FLAG_LABELS[f] && bondOk(f, e); });
  var lk = (S.lakaplar || []).filter(function (l) { return l.ch < e.ch; });
  if (lk.length && e.fam === "social" && (S.bondN.lakap || 0) < 3 && bondOk("lakapli", e)) { var L = lk[lk.length - 1]; S.bondN.lakap = (S.bondN.lakap || 0) + 1; out = '<div class="recall bondLine"><b>HATIRLANAN</b>Mahalle seni hâlâ “' + esc(L.n) + '” diye anıyor.</div>'; }
  else if (pool.length) { var f = pool[(e._i || 0) % pool.length]; S.bondN[f] = (S.bondN[f] || 0) + 1; out = '<div class="recall bondLine"><b>HATIRLANAN</b>' + esc(FLAG_LABELS[f].replace(/\.$/, "")) + ".</div>"; }
  S.bondAt[e.id] = out; save();
  return out === "-" ? "" : out;
}
/* Gerekçesi oyuncuya açıkça gösterilen kapılar (gizlenmez, kilitli görünür) */
var LOCK_FLAG_WHY = { "sinav-iyi": "Sınav puanın buna yetmedi: derece gerekir" };
function lockedWhy(S, c, e) {
  if (c.reqGender && c.reqGender !== S.gender) return "";
  if (c.reqVoice) return "";
  if (c.reqNotFlag && flagList(c.reqNotFlag).some(function (f) { return S.flags.indexOf(f) >= 0; })) return "";
  /* hat ve meslek hafızaları kimliktir, kapı değil: başka hatların seçenekleri hiç görünmez */
  if (c.reqFlag && S.flags.indexOf(c.reqFlag) < 0 && LOCK_FLAG_WHY[c.reqFlag]) return LOCK_FLAG_WHY[c.reqFlag];
  if (c.reqFlag && S.flags.indexOf(c.reqFlag) < 0) return e.kavsak && !/^(hat|meslek)-/.test(c.reqFlag) && c.reqFlag !== "evli" ? "Geçmişinde bu kapıyı açacak bir şey yok." : "";
  if (c.reqDestek != null && destekOf(S) < c.reqDestek) return e.kavsak ? "Ailen bu konuda arkanda değil." : "";
  for (var rs in (c.reqStat || {})) if (S.stats[rs] < c.reqStat[rs]) return "Minimum " + rs + " sağlanmadı (şu an " + S.stats[rs] + ", gerekli " + c.reqStat[rs] + ")";
  if (c.reqVarlik != null && varlikOf(S) < c.reqVarlik) return "Maddi durum yetmiyor (şu an " + TIERS[varlikOf(S)] + ", gerekli " + TIERS[c.reqVarlik] + ")";
  if (c.req && S.traits.indexOf(c.req) < 0) return "Bu seçenek için rozet gerekir: " + c.req;
  return "";
}
function choose(idx) {
  Snd.tap();
  var e = curEvent(S), c = e.choices[idx];
  if (!hasReq(S, c, e)) return;
  CUR = { e: e, c: c, idx: idx };
  if (c.direct) { CUR.res = applyOutcome(S, e, c, "direct"); commit(); }
  else if (c.mini) S.screen = "minigame";
  else { CUR.b = needBreakdown(S, e, c); S.screen = "check"; }
  render();
}

/* ── zar ── */
function renderCheck() {
  var e = CUR.e, c = CUR.c, b = CUR.b;
  var rows = b.rows.map(function (r) {
    var cls = r.kind === "base" ? "" : r.val < 0 ? "minus" : "plus";
    return '<div class="bRow"><span>' + r.icon + " " + esc(r.label) + '</span><b class="' + cls + '">' + (r.kind === "base" ? r.val : signed(r.val)) + "</b></div>";
  }).join("");
  var p = Math.round(successChance(b.need) * 100);
  shell("Zar Kontrolü", art(sceneSrcs(e.id), e.icon, "Zar kontrolü · " + c.stat, c.t, DIFF[c.diff].label + " zorluk · başarı şansı %" + p),
    '<div class="checkFocus"><div class="dieFace" id="die">🎲</div><div class="targetPill">Hedef ' + b.need + "+</div></div>" +
    '<div class="row">' + (S.lock ? "" : '<button class="secondary" id="backBtn" onclick="S.screen=\'event\';render()">Vazgeç</button>') + '<button class="primary" id="rollBtn" onclick="rollDie()">ZAR AT</button></div>' +
    '<div class="breakdown">' + rows + '<div class="bRow total"><span>Atman gereken en düşük sayı</span><b>' + b.need + "</b></div></div>" +
    '<div class="muted">20 her zaman kritik başarı, 1 her zaman kritik hata.</div>');
}
function rollDie() {
  var btn = document.getElementById("rollBtn"); if (!btn || btn.disabled) return;
  btn.disabled = true; var bk = document.getElementById("backBtn"); if (bk) bk.disabled = true;
  if (!S.lock) { S.lock = { idx: CUR.idx, roll: 1 + Math.floor(Math.random() * 20) }; S.screen = "check"; save(); }
  Snd.roll();
  var d = document.getElementById("die"); d.classList.add("spin");
  try { d.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { d.scrollIntoView(); }
  var n = 0;
  (function spin() {
    d.textContent = 1 + Math.floor(Math.random() * 20);
    if (++n < 14) { setTimeout(spin, 45 + n * 6); return; }
    var r = S.lock.roll;
    d.textContent = r; d.classList.remove("spin");
    var o = rollOutcome(r, CUR.b.need);
    CUR.roll = r; CUR.res = applyOutcome(S, CUR.e, CUR.c, o, { roll: r }); commit();
    setTimeout(function () { render(); }, 900);
  })();
}

/* ── sonuç ── */
var OUT_LABEL = { crit: "Kritik başarı", win: "Başarılı", mid: "Yarım başarı", fail: "Başarısız", bad: "Kritik hata", direct: "Seçimin" };
var OUT_TITLE = { crit: "Mükemmel!", win: "Başarılı!", mid: "Fena Değil", fail: "Olmadı", bad: "Berbat!" };
function renderResult() {
  if (!CUR && S.last) restoreCur();
  if (CUR && CUR.e && CUR.e.kavsak) return renderKavsakResult();
  var e = CUR.e, c = CUR.c, res = CUR.res, o = res.outcome;
  sndOnce(res, function () { Snd.outcome(o); });
  var rollCard = "";
  if (CUR.roll != null) rollCard = '<div class="rollCard"><div class="l">Atılan zar</div><div class="v">' + CUR.roll + '</div><div class="t">Hedef ' + CUR.b.need + "+</div></div>";
  else if (CUR.mini != null) rollCard = '<div class="rollCard"><div class="l">Mini oyun skoru</div><div class="v">%' + Math.round(CUR.mini * 100) + '</div><div class="t">' + OUT_LABEL[o] + "</div></div>";
  var gains = res.deltas.length ? '<div class="gainGrid o-' + o + '">' + res.deltas.map(function (d) {
    var to = S.stats[d[0]], from = to - d[1], mx = Math.max(60, to, from);
    return '<div class="gainCard ' + (d[1] < 0 ? "bad" : "good") + '"><div class="k">' + STAT_ICONS[d[0]] + " " + esc(d[0]) + '</div><div class="v">' + signed(d[1]) + "</div>" +
      '<div class="gFrom">' + from + " → <b>" + to + '</b></div><div class="gTrack"><i style="--a:' + Math.round(100 * from / mx) + "%;--b:" + Math.round(100 * to / mx) + '%"></i></div></div>';
  }).join("") + "</div>" : '<div class="muted">Bu seçim özelliklerini değiştirmedi.</div>';
  var traits = res.traits.map(function (t) {
    var bn = TRAITS[t] ? Object.keys(TRAITS[t].bonus).map(function (k) { return k + " kontrollerinde hedef −" + TRAITS[t].bonus[k]; }).join(", ") : "";
    return '<div class="traitCard"><div class="l">YENİ ROZET KAZANILDI</div><div class="n">' + esc(t) + '</div><div class="d">' + esc((TRAITS[t] || {}).desc || "") + (bn ? " " + esc(bn) + "." : "") + "</div></div>";
  }).join("");
  app.innerHTML = '<div class="screen">' + topbar("Sonuç") + '<div class="panel">' +
    '<div class="resultImg"><div class="artIcon">' + e.icon + "</div>" + imgTag(sceneSrcs(e.id)) + "</div>" +
    '<div class="resultHeader"><div class="badge o-' + o + '">' + OUT_LABEL[o] + '</div><div class="resultTitle">' + esc(o === "direct" ? c.t : OUT_TITLE[o]) + "</div>" +
    '<div class="resultText">' + esc(res.text) + "</div>" + (res.note ? '<div class="note">' + esc(res.note) + "</div>" : "") + "</div>" +
    famShiftHtml(res) + rollCard + gains + traits + (res.lakap ? '<div class="lakapCard"><div class="l">MAHALLENİN TAKTIĞI AD</div><div class="n">“' + esc(res.lakap) + '”</div><div class="d">Bu bölümün sonunda ve mezar taşında anılacak.</div></div>' : "") + (res.varlik ? '<div class="pvRow">' + (res.varlik ? pvChip(res.varlik < 0 ? "pvHurt" : "pvEarn", "💰 Maddi durum " + (res.varlik < 0 ? "↓ " : "↑ ") + TIERS[varlikOf(S)]) : "") + "</div>" : "") +
    (res.death ? '<div class="deathCard"><div class="l">☠️ HAYAT BURADA SONA ERDİ</div><div class="d">' + esc(res.death) + "</div>" + deathWhy(res) + "</div>" +
      '<button class="primary dark" onclick="advance()">🪦 MEZAR TAŞINI GÖR</button>' : '<button class="primary" onclick="advance()">DEVAM ET</button>') + "</div></div>";
}
function advance() {
  CUR = null; S.last = null;
  if (S.dead) { S.screen = "final"; render(); return; }
  replanRest(S);
  S.pi++;
  if (S.pi >= S.plan.length) { S.screen = hasChapter(S.ch + 1) ? "chapterEnd" : "final"; if (S.screen === "chapterEnd") closeChapter(S); }
  else S.screen = "event";
  render();
}

/* ── bölüm sonu ── */
function compareHtml(a, b) {
  return STATS.map(function (k) {
    var d = b[k] - a[k];
    return '<div class="compare"><span>' + STAT_ICONS[k] + " " + k + "</span><b>" + a[k] + " → " + b[k] + ' <span class="' + (d > 0 ? "up" : d < 0 ? "down" : "") + '">(' + signed(d) + ")</span></b></div>";
  }).join("");
}
function highlights(ch, n) {
  return S.log.filter(function (l) { return (!ch || l.ch === ch) && (l.outcome === "crit" || l.outcome === "bad"); }).slice(-n)
    .map(function (l) { return '<div class="logItem"><small>' + esc(l.age) + " · " + esc(l.title) + " · " + OUT_LABEL[l.outcome] + "</small>" + esc(l.choice) + "</div>"; }).join("");
}
function renderChapterEnd() {
  sndOnce("ch" + S.ch + "-" + (S.dead ? 1 : 0), function () { Snd.chapter(); });
  var ch = S.ch, C = CHAPTERS[ch], ev = EVENTS.filter(function (x) { return x.id === C.endImg; })[0];
  var before = S.chTraits[ch] || [], gained = S.traits.filter(function (t) { return before.indexOf(t) < 0; });
  var hl = highlights(ch, 3);
  /* Bu bölümün kavşakları ve kavşağa göre sıradaki bölümde bekleyenler */
  var kv = (S.kavsakLog || []).filter(function (k) { return k.ch === ch; }).map(function (k) {
    return '<div class="kvSum' + (k.win ? "" : " lost") + '"><span class="kvSumN">Kavşak ' + k.n + '</span><span class="kvSumT">' + esc(k.title) + '</span><b>→ ' + esc(k.path) + "</b></div>";
  }).join("");
  var start = (S.chFlags || {})[ch], next = CHAPTERS[ch + 1] && hasChapter(ch + 1) ? CHAPTERS[ch + 1] : null;
  var waits = start && next ? S.flags.filter(function (f) { return start.indexOf(f) < 0 && FLAG_NEXT[f]; }).map(function (f) { return "<li>" + esc(FLAG_NEXT[f]) + "</li>"; }).join("") : "";
  var kvHtml = (kv ? '<h3 class="sectionTitle" style="font-size:18px">Bu bölümün ' + (kv.split('class="kvSum').length > 2 ? "kavşakları" : "kavşağı") + "</h3>" + kv : "") +
    (waits ? '<div class="kvWaits"><div class="kvWaitsT">Sıradaki bölümde seni bekleyenler · ' + esc(next.name) + "</div><ul>" + waits + "</ul></div>" : "");
  shell(chTitle(ch), art(sceneSrcs(C.endImg), ev ? ev.icon : "📖", "BÖLÜM " + ROMAN[ch] + " TAMAMLANDI", C.endAge, C.endText),
    '<div class="sectionTitle">Bölüm ' + ROMAN[ch] + " · Gelişim Özeti</div><div class=\"sectionSub\">" + esc(C.range) + "</div>" +
    nineHtml(ch) + kvHtml + starStatHtml(S.chStart[ch] || cloneStats(), cloneStats()) + '<h3 class="sectionTitle" style="font-size:18px">Özelliklerin</h3>' + compareHtml(S.chStart[ch] || cloneStats(), cloneStats()) +
    '<h3 class="sectionTitle" style="font-size:18px">Kazanılan rozetler</h3>' +
    (gained.length ? gained.map(traitCardHtml).join("") : '<div class="muted">Bu bölümde yeni rozet kazanılmadı.</div>') + itibarNoteHtml(ch) + ((S.faizNote || {})[ch] ? '<div class="kvWaits lost"><div class="kvWaitsT">💳 Borç faizi işledi</div>Ödenmemiş borç büyüdü. Maddi durum: <b>' + TIERS[varlikOf(S)] + "</b></div>" : "") +
    (hl ? '<h3 class="sectionTitle" style="font-size:18px">Unutulmayan anlar</h3><div class="logList">' + hl + "</div>" : "") +
    '<button class="primary" onclick="nextChapter()">' + esc(C.next) + "</button>");
  var scr = app.querySelector(".screen"); if (scr) scr.classList.add("chEnd");
}
/* Babaannen anlatıyor: bu bölümde açılan hafızalardan en fazla ikisi + bu bölümde takılan lakap */
function nineHtml(ch) {
  var lk = (S.lakaplar || []).filter(function (l) { return l.ch === ch; }).map(function (l) { return l.n; });
  return '<div class="nine"><div class="nineT">' + nineTeller(ch) + ' bu bölümü şöyle anlatıyor:</div><div class="nineQ">' + esc(nineText(S, ch)) + "</div>" +
    (lk.length ? '<div class="nineL">Mahallenin taktığı ad: <b>' + esc(lk.join(", ")) + "</b></div>" : "") + "</div>";
}
/* Bölümün özelliği: bu bölümde en çok gelişen özellik */
function starStatHtml(a, b) {
  var best = null;
  STATS.forEach(function (k) { var d = b[k] - a[k]; if (d > 0 && (!best || d > best.d)) best = { k: k, d: d }; });
  if (!best) return "";
  return '<div class="starStat"><span class="ssL">BU BÖLÜMÜN ÖZELLİĞİ</span><span class="ssI">' + STAT_ICONS[best.k] + '</span><b>' + esc(best.k) + "</b><em>+" + best.d + "</em><small>" + esc(TUT_STATS[best.k] || "") + "</small></div>";
}
function traitEffect(t) {
  var b = (TRAITS[t] || {}).bonus || {};
  return Object.keys(b).map(function (k) { return STAT_ICONS[k] + " “" + k + "” kontrollerinde hedef −" + b[k]; }).join(" · ");
}
function traitCardHtml(t) {
  var fx = traitEffect(t);
  return '<div class="tCard"><b>🏅 ' + esc(t) + "</b><div>" + esc((TRAITS[t] || {}).desc || "") + "</div>" + (fx ? '<div class="tFx">' + esc(fx) + "</div>" : "") + "</div>";
}
function itibarNoteHtml(ch) {
  if (!S.family) return "";
  var n = (S.itibarNote || {})[ch], why = (S.destekWhy || {})[ch], d = destekOf(S), lost = n === -1;
  var itN = S.stats["İtibar"], itE = CHAPTERS[ch].expected, glN = S.stats["Gönül"], glE = Math.round(statNorm("Gönül", ch));
  var itTxt = "İtibarın " + itN + ", bu bölümde beklenen " + itE + "; ", glTxt = "Gönül değerin " + glN + ", beklenen " + glE + "; ";
  var reasonUp = { itibar: itTxt + "adın beklenenin üstünde, aile bunu duydu.", gonul: glTxt + "eve gönlünü verdin, aile bunu hissetti.", ikisi: itTxt + glTxt + "ikisi de beklenenin üstünde." };
  var reasonDown = { itibar: itTxt + "beklenenin belirgin altında kaldığı için aile desteği aşındı.", gonul: glTxt + "beklenenin belirgin altında kaldığı için aile desteği aşındı.", ikisi: itTxt + glTxt + "ikisi birlikte aile desteğini aşındırdı." };
  var head = n === 1 ? "Aile desteği yükseldi: <b>" + DESTEK[d] + "</b>. " + (reasonUp[why] || "")
    : n === -1 ? "Aile desteği düştü: <b>" + DESTEK[d] + "</b>. " + (reasonDown[why] || "")
    : "Aile desteğin: <b>" + DESTEK[d] + "</b>. " + (DESTEK_ALT[DESTEK[d]] || "");
  var pct = Math.round(DESTEK_ETKI[d] * 100), f = FAMILIES[S.family];
  var good = f.traits.filter(function (t) { return t.good; }), bad = f.traits.filter(function (t) { return !t.good; });
  var lines = good.map(function (t) {
    var cut = d < 2 ? " <small>(aile desteği " + DESTEK[d].toLowerCase() + " olduğu için yalnızca %" + pct + " etkili)</small>" : " <small>(tam etkili)</small>";
    return "<li>✓ <b>" + esc(t.name) + "</b>" + cut + "</li>";
  }).concat(bad.map(function (t) { return "<li>! <b>" + esc(t.name) + "</b> <small>(destek ne olursa olsun tam etkili)</small></li>"; }));
  var tip = d === 2 ? "Ailen arkanda: iyi huyları tam çalışıyor." : d === 1 ? "Aile mesafeli: iyi huyların etkisi azaldı, kötü huylar sürüyor. İtibar ve gönül yükselirse yeniden açılır." : "Aile küs: iyi huyların neredeyse etkisi kalmadı, kötü huylar sürüyor. Barışmak için itibar ve gönül gerek.";
  return '<h3 class="sectionTitle" style="font-size:18px">Aile durumu</h3><div class="kvWaits' + (lost || d === 0 ? " lost" : "") + '"><div class="kvWaitsT">🏠 ' + esc(S.family) + ' ailesi</div><div>' + head + "</div><div>" + tip + "</div><ul>" + lines.join("") + "</ul></div>";
}
function pctS(n) { return LANG === "en" ? n + "%" : "%" + n; }
function showPaywall() {
  var pr = Premium.price(), buy = Premium.isBusy() ? "Bekle…" : "Tam sürümü aç" + (pr ? " · " + esc(pr) : "");
  var old = document.getElementById("paywall"); if (old) old.remove();
  var m = document.createElement("div"); m.className = "modal"; m.id = "paywall";
  m.innerHTML = '<div class="modalCard"><h2>Hayat devam ediyor</h2><p>İlk ' + Premium.FREE_CH + ' bölüm ücretsizdi. Gerisini oynamak için tam sürümü tek seferlik satın alabilirsin. Reklam yok, abonelik yok.</p>' +
    (Premium.message() ? '<p class="muted">' + esc(Premium.message()) + "</p>" : "") +
    '<button class="primary" ' + (Premium.isBusy() ? "disabled " : "") + 'onclick="Premium.buy()">' + buy + "</button>" +
    '<button class="secondary" ' + (Premium.isBusy() ? "disabled " : "") + 'onclick="Premium.restore()">Satın alımı geri yükle</button>' +
    '<button class="secondary" onclick="document.getElementById(\'paywall\').remove()">Şimdilik değil</button></div>';
  document.body.appendChild(m);
}
Premium.onChange(function () {
  var pw = document.getElementById("paywall"); if (!pw) return;
  if (Premium.isUnlocked()) { pw.remove(); nextChapter(); } else showPaywall();
});
function nextChapter() { if (Premium.needsFor(S.ch + 1)) { showPaywall(); return; } var ch = S.ch + 1; S.ch = ch; S.chFlags = S.chFlags || {}; S.chFlags[ch] = S.flags.slice(); S.plan = buildPlan(S, ch); S.pi = 0; S.chStart[ch] = cloneStats(); S.chTraits[ch] = S.traits.slice(); S.screen = "event"; render(); }

/* ── final ── */
function barsHtml() {
  var max = Math.max(60, Math.max.apply(null, STATS.map(function (k) { return S.stats[k]; })));
  return '<div class="bars">' + STATS.map(function (k) {
    return '<div class="bar"><span>' + STAT_ICONS[k] + " " + k + '</span><div class="track"><div class="fill" style="width:' + Math.round(100 * S.stats[k] / max) + '%"></div></div><b>' + S.stats[k] + "</b></div>";
  }).join("") + "</div>";
}
/* Mezar taşı: bu hayatta açılan kapılar ve onları neyin açtığı (açılmayanlar gösterilmez) */
function unlockReason(u) {
  if (u.type === "flag") return "📜 " + (FLAG_LABELS[u.key] || "Eski bir seçimin");
  if (u.type === "voice") return STAT_ICONS[u.key] + " Bu seçeneği " + u.key + " açtı";
  if (u.type === "stat") return STAT_ICONS[u.key] + " " + (u.key === "İtibar" ? "İtibarın sayesinde" : u.key + " sayesinde");
  if (u.type === "varlik") return "💰 Cebin " + u.key + " olduğu için";
  if (u.type === "destek") return "🏠 Ailen arkanda olduğu için";
  return "🏅 “" + u.key + "” rozeti sayesinde";
}
function doorsHtml() {
  var doors = S.log.filter(function (l) { return l.unlock; });
  if (!doors.length) return "";
  return '<h3 class="sectionTitle" style="font-size:18px">Açılan kapılar</h3><div class="logList">' + doors.map(function (l) {
    return '<div class="logItem"><small>' + esc(l.age) + " · " + esc(l.title) + " · " + esc(unlockReason(l.unlock)) + "</small>" + esc(l.choice) + "</div>";
  }).join("") + "</div>";
}
function lifeLog() {
  return S.flags.filter(function (f) { return FLAG_LABELS[f]; }).map(function (f) { return '<div class="logItem">📜 ' + esc(FLAG_LABELS[f]) + "</div>"; }).join("") + highlights(null, 4);
}
function lifeAge() { return S.dead ? S.dead.age : S.ch === 10 && S.endAge ? ageDisp(S.endAge + " yaş") : CHAPTERS[S.ch].endAge.toLowerCase(); }
function recordLife() {
  if (S.recorded) return; S.recorded = true;
  var m = loadMeta(), a = archetype(S);
  m.seen = m.seen || {}; (S.plan || []).slice(0, (S.pi || 0) + 1).forEach(function (id) { m.seen[id] = (m.seen[id] || 0) + 1; }); SEEN_EVENTS = m.seen;
  m.lives++; m.titles[a.title] = (m.titles[a.title] || 0) + 1;
  if (S.dead) m.deaths.push({ cause: S.dead.cause, age: S.dead.age, title: S.dead.title, family: S.family, arch: a.title });
  saveMeta(m); save();
}
function renderFinal() {
  sndOnce("final-" + (S.dead ? 1 : 0) + "-" + (S.ch || 0), function () { if (S.dead) Snd.toll(); else Snd.life(); });
  recordLife();
  var a = archetype(S), gender = S.gender === "kiz" ? "Kız" : "Erkek", dead = S.dead;
  var C = CHAPTERS[S.ch], before = S.chTraits[S.ch] || [];
  var gained = S.traits.filter(function (t) { return before.indexOf(t) < 0; });
  var head = dead ? art(sceneSrcs(curEvent(S).id), "🪦", "HAYAT SONA ERDİ · " + dead.age, dead.title, dead.cause)
    : art(sceneSrcs(C.endImg), "📜", "BÖLÜM " + ROMAN[S.ch] + " TAMAMLANDI", C.endAge, C.endText);
  shell(dead ? "Mezar Taşı" : "Hayat Kartı", head,
    '<div class="finalCard' + (dead ? " grave" : "") + '"><div class="k">' + (dead ? "MAKARYA · MEZAR TAŞI" : "MAKARYA · HAYAT KARTI") + "</div><h2>" + esc(a.title) + "</h2><p><b>" + esc(S.family) + " ailesi · " + gender + " · " + esc(lifeAge()) + " · 💰 " + TIERS[varlikOf(S)] + "</b></p><p>" + esc(dead ? dead.cause : a.prophecy) + "</p>" + (dead ? '<p class="taziye">' + esc(taziyeText(S)) + "</p>" : "") + ((S.lakaplar || []).length ? '<p class="lakaplar">Burada ' + esc(S.lakaplar.slice(-3).map(function (l) { return "“" + l.n + "”"; }).join(", ")) + " yatıyor. Hepsi aynı kişiydi.</p>" : "") + "</div>" +
    '<button class="primary" onclick="shareCard()">📤 KARTI PAYLAŞ</button>' +
    '<h3 class="sectionTitle" style="font-size:18px">Özelliklerin</h3>' + barsHtml() +
    '<h3 class="sectionTitle" style="font-size:18px">Rozetler</h3>' +
    (S.traits.length ? '<div class="chips">' + S.traits.map(function (t) { return '<span class="chip">' + (gained.indexOf(t) >= 0 ? "🆕 " : "🏅 ") + esc(t) + "</span>"; }).join("") + "</div>" : '<div class="muted">Hiç rozet kazanılmadı. Bu da bir tarz.</div>') +
    doorsHtml() +
    '<h3 class="sectionTitle" style="font-size:18px">Hayat kaydı</h3><div class="logList">' + (lifeLog() || '<div class="muted">Sakin bir çocukluk.</div>') + "</div>" +
    '<h3 class="sectionTitle" style="font-size:18px">Bölüm ' + ROMAN[S.ch] + " gelişimi</h3>" + compareHtml(S.chStart[S.ch] || cloneStats(), cloneStats()) +
    '<button class="secondary" onclick="newLife()">🎲 YENİ HAYAT</button>');
}
function newLife() { clearSave(); S = newState(); CUR = null; S.screen = "start"; render(); }

function wrapText(ctx, text, x, y, maxW, lh) {
  var words = String(text).split(" "), line = "", lines = [];
  words.forEach(function (w) { var t = line ? line + " " + w : w; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; });
  if (line) lines.push(line);
  lines.forEach(function (l, i) { ctx.fillText(l, x, y + i * lh); });
  return y + lines.length * lh;
}
function shareCard() {
  var a = archetype(S), W = 1080, H = 1350, dead = S.dead;
  var cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  var ctx = cv.getContext("2d");
  function draw(img) {
    ctx.fillStyle = "#1d1915"; ctx.fillRect(0, 0, W, H);
    var IH = 620;
    if (img) {
      var r = Math.max(W / img.width, IH / img.height), iw = img.width * r, ih = img.height * r;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, IH); ctx.clip();
      ctx.drawImage(img, (W - iw) / 2, (IH - ih) / 2, iw, ih); ctx.restore();
      var g = ctx.createLinearGradient(0, 340, 0, IH); g.addColorStop(0, "rgba(29,25,21,0)"); g.addColorStop(1, "rgba(29,25,21,1)");
      ctx.fillStyle = g; ctx.fillRect(0, 340, W, IH - 340);
    }
    ctx.textAlign = "center";
    var y = 660;
    ctx.fillStyle = "#d8b16a"; ctx.font = "900 30px sans-serif"; ctx.fillText(dead ? "MAKARYA · MEZAR TAŞI" : "MAKARYA · HAYAT KARTI", W / 2, y);
    ctx.fillStyle = "#fff"; ctx.font = "900 84px Georgia, serif";
    y = wrapText(ctx, a.title, W / 2, y + 95, 960, 90);
    ctx.fillStyle = "#e7dbc4"; ctx.font = "700 32px sans-serif";
    ctx.fillText(S.family + " ailesi · " + (S.gender === "kiz" ? "Kız" : "Erkek") + " · " + lifeAge(), W / 2, y + 4);
    y += 70;
    ctx.fillStyle = "#f3e6c8"; ctx.font = "italic 38px Georgia, serif";
    y = wrapText(ctx, "“" + (dead ? dead.cause : a.prophecy) + "”", W / 2, y, 900, 50);
    var top = STATS.slice().sort(function (p, q) { return S.stats[q] - S.stats[p]; }).slice(0, 3);
    y += 36;
    ctx.fillStyle = "#d8b16a"; ctx.font = "700 30px sans-serif";
    ctx.fillText(top.map(function (k) { return (STAT_ICONS[k] || "") + " " + k + " " + S.stats[k]; }).join("    "), W / 2, y);
    y += 56;
    var tr = S.traits.slice(-3);
    if (tr.length) { ctx.fillStyle = "#c9bca4"; ctx.font = "700 28px sans-serif"; y = wrapText(ctx, tr.map(function (t) { return "🏅 " + t; }).join("   "), W / 2, y, 940, 38); }
    if ((S.lakaplar || []).length) { ctx.fillStyle = "#e7dbc4"; ctx.font = "italic 28px Georgia, serif"; wrapText(ctx, "Mahalle ona " + S.lakaplar.slice(-2).map(function (l) { return "“" + l.n + "”"; }).join(", ") + " dedi.", W / 2, y + 8, 940, 36); }
    ctx.fillStyle = "#d8b16a"; ctx.font = "800 30px sans-serif"; ctx.fillText("Arkandan ne diyecekler?", W / 2, H - 78);
    ctx.fillStyle = "#8f836f"; ctx.font = "700 26px sans-serif"; ctx.fillText("dygrogrand.github.io/Makarya", W / 2, H - 36);
    cv.toBlob(function (blob) {
      if (!blob) return;
      var file = new File([blob], "makarya-hayat-karti.png", { type: "image/png" });
      var cap = window.Capacitor, plug = cap && cap.Plugins;
      if (cap && cap.isNativePlatform && cap.isNativePlatform() && plug && plug.Filesystem && plug.Share) {
        var rd = new FileReader();
        rd.onload = function () {
          var b64 = String(rd.result).split(",")[1];
          plug.Filesystem.writeFile({ path: "makarya-hayat-karti.png", data: b64, directory: "CACHE" })
            .then(function (r) { return plug.Share.share({ title: "Makarya", text: "Makarya'da " + a.title + " oldum. Arkandan ne diyecekler?", url: r.uri }); })
            .catch(function () {});
        };
        rd.readAsDataURL(blob);
        return;
      }
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: "Makarya", text: "Makarya'da " + a.title + " oldum. Arkandan ne diyecekler?" }).catch(function () {});
          return;
        }
      } catch (e) {}
      var url = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = url; link.download = "makarya-hayat-karti.png"; document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }, "image/png");
  }
  var srcs = dead ? sceneSrcs(curEvent(S).id).concat(famSrcs(S.family)) : famSrcs(S.family), img = new Image(), k = 0;
  img.onload = function () { draw(img); };
  img.onerror = function () { k++; if (k < srcs.length) img.src = srcs[k]; else draw(null); };
  img.src = srcs[0];
}

/* ── pencereler ── */
function modal(html) {
  var m = document.createElement("div"); m.className = "modal";
  m.onclick = function (ev) { if (ev.target === m) m.remove(); };
  m.innerHTML = '<div class="modalCard">' + html + '<button class="primary" onclick="this.closest(\'.modal\').remove()">KAPAT</button></div>';
  document.body.appendChild(m);
}
function showCharacter() {
  if (!S.family) { modal("<h2>Karakterin</h2><p>Önce hayata atılman gerekiyor.</p>"); return; }
  var f = FAMILIES[S.family];
  var fam = f.traits.map(function (t) { return '<div class="famTrait ' + (t.good ? "good" : "bad") + '"><span>' + esc(t.name) + "<small>" + esc(t.desc) + "</small></span></div>"; }).join("");
  var tr = S.traits.length ? S.traits.map(traitCardHtml).join("")
    : '<div class="muted">Henüz kazanılmış rozet yok. Zor seçimler ve kritik başarılar rozet kazandırır.</div>';
  var d = destekOf(S);
  modal("<h2>Karakterin</h2><p>" + esc(S.family) + " ailesi · " + (S.gender === "kiz" ? "Kız" : "Erkek") + " · " + S.traits.length + " rozet</p>" +
    '<div class="pvRow">' + pvChip(d === 2 ? "pvHelp" : d === 1 ? "pvSure" : "pvHurt", "🏠 Aile desteği: <b>" + DESTEK[d] + "</b> <small>" + esc(DESTEK_ALT[DESTEK[d]] || "") + "</small>") +
    pvChip("pvSure", "💰 Maddi durum: <b>" + TIERS[varlikOf(S)] + "</b> <small>" + esc(TIER_ALT[TIERS[varlikOf(S)]] || "") + "</small>") + "</div>" +
    ((S.lakaplar || []).length ? '<div class="muted">Mahallenin taktığı adlar: ' + esc(S.lakaplar.map(function (l) { return l.n; }).join(", ")) + "</div>" : "") +
    "<h3>Özelliklerin</h3>" + barsHtml() + "<h3>Ailenden gelen huylar</h3>" + fam + "<h3>Kazanılan rozetler</h3>" + tr +
    (S.flags.length ? "<h3>Hafıza</h3>" + lifeLog() : ""));
}
function showGraveyard() {
  var m = loadMeta();
  var titles = Object.keys(m.titles).sort(function (a, b) { return m.titles[b] - m.titles[a]; });
  modal("<h2>Koleksiyon</h2><p>" + m.lives + " hayat yaşandı · " + m.deaths.length + " erken veda · " + titles.length + " farklı karakter</p>" +
    (m.deaths.length ? "<h3>🪦 Ölüm koleksiyonu</h3>" + m.deaths.slice().reverse().map(function (d) {
      return '<div class="tCard"><b>' + esc(d.age) + " · " + esc(d.title) + "</b><div>" + esc(d.cause) + " (" + esc(d.family) + " ailesi, " + esc(d.arch) + ")</div></div>";
    }).join("") : "") +
    (titles.length ? "<h3>🎭 Açılan karakterler</h3><div class=\"chips\">" + titles.map(function (t) { return '<span class="chip">' + esc(t) + (m.titles[t] > 1 ? " ×" + m.titles[t] : "") + "</span>"; }).join("") + "</div>" : ""));
}
function showRules() {
  modal("<h2>Nasıl oynanır?</h2>" + '<button class="secondary" onclick="showTutorial()">📖 Tanıtımı baştan aç</button>' +
    "<p><b>Seçimler.</b> Her olayda bir seçim yaparsın. Bazıları kesin sonuç verir, bazıları zar ya da mini oyun ister.</p>" +
    "<p><b>Zar.</b> 20 yüzlü zar atılır. Hedef sayıya ya da üstüne atarsan başarırsın. 20 her zaman kritik başarı, 1 her zaman kritik hatadır.</p>" +
    "<p><b>Hedef nasıl belirlenir?</b> Zorluk, ilgili özelliğin, ailenin etkisi ve kazandığın rozetler hedefi yukarı ya da aşağı çeker. Zar ekranında her kalemi tek tek görürsün.</p>" +
    "<p><b>Risk ve ödül.</b> Zor seçimler başarılırsa daha fazla özellik puanı kazandırır ve rozet açar; kritik başarı en büyük kazancı getirir. Başarısızlık puan kazandırmaz, kritik başarısızlıkta ise puan kaybedersin.</p>" +
    "<p><b>Özellikler ve rozetler.</b> Dokuz özelliğin (Akıl, Çene, Gönül…) zarı belirler: bir özellik o yaştaki olağan seviyesinin her 4 puan üstündeyse hedef 1 düşer, her 4 puan altındaysa 1 yükselir. Cesaret ayrıca hayatında yol değiştiren zarlarda hedefi 5'e kadar düşürür. Kazandığın rozetler hedefleri ayrıca düşürür ve ileride yeni seçeneklerin kilidini açar (🔒).</p>" +
    "<p><b>Hafıza.</b> Bazı seçimler unutulmaz; yıllar sonra karşına çıkar.</p>" +
    "<p><b>Lakap.</b> Bazı kritik hatalar mahallenin diline düşer: sana bir ad takılır, bölüm sonunda babaannen anar, mezar taşına yazılır.</p>" +
    "<p><b>İtibar.</b> Mahallede adının nasıl anıldığı. Yüksek itibar kefil ve referans gerektiren kapıları açar, bölüm sonunda küs ailenle barıştırır, başın belaya girince mahalleyi arkana alır. Düşük itibar aile desteğini aşındırır.</p>" +
    "<p><b>Her hayat farklı.</b> Her bölümde olaylar geniş bir havuzdan seçilir; iki hayat birbirinin aynısı olmaz.</p>" +
    "<p><b>Ölüm.</b> 18 yaşından sonra hayat biraz daha kırılgan: ☠️ işaretli seçenekler ölüm riski taşır ve yüzdesi her zaman görünür; yaş ilerledikçe arka planda küçük bir risk de vardır. Sağlıklı alışkanlıklar ve Dayanıklılık bu riski düşürür. Her hayat bir mezar taşıyla biter ve koleksiyona girer.</p>" +
    "<p><b>Hatlar.</b> Meslek, evlilik, çocuk ve geçmiş seçimlerin, önüne çıkacak olayları değiştirir.</p>" +
    "<p><b>Kayıt.</b> Oyun otomatik kaydedilir. Seçimler geri alınamaz: zar atıldığı ya da mini oyun başladığı an karar verilmiş olur.</p>");
}

/* ── mini oyunlar ── */
function stopMini() {
  MG.timers.forEach(function (t) { clearTimeout(t); clearInterval(t); });
  MG.timers = []; if (MG.raf) cancelAnimationFrame(MG.raf); MG.raf = null;
}
function later(fn, ms) { MG.timers.push(setTimeout(fn, ms)); }

/* ── mini oyun "juice": dosya indirmeden anlık sentezlenen ses + ekran tepkisi ── */
function mgTone(freq, dur, type, gain) { Snd.tone(freq, dur, type, gain); }
function mgHit(comboN) { mgTone(500 + Math.min(comboN || 1, 6) * 60, 0.16, "sine", 0.17); }
function mgMiss() { mgTone(150, 0.22, "sawtooth", 0.12); }
function mgGo() { mgTone(720, 0.05, "square", 0.05); }
function mgFlash(st, ok) {
  if (!st) return;
  st.classList.remove("mgFlashGood", "mgFlashBad"); void st.offsetWidth;
  st.classList.add(ok ? "mgFlashGood" : "mgFlashBad");
}
function finishMini(score) {
  if (MG.done || S.screen !== "minigame") return;
  MG.done = true; stopMini();
  score = clamp(score, 0, 1);
  CUR.mini = score;
  CUR.res = applyOutcome(S, CUR.e, CUR.c, miniOutcome(score)); commit();
  later(function () { render(); }, 350);
}
function renderMini() {
  var e = CUR.e, c = CUR.c, m = c.mini;
  MG.assist = miniAssist(S, e, c); MG.done = false;
  var pct = Math.round(MG.assist * 100);
  var help = pct > 0 ? "Karakterin bu oyunu %" + pct + " kolaylaştırıyor." : pct < 0 ? "Bu iş karakterini zorluyor: %" + (-pct) + " daha zor." : "Karakterin bu oyunda ne avantajlı ne dezavantajlı.";
  shell("Mini Oyun", art(sceneSrcs(e.id), e.icon, "MİNİ OYUN · " + c.stat, m.title, e.title),
    '<div class="mgStage" id="mg"><div class="mgTitle">' + esc(m.title) + '</div><div class="mgHint">' + esc(m.hint) + "</div>" +
    '<div class="muted">' + STAT_ICONS[c.stat] + " " + esc(c.stat) + " " + S.stats[c.stat] + " · " + esc(help) + "</div>" +
    '<button class="mgBig" onclick="startMini()">BAŞLA</button></div>' +
    (S.lock ? "" : '<button class="secondary" onclick="S.screen=\'event\';render()">Vazgeç</button>'));
}
function startMini() {
  if (!S.lock) { S.lock = { idx: CUR.idx }; S.screen = "minigame"; save(); }
  var m = CUR.c.mini, st = document.getElementById("mg");
  var back = st.parentNode.querySelector(".secondary"); if (back) back.remove();
  ({ timing: mgTiming, collect: mgCollect, simon: mgSimon, trace: mgTrace, duel: mgDuel, lie: mgLie, diff: mgDiff,
     fight: mgFight, hidden: mgHidden, tower: mgTower }[m.type] || mgTiming)(st, MG.assist, m);
}
/* Zamanlama: 5 turluk seri, her tur biraz hızlanır/daralır; art arda tutturmak kombo katar */
function mgTiming(st, a, m) {
  var ROUNDS = 5, results = [], combo = 0;
  function dotsHtml() {
    var out = "";
    for (var i = 0; i < ROUNDS; i++) {
      out += i < results.length ? '<i class="' + (results[i] >= 0.68 ? "hit" : "miss") + '"></i>'
        : i === results.length ? '<i class="cur"></i>' : "<i></i>";
    }
    return out;
  }
  function playRound() {
    var round = results.length + 1;
    var speed = 1 + (round - 1) * 0.14;
    var width = clamp(18 + a * 44 - (round - 1) * 2.6, 9, 62), left = 50 - width / 2;
    var roundDur = Math.max(2700, 5600 - (round - 1) * 320 - a * 500);
    st.innerHTML = '<div class="mgTitle">' + esc(m.title) + '</div><div class="mgDots" id="dots">' + dotsHtml() +
      '</div><div class="mgBar" id="bar"><div class="mgZone" style="left:' + left + "%;width:" + width +
      '%"></div><div class="mgNeedle" id="needle"></div></div><div class="mgStatus" id="ts">Tur ' + round + "/" + ROUNDS +
      (combo > 1 ? " · 🔥 Kombo ×" + combo : "") + '</div><button class="mgBig" id="stopBtn">DURDUR</button>';
    mgGo();
    var x = 0, dir = 1, last = performance.now(), v = (0.082 - a * 0.055) * speed, t0 = performance.now(), locked = false;
    function tick(now) {
      if (locked) return;
      var dt = Math.min(32, now - last); last = now;
      x += dir * dt * v; if (x >= 100) { x = 100; dir = -1; } if (x <= 0) { x = 0; dir = 1; }
      var n = document.getElementById("needle"); if (n) n.style.left = x + "%";
      if (now - t0 >= roundDur) { locked = true; resolveRound(x, false); return; }
      MG.raf = requestAnimationFrame(tick);
    }
    MG.raf = requestAnimationFrame(tick);
    function stopNow() { if (locked) return; locked = true; resolveRound(x, true); }
    document.getElementById("stopBtn").onclick = stopNow;
    document.getElementById("bar").onclick = stopNow;
    function resolveRound(finalX, tapped) {
      var d = Math.abs(finalX - 50), half = width / 2;
      var base = d <= half ? 0.7 + 0.3 * (1 - d / half) : Math.max(0, 0.6 - (d - half) / 40);
      if (!tapped) base = Math.min(base, 0.3);
      var hit = base >= 0.68;
      if (hit) { combo++; base = clamp(base + Math.min(combo - 1, 3) * 0.03, 0, 1); mgHit(combo); }
      else { combo = 0; mgMiss(); }
      mgFlash(st, hit);
      results.push(base);
      later(function () { if (results.length < ROUNDS) playRound(); else finish(); }, 480);
    }
  }
  function finish() {
    var avg = results.reduce(function (s, v) { return s + v; }, 0) / results.length;
    var allHit = results.every(function (v) { return v >= 0.68; });
    finishMini(allHit ? 1 : avg);
  }
  playRound();
}
function mgCollect(st, a, m) {
  var n = 5, limit = 4200 + a * 3500, got = 0, t0 = performance.now();
  st.innerHTML = '<div class="mgTitle">' + esc(m.title) + '</div><div class="mgField" id="field"></div><div class="mgStatus" id="cs"></div>';
  var field = document.getElementById("field"), placed = [];
  for (var i = 0; i < n; i++) {
    var px, py, tries = 0;
    do { px = 4 + Math.random() * 78; py = 4 + Math.random() * 66; tries++; }
    while (tries < 30 && placed.some(function (p) { return Math.abs(p[0] - px) < 16 && Math.abs(p[1] - py) < 22; }));
    placed.push([px, py]);
    var b = document.createElement("button"); b.className = "mgPiece"; b.textContent = m.piece || "🧩";
    b.style.left = px + "%"; b.style.top = py + "%";
    b.onclick = function () {
      this.remove(); got++;
      if (got === n) { var t = (performance.now() - t0) / limit; finishMini(t < 0.4 ? 1 : t < 0.6 ? 0.8 : t < 0.85 ? 0.6 : 0.5); }
    };
    field.appendChild(b);
  }
  MG.timers.push(setInterval(function () {
    var left = Math.max(0, limit - (performance.now() - t0)), cs = document.getElementById("cs");
    if (cs) cs.textContent = (n - got) + " parça kaldı · " + (left / 1000).toFixed(1) + " sn";
    if (left <= 0) finishMini(got / n * 0.45);
  }, 100));
}
/* Ninni ritmi: ışık parladığı anda dokun */
/* Kalabalıkta ilerle: şerit değiştirerek engellerden kaç */
/* Sırayı tekrarla */
function mgSimon(st, a, m) {
  var items = (m.items && m.items.length === 4) ? m.items : ["🥪", "🧃", "🍫", "🥯"], len = clamp(5 - Math.round(a * 3), 3, 6), show = 620 + a * 400;
  var seq = []; for (var i = 0; i < len; i++) seq.push(Math.floor(Math.random() * 4));
  st.innerHTML = '<div class="mgTitle">' + esc(m.title) + '</div><div class="mgSimon" id="sg">' +
    items.map(function (x, i) { return '<button class="mgTile" data-i="' + i + '" disabled>' + x + "</button>"; }).join("") +
    '</div><div class="mgStatus" id="ss">Dinle: ' + len + ' ürün</div>';
  var tiles = document.querySelectorAll("#sg .mgTile");
  seq.forEach(function (x, k) {
    later(function () { tiles[x].classList.add("lit"); later(function () { tiles[x].classList.remove("lit"); }, show * 0.7); }, 700 + k * show);
  });
  later(function () {
    document.getElementById("ss").textContent = "Şimdi sen söyle!";
    var pos = 0, t0 = performance.now();
    Array.prototype.forEach.call(tiles, function (b) {
      b.disabled = false;
      b.onclick = function () {
        var i = +b.getAttribute("data-i");
        b.classList.add("lit"); setTimeout(function () { b.classList.remove("lit"); }, 150);
        if (i !== seq[pos]) { finishMini(pos / len * 0.66); return; }
        pos++;
        document.getElementById("ss").textContent = pos + " / " + len;
        if (pos === len) finishMini(1);
      };
    });
  }, 700 + len * show + 200);
}

/* Poker yüzü: parmağı gezinen dairenin içinde tut */
/* Harfi çiz: kesikli çizgiyi tek hamlede takip et */
var TRACE_SHAPES = {
  harf: [[40, 175], [40, 30], [150, 125], [260, 30], [260, 175]],
  imza: [[30, 150], [60, 60], [90, 150], [125, 70], [160, 145], [200, 75], [235, 140], [270, 95]],
  zigzag: [[30, 100], [90, 40], [150, 160], [210, 40], [270, 100]],
  s: [[240, 30], [60, 30], [60, 100], [240, 100], [240, 170], [60, 170]],
  duz: [[30, 100], [270, 100]],
  dalga: [[20, 100], [45, 55], [70, 100], [95, 145], [120, 100], [145, 55], [170, 100], [195, 145], [220, 100], [245, 55], [270, 100]],
  gulumse: [[40, 70], [60, 120], [100, 155], [150, 170], [200, 155], [240, 120], [260, 70]],
  yildiz: [[150, 20], [200, 175], [69, 79], [231, 79], [100, 175], [150, 20]],
  ok: [[30, 100], [240, 100], [190, 50], [240, 100], [190, 150]],
  ev: [[60, 170], [60, 90], [150, 25], [240, 90], [240, 170], [60, 170]]
};
function mgTrace(st, a, m) {
  /* Gerçekten izlemek gerekir: çizgiye çok yakın kalmak şart (tolerans dar), araya düşen boşluklar doldurulur */
  var P = TRACE_SHAPES[m.shape] || TRACE_SHAPES.harf, tol = clamp(6 + a * 6, 4.5, 8), cps = [];
  for (var s = 0; s < P.length - 1; s++) {
    var segLen = Math.hypot(P[s + 1][0] - P[s][0], P[s + 1][1] - P[s][1]), n = Math.max(4, Math.ceil(segLen / 5));
    for (var k = 0; k < n; k++) { var u = k / n; cps.push([P[s][0] + (P[s + 1][0] - P[s][0]) * u, P[s][1] + (P[s + 1][1] - P[s][1]) * u]); }
  }
  cps.push(P[P.length - 1]);
  var pts = P.map(function (p) { return p.join(","); }).join(" ");
  st.innerHTML = '<div class="mgTitle">' + esc(m.title) + '</div><svg class="mgTrace" id="tsvg" viewBox="0 0 300 200"><polyline points="' + pts +
    '" class="guide"/><circle cx="' + P[0][0] + '" cy="' + P[0][1] + '" r="9" class="startDot"/><polyline id="ink" points="" class="ink"/></svg><div class="mgStatus" id="ts">Yeşil noktadan başla</div>';
  var svg = document.getElementById("tsvg"), ink = document.getElementById("ink"), drawing = false, done = false, line = [], hit = [], off = 0, nProbe = 0, t0 = 0;
  svg.style.touchAction = "none";
  function toV(ev) { var r = svg.getBoundingClientRect(); return [(ev.clientX - r.left) * 300 / r.width, (ev.clientY - r.top) * 200 / r.height]; }
  function add(p) {
    var lp = line.length ? line[line.length - 1] : null;
    if (lp) { var dd = Math.hypot(p[0] - lp[0], p[1] - lp[1]), steps = Math.ceil(dd / 2.5); for (var q = 1; q < steps; q++) probe([lp[0] + (p[0] - lp[0]) * q / steps, lp[1] + (p[1] - lp[1]) * q / steps]); }
    line.push(p); probe(p);
    ink.setAttribute("points", line.map(function (q) { return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join(" "));
  }
  function probe(p) {
    var best = 1e9; nProbe++;
    cps.forEach(function (c, i) { var d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d < tol) hit[i] = true; if (d < best) best = d; });
    if (best > tol * 1.15) off++;
    var cov = hit.filter(Boolean).length / cps.length;
    document.getElementById("ts").textContent = "Tamamlanan %" + Math.round(cov * 100);
  }
  function end() {
    if (done || !drawing) return; done = true; drawing = false;
    var cov = hit.filter(Boolean).length / cps.length, prec = nProbe ? 1 - off / nProbe : 0;
    var fast = performance.now() - t0 < 4000 ? 0.03 : 0;
    /* çizgiden uzaklaşmak puanı doğrudan düşürür: kapsama × isabet */
    finishMini(Math.min(1, cov * Math.pow(prec, 1.5) + fast - 0.02));
  }
  svg.onpointerdown = function (ev) { if (done) return; ev.preventDefault(); drawing = true; t0 = t0 || performance.now(); try { svg.setPointerCapture(ev.pointerId); } catch (e) {} add(toV(ev)); };
  svg.onpointermove = function (ev) { if (drawing) add(toV(ev)); };
  svg.onpointerup = svg.onpointercancel = end;
  later(function () { if (!done) { drawing = true; end(); } }, 9000);
}

/* Pazarlık: karşı tarafın sabrı biterken doğru fiyatı bul */
/* Kartları hızla ayır */
/* Nefes: daire büyürken basılı tut, küçülürken bırak */
/* Denge: kayan şeyin altında tepsiyi tut */
/* ── Tanıtım: her yeni oyunda sorulur, "?" menüsünden de açılır ── */
var TUT_STATS = {
  "Akıl": "Düşünmek, hesaplamak, sınav ve plan.",
  "Çene": "İkna etmek, pazarlık, laf yetiştirmek.",
  "Kurnazlık": "Açık bulmak, kestirmeden gitmek.",
  "Cesaret": "Risk almak, öne çıkmak, ilk adımı atmak.",
  "Pişkinlik": "Utanmadan sahneye çıkmak; yüzün kızarmaz.",
  "İtibar": "Mahallede adının nasıl anıldığı. Kefil ve referans kapılarını açar, ailenle arandaki bağı etkiler.",
  "Gönül": "Sevmek, sevilmek, yakın olmak. Aşk, evlilik, çocuk ve dostluk sınavları onda.",
  "Dayanıklılık": "Sabır, yorgunluğa direnmek ve uzun yaşamak.",
  "Sosyal Radar": "İnsanları ve odayı okumak; kim kime kızgın, ilk sen bilirsin."
};
function tutMockCard() {
  return '<div class="tutMock"><div class="tutEv"><small>ÖRNEK OLAY · 9 YAŞ</small><b>Top Komşunun Bahçesinde</b><span>Top, huysuz komşunun bahçesine düştü. Komşu pencerede. Arkadaşların sana bakıyor.</span></div>' +
    '<div class="choice tutChoice"><div class="choiceIcon">🗣️</div><div class="choiceMain"><b>Kapıyı çal, topu iste</b>' +
    '<small><i class="tutN">1</i>Orta · 🗣️ Çene · Hedef 11+</small>' +
    pvRow('<i class="tutN">2</i>Lehine', [pvChip("pvHelp", "🏠 insan okumak sende doğal")]) +
    pvRow('<i class="tutN">3</i>Aleyhine', [pvChip("pvHurt", "🗣️ Zayıf “Çene”")]) +
    pvRow('<i class="tutN">4</i>Başarırsan', [pvChip("pvSure", "🗣️ Çene <b>+3</b> <span class=\"pvDim\">(kritik +5)</span>")]) +
    '</div><div class="chance"><i class="tutN">5</i>%50<small>şans</small></div></div></div>';
}
var TUT_PAGES = [
  { t: "Bir hayat, zarla", h: function () {
    return "<p>Makarya'da doğuyorsun. Aileni zar seçer; gerisini sen. Doğumdan son sözüne kadar her bölümde karşına olaylar çıkar ve her olayda bir seçim yaparsın.</p>" +
      "<p>Bazı seçimlerin sonucu <b>kesindir</b> (✓). Bazılarında <b>zar</b> atılır, bazılarında kısa bir <b>mini oyun</b> oynarsın (🎮).</p>" +
      "<p><b>Seçimler geri alınmaz.</b> Oyun her adımı kaydeder; zar atıldığı an karar verilmiş olur.</p>" +
      '<div class="tutLine">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (i) { return "<span>" + ROMAN[i] + "</span>"; }).join("") + '</div><div class="tutLineL"><span>Doğum</span><span>Son söz</span></div>';
  } },
  { t: "Dokuz özelliğin", h: function () {
    return "<p>Her zar bir özelliği sınar. Ailen bazılarını baştan güçlü verir; seçimlerin onları büyütür ya da küçültür.</p>" +
      '<div class="tutStats">' + STATS.map(function (k) { return '<div><b>' + STAT_ICONS[k] + " " + k + "</b><span>" + TUT_STATS[k] + "</span></div>"; }).join("") + "</div>";
  } },
  { t: "Bir seçenek nasıl okunur?", h: function () {
    return tutMockCard() + '<ol class="tutList">' +
      "<li><b>Zorluk ve özellik.</b> Bu seçenek Çene'yi sınar. Zar 11 ya da üstü gelirse başarırsın.</li>" +
      "<li><b>Lehine.</b> Hedefi düşüren şeyler: güçlü özelliğin, ailen, rozetlerin.</li>" +
      "<li><b>Aleyhine.</b> Hedefi yükselten şeyler: zayıf olduğun özellik, ailenin bir huyu.</li>" +
      "<li><b>Başarırsan.</b> Kazanacakların: özellik puanı, bazen bir rozet ya da kalıcı bir hafıza.</li>" +
      "<li><b>Şans.</b> Bu hedefle başarma ihtimalin. Seçmeden önce görürsün.</li></ol>";
  } },
  { t: "Zar atınca ne olur?", h: function () {
    return "<p>Yukarıdaki seçeneği seçtin ve 20 yüzlü zar atıldı:</p>" +
      '<div class="tutOut"><div class="o crit"><b>20 · Kritik başarı</b>Komşu topu kendisi getirdi, bir de kurabiye verdi. <em>Çene +5</em></div>' +
      '<div class="o win"><b>11–19 · Başarı</b>Komşu söylene söylene topu verdi. <em>Çene +3</em></div>' +
      '<div class="o fail"><b>2–10 · Başarısız</b>Kapıyı çaldın, kimse açmadı. Puan yok; hikâye devam eder.</div>' +
      '<div class="o bad"><b>1 · Kritik hata</b>Kapıyı çalarken saksıyı devirdin. <em>Çene −1</em></div></div>' +
      "<p>Zor seçenekler daha çok kazandırır ve rozet açabilir. Kolay ve kesin seçenekler güvenlidir ama az kazandırır.</p>";
  } },
  { t: "Hafıza ve rozetler", h: function () {
    return "<p><b>Hafıza.</b> Bazı seçimler unutulmaz. Yıllar sonra karşına yeni bir seçenek olarak çıkar:</p>" +
      '<div class="tutRib"><span class="pvRib">📜 Geçmişten açıldı · Vazo davasında kediyi suçladı.</span></div>' +
      "<p>Bazen güçlü bir özelliğin olayın içinde bir şey fark eder ve yeni bir seçenek açar:</p>" +
      '<div class="tutRib"><span class="pvRib">👀 Bu seçeneği Sosyal Radar açtı</span></div>' +
      "<p><b>Rozetler.</b> Zor işleri başarınca rozet kazanırsın (🏅). Her rozet bir ya da iki özellikte hedefini düşürür.</p>" +
      '<div class="tutBar"><span class="topBtn tutGlow">☻</span><span class="tutBarT">Bölüm I · Ev</span><span class="topBtn">?</span></div>' +
      '<p class="tutPoint">👆 Özelliklerine, rozetlerine, aile desteğine, varlığına ve hafızana bakmak için her ekranın sol üstündeki <b>☻</b> düğmesine dokun. Kuralları <b>?</b> düğmesi açar.</p>';
  } },
  { t: "Büyük dönüm noktaları", h: function () {
    return "<p><b>Kavşaklar.</b> Hayatında on iki büyük dönüm noktası var. Kavşak ekranı gelince dur ve düşün: burada seçtiğin yol hayatının geri kalanını belirler. <span class=\"tutTag\">GERİ DÖNÜŞ YOK</span></p>" +
      "<p><b>Aile desteği.</b> Ailenin senden beklentileri var. Onlara ters düşen seçimler desteği azaltır; destek azalınca ailenin imkânları sana daha az akar. Her seçim bir vazgeçiştir.</p>" +
      "<p><b>Varlık.</b> Para burada bir sayı değil, bir kademedir: borçlu, kıt, orta, rahat, varlıklı. Yalnızca büyük olaylarda değişir.</p>" +
      "<p><b>Yolun.</b> Bir gün bir yola girersin. O yolu değiştirmek mümkün ama zordur.</p>" +
      "<p><b>Ölüm.</b> On sekizinden sonra hayat biraz kırılganlaşır; ☠️ işaretli seçenekler risk taşır ve yüzdesi her zaman görünür. Her hayat bir son sözle ve bir mezar taşıyla biter.</p>";
  } }
];
var TUT = null;
function showTutorialAsk() {
  var m = document.createElement("div"); m.className = "tutWrap";
  m.innerHTML = '<div class="tutCard ask"><div class="tutKick">YENİ BİR HAYAT</div><h2>Nasıl oynandığını görmek ister misin?</h2>' +
    "<p>Altı kısa sayfa: seçenekler, zar, özellikler, rozetler ve büyük dönüm noktaları. İstediğin an atlayabilirsin.</p>" +
    '<div class="row"><button class="secondary" id="tutSkip">Atla</button><button class="primary" id="tutGo">GÖSTER</button></div></div>';
  document.getElementById("app").appendChild(m);
  m.querySelector("#tutSkip").onclick = function () { m.remove(); };
  m.querySelector("#tutGo").onclick = function () { m.remove(); showTutorial(); };
}
function showTutorial() {
  document.querySelectorAll(".modal").forEach(function (x) { x.remove(); });
  var m = document.createElement("div"); m.className = "tutWrap";
  document.getElementById("app").appendChild(m);
  TUT = { el: m, p: 0 };
  tutRender();
}
function tutRender() {
  var p = TUT.p, pg = TUT_PAGES[p], last = p === TUT_PAGES.length - 1;
  TUT.el.innerHTML = '<div class="tutCard"><div class="tutTop"><div class="tutKick">NASIL OYNANIR · ' + (p + 1) + " / " + TUT_PAGES.length + '</div><button class="tutX" onclick="tutClose()" aria-label="Kapat">✕</button></div>' +
    "<h2>" + esc(pg.t) + '</h2><div class="tutBody">' + pg.h() + "</div>" +
    '<div class="tutDots">' + TUT_PAGES.map(function (_, i) { return '<i class="' + (i === p ? "on" : "") + '"></i>'; }).join("") + "</div>" +
    '<div class="row">' + (p ? '<button class="secondary" onclick="tutGo(-1)">Geri</button>' : '<button class="secondary" onclick="tutClose()">Atla</button>') +
    '<button class="primary" onclick="' + (last ? "tutClose()" : "tutGo(1)") + '">' + (last ? "HAYATA BAŞLA" : "İLERİ") + "</button></div></div>";
  var body = TUT.el.querySelector(".tutBody"); if (body) body.scrollTop = 0;
}
function tutGo(d) { TUT.p = Math.max(0, Math.min(TUT_PAGES.length - 1, TUT.p + d)); tutRender(); }
function tutClose() { if (TUT && TUT.el) TUT.el.remove(); TUT = null; }

/* Sayfaya sığmayan içerik için küçük "aşağı" tutamacı: panel taşıyorsa ve sonuna gelinmediyse görünür; dokununca aşağı kaydırır. */
function scrollHint() {
  var old = document.getElementById("scrollDn"); if (old) old.remove();
  var sc = document.querySelector("#app .screen"), pn = document.querySelector("#app .panel");
  if (!sc || !pn) return;
  var b = document.createElement("button"); b.id = "scrollDn"; b.type = "button"; b.setAttribute("aria-label", "Aşağı kaydır"); b.textContent = "⌄"; b.hidden = true;
  b.onclick = function () { pn.scrollBy({ top: Math.round(pn.clientHeight * 0.8), behavior: "smooth" }); };
  sc.appendChild(b);
  function upd() { b.hidden = !(pn.scrollHeight - pn.clientHeight > 40 && pn.scrollHeight - pn.scrollTop - pn.clientHeight > 40); }
  pn.addEventListener("scroll", upd, { passive: true }); setTimeout(upd, 60); setTimeout(upd, 500);
}
