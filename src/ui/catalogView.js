function createMetaSeparator() {
  const sep = document.createElement('span');
  sep.setAttribute('aria-hidden', 'true');
  sep.textContent = '·';
  return sep;
}

/**
 * Renders shimmer loading skeletons matching catalog row geometry.
 */
export function renderCatalogSkeletons(container, count = 5) {
  if (!container) return;
  container.replaceChildren();

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i += 1) {
    const row = document.createElement('div');
    row.className = 'skeleton-row';
    row.setAttribute('aria-hidden', 'true');

    const stack = document.createElement('div');
    stack.className = 'skeleton-stack';

    const titleLine = document.createElement('div');
    titleLine.className = 'skeleton-line skeleton-line-title';

    const authorLine = document.createElement('div');
    authorLine.className = 'skeleton-line skeleton-line-author';

    const metaLine = document.createElement('div');
    metaLine.className = 'skeleton-line skeleton-line-meta';

    stack.append(titleLine, authorLine, metaLine);

    const action = document.createElement('div');
    action.className = 'skeleton-action';

    row.append(stack, action);
    fragment.appendChild(row);
  }
  container.appendChild(fragment);
}

/**
 * Renders the interactive section filter segmented buttons.
 */
export function renderSectionTabs(container, sections, activeSection, onSelectSection) {
  if (!container) return;
  container.replaceChildren();

  const fragment = document.createDocumentFragment();
  sections.forEach((sectionName) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'section-tab';
    btn.setAttribute('data-micro-press', '');
    const isActive = sectionName.toLowerCase() === activeSection.toLowerCase();
    btn.setAttribute('aria-pressed', String(isActive));
    btn.textContent = sectionName;
    btn.addEventListener('click', () => onSelectSection(sectionName));
    fragment.appendChild(btn);
  });

  container.appendChild(fragment);
}

/**
 * Renders filtered catalog entries or an empty state with clear-filters recovery.
 */
export function renderCatalogList(
  container,
  books,
  { hasActiveFilter, onBorrow, onReturn, onClearFilters }
) {
  if (!container) return;
  container.replaceChildren();

  if (!Array.isArray(books) || books.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';

    const title = document.createElement('h3');
    title.className = 'empty-state-title';
    title.textContent = hasActiveFilter
      ? 'No volumes match your current filters'
      : 'No volumes in the catalog';

    const desc = document.createElement('p');
    desc.className = 'empty-state-text';
    desc.textContent = hasActiveFilter
      ? 'Try clearing your search query or switching back to All sections.'
      : 'Use the Register Volume form to add the first book to the library.';

    empty.append(title, desc);

    if (hasActiveFilter && typeof onClearFilters === 'function') {
      const clearBtn = document.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'btn btn-secondary btn-sm';
      clearBtn.setAttribute('data-micro-press', '');
      clearBtn.textContent = 'Clear Filters';
      clearBtn.addEventListener('click', onClearFilters);
      empty.appendChild(clearBtn);
    }

    container.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();

  books.forEach((book) => {
    const row = document.createElement('article');
    row.className = 'catalog-row';

    const main = document.createElement('div');
    main.className = 'book-main';

    const titleEl = document.createElement('h3');
    titleEl.className = 'book-title';
    titleEl.textContent = book.title;

    const authorEl = document.createElement('p');
    authorEl.className = 'book-author';
    authorEl.textContent = book.author;

    const metaEl = document.createElement('div');
    metaEl.className = 'book-meta';

    const sectionSpan = document.createElement('span');
    sectionSpan.textContent = book.section;

    const yearSpan = document.createElement('span');
    yearSpan.className = 'book-meta-mono tabular-nums';
    yearSpan.textContent = String(book.year);

    const callSpan = document.createElement('span');
    callSpan.className = 'book-meta-mono';
    callSpan.textContent = book.callNumber || 'Unassigned';

    const isbnSpan = document.createElement('span');
    isbnSpan.className = 'book-meta-mono';
    isbnSpan.textContent = `ISBN ${book.isbn || 'Pending'}`;

    metaEl.append(
      sectionSpan,
      createMetaSeparator(),
      yearSpan,
      createMetaSeparator(),
      callSpan,
      createMetaSeparator(),
      isbnSpan
    );

    main.append(titleEl, authorEl, metaEl);

    const circulation = document.createElement('div');
    circulation.className = 'book-circulation';

    const availability = document.createElement('span');
    availability.className = 'availability-line tabular-nums';
    if (book.availableCopies === 0) {
      availability.classList.add('availability-out');
      availability.textContent = `Checked Out (0 / ${book.copies})`;
    } else if (book.availableCopies === 1) {
      availability.classList.add('availability-low');
      availability.textContent = `1 / ${book.copies} available`;
    } else {
      availability.classList.add('availability-nominal');
      availability.textContent = `${book.availableCopies} / ${book.copies} available`;
    }

    const actions = document.createElement('div');
    actions.className = 'row-actions';

    const borrowBtn = document.createElement('button');
    borrowBtn.type = 'button';
    borrowBtn.className = 'btn btn-secondary btn-sm';
    borrowBtn.setAttribute('data-micro-press', '');
    borrowBtn.textContent = book.availableCopies > 0 ? 'Borrow Copy' : 'Unavailable';
    borrowBtn.disabled = book.availableCopies <= 0;
    borrowBtn.addEventListener('click', () => onBorrow(book.id));

    actions.appendChild(borrowBtn);

    if (book.availableCopies < book.copies) {
      const returnBtn = document.createElement('button');
      returnBtn.type = 'button';
      returnBtn.className = 'btn btn-ghost btn-sm';
      returnBtn.setAttribute('data-micro-press', '');
      returnBtn.textContent = 'Return Copy';
      returnBtn.addEventListener('click', () => onReturn(book.id));
      actions.appendChild(returnBtn);
    }

    circulation.append(availability, actions);
    row.append(main, circulation);
    fragment.appendChild(row);
  });

  container.appendChild(fragment);
}
