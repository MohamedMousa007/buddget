// Mockup kit: custom tags expanded into the app's real markup (class strings copied from the components named
// beside each one). Screens use these so chrome stays identical everywhere. window.OB2.hydrate(root) runs per frame.
(() => {
  const I = window.OB2_ICONS || {};
  const icon = (n, size = 24, sw = 1.75, cls = '') =>
    `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || ''}</svg>`;
  const t = (en, ar) => `<span class="t-en">${en ?? ''}</span><span class="t-ar">${ar ?? en ?? ''}</span>`;
  const A = (el, k, d = '') => el.getAttribute(k) ?? d;
  const tt = (el, k) => t(A(el, k + '-en'), A(el, k + '-ar') || A(el, k + '-en'));
  const L = (v) => (/^-?[\d.]+$/.test(v) ? v + 'px' : v); // bare numbers are px
  const Y = (el, y, b, d) => (el.getAttribute(b) != null ? `calc(100% - ${L(el.getAttribute(b))})` : L(A(el, y, d)));

  // BuddgyIcon (src/components/ai/BuddgyIcon.tsx): shell + mood face, buddgy-motion.css classes.
  const TONE = { ink: 'currentColor', brand: 'var(--color-brand-primary-bright)', green: 'var(--color-brand-green)', gold: 'var(--color-brand-gold)', amber: 'var(--color-brand-amber)', danger: 'var(--color-brand-red)', muted: 'var(--color-brand-text-muted)' };
  const FACES = {
    idle: ['ink', ['M10.25 10.75v5', 'M10.25 10.75h2a1.25 1.25 0 0 1 0 2.5h-2', 'M10.25 13.25h2.5a1.25 1.25 0 0 1 0 2.5h-2.5'], ''],
    awake: ['brand', ['M9.75 12.5v1.75', 'M14.25 12.5v1.75'], 'blink'],
    happy: ['gold', ['M8.5 14a1.75 1.75 0 0 1 3 0', 'M12.5 14a1.75 1.75 0 0 1 3 0'], 'hop'],
    done: ['green', ['M9.25 13.5 11 15.25l3.75-3.75'], 'draw'],
    thinking: ['brand', ['M9 13.5h.01', 'M12 13.5h.01', 'M15 13.5h.01'], 'think'],
    listening: ['brand', ['M9 12.5v1.5', 'M12 11v4.5', 'M15 12v2.5'], 'listen'],
    curious: ['brand', ['M9.75 13v1.25', 'M14.25 12v2.25', 'M13.25 10.5l2-.5'], 'tilt'],
    wink: ['gold', ['M9.75 12.5v1.75', 'M13.25 13.75l1-1 1 1', 'M10.75 16a1.75 1.75 0 0 0 2.5 0'], 'hop'],
    talking: ['brand', ['M9.75 11.75v1.5', 'M14.25 11.75v1.5', 'M11.25 15.25h1.5a.75.75 0 0 1 0 1.5h-1.5a.75.75 0 0 1 0-1.5z'], 'talk'],
    worried: ['amber', ['M9.75 13v1', 'M14.25 13v1', 'M8.75 11.75 10.5 11', 'M15.25 11.75 13.5 11', 'M10.75 16.5a2 2 0 0 1 2.5 0'], 'wobble'],
    alert: ['amber', ['M12 10.75v2.5', 'M12 15.75h.01'], 'shake'],
    sleepy: ['muted', ['M8.75 14h2', 'M13.25 14h2', 'M18.75 4.25h1.75l-1.75 2h1.75'], 'breathe'],
  };
  function buddgy({ mood = 'awake', size = 48, stroke = 1.75, filled = true, alive = true, lx = 0, ly = 0 } = {}) {
    const [tone, paths, motion] = FACES[mood] || FACES.awake;
    const fill = (v) => (filled ? ` fill="${v}"` : '');
    const face = paths.map((d, i) => {
      let cls = 'bg-fb'; let style = '';
      if (motion === 'blink' || ((mood === 'talking' || mood === 'curious') && i < 2)) cls += ' bg-blink';
      if (motion === 'think') { cls += ' bg-think'; style = `animation-delay:${i * 180}ms`; }
      if (motion === 'listen') { cls += ' bg-listen'; style = `animation-delay:${i * 120}ms`; }
      if (motion === 'draw') cls += ' bg-draw';
      if (mood === 'talking' && i === 2) cls += ' bg-talk';
      if (mood === 'sleepy' && i === 2) cls += ' bg-zzz';
      return `<path class="${cls}"${style ? ` style="${style}"` : ''} d="${d}"${motion === 'think' ? ' stroke-width="2.3"' : ''}/>`;
    }).join('');
    const faceMotion = { hop: 'bg-hop', wobble: 'bg-wobble', breathe: 'bg-breathe' }[motion] || '';
    const iconMotion = { tilt: 'bg-tilt', shake: 'bg-shake' }[motion] || '';
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" overflow="visible" role="img" aria-label="Buddgy">
      <g class="bg-fb ${alive ? 'bg-alive' : ''}"><g class="${iconMotion}"><g stroke="${mood === 'sleepy' ? TONE.muted : 'currentColor'}">
        <path${fill('var(--color-brand-elevated)')} d="M3.5 12.5a8.5 8.5 0 0 1 17 0V16a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5z"/>
        <path${fill('var(--color-brand-sunken)')} d="M10 8.5h4a3.5 3.5 0 0 1 3.5 3.5v2.5a3.5 3.5 0 0 1-3.5 3.5h-4a3.5 3.5 0 0 1-3.5-3.5V12a3.5 3.5 0 0 1 3.5-3.5z"/>
        <path${fill('var(--color-brand-elevated)')} d="M20.5 12h.5a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-.5"/>
        <path${fill('var(--color-brand-elevated)')} d="M3.5 12H3a1.5 1.5 0 0 0-1.5 1.5v2A1.5 1.5 0 0 0 3 17h.5"/>
        <path d="M16.3 5.2 17.5 2.5"/></g>
        <g stroke="${TONE[tone]}" class="bg-fb bg-face-in"><g style="transform:translate(${lx * 1.25}px,${ly}px)"><g class="bg-fb ${faceMotion}">${face}</g></g></g>
      </g></g></svg>`;
  }

  const wordmark = (h = 24) => `<svg viewBox="66 -720 4011 952" height="${h}" width="${((h * 4011) / 952).toFixed(1)}" role="img" aria-label="buddget" dir="ltr">${window.OB2_WORDMARK || ''}</svg>`;

  const NAV = [
    ['flow', 'flow-tab', 'Flow', 'المعاملات'], ['accounts', 'wallet', 'Accounts', 'الحسابات'], ['fab'],
    ['wealth', 'coins', 'Savings', 'المدخرات'], ['debts', 'landmark', 'Debts', 'الديون'],
  ];

  const TAGS = {
    // iOS status bar (frame chrome, not app UI)
    'x-status': (el) => `<div class="ob-status ${A(el, 'tone')}" aria-hidden="true"><span class="font-semibold">9:41</span>
      <span class="ob-status-r"><svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor"/><rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor"/><rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor"/><rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor"/></svg>
      <svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.5 5.6 9a3.4 3.4 0 0 1 4.8 0zM3.2 6.6a6.8 6.8 0 0 1 9.6 0l-1.6 1.6a4.5 4.5 0 0 0-6.4 0zM.8 4.2a10.2 10.2 0 0 1 14.4 0L13.6 5.8a7.9 7.9 0 0 0-11.2 0z" fill="currentColor"/></svg>
      <svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="18" height="9" rx="2" fill="currentColor"/><rect x="25" y="4.5" width="1.5" height="4" rx=".75" fill="currentColor" opacity=".4"/></svg></span></div>`,

    // DesktopHeaderBar.tsx (mobile row) + BudgetHeaderButton.tsx + avatar
    'x-header': (el) => `<header class="ob-header absolute top-0 inset-x-0 z-40 bg-[var(--color-brand-bg)] border-b border-[var(--color-brand-border)]">
      <div class="flex h-14 items-center gap-2.5 px-5">${wordmark(24)}<span class="h-4 w-px bg-[var(--color-brand-border-strong)]"></span>
      <span class="text-sm font-semibold text-[var(--color-brand-text-secondary)] truncate">${tt(el, 'title')}</span>
      <div class="ms-auto flex items-center gap-1.5">
        <span class="relative flex size-11 items-center justify-center ${A(el, 'spot') === 'budget' ? 'ob-spot rounded-full' : ''}"><span class="flex size-9 items-center justify-center rounded-full bg-[var(--color-brand-elevated)] text-[var(--color-brand-text-primary)]">${icon('sliders-horizontal', 18)}</span>
        ${el.hasAttribute('budget-dot') ? '<span class="absolute end-1 top-1 size-2.5 rounded-full border-2 border-[var(--color-brand-bg)] bg-[var(--color-brand-primary)]"></span>' : ''}</span>
        <span class="relative flex size-11 items-center justify-center ${A(el, 'spot') === 'avatar' ? 'ob-spot rounded-full' : ''}"><span class="flex size-9 items-center justify-center rounded-full border-2 border-[var(--color-brand-primary)] text-[var(--color-brand-text-secondary)]">${icon('user', 16)}</span>
        ${el.hasAttribute('avatar-dot') ? '<span class="absolute end-1.5 top-1.5 size-2.5 rounded-full border-2 border-[var(--color-brand-bg)] bg-[var(--color-brand-amber)]"></span>' : ''}</span>
      </div></div></header>`,

    // BottomNav.tsx
    'x-nav': (el) => {
      const act = A(el, 'active', 'flow'); const spot = A(el, 'spot');
      const cells = NAV.map(([id, ic, en, ar]) => id === 'fab'
        ? `<div class="flex justify-center"><span ${A(el, 'fab-go') ? `data-go="${A(el, 'fab-go')}"` : ''} class="flex h-[54px] w-[54px] -mt-[26px] items-center justify-center rounded-[18px] bg-[var(--color-brand-primary)] text-[var(--color-brand-on-primary)] shadow-[0_0_0_4px_var(--color-brand-card),var(--shadow-md)] ${spot === 'fab' ? 'ob-spot' : ''}" ${spot === 'fab' ? 'data-pad="12"' : ''}>${icon('plus', 26, 2.25)}</span></div>`
        : `<span class="flex h-16 min-w-14 flex-col items-center justify-center gap-1 ${spot === id ? 'ob-spot rounded-2xl' : ''} ${act === id ? 'font-bold text-[var(--color-brand-primary-ink)]' : 'font-medium text-[var(--color-brand-text-muted)]'}">
            <span class="${act === id ? 'text-[var(--color-brand-primary)]' : ''}">${icon(ic, 24, 1.75)}</span><span class="text-[0.65625rem] leading-none">${t(en, ar)}</span></span>`).join('');
      return `<nav aria-label="Main navigation" class="ob-nav absolute bottom-0 inset-x-0 z-50 bg-[var(--color-brand-card)] border-t border-[var(--color-brand-border)]"><div class="mx-auto grid h-16 max-w-md grid-cols-5 items-center">${cells}</div></nav>`;
    },

    // AIChatBubble.tsx orb: 56px, BuddgyIcon 48 filled alive, mood glow
    'x-orb': (el) => `<button class="ob-orb ${A(el, 'side', 'left')} ${A(el, 'state')}" aria-label="Ask Buddgy" ${A(el, 'go') ? `data-go="${A(el, 'go')}"` : ''}>${buddgy({ mood: A(el, 'mood', 'awake'), size: 48, lx: +A(el, 'lx', 0), ly: +A(el, 'ly', 0) })}</button>`,

    'x-buddgy': (el) => `<span class="inline-flex text-[var(--color-brand-text-primary)] ${A(el, 'class')}">${buddgy({ mood: A(el, 'mood', 'awake'), size: +A(el, 'size', 48), stroke: +A(el, 'stroke', 1.75), filled: A(el, 'filled', '1') !== '0', alive: A(el, 'alive', '1') !== '0', lx: +A(el, 'lx', 0), ly: +A(el, 'ly', 0) })}</span>`,

    'x-icon': (el) => icon(A(el, 'n'), +A(el, 'size', 20), +A(el, 'sw', 1.75), A(el, 'class')),
    'x-wordmark': (el) => wordmark(+A(el, 'h', 24)),

    // NEW: the docked guide card (proposed component BuddgyGuide). Face ring = .design-sync OrbRings spec.
    'x-guide': (el, inner) => {
      const step = +A(el, 'step', 0), total = +A(el, 'total', 0);
      const segs = total ? Array.from({ length: total }, (_, i) => `<span class="ob-seg ${i < step - 1 ? 'done' : i === step - 1 ? 'now' : ''}"></span>`).join('') : '';
      return `<section class="ob-guide ${A(el, 'pos', 'dock')} ${A(el, 'variant')}" role="dialog" aria-label="Buddgy guide" aria-live="polite">
        <div class="ob-guide-face" style="--ring:${A(el, 'tone', 'var(--color-brand-primary-bright)')}">${buddgy({ mood: A(el, 'mood', 'talking'), size: 34, lx: +A(el, 'lx', 0), ly: +A(el, 'ly', 0) })}</div>
        <div class="ob-guide-top"><span class="ob-eyebrow">${tt(el, 'eyebrow')}</span>
          ${total ? `<span class="ob-segs" aria-label="Step ${step} of ${total}">${segs}</span>` : '<span class="flex-1"></span>'}
          ${el.hasAttribute('no-close') ? '' : `<span class="ob-guide-x" aria-label="Pause the tour" ${A(el, 'close-go') ? `data-go="${A(el, 'close-go')}"` : ''}>${icon('x', 16, 2.2)}</span>`}</div>
        <div class="ob-guide-body">${inner}</div></section>`;
    },

    // NEW: the guide minimised into the existing tip-bubble shape beside the orb (AIChatBubble tip bubble classes)
    'x-pill': (el) => `<div class="ob-pill ${A(el, 'side', 'left')}" role="status" ${A(el, 'go') ? `data-go="${A(el, 'go')}"` : ''}>
      <span class="ob-pill-ring"><svg viewBox="0 0 20 20" width="22" height="22"><circle cx="10" cy="10" r="8" fill="none" stroke="var(--color-brand-sunken)" stroke-width="2.5"/><circle cx="10" cy="10" r="8" fill="none" stroke="var(--color-brand-primary-bright)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="${((+A(el, 'pct', 33) / 100) * 50.3).toFixed(1)} 60" transform="rotate(-90 10 10)"/></svg></span>
      <span class="min-w-0 flex-1"><span class="block text-[11px] font-medium text-[var(--color-brand-text-muted)] leading-tight">${tt(el, 'eyebrow')}</span><span class="block text-[13px] font-semibold leading-tight truncate">${tt(el, 'label')}</span></span>
      <span class="ob-pill-cta">${tt(el, 'cta')}</span></div>`,

    // ModalShell.tsx sheet + V3SheetHeader. dialog = DialogTitle variant (centred, no close).
    'x-sheet': (el, inner) => {
      const dialog = el.hasAttribute('dialog');
      const head = dialog
        ? (A(el, 'title-en') ? `<div class="px-5 pt-1 text-center"><h2 class="text-lg font-bold leading-snug text-balance">${tt(el, 'title')}</h2>${A(el, 'sub-en') ? `<p class="mt-1 text-[13px] text-[var(--color-brand-text-secondary)] text-balance">${tt(el, 'sub')}</p>` : ''}</div>` : '')
        : `<div class="flex items-start gap-3 px-4 pt-1 pb-3">${el.hasAttribute('back') ? `<span class="-ms-1.5 flex size-11 items-center justify-center text-[var(--color-brand-text-secondary)]">${icon('chevron-left', 20, 2)}</span>` : ''}
           <div class="min-w-0 flex-1 pt-1.5"><h2 class="text-lg font-bold leading-tight">${tt(el, 'title')}</h2>${A(el, 'sub-en') ? `<p class="mt-0.5 text-[13px] text-[var(--color-brand-text-secondary)]">${tt(el, 'sub')}</p>` : ''}</div>
           <span class="-me-1.5 flex size-11 shrink-0 items-center justify-center"><span class="flex size-8 items-center justify-center rounded-full bg-[var(--color-brand-elevated)] text-[var(--color-brand-text-secondary)]">${icon('x', 16, 2.2)}</span></span></div>`;
      return `<div class="ob-scrim ${el.hasAttribute('light-scrim') ? 'light' : ''}"></div>
        <div class="ob-sheet ${el.hasAttribute('behind') ? 'behind' : ''} ${el.hasAttribute('full') ? 'full' : ''}" role="dialog" aria-modal="true">
          <div class="flex justify-center pt-2 pb-2"><div class="h-1 w-9 rounded-full bg-[var(--color-brand-border-strong)]"></div></div>${head}
          <div class="ob-sheet-body">${inner}</div></div>`;
    },

    // System permission prompts (OS chrome, drawn for context only)
    'x-ios-alert': (el) => `<div class="ob-os-scrim"></div><div class="ob-ios-alert"><div class="px-4 pt-5 pb-4 text-center"><p class="text-[17px] font-semibold leading-snug">${tt(el, 'title')}</p><p class="mt-1 text-[13px] leading-snug">${tt(el, 'body')}</p></div>
      <div class="grid grid-cols-2 ob-ios-line"><span class="py-3 text-center text-[17px] ob-ios-btn" ${A(el, 'deny-go') ? `data-go="${A(el, 'deny-go')}"` : ''}>${tt(el, 'deny')}</span><span class="py-3 text-center text-[17px] font-semibold ob-ios-btn ob-ios-sep" ${A(el, 'go') ? `data-go="${A(el, 'go')}"` : ''}>${tt(el, 'allow')}</span></div></div>`,
    'x-android-perm': (el) => `<div class="ob-os-scrim"></div><div class="ob-and-perm"><div class="flex justify-center pt-6 ob-and-ic">${icon(A(el, 'icon', 'message-square-text'), 26, 2)}</div>
      <p class="px-6 pt-4 text-center text-[20px] leading-snug">${tt(el, 'title')}</p>
      <div class="flex flex-col gap-2 p-5 pt-6"><span class="ob-and-btn" ${A(el, 'go') ? `data-go="${A(el, 'go')}"` : ''}>${tt(el, 'allow')}</span><span class="ob-and-btn" ${A(el, 'deny-go') ? `data-go="${A(el, 'deny-go')}"` : ''}>${tt(el, 'deny')}</span></div></div>`,

    // v2: Buddgy as a free character (no ring). Optional travel from (fx,fy) to (x,y) in px of the phone; moods cycle.
    'x-companion': (el) => {
      const travel = el.hasAttribute('fx') || el.hasAttribute('fy') || el.hasAttribute('fb');
      const size = +A(el, 'size', 52);
      const moods = A(el, 'moods', A(el, 'mood', 'awake'));
      const x = L(A(el, 'x', '24px')), y = Y(el, 'y', 'b', '600px');
      const fx = el.hasAttribute('fx') ? L(A(el, 'fx')) : x, fy = (el.hasAttribute('fy') || el.hasAttribute('fb')) ? Y(el, 'fy', 'fb', '600px') : y;
      return `<div class="ob-buddy ${travel ? 'travel' : 'arrive'} ${A(el, 'class')}" data-moods="${moods}" data-size="${size}"
        style="--x:${x};--y:${y};--fx:${fx};--fy:${fy};--s:${size}px">
        <div class="ob-buddy-hop"><div class="ob-buddy-face">${buddgy({ mood: moods.split(',')[0], size, lx: +A(el, 'lx', 0), ly: +A(el, 'ly', 0) })}</div></div>
        <div class="ob-buddy-shadow"></div></div>`;
    },
    // v3: Buddgy perched on its speech bubble. pos="low" (above the nav), "high" (under the header), "base" (no nav), "mid".
    // Buddgy sits on the bubble edge nearest the target and looks at it; one bubble per screen.
    // v4: Buddgy speaks like a person: avatar beside a message bubble. pos = low | high | sheet | mid | base.
    'x-say': (el, inner) => {
      const pos = A(el, 'pos', 'low'); const moods = A(el, 'moods', 'talking,awake');
      return `<section class="ob-say ${pos} ${el.hasAttribute('instant') ? 'instant' : ''} ${A(el, 'class')}" role="dialog" aria-label="Buddgy" aria-live="polite"
        ${A(el, 'close-go') ? `data-close="${A(el, 'close-go')}"` : ''} ${A(el, 'style') ? `style="${A(el, 'style')}"` : ''}>
        <div class="ob-say-av"><div class="ob-buddy arrive static" data-moods="${moods}" data-size="40" style="--s:40px"><div class="ob-buddy-hop"><div class="ob-buddy-face">${buddgy({ mood: moods.split(',')[0], size: 40, lx: +A(el, 'lx', 0), ly: +A(el, 'ly', 0) })}</div></div></div></div>
        <div class="ob-say-bub"><div class="ob-bubble-body">${inner}</div></div></section>`;
    },
    // v2: speech bubble anchored at (x,y) phone px; side = where the bubble sits relative to the point
    'x-bubble': (el, inner) => `<section class="ob-bubble ${A(el, 'side', 'top')} ${A(el, 'class')}" role="dialog" aria-label="Buddgy" aria-live="polite"
        style="--x:${L(A(el, 'x', '40px'))};--y:${Y(el, 'y', 'b', '600px')};${A(el, 'w') ? `--w:${L(A(el, 'w'))};` : ''}">
        ${A(el, 'chapter-en') ? `<div class="ob-bubble-top"><span class="ob-chapter">${tt(el, 'chapter')}</span>${A(el, 'step') ? `<span class="ob-dots">${Array.from({ length: +A(el, 'total', 4) }, (_, i) => `<i class="${i < +A(el, 'step') - 1 ? 'done' : i === +A(el, 'step') - 1 ? 'now' : ''}"></i>`).join('')}</span>` : ''}${el.hasAttribute('no-close') ? '' : `<span class="ob-bubble-x" aria-label="Pause the tour" ${A(el, 'close-go') ? `data-go="${A(el, 'close-go')}"` : ''}>${icon('x', 15, 2.2)}</span>`}</div>` : ''}
        <div class="ob-bubble-body">${inner}</div></section>`,
    // v2: curved arrow that draws itself toward a target; x,y = arrow tip (phone px); rot = degrees; flip mirrors the curve
    'x-arrow': (el) => `<svg class="ob-arrow" width="64" height="64" viewBox="0 0 64 64" style="--x:${L(A(el, 'x', '0'))};--y:${Y(el, 'y', 'b', '0')};--r:${A(el, 'rot', 0)}deg;--sx:${el.hasAttribute('flip') ? -1 : 1}" aria-hidden="true">
        <path class="ob-arrow-line" d="M6 8 C 30 4, 52 18, 54 50" fill="none" stroke="var(--color-brand-primary-bright)" stroke-width="2.6" stroke-linecap="round"/>
        <path class="ob-arrow-head" d="M45 43 L54 52 L60 41" fill="none" stroke="var(--color-brand-primary-bright)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    // v2: callout that names a part of the page (See beat). x,y = the dot on the part; side = label side
    'x-callout': (el) => `<div class="ob-callout ${A(el, 'side', 'right')}" style="--x:${L(A(el, 'x', '0'))};--y:${Y(el, 'y', 'b', '0')};--d:${A(el, 'delay', 0)}ms">
        <span class="ob-callout-dot">${A(el, 'n')}</span><span class="ob-callout-label">${tt(el, 'label')}</span></div>`,
    // v2: Buddgy coaching inside a sheet (one line, why + what)
    'x-coach': (el, inner) => `<div class="ob-coach ${A(el, 'class')}"><span class="ob-coach-face">${buddgy({ mood: A(el, 'mood', 'talking'), size: 26 })}</span><div class="ob-coach-text">${inner}</div></div>`,
    // NEW: a subtle saved line (1.6 s) shown after a save, above the guide
    'x-saved': (el) => `<div class="ob-saved" role="status">${icon('circle-check', 18, 2)}<span>${tt(el, 'text')}</span></div>`,
  };

  function hydrate(root) {
    for (let pass = 0; pass < 3; pass++) {
      const els = root.querySelectorAll(Object.keys(TAGS).join(','));
      if (!els.length) break;
      els.forEach((el) => {
        const html = TAGS[el.tagName.toLowerCase()](el, el.innerHTML);
        const tmp = document.createElement('template'); tmp.innerHTML = html;
        const first = tmp.content.firstElementChild;
        if (first) {
          if (el.hasAttribute('data-go')) first.setAttribute('data-go', el.getAttribute('data-go'));
          if (el.hasAttribute('style')) first.setAttribute('style', [first.getAttribute('style'), el.getAttribute('style')].filter(Boolean).join(';'));
          if (el.hasAttribute('add-class')) first.classList.add(...el.getAttribute('add-class').split(' '));
        }
        el.replaceWith(tmp.content);
      });
    }
  }
  // v2: life. Eyes follow the pointer; tapping the phone makes Buddgy hop; moods cycle where several are listed.
  // Callouts: dots stay on the page; their labels move into a numbered legend inside the bubble (never covers content).
  function legend(root) {
    const calls = [...root.querySelectorAll('.ob-callout')]; const bubble = root.querySelector('.ob-bubble .ob-bubble-body');
    if (!calls.length || !bubble || bubble.querySelector('.ob-legend')) return;
    const ol = document.createElement('ol'); ol.className = 'ob-legend';
    calls.forEach((c) => { const li = document.createElement('li'); li.innerHTML = `<span class="ob-callout-dot">${c.querySelector('.ob-callout-dot').textContent}</span><span>${c.querySelector('.ob-callout-label').innerHTML}</span>`; ol.append(li); });
    const actions = bubble.querySelector('.ob-g-actions'); bubble.insertBefore(ol, actions || null);
  }
  // v5: the tour's stops. One list drives the tour bar, the bubble's step label and Finish setup progress.
  // [stop, EN, AR, first screen]. The bar's n/9 is the stop you are on; Finish setup counts stops done (see V5_RULES).
  const TOUR = [['flow', 'Flow', 'المعاملات', 'flow-intro'], ['accounts', 'Accounts', 'الحسابات', 'go-accounts'], ['sms', 'Bank messages', 'رسائل البنك', 'msg-pop-android'], ['income', 'Income', 'الدخل', 'income-menu'],
    ['subs', 'Subscriptions', 'الاشتراكات', 'go-subs'], ['savings', 'Savings', 'المدخرات', 'go-savings'], ['debts', 'Debts', 'الديون', 'go-debts'], ['goals', 'Goals', 'الأهداف', 'menu-goals'], ['budget', 'Budget', 'الميزانية', 'go-budget']];
  const geo = (dev, el) => { const d = dev.getBoundingClientRect(), r = el.getBoundingClientRect(), k = d.width / dev.offsetWidth || 1;
    return { l: (r.left - d.left) / k, t: (r.top - d.top) / k, w: r.width / k, h: r.height / k, H: dev.offsetHeight }; };
  // Layout top inside the device, ignoring transforms (entry animations), so a sheet or bubble is measured at its final place.
  const otop = (dev, el) => { let y = 0; for (let e = el; e && e !== dev; e = e.offsetParent) y += e.offsetTop; return y; };
  // Rule 1: the bubble hugs its wrapped text. Width = its longest line (text runs, buttons, icons); kept only if no line rewraps.
  function hug(bub) {
    bub.style.width = '';
    const k = bub.getBoundingClientRect().width / bub.offsetWidth || 1, h0 = bub.offsetHeight, cs = getComputedStyle(bub);
    const lines = [], add = (r) => {
      if (!r.width) return;
      const l = lines.find((x) => r.top < x.b - 2 && r.bottom > x.t + 2);
      if (l) { l.l = Math.min(l.l, r.left); l.r = Math.max(l.r, r.right); l.t = Math.min(l.t, r.top); l.b = Math.max(l.b, r.bottom); } else lines.push({ l: r.left, r: r.right, t: r.top, b: r.bottom });
    };
    const tw = document.createTreeWalker(bub, NodeFilter.SHOW_TEXT); const rg = document.createRange();
    for (let n; (n = tw.nextNode());) if (n.textContent.trim()) { rg.selectNodeContents(n); [...rg.getClientRects()].forEach(add); }
    bub.querySelectorAll('.btn, svg').forEach((e) => add(e.getBoundingClientRect()));
    if (!lines.length) return;
    const w = Math.max(...lines.map((x) => x.r - x.l)) / k;
    bub.style.width = `${Math.ceil(w + bub.offsetWidth - bub.clientWidth + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 1)}px`;
    if (bub.offsetHeight > h0 + 1) bub.style.width = '';
  }
  // v5: one measured spotlight: uniform dim, a ring a little larger than the target, a slow pulse. The bubble sits next to the target.
  function spotlight(root) {
    const dev = root.closest('.ph-device'); if (!dev) return;
    const place = () => {
      const t = root.querySelector('.ob-spot'), say = root.querySelector('.ob-say'), sheet = [...root.querySelectorAll('.ob-sheet:not(.behind)')].pop();
      const bub = say?.querySelector('.ob-say-bub'); if (bub) hug(bub);
      if (t && t.isConnected) {
        const g = geo(dev, t), pad = +(t.dataset.pad || 6), W = dev.offsetWidth, ring = 5; // ring = outline-offset 3 + outline 2
        const h = root.querySelector('.ob-hole') || root.appendChild(Object.assign(document.createElement('div'), { className: 'ob-hole' }));
        const rad = parseFloat(getComputedStyle(t).borderTopLeftRadius) || 12;
        // Keep the ring inside the device ([2, W-2]); shrink symmetrically so it stays centred while it still covers the target.
        const c = g.l + g.w / 2; let l = Math.max(g.l - pad, 2 + ring), r = Math.min(g.l + g.w + pad, W - 2 - ring);
        const half = Math.min(c - l, r - c); if (half >= g.w / 2) { l = c - half; r = c + half; }
        h.style.cssText = `left:${l}px;top:${g.t - pad}px;width:${r - l}px;height:${g.h + pad * 2}px;border-radius:${Math.min(rad + pad, (g.h + pad * 2) / 2)}px`;
        if (say && !say.matches('.sheet,.mid')) {
          const gap = pad + 16, lower = g.t + g.h / 2 > g.H / 2;
          const sy = otop(dev, say), overlaps = sy < g.t + g.h + pad && sy + say.offsetHeight > g.t - pad;
          if (!say.matches('.fixed') || overlaps) {
            if (lower) { say.style.top = 'auto'; say.style.bottom = `${g.H - g.t + gap}px`; say.classList.remove('high'); say.classList.add('low'); }
            else { say.style.bottom = 'auto'; say.style.top = `${g.t + g.h + gap}px`; say.classList.remove('low'); say.classList.add('high'); }
          }
        }
      }
      if (say && sheet && say.matches('.sheet')) { say.style.top = 'auto'; say.style.bottom = `${dev.offsetHeight - otop(dev, sheet) + 10}px`; }
    };
    requestAnimationFrame(place); setTimeout(place, 700);
    root.addEventListener('animationend', (e) => { if (e.target.matches?.('.ob-sheet, .ob-menu-open')) place(); });
  }
  // v5: the tour bar: teal, so it reads as tour chrome outside the app. Built from the screen's tour stop (data-tour).
  function tourbar(root) {
    const key = root.dataset.tour; const i = TOUR.findIndex((s) => s[0] === key); if (i < 0 || root.querySelector('.ob-tourbar')) return;
    const [, en, ar] = TOUR[i], st = i + 1, tot = TOUR.length;
    const close = root.querySelector('.ob-say[data-close]')?.dataset.close || 'leave-confirm';
    const bar = document.createElement('div'); bar.className = 'ob-tourbar';
    bar.innerHTML = `<span class="ob-tb-buddy">${buddgy({ mood: 'awake', size: 20, alive: false })}</span><span class="ob-tb-ch">${t(en, ar)} <b class="num">${st}/${tot}</b></span>
      <span class="ob-tb-prog"><i style="width:${Math.round((st / tot) * 100)}%"></i></span>
      <span class="ob-tb-btn" data-go="${TOUR[i + 1]?.[3] || 'notify-why'}">${t('Skip', 'تخطَّ')}</span><span class="ob-tb-btn x" data-go="${close}" aria-label="Exit tour">${icon('x', 14, 2.4)}</span>`;
    root.prepend(bar); root.classList.add('has-tourbar');
    const bub = root.querySelector('.ob-say .ob-say-bub');
    if (bub && !bub.querySelector('.ob-say-top')) bub.insertAdjacentHTML('afterbegin', `<div class="ob-say-top"><span class="ob-chapter">${t(en, ar)}</span><span class="ob-step num">${st}/${tot}</span><span class="ob-bubble-x" data-go="${close}" aria-label="Exit tour">${icon('x', 14, 2.2)}</span></div>`);
  }
  function life(root) {
    legend(root); spotlight(root); tourbar(root);
    const buddies = [...root.querySelectorAll('.ob-buddy, .ob-coach-face, [data-alive-face]')];
    buddies.forEach((b) => {
      const moods = (b.dataset.moods || '').split(',').filter(Boolean);
      if (moods.length > 1) {
        let i = 0; const size = +b.dataset.size || 52;
        const id = setInterval(() => {
          if (!b.isConnected) return clearInterval(id);
          i = (i + 1) % moods.length;
          if (i === moods.length - 1 && !b.hasAttribute('data-loop')) clearInterval(id);
          const f = b.querySelector('.ob-buddy-face'); if (f) f.innerHTML = buddgy({ mood: moods[i], size });
          b.classList.remove('react'); void b.offsetWidth; b.classList.add('react');
        }, 2600);
      }
    });
    const dev = root.closest('.ph-device') || root;
    dev.addEventListener('pointermove', (e) => {
      root.querySelectorAll('.ob-buddy svg, .ob-coach-face svg, .ob-bubble svg[aria-label=Buddgy]').forEach((svg) => {
        const r = svg.getBoundingClientRect(); const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1; const k = Math.min(1, d / 160);
        const g = svg.querySelector('g[style*=translate]'); if (g) g.style.transform = `translate(${(dx / d) * k * 1.4}px,${(dy / d) * k * 1.1}px)`;
      });
    });
    dev.addEventListener('pointerdown', () => root.querySelectorAll('.ob-buddy').forEach((b) => { b.classList.remove('react'); void b.offsetWidth; b.classList.add('react'); }));
  }
  window.OB2 = { hydrate: (r) => { hydrate(r); life(r); }, icon, buddgy, t };
})();
