/* ═══════════════════════════════════════════════════
   LUXE BOUTIQUE — app.js
   Full e-commerce logic: products, cart, likes, filters
   ═══════════════════════════════════════════════════ */

'use strict';

const app = (() => {

  /* ── State ─────────────────────────────────────── */
  const state = {
    allProducts:     [],
    filtered:        [],
    cart:            [],
    liked:           new Set(),
    filters: {
      category: 'all',
      maxPrice: 2000,
      minPrice: 0,
      rating:   0,
      color:    'all',
      search:   '',
    },
    sort:            'default',
    page:            1,
    perPage:         12,
    view:            'grid',   // 'grid' | 'list'
    heroInterval:    null,
    currentSlide:    0,
    initialized:     false,
  };

  /* ── DOM refs ───────────────────────────────────── */
  const $ = id => document.getElementById(id);
  const el = {
    productGrid:    $('productGrid'),
    loadingState:   $('loadingState'),
    errorState:     $('errorState'),
    noResults:      $('noResults'),
    productCount:   $('productCount'),
    pagination:     $('pagination'),
    cartDrawer:     $('cartDrawer'),
    cartBody:       $('cartBody'),
    cartItems:      $('cartItems'),
    cartEmpty:      $('cartEmpty'),
    cartFooter:     $('cartFooter'),
    cartCount:      $('cartCount'),
    cartItemCount:  $('cartItemCount'),
    cartSubtotal:   $('cartSubtotal'),
    wishlistCount:  $('wishlistCount'),
    searchInput:    $('searchInput'),
    searchBar:      $('searchBar'),
    categoryFilters:$('categoryFilters'),
    categoriesGrid: $('categoriesGrid'),
    sortSelect:     $('sortSelect'),
    priceRange:     $('priceRange'),
    priceMin:       $('priceMin'),
    priceMax:       $('priceMax'),
    priceRangeLabel:$('priceRangeLabel'),
    activeFilters:  $('activeFilters'),
    overlay:        $('overlay'),
    sidebar:        $('sidebar'),
    toast:          $('toast'),
    heroSlides:     $('heroSlides'),
    heroDots:       $('heroDots'),
  };

  /* ── Category icons map ─────────────────────────── */
  const categoryIcons = {
    smartphones: '📱', laptops: '💻', fragrances: '🌸',
    skincare: '✨', groceries: '🛒', 'home-decoration': '🏡',
    furniture: '🛋', tops: '👕', 'womens-dresses': '👗',
    'womens-shoes': '👠', 'mens-shirts': '👔', 'mens-shoes': '👞',
    'mens-watches': '⌚', 'womens-watches': '💎', 'womens-bags': '👜',
    'womens-jewellery': '💍', sunglasses: '🕶', automotive: '🚗',
    motorcycle: '🏍', lighting: '💡',
  };

  /* ── Utils ──────────────────────────────────────── */
  function formatPrice(n) { return '$' + Number(n).toFixed(2); }

  function starsHTML(rating) {
    const full = Math.floor(rating);
    const half = rating % 1 >= 0.5 ? 1 : 0;
    const empty = 5 - full - half;
    return (
      '★'.repeat(full) +
      (half ? '½' : '') +
      '☆'.repeat(empty)
    );
  }

  function buildStarEl(rating) {
    const full = Math.floor(rating);
    const empty = 5 - full;
    let html = '<div class="stars">';
    for (let i = 0; i < full; i++)  html += '<span class="star">★</span>';
    for (let i = 0; i < empty; i++) html += '<span class="star empty">☆</span>';
    html += '</div>';
    return html;
  }

  function showToast(msg, duration = 2500) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    setTimeout(() => el.toast.classList.remove('show'), duration);
  }

  function debounce(fn, ms) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  function persist() {
    localStorage.setItem('luxe_cart',  JSON.stringify(state.cart));
    localStorage.setItem('luxe_liked', JSON.stringify([...state.liked]));
  }

  function hydrate() {
    try { state.cart = JSON.parse(localStorage.getItem('luxe_cart'))  || []; } catch { state.cart = []; }
    try { state.liked = new Set(JSON.parse(localStorage.getItem('luxe_liked')) || []); } catch { state.liked = new Set(); }
  }

  /* ── Fetch products ─────────────────────────────── */
  async function fetchProducts() {
    try {
      showLoading(true);
      // Fetch 60 products from dummyjson
      const [res1, res2] = await Promise.all([
        fetch('https://dummyjson.com/products?limit=30&skip=0'),
        fetch('https://dummyjson.com/products?limit=30&skip=30'),
      ]);
      if (!res1.ok || !res2.ok) throw new Error('Network response error');
      const [data1, data2] = await Promise.all([res1.json(), res2.json()]);
      state.allProducts = [...data1.products, ...data2.products];
      showLoading(false);
      return true;
    } catch (err) {
      console.error('Product fetch failed:', err);
      showLoading(false);
      showError(true);
      return false;
    }
  }

  function showLoading(on) {
    el.loadingState.style.display = on ? 'flex' : 'none';
    el.productGrid.style.display   = on ? 'none'  : 'grid';
  }
  function showError(on) {
    el.errorState.classList.toggle('hidden', !on);
    el.productGrid.style.display = on ? 'none' : 'grid';
  }

  /* ── Filter & Sort ──────────────────────────────── */
  function applyFilters() {
    const { category, maxPrice, minPrice, rating, color, search } = state.filters;

    let result = state.allProducts.filter(p => {
      if (category !== 'all' && p.category !== category) return false;
      if (p.price > maxPrice || p.price < minPrice) return false;
      if (p.rating < rating) return false;
      if (search && !p.title.toLowerCase().includes(search.toLowerCase()) &&
          !p.description.toLowerCase().includes(search.toLowerCase()) &&
          !p.category.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });

    // Sort
    switch (state.sort) {
      case 'price-asc':  result.sort((a, b) => a.price - b.price); break;
      case 'price-desc': result.sort((a, b) => b.price - a.price); break;
      case 'rating':     result.sort((a, b) => b.rating - a.rating); break;
      case 'name':       result.sort((a, b) => a.title.localeCompare(b.title)); break;
    }

    state.filtered = result;
    state.page = 1;
    renderProducts();
    renderPagination();
    updateProductCount();
    updateActiveFilterTags();
  }

  /* ── Render products ────────────────────────────── */
  function renderProducts() {
    const start = (state.page - 1) * state.perPage;
    const page  = state.filtered.slice(start, start + state.perPage);

    el.noResults.classList.toggle('hidden', state.filtered.length > 0 || state.allProducts.length === 0);
    el.productGrid.style.display = state.filtered.length ? (state.view === 'grid' ? 'grid' : 'grid') : 'none';
    el.productGrid.className = 'product-grid' + (state.view === 'list' ? ' list-view' : '');

    el.productGrid.innerHTML = page.map(p => productCardHTML(p)).join('');

    // Animate cards in
    el.productGrid.querySelectorAll('.product-card').forEach((card, i) => {
      card.style.opacity = '0';
      card.style.transform = 'translateY(16px)';
      setTimeout(() => {
        card.style.transition = 'opacity .35s ease, transform .35s ease';
        card.style.opacity = '1';
        card.style.transform = 'translateY(0)';
      }, i * 40);
    });

    bindCardEvents();
  }

  function productCardHTML(p) {
    const liked = state.liked.has(p.id);
    const discountPct = p.discountPercentage ? Math.round(p.discountPercentage) : 0;
    const oldPrice = discountPct ? formatPrice(p.price / (1 - discountPct / 100)) : null;
    const isNew = p.id <= 10;
    const cartItem = state.cart.find(c => c.id === p.id);
    const inCart = !!cartItem;

    let badges = '';
    if (discountPct >= 10) badges += `<span class="badge badge--sale">-${discountPct}%</span>`;
    if (isNew) badges += `<span class="badge badge--new">NEW</span>`;
    if (p.rating >= 4.7) badges += `<span class="badge badge--hot">TOP</span>`;

    return `
    <article class="product-card" data-id="${p.id}" data-category="${p.category}">
      <div class="product-card__img-wrap">
        <img
          class="product-card__img"
          src="${p.thumbnail}"
          alt="${p.title}"
          loading="lazy"
          onerror="this.src='https://via.placeholder.com/300x300?text=Product'"
        />
        <div class="product-card__badges">${badges}</div>
        <button
          class="product-card__like${liked ? ' active' : ''}"
          data-id="${p.id}"
          aria-label="${liked ? 'Remove from wishlist' : 'Add to wishlist'}"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="${liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
          </svg>
        </button>
      </div>
      <div class="product-card__body">
        <span class="product-card__category">${p.category.replace(/-/g, ' ')}</span>
        <h3 class="product-card__title" title="${p.title}">${p.title}</h3>
        <div class="product-card__rating">
          ${buildStarEl(p.rating)}
          <span class="product-card__rating-count">(${p.stock})</span>
        </div>
        <div class="product-card__price">
          <span class="product-card__price-current">${formatPrice(p.price)}</span>
          ${oldPrice ? `<span class="product-card__price-old">${oldPrice}</span>` : ''}
          ${discountPct ? `<span class="product-card__price-save">Save ${discountPct}%</span>` : ''}
        </div>
        <button class="product-card__add${inCart ? ' added' : ''}" data-id="${p.id}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/>
            <path d="M16 10a4 4 0 0 1-8 0"/>
          </svg>
          ${inCart ? `In Cart (${cartItem.qty})` : 'Add to Cart'}
        </button>
      </div>
    </article>`;
  }

  function bindCardEvents() {
    // Like buttons
    el.productGrid.querySelectorAll('.product-card__like').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = Number(btn.dataset.id);
        toggleLike(id, btn);
      });
    });

    // Add to cart buttons
    el.productGrid.querySelectorAll('.product-card__add').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = Number(btn.dataset.id);
        addToCart(id, btn);
      });
    });
  }

  /* ── Like feature ───────────────────────────────── */
  function toggleLike(id, btn) {
    if (state.liked.has(id)) {
      state.liked.delete(id);
      btn.classList.remove('active');
      btn.setAttribute('aria-label', 'Add to wishlist');
      btn.querySelector('svg').setAttribute('fill', 'none');
      showToast('Removed from wishlist');
    } else {
      state.liked.add(id);
      btn.classList.add('active');
      btn.setAttribute('aria-label', 'Remove from wishlist');
      btn.querySelector('svg').setAttribute('fill', 'currentColor');
      showToast('❤ Added to wishlist');
    }
    updateWishlistCount();
    persist();
  }

  function updateWishlistCount() {
    el.wishlistCount.textContent = state.liked.size;
    el.wishlistCount.style.display = state.liked.size ? 'flex' : 'none';
  }

  /* ── Cart ───────────────────────────────────────── */
  function addToCart(id, btn) {
    const product = state.allProducts.find(p => p.id === id);
    if (!product) return;

    const existing = state.cart.find(c => c.id === id);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({
        id:        product.id,
        title:     product.title,
        price:     product.price,
        thumbnail: product.thumbnail,
        qty:       1,
      });
    }

    persist();
    updateCartUI();
    updateCartCount();

    // Button feedback
    if (btn) {
      btn.classList.add('added');
      const cartItem = state.cart.find(c => c.id === id);
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg> In Cart (${cartItem.qty})`;
    }

    showToast(`🛍 ${product.title.slice(0, 30)}… added to cart`);
    animateCartBtn();
  }

  function removeFromCart(id) {
    state.cart = state.cart.filter(c => c.id !== id);
    persist();
    updateCartUI();
    updateCartCount();
    refreshAddButtons(id);
  }

  function updateCartQty(id, delta) {
    const item = state.cart.find(c => c.id === id);
    if (!item) return;
    item.qty += delta;
    if (item.qty <= 0) { removeFromCart(id); return; }
    persist();
    updateCartUI();
    updateCartCount();
    refreshAddButtons(id);
  }

  function refreshAddButtons(id) {
    const btn = el.productGrid.querySelector(`.product-card__add[data-id="${id}"]`);
    if (!btn) return;
    const item = state.cart.find(c => c.id === id);
    if (item) {
      btn.classList.add('added');
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg> In Cart (${item.qty})`;
    } else {
      btn.classList.remove('added');
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg> Add to Cart`;
    }
  }

  function updateCartUI() {
    const isEmpty = state.cart.length === 0;
    el.cartEmpty.style.display  = isEmpty ? 'flex' : 'none';
    el.cartItems.style.display  = isEmpty ? 'none'  : 'flex';
    el.cartItems.style.flexDirection = 'column';
    el.cartItems.style.gap = '12px';
    el.cartFooter.style.display = isEmpty ? 'none' : 'flex';
    el.cartItemCount.textContent = `(${state.cart.reduce((s, c) => s + c.qty, 0)})`;

    el.cartItems.innerHTML = state.cart.map(item => `
      <div class="cart-item" data-id="${item.id}">
        <img class="cart-item__img" src="${item.thumbnail}" alt="${item.title}" onerror="this.src='https://via.placeholder.com/70x70?text=P'"/>
        <div class="cart-item__info">
          <div class="cart-item__title">${item.title}</div>
          <div class="cart-item__price">${formatPrice(item.price * item.qty)}</div>
          <div class="cart-item__controls">
            <button class="qty-btn" data-action="dec" data-id="${item.id}">−</button>
            <span class="qty-num">${item.qty}</span>
            <button class="qty-btn" data-action="inc" data-id="${item.id}">+</button>
            <button class="cart-item__remove" data-id="${item.id}">Remove</button>
          </div>
        </div>
      </div>
    `).join('');

    const total = state.cart.reduce((s, c) => s + c.price * c.qty, 0);
    el.cartSubtotal.textContent = formatPrice(total);

    // Bind cart item events
    el.cartItems.querySelectorAll('.qty-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.id);
        const delta = btn.dataset.action === 'inc' ? 1 : -1;
        updateCartQty(id, delta);
      });
    });
    el.cartItems.querySelectorAll('.cart-item__remove').forEach(btn => {
      btn.addEventListener('click', () => removeFromCart(Number(btn.dataset.id)));
    });
  }

  function updateCartCount() {
    const count = state.cart.reduce((s, c) => s + c.qty, 0);
    el.cartCount.textContent = count;
    el.cartCount.style.display = count ? 'flex' : 'none';
  }

  function animateCartBtn() {
    const btn = $('cartBtn');
    btn.style.transform = 'scale(1.2)';
    setTimeout(() => btn.style.transform = '', 200);
  }

  function openCart() {
    el.cartDrawer.classList.add('open');
    el.overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeCart() {
    el.cartDrawer.classList.remove('open');
    el.overlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  /* ── Categories ─────────────────────────────────── */
  function renderCategories() {
    const cats = [...new Set(state.allProducts.map(p => p.category))].sort();

    // Sidebar filters
    el.categoryFilters.innerHTML = `
      <div class="filter-item active" data-cat="all">
        <span>All Categories</span>
        <span class="filter-item__count">${state.allProducts.length}</span>
      </div>
      ${cats.map(cat => {
        const count = state.allProducts.filter(p => p.category === cat).length;
        return `<div class="filter-item" data-cat="${cat}">
          <span>${cat.replace(/-/g, ' ')}</span>
          <span class="filter-item__count">${count}</span>
        </div>`;
      }).join('')}
    `;

    el.categoryFilters.querySelectorAll('.filter-item').forEach(item => {
      item.addEventListener('click', () => {
        el.categoryFilters.querySelectorAll('.filter-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        state.filters.category = item.dataset.cat;
        applyFilters();
        updateCategoryChips();
      });
    });

    // Top category chips
    const topCats = cats.slice(0, 10);
    el.categoriesGrid.innerHTML = `
      <div class="category-chip${state.filters.category === 'all' ? ' active' : ''}" data-cat="all">
        <span class="category-chip__icon">🏪</span>All
      </div>
      ${topCats.map(cat => `
        <div class="category-chip${state.filters.category === cat ? ' active' : ''}" data-cat="${cat}">
          <span class="category-chip__icon">${categoryIcons[cat] || '🏷'}</span>
          ${cat.replace(/-/g, ' ')}
        </div>
      `).join('')}
    `;

    el.categoriesGrid.querySelectorAll('.category-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const cat = chip.dataset.cat;
        state.filters.category = cat;
        el.categoryFilters.querySelectorAll('.filter-item').forEach(i =>
          i.classList.toggle('active', i.dataset.cat === cat)
        );
        updateCategoryChips();
        applyFilters();
        // Scroll to shop
        $('shop').scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  function updateCategoryChips() {
    el.categoriesGrid.querySelectorAll('.category-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.cat === state.filters.category);
    });
  }

  /* ── Active filter tags ─────────────────────────── */
  function updateActiveFilterTags() {
    const tags = [];
    if (state.filters.category !== 'all')
      tags.push({ label: state.filters.category.replace(/-/g,' '), key: 'category', resetVal: 'all' });
    if (state.filters.maxPrice < 2000)
      tags.push({ label: `Max $${state.filters.maxPrice}`, key: 'maxPrice', resetVal: 2000 });
    if (state.filters.rating > 0)
      tags.push({ label: `${state.filters.rating}★+`, key: 'rating', resetVal: 0 });
    if (state.filters.search)
      tags.push({ label: `"${state.filters.search}"`, key: 'search', resetVal: '' });

    el.activeFilters.innerHTML = tags.map(t => `
      <span class="active-filter-tag">
        ${t.label}
        <button data-key="${t.key}" data-val="${t.resetVal}">✕</button>
      </span>
    `).join('');

    el.activeFilters.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key;
        const val = btn.dataset.val;
        state.filters[key] = key === 'maxPrice' || key === 'rating' ? Number(val) : val;
        if (key === 'maxPrice') { el.priceRange.value = val; el.priceMax.value = val; el.priceRangeLabel.textContent = `$${val}`; }
        if (key === 'rating') { document.querySelectorAll('.rating-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.rating) === Number(val))); }
        if (key === 'category') {
          el.categoryFilters.querySelectorAll('.filter-item').forEach(i => i.classList.toggle('active', i.dataset.cat === 'all'));
          updateCategoryChips();
        }
        if (key === 'search') el.searchInput.value = '';
        applyFilters();
      });
    });
  }

  function updateProductCount() {
    const total = state.filtered.length;
    const start = (state.page - 1) * state.perPage + 1;
    const end   = Math.min(state.page * state.perPage, total);
    el.productCount.textContent = total > 0
      ? `Showing ${start}–${end} of ${total} products`
      : 'No products found';
  }

  /* ── Pagination ─────────────────────────────────── */
  function renderPagination() {
    const total = Math.ceil(state.filtered.length / state.perPage);
    if (total <= 1) { el.pagination.innerHTML = ''; return; }

    let html = `<button class="page-btn" id="prevPage" ${state.page === 1 ? 'disabled' : ''}>← Prev</button>`;

    for (let i = 1; i <= total; i++) {
      if (i === 1 || i === total || (i >= state.page - 1 && i <= state.page + 1)) {
        html += `<button class="page-btn${i === state.page ? ' active' : ''}" data-page="${i}">${i}</button>`;
      } else if (i === state.page - 2 || i === state.page + 2) {
        html += `<span style="padding:0 4px;color:var(--text-light)">…</span>`;
      }
    }

    html += `<button class="page-btn" id="nextPage" ${state.page === total ? 'disabled' : ''}>Next →</button>`;
    el.pagination.innerHTML = html;

    el.pagination.querySelectorAll('[data-page]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.page = Number(btn.dataset.page);
        renderProducts();
        renderPagination();
        updateProductCount();
        $('shop').scrollIntoView({ behavior: 'smooth' });
      });
    });

    const prev = $('prevPage'), next = $('nextPage');
    if (prev) prev.addEventListener('click', () => changePage(-1));
    if (next) next.addEventListener('click', () => changePage(1));
  }

  function changePage(delta) {
    const total = Math.ceil(state.filtered.length / state.perPage);
    state.page = Math.max(1, Math.min(total, state.page + delta));
    renderProducts();
    renderPagination();
    updateProductCount();
    $('shop').scrollIntoView({ behavior: 'smooth' });
  }

  /* ── Hero slider ────────────────────────────────── */
  function initHero() {
    const slides = document.querySelectorAll('.hero__slide');
    const dots   = document.querySelectorAll('.hero__dot');

    function goTo(idx) {
      slides[state.currentSlide].classList.remove('active');
      dots[state.currentSlide].classList.remove('active');
      state.currentSlide = (idx + slides.length) % slides.length;
      slides[state.currentSlide].classList.add('active');
      dots[state.currentSlide].classList.add('active');
    }

    dots.forEach(dot => {
      dot.addEventListener('click', () => {
        clearInterval(state.heroInterval);
        goTo(Number(dot.dataset.slide));
        state.heroInterval = setInterval(() => goTo(state.currentSlide + 1), 5000);
      });
    });

    state.heroInterval = setInterval(() => goTo(state.currentSlide + 1), 5000);
  }

  /* ── Theme ──────────────────────────────────────── */
  function initTheme() {
    const saved = localStorage.getItem('luxe_theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);

    $('themeToggle').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('luxe_theme', next);
    });
  }

  /* ── Header scroll ──────────────────────────────── */
  function initHeaderScroll() {
    const header = $('header');
    window.addEventListener('scroll', () => {
      header.classList.toggle('scrolled', window.scrollY > 20);
    }, { passive: true });
  }

  /* ── Search ─────────────────────────────────────── */
  function initSearch() {
    $('searchToggle').addEventListener('click', () => {
      el.searchBar.classList.toggle('open');
      if (el.searchBar.classList.contains('open')) el.searchInput.focus();
    });
    $('searchClose').addEventListener('click', () => {
      el.searchBar.classList.remove('open');
      if (state.filters.search) {
        state.filters.search = '';
        el.searchInput.value = '';
        applyFilters();
      }
    });

    el.searchInput.addEventListener('input', debounce(() => {
      state.filters.search = el.searchInput.value.trim();
      applyFilters();
    }, 300));

    el.searchInput.addEventListener('keydown', e => {
      if (e.key === 'Escape') $('searchClose').click();
    });
  }

  /* ── Filters UI ─────────────────────────────────── */
  function initFilters() {
    // Price range slider
    el.priceRange.addEventListener('input', () => {
      const val = Number(el.priceRange.value);
      state.filters.maxPrice = val;
      el.priceMax.value = val;
      el.priceRangeLabel.textContent = `$${val}`;
      applyFilters();
    });

    el.priceMin.addEventListener('change', () => {
      state.filters.minPrice = Number(el.priceMin.value) || 0;
      applyFilters();
    });
    el.priceMax.addEventListener('change', () => {
      const val = Number(el.priceMax.value) || 2000;
      state.filters.maxPrice = val;
      el.priceRange.value = val;
      el.priceRangeLabel.textContent = `$${val}`;
      applyFilters();
    });

    // Rating filter
    document.querySelectorAll('.rating-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.rating-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.filters.rating = Number(btn.dataset.rating);
        applyFilters();
      });
    });

    // Sort
    el.sortSelect.addEventListener('change', () => {
      state.sort = el.sortSelect.value;
      applyFilters();
    });

    // Color swatches (visual only — decorative filter)
    document.querySelectorAll('.color-swatch').forEach(swatch => {
      swatch.addEventListener('click', () => {
        document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
        swatch.classList.add('active');
        state.filters.color = swatch.dataset.color;
        // Color doesn't filter in this dataset but toggles visually
        showToast(`Color filter: ${swatch.title}`);
      });
    });

    // Clear all filters
    $('clearFilters').addEventListener('click', resetFilters);

    // View toggle
    $('gridViewBtn').addEventListener('click', () => {
      state.view = 'grid';
      $('gridViewBtn').classList.add('active');
      $('listViewBtn').classList.remove('active');
      renderProducts();
    });
    $('listViewBtn').addEventListener('click', () => {
      state.view = 'list';
      $('listViewBtn').classList.add('active');
      $('gridViewBtn').classList.remove('active');
      renderProducts();
    });
  }

  function resetFilters() {
    state.filters = { category: 'all', maxPrice: 2000, minPrice: 0, rating: 0, color: 'all', search: '' };
    state.sort = 'default';
    el.searchInput.value = '';
    el.priceRange.value = 2000;
    el.priceMax.value = 2000;
    el.priceMin.value = 0;
    el.priceRangeLabel.textContent = '$2000';
    el.sortSelect.value = 'default';
    el.categoryFilters.querySelectorAll('.filter-item').forEach(i => i.classList.toggle('active', i.dataset.cat === 'all'));
    document.querySelectorAll('.rating-btn').forEach(b => b.classList.toggle('active', b.dataset.rating === '0'));
    document.querySelectorAll('.color-swatch').forEach(s => s.classList.toggle('active', s.dataset.color === 'all'));
    updateCategoryChips();
    applyFilters();
    showToast('All filters cleared');
  }

  /* ── Mobile sidebar ─────────────────────────────── */
  function initMobileSidebar() {
    $('filterFab').addEventListener('click', () => {
      el.sidebar.classList.add('open');
      el.overlay.classList.add('active');
      document.body.style.overflow = 'hidden';
    });
    $('sidebarClose').addEventListener('click', closeSidebar);
  }

  function closeSidebar() {
    el.sidebar.classList.remove('open');
    if (!el.cartDrawer.classList.contains('open')) {
      el.overlay.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

  /* ── Cart events ────────────────────────────────── */
  function initCartEvents() {
    $('cartBtn').addEventListener('click', openCart);
    $('cartClose').addEventListener('click', closeCart);
    el.overlay.addEventListener('click', () => {
      if (el.cartDrawer.classList.contains('open')) closeCart();
      else closeSidebar();
    });
  }

  /* ── Mobile hamburger ───────────────────────────── */
  function initHamburger() {
    const ham = $('hamburger');
    const nav = $('mainNav');
    ham.addEventListener('click', () => {
      nav.classList.toggle('mobile-open');
      document.body.style.overflow = nav.classList.contains('mobile-open') ? 'hidden' : '';
    });
    nav.addEventListener('click', e => {
      if (e.target.classList.contains('header__nav-link')) {
        nav.classList.remove('mobile-open');
        document.body.style.overflow = '';
      }
    });
  }

  /* ── Newsletter ─────────────────────────────────── */
  function initNewsletter() {
    $('newsletterForm').addEventListener('submit', e => {
      e.preventDefault();
      const email = e.target.querySelector('input').value;
      if (email) {
        e.target.querySelector('input').value = '';
        showToast(`🎉 Welcome! Check ${email} for your 20% off code.`, 3500);
      }
    });
  }

  /* ── Wishlist btn nav ───────────────────────────── */
  function initWishlistNav() {
    $('wishlistBtn').addEventListener('click', () => {
      if (state.liked.size === 0) { showToast('Your wishlist is empty. Like some products!'); return; }
      // Filter to liked
      const prev = state.filters.category;
      state.filtered = state.allProducts.filter(p => state.liked.has(p.id));
      state.page = 1;
      el.productCount.textContent = `${state.filtered.length} wishlist item${state.filtered.length !== 1 ? 's' : ''}`;
      renderProducts();
      renderPagination();
      $('shop').scrollIntoView({ behavior: 'smooth' });
      showToast(`❤ Showing ${state.liked.size} wishlist item${state.liked.size !== 1 ? 's' : ''}`);
    });
  }

  /* ── Init ───────────────────────────────────────── */
  async function init() {
    if (state.initialized) {
      showError(false);
      showLoading(true);
    }
    hydrate();
    initTheme();
    initHeaderScroll();
    initHero();
    initSearch();
    initCartEvents();
    initMobileSidebar();
    initHamburger();
    initNewsletter();
    initWishlistNav();

    const ok = await fetchProducts();
    if (!ok) return;

    state.initialized = true;
    renderCategories();
    initFilters();
    applyFilters();
    updateCartCount();
    updateWishlistCount();
    updateCartUI();
  }

  /* ── Public API ─────────────────────────────────── */
  return { init, resetFilters, closeCart };

})();

/* ── Boot ───────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => app.init());
