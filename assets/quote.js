/* ZYNX Automotive : the quote page.

   ===== CONTACT DETAILS: fill in at least one. Empty ones are left off the page. ===== */
var ZYNX = {
  email: '',        // 'hello@example.com'
  whatsapp: '',     // country code first, digits only: '96512345678'
  instagram: '',    // the handle without the @
  form: ''          // optional: a form service address. Requests then arrive without opening another app
};

/* What happens when someone presses send:
     form set       sent in the background, a thank-you shows on the page
     whatsapp set   WhatsApp opens with the whole request written out
     email set      their email app opens with the whole request written out */
(function () {
  'use strict';
  var form = document.getElementById('quote-form'), status = form.querySelector('.status'), button = form.querySelector('button');

  /* ---------- the contact links ---------- */
  function link(text, href) { var a = document.createElement('a'); a.className = 'mail'; a.href = href; a.textContent = text; return a; }
  var ways = [];
  if (ZYNX.whatsapp) ways.push(link('WhatsApp', 'https://wa.me/' + ZYNX.whatsapp));
  if (ZYNX.instagram) ways.push(link('@' + ZYNX.instagram, 'https://www.instagram.com/' + ZYNX.instagram));
  if (ZYNX.email) ways.push(link(ZYNX.email, 'mailto:' + ZYNX.email));
  if (ways.length) document.querySelector('.ways').append.apply(document.querySelector('.ways'), ways);
  else document.getElementById('contact').hidden = true;

  /* nowhere to send requests yet: say so before anyone starts typing */
  if (!ZYNX.form && !ZYNX.whatsapp && !ZYNX.email) {
    var note = document.createElement('p');
    note.className = 'not-open'; note.textContent = "Quotes open soon. You can see what we'll ask for, but requests can't be sent yet.";
    form.before(note);
    button.disabled = true; button.textContent = 'Quotes open soon';
  }

  /* ---------- the job sheet ---------- */
  function fill() {
    var data = new FormData(form);
    document.querySelectorAll('.sheet [data-for]').forEach(function (dd) { dd.textContent = data.get(dd.dataset.for) || ''; });
  }
  form.addEventListener('input', fill);
  fill();

  /* ---------- sending ---------- */
  var NAMES = { machine: 'Machine', part: 'Part', details: 'What it should do', quantity: 'How many', material: 'Material', have: 'I have', files: 'Files', name: 'Name', phone: 'Phone', email: 'Email' };
  function written() {
    var data = new FormData(form), lines = ['Hi ZYNX, I need a quote on a custom part.', ''];
    Object.keys(NAMES).forEach(function (k) { var v = data.getAll(k).filter(Boolean).join(', '); if (v) lines.push(NAMES[k] + ': ' + v); });
    return encodeURIComponent(lines.join('\n'));
  }
  function asMessage() {
    if (ZYNX.whatsapp) return { name: 'WhatsApp', url: 'https://wa.me/' + ZYNX.whatsapp + '?text=' + written() };
    if (ZYNX.email) return { name: 'email', url: 'mailto:' + ZYNX.email + '?subject=' + encodeURIComponent('ZYNX quote request') + '&body=' + written() };
    return null;
  }
  function say(text, way) {
    status.textContent = text;
    if (way) { var a = document.createElement('a'); a.href = way.url; a.textContent = 'Send it by ' + way.name; status.append(' ', a, '.'); }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = new FormData(form), way = asMessage();
    if (data.get('_gotcha')) return;
    if (!ZYNX.form) {
      if (!way) return say('This form is not connected yet.');
      say('Opening ' + way.name + ' with your request written out. Nothing opened?', way);
      window.location.href = way.url;
      return;
    }
    var have = data.getAll('have');
    data.delete('have');
    if (have.length) data.set('have', have.join(', '));
    data.set('_subject', 'ZYNX quote request: ' + data.get('part'));
    button.disabled = true;
    say('Sending…');
    fetch(ZYNX.form, { method: 'POST', body: data, headers: { Accept: 'application/json' } }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      var done = document.createElement('div'), h = document.createElement('h2'), p = document.createElement('p');
      done.className = 'sent';
      h.textContent = "Got it. We'll take a look."; h.tabIndex = -1;
      p.className = 'lead'; p.textContent = 'Your request is in. The reply will go to ' + data.get('email') + '.';
      done.append(h, p); form.replaceWith(done); h.focus({ preventScroll: true });
      done.scrollIntoView({ block: 'center' });
    }).catch(function () {
      button.disabled = false;
      say("That didn't send, but nothing you typed is lost.", way);
    });
  });
})();
