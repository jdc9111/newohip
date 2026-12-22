// ── Sponsor card (ResolvMD) ─────────────────────────────────────────────────
// Load at the end of <body>, with sponsor.css in <head>. Builds the card in
// every .sp-wrap on the page: index.html and ai-search.html carry an empty
// #sponsor-card wrap and decide when to hide it; index.html also asks for a
// copy after the 3rd billing result (Sponsor.fill). Pages without a wrap get
// one at the top of <main>.
//
// GA events, each with banner_placement (home, results, or the page name):
//   resolvmd_banner_view    at least half the card on screen: once per page
//                           load on the home screen, and in search results
//                           once it has stayed in view for a second (so
//                           typing past it doesn't count)
//   resolvmd_banner_click   the button, or anywhere else on the card
//   resolvmd_terms_click    the offer terms link
//   resolvmd_announce_click the "New" line above the card
// Middle-clicks count too (auxclick), as doctors open links in new tabs.
window.Sponsor = (function () {
  const OFFER_URL = 'https://www.resolvmd.com/shiftcodes?utm_source=shiftcodes&utm_medium=banner&utm_campaign=shiftcodes_benefits';
  const TERMS_URL = 'https://www.resolvmd.com/ontario-offer-terms';
  // The "New" line above the card stops showing after this date, so it
  // doesn't become something regular users learn to skip.
  const ANNOUNCE_UNTIL = new Date('2027-02-15T00:00:00-05:00');

  const link = (cls, href, text) =>
    `<a class="${cls}" href="${href}" target="_blank" rel="sponsored noopener">${text}</a>`;

  // The offer opens to everyone on this date, so it's no longer early access.
  const EARLY_ACCESS_UNTIL = new Date('2027-01-12T00:00:00-05:00');
  function announce() {
    const now = new Date();
    if (now >= ANNOUNCE_UNTIL) return '';
    const lead = now < EARLY_ACCESS_UNTIL ? 'Early access for ShiftCodes users:' : 'For ShiftCodes users:';
    return link('sp-announce', OFFER_URL, `<b>New</b> <span><strong>${lead}</strong> 3 months off your first year</span>`);
  }

  const card = () =>
    '<div class="sp-card">' +
      '<div class="sp-body">' +
        '<div class="sp-top"><img class="sp-logo" src="resolvmd-logo.png" alt="ResolvMD" width="113" height="22"><span class="sp-label">Sponsored</span></div>' +
        '<div class="sp-head">Let us handle your billing, and get 3 months off your first year!</div>' +
        '<div class="sp-sub">' +
          '<p>ResolvMD is a billing service that handles your claims and follows up on rejections, so you can focus on your patients.</p>' +
          '<p>Offer open to Ontario physicians who join by April 30, 2027.</p>' +
        '</div>' +
        link('sp-terms', TERMS_URL, 'Offer terms and conditions') +
      '</div>' +
      // The button's ::after stretches over the whole card, so the card stays
      // one big click target while the terms link sits above it.
      link('sp-cta', OFFER_URL, 'Claim your offer now &rarr;') +
    '</div>';

  function track(name, placement) {
    if (typeof gtag === 'function') gtag('event', name, { banner_placement: placement });
  }

  function onClick(e) {
    if (e.type === 'auxclick' && e.button !== 1) return;
    const a = e.target.closest('a');
    if (!a) return;
    const placement = e.currentTarget.dataset.placement;
    track(a.classList.contains('sp-terms') ? 'resolvmd_terms_click'
        : a.classList.contains('sp-announce') ? 'resolvmd_announce_click'
        : 'resolvmd_banner_click', placement);
  }

  function watchView(wrap) {
    const el = wrap.querySelector('.sp-card');
    const placement = wrap.dataset.placement;
    if (!('IntersectionObserver' in window)) return;
    const dwell = placement === 'results' ? 1000 : 0;
    let timer;
    const seen = new IntersectionObserver(entries => {
      const visible = entries[entries.length - 1].isIntersecting;
      if (visible) {
        // The "New" line slides in the first time the card is seen.
        const strip = wrap.querySelector('.sp-announce');
        if (strip) strip.classList.add('sp-in');
        timer = setTimeout(() => {
          seen.disconnect();
          if (wrap.isConnected) track('resolvmd_banner_view', placement);
        }, dwell);
      } else clearTimeout(timer);
    }, { threshold: 0.5 });
    seen.observe(el);
  }

  // Fill an empty wrap: the card, plus the "New" line except in results.
  function fill(wrap) {
    if (wrap.dataset.filled) return;
    wrap.dataset.filled = '1';
    wrap.classList.add('sp-wrap');
    wrap.innerHTML = (wrap.dataset.placement === 'results' ? '' : announce()) + card();
    wrap.addEventListener('click', onClick);
    wrap.addEventListener('auxclick', onClick);
    watchView(wrap);
  }

  let wraps = document.querySelectorAll('.sp-wrap');
  if (!wraps.length) {
    const main = document.querySelector('main');
    if (main) {
      const wrap = document.createElement('div');
      wrap.className = 'sp-wrap';
      wrap.dataset.placement = location.pathname.replace(/^\/|\.html$/g, '') || 'home';
      main.prepend(wrap);
      wraps = [wrap];
    }
  }
  wraps.forEach(fill);

  return { fill };
})();
