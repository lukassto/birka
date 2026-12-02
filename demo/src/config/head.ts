import { MANIFEST_FILE, SOCIAL_CARD } from './brand.ts';
import { SITE } from './site.ts';

/**
 * Runs before the first paint. It records the visitor's platform (for keycaps) and the stored
 * theme choice (for the toggle icon), so nothing flashes or moves once the page shows.
 */
const BOOT = `(()=>{var d=document.documentElement,n=navigator,p=(n.userAgentData&&n.userAgentData.platform)||n.platform||'',u=n.userAgent||'';d.dataset.platform=/mac|iphone|ipad|ipod/i.test(p)||/Mac OS X|iPhone|iPad|iPod/.test(u)?'mac':'other';var s=function(k){try{return localStorage.getItem(k)}catch(e){return null}};var t=s('starlight-theme');d.dataset.themeChoice=t==='light'||t==='dark'?t:'auto'})()`;

const image = `${SITE.origin}${SITE.base}/${SOCIAL_CARD.file}`;

interface HeadTag { tag: 'meta' | 'link' | 'script'; attrs?: Record<string, string>; content?: string }

export const headTags: HeadTag[] = [
  { tag: 'script', content: BOOT },
  { tag: 'meta', attrs: { property: 'og:image', content: image } },
  { tag: 'meta', attrs: { property: 'og:image:width', content: String(SOCIAL_CARD.width) } },
  { tag: 'meta', attrs: { property: 'og:image:height', content: String(SOCIAL_CARD.height) } },
  { tag: 'meta', attrs: { property: 'og:image:alt', content: `${SITE.name}: ${SITE.description}` } },
  { tag: 'meta', attrs: { name: 'twitter:image', content: image } },
  { tag: 'meta', attrs: { name: 'theme-color', content: '#ffffff', media: '(prefers-color-scheme: light)' } },
  { tag: 'meta', attrs: { name: 'theme-color', content: '#101114', media: '(prefers-color-scheme: dark)' } },
  { tag: 'link', attrs: { rel: 'icon', href: `${SITE.base}/favicon.ico`, sizes: '32x32' } },
  { tag: 'link', attrs: { rel: 'apple-touch-icon', href: `${SITE.base}/apple-touch-icon.png` } },
  { tag: 'link', attrs: { rel: 'manifest', href: `${SITE.base}/${MANIFEST_FILE}` } },
];
