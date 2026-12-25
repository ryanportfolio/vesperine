import {mountSmoothScroll} from './smooth-scroll.mjs';

// Wraps a page in the spring scroll layer, for every visitor. Load it render-blocking so the layer
// is in place before the first paint.
//   mountPageScroll(options) -> {destroy, reveal}, or undefined when nothing was mounted
//     header   selector of the site header (default 'body > header'; null for none)
//                fixed or absolute: stays outside the layer and paints above it
//                sticky: made fixed while mounted; the layer reserves its height
//                static or relative: moves into the layer with the content
//     content  selectors moved into the layer (default main, body > footer). With an in-flow
//              header they must be siblings, and together every in-flow child of that parent;
//              the mount refuses and warns otherwise.
//     layer, spacer   existing [data-scroll-layer] and [data-scroll-spacer] elements, for
//              frameworks that render them (nothing is moved; content, body box and header
//              offset are the site's CSS on [data-scroll-content])
//     gap      px kept below the header for anchor, focus and scrollIntoView targets (default
//              20; an element's own scroll-margin-top wins when larger)
//   reveal(element, {block, behavior})   scroll an element in the layer into view, as
//              scrollIntoView does; block start | center | end | nearest
// While mounted, Element.prototype.scrollIntoView routes elements inside the layer through
// reveal, so router hash scrolls, form validation and "scroll to" buttons still work.
// Sets html[data-smooth-scroll] and window.smoothScroll, then fires 'smoothscroll:ready' on
// window. Any error undoes every change and leaves native scrolling.
export function mountPageScroll({header: headerSelector = 'body > header', content = ['main', 'body > footer'], layer: givenLayer, spacer: givenSpacer, gap = 20} = {}) {
  const root = document.documentElement;
  if (!mountSmoothScroll || 'smoothScroll' in root.dataset) return;
  const undo = [];
  const events = new AbortController();
  let controller;
  const destroy = () => {
    events.abort();
    controller?.destroy();
    controller = undefined;
    while (undo.length) undo.pop()();
    delete root.dataset.smoothScroll;
    delete window.smoothScroll;
  };
  const px = value => parseFloat(value) || 0;
  try {
    // Set first, so CSS keyed on it applies to everything measured below.
    root.dataset.smoothScroll = '';
    const header = headerSelector ? document.querySelector(headerSelector) : null;
    if (headerSelector && headerSelector !== 'body > header' && !header) throw new Error(`no header matches ${headerSelector}`);
    const position = header ? getComputedStyle(header).position : '';
    const sticky = position === 'sticky';
    const overlay = header && !['static', 'relative'].includes(position) ? header : null;
    if (overlay) {
      const style = overlay.getAttribute('style');
      undo.push(() => { if (style === null) overlay.removeAttribute('style'); else overlay.setAttribute('style', style); });
      if (sticky) Object.assign(overlay.style, {position: 'fixed', top: '0', left: '0', right: '0'});
      // The layer follows the header in document order (tab and reading order stay native), so
      // a header without a z-index would paint under it.
      if (getComputedStyle(overlay).zIndex === 'auto') overlay.style.zIndex = '1';
    }

    let layer = givenLayer, spacer = givenSpacer, box, source, stickyHeight = 0;
    if (!layer) {
      const parts = content.map(selector => document.querySelector(selector)).filter(Boolean);
      if (!parts.length) throw new Error(`no content matches ${content.join(', ')}`);
      const moved = overlay || !header ? parts : [header, ...parts];
      source = moved[0].parentElement;
      if (moved.some(element => element.parentElement !== source)) throw new Error('header and content must be siblings');
      if (overlay && moved.some(element => element.contains(overlay))) throw new Error('the fixed header must not sit inside the content');
      const skip = new Set(['script', 'style', 'link', 'template', 'noscript', 'meta']);
      const left = [...source.children].filter(element => {
        if (moved.includes(element) || element === overlay || skip.has(element.localName)) return false;
        const style = getComputedStyle(element);
        return style.display !== 'none' && !['fixed', 'absolute'].includes(style.position) && element.getBoundingClientRect().height > 0;
      });
      if (left.length) throw new Error(`in-flow elements would stay outside the layer: ${left.map(element => element.localName + (element.id ? `#${element.id}` : '')).join(', ')}; add them to content`);
      if (!['block', 'flow-root'].includes(getComputedStyle(source).display)) console.warn(`Smooth scroll: ${source.localName} is display:${getComputedStyle(source).display}; copy its layout rules onto [data-scroll-content].`);
      const marks = moved.map(element => {
        const mark = document.createComment('');
        element.before(mark);
        return mark;
      });
      layer = document.createElement('div');
      box = document.createElement('div');
      spacer = document.createElement('div');
      layer.dataset.scrollLayer = '';
      box.dataset.scrollContent = '';
      spacer.dataset.scrollSpacer = '';
      spacer.setAttribute('aria-hidden', 'true');
      marks[0].before(layer);
      layer.after(spacer);
      undo.push(() => {
        moved.forEach((element, index) => marks[index].replaceWith(element));
        layer.remove();
        spacer.remove();
      });
      // The engine makes the layer a flex column; one block box inside keeps the content in
      // normal flow (auto margins, margin collapsing) as it was in its parent.
      box.style.display = 'flow-root';
      box.append(...moved);
      layer.append(box);
    }
    // The content left its parent's box (body padding and margins, a centred max-width): carry
    // that inset over, plus the height a sticky header held in the flow before it became fixed.
    // The parent keeps its own width and inset around the spacer, so the spacer gives the
    // vertical inset back; the document stays as long as it was.
    const fit = () => {
      if (sticky) stickyHeight = overlay.getBoundingClientRect().height;
      if (!box) return;
      const style = getComputedStyle(source), rect = source.getBoundingClientRect();
      const above = px(style.marginTop) + px(style.borderTopWidth) + px(style.paddingTop);
      const below = px(style.paddingBottom) + px(style.borderBottomWidth) + px(style.marginBottom);
      Object.assign(box.style, {
        paddingLeft: `${rect.left + px(style.borderLeftWidth) + px(style.paddingLeft)}px`,
        paddingRight: `${root.clientWidth - rect.right + px(style.borderRightWidth) + px(style.paddingRight)}px`,
        paddingTop: `${above + stickyHeight}px`,
        paddingBottom: `${below}px`,
      });
      Object.assign(spacer.style, {marginTop: `${-above}px`, marginBottom: `${-below}px`});
    };
    fit();
    addEventListener('resize', fit, {passive: true, signal: events.signal});
    document.fonts.ready.then(() => { if (!events.signal.aborted) fit(); });

    controller = mountSmoothScroll(layer, spacer, '100%');
    window.smoothScroll = controller;
    const headerBottom = () => overlay ? Math.max(0, overlay.getBoundingClientRect().bottom) : 0;
    const reveal = (element, {block = 'start', behavior = 'auto', jump = false} = {}) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      // Document offset, and where the element sits once the spring reaches the target.
      const top = rect.top - layer.getBoundingClientRect().top;
      const viewTop = top - scrollY;
      const head = headerBottom() + Math.max(gap, px(style.scrollMarginTop));
      const end = top + rect.height - innerHeight + px(style.scrollMarginBottom);
      let to;
      if (block === 'center') to = top - (innerHeight + headerBottom() - rect.height) / 2;
      else if (block === 'end') to = end;
      else if (block === 'nearest') {
        if (viewTop >= head && viewTop + rect.height <= innerHeight) return;
        to = viewTop < head || rect.height > innerHeight - head ? top - head : end;
      } else to = top - head;
      window.scrollTo({top: Math.max(0, to), behavior: behavior === 'smooth' ? 'smooth' : 'instant'});
      // An incoming #fragment lands in place instead of gliding in from the top.
      if (jump) { controller.scrollY.set(scrollY); controller.y.jump(-scrollY); }
    };
    // The fixed layer is never scrolled itself, so scrollIntoView finds nothing to move. Inner
    // scroll containers still scroll natively first.
    const nativeScrollIntoView = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (options) {
      nativeScrollIntoView.call(this, options);
      if (!layer.contains(this)) return;
      const settings = options && typeof options === 'object' ? options : {block: options === false ? 'end' : 'start'};
      reveal(this, {block: settings.block, behavior: settings.behavior});
    };
    undo.push(() => { Element.prototype.scrollIntoView = nativeScrollIntoView; });

    const byHash = hash => {
      if (hash.length < 2) return null;
      try { return document.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; }
    };
    document.addEventListener('click', event => {
      const link = event.target.closest('a[href]');
      if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.origin !== location.origin || link.pathname !== location.pathname || !link.hash) return;
      const target = byHash(link.hash);
      if (!target || !layer.contains(target)) return;
      event.preventDefault();
      history.pushState({landed: true}, '', link.hash);
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({preventScroll: true});
      reveal(target, {behavior: 'smooth'});
    }, {signal: events.signal});
    // Focus that lands off screen comes into view: keyboard focus when it is partly hidden, any
    // other focus (scripts, after a click) only when it is wholly off screen, since a clicked
    // control is already in view.
    let pointerFocus = false;
    document.addEventListener('pointerdown', () => { pointerFocus = true; }, {capture: true, signal: events.signal});
    document.addEventListener('keydown', () => { pointerFocus = false; }, {capture: true, signal: events.signal});
    document.addEventListener('focusin', event => {
      if (!layer.contains(event.target) || !event.target.matches('a[href],button,input,select,textarea,summary,[contenteditable],[tabindex]')) return;
      const bounds = event.target.getBoundingClientRect();
      const hidden = pointerFocus ? bounds.bottom < 0 || bounds.top > innerHeight : bounds.top < headerBottom() || bounds.bottom > innerHeight;
      if (hidden) reveal(event.target, {behavior: 'smooth', block: pointerFocus ? 'center' : 'start'});
    }, {signal: events.signal});
    // Entries that were landed once are marked: Back and Forward to them keep the position the
    // browser restores. (Differs from the harnessfirmware.com original.)
    const fragment = event => {
      if (event && history.state?.landed) return;
      history.replaceState({...history.state, landed: true}, '');
      const target = byHash(location.hash);
      if (target && layer.contains(target)) reveal(target, {jump: true});
    };
    addEventListener('hashchange', fragment, {signal: events.signal});
    // Reload and back/forward restore the old position; landing the fragment there would glide
    // the page back to it. Late fonts move every offset below them, so a fresh load lands the
    // fragment again once they are in, unless the reader has already scrolled.
    if (!['reload', 'back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type)) {
      let scrolled = false;
      for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(type, () => { scrolled = true; }, {once: true, passive: true, signal: events.signal});
      fragment();
      document.fonts.ready.then(() => { if (!events.signal.aborted && !scrolled) fragment(); });
    }
    dispatchEvent(new Event('smoothscroll:ready'));
    return {destroy, reveal};
  } catch (error) {
    destroy();
    console.warn('Smooth scroll unavailable; native scrolling kept.', error);
  }
}
