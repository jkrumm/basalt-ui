/**
 * `siteScript()`: the one inline script the site parts share, for the document head after
 * `themeScript()`. Delegated listeners only, so it runs before the body exists and works for markup
 * added later. The duties: a `[data-basalt-scheme]` button applies and stores the scheme (the
 * `setScheme` contract: `data-theme` on `<html>`, the `basalt:scheme` key) and every switch's
 * `aria-pressed` follows, honouring the same `key`, `attribute` and `cookie` options as `themeScript()`; a `[data-basalt-accent]` button sets or removes `data-accent` and stores it in `basalt:appearance` (the `setAppearance` contract, unless its group is `data-persist`); a `[data-basalt-copy]` button copies the text of its block's `pre` and
 * announces its `data-copied-label`, and a `pre` wider than its block gets a named tab stop; the header's skip link finds a `<main>` with no id; the header's menus get the arrow keys (Left, Right, mirrored under `dir="rtl"`, Home, End between
 * the items, Down into a panel) and, where the browser has no interest invokers, hover with a short delay; a followed link closes its menu; a `[role=tab]` button inside `[data-basalt-tabs]` shows its panel
 * (click, arrow keys, Home, End) and the head marks the document `data-basalt-js`, so the tabs hide
 * their panels only where a script can show them; an `img[data-basalt-eager]` of a `<picture>` the page shows turns eager (as it enters the document, and after a scheme or accent switch); a child of `[data-basalt-follow]` under the pointer gets its place as `--basalt-light-x` and `--basalt-light-y`; the charts of a `[data-basalt-days]` group read the day under the pointer; a `[data-basalt-diagram]` moves its picture between the scenes its `data-k` attributes hold as its steps scroll (attributes only, listening while it is on screen, cutting under reduced motion); a `[data-basalt-motion]` button sets or removes `data-motion="reduced"` on its target, dispatches `basalt:motion` there and keeps the choice in `sessionStorage`; a row of a `[data-basalt-index]` opens its preview on hover or focus where the preview stands beside the list (in a `[data-basalt-index-rest]` list the first row too, once in view), and a `[data-basalt-index-toggle]` button opens it under the row. Logic is its own copy of `setScheme` and `setAppearance`; parity is tested.
 */
import { APPEARANCE_KEY } from '../core/appearance'
import { SCHEME_ATTRIBUTE, SCHEME_KEY } from '../core/scheme'
import type { ThemeScriptOptions } from '../css/theme-script'

/** The scheme options both head scripts read; pass `themeScript()` the same ones. */
export type SiteScriptOptions = Pick<ThemeScriptOptions, 'key' | 'attribute' | 'cookie'>

/** One year, as `setScheme` mirrors its cookie. */
const COOKIE_MAX_AGE = 31536000

/** The duties of the script, each shipped on its own: a page asks only for the parts it renders. */
export type SiteScriptPart =
  | 'scheme'
  | 'accent'
  | 'copy'
  | 'tabs'
  | 'nav'
  | 'picture'
  | 'follow'
  | 'diagram'
  | 'motion'
  | 'index'
  | 'days'

const ALL_PARTS: readonly SiteScriptPart[] = [
  'scheme',
  'accent',
  'copy',
  'tabs',
  'nav',
  'picture',
  'follow',
  'diagram',
  'motion',
  'index',
  'days',
]

/**
 * The inline script the static parts share: `ThemeSwitch` applies and stores the scheme, `AccentSwitch` the accent, `SiteCodeBlock`
 * copies its block, `SiteTabs` shows a panel, `SiteHeader`'s menus get the arrow keys, a followed link closes its menu, an eager `SitePicture` loads the file it shows, and the light of a `SiteBento` (its default, `light="follow"`) follows the pointer, a `SiteDayBarsGroup` reads one day across its charts, a `SiteDiagram` changes scene with the scroll, and `SiteMotionToggle` stops the page's motion, and a `SiteIndex` opens its previews. `basaltAstro()`
 * inlines it, after `themeScript()` with the same scheme options, into each built page that renders one of
 * those parts, with only the duties that page renders (`parts`, all of them by default); a page with none ships
 * `themeScript()` alone. The dev server and a site with an adapter inline all of them on every page.
 * A unit test holds it and `themeScript()` to about 4.5 kB gzip together.
 * A TanStack Start or Vite content site inlines `themeScript()` then `siteScript()` in its head with the same scheme options.
 *
 * @useWhen a content site outside Astro (TanStack Start, Vite) needs the theme switch, the copy button and the tabs without the astro integration
 * @neverWhen the site is Astro: `basaltAstro()` inlines both head scripts itself
 * @instead basaltAstro
 */
export function siteScript(
  options: SiteScriptOptions = {},
  parts: readonly SiteScriptPart[] = ALL_PARTS,
): string {
  const has = (part: SiteScriptPart): boolean => parts.includes(part)
  const [scheme, accent, copy, tabs, nav, picture, follow, diagram, motion, index, days] =
    ALL_PARTS.map(has)
  if (!ALL_PARTS.some(has)) return ''
  const key = JSON.stringify(options.key ?? SCHEME_KEY)
  const attr = JSON.stringify(options.attribute ?? SCHEME_ATTRIBUTE)
  const cookie = JSON.stringify(options.cookie ?? null)
  const out: string[] = [
    `(function(){var d=document,r=d.documentElement${scheme ? `,k=${key},a=${attr},n=${cookie}` : ''};`,
  ]
  if (tabs) {
    out.push(
      `r.setAttribute("data-basalt-js","");`,
      `function pick(b,f){var g=b.closest("[data-basalt-tabs]");if(!g)return;var l=b.getAttribute("data-tab"),ts=g.querySelectorAll("[role=tab]"),ps=g.querySelectorAll("[role=tabpanel]"),i;`,
      `for(i=0;i<ts.length;i++){var o=ts[i]===b;ts[i].setAttribute("aria-selected",String(o));ts[i].tabIndex=o?0:-1}`,
      `for(i=0;i<ps.length;i++){if(ps[i].getAttribute("data-label")===l)ps[i].setAttribute("data-on","");else ps[i].removeAttribute("data-on")}`,
      `g.setAttribute("data-picked","");if(f)b.focus()}`,
      `function link(){var gs=d.querySelectorAll("[data-basalt-tabs]");for(var j=0;j<gs.length;j++){var ts=gs[j].querySelectorAll("[role=tab]"),ps=gs[j].querySelectorAll("[role=tabpanel]");`,
      `for(var i=0;i<ts.length;i++)for(var m=0;m<ps.length;m++)if(ps[m].getAttribute("data-label")===ts[i].getAttribute("data-tab")){var k="bt"+j+"-"+i;ts[i].id=k+"t";ps[m].id=k+"p";ts[i].setAttribute("aria-controls",k+"p");ps[m].setAttribute("aria-labelledby",k+"t")}}}`,
      // key-listener: a static page has no React and no hotkey library; the tab strip's arrow keys
      `d.addEventListener("keydown",function(e){var t=e.target instanceof Element?e.target.closest("[role=tab]"):null;if(!t)return;var g=t.closest("[data-basalt-tabs]");if(!g||e.altKey||e.ctrlKey||e.metaKey)return;`,
      `var ts=g.querySelectorAll("[role=tab]"),i=[].indexOf.call(ts,t),k=e.key,rt=getComputedStyle(g).direction==="rtl",nx=rt?"ArrowLeft":"ArrowRight",pv=rt?"ArrowRight":"ArrowLeft",n=k===nx?i+1:k===pv?i-1:k==="Home"?0:k==="End"?ts.length-1:-9;if(n===-9)return;e.preventDefault();pick(ts[(n+ts.length)%ts.length],1)});`,
    )
  }
  if (scheme) {
    out.push(
      `function cur(){return r.getAttribute(a)||"auto"}`,
      `function sync(){var v=cur(),b=d.querySelectorAll("[data-basalt-scheme]");for(var i=0;i<b.length;i++)b[i].setAttribute("aria-pressed",String(b[i].getAttribute("data-basalt-scheme")===v));bar()}`,
      // `syncThemeColor`'s copy: the browser bar takes the picked scheme's color
      `function bar(){var m=d.querySelectorAll('meta[name="theme-color"][media^="(prefers-color-scheme"]'),p,i;for(i=0;i<m.length;i++){m[i].dataset.own=m[i].dataset.own||m[i].content;if(m[i].getAttribute("media")==="(prefers-color-scheme: "+cur()+")")p=m[i].dataset.own}for(i=0;i<m.length;i++)m[i].content=p||m[i].dataset.own}`,
    )
  }
  if (accent) {
    out.push(
      `function sa(){var v=r.getAttribute("data-accent")||"default",b=d.querySelectorAll("[data-basalt-accent]");for(var i=0;i<b.length;i++)b[i].setAttribute("aria-pressed",String(b[i].getAttribute("data-basalt-accent")===v))}`,
    )
  }
  if (copy) {
    // a code block wider than its frame scrolls sideways: a named tab stop, so the keyboard can scroll
    // it. The observer sees a block in a tab panel or a disclosure once it is shown, and a narrowed one.
    out.push(
      `function ov(){var o=new ResizeObserver(function(l){for(var e of l){var p=e.target;if(p.scrollWidth>p.clientWidth){var f=p.closest("[data-basalt-code]"),c=f.querySelector("[data-basalt-copy]");p.tabIndex=0;p.role="group";`,
      `if(c)p.ariaLabel=f.getAttribute("data-scroll-label")||c.ariaLabel||c.firstChild.textContent}else if(p.role=="group"){p.removeAttribute("tabindex");p.role=p.ariaLabel=null}}});for(var p of d.querySelectorAll("[data-basalt-code] pre"))o.observe(p)}`,
    )
  }
  if (motion) {
    // the choice lasts the visit: every toggle and its target follow it, one event a target. Applied
    // once the body is parsed, since the script runs in the head
    out.push(
      `function mo(v){var s=[];for(var b of d.querySelectorAll("[data-basalt-motion]")){var q=b.getAttribute("data-target")||"main",t=b.closest(q)||d.querySelector(q);b.toggleAttribute("data-paused",v);`,
      `if(t&&s.indexOf(t)<0){s.push(t);if(v)t.setAttribute("data-motion","reduced");else t.removeAttribute("data-motion");t.dispatchEvent(new CustomEvent("basalt:motion",{bubbles:!0,detail:{paused:v}}))}}}`,
      `function ml(){try{if(sessionStorage.getItem("basalt:motion"))mo(!0)}catch(x){}}`,
      `if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",ml);else ml();`,
    )
  }
  if (tabs || scheme || accent || copy || motion) {
    out.push(
      `d.addEventListener("click",function(e){var t=e.target instanceof Element?e.target:null;if(!t)return;`,
    )
    if (tabs) out.push(`var tb=t.closest("[role=tab]");if(tb){pick(tb,0);return}`)
    if (scheme) {
      out.push(
        `var s=t.closest("[data-basalt-scheme]");if(s){var v=s.getAttribute("data-basalt-scheme");`,
        `if(v==="auto")r.removeAttribute(a);else if(v==="light"||v==="dark")r.setAttribute(a,v);else return;`,
        `try{localStorage.setItem(k,v)}catch(x){}`,
        `if(n)try{d.cookie=n+"="+v+"; path=/; max-age=${COOKIE_MAX_AGE}; SameSite=Lax"}catch(x){}sync();return}`,
      )
    }
    if (accent) {
      out.push(
        `var ac=t.closest("[data-basalt-accent]");if(ac){var w=ac.getAttribute("data-basalt-accent");`,
        `if(w==="default")r.removeAttribute("data-accent");else r.setAttribute("data-accent",w);`,
        // the `setAppearance` contract: the accent merged into the stored object, the key gone when it is empty
        `if(!ac.closest("[data-persist]")){var m;try{m=JSON.parse(localStorage.getItem(${JSON.stringify(APPEARANCE_KEY)}))}catch(x){}if(!m||typeof m!=="object"||Array.isArray(m))m={};try{`,
        `if(w==="default")delete m.accent;else m.accent=w;`,
        `if(Object.keys(m).length)localStorage.setItem(${JSON.stringify(APPEARANCE_KEY)},JSON.stringify(m));else localStorage.removeItem(${JSON.stringify(APPEARANCE_KEY)})}catch(x){}}sa();return}`,
      )
    }
    if (motion) {
      out.push(
        `var mb=t.closest("[data-basalt-motion]");if(mb){var mv=!mb.hasAttribute("data-paused");`,
        `try{if(mv)sessionStorage.setItem("basalt:motion","1");else sessionStorage.removeItem("basalt:motion")}catch(x){}mo(mv);return}`,
      )
    }
    // the copy duty comes last: it ends the handler with a bare `return` when the click is not a copy
    if (copy) {
      out.push(
        `var c=t.closest("[data-basalt-copy]");if(!c)return;var f=c.closest("[data-basalt-code]"),p=f&&f.querySelector("pre");`,
        `if(!p)return;var x=p.innerText,done=function(){`,
        `var o=f.querySelector("[data-basalt-copy-status]");c.setAttribute("data-copied","");if(o)o.textContent=c.getAttribute("data-copied-label")||"";`,
        `setTimeout(function(){c.removeAttribute("data-copied");if(o)o.textContent=""},1500)};`,
        // `String` as the reject handler: a refused write stays quiet, in six bytes of the budget
        `if(navigator.clipboard)return navigator.clipboard.writeText(x).then(done,String);`,
        // plain http has no clipboard API, and the string cannot import writeClipboard: its textarea copy,
        // gone before a paint (fixed, so select() scrolls nothing), then the focus back
        `var h=d.activeElement,o=d.createElement("textarea");o.value=x;o.style="position:fixed";f.append(o);o.select();`,
        `var y=d.execCommand("copy");o.remove();h.focus({preventScroll:!0});y&&done()`,
      )
    }
    out.push('});')
  }
  if (nav) {
    out.push(
      `function pp(b){return d.getElementById(b.getAttribute("popovertarget"))}`,
      // key-listener: a static page has no React and no hotkey library; the site nav's arrow keys
      // Escape also drops a pending hover, which would reopen the panel it has just closed
      `var x;d.addEventListener("keydown",function(e){x=e.key==="Escape";x&&clearTimeout(tm);var t=e.target instanceof Element?e.target.closest("[data-basalt-top]"):null;if(!t||e.altKey||e.ctrlKey||e.metaKey)return;`,
      `var l=[].slice.call(t.closest("[data-basalt-nav]").querySelectorAll("[data-basalt-top]")),i=l.indexOf(t),k=e.key,p=t.hasAttribute("popovertarget")?pp(t):null;`,
      `if(k==="ArrowDown"&&p&&p.showPopover){e.preventDefault();p.showPopover();var a=p.querySelector("a");if(a)a.focus();return}`,
      `var rt=getComputedStyle(t).direction==="rtl",nx=rt?"ArrowLeft":"ArrowRight",pv=rt?"ArrowRight":"ArrowLeft",n=k===nx?i+1:k===pv?i-1:k==="Home"?0:k==="End"?l.length-1:-9;if(n===-9)return;e.preventDefault();`,
      `var o=l[(n+l.length)%l.length],q=o.hasAttribute("popovertarget")?pp(o):null;o.focus();if(p&&q&&p.showPopover&&p.matches(":popover-open"))q.showPopover()});`,
      `var tm=0;if(!("interestForElement" in HTMLButtonElement.prototype)){`,
      `d.addEventListener("mouseover",function(e){var t=e.target instanceof Element?e.target:null;if(!t)return;clearTimeout(tm);var b=t.closest("[data-basalt-top][popovertarget]");`,
      `if(b){var p=pp(b);if(p&&p.showPopover&&!p.matches(":popover-open"))tm=setTimeout(function(){p.showPopover()},d.querySelector("[data-slot=site-menu-panel]:popover-open")?0:120);return}`,
      `if(t.closest("[data-slot=site-menu-panel]"))return;`,
      `tm=setTimeout(function(){var o=d.querySelector("[data-slot=site-menu-panel]:popover-open");if(o)o.hidePopover()},200)})}`,
      // the browser's own hover delay cannot be cancelled, only refused as it ends: an `interest` after
      // Escape, with the pointer over nothing new since, is the one the dismissal outran
      `d.addEventListener("pointerover",function(){x=0},!0);d.addEventListener("interest",function(e){x&&e.preventDefault()},!0);`,
      // a link in the sheet or a panel ends the menu it sits in: a same-page anchor does not unload the page
      `d.addEventListener("click",function(e){var t=e.target.closest("[data-slot^=site-menu] a");if(t)t.closest("[popover]").hidePopover();`,
      // the skip link's target: a `<main>` with no id gets it as the link is followed
      `if(t=e.target.closest("[data-basalt-skip]")){var h=t.hash.slice(1),m=d.querySelector("main");if(m&&!d.getElementById(h))m.id=h}});`,
    )
  }
  if (picture) {
    // the shown `<picture>` is `block`, inside a closed panel too, and `inline` before the stylesheet
    // applies; the observer sees each image as it is parsed or added later, `load` a late stylesheet
    out.push(
      `function ei(){for(var i of d.querySelectorAll("img[data-basalt-eager]"))if(getComputedStyle(i.parentNode).display=="block")i.loading="eager"}`,
      `new MutationObserver(ei).observe(r,{childList:!0,subtree:!0,attributeFilter:[${attr},"data-accent"]});`,
      'matchMedia("(prefers-color-scheme:dark)").onchange=ei;addEventListener("load",ei);',
    )
  }
  if (follow) {
    out.push(
      `d.addEventListener("pointermove",function(e){var t=e.target instanceof Element?e.target.closest("[data-basalt-follow]>*"):null;if(!t)return;`,
      `var b=t.getBoundingClientRect();t.style.setProperty("--basalt-light-x",e.clientX-b.left+"px");t.style.setProperty("--basalt-light-y",e.clientY-b.top+"px")});`,
    )
  }
  if (days) {
    // the pointed chart names the day; each chart of the group finds that day among its own
    out.push(
      `function dr(g,day){g.toggleAttribute("data-reading",!!day);for(var f of g.querySelectorAll("[data-dates]")){var l=f.getAttribute("data-dates").split(","),i=l.indexOf(day),o=f.querySelector("[data-readout]"),c=f.querySelector("[data-cursor]");`,
      `o.textContent=i<0?o.getAttribute("data-resting"):JSON.parse(f.getAttribute("data-readings"))[i];c.hidden=i<0;c.style.setProperty("--at",(i+.5)/l.length)}}`,
      `function dm(e){var t=e.target instanceof Element?e.target.closest("[data-basalt-days] [data-plot]"):null;if(!t)return;var f=t.closest("[data-dates]"),l=f.getAttribute("data-dates").split(","),b=t.getBoundingClientRect();`,
      `dr(t.closest("[data-basalt-days]"),l[Math.max(0,Math.min(l.length-1,Math.floor((e.clientX-b.left)/b.width*l.length)))])}`,
      `d.addEventListener("pointermove",dm);d.addEventListener("pointerdown",dm);`,
      `d.addEventListener("pointerout",function(e){var g=e.target instanceof Element?e.target.closest("[data-basalt-days]"):null;if(g&&!g.contains(e.relatedTarget))dr(g,"")});`,
    )
  }
  if (diagram) {
    // the numbers of `diagramKeys` (static/diagram-model.ts), mixed as `diagramFrame` mixes them
    out.push(
      `function dg(){for(let g of d.querySelectorAll("[data-basalt-diagram]")){let st=g.querySelectorAll("[data-step]"),sg=g.querySelector("[data-stage]"),rm=matchMedia("(prefers-reduced-motion:reduce)"),last=st.length-1,shown=0,w=0,ac;`,
      `let els=[...g.querySelectorAll("[data-k]")].map(function(e){return[e,JSON.parse(e.getAttribute("data-k")),JSON.parse(e.getAttribute("data-s"))]});`,
      `function cl(v){return v<0?0:v>1?1:v}`,
      `function draw(p){var i=Math.floor(p),j=Math.min(i+1,last),u=cl((p-i-.25)*2),t=u*u*(3-2*u);`,
      `for(var[e,k,s]of els){var a=k[i],b=k[j],v,o;if(a[0]&&b[0]){v=a.map(function(x,n){return x+(b[n]-x)*t});o=v[0]}else{o=a[0]?a[0]*cl(1-2*t):b[0]*cl(2*t-1);v=a[0]?a:b[0]?b:a[1]!=null?a:b}`,
      `e.setAttribute("opacity",o);if(v.length<2)continue;`,
      `if(!s){e.setAttribute("d","M"+v[1]+" "+v[2]+"C"+v.slice(3).join(" "));continue}`,
      `var c=e.children;e.setAttribute("transform","translate("+v[1]+" "+v[2]+")");c[0].setAttribute("width",v[3]);c[0].setAttribute("height",v[4]);`,
      `c[1].setAttribute("x",v[5]);c[1].setAttribute("y",v[6]);var q=s[t<.5?i:j];for(var n=2;n<c.length;n++){c[n].setAttribute("x",v[5]);c[n].setAttribute("y",v[7]);c[n].setAttribute("display",n-2===q?"inline":"none")}}}`,
      // the reading line: a step's middle on a wide screen, its head under the stacked picture
      `function up(){var small=sg.offsetWidth>g.offsetWidth*.9,line=innerHeight*(small?.68:.5),c=[...st].map(function(x){var b=x.getBoundingClientRect();return b.top+(small?60:b.height/2)}),p=0;`,
      `for(var i=0;i<last;i++){if(line>=c[i+1])p=i+1;else if(line>c[i]){p=i+(line-c[i])/(c[i+1]-c[i]);break}}`,
      `var h=Math.round(p);st.forEach(function(x,n){x.toggleAttribute("data-here",n===h)});if(rm.matches||g.closest("[data-motion=reduced]"))p=h;if(Math.abs(p-shown)>.001)draw(shown=p)}`,
      `function on(){if(!w)w=requestAnimationFrame(function(){w=0;up()})}`,
      `g.setAttribute("data-live","");new IntersectionObserver(function(l){if(ac)ac.abort();if(!l[l.length-1].isIntersecting)return;ac=new AbortController();`,
      `addEventListener("scroll",on,{passive:!0,signal:ac.signal});addEventListener("resize",on,{signal:ac.signal});on()}).observe(g)}}`,
    )
  }
  if (index) {
    // CSS decides the layout: a preview it has positioned stands beside the list, one row at a time
    out.push(
      `r.setAttribute("data-basalt-js-index","");var it=0;`,
      `function iw(t){return t instanceof Element&&!t.closest("[data-slot=site-index-preview]")?t.closest("[data-slot=site-index-row]"):null}`,
      `function io(w){var g=w.closest("[data-basalt-index]"),p=w.querySelector("[data-slot=site-index-preview]");if(!p||getComputedStyle(p).position!=="absolute")return;`,
      `for(var o of g.querySelectorAll("[data-active]"))o.removeAttribute("data-active");w.setAttribute("data-active","");`,
      // level with the row, inside the list and the viewport
      `var h=p.offsetHeight,t=g.getBoundingClientRect().top,m=g.offsetHeight-h;`,
      `p.style.top=Math.round(Math.max(Math.min(w.getBoundingClientRect().top-t,m,innerHeight-t-h-8),Math.min(8-t,m),0))+"px"}`,
      // a preview beside the list is out of flow, so the list reserves the tallest one's height; the observer
      // sees a picture that loads and a change of layout
      // `markResting`: the preview open at rest becomes the active row once somebody can see the list
      `var iv;function ir(){iv=new IntersectionObserver(function(l){for(var e of l){var g=e.target;if(!e.isIntersecting)continue;iv.unobserve(g);`,
      `var p=g.querySelector(":scope>:first-child li:first-child>[data-slot=site-index-preview]");if(p&&!g.querySelector("[data-active]"))io(p.closest("[data-slot=site-index-row]"))}},{rootMargin:"0px 0px -12% 0px"});`,
      `var ro=new ResizeObserver(function(l){for(var e of l){var g=e.target.closest("[data-basalt-index]"),h=0;`,
      `for(var p of g.querySelectorAll("[data-slot=site-index-preview]"))if(getComputedStyle(p).position==="absolute")h=Math.max(h,p.offsetHeight);g.style.minHeight=h?h+"px":""}});`,
      // a list rendered later (a client island, a client-side navigation) is observed as it arrives
      `function ob(){for(var p of d.querySelectorAll("[data-slot=site-index-preview]"))ro.observe(p);for(var g of d.querySelectorAll("[data-basalt-index-rest]"))if(!g.querySelector("[data-active]"))iv.observe(g)}ob();new MutationObserver(ob).observe(r,{childList:!0,subtree:!0})}`,
      // a short rest, so a pointer on its way to the preview does not switch it
      `d.addEventListener("pointerover",function(e){clearTimeout(it);var w=iw(e.target);if(w)it=setTimeout(function(){io(w)},70)});`,
      `d.addEventListener("focusin",function(e){var w=iw(e.target);if(w){clearTimeout(it);io(w)}});`,
      `d.addEventListener("click",function(e){var b=e.target instanceof Element&&e.target.closest("[data-basalt-index-toggle]");`,
      `if(b)b.setAttribute("aria-expanded",String(b.closest("[data-slot=site-index-row]").toggleAttribute("data-open")))});`,
    )
  }
  if (scheme || accent || tabs || copy || diagram || index) {
    out.push(
      `function init(){${scheme ? 'sync();' : ''}${accent ? 'sa();' : ''}${tabs ? 'link();' : ''}${copy ? 'ov();' : ''}${index ? 'ir();' : ''}${diagram ? 'dg()' : ''}}`,
      `if(d.readyState==="loading")d.addEventListener("DOMContentLoaded",init);else init()`,
    )
  }
  out.push('})()')
  return out.join('')
}
