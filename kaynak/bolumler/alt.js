(() => {
  'use strict';

  const contact = document.querySelector('.yd-contact');
  if (!contact) return;

  const trigger = contact.querySelector('.yd-open-location');
  const panel = contact.querySelector('.yd-location-panel');
  const form = panel.querySelector('form');
  const address = form.querySelector('.yd-location-address');
  const serviceSelect = form.querySelector('.yd-location-service');
  const number = contact.querySelector('.yd-contact-number');
  const whatsapp = contact.querySelector('.yd-contact-whatsapp');
  const fallback = form.querySelector('.yd-message-fallback');
  const generatedMessage = fallback.querySelector('textarea');
  const numberStatus = contact.querySelector('.yd-action-status');
  const messageStatus = form.querySelector('.yd-message-status');

  // Local HTML can run without secure-context clipboard access.
  async function copyText(value) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(value);
        return true;
      } catch {}
    }

    const previousFocus = document.activeElement;
    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;left:-10000px;top:0;opacity:0';
    document.body.append(field);
    try {
      field.focus({preventScroll: true});
      field.select();
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      field.remove();
      previousFocus?.focus({preventScroll: true});
    }
  }

  function setFormOpen(open, focus = true) {
    trigger.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    if (open && focus) address.focus();
    if (!open) {
      messageStatus.textContent = '';
      fallback.hidden = true;
    }
  }

  contact.querySelector('.yd-copy-number').addEventListener('click', async () => {
    const copied = await copyText(number.textContent.trim());
    numberStatus.textContent = copied ? 'Demo numarası kopyalandı.' : 'Numarayı seçip kopyalayabilirsiniz.';
    if (!copied) {
      const range = document.createRange();
      range.selectNodeContents(number);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
  });

  function helpMessage() {
    const text = ['Merhaba, yol yardımına ihtiyacım var.'];
    const location = address.value.trim();
    const vehicle = form.querySelector('.yd-location-vehicle').value.trim();
    if (location) text.push('Konumum: ' + location);
    text.push('Yardım ihtiyacım: ' + serviceSelect.value);
    if (vehicle) text.push('Aracım: ' + vehicle);
    return text.join('\n');
  }

  whatsapp.addEventListener('click', () => {
    const text = panel.hidden ? 'Merhaba, yol yardımına ihtiyacım var.' : helpMessage();
    whatsapp.search = new URLSearchParams({text});
  });
  trigger.addEventListener('click', () => setFormOpen(panel.hidden));
  form.addEventListener('input', () => {
    address.setCustomValidity('');
    messageStatus.textContent = '';
    fallback.hidden = true;
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const location = address.value.trim();
    if (!location) {
      address.setCustomValidity('İlçeyi ve yol tarifini girin.');
      address.reportValidity();
      return;
    }

    generatedMessage.value = helpMessage();
    const copied = await copyText(generatedMessage.value);
    fallback.hidden = copied;
    messageStatus.textContent = copied ? 'Yardım mesajınız kopyalandı. İstediğiniz kişiye iletebilirsiniz.'
                                      : 'Hazır metni aşağıdan seçip kopyalayabilirsiniz.';
    if (!copied) {
      generatedMessage.focus();
      generatedMessage.select();
    }
  });

  function revealLocationPanel() {
    setFormOpen(true, false);
    panel.focus({preventScroll: true});
    panel.scrollIntoView({block: 'start'});
  }
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href="#konum-tarifi"]');
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const mode = link.dataset.yardim;
    if (mode && [...serviceSelect.options].some(option => option.value === mode)) {
      serviceSelect.value = mode;
      messageStatus.textContent = '';
      fallback.hidden = true;
    }
    revealLocationPanel();
  });
  function checkLocationHash() {
    if (location.hash === '#konum-tarifi') revealLocationPanel();
  }
  window.addEventListener('hashchange', checkLocationHash);
  checkLocationHash();
})();
