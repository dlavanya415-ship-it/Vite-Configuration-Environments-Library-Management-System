function formatTimestamp(isoString) {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return isoString;
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
  } catch {
    return isoString;
  }
}

/**
 * Renders structured diagnostic log entries without raw HTML interpolation.
 */
export function renderDiagnosticLog(container, countEl, entries) {
  if (countEl) {
    const total = Array.isArray(entries) ? entries.length : 0;
    countEl.textContent = `${total} recorded ${total === 1 ? 'event' : 'events'}`;
  }

  if (!container) return;
  container.replaceChildren();

  if (!Array.isArray(entries) || entries.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'diagnostic-empty';
    empty.textContent =
      'No diagnostic events recorded. Validation rejections, circulation conflicts, and catalog fetch fallbacks appear here in real time.';
    container.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();

  entries.forEach((entry) => {
    const card = document.createElement('article');
    card.className = 'diag-entry';

    const head = document.createElement('div');
    head.className = 'diag-entry-head';

    const codeGroup = document.createElement('div');
    codeGroup.className = 'diag-code-group';

    const sev = document.createElement('span');
    sev.className = `diag-severity diag-severity-${entry.severity || 'error'}`;
    sev.textContent = String(entry.severity || 'error').toUpperCase();

    const code = document.createElement('span');
    code.className = 'diag-code';
    code.textContent = entry.code;

    codeGroup.append(sev, code);

    const time = document.createElement('time');
    time.className = 'diag-time tabular-nums';
    time.dateTime = entry.timestamp;
    time.title = entry.timestamp;
    time.textContent = formatTimestamp(entry.timestamp);

    head.append(codeGroup, time);

    const msg = document.createElement('p');
    msg.className = 'diag-message';
    msg.textContent = entry.message;

    card.append(head, msg);

    if (entry.context && Object.keys(entry.context).length > 0) {
      const ctx = document.createElement('p');
      ctx.className = 'diag-detail';
      const pairs = Object.entries(entry.context)
        .map(([k, v]) => `${k}: ${String(v)}`)
        .join(' · ');
      ctx.textContent = `Context: ${pairs}`;
      card.appendChild(ctx);
    }

    if (entry.rootCause && entry.rootCause.message) {
      const cause = document.createElement('p');
      cause.className = 'diag-detail';
      const causePrefix = entry.rootCause.name ? `${entry.rootCause.name}: ` : '';
      cause.textContent = `Root cause: ${causePrefix}${entry.rootCause.message}`;
      card.appendChild(cause);
    }

    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}
