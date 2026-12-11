const previewContent = document.querySelector('#preview-content');
const homepageNodes = Array.from(previewContent.childNodes);
const homepageTitle = document.title;
const pageLinks = document.querySelectorAll('[data-nav-page]');
const scrollPositions = new Map();
let displayedPage = '';

history.scrollRestoration = 'manual';

function navigatePreview() {
  const fragment = location.hash.slice(1);
  const page = fragment === 'top' ? '' : fragment === 'design-portfolio' ? 'design' : fragment;
  const view = page ? document.getElementById('page-' + page) : null;
  if (page === displayedPage || (page && !(view instanceof HTMLTemplateElement))) return;

  scrollPositions.set(displayedPage, window.scrollY);
  displayedPage = page;
  if (view) previewContent.replaceChildren(view.content.cloneNode(true));
  else previewContent.replaceChildren(...homepageNodes);
  document.title = view?.dataset.title ?? homepageTitle;
  setupPage(previewContent);

  for (const link of pageLinks) {
    if (link.dataset.navPage === page) link.setAttribute('aria-current', 'page');
    else if (link.dataset.navPage === view?.dataset.section) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }

  const heading = previewContent.querySelector('h1');
  heading.tabIndex = -1;
  heading.focus({preventScroll:true});
  window.scrollTo({top:scrollPositions.get(page) ?? 0, behavior:'instant'});
}

document.querySelector('.skip').addEventListener('click', event => {
  event.preventDefault();
  const main = previewContent.querySelector('main');
  main.tabIndex = -1;
  main.focus({preventScroll:true});
  main.scrollIntoView({behavior:'instant'});
});

window.addEventListener('hashchange', navigatePreview);
navigatePreview();
