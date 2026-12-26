/* Ways to reach ZYNX. WhatsApp first, then email; null when neither is set. */
export function messageLink({ whatsapp, email }, text, subject = 'ZYNX Automotive') {
  if (whatsapp) return { by: 'WhatsApp', href: `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}` };
  if (email) return { by: 'email', href: `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` };
  return null;
}
export const notifyText = p => `Hi ZYNX, please tell me when "${p.name}" is available.${p.sample ? ' (sample product)' : ''}`;
