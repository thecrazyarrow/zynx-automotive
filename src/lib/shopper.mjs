/* What a shopper sees. The stricter of the store mode and the product's own status always wins.
   Every page, the cart and the checkout ask this one function. */
const LABELS = { 'coming-soon': 'Coming soon', available: 'Available', 'made-to-order': 'Made to order', 'sold-out': 'Sold out' };

export function shopperSees(mode, { status, price = null }) {
  const forSale = status === 'available' || status === 'made-to-order';
  if (!forSale || (mode !== 'enquiry' && mode !== 'live')) {
    const label = status === 'sold-out' ? LABELS['sold-out'] : status === 'made-to-order' ? 'Coming soon, made to order' : LABELS['coming-soon'];
    return { label, action: 'notify', button: 'Notify me', checkout: null };
  }
  if (price === null) return { label: LABELS[status], action: 'ask', button: 'Ask for the price', checkout: null };
  return { label: LABELS[status], action: 'cart', button: 'Add to cart', checkout: mode === 'live' ? 'online' : 'whatsapp' };
}

/* ₹1,49,900 : Indian digit grouping, no paise */
export const rupees = n => n === null ? 'Price coming soon' : '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);
