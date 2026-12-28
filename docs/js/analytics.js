// 部屋番号・名前・本文は URL に含めず、イベントとしても送らない。
import { analytics } from '../config.js';

function addScript(src, attrs = {}) {
  const s = document.createElement('script');
  s.src = src;
  s.defer = true;
  for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
  document.head.append(s);
}

export function initAnalytics() {
  if (analytics.cloudflareToken) {
    addScript('https://static.cloudflareinsights.com/beacon.min.js', {
      type: 'module',
      'data-cf-beacon': JSON.stringify({ token: analytics.cloudflareToken }),
    });
  }
  if (analytics.ga4Id) {
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(analytics.ga4Id)}`);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', analytics.ga4Id);
  }
}
