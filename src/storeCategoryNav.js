const labels = {
  en: {
    all: 'All Products', new: 'New Arrivals', refrigeration: 'Refrigeration & Ice',
    'Grills & Griddles': 'BBQ Grills', Accessories: 'Accessories',
    'Drawers & Doors': 'Outdoor Kitchen',
    Burners: 'Side Burners', 'Specialty Grills': 'Specialty Grills & Ovens',
    Carts: 'Grill Carts', Covers: 'Covers', 'Cooking Inserts': 'Cooking Inserts',
    'Kitchen Add-ons': 'Kitchen Add-ons', Storage: 'Storage',
    Drawers: 'Storage Drawers', Doors: 'Storage Doors', Refrigeration: 'Refrigeration',
  },
  es: {
    all: 'Todos los productos', new: 'Novedades', refrigeration: 'Refrigeración y hielo',
    'Grills & Griddles': 'Parrillas BBQ', Accessories: 'Accesorios',
    'Drawers & Doors': 'Cocina exterior',
    Burners: 'Quemadores laterales', 'Specialty Grills': 'Parrillas especiales y hornos',
    Carts: 'Carritos para parrillas', Covers: 'Cubiertas', 'Cooking Inserts': 'Insertos de cocina',
    'Kitchen Add-ons': 'Complementos de cocina', Storage: 'Almacenamiento',
    Drawers: 'Cajones', Doors: 'Puertas', Refrigeration: 'Refrigeración',
  },
};

export function buildStoreCategoryTabs(products, lang = 'en') {
  const text = labels[lang] || labels.en;
  const selection = (category = 'all', subcat = 'all', statusFilter = null) => ({ category, subcat, statusFilter });
  const tabs = [{ key: 'all', label: text.all, selection: selection(), children: [] }];
  const categories = [...new Set(products.map(p => p.category).filter(Boolean))];
  for (const category of categories) {
    // Refrigeration has its own cross-category tab below.
    if (category === 'Beverage') continue;
    const subcats = [...new Set(products.filter(p => p.category === category).map(p => p.subcategory).filter(Boolean))];
    const children = subcats.map(subcat => ({
      label: text[subcat] || subcat, selection: selection(category, subcat),
    }));
    if (category === 'Grills & Griddles') {
      for (const subcat of ['Burners', 'Specialty Grills', 'Carts']) {
        if (products.some(p => p.category === 'Accessories' && p.subcategory === subcat)) {
          children.push({ label: text[subcat], selection: selection('Accessories', subcat) });
        }
      }
    }
    tabs.push({
      key: `category-${tabs.length}`, label: text[category] || category, selection: selection(category),
      children,
    });
  }
  if (products.some(p => p.subcategory === 'Refrigeration' || p.category === 'Beverage')) {
    tabs.push({ key: 'refrigeration', label: text.refrigeration,
      selection: selection('all', 'Refrigeration'), children: [] });
  }
  if (products.some(p => p.status === 'new')) {
    tabs.push({ key: 'new', label: text.new, selection: selection('all', 'all', 'new'), children: [] });
  }
  return tabs;
}

export function filterStoreCategories(products, selection) {
  return products.filter(p =>
    (selection.category === 'all' || p.category === selection.category) &&
    (selection.subcat === 'all' || p.subcategory === selection.subcat) &&
    (!selection.statusFilter || p.status === selection.statusFilter)
  );
}

const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

export function initStoreCategoryNav(root, onSelect) {
  let tabs = [];
  let signature = '';
  const selections = new Map();
  const closeMenus = except => root.querySelectorAll('details[open]').forEach(menu => {
    if (menu !== except) menu.open = false;
  });
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-selection]');
    if (button && root.contains(button)) {
      const selection = selections.get(button.dataset.selection);
      if (selection) onSelect({ ...selection });
      closeMenus();
    }
  });
  root.addEventListener('pointerover', event => {
    if (event.pointerType !== 'mouse') return;
    const menu = event.target.closest('details');
    if (menu && root.contains(menu) && !menu.contains(event.relatedTarget)) {
      closeMenus(menu);
      menu.open = true;
    }
  });
  root.addEventListener('pointerout', event => {
    const menu = event.target.closest('details');
    if (event.pointerType === 'mouse' && menu && !menu.contains(event.relatedTarget) &&
        !menu.contains(root.ownerDocument.activeElement)) menu.open = false;
  });
  root.addEventListener('toggle', event => {
    if (event.target.matches('details[open]')) closeMenus(event.target);
  }, true);
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      const menu = event.target.closest('details');
      closeMenus();
      menu?.querySelector('summary')?.focus();
    }
  });
  root.addEventListener('focusout', event => {
    const menu = event.target.closest('details');
    if (menu && !menu.contains(event.relatedTarget)) menu.open = false;
  });
  root.ownerDocument.addEventListener('click', event => {
    if (!root.contains(event.target)) closeMenus();
  });
  return {
    render(products, state, lang) {
      tabs = buildStoreCategoryTabs(products, lang);
      const nextSignature = JSON.stringify(tabs);
      if (nextSignature !== signature) {
        signature = nextSignature;
        selections.clear();
        const button = (item, key, className) => {
          selections.set(key, item.selection);
          return `<button type="button" class="${className}" data-selection="${key}" aria-controls="store-grid" aria-pressed="false">${escapeHTML(item.label)}</button>`;
        };
        root.innerHTML = tabs.map(tab => {
          if (!tab.children.length) return button(tab, tab.key, 'category-tab');
          const id = `submenu-${tab.key}`;
          return `<details class="category-menu" data-category="${escapeHTML(tab.selection.category)}">
            <summary class="category-tab" aria-controls="${id}">${escapeHTML(tab.label)}<span aria-hidden="true">⌄</span></summary>
            <div class="category-submenu" id="${id}">
              ${button({ ...tab, label: lang === 'es' ? `Ver todo: ${tab.label}` : `View all: ${tab.label}` }, tab.key, 'category-subtab')}
              ${tab.children.map((child, i) => button(child, `${tab.key}-${i}`, 'category-subtab')).join('')}
            </div>
          </details>`;
        }).join('');
      }
      root.setAttribute('aria-label', lang === 'es' ? 'Categorías de appliances' : 'Appliance categories');
      root.querySelectorAll('[data-selection]').forEach(button => {
        const selection = selections.get(button.dataset.selection);
        const active = selection.category === state.category && selection.subcat === state.subcat &&
          selection.statusFilter === state.statusFilter;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
      const selectedParent = tabs.find(tab => tab.children.some(child =>
        child.selection.category === state.category && child.selection.subcat === state.subcat &&
        child.selection.statusFilter === state.statusFilter
      )) || tabs.find(tab => tab.selection.category === state.category &&
        tab.selection.statusFilter === state.statusFilter);
      root.querySelectorAll('.category-menu').forEach(menu => {
        const active = selectedParent?.selection.category === menu.dataset.category;
        menu.querySelector('summary').classList.toggle('active', active);
      });
    },
  };
}
