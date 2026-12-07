(() => {
  // Only the public site is measured, never local previews or embedded games.
  if (!['getscrawny.com', 'www.getscrawny.com'].includes(location.hostname) || window.top !== window.self) return;

  const measurementId = 'G-K0P06K8BH9';
  const consentKey = 'getscrawny-analytics-consent-v1';
  let consent = readConsent();
  let started = false;

  function readConsent() {
    try { return localStorage.getItem(consentKey); } catch { return null; }
  }

  function startAnalytics() {
    if (started || consent !== 'granted') return;
    started = true;
    window[`ga-disable-${measurementId}`] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      // Do not send query strings or fragments that might contain user input.
      page_location: location.origin + location.pathname,
      page_referrer: cleanReferrer()
    });
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.append(tag);
  }

  function cleanReferrer() {
    try {
      const referrer = new URL(document.referrer);
      return referrer.origin + referrer.pathname;
    } catch { return ''; }
  }

  function clearAnalyticsCookies() {
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.trim().split('=')[0];
      if (name !== '_ga' && !name.startsWith('_ga_')) continue;
      for (const domain of ['', location.hostname, 'getscrawny.com']) {
        document.cookie = `${name}=; Max-Age=0; Path=/;${domain ? ` Domain=${domain};` : ''}`;
      }
    }
  }

  const notice = document.createElement('section');
  notice.className = 'analytics-notice';
  notice.setAttribute('aria-label', 'Analytics privacy choices');
  notice.hidden = consent === 'granted' || consent === 'denied';
  notice.innerHTML = `
    <div class="analytics-notice-copy">
      <strong>Help us improve Get Scrawny?</strong>
      <p>With your permission, Google Analytics uses cookies to measure visits and lesson-link clicks. Analytics data is sent to Google. Declining won't affect the site. Change your choice anytime in Analytics settings.</p>
      <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noopener noreferrer">How Google uses this data</a>
    </div>
    <div class="analytics-notice-actions">
      <button type="button" data-analytics-choice="denied">No thanks</button>
      <button type="button" data-analytics-choice="granted">Allow analytics</button>
    </div>`;
  document.body.append(notice);

  const settings = document.createElement('button');
  settings.type = 'button';
  settings.className = 'analytics-settings';
  settings.textContent = 'Analytics settings';
  (document.querySelector('.site-footer') || document.body).append(settings);
  settings.addEventListener('click', () => {
    notice.hidden = false;
    notice.querySelector('button').focus();
  });
  notice.addEventListener('keydown', (event) => event.stopPropagation());
  notice.addEventListener('click', (event) => {
    const button = event.target.closest('[data-analytics-choice]');
    if (!button) return;
    consent = button.dataset.analyticsChoice;
    try { localStorage.setItem(consentKey, consent); } catch { /* Use the choice for this page when storage is unavailable. */ }
    notice.hidden = true;
    settings.focus({ preventScroll: true });
    if (consent === 'granted') {
      startAnalytics();
    } else {
      window[`ga-disable-${measurementId}`] = true;
      clearAnalyticsCookies();
      // Unload Google's listeners as well as disabling collection.
      if (started) location.reload();
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key === consentKey || event.key === null) location.reload();
  });

  document.addEventListener('click', (event) => {
    if (consent !== 'granted' || !started) return;
    const link = event.target.closest('a[href]');
    const lesson = link?.closest('[data-lesson-card]');
    if (!lesson) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !url.pathname.toLowerCase().endsWith('.pdf')) return;
    // Separate explicit downloads from PDF previews, without duplicating GA's file_download event.
    window.gtag('event', link.hasAttribute('download') ? 'lesson_download' : 'lesson_open', {
      lesson_title: lesson.dataset.title,
      file_name: decodeURIComponent(url.pathname.split('/').pop()),
      link_url: url.origin + url.pathname,
      transport_type: 'beacon'
    });
  });

  startAnalytics();
})();
