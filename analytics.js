// Google Analytics for the landing pages, the first step of the funnel each
// campaign is counted by. The web app reports into the
// same GA4 property through Firebase Analytics, and GA's cookie is on
// .scriply.io, so a visitor who signs up on accounting.scriply.io is the same
// user whose first visit here carried the campaign's utm_* parameters.
//
// GA loads only after the visitor accepts it in the cookie banner; until
// then, and after a decline, nothing is sent to Google and no GA cookie is
// set. The answer is kept in the scriply_analytics_consent cookie on
// .scriply.io, so one answer counts on every Scriply site (the web app reads
// the same cookie), and "Cookie settings" in the footer asks again. An
// answer given in another tab, here or on another Scriply site, takes effect
// in this one within a second.
//
// Nothing personal is sent: page_location keeps only the utm_* parameters,
// Google signals and ad personalization are off, and the one event, a click
// on a sign-up or sign-in button, names only where it leads.
(function () {
  // The GA4 property's measurement ID (Firebase console, Project settings,
  // the web app's measurementId).
  var MEASUREMENT_ID = 'G-YJDQQWMDJT';

  // The cookie holding the visitor's answer, 'granted' or 'denied', shared by
  // every *.scriply.io site. It lasts 180 days, then the visitor is asked
  // again.
  var CONSENT_COOKIE = 'scriply_analytics_consent';
  var CONSENT_MAX_AGE = 180 * 24 * 60 * 60;

  // How often the page reads the answer again, so one given in another tab
  // takes effect here: tabs on different hosts share nothing else to hear it
  // through. A hidden tab's timers are slowed, so it also reads it when shown.
  var CONSENT_WATCH_INTERVAL_MS = 1000;

  var PRIVACY_POLICY = 'https://app.scriply.io/terms/privacy-policy';

  var APP_LINK = /^https:\/\/(accounting|app|trust)\.scriply\.io(\/|$)/;

  // The address with only its utm_* parameters, which say the campaign.
  function campaignOnly(href) {
    var url = new URL(href);
    var kept = new URLSearchParams();
    url.searchParams.forEach(function (value, key) {
      if (key.indexOf('utm_') === 0) kept.append(key, value);
    });
    var query = kept.toString();
    return url.origin + url.pathname + (query ? '?' + query : '');
  }

  // Carry the campaign onto the links into the app, so a sign-up keeps it
  // where GA's cookie doesn't reach (a blocker here, Safari's cookie limit,
  // a visitor who declined). It sets no cookie and sends nothing.
  var campaign = new URL(campaignOnly(location.href)).search;
  if (campaign) {
    document.addEventListener('DOMContentLoaded', function () {
      document.querySelectorAll('a[href]').forEach(function (a) {
        if (!APP_LINK.test(a.href)) return;
        var url = new URL(a.href);
        new URLSearchParams(campaign).forEach(function (value, key) {
          if (!url.searchParams.has(key)) url.searchParams.set(key, value);
        });
        a.href = url.toString();
      });
    });
  }

  if (!MEASUREMENT_ID) return;

  // .scriply.io on a Scriply host, so every site shares the answer; none
  // elsewhere (a local preview), so the cookie stays on that host.
  var SHARED_DOMAIN = /(^|\.)scriply\.io$/.test(location.hostname) ? '; domain=.scriply.io' : '';

  // The visitor's answer, or null if they haven't given one (or cookies are
  // blocked, in which case they're asked on every page).
  function storedConsent() {
    var found = null;
    document.cookie.split(';').forEach(function (pair) {
      var at = pair.indexOf('=');
      if (pair.slice(0, at).trim() !== CONSENT_COOKIE) return;
      var value = pair.slice(at + 1).trim();
      if (value === 'granted' || value === 'denied') found = value;
    });
    return found;
  }

  function storeConsent(value) {
    document.cookie = CONSENT_COOKIE + '=' + value + '; max-age=' + CONSENT_MAX_AGE +
      '; path=/; SameSite=Lax' + SHARED_DOMAIN +
      (location.protocol === 'https:' ? '; Secure' : '');
  }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  var analyticsLoaded = false;

  function loadAnalytics() {
    if (analyticsLoaded) {
      gtag('consent', 'update', { analytics_storage: 'granted' });
      return;
    }
    analyticsLoaded = true;

    // Analytics only: the site runs no ads, so ad storage stays denied.
    gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });

    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
    document.head.appendChild(script);

    gtag('js', new Date());
    gtag('config', MEASUREMENT_ID, {
      page_location: campaignOnly(location.href),
      page_referrer: document.referrer ? campaignOnly(document.referrer) : '',
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });

    // A click on Start Free, Try It For Free, Sign In or the sandbox: where it
    // leads, without the campaign, which GA already has from the page view.
    document.addEventListener('click', function (event) {
      var a = event.target.closest && event.target.closest('a[href]');
      if (!a || !APP_LINK.test(a.href)) return;
      if (storedConsent() !== 'granted') return;
      var url = new URL(a.href);
      gtag('event', 'start_free_click', {
        destination: url.host + url.pathname,
        transport_type: 'beacon',
      });
    });
  }

  // GA's cookies (_ga, _ga_<id>), on .scriply.io and on this host, so a
  // decline after an accept leaves none behind.
  function deleteAnalyticsCookies() {
    var expired = '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    document.cookie.split(';').forEach(function (pair) {
      var name = pair.split('=')[0].trim();
      if (name !== '_ga' && name.indexOf('_ga_') !== 0) return;
      document.cookie = name + expired + '; domain=.scriply.io';
      document.cookie = name + expired;
    });
  }

  // The answer this page last acted on, to tell when another tab changed it.
  var appliedConsent = storedConsent();

  // Act on the visitor's answer, given here or in another tab. 'granted'
  // starts GA. 'denied', or no answer (the cookie expired or was cleared),
  // stops it: GA's own switch, since storage denied alone still lets gtag
  // send cookieless pings, and its cookies deleted. An answer closes the
  // banner; none asks again.
  function applyConsent(answer) {
    appliedConsent = answer;
    if (answer === 'granted') {
      window['ga-disable-' + MEASUREMENT_ID] = false;
      loadAnalytics();
    } else {
      window['ga-disable-' + MEASUREMENT_ID] = true;
      if (analyticsLoaded) gtag('consent', 'update', { analytics_storage: 'denied' });
      deleteAnalyticsCookies();
    }
    var banner = document.getElementById('cookie-banner');
    if (answer === null) showBanner();
    else if (banner) banner.remove();
  }

  // Store the answer and act on it. The answer this page applied is what the
  // cookie now holds: where cookies are blocked nothing was stored, and the
  // watch, reading none, then leaves the page as the visitor answered it
  // rather than asking again every second.
  function recordAnswer(value) {
    storeConsent(value);
    applyConsent(value);
    appliedConsent = storedConsent();
  }

  // Read the answer again, and act on it if another tab changed it.
  function checkConsent() {
    var current = storedConsent();
    if (current !== appliedConsent) applyConsent(current);
  }

  // The banner asking whether GA may run. Accept and Decline are the same
  // size and weight, so declining is as easy as accepting.
  function showBanner() {
    if (document.getElementById('cookie-banner')) return;
    var banner = document.createElement('div');
    banner.id = 'cookie-banner';
    banner.className = 'cookie-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Cookie consent');
    banner.innerHTML =
      // One answer counts on every Scriply site, so this is the web app's
      // banner text word for word, covering what every site sends: change
      // both together.
      '<p>We use Google Analytics cookies on Scriply\'s sites to see how ' +
      'visitors find us and which steps they take, linked to your account ' +
      'once you sign in, and nothing else. Is that okay? ' +
      '<a href="' + PRIVACY_POLICY + '">Privacy Policy</a></p>' +
      '<div class="cookie-banner-actions">' +
      '<button type="button" data-consent="denied">Decline</button>' +
      '<button type="button" data-consent="granted">Accept</button>' +
      '</div>';
    banner.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-consent]');
      if (!button) return;
      recordAnswer(button.getAttribute('data-consent') === 'granted' ? 'granted' : 'denied');
    });
    document.body.appendChild(banner);
  }

  if (storedConsent() === 'granted') loadAnalytics();

  document.addEventListener('DOMContentLoaded', function () {
    if (storedConsent() === null) showBanner();

    setInterval(checkConsent, CONSENT_WATCH_INTERVAL_MS);
    document.addEventListener('visibilitychange', checkConsent);
    window.addEventListener('focus', checkConsent);

    // "Cookie settings" beside the Privacy Policy in the footer, so a visitor
    // can change their answer at any time.
    var legal = document.querySelector('.footer-legal');
    if (!legal) return;
    var settings = document.createElement('button');
    settings.type = 'button';
    settings.textContent = 'Cookie settings';
    settings.addEventListener('click', showBanner);
    legal.appendChild(settings);
  });
})();
