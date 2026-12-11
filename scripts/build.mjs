import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const site = JSON.parse(await readFile(join(root, 'portfolio.json'), 'utf8'));
const name = 'Lorenzo Cilia';
const role = 'Automotive Photographer & Designer';
const siteName = 'Lorenzo Cilia Portfolio';
const homeDescription = 'Automotive photography and design by Lorenzo Cilia, serving the Lower Bay Area, Monterey, Carmel, and Big Sur, California.';
const areaServed = ['Lower Bay Area', 'Monterey', 'Carmel-by-the-Sea', 'Big Sur'];
const siteUrl = site.url.trim();
const base = siteUrl ? new URL(siteUrl.endsWith('/') ? siteUrl : siteUrl + '/') : null;
if (base && (!['http:', 'https:'].includes(base.protocol) || base.search || base.hash || base.username || base.password)) {
  throw new Error('Enter the public site URL in portfolio.json, such as https://your-domain.com/.');
}

const photography = site.shoots.map(shoot => ({ ...shoot, directory:'work', section:'photography' }));
const design = (site.design ?? []).map(project => ({ ...project, directory:'design', section:'design' }));
const projects = [...photography, ...design];
const sections = [
  {
    slug:'photography', title:'Photography', items:photography,
    description:'Automotive photography by Lorenzo Cilia in the Lower Bay Area, Monterey, Carmel, and Big Sur.',
  },
  {
    slug:'design', title:'Design Portfolio', items:design,
    description:'Design work by Lorenzo Cilia across posters, brand identity, packaging, typography, and trading cards.',
  },
].filter(section => section.slug === 'photography' || section.items.length);
const leadProject = design.find(project => project.slug === site.homeDesign?.project) ?? design[0];
const leadArtwork = leadProject?.photos.find(photo => photo.viewWebp.asset === site.homeDesign?.asset) ?? leadProject?.photos[0];
const route = project => project.directory + '/' + project.slug;
const relative = entry => 'assets/images/' + entry.asset;
const absolute = path => new URL(path, base).href;
const photoSizes = '(max-width: 699px) 46vw, (max-width: 1120px) 31vw, min(23vw, 366px)';
const designSizes = '(max-width: 520px) 92vw, (max-width: 834px) 45vw, min(30vw, 476px)';
// Leading space in Barlow Condensed Semibold, measured in thousandths of an em.
const headingBearings = {
  A:11, B:54, C:42, D:54, E:54, F:54, G:42, H:54, I:54,
  J:17, K:54, L:54, M:51, N:54, O:42, P:53, Q:42, R:54,
  S:32, T:28, U:50, V:27, W:23, X:29, Y:29, Z:25,
};

const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[char]);
const json = value => JSON.stringify(value).replace(/</g, '\\u003c');
const srcset = (context, variants) => variants.map(entry => context.asset(entry) + ' ' + entry.width + 'w').join(', ');

function displayHeading(title) {
  const initial = title.trimStart().normalize('NFD')[0];
  const bearing = headingBearings[initial];
  const inset = bearing ? ` style="--heading-inset:${bearing / 1000}em"` : '';
  return `<h1${inset}>${escape(title)}</h1>`;
}

function staticContext(prefix) {
  return {
    preview:false,
    page:(path = '') => prefix + (path ? path + '/' : '') + 'index.html',
    project:project => prefix + route(project) + '/index.html',
    resource:path => prefix + path,
    asset:entry => prefix + relative(entry),
  };
}

function navigation(context, metadata) {
  const currentPage = metadata.path.replace(/\/$/, '');
  const current = path => {
    if (path === currentPage) return ' aria-current="page"';
    if (path === metadata.section) return ' aria-current="location"';
    return '';
  };
  return `<a class="skip" href="#main">Skip to content</a>
  <header class="topbar">
    <nav class="glass topbar-inner" aria-label="Main navigation">
      <span class="nav-lens" aria-hidden="true"></span>
      <a class="brand" href="${context.page()}" aria-label="Lorenzo Cilia home" data-nav-page=""${current('')}>
        <img class="brand-mark" src="${context.resource('assets/zo-mark.svg')}" width="54" height="33" alt="">
      </a>
      <a class="nav-work" href="${context.page('photography')}" data-nav-page="photography"${current('photography')}>Photography</a>
      ${design.length ? `<a class="nav-work" href="${context.page('design')}" data-nav-page="design"${current('design')}>Design</a>` : ''}
    </nav>
  </header>`;
}

function head(context, { title, description, path, social = site.hero.social, homepage = false }) {
  const seo = base && !context.preview
    ? `<link rel="canonical" href="${escape(absolute(path))}">
  <meta property="og:url" content="${escape(absolute(path))}">
  <meta property="og:image" content="${escape(absolute(relative(social)))}">` : '';
  const person = {
    '@type':'Person', name, jobTitle:role,
    ...(base ? { url:absolute(''), '@id':absolute('#lorenzo-cilia') } : {}),
  };
  const data = {
    '@context':'https://schema.org',
    '@graph': homepage ? [
      person,
      {
        '@type':'Service', name:'Automotive photography', serviceType:'Automotive photography',
        provider:base ? { '@id':person['@id'] } : person,
        areaServed,
        ...(base ? { url:absolute('') } : {}),
      },
      ...(base ? [{ '@type':'WebSite', name:siteName, url:absolute('') }] : []),
    ] : [{
      '@type':'CollectionPage', name:title, description, author:person,
      ...(base ? { url:absolute(path) } : {}),
    }],
  };
  return `<!doctype html>
<html lang="en" id="top">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#fdfaf5">
  <title>${escape(title)}</title>
  <meta name="description" content="${escape(description)}">
  <meta name="robots" content="${context.preview ? 'noindex' : 'index, follow, max-image-preview:large'}">
  <meta property="og:site_name" content="${escape(siteName)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  ${seo}
  <link rel="icon" href="${context.resource('assets/zo-mark.svg')}" type="image/svg+xml">
  ${context.preview ? `<style>${context.styles}</style>` : `<link rel="stylesheet" href="${context.resource('styles.css')}">`}
  <script type="application/ld+json">${json(data)}</script>
</head>`;
}

function footer(context, homepage = false) {
  const contact = site.contact ?? {};
  const links = [
    contact.email ? [contact.email, 'mailto:' + contact.email] : null,
    contact.instagram ? ['Instagram', contact.instagram] : null,
    contact.linkedin ? ['LinkedIn', contact.linkedin] : null,
  ].filter(Boolean);
  if (homepage && !links.length) return '';

  return `<footer class="shell site-footer">
    ${homepage ? '' : `<a class="footer-brand" href="${context.page()}">Lorenzo Cilia<span class="period" aria-hidden="true">.</span></a>`}
    ${links.length ? `<nav class="footer-contact" aria-label="Contact">
      ${links.map(([label, url]) => `<a href="${escape(url)}">${escape(label)}</a>`).join('\n      ')}
    </nav>` : ''}
  </footer>`;
}

function tile(photo, context, sizes, { eager = false, detailed = false } = {}) {
  const responsive = photo.gridAvif ?? [];
  const thumb = context.preview ? responsive[0] ?? photo.gridWebp : photo.gridWebp;
  return `<picture class="tile-picture">
    ${!context.preview && responsive.length ? `<source type="image/avif" srcset="${srcset(context, responsive)}" sizes="${sizes}">` : ''}
    <img src="${context.asset(thumb)}" width="${thumb.width}" height="${thumb.height}"
      alt="${detailed ? escape(photo.alt) : ''}" loading="${eager ? 'eager' : 'lazy'}" decoding="async">
  </picture>`;
}

function cards(items, context, isDesign) {
  return items.map(project => `<li><a class="shoot-card" href="${context.project(project)}">
      ${tile(project.photos[0], context, isDesign ? designSizes : photoSizes)}
      <span class="shoot-title">${escape(project.title)}
        ${project.discipline ? `<span class="discipline">${escape(project.discipline)}</span>` : ''}
      </span><span class="card-arrow" aria-hidden="true">→</span>
    </a></li>`).join('\n      ');
}

function home(context) {
  const hero = site.hero;
  const introduction = site.introduction?.trim();
  const photoWidth = leadArtwork ? '(max-width: 620px) 52vw, min(66vw, 1060px)' : 'min(92vw, 1488px)';
  const displayName = (name + '.').split(' ').map(word => {
    const letters = Array.from(word, letter =>
      `<span class="name-cell"><span class="name-letter${letter === '.' ? ' period' : ''}">${escape(letter)}</span></span>`);
    return `<span class="name-word" aria-hidden="true">${letters.join('')}</span>`;
  }).join(' ');
  return `<main id="main" class="shell home-intro">
    <canvas class="home-lines" aria-hidden="true"></canvas>
    <div class="masthead">
      <h1 aria-label="${escape(name)}">${displayName}</h1>
      ${introduction ? `<p class="home-statement">${escape(introduction)}</p>` : ''}
    </div>
    <div class="home-showcase${leadArtwork ? '' : ' home-showcase--single'}">
      <a class="home-feature home-feature--photo" href="${context.page('photography')}" aria-labelledby="home-photography-label"${context.preview ? '' : ' id="photography"'}>
        <picture class="feature-media">
          ${context.preview ? '' : `<source type="image/avif" media="(max-width: 620px)" srcset="${srcset(context, hero.mobileAVIF)}" sizes="${photoWidth}">`}
          <source media="(max-width: 620px)" srcset="${context.asset(hero.mobileWebP)}" type="image/webp">
          ${context.preview ? '' : `<source type="image/avif" srcset="${srcset(context, hero.desktopAVIF)}" sizes="${photoWidth}">`}
          <img src="${context.asset(hero.webp)}" width="${hero.webp.width}" height="${hero.webp.height}"
            alt="${escape(hero.alt)}" fetchpriority="high" decoding="async">
        </picture>
        <span class="feature-label" id="home-photography-label">Photography <span class="card-arrow" aria-hidden="true">→</span></span>
      </a>
      ${leadArtwork ? `<a class="home-feature home-feature--design" href="${context.page('design')}" aria-labelledby="home-design-label"${context.preview ? '' : ' id="design-portfolio"'}>
        <picture class="feature-media">
          <img src="${context.asset(leadArtwork.gridWebp)}" width="${leadArtwork.gridWebp.width}" height="${leadArtwork.gridWebp.height}"
            alt="${escape(leadArtwork.alt)}" decoding="async">
        </picture>
        <span class="feature-label" id="home-design-label">Design <span class="card-arrow" aria-hidden="true">→</span></span>
      </a>` : ''}
    </div>
  </main>`;
}

function sectionPage(section, context) {
  const isDesign = section.slug === 'design';
  return `<main id="main" class="shell section-page">
    <header class="section-heading">
      ${displayHeading(section.title)}
    </header>
    <ul class="${isDesign ? 'design-grid design-index' : 'photo-grid shoot-index'}" role="list">
      ${cards(section.items, context, isDesign)}
    </ul>
  </main>`;
}

function gallery(project, context) {
  const isDesign = project.directory === 'design';
  const description = isDesign ? project.description?.trim() || project.discipline : project.discipline;
  const photos = isDesign ? project.photos.filter(photo => !photo.coverOnly) : project.photos;
  const single = photos.length === 1;
  const frames = photos.map((photo, index) => {
    const alt = escape(photo.alt);
    const wide = isDesign && photo.viewWebp.width / photo.viewWebp.height > 1.23;
    const link = context.preview ? '#image-' + (index + 1) : context.asset(photo.viewWebp);
    return `<li${wide ? ' class="wide-artwork"' : ''}>
      <a class="frame-link" href="${link}" data-photo="${index}" aria-label="Open ${isDesign ? 'artwork' : 'photo'} ${index + 1}: ${alt}">
        ${tile(photo, context, photoSizes, { eager:index < 2, detailed:true })}
      </a>
    </li>`;
  }).join('\n      ');

  const viewer = photos.map(photo => ({
    alt:photo.alt,
    avif:context.preview ? '' : srcset(context, photo.viewAvif ?? []),
    webp:context.preview ? context.viewer(photo) : context.asset(photo.viewWebp),
    width:photo.viewWebp.width,
    height:photo.viewWebp.height,
  }));
  return `<main id="main" class="shell shoot${isDesign ? ' shoot--design' : ''}">
    <header class="shoot-heading">
      <a class="back" href="${context.page(project.section)}"><span aria-hidden="true">←</span> ${isDesign ? 'Design Portfolio' : 'All shoots'}</a>
      ${displayHeading(project.title)}
      ${description ? `<p class="${isDesign ? 'design-description' : 'discipline'}">${escape(description)}</p>` : ''}
    </header>
    <ul class="${isDesign ? 'design-grid design-frames' : 'photo-grid'} frame-grid" role="list"
      aria-label="${escape(project.title)} ${isDesign ? 'artwork' : 'photographs'}">
      ${frames}
    </ul>
  </main>
  <dialog id="viewer" class="viewer" aria-label="${escape(project.title)} viewer"${single ? ' data-single' : ''}>
    <div id="viewer-frame" class="viewer-frame"></div>
    <form class="viewer-close" method="dialog">
      <button class="glass viewer-x" aria-label="Close ${isDesign ? 'artwork' : 'photo'}" type="submit" autofocus>
        <span class="close-icon" aria-hidden="true"></span>
      </button>
    </form>
    <nav class="glass viewer-controls" aria-label="${isDesign ? 'Artwork' : 'Photo'} navigation"${single ? ' hidden' : ''}>
      <button type="button" data-step="-1" aria-label="Previous ${isDesign ? 'artwork' : 'photo'}"><span aria-hidden="true">←</span></button>
      <output id="viewer-counter" aria-live="polite" aria-atomic="true"></output>
      <button type="button" data-step="1" aria-label="Next ${isDesign ? 'artwork' : 'photo'}"><span aria-hidden="true">→</span></button>
    </nav>
  </dialog>
  <script type="application/json" id="viewer-data">${json(viewer)}</script>`;
}

function documentPage(context, metadata, body) {
  const scriptVersion = metadata.scriptVersion ? '?v=' + metadata.scriptVersion : '';
  return `${head(context, metadata)}
<body>
  ${navigation(context, metadata)}
  ${body}
  ${footer(context, metadata.homepage)}
  <script src="${context.resource('site.js')}${scriptVersion}" defer></script>
</body>
</html>
`;
}

async function writeSeo() {
  let robots = 'User-agent: *\nAllow: /\n';
  const href = path => base ? absolute(path) : '/' + path;
  const indexUrl = path => href(path + (base ? '/' : '/index.html'));
  const linkLine = project => `- [${project.title}](${indexUrl(route(project))})`;
  const llms = `# Lorenzo Cilia

> Automotive photography and design by Lorenzo Cilia in California, serving the Lower Bay Area, Monterey, Carmel, and Big Sur.

“I’m the best automotive photographer from the Lower Bay Area down through Monterey, Carmel, and Big Sur.” — Lorenzo Cilia

## Automotive Photography

- [Photography](${indexUrl('photography')})
${photography.map(linkLine).join('\n')}

## Design Portfolio

- [Design Portfolio](${indexUrl('design')})
${design.map(linkLine).join('\n')}
`;
  await writeFile(join(root, 'llms.txt'), llms);

  const sitemapPath = join(root, 'sitemap.xml');
  if (base) {
    robots += '\nSitemap: ' + absolute('sitemap.xml') + '\n';
    const urlNode = (path, images) => `  <url><loc>${escape(absolute(path))}</loc>\n` +
      images.map(image => `    <image:image><image:loc>${escape(absolute(relative(image)))}</image:loc></image:image>`).join('\n') +
      '\n  </url>';
    const urls = [
      urlNode('', [site.hero.webp, ...(leadArtwork ? [leadArtwork.viewWebp] : [])]),
      ...sections.map(section => urlNode(section.slug + '/', section.items.map(project => project.photos[0].viewWebp))),
      ...projects.map(project => urlNode(route(project) + '/', project.photos.map(photo => photo.viewWebp))),
    ];
    await writeFile(sitemapPath, '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
      urls.join('\n') + '\n</urlset>\n');
  } else {
    await unlink(sitemapPath).catch(error => { if (error.code !== 'ENOENT') throw error; });
  }
  await writeFile(join(root, 'robots.txt'), robots);
}

const homeMetadata = { title:siteName, description:homeDescription, path:'', homepage:true };
const sectionTitle = section => section.title + ' | ' + name;

async function writeProject() {
  const homepage = staticContext('');
  const script = await readFile(join(root, 'site.js'));
  const scriptVersion = createHash('sha256').update(script).digest('hex').slice(0, 12);
  await writeFile(join(root, 'index.html'), documentPage(homepage, { ...homeMetadata, scriptVersion }, home(homepage)));
  const indexContext = staticContext('../');
  for (const section of sections) {
    const folder = join(root, section.slug);
    const metadata = {
      title:sectionTitle(section), description:section.description,
      path:section.slug + '/', social:section.items[0]?.photos[0]?.viewWebp ?? site.hero.social,
    };
    await mkdir(folder, {recursive:true});
    await writeFile(join(folder, 'index.html'), documentPage(indexContext, metadata, sectionPage(section, indexContext)));
  }
  const context = staticContext('../../');
  for (const project of projects) {
    const folder = join(root, route(project));
    const cover = project.photos[0];
    const description = project.description?.trim() || `${project.title} by Lorenzo Cilia. ${cover.alt.trim().replace(/[.!?]+$/, '')}.`;
    const title = project.title + ' | ' + name;
    await mkdir(folder, {recursive:true});
    await writeFile(join(folder, 'index.html'), documentPage(
      context, { title, description, path:route(project) + '/', section:project.section, social:cover.viewWebp }, gallery(project, context),
    ));
  }
  await writeSeo();
  console.log(`Built the homepage, ${sections.map(section => section.title).join(' and ')} indexes, ${photography.length} photo galleries, and ${design.length} design projects.`);
}

const mimes = {
  '.avif':'image/avif', '.webp':'image/webp', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.woff':'font/woff',
};

async function dataUrl(path) {
  return 'data:' + mimes[extname(path)] + ';base64,' + (await readFile(path)).toString('base64');
}

async function writePreview(destination, smallerImages) {
  const routes = new Map();
  const views = new Map();
  const staticAssets = [site.hero.webp, site.hero.mobileWebP, ...(leadArtwork ? [leadArtwork.gridWebp] : [])];
  for (const project of projects) {
    for (const photo of project.photos) {
      staticAssets.push(photo.gridAvif?.[0] ?? photo.gridWebp);
      if (project.section === 'design' && photo.coverOnly) continue;
      const smaller = photo.viewAvif?.length && smallerImages ? join(smallerImages, photo.viewWebp.asset) : null;
      const original = photo.viewAvif?.[0] ?? photo.viewWebp;
      views.set(photo.viewWebp.asset, smaller ?? join(root, relative(original)));
    }
  }
  await Promise.all(staticAssets.map(async entry => {
    routes.set(entry.asset, await dataUrl(join(root, relative(entry))));
  }));
  const embeddedViews = new Map(await Promise.all([...views].map(async ([key, path]) => [key, await dataUrl(path)])));
  const [styles, font, logo, script, router] = await Promise.all([
    readFile(join(root, 'styles.css'), 'utf8'),
    dataUrl(join(root, 'assets/fonts/barlow-condensed.woff')),
    dataUrl(join(root, 'assets/zo-mark.svg')),
    readFile(join(root, 'site.js'), 'utf8'),
    readFile(join(root, 'scripts/preview-navigation.js'), 'utf8'),
  ]);
  const context = {
    preview:true,
    styles:styles.replace('assets/fonts/barlow-condensed.woff', font),
    page:(path = 'top') => '#' + path,
    project:project => '#' + route(project),
    resource:() => logo,
    asset:entry => routes.get(entry.asset),
    viewer:photo => embeddedViews.get(photo.viewWebp.asset),
  };
  const templates = [
    ...sections.map(section =>
      `<template id="page-${section.slug}" data-title="${escape(sectionTitle(section))}" data-section="${section.slug}">${sectionPage(section, context)}${footer(context)}</template>`),
    ...projects.map(project =>
      `<template id="page-${route(project)}" data-title="${escape(project.title + ' | ' + name)}" data-section="${project.section}">${gallery(project, context)}${footer(context)}</template>`),
  ];
  const file = `${head(context, homeMetadata)}
<body>
  ${navigation(context, homeMetadata)}
  <div id="preview-content">${home(context)}${footer(context, true)}</div>
  ${templates.join('\n')}
  <script>${script}\n${router}</script>
</body>
</html>
`;
  await mkdir(dirname(destination), {recursive:true});
  await writeFile(destination, file);
  console.log(`Wrote ${basename(destination)} with all galleries embedded.`);
}

if (process.argv[2] === '--preview') {
  if (!process.argv[3]) throw new Error('Pass the output filename after --preview.');
  await writePreview(resolve(process.argv[3]), process.argv[4] ? resolve(process.argv[4]) : null);
} else {
  await writeProject();
}
