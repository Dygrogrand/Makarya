/* Web sürümü için test kapısı: yalnızca web'de şifre sorar (mobil uygulamada sorulmaz).
   Not: Bu istemci tarafı bir kilittir; sayfa kaynağını okuyan biri aşabilir. Test amaçlı, güvenlik değildir. */
(function () {
  var HASH = "bf85637a267ad261366150f4e590cd8e29b5068a49914d8ba52a7663b00fd159", KEY = "makarya-kapi";
  var cap = window.Capacitor; if (cap && cap.isNativePlatform && cap.isNativePlatform()) return;
  try { if (localStorage.getItem(KEY) === HASH) return; } catch (e) {}
  var box = document.createElement("div");
  box.id = "gate";
  box.style.cssText = "position:fixed;inset:0;z-index:99999;background:#17130f;color:#efe7d8;display:grid;place-items:center;padding:24px;font-family:system-ui,sans-serif";
  box.innerHTML = '<form style="width:100%;max-width:320px;display:flex;flex-direction:column;gap:12px;text-align:center"><div style="font:800 28px Georgia,serif;color:#d8b16a">Makarya</div>' +
    '<div style="color:#a79d8c;font-size:14px">Bu sürüm şimdilik test amaçlı. Şifre gerekli.</div>' +
    '<input id="gatePw" type="password" autocomplete="off" placeholder="Şifre" style="min-height:48px;border-radius:10px;border:1px solid #5b4d38;background:#211b15;color:#efe7d8;padding:0 14px;font-size:16px">' +
    '<div id="gateErr" style="color:#e58a7a;font-size:13px;min-height:16px"></div>' +
    '<button type="submit" style="min-height:48px;border:0;border-radius:10px;background:#d8b16a;color:#17130f;font-weight:800;font-size:16px">Gir</button></form>';
  function add() { document.body.appendChild(box); var f = box.querySelector("form"), pw = box.querySelector("#gatePw"), er = box.querySelector("#gateErr");
    f.onsubmit = function (ev) {
      ev.preventDefault();
      if (!(window.crypto && crypto.subtle)) { er.textContent = "Bu tarayıcı şifre kontrolünü desteklemiyor."; return; }
      crypto.subtle.digest("SHA-256", new TextEncoder().encode(pw.value)).then(function (b) {
        var h = Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
        if (h === HASH) { try { localStorage.setItem(KEY, HASH); } catch (e) {} box.remove(); }
        else { er.textContent = "Şifre yanlış."; pw.value = ""; }
      });
    };
    setTimeout(function () { pw.focus(); }, 50);
  }
  if (document.body) add(); else document.addEventListener("DOMContentLoaded", add);
})();
