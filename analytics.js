// Google Analytics for the landing pages, the first step of the funnel each
// campaign is counted by. The web app reports into the
// same GA4 property through Firebase Analytics, and GA's cookie is on
// .scriply.io, so a visitor who signs up on accounting.scriply.io is the same
// user whose first visit here carried the campaign's utm_* parameters.
//
// Nothing personal is sent: page_location keeps only the utm_* parameters,
// Google signals and ad personalization are off, and the one event, a click
// on a sign-up or sign-in button, names only where it leads.
(function () {
  // The GA4 property's measurement ID (Firebase console, Project settings,
  // the web app's measurementId).
  var MEASUREMENT_ID = 'G-YJDQQWMDJT';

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
  // where GA's cookie doesn't reach (a blocker here, Safari's cookie limit).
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

  var script = document.createElement('script');
  script.async = true;
  script.src = 'https://www.googletagmanager.com/gtag/js?id=' + MEASUREMENT_ID;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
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
    var url = new URL(a.href);
    gtag('event', 'start_free_click', {
      destination: url.host + url.pathname,
      transport_type: 'beacon',
    });
  });
})();
