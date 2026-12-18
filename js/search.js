(function () {
  var uiCreated = false;
  var modal = null;
  var trigger = null; // the nav button that opened the dialog; focus returns here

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
        new module.default({ markContext: content });
        var selector = 'mark.pagefind-highlight[data-markjs]';
        if (!content.querySelector(selector)) return;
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
          var url = new URL(location.href);
          url.searchParams.delete('pagefind-highlight');
          history.replaceState(history.state, '', url);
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
