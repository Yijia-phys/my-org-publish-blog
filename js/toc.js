(function () {
  'use strict';
  function addHeadingLinks() {
    var status = document.createElement('span');
    status.className = 'copy-status';
    status.setAttribute('role', 'status');
    document.body.appendChild(status);
    var timer;
    document.querySelectorAll('#content :is(h1.title,h2[id],h3[id],h4[id],h5[id],h6[id])').forEach(function (heading) {
      if (heading.closest('#table-of-contents')) return;
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'copy-heading';
      button.title = 'Copy link';
      button.setAttribute('aria-label', 'Copy link to ' + heading.textContent.trim());
      button.setAttribute('data-pagefind-ignore', '');
      button.innerHTML = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7 .5l4-4a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.5l-4 4a5 5 0 0 0 7 7l2-2"/></svg>';
      button.addEventListener('click', async function () {
        var url = new URL(location.href);
        url.searchParams.delete('pagefind-highlight');
        url.hash = heading.id ? encodeURIComponent(heading.id) : '';
        try {
          await navigator.clipboard.writeText(url.href);
          status.textContent = 'Link copied';
          clearTimeout(timer);
          timer = setTimeout(function () { status.textContent = ''; }, 1800);
        } catch (_) {
          window.prompt('Copy this link', url.href);
        }
      });
      heading.appendChild(button);
    });
  }

  function addCourseContents(container, indexLink) {
    var details = document.createElement('details');
    details.className = 'course-toc';
    details.innerHTML = '<summary>All chapters</summary>';
    var fallback = indexLink.cloneNode(true);
    details.appendChild(fallback);
    container.appendChild(details);

    // Keep the chapter links and leave section navigation to the current page.
    async function loadChapters() {
      if (!details.open) return;
      details.removeEventListener('toggle', loadChapters);
      try {
        var response = await fetch(indexLink.href);
        if (!response.ok) throw new Error(response.statusText);
        var page = new DOMParser().parseFromString(await response.text(), 'text/html');
        var chapters = page.querySelector('.notes-chapters');
        if (!chapters) return;
        chapters.querySelectorAll('ul').forEach(function (sections) { sections.remove(); });
        chapters.querySelectorAll('.notes-chapter-title').forEach(function (link) {
          if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page');
        });
        fallback.replaceWith(chapters);
      } catch (error) {
        // The direct course link remains available if the index cannot load.
        details.addEventListener('toggle', loadChapters);
      }
    }
    details.addEventListener('toggle', loadChapters);
  }

  function init() {
    addHeadingLinks();
    var toc = document.querySelector('#content #table-of-contents');
    var indexLink = document.querySelector('.notes-navigation a[href$="/index.html"]');
    var list = toc && toc.querySelector('ul');
    if ((!list && !indexLink) || document.querySelector('.toc-dock')) return;
    var dock = document.createElement('div');
    dock.className = 'toc-dock';
    dock.setAttribute('data-pagefind-ignore', '');
    dock.innerHTML = '<button type="button" class="math-settings-trigger" aria-label="Table of contents" aria-controls="floating-toc" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/></svg></button><section class="math-settings toc-panel" id="floating-toc" aria-label="Table of contents" hidden><div class="math-settings-header"><strong>Contents</strong><button type="button" class="math-settings-close" aria-label="Close contents">×</button></div><div class="toc-links" role="navigation" aria-label="Article sections"></div></section>';
    var links = dock.querySelector('.toc-links');
    if (indexLink) addCourseContents(links, indexLink);
    var copy = list ? list.cloneNode(true) : document.createElement('ul');
    copy.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
    copy.removeAttribute('id');
    links.appendChild(copy);
    document.body.appendChild(dock);
    if (list) toc.classList.add('toc-enhanced');
    var button = dock.querySelector('.math-settings-trigger');
    var panel = dock.querySelector('.toc-panel');
    function open(value) {
      panel.hidden = !value;
      button.setAttribute('aria-expanded', String(value));
      if (value) document.dispatchEvent(new CustomEvent('reading-panel-open', {detail: 'toc'}));
    }
    button.addEventListener('click', function () { open(panel.hidden); });
    dock.querySelector('.math-settings-close').addEventListener('click', function () { open(false); button.focus(); });
    document.addEventListener('click', function (event) { if (!dock.contains(event.target)) open(false); });
    document.addEventListener('reading-panel-open', function (event) { if (event.detail !== 'toc') open(false); });
    var items = Array.from(copy.querySelectorAll('a[href^="#"]')).map(function (link) {
      var target;
      try { target = document.getElementById(decodeURIComponent(link.hash.slice(1))); } catch (_) {}
      return {link: link, target: target};
    }).filter(function (item) { return item.target; });
    function highlight(item) {
      items.forEach(function (entry) {
        if (entry === item) entry.link.setAttribute('aria-current', 'location');
        else entry.link.removeAttribute('aria-current');
      });
    }
    copy.addEventListener('click', function (event) {
      var link = event.target.closest('a');
      var item = items.find(function (entry) { return entry.link === link; });
      if (!item) return;
      open(false);
      highlight(item);
      // Keep native fragment navigation and browser history.
    });
    if (items.length) highlight(items[0]);
    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function () {
        var active = items[0];
        for (var i = 0; i < items.length; i++) {
          if (items[i].target.getBoundingClientRect().top <= window.innerHeight * .3) active = items[i];
        }
        if (active) highlight(active);
      }, {rootMargin: '0px 0px -70% 0px', threshold: 0});
      items.forEach(function (item) { observer.observe(item.target); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
