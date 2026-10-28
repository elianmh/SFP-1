(() => {
  const thumbButtons = document.querySelectorAll('[data-gallery-image]');
  const mainImage = document.getElementById('furn-main-image');

  thumbButtons.forEach((button) => {
    button.addEventListener('click', () => {
      if (!mainImage) return;
      mainImage.src = button.dataset.galleryImage || '';
      mainImage.alt = button.dataset.galleryAlt || '';
      thumbButtons.forEach((thumb) => thumb.setAttribute('aria-pressed', String(thumb === button)));
    });
  });

  const form = document.querySelector('[data-furniture-inquiry]');
  if (!form) return;
  const variantSelect = form.querySelector('[name="variant_index"]');
  const measurements = form.querySelector('[data-variant-measurements]');
  function updateMeasurements() {
    if (measurements && variantSelect?.selectedOptions) measurements.textContent = variantSelect.selectedOptions[0]?.dataset.measurements || '';
  }
  variantSelect?.addEventListener('change', updateMeasurements);
  let submitting = false;

  const status = form.querySelector('[data-form-status]');
  const submitButton = form.querySelector('button[type="submit"]');
  const submitMarkup = submitButton ? submitButton.innerHTML : '';
  const language = form.dataset.language === 'es' ? 'es' : 'en';
  const labels = language === 'es'
    ? {
      pending: 'Enviando solicitud…',
      success: 'Gracias. Nuestro equipo se comunicará pronto.',
      error: 'No pudimos enviar su solicitud. Inténtelo de nuevo.',
    }
    : {
      pending: 'Sending request…',
      success: 'Thank you. Our team will be in touch shortly.',
      error: 'We could not send your request. Please try again.',
    };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const selectedVariant = formData.get('variant_index');
    const payload = {
      product_id: form.dataset.productId,
      variant_index: Number(selectedVariant || 0),
      quantity: Number(formData.get('quantity')),
      name: String(formData.get('name') || '').trim(),
      email: String(formData.get('email') || '').trim(),
      zip: String(formData.get('zip') || '').trim(),
      message: String(formData.get('message') || '').trim(),
      language,
    };
    if (!Number.isInteger(payload.variant_index) || payload.variant_index < 0
      || !Number.isInteger(payload.quantity) || payload.quantity < 1 || payload.quantity > 100) {
      if (status) {
        status.textContent = labels.error;
        status.dataset.state = 'error';
      }
      return;
    }

    submitting = true;
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = labels.pending;
    }
    if (status) {
      status.textContent = labels.pending;
      status.dataset.state = 'pending';
    }

    try {
      const response = await fetch('/api/furniture/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      let result = {};
      try {
        result = await response.json();
      } catch {
        result = {};
      }
      if (!response.ok || result.success !== true) {
        throw new Error(typeof result.error === 'string' ? result.error : labels.error);
      }
      if (status) {
        status.textContent = labels.success;
        status.dataset.state = 'success';
      }
      form.reset();
      updateMeasurements();
      const hiddenVariant = form.querySelector('[data-variant-hidden]');
      if (hiddenVariant) hiddenVariant.value = '0';
    } catch (error) {
      if (status) {
        status.textContent = error instanceof Error && error.message ? error.message : labels.error;
        status.dataset.state = 'error';
      }
    } finally {
      submitting = false;
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = submitMarkup;
      }
    }
  });
})();
