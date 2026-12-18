/**
 * Inline scripts injected into <head> by [locale]/layout.tsx, paired with
 * SHA-256 hashes that the CSP script-src directive in middleware.ts uses
 * to authorize them.
 *
 * Why hashes and not nonces:
 *
 * Per-request nonces require reading the request's `x-nonce` header from
 * the layout via `await headers()`. That dynamic API call forces every
 * page into Next.js dynamic rendering, which auto-injects
 * `Cache-Control: private, no-cache, no-store, must-revalidate` and
 * overrides the next.config.ts headers config. That signal contributed
 * to the May 2026 deindex collapse — Google reads `no-store, must-
 * revalidate` as "do not trust this response."
 *
 * Hashes are static: the layout can render statically, next.config.ts's
 * `stale-while-revalidate=300` actually reaches crawlers, and the CSP
 * stays strict (only these exact byte sequences run).
 *
 * Changing GTAG_INLINE or THEME_INLINE breaks the CSP — the corresponding
 * hash in csp-hashes must be regenerated. The script at
 * scripts/check-inline-script-hashes.ts verifies they're in sync at build.
 */

import { CONSENT_REQUIRED_COUNTRIES } from "@/lib/consent";

// effectiveConsent() from consent.ts for one purpose (1 = analytics, 2 =
// replay), before any bundle loads: GPC refuses, a stored choice wins, else
// the geo-country cookie decides and an unknown country asks.
const allowedFn = (doc: string, part: 1 | 2) =>
  `function allowed(){if(navigator.globalPrivacyControl===true)return false;var c=${doc}.cookie,m=c.match(/(?:^|;\\s*)smc_consent=(?:v2\\.(granted|denied)\\.(granted|denied)|(denied))(?:;|$)/);if(m)return m[${part}]==='granted';var g=(c.match(/(?:^|;\\s*)geo-country=([A-Z]{2})(?:;|$)/)||[])[1];return !!g&&',${CONSENT_REQUIRED_COUNTRIES.join(",")},'.indexOf(','+g+',')<0;}`;

// Basic Consent Mode: no Google request or pre-consent event replay where a
// choice is required (CONSENT_REQUIRED_COUNTRIES); on by default elsewhere.
// Off the production host and under automation, permitted events still queue
// in dataLayer (e2e reads them) but load() never fetches gtag.js.
export const GTAG_INLINE = `(function(){
  var id='G-HJH07QEJ30',host=location.hostname,started=false,loaded=false;
  var production=host==='sendmoneycompare.com'||host.slice(-21)==='.sendmoneycompare.com';
  ${allowedFn("document", 1)}
  window.dataLayer=window.dataLayer||[];
  function push(){window.dataLayer.push(arguments);}
  window.gtag=function(){
    if(arguments[0]==='consent'){push.apply(null,arguments);return;}
    if(!allowed())return;
    if(!started)load();
    push.apply(null,arguments);
  };
  push('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  function load(){
    if(!allowed()||!production||navigator.webdriver===true)return;
    if(!started){
      started=true;
      push('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
      push('js',new Date());
      var internal=(location.search.match(/[?&]smc_internal=([01])/)||[])[1];
      if(internal)document.cookie='smc_internal='+internal+';path=/;max-age='+(internal==='1'?31536000:0)+';SameSite=Lax;Secure';
      if(/(?:^|; )smc_internal=1/.test(document.cookie))push('set',{traffic_type:'internal'});
      try{
        var h=document.referrer?new URL(document.referrer).hostname.toLowerCase():'';
        var ai={'chatgpt.com':'chatgpt','chat.openai.com':'chatgpt','perplexity.ai':'perplexity','www.perplexity.ai':'perplexity','copilot.microsoft.com':'copilot','gemini.google.com':'gemini','claude.ai':'claude','you.com':'you','phind.com':'phind'};
        if(ai[h])sessionStorage.setItem('first_ai_src',ai[h]);
        var src=sessionStorage.getItem('first_ai_src');if(src)push('set','user_properties',{ai_referrer:src});
        var dm=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches?'standalone':matchMedia('(display-mode: minimal-ui)').matches?'minimal-ui':'browser';
        push('set',{display_mode:dm});
        if(dm!=='browser')push('set','user_properties',{app_display_mode:dm});
        var geo=(document.cookie.match(/(?:^|; )geo-country=([A-Z]{2})/)||[])[1];
        if(geo)push('set','user_properties',{geo_country:geo});
      }catch(e){}
      // Exactly one current-page view when consent becomes available.
      push('config',id,{send_page_view:true,page_location:location.href,page_title:document.title,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_expires:15552000});
    }
    if(loaded)return;loaded=true;
    var s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.appendChild(s);
  }
  function update(){
    window['ga-disable-'+id]=!allowed();
    if(allowed())load();
    else if(started)push('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  }
  window['ga-disable-'+id]=!allowed()||!production||navigator.webdriver===true;
  addEventListener('smc:consent-changed',update);
  var review=/\\/(?:go|out)\\//.test(location.pathname);
  var events=review?['pointerdown','pointermove','keydown','touchstart','wheel']:['pointerdown','keydown','scroll','touchstart'];
  events.forEach(function(e){addEventListener(e,load,{passive:true,once:true});});
  if(!review)setTimeout(load,4000);
})();`;

// Also, before first paint: the visitor's country on <html data-geo> (the
// middleware's geo-country cookie) and data-sbar-off where the sponsor bar may
// not show (/go, /out, legal pages) or was closed this visit. CSS holds the
// bar's height from the first frame for the sponsor's countries
// (.sponsor-bar-slot in conversion.css, src/components/SponsorBar.tsx), so the
// bar arriving after hydration moves nothing.
export const THEME_INLINE = `(function(){var d=document.documentElement;try{var t=localStorage.getItem('theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme:dark)').matches)){d.classList.add('dark')}}catch(e){}try{var g=(document.cookie.match(/(?:^|;\\s*)geo-country=([A-Z]{2})(?:;|$)/)||[])[1];if(g)d.setAttribute('data-geo',g);if(/^\\/(?:[a-z]{2}\\/)?(?:go|out|privacy|terms|cookies)(?:\\/|$)/.test(location.pathname)||sessionStorage.getItem('smc_sbar')==='0')d.setAttribute('data-sbar-off','')}catch(e){}})()`;

// Replay is its own choice where one is required; advertising consent always remains denied.
export const CLARITY_INLINE = `(function(w,d){
  var loaded=false,host=location.hostname;
  ${allowedFn("d", 2)}
  function update(){
    if(navigator.webdriver===true||(host!=='sendmoneycompare.com'&&host.slice(-21)!=='.sendmoneycompare.com'))return;
    if(!allowed()){if(loaded)w.clarity('consentv2',{analytics_Storage:'denied',ad_Storage:'denied'});return;}
    if(loaded)return;
    loaded=true;
    w.clarity=w.clarity||function(){(w.clarity.q=w.clarity.q||[]).push(arguments);};
    w.clarity('consentv2',{analytics_Storage:'granted',ad_Storage:'denied'});
    var s=d.createElement('script');s.async=true;s.src='https://www.clarity.ms/tag/x2rwjue57c';d.head.appendChild(s);
  }
  w.addEventListener('smc:consent-changed',update);
  ['pointermove','pointerdown','touchstart','scroll','keydown'].forEach(function(e){w.addEventListener(e,update,{passive:true,once:true});});
})(window,document);`;

// SHA-256 hashes of the strings above, base64-encoded. Used by middleware
// CSP. Verified by scripts/check-inline-script-hashes.ts at build time.
export const GTAG_INLINE_SHA256 = "GgoRMcabRb3w11LWwxmNdqz9fFfVHCowFx6kTCaDNYo=";
export const THEME_INLINE_SHA256 = "G3DJF40UrHypWkQ7HlQsI1HRyKF7RFm+hKrCUCUcnS8=";
export const CLARITY_INLINE_SHA256 = "u6D084q/ijzJ61+0ufLCGLT3+PsSJjEAB2+Iwd2WFAM=";

// PWA install capture. Chrome/Edge/Samsung fire `beforeinstallprompt` once the
// manifest is parsed, which can be before React hydrates. A listener added in a
// component effect misses it, and then there is no install button to offer.
// This runs at parse time, stashes the event on window.__smcInstallPrompt and
// announces it with `smc:installable`, which src/lib/pwa.ts subscribes to.
// preventDefault() suppresses Android's own mini-infobar, which docks at the
// bottom of the screen on top of StickyBestCTA's Send button. `appinstalled`
// records the install so the prompt is not offered again in the browser tab,
// and leaves window.__smcInstalled for PwaManager: an install finished from
// the address-bar icon can land before hydration, and CI caught that event
// being dropped (no listener yet, so no `pwa_installed`).
// Editing this string breaks CSP — regenerate PWA_INLINE_SHA256.
export const PWA_INLINE = `(function(){try{addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__smcInstallPrompt=e;dispatchEvent(new Event('smc:installable'))});addEventListener('appinstalled',function(){window.__smcInstallPrompt=null;window.__smcInstalled=1;try{localStorage.setItem('smc_pwa_installed','1')}catch(e){}dispatchEvent(new Event('smc:installed'))})}catch(e){}})()`;
export const PWA_INLINE_SHA256 = "Q9LfnkzSrEQk1WT5KVSpaKKj371Kcti2qHhFZmfsLfY=";
