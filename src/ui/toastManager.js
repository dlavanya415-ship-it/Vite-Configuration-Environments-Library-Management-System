import { libraryConfig } from '@config/libraryConfig';

const VARIANT_LABELS = Object.freeze({
  success: 'Confirmed',
  warning: 'Notice',
  error: 'Error',
  info: 'Update',
});

/**
 * Creates a non-blocking animated toast manager honoring VITE_TOAST_DURATION_MS.
 */
export function createToastManager(container, durationMs = libraryConfig.toastDurationMs) {
  const safeDuration =
    typeof durationMs === 'number' && Number.isFinite(durationMs) && durationMs >= 800
      ? durationMs
      : libraryConfig.toastDurationMs;

  function dismissToast(toastEl) {
    if (!toastEl || !toastEl.isConnected) return;
    toastEl.classList.remove('toast-visible');
    toastEl.classList.add('toast-leaving');
    setTimeout(() => {
      toastEl.remove();
    }, 200);
  }

  function show(message, variant = 'info') {
    if (!container || typeof document === 'undefined') {
      return null;
    }

    const safeVariant = VARIANT_LABELS[variant] ? variant : 'info';
    const toastEl = document.createElement('div');
    toastEl.className = `toast-item toast-${safeVariant}`;

    const body = document.createElement('div');
    body.className = 'toast-body';

    const label = document.createElement('span');
    label.className = 'toast-label';
    label.textContent = VARIANT_LABELS[safeVariant];

    const text = document.createElement('p');
    text.className = 'toast-text';
    text.textContent = typeof message === 'string' ? message : String(message ?? '');

    body.append(label, text);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'toast-close';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = 'Dismiss';
    closeBtn.addEventListener('click', () => dismissToast(toastEl));

    toastEl.append(body, closeBtn);
    container.appendChild(toastEl);

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        toastEl.classList.add('toast-visible');
      });
    } else {
      toastEl.classList.add('toast-visible');
    }

    const timer = setTimeout(() => {
      dismissToast(toastEl);
    }, safeDuration);

    toastEl.addEventListener('mouseenter', () => clearTimeout(timer), { once: true });

    return toastEl;
  }

  return { show, dismissToast };
}
