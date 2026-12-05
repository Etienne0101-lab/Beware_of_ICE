/**
 * ICEBreaker — Capacitor app-shell bridge (NOT part of the Beware of ICE site).
 *
 * Purpose: open every external http(s) link in the SYSTEM browser via the
 * @capacitor/browser plugin, so the WebView never navigates away from the
 * local site. tel: / sms: / mailto: links are left alone — the OS opens
 * the native dialer / messaging app for those. Same-origin (relative)
 * links navigate inside the WebView as normal.
 *
 * This file is the ONLY addition to the copied site files; the site's
 * copy, links, phone numbers and markup are otherwise byte-identical to
 * ~/workspace/beware-of-ice/. When the app is NOT running under Capacitor
 * (e.g. the same files served on the web) this script does nothing.
 */
(function () {
  if (!window.Capacitor || !window.Capacitor.isNativePlatform()) return;

  var Browser = window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
  if (!Browser) return;

  function isExternalHttp(href) {
    return /^https?:\/\//i.test(href);
  }

  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href');
    if (!href) return;
    // tel: / sms: / mailto: -> native handlers, leave alone.
    if (/^(tel|sms|mailto):/i.test(href)) return;
    if (!isExternalHttp(href)) return; // relative / same-origin -> in-WebView
    ev.preventDefault();
    Browser.open({ url: href }).catch(function () {
      // Fallback: let the OS handle it if the plugin call fails.
      window.open(href, '_system');
    });
  }, true);
})();
