/**
 * Attaches tactile [data-micro-press] pointer & keyboard press feedback via event delegation.
 * Uses compositor-only transforms defined in CSS3.
 */
export function initMicroPress(root = document) {
  if (!root || typeof root.addEventListener !== 'function') {
    return () => {};
  }

  const releaseAll = () => {
    const active = root.querySelectorAll('[data-micro-press][data-pressed="true"]');
    active.forEach((el) => {
      el.removeAttribute('data-pressed');
    });
  };

  const onPointerDown = (event) => {
    const target = event.target?.closest?.('[data-micro-press]');
    if (!target || target.disabled) return;
    target.setAttribute('data-pressed', 'true');
  };

  const onKeyDown = (event) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    const target = event.target?.closest?.('[data-micro-press]');
    if (!target || target.disabled) return;
    target.setAttribute('data-pressed', 'true');
  };

  root.addEventListener('pointerdown', onPointerDown);
  root.addEventListener('pointerup', releaseAll);
  root.addEventListener('pointercancel', releaseAll);
  root.addEventListener('keydown', onKeyDown);
  root.addEventListener('keyup', releaseAll);
  if (typeof window !== 'undefined') {
    window.addEventListener('blur', releaseAll);
  }

  return () => {
    root.removeEventListener('pointerdown', onPointerDown);
    root.removeEventListener('pointerup', releaseAll);
    root.removeEventListener('pointercancel', releaseAll);
    root.removeEventListener('keydown', onKeyDown);
    root.removeEventListener('keyup', releaseAll);
    if (typeof window !== 'undefined') {
      window.removeEventListener('blur', releaseAll);
    }
  };
}
