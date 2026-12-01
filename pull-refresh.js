// Pull down to refresh, for the Home Screen app (iOS gives it no refresh button).
// Only runs in Home Screen (standalone) mode; Safari has its own pull-to-refresh.
// Starts only when everything under the finger is scrolled to the top, and never
// inside fixed layers (sheets, pop-ups, bottom bar) or form fields.
const THRESHOLD = 70; // px of pull (after resistance) needed to reload
function isStandalone() {
    return (window.matchMedia?.('(display-mode: standalone)').matches ||
        navigator.standalone === true);
}
function blocked(target) {
    if (window.scrollY > 0)
        return true;
    const a = document.activeElement;
    if (a && a.matches('input, textarea, select, [contenteditable="true"]'))
        return true; // keyboard up
    for (let n = target instanceof Element ? target : null; n && n !== document.body; n = n.parentElement) {
        if (n.scrollTop > 0)
            return true;
        if (n.matches('input, textarea, select, [data-no-pull]'))
            return true;
        if (getComputedStyle(n).position === 'fixed')
            return true;
    }
    return false;
}
export function installPullToRefresh(onRefresh = () => location.reload()) {
    if (!isStandalone())
        return () => { };
    const ring = document.createElement('div');
    ring.setAttribute('aria-hidden', 'true');
    ring.style.cssText =
        'position:fixed;left:50%;top:calc(env(safe-area-inset-top, 0px) + 10px);z-index:2147483647;' +
            'width:40px;height:40px;margin-left:-20px;border-radius:50%;background:#fff;color:#111;' +
            'box-shadow:0 4px 14px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center;' +
            'opacity:0;transform:translateY(-60px);pointer-events:none;';
    ring.innerHTML =
        '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" ' +
            'stroke-linecap="round" stroke-linejoin="round" style="transition:transform .15s"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
    document.body.appendChild(ring);
    const arrow = ring.firstElementChild;
    let startX = 0;
    let startY = 0;
    let pull = 0;
    let tracking = false;
    let pulling = false;
    const show = (px) => {
        ring.style.transition = 'none';
        ring.style.opacity = String(Math.min(1, px / THRESHOLD));
        ring.style.transform = `translateY(${px - 50}px)`;
        arrow.style.transform = px >= THRESHOLD ? 'rotate(180deg)' : 'none';
    };
    const hide = () => {
        ring.style.transition = 'transform .2s, opacity .2s';
        ring.style.opacity = '0';
        ring.style.transform = 'translateY(-60px)';
    };
    const onStart = (e) => {
        tracking = e.touches.length === 1 && !blocked(e.target);
        pulling = false;
        pull = 0;
        if (!tracking)
            return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
    };
    const onMove = (e) => {
        if (!tracking)
            return;
        const dx = e.touches[0].clientX - startX;
        const dy = e.touches[0].clientY - startY;
        if (!pulling) {
            if (dy < 0 || Math.abs(dx) > Math.abs(dy)) {
                tracking = false; // scrolling up or swiping sideways: not ours
                return;
            }
            if (dy < 10)
                return;
            pulling = true;
        }
        if (e.cancelable)
            e.preventDefault(); // stop the page bounce while pulling
        pull = Math.min(120, (dy - 10) * 0.5);
        show(pull);
    };
    const onEnd = () => {
        if (!tracking)
            return;
        tracking = false;
        if (pulling && pull >= THRESHOLD) {
            ring.style.transition = 'transform .2s';
            ring.style.transform = `translateY(${THRESHOLD - 50}px)`;
            arrow.style.transform = 'none';
            arrow.innerHTML = '<path d="M21 12a9 9 0 1 1-3-6.7"/>';
            arrow.animate?.([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 700, iterations: Infinity });
            onRefresh();
        }
        else if (pulling) {
            hide();
        }
        pulling = false;
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
        window.removeEventListener('touchstart', onStart);
        window.removeEventListener('touchmove', onMove);
        window.removeEventListener('touchend', onEnd);
        window.removeEventListener('touchcancel', onEnd);
        ring.remove();
    };
}
