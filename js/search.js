(function () {
  var uiCreated = false;
  var modal = null;
  var trigger = null; // the nav button that opened the dialog; focus returns here
  var selector = 'mark.pagefind-highlight[data-markjs]';
  var numberedLabel = /^(?:(?:definition|axiom|theorem|proposition|lemma|corollary|example|remark)\s+)?\d+\.\d+$/i;

  function searchTerm(term) {
    // Keep "Theorem 3.3" together even when the reader omits the quotes.
    return numberedLabel.test(term.trim()) ? '"' + term.trim() + '"' : term;
  }

  function groupLabel(result) {
    // Pagefind splits quoted phrases into separate highlight parameters.
    [result].concat(result.sub_results || []).forEach(function (item) {
      var url = new URL(item.url, location.href);
      var terms = url.searchParams.getAll('pagefind-highlight');
      if (terms.length === 2 && numberedLabel.test(terms.join(' '))) {
        url.searchParams.set('pagefind-highlight', terms.join(' '));
        item.url = url.href;
      }
    });
    return result;
  }

  function jumpToMatch() {
    var content = document.getElementById('content');
    if (!content) return;
    var root = content;
    if (location.hash) {
      var heading;
      try { heading = document.getElementById(decodeURIComponent(location.hash.slice(1))); }
      catch (_) { return; }
      // A subresult belongs to this Org section. Respect other explicit anchors.
      if (!heading || !root.contains(heading) || !heading.matches('h2,h3,h4,h5,h6')) return;
      root = heading.parentElement;
    }
    // Reading mode keeps two copies of each foldable heading, one hidden.
    var hiddenLabel = content.classList.contains('math-no-folding') ? '.math-fold-toggle' : '.math-fold-label';
    var marks = Array.from(root.querySelectorAll(selector)).filter(function (mark) {
      return !mark.closest('#table-of-contents, .notes-navigation, .katex-mathml, ' + hiddenLabel);
    });
    var term = new URLSearchParams(location.search).get('pagefind-highlight');
    var target = numberedLabel.test(term) && marks.find(function (m) { return m.closest('.math-heading'); });
    target = target || marks.find(function (m) { return !m.closest('.title'); }) || marks[0];
    if (!target) return;
    document.dispatchEvent(new CustomEvent('search-reveal', {detail: target}));
    target.scrollIntoView({block: 'center', behavior: 'instant'});
  }

  function loadAssets(cb) {
    if (document.getElementById('pagefind-ui-css')) {
      cb();
      return;
    }
    var link = document.createElement('link');
    link.id = 'pagefind-ui-css';
    link.rel = 'stylesheet';
    link.href = '/pagefind/pagefind-ui.css';
    document.head.appendChild(link);
    var s = document.createElement('script');
    s.src = '/pagefind/pagefind-ui.js';
    s.onload = cb;
    s.onerror = function () {
      alert('Failed to load the search component. Please try again later.');
    };
    document.head.appendChild(s);
  }

  function focusInput() {
    var input = document.querySelector('#pagefind-search .pagefind-ui__search-input');
    if (input) input.focus();
  }

  function closeModal() {
    modal.close();
    // Return focus to the button that opened the dialog.
    if (trigger) trigger.focus();
  }

  function openModal() {
    if (!modal) {
      modal = document.createElement('dialog');
      modal.className = 'search-modal';
      modal.setAttribute('aria-label', 'Search');
      modal.innerHTML = '<div class="search-modal-panel"><div id="pagefind-search"></div></div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeModal();
        var link = e.target.closest('a.pagefind-ui__result-link');
        if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey ||
            link.origin !== location.origin || link.pathname !== location.pathname ||
            link.search !== location.search) return;
        // Reopening the same search only changes the fragment, without a page load.
        closeModal();
        if (link.hash === location.hash) {
          e.preventDefault();
          jumpToMatch();
        } else {
          window.addEventListener('hashchange', function () {
            requestAnimationFrame(jumpToMatch);
          }, {once: true});
        }
      });
      modal.addEventListener('keydown', function (event) {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeModal();
        }
      });
    }
    loadAssets(function () {
      modal.showModal();
      if (!uiCreated && window.PagefindUI) {
        new PagefindUI({
          element: '#pagefind-search',
          bundlePath: '/pagefind/',
          showSubResults: true,
          processTerm: searchTerm,
          processResult: groupLabel,
          highlightParam: 'pagefind-highlight',
          showImages: false
        });
        uiCreated = true;
      }
      focusInput();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var content = document.getElementById('content');
    if (content && new URLSearchParams(location.search).has('pagefind-highlight')) {
      import('/pagefind/pagefind-highlight.js').then(function (module) {
        var term = new URLSearchParams(location.search).get('pagefind-highlight');
        var options = {markContext: content};
        if (numberedLabel.test(term)) {
          options.markOptions = {className: 'pagefind-highlight', accuracy: 'exactly'};
        }
        new module.default(options);
        if (!content.querySelector(selector)) return;
        var navigation = performance.getEntriesByType('navigation')[0];
        if (!navigation || navigation.type === 'navigate') {
          var initialUrl = location.href;
          function position() {
            document.fonts.ready.then(function () {
              requestAnimationFrame(function () {
                if (location.href === initialUrl) jumpToMatch();
              });
            });
          }
          if (document.readyState === 'complete') position();
          else window.addEventListener('load', position, {once: true});
        }
        var clear = document.createElement('button');
        clear.type = 'button';
        clear.className = 'clear-highlights';
        clear.textContent = 'Clear highlights';
        clear.title = 'Clear highlights (Esc)';
        clear.setAttribute('aria-keyshortcuts', 'Escape');
        document.body.appendChild(clear);

        function dismiss() {
          content.querySelectorAll(selector).forEach(function (mark) {
            mark.replaceWith(...mark.childNodes);
          });
          var previousUrl = location.href;
          var url = new URL(previousUrl);
          url.searchParams.delete('pagefind-highlight');
          history.replaceState(history.state, '', url);
          document.dispatchEvent(new CustomEvent('search-highlights-cleared', {detail: previousUrl}));
          clear.remove();
          document.removeEventListener('keydown', onEscape);
        }

        function onEscape(event) {
          if (event.key === 'Escape' && !event.repeat && !event.defaultPrevented &&
              !document.querySelector('.site-drawer.open, .math-settings:not([hidden]), dialog[open]')) {
            dismiss();
          }
        }
        clear.addEventListener('click', dismiss);
        document.addEventListener('keydown', onEscape);
      }).catch(function (error) {
        console.warn('Search highlighting unavailable', error);
      });
    }
    var btn = document.querySelector('.nav-search');
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      trigger = btn;
      openModal();
    });
  });
})();
