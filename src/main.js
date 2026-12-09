import '@/styles/main.css';
import emblemUrl from '@assets/library-emblem.svg';
import { libraryConfig } from '@config/libraryConfig';
import { fetchCatalogSeed } from '@services/catalogService';
import { computeCatalogStats, extractSections, filterCatalog } from '@utils/catalogFilters';
import { diagnosticLogger, safeExecute } from '@utils/errorLogger';
import { initMicroPress } from '@utils/microPress';
import {
  validateBookInput,
  validateBorrowAction,
  validateReturnAction,
  validateSearchQuery,
} from '@utils/validators';
import {
  renderCatalogList,
  renderCatalogSkeletons,
  renderSectionTabs,
} from '@/ui/catalogView';
import { renderDiagnosticLog } from '@/ui/diagnosticLogView';
import { createToastManager } from '@/ui/toastManager';

const state = {
  books: [],
  searchQuery: '',
  activeSection: libraryConfig.defaultSection || 'All',
  isLoading: true,
  source: 'syncing',
};

function getElements() {
  return {
    brandEmblem: document.getElementById('brand-emblem'),
    brandName: document.getElementById('brand-name'),
    footerLibraryName: document.getElementById('footer-library-name'),
    footerConfigSummary: document.getElementById('footer-config-summary'),
    reloadBtn: document.getElementById('reload-catalog-btn'),
    statTotalTitles: document.getElementById('stat-total-titles'),
    statTotalCopies: document.getElementById('stat-total-copies'),
    statAvailableCopies: document.getElementById('stat-available-copies'),
    statCheckedOut: document.getElementById('stat-checked-out'),
    catalogMeta: document.getElementById('catalog-meta'),
    catalogSourceLabel: document.getElementById('catalog-source-label'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    sectionFilterBar: document.getElementById('section-filter-bar'),
    catalogListContainer: document.getElementById('catalog-list-container'),
    registerForm: document.getElementById('register-book-form'),
    registerBoundsNote: document.getElementById('register-bounds-note'),
    titleInput: document.getElementById('book-title-input'),
    authorInput: document.getElementById('book-author-input'),
    sectionInput: document.getElementById('book-section-input'),
    yearInput: document.getElementById('book-year-input'),
    copiesInput: document.getElementById('book-copies-input'),
    titleCharCount: document.getElementById('title-char-count'),
    authorCharCount: document.getElementById('author-char-count'),
    resetFormBtn: document.getElementById('reset-form-btn'),
    diagnosticLogList: document.getElementById('diagnostic-log-list'),
    diagnosticsCount: document.getElementById('diagnostics-count'),
    simulateFaultBtn: document.getElementById('simulate-fault-btn'),
    clearDiagnosticsBtn: document.getElementById('clear-diagnostics-btn'),
    toastRegion: document.getElementById('toast-region'),
  };
}

function bootstrapApp() {
  const els = getElements();
  const toast = createToastManager(els.toastRegion, libraryConfig.toastDurationMs);
  initMicroPress(document);

  // Hydrate brand emblem & externalized config values
  if (els.brandEmblem) {
    els.brandEmblem.src = emblemUrl;
  }
  if (els.brandName) {
    els.brandName.textContent = libraryConfig.libraryName;
  }
  if (els.footerLibraryName) {
    els.footerLibraryName.textContent = libraryConfig.libraryName;
  }
  if (els.footerConfigSummary) {
    els.footerConfigSummary.textContent = `Year bounds ${libraryConfig.minYear}–${libraryConfig.maxYear} · Max copies ${libraryConfig.maxCopies} · Toast ${libraryConfig.toastDurationMs}ms`;
  }
  if (els.registerBoundsNote) {
    els.registerBoundsNote.textContent = `Years ${libraryConfig.minYear}–${libraryConfig.maxYear} · Up to ${libraryConfig.maxCopies} copies`;
  }
  if (els.yearInput) {
    els.yearInput.placeholder = String(Math.min(libraryConfig.maxYear, new Date().getFullYear()));
  }

  document.title = `${libraryConfig.libraryName} — Catalog & Circulation`;

  // Live subscription to diagnostic logger
  diagnosticLogger.subscribe((entries) => {
    renderDiagnosticLog(els.diagnosticLogList, els.diagnosticsCount, entries);
  });

  function updateCounters() {
    if (els.titleCharCount && els.titleInput) {
      const len = els.titleInput.value.trim().length;
      els.titleCharCount.textContent = `${len} / ${libraryConfig.maxTitleLength}`;
      els.titleCharCount.classList.toggle('char-counter-over', len > libraryConfig.maxTitleLength);
    }
    if (els.authorCharCount && els.authorInput) {
      const len = els.authorInput.value.trim().length;
      els.authorCharCount.textContent = `${len} / ${libraryConfig.maxAuthorLength}`;
      els.authorCharCount.classList.toggle('char-counter-over', len > libraryConfig.maxAuthorLength);
    }
  }

  function clearFieldErrors() {
    const fields = [
      ['title', els.titleInput],
      ['author', els.authorInput],
      ['section', els.sectionInput],
      ['year', els.yearInput],
      ['copies', els.copiesInput],
    ];
    fields.forEach(([name, inputEl]) => {
      if (inputEl) inputEl.removeAttribute('aria-invalid');
      const errEl = document.getElementById(`error-${name}`);
      if (errEl) {
        errEl.textContent = '';
        errEl.hidden = true;
      }
    });
  }

  function displayFieldErrors(fieldErrors) {
    clearFieldErrors();
    const inputMap = {
      title: els.titleInput,
      author: els.authorInput,
      section: els.sectionInput,
      year: els.yearInput,
      copies: els.copiesInput,
    };

    Object.entries(fieldErrors).forEach(([field, message]) => {
      const inputEl = inputMap[field];
      if (inputEl) {
        inputEl.setAttribute('aria-invalid', 'true');
      }
      const errEl = document.getElementById(`error-${field}`);
      if (errEl) {
        errEl.textContent = message;
        errEl.hidden = false;
      }
    });
  }

  function renderUI() {
    safeExecute(
      () => {
        const stats = computeCatalogStats(state.books);
        if (els.statTotalTitles) els.statTotalTitles.textContent = String(stats.totalTitles);
        if (els.statTotalCopies) els.statTotalCopies.textContent = String(stats.totalCopies);
        if (els.statAvailableCopies) {
          els.statAvailableCopies.textContent = String(stats.availableCopies);
        }
        if (els.statCheckedOut) els.statCheckedOut.textContent = String(stats.checkedOutCopies);

        if (els.clearSearchBtn) {
          els.clearSearchBtn.hidden = state.searchQuery.length === 0;
        }

        const sections = extractSections(state.books);
        if (
          state.activeSection !== 'All' &&
          !sections.some((s) => s.toLowerCase() === state.activeSection.toLowerCase())
        ) {
          state.activeSection = 'All';
        }

        renderSectionTabs(els.sectionFilterBar, sections, state.activeSection, (selected) => {
          state.activeSection = selected;
          renderUI();
        });

        if (state.isLoading) {
          if (els.catalogMeta) els.catalogMeta.textContent = 'Loading catalog seed…';
          if (els.catalogSourceLabel) els.catalogSourceLabel.textContent = 'Syncing';
          renderCatalogSkeletons(els.catalogListContainer, 5);
          return;
        }

        const filtered = filterCatalog(state.books, {
          query: state.searchQuery,
          section: state.activeSection,
        });

        if (els.catalogMeta) {
          els.catalogMeta.textContent = `Showing ${filtered.length} of ${state.books.length} titles`;
        }
        if (els.catalogSourceLabel) {
          els.catalogSourceLabel.textContent =
            state.source === 'network' ? 'Seed JSON' : 'Fallback Archive';
        }

        const hasActiveFilter =
          state.searchQuery.trim().length > 0 || state.activeSection.toLowerCase() !== 'all';

        renderCatalogList(els.catalogListContainer, filtered, {
          hasActiveFilter,
          onBorrow: handleBorrowBook,
          onReturn: handleReturnBook,
          onClearFilters: () => {
            state.searchQuery = '';
            state.activeSection = 'All';
            if (els.searchInput) els.searchInput.value = '';
            renderUI();
          },
        });
      },
      undefined,
      {
        code: 'ERR_UI_RENDER',
        message: 'Failed while rendering catalog UI.',
      }
    );
  }

  function handleBorrowBook(bookId) {
    const book = state.books.find((item) => item.id === bookId);
    const check = validateBorrowAction(book);

    if (!check.valid) {
      diagnosticLogger.logError({
        code: check.code,
        message: check.message,
        context: { bookId, title: book?.title },
        severity: 'warn',
      });
      toast.show(check.message, 'warning');
      return;
    }

    book.availableCopies -= 1;
    renderUI();
    toast.show(`Borrowed "${book.title}". ${book.availableCopies} copies remaining.`, 'success');
  }

  function handleReturnBook(bookId) {
    const book = state.books.find((item) => item.id === bookId);
    const check = validateReturnAction(book);

    if (!check.valid) {
      diagnosticLogger.logError({
        code: check.code,
        message: check.message,
        context: { bookId, title: book?.title },
        severity: 'warn',
      });
      toast.show(check.message, 'warning');
      return;
    }

    book.availableCopies += 1;
    renderUI();
    toast.show(`Returned "${book.title}". ${book.availableCopies} copies on shelf.`, 'info');
  }

  async function loadCatalog({ endpoint = libraryConfig.catalogEndpoint, isFaultTest = false } = {}) {
    state.isLoading = true;
    renderUI();

    const result = await fetchCatalogSeed({
      endpoint,
      enableDelay: libraryConfig.enableSkeletonDelay,
    });

    state.books = result.books;
    state.source = result.source;
    state.isLoading = false;
    renderUI();

    if (result.source === 'fallback') {
      toast.show(
        isFaultTest
          ? 'Fault handled gracefully: loaded built-in fallback archive.'
          : 'Catalog endpoint unavailable; loaded built-in fallback archive.',
        'warning'
      );
    } else {
      toast.show(`Loaded ${result.books.length} volumes from catalog seed.`, 'success');
    }
  }

  // Event listeners
  if (els.searchInput) {
    els.searchInput.addEventListener('input', (event) => {
      const check = validateSearchQuery(event.target.value);
      if (!check.valid) {
        diagnosticLogger.logError({
          code: check.error.code,
          message: check.error.message,
          severity: 'warn',
        });
        return;
      }
      state.searchQuery = check.query;
      renderUI();
    });
  }

  if (els.clearSearchBtn) {
    els.clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      if (els.searchInput) {
        els.searchInput.value = '';
        els.searchInput.focus();
      }
      renderUI();
    });
  }

  if (els.reloadBtn) {
    els.reloadBtn.addEventListener('click', () => {
      loadCatalog({ endpoint: libraryConfig.catalogEndpoint });
    });
  }

  if (els.simulateFaultBtn) {
    els.simulateFaultBtn.addEventListener('click', () => {
      loadCatalog({ endpoint: '/nonexistent-catalog-fault.json', isFaultTest: true });
    });
  }

  if (els.clearDiagnosticsBtn) {
    els.clearDiagnosticsBtn.addEventListener('click', () => {
      diagnosticLogger.clear();
      toast.show('Diagnostic log cleared.', 'info');
    });
  }

  if (els.titleInput) els.titleInput.addEventListener('input', updateCounters);
  if (els.authorInput) els.authorInput.addEventListener('input', updateCounters);

  if (els.resetFormBtn) {
    els.resetFormBtn.addEventListener('click', () => {
      clearFieldErrors();
      setTimeout(updateCounters, 0);
    });
  }

  if (els.registerForm) {
    els.registerForm.addEventListener('submit', (event) => {
      event.preventDefault();

      const rawPayload = {
        title: els.titleInput?.value,
        author: els.authorInput?.value,
        section: els.sectionInput?.value,
        year: els.yearInput?.value,
        copies: els.copiesInput?.value,
      };

      const validation = validateBookInput(rawPayload, libraryConfig);
      if (!validation.valid) {
        displayFieldErrors(validation.fieldErrors);
        diagnosticLogger.logError({
          code: validation.errors[0]?.code || 'ERR_VALIDATION_FAILED',
          message: validation.errors.map((e) => e.message).join(' '),
          context: {
            fields: validation.errors.map((e) => e.field).join(', '),
          },
          severity: 'warn',
        });
        toast.show(validation.errors[0]?.message || 'Please review highlighted fields.', 'error');
        return;
      }

      clearFieldErrors();
      const newBook = {
        id: `bk-${Date.now()}`,
        ...validation.data,
        callNumber: `${validation.data.section.slice(0, 2).toUpperCase()}${Math.floor(100 + Math.random() * 899)} .N1`,
        isbn: 'Catalog Pending',
      };

      state.books = [newBook, ...state.books];
      els.registerForm.reset();
      if (els.copiesInput) els.copiesInput.value = '1';
      updateCounters();
      renderUI();
      toast.show(`Registered "${newBook.title}" in ${newBook.section}.`, 'success');
    });
  }

  updateCounters();
  loadCatalog();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrapApp);
  } else {
    bootstrapApp();
  }
}
