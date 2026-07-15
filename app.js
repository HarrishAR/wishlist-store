/* =====================================================
   SWYM Store — app.js
   All phases: Storefront, Single List, Multi-list,
   Merge, Edge-case safe, fully client-side.
   ===================================================== */

'use strict';

/* ══════════════════════════════════════════════════════
   PRODUCT DATA — 10 seeded products, 3 categories
   ══════════════════════════════════════════════════════ */
const PRODUCTS = [
  {
    productId: 'p001',
    name: 'Wireless Noise-Cancelling Headphones',
    price: 249.99,
    imageUrl: 'images/headphones.png',
    category: 'Electronics'
  },
  {
    productId: 'p002',
    name: 'Mechanical Gaming Keyboard',
    price: 139.00,
    imageUrl: 'images/keyboard.png',
    category: 'Electronics'
  },
  {
    productId: 'p003',
    name: '4K Ultra-Wide Monitor',
    price: 699.95,
    imageUrl: 'images/monitor.png',
    category: 'Electronics'
  },
  {
    productId: 'p004',
    name: 'Ergonomic Office Chair',
    price: 449.00,
    imageUrl: 'images/chair.png',
    category: 'Home & Office'
  },
  {
    productId: 'p005',
    name: 'Bamboo Standing Desk',
    price: 329.50,
    imageUrl: 'images/desk.png',
    category: 'Home & Office'
  },
  {
    productId: 'p006',
    name: 'LED Desk Lamp with Wireless Charging',
    price: 79.99,
    imageUrl: 'images/lamp.png',
    category: 'Home & Office'
  },
  {
    productId: 'p007',
    name: 'Insulated Stainless Steel Tumbler',
    price: 34.95,
    imageUrl: 'images/tumbler.webp',
    category: 'Lifestyle'
  },
  {
    productId: 'p008',
    name: 'Minimalist Leather Wallet',
    price: 54.00,
    imageUrl: 'images/wallet.jpg',
    category: 'Lifestyle'
  },
  {
    productId: 'p009',
    name: 'Portable Bluetooth Speaker',
    price: 119.00,
    imageUrl: 'images/speaker.jpg',
    category: 'Electronics'
  },
  {
    productId: 'p010',
    name: 'Scented Soy Candle Set',
    price: 42.00,
    imageUrl: 'images/candle.jpg',
    category: 'Lifestyle'
  }
];

/* ══════════════════════════════════════════════════════
   STORAGE LAYER
   Keys: wishlist:index (manifest), wishlist:<listId>
   ══════════════════════════════════════════════════════ */
const LS = {
  MANIFEST_KEY: 'wishlist:index',

  /** Get all listIds from the manifest */
  getIndex() {
    try { return JSON.parse(localStorage.getItem(this.MANIFEST_KEY)) || []; }
    catch { return []; }
  },

  /** Write the manifest — always call together with list writes */
  setIndex(ids) {
    localStorage.setItem(this.MANIFEST_KEY, JSON.stringify(ids));
  },

  /** Read a single list by id */
  getList(listId) {
    try { return JSON.parse(localStorage.getItem('wishlist:' + listId)) || null; }
    catch { return null; }
  },

  /** Write a single list AND keep manifest consistent (two-write) */
  saveList(list) {
    localStorage.setItem('wishlist:' + list.listId, JSON.stringify(list));
    const ids = this.getIndex();
    if (!ids.includes(list.listId)) {
      ids.push(list.listId);
      this.setIndex(ids);
    }
    updateStorageStats();
  },

  /** Delete a list AND update manifest (two-write) */
  deleteList(listId) {
    localStorage.removeItem('wishlist:' + listId);
    const ids = this.getIndex().filter(id => id !== listId);
    this.setIndex(ids);
    updateStorageStats();
  },

  /** Get all lists in order */
  getAllLists() {
    return this.getIndex()
      .map(id => this.getList(id))
      .filter(Boolean);
  }
};

function updateStorageStats() {
  let total = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key.startsWith('wishlist:')) {
      total += (localStorage.getItem(key).length + key.length) * 2;
    }
  }
  const kb = (total / 1024).toFixed(2);
  const el = document.getElementById('storage-stats');
  if (el) el.textContent = `Storage used: ${kb} KB / 5000 KB (est. limit)`;
}

/* ══════════════════════════════════════════════════════
   UUID HELPER
   ══════════════════════════════════════════════════════ */
function uuid() {
  if (crypto && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

/* ══════════════════════════════════════════════════════
   STATE
   ══════════════════════════════════════════════════════ */
let state = {
  activeListId: null,     // which list "Add to Wishlist" quick-adds to
  activeCategory: 'All',  // filter
  searchQuery: '',        // search filter
  sortBy: 'default',      // sort order
  currentDetailListId: null,
  pendingProductId: null,  // product waiting in ATW modal
  atwFromPanel: false,     // was ATW triggered from panel?
};

/* ══════════════════════════════════════════════════════
   THEME TOGGLE
   ══════════════════════════════════════════════════════ */
function toggleTheme() {
  const html     = document.documentElement;
  const iconEl   = document.getElementById('theme-icon');
  const btnEl    = document.getElementById('theme-toggle-btn');
  const isDark   = html.getAttribute('data-theme') !== 'light';

  if (isDark) {
    html.setAttribute('data-theme', 'light');
    iconEl.textContent = '☀️';
    localStorage.setItem('swym-theme', 'light');
  } else {
    html.removeAttribute('data-theme');
    iconEl.textContent = '🌙';
    localStorage.setItem('swym-theme', 'dark');
  }

  // Spin animation
  btnEl.classList.remove('spin');
  void btnEl.offsetWidth;
  btnEl.classList.add('spin');
}

function applyStoredTheme() {
  const saved  = localStorage.getItem('swym-theme');
  const iconEl = document.getElementById('theme-icon');
  if (saved === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
    if (iconEl) iconEl.textContent = '☀️';
  }
}

/* ══════════════════════════════════════════════════════
   INIT
   ══════════════════════════════════════════════════════ */
function init() {
  // If no lists exist, create a default one
  if (LS.getAllLists().length === 0) {
    createList('My Wishlist', /* silent */ true);
  }

  const ids = LS.getIndex();
  state.activeListId = ids[0] || null;

  renderCategoryFilters();
  renderProducts();
  renderPanelListSelector();
  renderPanelItems();
  updateHeaderCounts();
  updateStorageStats();
}

/* ══════════════════════════════════════════════════════
   VIEW ROUTING
   ══════════════════════════════════════════════════════ */
function showView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));

  const view = document.getElementById('view-' + viewName);
  const btn  = document.getElementById('nav-' + viewName);
  if (view) view.classList.add('active');
  if (btn)  btn.classList.add('active');

  if (viewName === 'lists') renderListsView();
}

/* ══════════════════════════════════════════════════════
   CATEGORY FILTERS
   ══════════════════════════════════════════════════════ */
function renderCategoryFilters() {
  const categories = ['All', ...new Set(PRODUCTS.map(p => p.category))];
  const container = document.getElementById('category-filters');
  container.innerHTML = categories.map(cat => `
    <button class="filter-pill ${cat === state.activeCategory ? 'active' : ''}"
            onclick="filterCategory('${cat}')">${cat}</button>
  `).join('');
}

function filterCategory(cat) {
  state.activeCategory = cat;
  renderCategoryFilters();
  renderProducts();
}

function onSearchInput() {
  state.searchQuery = document.getElementById('product-search').value.toLowerCase();
  renderProducts();
}

function onSortChange() {
  state.sortBy = document.getElementById('product-sort').value;
  renderProducts();
}

/* ══════════════════════════════════════════════════════
   PRODUCT GRID
   ══════════════════════════════════════════════════════ */
function renderProducts() {
  const grid = document.getElementById('products-grid');
  const allLists = LS.getAllLists();

  let filtered = state.activeCategory === 'All'
    ? [...PRODUCTS]
    : PRODUCTS.filter(p => p.category === state.activeCategory);

  if (state.searchQuery) {
    filtered = filtered.filter(p => p.name.toLowerCase().includes(state.searchQuery));
  }

  if (state.sortBy === 'price-asc') {
    filtered.sort((a, b) => a.price - b.price);
  } else if (state.sortBy === 'price-desc') {
    filtered.sort((a, b) => b.price - a.price);
  } else if (state.sortBy === 'name-asc') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  }

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="list-empty-state" style="grid-column: 1 / -1;">No products found matching your criteria.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((p, i) => {
    const isWishlisted = allLists.some(l => l.items.some(item => item.productId === p.productId));
    return `
    <article class="product-card fade-in" style="animation-delay:${i * 40}ms" id="card-${p.productId}">
      <div class="card-image-wrap">
        <img class="card-image" src="${p.imageUrl}" alt="${p.name}" loading="lazy" />
        <span class="card-category-badge">${p.category}</span>
        <button class="wishlist-quick-btn ${isWishlisted ? 'wishlisted' : ''}"
                onclick="handleQuickWishlist(event, '${p.productId}')"
                title="${isWishlisted ? 'In a wishlist' : 'Save to wishlist'}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="${isWishlisted ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
        </button>
      </div>
      <div class="card-body">
        <div class="card-name">${p.name}</div>
        <div class="card-price">${p.price.toFixed(2)}</div>
        <div class="card-actions">
          <button class="btn-add-wishlist ${isWishlisted ? 'in-list' : ''}"
                  onclick="handleAddToWishlist('${p.productId}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
            </svg>
            ${isWishlisted ? 'Wishlisted' : 'Add to Wishlist'}
          </button>
        </div>
      </div>
    </article>`;
  }).join('');
}

/* ══════════════════════════════════════════════════════
   WISHLIST PANEL
   ══════════════════════════════════════════════════════ */
function toggleWishlistPanel() {
  const panel   = document.getElementById('wishlist-panel');
  const overlay = document.getElementById('panel-overlay');
  const isOpen  = panel.classList.contains('open');
  if (isOpen) {
    closePanels();
  } else {
    panel.classList.add('open');
    overlay.classList.add('visible');
    renderPanelListSelector();
    renderPanelItems();
  }
}

function closePanels() {
  document.getElementById('wishlist-panel').classList.remove('open');
  document.getElementById('panel-overlay').classList.remove('visible');
}

function renderPanelListSelector() {
  const sel = document.getElementById('panel-list-select');
  const allLists = LS.getAllLists();

  if (allLists.length === 0) {
    sel.innerHTML = '<option value="">No lists yet</option>';
    return;
  }

  sel.innerHTML = allLists.map(l =>
    `<option value="${l.listId}" ${l.listId === state.activeListId ? 'selected' : ''}>${l.listName}</option>`
  ).join('');

  // sync state
  if (!allLists.find(l => l.listId === state.activeListId)) {
    state.activeListId = allLists[0].listId;
    sel.value = state.activeListId;
  }
}

function onActiveListChange() {
  const sel = document.getElementById('panel-list-select');
  state.activeListId = sel.value;
  renderPanelItems();
}

function renderPanelItems() {
  const container = document.getElementById('panel-items-list');
  const countEl   = document.getElementById('panel-item-count');

  const list = state.activeListId ? LS.getList(state.activeListId) : null;
  const items = list ? list.items : [];
  countEl.textContent = items.length + ' item' + (items.length !== 1 ? 's' : '');

  if (items.length === 0) {
    container.innerHTML = `
      <div class="panel-empty">
        <span class="panel-empty-icon">🛍️</span>
        This list is empty. Browse products and add some!
      </div>`;
    return;
  }

  container.innerHTML = items.map(item => {
    const prod = PRODUCTS.find(p => p.productId === item.productId);
    if (!prod) return '';
    return `
    <div class="panel-item">
      <img class="panel-item-img" src="${prod.imageUrl}" alt="${prod.name}" />
      <div class="panel-item-info">
        <div class="panel-item-name">${prod.name}</div>
        <div class="panel-item-price">$${prod.price.toFixed(2)}</div>
        ${item.notes ? `<div class="panel-item-notes">${escHtml(item.notes)}</div>` : ''}
      </div>
      <button class="btn-icon" onclick="removeFromList('${state.activeListId}', '${item.productId}')" title="Remove">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </div>`;
  }).join('');
}

/* ══════════════════════════════════════════════════════
   ADD TO WISHLIST FLOW
   ══════════════════════════════════════════════════════ */
function handleAddToWishlist(productId) {
  const allLists = LS.getAllLists();
  if (allLists.length === 0) {
    // No list exists — create default and then open modal
    createList('My Wishlist', true);
  }
  openAddToWishlistModal(productId);
}

function handleQuickWishlist(evt, productId) {
  evt.stopPropagation();
  handleAddToWishlist(productId);
}

function openAddToWishlistModal(productId) {
  state.pendingProductId = productId;
  const prod = PRODUCTS.find(p => p.productId === productId);

  // Populate product preview
  document.getElementById('atw-product-preview').innerHTML = `
    <img class="product-preview-img" src="${prod.imageUrl}" alt="${prod.name}" />
    <div>
      <div class="product-preview-name">${prod.name}</div>
      <div class="product-preview-price">$${prod.price.toFixed(2)}</div>
    </div>`;

  // Populate list selector
  populateATWListSelect();

  // Clear notes
  document.getElementById('atw-notes-input').value = '';

  // Show
  document.getElementById('add-to-wishlist-modal-overlay').classList.add('open');
}

function populateATWListSelect() {
  const sel = document.getElementById('atw-list-select');
  const allLists = LS.getAllLists();
  sel.innerHTML = allLists.map(l =>
    `<option value="${l.listId}" ${l.listId === state.activeListId ? 'selected' : ''}>${l.listName}</option>`
  ).join('');
}

function closeAddToWishlistModal() {
  document.getElementById('add-to-wishlist-modal-overlay').classList.remove('open');
  state.pendingProductId = null;
}

function openCreateListFromATW() {
  // Close ATW modal temporarily, open create modal, then re-open ATW
  closeAddToWishlistModal();
  state.atwFromPanel = true;
  openCreateListModal();
}

function confirmAddToWishlist() {
  const listId = document.getElementById('atw-list-select').value;
  const notes  = document.getElementById('atw-notes-input').value.trim();
  const productId = state.pendingProductId;

  if (!listId || !productId) return;

  const list = LS.getList(listId);
  if (!list) return;

  // Check if already in this list
  const existing = list.items.find(i => i.productId === productId);
  if (existing) {
    showToast('Already in this list!');
    closeAddToWishlistModal();
    return;
  }

  list.items.push({
    productId,
    addedAt: Date.now(),
    notes
  });

  LS.saveList(list);
  state.activeListId = listId;

  closeAddToWishlistModal();
  renderProducts();
  renderPanelListSelector();
  renderPanelItems();
  updateHeaderCounts();

  const prod = PRODUCTS.find(p => p.productId === productId);
  showToast(`"${prod.name}" added to "${list.listName}"`);

  // Animate counter
  animateCount();
}

function removeFromList(listId, productId) {
  const list = LS.getList(listId);
  if (!list) return;
  list.items = list.items.filter(i => i.productId !== productId);
  LS.saveList(list);

  renderPanelItems();
  renderProducts();
  updateHeaderCounts();

  // If detail panel is open for this list, refresh it
  if (state.currentDetailListId === listId) renderDetailItems(listId);
  if (document.getElementById('view-lists').classList.contains('active')) renderListsView();
}

/* ══════════════════════════════════════════════════════
   CREATE LIST
   ══════════════════════════════════════════════════════ */
function openCreateListModal() {
  document.getElementById('new-list-name-input').value = '';
  document.getElementById('create-list-modal-overlay').classList.add('open');
  setTimeout(() => document.getElementById('new-list-name-input').focus(), 80);
}

function closeCreateListModal() {
  document.getElementById('create-list-modal-overlay').classList.remove('open');
}

function confirmCreateList() {
  const name = document.getElementById('new-list-name-input').value.trim();
  if (!name) {
    document.getElementById('new-list-name-input').focus();
    return;
  }
  const newList = createList(name);
  closeCreateListModal();

  // If ATW was pending, re-open it
  if (state.atwFromPanel && state.pendingProductId) {
    state.atwFromPanel = false;
    state.activeListId = newList.listId;
    openAddToWishlistModal(state.pendingProductId);
  }

  if (document.getElementById('view-lists').classList.contains('active')) renderListsView();
  renderPanelListSelector();
  updateHeaderCounts();
  showToast(`List "${name}" created!`);
}

/** Core create — returns the new list object */
function createList(name, silent) {
  const list = {
    listId: uuid(),
    listName: name,
    createdAt: Date.now(),
    items: []
  };
  LS.saveList(list); // also updates manifest
  if (!state.activeListId) state.activeListId = list.listId;
  return list;
}

/* ══════════════════════════════════════════════════════
   LISTS VIEW
   ══════════════════════════════════════════════════════ */
function renderListsView() {
  const grid = document.getElementById('lists-grid');
  const allLists = LS.getAllLists();

  updateHeaderCounts();

  if (allLists.length === 0) {
    grid.innerHTML = `
      <div class="list-empty-state">
        <span class="list-empty-icon">💝</span>
        <div class="list-empty-title">No wishlists yet</div>
        <div class="list-empty-text">Create your first list to start saving products.</div>
        <button class="btn btn-primary" onclick="openCreateListModal()">Create Your First List</button>
      </div>`;
    resetMergeUI();
    return;
  }

  grid.innerHTML = allLists.map((l, i) => {
    const dateStr = new Date(l.createdAt).toLocaleDateString(undefined, { year:'numeric', month:'short', day:'numeric' });
    const listTotal = l.items.reduce((sum, item) => {
      const p = PRODUCTS.find(prod => prod.productId === item.productId);
      return sum + (p ? p.price : 0);
    }, 0);
    return `
    <div class="list-card fade-in" style="animation-delay:${i * 50}ms" id="list-card-${l.listId}" onclick="openListDetail('${l.listId}')">
      <input type="checkbox" class="list-card-checkbox" id="check-${l.listId}"
             onclick="event.stopPropagation(); handleMergeCheck(event, '${l.listId}')" />
      <div class="list-card-icon">🗒️</div>
      <div class="list-card-name">${escHtml(l.listName)}</div>
      <div class="list-card-meta">Created ${dateStr}</div>
      <div class="list-card-count">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
        ${l.items.length} item${l.items.length !== 1 ? 's' : ''} &bull; $${listTotal.toFixed(2)}
      </div>
    </div>`;
  }).join('');

  resetMergeUI();
}

/* ══════════════════════════════════════════════════════
   LIST DETAIL
   ══════════════════════════════════════════════════════ */
function openListDetail(listId) {
  state.currentDetailListId = listId;
  const list = LS.getList(listId);
  if (!list) return;

  const listTotal = list.items.reduce((sum, item) => {
    const p = PRODUCTS.find(prod => prod.productId === item.productId);
    return sum + (p ? p.price : 0);
  }, 0);

  document.getElementById('detail-list-name').textContent = list.listName;
  document.getElementById('detail-list-meta').textContent =
    `${list.items.length} item${list.items.length !== 1 ? 's' : ''} · $${listTotal.toFixed(2)} · Created ${new Date(list.createdAt).toLocaleDateString()}`;

  renderDetailItems(listId);
  document.getElementById('list-detail-overlay').classList.add('open');
}

function renderDetailItems(listId) {
  const list = LS.getList(listId);
  if (!list) return;
  const container = document.getElementById('detail-items-list');

  if (list.items.length === 0) {
    container.innerHTML = '<div class="detail-empty">No items in this list yet.</div>';
    return;
  }

  container.innerHTML = list.items.map(item => {
    const prod = PRODUCTS.find(p => p.productId === item.productId);
    if (!prod) return '';
    const dateStr = new Date(item.addedAt).toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' });
    return `
    <div class="detail-item">
      <img class="detail-item-img" src="${prod.imageUrl}" alt="${prod.name}" />
      <div class="detail-item-info">
        <div class="detail-item-name">${prod.name}</div>
        <div class="detail-item-price">$${prod.price.toFixed(2)}</div>
        ${item.notes ? `<div class="detail-item-notes">"${escHtml(item.notes)}"</div>` : ''}
        <div class="detail-item-date">Added ${dateStr}</div>
      </div>
      <button class="detail-item-remove" onclick="removeFromList('${listId}', '${item.productId}')" title="Remove">✕</button>
    </div>`;
  }).join('');
}

function closeListDetail() {
  document.getElementById('list-detail-overlay').classList.remove('open');
  state.currentDetailListId = null;
}

function renameCurrentList() {
  const listId = state.currentDetailListId;
  if (!listId) return;
  const list = LS.getList(listId);
  const newName = prompt('Enter new name for wishlist:', list.listName);
  if (newName && newName.trim() !== '' && newName !== list.listName) {
    list.listName = newName.trim();
    LS.saveList(list);
    document.getElementById('detail-list-name').textContent = list.listName;
    renderListsView();
    renderPanelListSelector();
    showToast(`List renamed to "${list.listName}"`);
  }
}

function deleteCurrentDetailList() {
  const listId = state.currentDetailListId;
  if (!listId) return;
  const list = LS.getList(listId);
  if (!confirm(`Delete "${list ? list.listName : 'this list'}"? This cannot be undone.`)) return;

  LS.deleteList(listId);

  // Reassign active list if needed
  if (state.activeListId === listId) {
    const remaining = LS.getIndex();
    state.activeListId = remaining[0] || null;
  }

  closeListDetail();
  renderListsView();
  renderPanelListSelector();
  renderPanelItems();
  renderProducts();
  updateHeaderCounts();
  showToast('List deleted.');
}

function exportListAsJSON() {
  const listId = state.currentDetailListId;
  if (!listId) return;
  const list = LS.getList(listId);
  if (!list) return;

  const dataStr = JSON.stringify(list, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `${list.listName.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_export.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  showToast('List exported as JSON');
}

/* ══════════════════════════════════════════════════════
   MERGE — Phase 4
   ══════════════════════════════════════════════════════ */
let mergeSelected = [];   // up to 2 listIds

function handleMergeCheck(evt, listId) {
  const checked = evt.target.checked;
  const card = document.getElementById('list-card-' + listId);

  if (checked) {
    if (mergeSelected.length >= 2) {
      // Deselect the previously added one if a 3rd is attempted
      evt.target.checked = false;
      showToast('Select only 2 lists to merge.');
      return;
    }
    mergeSelected.push(listId);
    card.classList.add('selected');
  } else {
    mergeSelected = mergeSelected.filter(id => id !== listId);
    card.classList.remove('selected');
  }

  updateMergeUI();
}

function updateMergeUI() {
  const btn = document.getElementById('merge-btn');
  const label = document.getElementById('merge-selection-label');
  const count = mergeSelected.length;

  if (count === 0) {
    label.textContent = 'Select exactly 2 lists to merge';
    btn.disabled = true;
  } else if (count === 1) {
    label.textContent = '1 list selected — select 1 more';
    btn.disabled = true;
  } else if (count === 2) {
    const lists = mergeSelected.map(id => LS.getList(id)).filter(Boolean);
    const names = lists.map(l => `"${l.listName}"`).join(' + ');
    label.textContent = `Ready to merge: ${names}`;
    btn.disabled = false;
  }
}

function resetMergeUI() {
  mergeSelected = [];
  document.querySelectorAll('.list-card-checkbox').forEach(cb => { cb.checked = false; });
  document.querySelectorAll('.list-card').forEach(c => c.classList.remove('selected'));
  const btn = document.getElementById('merge-btn');
  if (btn) btn.disabled = true;
  const label = document.getElementById('merge-selection-label');
  if (label) label.textContent = 'Select exactly 2 lists to merge';
}

/**
 * MERGE LOGIC (Phase 4 spec):
 * - Keyed on productId — no duplicates in result
 * - Conflict: keep earlier addedAt, concatenate non-empty notes with "; "
 * - Produces a NEW third list, does NOT mutate source lists
 */
function executeMerge() {
  if (mergeSelected.length !== 2) return;

  const [idA, idB] = mergeSelected;
  const listA = LS.getList(idA);
  const listB = LS.getList(idB);
  if (!listA || !listB) { showToast('Could not load lists.'); return; }

  // Build result items map keyed by productId
  const resultMap = {};

  listA.items.forEach(item => {
    resultMap[item.productId] = { ...item };
  });

  listB.items.forEach(item => {
    if (resultMap[item.productId]) {
      // Conflict: apply resolution rules
      const existing = resultMap[item.productId];

      // Earlier addedAt wins
      const earlierAt = Math.min(existing.addedAt, item.addedAt);

      // Concatenate notes if both non-empty
      let mergedNotes = '';
      const notesA = (existing.notes || '').trim();
      const notesB = (item.notes || '').trim();
      if (notesA && notesB) {
        mergedNotes = notesA + '; ' + notesB;
      } else {
        mergedNotes = notesA || notesB;
      }

      resultMap[item.productId] = {
        productId: item.productId,
        addedAt: earlierAt,
        notes: mergedNotes
      };
    } else {
      // No conflict — just include the item
      resultMap[item.productId] = { ...item };
    }
  });

  const mergedItems = Object.values(resultMap);

  const mergedList = {
    listId: uuid(),
    listName: 'Merged: ' + listA.listName + ' + ' + listB.listName,
    createdAt: Date.now(),
    items: mergedItems
  };

  LS.saveList(mergedList);

  renderListsView();
  renderPanelListSelector();
  updateHeaderCounts();
  showToast(`Merged into "${mergedList.listName}" (${mergedItems.length} unique items).`);
  fireConfetti();
}

/* ══════════════════════════════════════════════════════
   HEADER COUNTS
   ══════════════════════════════════════════════════════ */
function updateHeaderCounts() {
  const allLists = LS.getAllLists();

  // Badge on "My Lists" nav
  const listCount = allLists.length;
  const badge = document.getElementById('lists-badge');
  badge.textContent = listCount;
  badge.style.display = listCount > 0 ? '' : 'none';

  // Heart icon counter — total items across all lists (unique products in active list)
  const activeList = state.activeListId ? LS.getList(state.activeListId) : null;
  const itemCount  = activeList ? activeList.items.length : 0;
  document.getElementById('wishlist-count').textContent = itemCount;
}

function animateCount() {
  const el = document.getElementById('wishlist-count');
  el.classList.remove('pop');
  void el.offsetWidth; // reflow
  el.classList.add('pop');
}

/* ══════════════════════════════════════════════════════
   TOAST
   ══════════════════════════════════════════════════════ */
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

/* ══════════════════════════════════════════════════════
   XSS HELPER
   ══════════════════════════════════════════════════════ */
function escHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

/* ══════════════════════════════════════════════════════
   CONFETTI ANIMATION
   ══════════════════════════════════════════════════════ */
function fireConfetti() {
  const colors = ['#6d28d9', '#ec4899', '#22c55e', '#3b82f6', '#f59e0b'];
  const numConfetti = 50;
  for (let i = 0; i < numConfetti; i++) {
    const confetti = document.createElement('div');
    confetti.style.position = 'fixed';
    confetti.style.top = '50%';
    confetti.style.left = '50%';
    confetti.style.width = '10px';
    confetti.style.height = '10px';
    confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    confetti.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    confetti.style.zIndex = '9999';
    confetti.style.pointerEvents = 'none';

    const angle = Math.random() * Math.PI * 2;
    const velocity = 50 + Math.random() * 150;
    const vx = Math.cos(angle) * velocity;
    const vy = Math.sin(angle) * velocity - 100;

    document.body.appendChild(confetti);

    let opacity = 1;
    let x = 0, y = 0;
    let start = performance.now();

    function animate(time) {
      let dt = (time - start) / 1000;
      x = vx * dt;
      y = vy * dt + 500 * dt * dt; // gravity
      opacity -= dt * 0.5;

      confetti.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${dt * 360}deg)`;
      confetti.style.opacity = opacity;

      if (opacity > 0) {
        requestAnimationFrame(animate);
      } else {
        confetti.remove();
      }
    }
    requestAnimationFrame(animate);
  }
}

/* ══════════════════════════════════════════════════════
   KEYBOARD ACCESSIBILITY
   ══════════════════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeAddToWishlistModal();
    closeCreateListModal();
    closeListDetail();
    closePanels();
  }
  if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') {
    e.preventDefault();
    const searchInput = document.getElementById('product-search');
    if (searchInput) {
      showView('storefront');
      searchInput.focus();
      searchInput.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
  }
});

/* ══════════════════════════════════════════════════════
   BOOTSTRAP
   ══════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  applyStoredTheme();
  init();
});
