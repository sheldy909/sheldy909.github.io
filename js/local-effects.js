'use strict';

const localMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* Меню оставляет обычные ссылки в HTML. Блокировку и фокус включает только JS. */
(() => {
  const root = document.documentElement;
  const header = document.querySelector('.site-header');
  const shell = document.querySelector('.menu-shell');
  const panel = document.querySelector('.menu-overlay');
  const button = document.querySelector('.menu-button');
  const page = document.querySelector('.main');
  const profile = page?.querySelector('.header > .person');
  if (!header || !shell || !panel || !button || !profile || !('inert' in HTMLElement.prototype)) return;

  const compact = window.matchMedia('(max-width: 1199px)');
  const mobileProfile = profile.cloneNode(true);
  mobileProfile.classList.add('mobile-profile');
  shell.before(mobileProfile);
  const links = [...panel.querySelectorAll('a[href]')];
  const disabled = [];
  let open = false;
  let busy = false;
  let savedScroll = 0;
  let transition = 0;
  function unlockPage() {
    for (const element of disabled.splice(0)) element.inert = false;
    if (!root.classList.contains('menu-lock')) return;
    root.classList.remove('menu-lock');
    root.style.removeProperty('--menu-lock-top');
    root.style.removeProperty('--menu-lock-gap');
    window.scrollTo({ top: savedScroll, behavior: 'instant' });
    document.dispatchEvent(new Event('site:menu-lock'));
  }

  async function openMenu() {
    if (busy || !compact.matches) return;
    busy = true;
    const current = ++transition;
    savedScroll = window.scrollY;
    siteTransition.anchor(page);
    const scrollbarWidth = window.innerWidth - root.clientWidth;
    root.style.setProperty('--menu-lock-top', `${-savedScroll}px`);
    root.style.setProperty('--menu-lock-gap', `${scrollbarWidth}px`);
    root.classList.add('menu-lock');
    document.dispatchEvent(new Event('site:menu-lock'));
    const background = document.querySelectorAll(
      '.main-wrapper, .skip-link, .portfolio-scrollbar, .scroll-to-top--floating'
    );
    for (const element of background) {
      if (element.inert) continue;
      element.inert = true;
      disabled.push(element);
    }

    root.dataset.menuStage = 'page-out';
    await siteTransition.wait(page, 'scaleDown');
    if (current !== transition) return;
    root.dataset.menuStage = 'menu-in';
    header.setAttribute('role', 'dialog');
    header.setAttribute('aria-modal', 'true');
    header.setAttribute('aria-label', 'Меню');
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-label', 'Закрыть меню');
    panel.inert = false;
    panel.removeAttribute('aria-hidden');
    panel.dataset.open = '';
    panel.scrollTop = 0;
    open = true;
    links[0]?.focus({ preventScroll: true });
    await siteTransition.wait(panel, 'scaleUp');
    if (current === transition) busy = false;
  }

  async function closeMenu(navigation = null) {
    if (root.dataset.menuStage === 'page-out') {
      if (root.hasAttribute('data-menu-cancel')) return;
      root.setAttribute('data-menu-cancel', '');
      const current = ++transition;
      const exit = siteTransition.find(page, 'scaleDown');
      if (exit?.playState === 'running') {
        exit.reverse();
        await siteTransition.finish(exit);
      }
      if (current === transition) {
        resetMenu();
        button.focus({ preventScroll: true });
      }
      return;
    }
    if (!open) return;
    busy = true;
    const current = ++transition;
    open = false;
    button.focus({ preventScroll: true });
    panel.inert = true;
    panel.setAttribute('aria-hidden', 'true');
    root.dataset.menuStage = 'menu-out';
    panel.dataset.closing = '';
    delete panel.dataset.open;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', 'Открыть меню');
    const icon = button.querySelector('.menu-icon');
    const lines = icon.getAnimations({ subtree: true }).filter(item => item.transitionProperty === 'transform');
    await Promise.all([siteTransition.wait(panel, 'scaleDown'), ...lines.map(siteTransition.finish)]);
    if (current !== transition) return;
    delete panel.dataset.closing;
    header.removeAttribute('role');
    header.removeAttribute('aria-modal');
    header.removeAttribute('aria-label');
    if (navigation && !navigation.samePage) {
      siteTransition.navigate(navigation.url, resetMenu);
      return;
    }
    page.style.setProperty('--page-exit-origin', `${savedScroll}px`);
    root.dataset.menuStage = 'page-in';
    unlockPage();
    await siteTransition.wait(page, 'scaleUp');
    if (current !== transition) return;
    delete root.dataset.menuStage;
    page.style.removeProperty('--page-exit-origin');
    busy = false;
  }

  panel.inert = true;
  panel.setAttribute('aria-hidden', 'true');
  root.classList.add('menu-ready');
  button.addEventListener('click', () => open || root.dataset.menuStage === 'page-out' ? closeMenu() : openMenu());
  // Переход из открытого меню ждёт, пока панель и значок закончат движение.
  document.addEventListener('site:navigate', event => {
    const { link, url, samePage } = event.detail;
    if (!open || !header.contains(link)) return;
    event.preventDefault();
    if (samePage && link === mobileProfile) savedScroll = 0;
    closeMenu({ url, samePage });
  });
  document.addEventListener('click', event => {
    if (!event.defaultPrevented && event.target.closest('a[href]')?.closest('.menu-overlay')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (open || root.dataset.menuStage === 'page-out')) {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key !== 'Tab') return;
    if (busy && !open) {
      event.preventDefault();
      return;
    }
    if (!open) return;

    const last = links.at(-1) ?? button;
    if (event.shiftKey && document.activeElement === mobileProfile) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      mobileProfile.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (open && !header.contains(event.target)) links[0]?.focus({ preventScroll: true });
  });
  function resetMenu() {
    transition++;
    open = false;
    busy = false;
    root.removeAttribute('data-menu-cancel');
    delete panel.dataset.closing;
    delete panel.dataset.open;
    delete root.dataset.menuStage;
    panel.inert = true;
    panel.setAttribute('aria-hidden', 'true');
    header.removeAttribute('role');
    header.removeAttribute('aria-modal');
    header.removeAttribute('aria-label');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', 'Открыть меню');
    unlockPage();
  }
  window.addEventListener('pagehide', resetMenu);
  compact.addEventListener('change', () => {
    if (!compact.matches && (open || busy)) resetMenu();
  });
})();

/* На коротких страницах видна ссылка в футере, на длинных она закреплена при прокрутке. */
(() => {
  const root = document.documentElement;
  const slot = document.querySelector('.footer-top-slot');
  const docked = slot?.querySelector('.scroll-to-top');
  if (!docked) return;

  const floating = docked.cloneNode(true);
  floating.classList.add('scroll-to-top--floating');
  floating.inert = true;
  document.body.append(floating);
  let frame = 0;
  let visible = false;
  let shift = 0;

  function update() {
    frame = 0;
    if (root.classList.contains('menu-lock')) return;
    const scrollY = window.scrollY;
    const height = window.innerHeight;
    const showAfter = Math.ceil(height * 1.25);
    const shortPage = root.scrollHeight - root.clientHeight < showAfter;
    const active = document.activeElement;
    slot.toggleAttribute('data-top-enhanced', !shortPage);
    floating.hidden = shortPage;

    // Разные пороги появления и скрытия исключают мигание при небольших движениях.
    const shouldShow = !shortPage && (visible ? scrollY > height * 1.05 : scrollY >= showAfter);
    if (!shortPage && (visible || shouldShow)) {
      const restingBottom = floating.getBoundingClientRect().bottom - shift;
      const nextShift = Math.min(0, slot.getBoundingClientRect().bottom - restingBottom);
      if (shift !== nextShift) {
        floating.style.setProperty('--top-dock-shift', `${nextShift}px`);
        shift = nextShift;
      }
    }
    if (visible !== shouldShow) {
      visible = shouldShow;
      floating.inert = !visible;
      floating.classList.toggle('is-visible', visible);
    }
    if (shortPage && active === floating) docked.focus({ preventScroll: true });
    if (shouldShow && active === docked) floating.focus({ preventScroll: true });
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function goToTop(event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.detail === 0) document.querySelector('#content')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: localMotion.matches ? 'instant' : 'smooth' });
  }

  floating.addEventListener('click', goToTop);
  docked.addEventListener('click', goToTop, { capture: true });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.querySelector('.main'));
  update();
})();

/* Карточки первого экрана появляются вместе со страницей. Остальные — при прокрутке. */
(() => {
  if (!('IntersectionObserver' in window)) return;
  const cards = document.querySelectorAll('[data-card-motion] > .collection__item');
  if (!cards.length) return;

  const page = document.querySelector('.main');
  const root = document.documentElement;
  const initialScroll = window.scrollY;
  const observer = new IntersectionObserver(entries => {
    const canAnimate = window.scrollY !== initialScroll && !localMotion.matches && !root.dataset.menuStage
      && !page.classList.contains('leaving')
      && !page.getAnimations().some(animation => animation.animationName === 'scaleUp'
        && (animation.pending || animation.playState === 'running'));

    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (!canAnimate) continue;
      target.setAttribute('data-entering', '');
      target.addEventListener('animationend', clearEntry);
      target.addEventListener('animationcancel', clearEntry);
    }
  }, { rootMargin: '0px 0px 72px' });

  function clearEntry(event) {
    if (event.animationName !== 'card-enter') return;
    const card = event.currentTarget;
    card.removeAttribute('data-entering');
    card.removeEventListener('animationend', clearEntry);
    card.removeEventListener('animationcancel', clearEntry);
  }

  for (const card of cards) observer.observe(card);
})();
