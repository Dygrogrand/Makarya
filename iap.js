/* Tam sürüm satın alma (tek seferlik). Web sürümü ücretsiz ve açık; yalnızca iOS/Android uygulamasında kilit var.
   İlk FREE_CH bölüm ücretsiz. Mağazada ürün kimliği PRODUCT_ID ile "tüketilmeyen" (non-consumable) ürün oluşturulmalı. */
var Premium = (function () {
  var PRODUCT_ID = "com.dygrogrand.makarya.tamsurum", FREE_CH = 4, KEY = "makarya-premium";
  var cap = window.Capacitor, native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  var unlocked = !native, price = "", busy = false, msg = "", store = null, listeners = [];
  try { if (localStorage.getItem(KEY) === "1") unlocked = true; } catch (e) {}
  function notify() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }
  function setUnlocked() { unlocked = true; busy = false; try { localStorage.setItem(KEY, "1"); } catch (e) {} notify(); }
  function refresh() {
    try {
      if (store.owned(PRODUCT_ID)) { setUnlocked(); return; }
      var p = store.get(PRODUCT_ID), o = p && p.getOffer && p.getOffer();
      if (o && o.pricing && o.pricing.price) price = o.pricing.price;
      notify();
    } catch (e) {}
  }
  function start() {
    try {
      var CP = window.CdvPurchase; store = CP.store;
      store.register([
        { id: PRODUCT_ID, type: CP.ProductType.NON_CONSUMABLE, platform: CP.Platform.APPLE_APPSTORE },
        { id: PRODUCT_ID, type: CP.ProductType.NON_CONSUMABLE, platform: CP.Platform.GOOGLE_PLAY }
      ]);
      store.when().productUpdated(refresh).approved(function (t) { t.finish(); }).finished(refresh);
      store.error(function (err) { busy = false; if (!err || err.code !== CP.ErrorCode.PAYMENT_CANCELLED) msg = "Satın alma tamamlanamadı. Biraz sonra tekrar dene."; notify(); });
      store.initialize([store.defaultPlatform()]).then(refresh);
    } catch (e) {}
  }
  if (native) { var tries = 0, t = setInterval(function () { if (window.CdvPurchase) { clearInterval(t); start(); } else if (++tries > 100) clearInterval(t); }, 100); }
  return {
    FREE_CH: FREE_CH,
    isNative: native,
    isUnlocked: function () { return unlocked; },
    /* Bu bölümü oynamak için tam sürüm gerekli mi? */
    needsFor: function (ch) { return native && !unlocked && ch > FREE_CH; },
    price: function () { return price; },
    message: function () { return msg; },
    isBusy: function () { return busy; },
    onChange: function (f) { listeners.push(f); },
    buy: function () {
      msg = ""; if (!store) { msg = "Mağaza henüz hazır değil. Biraz sonra tekrar dene."; notify(); return; }
      var p = store.get(PRODUCT_ID), o = p && p.getOffer && p.getOffer();
      if (!o) { msg = "Ürün mağazadan alınamadı. İnternet bağlantını kontrol et."; notify(); return; }
      busy = true; notify();
      try { o.order(); } catch (e) { busy = false; msg = "Satın alma başlatılamadı."; notify(); }
    },
    restore: function () {
      msg = ""; if (!store) { msg = "Mağaza henüz hazır değil."; notify(); return; }
      busy = true; notify();
      try { store.restorePurchases().then(function () { busy = false; if (!unlocked) msg = "Bu hesapta geri yüklenecek satın alma bulunamadı."; notify(); }); } catch (e) { busy = false; notify(); }
    }
  };
})();
