/* The site's links. A link shows only once its page exists, so there are never broken ones. */
const built = Object.keys(import.meta.glob('/src/pages/**/*.astro')).map(f => f.replace('/src/pages', '').replace(/(\/index)?\.astro$/, '') || '/');
const ready = links => links.filter(l => built.includes(l.href.split('#')[0].replace(/\.html$/, '') || '/'));

export const mainLinks = ready([
  { href: '/shop', text: 'Shop' },
  { href: '/motorcycle', text: 'Motorcycle' },
  { href: '/car', text: 'Car' },
  { href: '/#process', text: 'How it’s made' }
]);
export const footLinks = ready([
  { href: '/materials', text: 'Materials' },
  { href: '/3d-printing', text: '3D printing' },
  { href: '/projects', text: 'Projects' },
  { href: '/about', text: 'About' },
  { href: '/contact', text: 'Contact' },
  { href: '/faq', text: 'FAQ' },
  { href: '/shipping', text: 'Shipping' },
  { href: '/returns', text: 'Returns' },
  { href: '/warranty', text: 'Warranty' },
  { href: '/fitment-and-safety', text: 'Fitment and safety' },
  { href: '/privacy', text: 'Privacy' },
  { href: '/terms', text: 'Terms' }
]);
export const quoteLink = { href: '/quote.html', text: 'Get a quote' };
