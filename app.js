/* =====================================================================
   寻味地图 · 开源众包美食饭馆收集站 —— 前端逻辑
   ---------------------------------------------------------------------
   【合规声明（修改本文件时请同步保留）】
   1. 第一期托管于 GitHub Pages，属开源公益展示。GitHub Pages 禁止商业
      广告和商业交易类网站，因此本站不挂任何广告、不放推广链接、不做
      在线交易，也不接入统计或第三方追踪脚本。
   2. 广告属于经营性互联网信息服务。未来若要投放广告，必须先将站点
      迁移到允许商业化的托管平台，并依法办理 ICP 经营许可证。
   3. 广告内容须经过审核，避免虚假违法广告；涉及个性化推荐的，须按照
      《个人信息保护法》告知用户并取得同意。
   4. 后期广告收入的目标仅用于覆盖服务器租赁费，不追求盈利。
   ---------------------------------------------------------------------
   说明：
   - 这是一个纯静态前端：只通过 fetch('data.json') 读取同目录数据，
     不向任何第三方发送数据，也不使用 Cookie、localStorage 或埋点。
   - 众包编辑流程：用户用页面里的表单生成一条 JSON，然后在 GitHub 上
     编辑 data.json 并提交 Pull Request，由维护者审核合并。
   - 代码按“能直接阅读、能直接修改”的目标编写，不使用构建工具和框架。
   ===================================================================== */
(function () {
  'use strict';

  /* ===================================================================
     一、配置与状态
     =================================================================== */

  /**
   * 可选：如果你的网站使用了自定义域名，或仓库不是「用户名.github.io」，
   * 页面将无法自动识别 GitHub 仓库。此时把下面的值改成 "owner/repo"
   *（例如 "zhangsan/xunwei-ditu"），页面上的 GitHub 按钮就会恢复可用。
   * 在 GitHub Pages 上使用 xxx.github.io/仓库名 的形式时，无需填写。
   */
  const REPO_OVERRIDE = '';

  /** data.json 没有写 branch 时使用的默认分支名 */
  const DEFAULT_BRANCH = 'main';

  /** 表单字段限制（与 HTML 的 maxlength、校验逻辑保持一致） */
  const LIMITS = {
    name: 40,
    address: 80,
    price: 20,
    description: 200,
    dishLength: 20,
    dishCount: 8,
    tagLength: 12,
    tagCount: 6
  };

  /** 表单错误展示与聚焦的字段顺序 */
  const FIELD_ORDER = [
    'bName', 'bProvince', 'bCity', 'bCategories', 'bAddress',
    'bPrice', 'bRating', 'bDishes', 'bTags', 'bDescription'
  ];

  const MUNICIPALITIES = new Set(['北京市', '天津市', '上海市', '重庆市']);

  const state = {
    data: null,
    repo: null,
    filters: {
      keyword: '',
      province: '',
      city: '',
      category: '',
      sort: 'default'
    },
    builder: {
      mode: 'create',
      editingId: null,
      original: null,
      provinceCode: '',
      cityId: '',
      categoryIds: [],
      result: null
    },
    lastFocus: null,
    searchTimer: null,
    toastTimer: null
  };

  /** 缓存页面元素 */
  const els = {};

  /* ===================================================================
     二、启动
     =================================================================== */

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    cacheElements();
    bindEvents();

    if (els.footerYear) {
      els.footerYear.textContent = String(new Date().getFullYear());
    }

    try {
      const data = await loadData();
      state.data = data;

      state.repo = detectRepo();
      applyRepoLinks();

      renderCategoryChips();
      populateProvinceFilter();
      syncFilterControls();

      renderHeroStats();
      renderSpotlight();
      renderPreface();
      renderMeta();
      renderResults();
    } catch (error) {
      console.error('[寻味地图] 初始化失败：', error);
      state.repo = detectRepo();
      applyRepoLinks();
      renderLoadError(error);
    }
  }

  function cacheElements() {
    const ids = [
      'statRestaurants', 'statCities', 'statCategories',
      'heroStamp', 'heroSpotlight', 'heroCardNote',
      'prefaceText',
      'searchForm', 'searchInput', 'searchClear', 'categoryChips',
      'provinceFilter', 'cityFilter', 'sortFilter', 'resetFilters',
      'resultsSummary', 'sampleHint', 'results', 'emptyState',
      'emptyIcon', 'emptyTitle', 'emptyText', 'emptyReset',
      'errorState', 'errorTitle', 'errorText', 'errorDetail',
      'ghHint', 'lastUpdated', 'footerYear',
      'builderDialog', 'builderKicker', 'builderTitle', 'builderNotice',
      'builderBody', 'builderForm', 'builderReset', 'builderSubmit',
      'bName', 'bProvince', 'bCity', 'bCategories', 'bAddress',
      'bPrice', 'bRating', 'bDishes', 'bTags', 'bDescription', 'bDescCount', 'bIsSample',
      'builderResult', 'resultTitle', 'resultMeta', 'resultCode',
      'copyJsonBtn', 'resultEditLink', 'resultGhHint', 'resultSteps',
      'toast'
    ];
    for (const id of ids) {
      els[id] = document.getElementById(id);
    }
    // 前言区块和标题的 id 分别是 preface、preface-title（与锚点、aria-labelledby 一致），单独缓存
    els.prefaceSection = document.getElementById('preface');
    els.prefaceTitle = document.getElementById('preface-title');
  }

  function bindEvents() {
    // 搜索与筛选
    els.searchForm.addEventListener('submit', handleSearchSubmit);
    els.searchInput.addEventListener('input', handleSearchInput);
    els.provinceFilter.addEventListener('change', handleProvinceFilterChange);
    els.cityFilter.addEventListener('change', handleCityFilterChange);
    els.sortFilter.addEventListener('change', handleSortChange);

    // 使用事件委托处理 data-action 按钮（包括之后动态生成的卡片按钮）
    document.addEventListener('click', handleDocumentClick);

    // 表单生成器
    els.builderForm.addEventListener('submit', handleBuilderSubmit);
    els.builderForm.addEventListener('input', handleBuilderInput);
    els.builderForm.addEventListener('change', handleBuilderChange);
    els.builderDialog.addEventListener('close', handleBuilderClose);
    els.builderDialog.addEventListener('click', handleBuilderBackdropClick);
  }

  /* ===================================================================
     三、读取与整理数据
     =================================================================== */

  async function loadData() {
    let response;
    try {
      // no-store：避免浏览器长期缓存旧版本 data.json，导致刚合并的修改看不到
      response = await fetch('data.json', { cache: 'no-store' });
    } catch (error) {
      throw new Error('无法读取 data.json。请确认它和 index.html 在同一个文件夹，并通过 https 网址访问。');
    }

    if (!response.ok) {
      throw new Error(`读取 data.json 失败（HTTP ${response.status}）。`);
    }

    let raw;
    try {
      raw = await response.json();
    } catch (error) {
      throw new Error('data.json 不是合法的 JSON。请检查是否有漏掉的逗号、引号或括号。');
    }

    return normalizeData(raw);
  }

  /**
   * 把 data.json 整理成页面需要的结构。
   * 这里对缺失字段做容错，并在浏览器控制台输出提示，方便维护者排查 PR。
   */
  function normalizeData(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new Error('data.json 的顶层必须是一个 JSON 对象。');
    }

    const warnings = [];

    // 分类
    const categoryById = new Map();
    const rawCategories = Array.isArray(raw.categories) ? raw.categories : [];
    for (const item of rawCategories) {
      if (!item || typeof item !== 'object') {
        warnings.push('已忽略一个格式不正确的分类。');
        continue;
      }
      const id = asString(item.id);
      const name = asString(item.name);
      if (!id || !name) {
        warnings.push('已忽略一个缺少 id 或 name 的分类。');
        continue;
      }
      if (categoryById.has(id)) {
        warnings.push(`已忽略重复的分类 id：${id}`);
        continue;
      }
      categoryById.set(id, {
        id,
        name,
        icon: asString(item.icon) || '🍽️',
        description: asString(item.description)
      });
    }
    const categories = Array.from(categoryById.values());
    if (!categories.length) {
      throw new Error('data.json 缺少可用的 categories 分类数据。');
    }

    // 地区（省份 → 城市）
    const regions = [];
    const regionCodes = new Set();
    const cityById = new Map();
    const rawRegions = Array.isArray(raw.regions) ? raw.regions : [];
    for (const region of rawRegions) {
      if (!region || typeof region !== 'object') {
        warnings.push('已忽略一个格式不正确的地区。');
        continue;
      }
      const code = asString(region.code);
      const name = asString(region.name);
      if (!code || !name) {
        warnings.push('已忽略一个缺少 code 或 name 的省份。');
        continue;
      }
      if (regionCodes.has(code)) {
        warnings.push(`已忽略重复的省份 code：${code}`);
        continue;
      }
      regionCodes.add(code);

      const cities = [];
      const rawCities = Array.isArray(region.cities) ? region.cities : [];
      for (const city of rawCities) {
        if (!city || typeof city !== 'object') {
          warnings.push(`「${name}」下有格式不正确的城市，已忽略。`);
          continue;
        }
        const id = asString(city.id);
        const cityName = asString(city.name);
        if (!id || !cityName) {
          warnings.push(`「${name}」下有缺少 id 或 name 的城市，已忽略。`);
          continue;
        }
        if (cityById.has(id)) {
          warnings.push(`已忽略重复的城市 id：${id}`);
          continue;
        }
        const info = { id, name: cityName, provinceCode: code, provinceName: name };
        cities.push(info);
        cityById.set(id, info);
      }
      regions.push({ code, name, cities });
    }
    if (!regions.length) {
      throw new Error('data.json 缺少可用的 regions 地区数据。');
    }

    // 饭馆
    const restaurants = [];
    const restaurantIds = new Set();
    const rawRestaurants = Array.isArray(raw.restaurants) ? raw.restaurants : [];
    for (const item of rawRestaurants) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        warnings.push('已忽略一条格式不正确的饭馆记录。');
        continue;
      }
      const id = asString(item.id);
      const name = asString(item.name);
      if (!id || !name) {
        warnings.push('已忽略一条缺少 id 或 name 的饭馆记录。');
        continue;
      }
      if (restaurantIds.has(id)) {
        warnings.push(`已忽略重复的饭馆 id：${id}`);
        continue;
      }
      if (!/^[a-z0-9][a-z0-9-]{1,63}$/.test(id)) {
        warnings.push(`饭馆 id「${id}」不符合小写字母、数字和连字符的推荐格式。`);
      }

      const cityId = asString(item.cityId);
      if (!cityById.has(cityId)) {
        warnings.push(`饭馆「${name}」的 cityId 不在地区数据中：${cityId || '（空）'}`);
      }

      const categoryIds = [];
      if (Array.isArray(item.categoryIds)) {
        for (const rawCategoryId of item.categoryIds) {
          const categoryId = asString(rawCategoryId);
          if (!categoryById.has(categoryId)) {
            warnings.push(`饭馆「${name}」引用了不存在的分类：${categoryId || '（空）'}`);
            continue;
          }
          if (!categoryIds.includes(categoryId)) {
            categoryIds.push(categoryId);
          }
        }
      } else {
        warnings.push(`饭馆「${name}」的 categoryIds 不是数组，已按未分类处理。`);
      }

      let rating = null;
      if (item.rating !== undefined && item.rating !== null) {
        if (typeof item.rating === 'number' && Number.isFinite(item.rating) && item.rating >= 0 && item.rating <= 5) {
          rating = Math.round(item.rating * 10) / 10;
        } else {
          warnings.push(`饭馆「${name}」的 rating 不是 0–5 之间的数字，已忽略评分。`);
        }
      }

      restaurantIds.add(id);
      restaurants.push({
        id,
        name,
        cityId,
        categoryIds,
        address: asString(item.address),
        price: asString(item.price),
        rating,
        recommendedDishes: cleanStringList(item.recommendedDishes),
        tags: cleanStringList(item.tags),
        description: asString(item.description),
        updatedAt: asString(item.updatedAt),
        isSample: item.isSample === true,
        // 搜索用的小写索引，不参与对外展示
        _search: ''
      });
    }

    // 预先拼接搜索文本，输入关键词时无需反复拼接
    for (const restaurant of restaurants) {
      const city = cityById.get(restaurant.cityId);
      const categoryNames = restaurant.categoryIds
        .map(categoryId => (categoryById.get(categoryId) || {}).name || '')
        .join(' ');
      restaurant._search = normalizeSearchText([
        restaurant.name,
        restaurant.address,
        restaurant.description,
        restaurant.price,
        restaurant.recommendedDishes.join(' '),
        restaurant.tags.join(' '),
        categoryNames,
        city ? city.name : '',
        city ? city.provinceName : ''
      ].join(' '));
    }

    if (warnings.length) {
      console.warn(`[寻味地图] data.json 有 ${warnings.length} 条数据提示：\n- ${warnings.join('\n- ')}`);
    }

    return {
      meta: raw.meta && typeof raw.meta === 'object' && !Array.isArray(raw.meta) ? raw.meta : {},
      regions,
      categories,
      restaurants,
      categoryById,
      cityById,
      warnings
    };
  }

  /* ===================================================================
     四、GitHub 链接识别
     =================================================================== */

  /**
   * 自动识别当前站点所在的 GitHub 仓库：
   * 1. 若填写了 REPO_OVERRIDE，优先使用；
   * 2. 若通过 https://用户名.github.io/仓库名/ 访问，自动得出 owner/repo；
   * 3. 否则读取 data.json 中 meta.repo.owner / name（用于自定义域名）。
   */
  function detectRepo() {
    const metaRepo = state.data && state.data.meta && state.data.meta.repo
      ? state.data.meta.repo
      : null;
    const metaBranch = metaRepo && typeof metaRepo.branch === 'string' && metaRepo.branch.trim()
      ? metaRepo.branch.trim()
      : DEFAULT_BRANCH;
    const metaOwner = metaRepo && typeof metaRepo.owner === 'string' ? metaRepo.owner.trim() : '';
    const metaName = metaRepo && typeof metaRepo.name === 'string' ? metaRepo.name.trim() : '';

    if (REPO_OVERRIDE && REPO_OVERRIDE.trim()) {
      const parts = REPO_OVERRIDE.trim().replace(/^\/+|\/+$/g, '').split('/');
      if (parts.length === 2 && parts[0] && parts[1]) {
        return {
          owner: parts[0],
          repo: parts[1].replace(/\.git$/i, ''),
          branch: metaBranch
        };
      }
      console.warn('[寻味地图] REPO_OVERRIDE 应填写为 "owner/repo"，当前值已被忽略。');
    }

    const host = window.location.hostname.toLowerCase();
    if (host.endsWith('.github.io')) {
      const owner = host.slice(0, -'.github.io'.length);
      if (owner) {
        const segments = window.location.pathname.split('/').filter(Boolean);
        let first = segments.length ? segments[0] : `${owner}.github.io`;
        try {
          first = decodeURIComponent(first);
        } catch (error) {
          // URL 中出现异常编码时保留原值
        }
        const repo = first.replace(/\.git$/i, '');
        if (repo) {
          return { owner, repo, branch: metaBranch };
        }
      }
    }

    if (metaOwner && metaName) {
      return {
        owner: metaOwner,
        repo: metaName.replace(/\.git$/i, ''),
        branch: metaBranch
      };
    }

    return null;
  }

  function encodeBranchPath(branch) {
    return String(branch)
      .split('/')
      .map(segment => encodeURIComponent(segment))
      .join('/');
  }

  /**
   * 为所有带 data-gh-path 的链接补全 GitHub 地址。
   * 没有识别到仓库时（例如直接本地打开），隐藏这些链接并显示提示。
   */
  function applyRepoLinks() {
    const links = document.querySelectorAll('[data-gh-path]');
    const repo = state.repo;

    if (repo) {
      const base = `https://github.com/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}`;
      const branchPath = encodeBranchPath(repo.branch);
      links.forEach(link => {
        const template = link.getAttribute('data-gh-path') || '';
        const path = template.replace('{branch}', branchPath);
        link.href = `${base}${path}`;
        link.hidden = false;
      });
      if (els.ghHint) els.ghHint.hidden = true;
    } else {
      links.forEach(link => {
        link.removeAttribute('href');
        link.hidden = true;
      });
      if (els.ghHint) els.ghHint.hidden = false;
    }

    if (els.resultGhHint) {
      els.resultGhHint.hidden = !!repo;
    }
  }

  /* ===================================================================
     五、筛选与渲染
     =================================================================== */

  function populateProvinceFilter() {
    const options = ['<option value="">全部省份</option>'];
    for (const region of state.data.regions) {
      options.push(`<option value="${escapeHtml(region.code)}">${escapeHtml(region.name)}</option>`);
    }
    els.provinceFilter.innerHTML = options.join('');
    els.provinceFilter.value = state.filters.province;
    if (els.provinceFilter.value !== state.filters.province) {
      state.filters.province = els.provinceFilter.value;
    }
  }

  function getCitiesForProvince(provinceCode) {
    if (!state.data || !provinceCode) return [];
    const region = state.data.regions.find(item => item.code === provinceCode);
    return region ? region.cities : [];
  }

  /**
   * 重建城市下拉框：
   * - 选了省份：只显示该省的城市；
   * - 没选省份：按省份分组显示全部城市。
   */
  function populateCityFilter() {
    const provinceCode = state.filters.province;
    const selected = state.filters.city;
    let html = '<option value="">全部城市</option>';

    if (provinceCode) {
      for (const city of getCitiesForProvince(provinceCode)) {
        html += `<option value="${escapeHtml(city.id)}">${escapeHtml(city.name)}</option>`;
      }
    } else {
      for (const region of state.data.regions) {
        if (!region.cities.length) continue;
        html += `<optgroup label="${escapeHtml(region.name)}">`;
        for (const city of region.cities) {
          html += `<option value="${escapeHtml(city.id)}">${escapeHtml(city.name)}</option>`;
        }
        html += '</optgroup>';
      }
    }

    els.cityFilter.innerHTML = html;
    const exists = selected && Array.from(els.cityFilter.options).some(option => option.value === selected);
    els.cityFilter.value = exists ? selected : '';
    state.filters.city = els.cityFilter.value;
  }

  function renderCategoryChips() {
    const parts = [
      '<button type="button" class="chip" data-action="category" data-category="" aria-pressed="false"><span>全部</span></button>'
    ];
    for (const category of state.data.categories) {
      parts.push(
        `<button type="button" class="chip" data-action="category" data-category="${escapeHtml(category.id)}" aria-pressed="false" title="${escapeHtml(category.description)}">` +
        `<span class="chip-icon" aria-hidden="true">${escapeHtml(category.icon)}</span><span>${escapeHtml(category.name)}</span>` +
        '</button>'
      );
    }
    els.categoryChips.innerHTML = parts.join('');
    syncCategoryChips();
  }

  function syncCategoryChips() {
    const active = state.data ? state.filters.category : '';
    els.categoryChips.querySelectorAll('.chip[data-action="category"]').forEach(chip => {
      const isActive = (chip.dataset.category || '') === active;
      chip.classList.toggle('is-active', isActive);
      chip.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function syncSearchClear() {
    els.searchClear.hidden = els.searchInput.value.length === 0;
  }

  /** 把 state.filters 的值同步回所有筛选控件 */
  function syncFilterControls() {
    els.searchInput.value = state.filters.keyword;
    syncSearchClear();

    els.provinceFilter.value = state.filters.province;
    if (els.provinceFilter.value !== state.filters.province) {
      state.filters.province = els.provinceFilter.value;
      state.filters.city = '';
    }
    populateCityFilter();

    els.sortFilter.value = state.filters.sort;
    if (els.sortFilter.value !== state.filters.sort) {
      state.filters.sort = 'default';
      els.sortFilter.value = 'default';
    }

    syncCategoryChips();
  }

  function hasActiveFilters() {
    const filters = state.filters;
    return Boolean(
      filters.keyword.trim() ||
      filters.province ||
      filters.city ||
      filters.category ||
      filters.sort !== 'default'
    );
  }

  /** 取消尚未执行的搜索防抖，并立即重新渲染 */
  function renderNow() {
    if (state.searchTimer) {
      clearTimeout(state.searchTimer);
      state.searchTimer = null;
    }
    renderResults();
  }

  function getFilteredRestaurants() {
    const { keyword, province, city, category } = state.filters;
    const tokens = normalizeSearchText(keyword).split(' ').filter(Boolean);

    return state.data.restaurants.filter(restaurant => {
      const info = state.data.cityById.get(restaurant.cityId);

      if (province) {
        if (!info || info.provinceCode !== province) return false;
      }
      if (city && restaurant.cityId !== city) return false;
      if (category && !restaurant.categoryIds.includes(category)) return false;

      if (tokens.length) {
        const haystack = restaurant._search || '';
        for (const token of tokens) {
          if (!haystack.includes(token)) return false;
        }
      }
      return true;
    });
  }

  function compareRestaurants(sort) {
    const byName = (a, b) => a.name.localeCompare(b.name, 'zh-CN');
    const byRating = (a, b) => (b.rating === null ? -1 : b.rating) - (a.rating === null ? -1 : a.rating);
    const byUpdated = (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '');

    switch (sort) {
      case 'rating':
        return (a, b) => byRating(a, b) || byUpdated(a, b) || byName(a, b);
      case 'updated':
        return (a, b) => byUpdated(a, b) || byRating(a, b) || byName(a, b);
      case 'name':
        return (a, b) => byName(a, b) || byRating(a, b);
      default:
        return (a, b) => byRating(a, b) || byUpdated(a, b) || byName(a, b);
    }
  }

  /** 把筛选结果按城市分组，并按选择的方式排列城市与卡片 */
  function groupAndSort(restaurants, sort) {
    const groupsByCity = new Map();

    for (const restaurant of restaurants) {
      if (!groupsByCity.has(restaurant.cityId)) {
        groupsByCity.set(restaurant.cityId, []);
      }
      groupsByCity.get(restaurant.cityId).push(restaurant);
    }

    const comparator = compareRestaurants(sort);
    const groups = [];

    for (const [cityId, items] of groupsByCity.entries()) {
      items.sort(comparator);
      const info = state.data.cityById.get(cityId);
      const validDates = items.map(item => item.updatedAt).filter(isIsoDate).sort();
      groups.push({
        cityId,
        city: info || { id: cityId, name: '未知城市', provinceCode: '', provinceName: '地区未知' },
        items,
        count: items.length,
        topRating: items.reduce((max, item) => Math.max(max, item.rating === null ? -1 : item.rating), -1),
        latestUpdated: validDates.length ? validDates[validDates.length - 1] : ''
      });
    }

    const byCityName = (a, b) => a.city.name.localeCompare(b.city.name, 'zh-CN');

    if (sort === 'rating') {
      groups.sort((a, b) => (b.topRating - a.topRating) || (b.count - a.count) || byCityName(a, b));
    } else if (sort === 'updated') {
      groups.sort((a, b) => b.latestUpdated.localeCompare(a.latestUpdated) || byCityName(a, b));
    } else if (sort === 'name') {
      groups.sort(byCityName);
    } else {
      // 综合排序：饭馆多的城市靠前，其次看该城市最高评分
      groups.sort((a, b) => (b.count - a.count) || (b.topRating - a.topRating) || byCityName(a, b));
    }

    return groups;
  }

  function renderResults() {
    if (!state.data) return;

    if (state.searchTimer) {
      clearTimeout(state.searchTimer);
      state.searchTimer = null;
    }

    const filtered = getFilteredRestaurants();
    const groups = groupAndSort(filtered, state.filters.sort);
    const filtering = hasActiveFilters();

    els.results.classList.remove('is-loading');
    els.results.setAttribute('aria-busy', 'false');

    els.resultsSummary.innerHTML = filtered.length
      ? `找到 <strong>${filtered.length}</strong> 家饭馆，分布在 <strong>${groups.length}</strong> 座城市`
      : '没有找到符合条件的饭馆';

    els.resetFilters.hidden = !filtering;
    els.sampleHint.hidden = !filtered.some(restaurant => restaurant.isSample);

    if (!filtered.length) {
      els.results.hidden = true;
      els.results.innerHTML = '';
      els.emptyState.hidden = false;
      renderEmptyState(filtering);
      return;
    }

    els.emptyState.hidden = true;
    els.results.hidden = false;
    els.results.innerHTML = groups.map(renderCityGroup).join('');
  }

  function renderEmptyState(isFiltering) {
    if (isFiltering) {
      els.emptyIcon.textContent = '🍽️';
      els.emptyTitle.textContent = '暂时没有找到匹配的饭馆';
      els.emptyText.textContent = '换个关键词，或者放宽省份、城市和分类条件试试；如果你知道一家被遗漏的好店，欢迎把它添加进来。';
      els.emptyReset.hidden = false;
    } else {
      els.emptyIcon.textContent = '🥢';
      els.emptyTitle.textContent = '还没有饭馆记录';
      els.emptyText.textContent = '成为第一个添加饭馆的人吧：填写表单生成 JSON，提交 Pull Request，审核合并后就会出现在这里。';
      els.emptyReset.hidden = true;
    }
  }

  function renderCityGroup(group) {
    const provinceLabel = MUNICIPALITIES.has(group.city.provinceName)
      ? '直辖市'
      : (group.city.provinceName || '地区未知');

    return (
      `<section class="city-group" aria-label="${escapeHtml(group.city.name)}，共 ${group.count} 家饭馆">` +
        '<header class="city-head">' +
          `<span class="city-province">${escapeHtml(provinceLabel)}</span>` +
          `<h3>${escapeHtml(group.city.name)}</h3>` +
          `<span class="city-count">${group.count} 家</span>` +
        '</header>' +
        `<div class="cards-grid">${group.items.map(renderRestaurantCard).join('')}</div>` +
      '</section>'
    );
  }

  function renderRestaurantCard(restaurant) {
    const categories = restaurant.categoryIds
      .map(categoryId => state.data.categoryById.get(categoryId))
      .filter(Boolean);

    const categoryBadges = categories.length
      ? categories.map((category, index) => (
          `<span class="badge badge-cat${index > 0 ? ' is-secondary' : ''}" title="${escapeHtml(category.description)}">` +
            `<span aria-hidden="true">${escapeHtml(category.icon)}</span> ${escapeHtml(category.name)}` +
          '</span>'
        )).join('')
      : '<span class="badge badge-cat is-secondary">未分类</span>';

    const sampleBadge = restaurant.isSample
      ? '<span class="badge badge-sample">示例数据</span>'
      : '';

    const priceChip = restaurant.price
      ? `<span class="price-chip">${escapeHtml(restaurant.price)}</span>`
      : '';

    const ratingBlock = restaurant.rating !== null
      ? `<span class="rating" title="参考评分（0–5），仅供参考">${iconSvg('i-star')}${escapeHtml(restaurant.rating.toFixed(1))}</span>`
      : '';

    const description = restaurant.description
      ? `<p class="card-desc">${escapeHtml(restaurant.description)}</p>`
      : '';

    const extras = [];
    if (restaurant.recommendedDishes.length) {
      extras.push(
        '<div>' +
          '<p class="card-section-label">推荐菜品</p>' +
          `<div class="dish-list">${restaurant.recommendedDishes.map(dish => `<span class="dish-pill">${escapeHtml(dish)}</span>`).join('')}</div>` +
        '</div>'
      );
    }
    if (restaurant.tags.length) {
      extras.push(
        '<div>' +
          '<p class="card-section-label">特色标签</p>' +
          `<div class="tag-list">${restaurant.tags.map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}</div>` +
        '</div>'
      );
    }
    const extrasBlock = extras.length ? `<div class="card-extra">${extras.join('')}</div>` : '';

    const address = restaurant.address
      ? `<p class="card-address">${iconSvg('i-pin')}<span>${escapeHtml(restaurant.address)}</span></p>`
      : '';

    const updatedText = isIsoDate(restaurant.updatedAt)
      ? `更新于 ${restaurant.updatedAt}`
      : '更新日期未知';

    const editLabel = `修改 ${restaurant.name} 的信息`;

    return (
      `<article class="restaurant-card" id="restaurant-${escapeHtml(restaurant.id)}" aria-label="${escapeHtml(restaurant.name)}">` +
        '<div class="card-top">' +
          `<div class="badge-row">${sampleBadge}${categoryBadges}</div>` +
          priceChip +
        '</div>' +
        '<div class="card-title-row">' +
          `<h4>${escapeHtml(restaurant.name)}</h4>` +
          ratingBlock +
        '</div>' +
        description +
        extrasBlock +
        address +
        '<div class="card-footer">' +
          `<span class="card-updated">${escapeHtml(updatedText)}</span>` +
          '<div class="card-actions">' +
            `<button type="button" class="btn btn-ghost btn-sm" data-action="edit" data-id="${escapeHtml(restaurant.id)}" aria-label="${escapeHtml(editLabel)}">` +
              `${iconSvg('i-edit')}修改这条` +
            '</button>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderHeroStats() {
    const cityIds = new Set(state.data.restaurants.map(restaurant => restaurant.cityId));
    els.statRestaurants.textContent = String(state.data.restaurants.length);
    els.statCities.textContent = String(cityIds.size);
    els.statCategories.textContent = String(state.data.categories.length);
  }

  function renderSpotlight() {
    const picks = state.data.restaurants.slice(0, 2);

    if (!picks.length) {
      els.heroSpotlight.innerHTML = '<div class="spotlight-empty">还没有饭馆记录，等你来添加第一条。</div>';
      els.heroStamp.innerHTML = '欢迎<br>添加';
      els.heroCardNote.textContent = '社区数据等待第一条记录';
      return;
    }

    const sampleCount = picks.filter(restaurant => restaurant.isSample).length;
    if (sampleCount === picks.length) {
      els.heroStamp.innerHTML = '示例<br>数据';
      els.heroCardNote.textContent = '示例数据仅用于演示，非真实门店';
    } else if (sampleCount > 0) {
      els.heroStamp.innerHTML = '社区<br>共建';
      els.heroCardNote.textContent = `含 ${sampleCount} 条示例数据，其余为社区贡献`;
    } else {
      els.heroStamp.innerHTML = '社区<br>共建';
      els.heroCardNote.textContent = '数据来自社区贡献，仅供参考';
    }

    els.heroSpotlight.innerHTML = picks.map(restaurant => {
      const city = state.data.cityById.get(restaurant.cityId);
      const cityLabel = city ? shortCityName(city.name) : '未知';
      const category = restaurant.categoryIds
        .map(categoryId => state.data.categoryById.get(categoryId))
        .find(Boolean);
      const metaParts = [category ? `${category.icon} ${category.name}` : '未分类'];
      if (restaurant.price) metaParts.push(restaurant.price);
      if (restaurant.isSample) metaParts.push('示例数据');

      return (
        `<button type="button" class="spotlight-row" data-action="locate" data-id="${escapeHtml(restaurant.id)}" title="查看并定位到 ${escapeHtml(restaurant.name)}">` +
          `<span class="spotlight-city">${escapeHtml(cityLabel)}</span>` +
          '<span class="spotlight-main">' +
            `<strong>${escapeHtml(restaurant.name)}</strong>` +
            `<small>${escapeHtml(metaParts.join(' · '))}</small>` +
          '</span>' +
          iconSvg('i-arrow-right') +
        '</button>'
      );
    }).join('');
  }

  function renderMeta() {
    if (els.lastUpdated) {
      els.lastUpdated.textContent = isIsoDate(state.data.meta.updatedAt)
        ? state.data.meta.updatedAt
        : '未知';
    }
  }

  /**
   * 渲染首页「前言」卡片。
   * 文字保存在 data.json 的 meta.preface（title + paragraphs）；
   * 如果没有配置或段落为空，则保持隐藏，不影响页面其他内容。
   */
  function renderPreface() {
    if (!els.prefaceSection || !els.prefaceTitle || !els.prefaceText) {
      return;
    }

    const preface = state.data.meta ? state.data.meta.preface : null;
    const paragraphs = preface && Array.isArray(preface.paragraphs)
      ? preface.paragraphs
        .filter(item => typeof item === 'string')
        .map(item => item.trim())
        .filter(Boolean)
      : [];

    if (!paragraphs.length) {
      els.prefaceSection.hidden = true;
      return;
    }

    const title = preface && typeof preface.title === 'string' && preface.title.trim()
      ? preface.title.trim()
      : '前言';

    els.prefaceTitle.textContent = title;
    els.prefaceText.replaceChildren(...paragraphs.map(text => {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      return paragraph;
    }));
    els.prefaceSection.hidden = false;
  }

  function renderLoadError(error) {
    const isFile = window.location.protocol === 'file:';
    const detail = error && error.message ? String(error.message) : '';

    els.errorTitle.textContent = isFile ? '请通过 GitHub Pages 网址访问' : '饭馆数据加载失败';
    els.errorText.textContent = isFile
      ? '浏览器出于安全限制，直接双击打开 index.html 时无法读取 data.json。请先按部署指南把项目发布到 GitHub Pages，再用生成的 https 网址访问；也可以用本地静态服务器预览。'
      : '请检查 data.json 是否和 index.html 放在同一目录，并确认它没有被误改坏（必须是合法 JSON）。修正后点击「重新加载」。';
    els.errorDetail.textContent = detail ? `错误信息：${detail}` : '';
    els.errorDetail.hidden = !detail;

    els.results.classList.remove('is-loading');
    els.results.setAttribute('aria-busy', 'false');
    els.results.hidden = true;
    els.emptyState.hidden = true;
    els.sampleHint.hidden = true;
    els.resetFilters.hidden = true;
    els.resultsSummary.textContent = '饭馆数据加载失败';
    els.errorState.hidden = false;

    els.heroSpotlight.innerHTML = '<div class="spotlight-empty">暂时读不到 data.json，请刷新页面重试。</div>';
    els.heroStamp.innerHTML = '待<br>刷新';
    els.heroCardNote.textContent = '数据加载失败';
  }

  /* ===================================================================
     六、筛选交互
     =================================================================== */

  function handleSearchInput() {
    state.filters.keyword = els.searchInput.value;
    syncSearchClear();

    // 输入时稍作防抖，避免每敲一个字都重绘全部卡片
    if (state.searchTimer) clearTimeout(state.searchTimer);
    state.searchTimer = window.setTimeout(() => {
      state.searchTimer = null;
      renderResults();
    }, 140);
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    state.filters.keyword = els.searchInput.value;
    syncSearchClear();
    renderNow();
  }

  function clearSearch() {
    els.searchInput.value = '';
    state.filters.keyword = '';
    syncSearchClear();
    renderNow();
    els.searchInput.focus();
  }

  function handleProvinceFilterChange() {
    state.filters.province = els.provinceFilter.value;
    state.filters.city = '';
    populateCityFilter();
    renderNow();
  }

  function handleCityFilterChange() {
    state.filters.city = els.cityFilter.value;
    renderNow();
  }

  function handleSortChange() {
    state.filters.sort = els.sortFilter.value || 'default';
    renderNow();
  }

  function selectCategory(categoryId) {
    if (!state.data) return;
    state.filters.category = categoryId && state.data.categoryById.has(categoryId) ? categoryId : '';
    syncCategoryChips();
    renderNow();
  }

  function resetFilters() {
    if (state.searchTimer) {
      clearTimeout(state.searchTimer);
      state.searchTimer = null;
    }
    state.filters = { keyword: '', province: '', city: '', category: '', sort: 'default' };
    syncFilterControls();
    renderResults();
  }

  /**
   * 从首页「寻味手帖」或任意入口定位某条饭馆：
   * 清空其他条件，只保留它所在的城市，再滚动并高亮卡片。
   */
  function locateRestaurant(restaurantId) {
    if (!state.data) return;
    const restaurant = state.data.restaurants.find(item => item.id === restaurantId);
    if (!restaurant) {
      showToast('没有找到这条饭馆记录，可能数据刚刚更新过。');
      return;
    }

    const city = state.data.cityById.get(restaurant.cityId);
    if (state.searchTimer) {
      clearTimeout(state.searchTimer);
      state.searchTimer = null;
    }

    state.filters = {
      keyword: '',
      province: city ? city.provinceCode : '',
      city: city ? restaurant.cityId : '',
      category: '',
      sort: 'default'
    };

    syncFilterControls();
    renderResults();

    const target = document.getElementById(`restaurant-${restaurant.id}`);
    if (!target) return;

    target.scrollIntoView({ behavior: motionBehavior(), block: 'center' });
    target.classList.add('is-highlighted');
    window.setTimeout(() => target.classList.remove('is-highlighted'), 2000);
  }

  /* ===================================================================
     七、全局点击事件
     =================================================================== */

  function handleDocumentClick(event) {
    const target = event.target instanceof Element
      ? event.target.closest('[data-action]')
      : null;
    if (!target) return;

    const action = target.dataset.action;

    switch (action) {
      case 'open-builder':
        event.preventDefault();
        openBuilder('create');
        break;

      case 'edit':
        event.preventDefault();
        openBuilder('edit', target.dataset.id || '');
        break;

      case 'close-builder':
        event.preventDefault();
        closeBuilder();
        break;

      case 'reset-builder':
        event.preventDefault();
        resetBuilderForm();
        break;

      case 'clear-search':
        event.preventDefault();
        clearSearch();
        break;

      case 'reset-filters':
        event.preventDefault();
        resetFilters();
        break;

      case 'category':
        event.preventDefault();
        selectCategory(target.dataset.category || '');
        break;

      case 'locate':
        event.preventDefault();
        locateRestaurant(target.dataset.id || '');
        break;

      case 'scroll-to': {
        event.preventDefault();
        const selector = target.dataset.target || '';
        if (/^#[A-Za-z0-9_-]+$/.test(selector)) {
          const section = document.querySelector(selector);
          if (section) section.scrollIntoView({ behavior: motionBehavior(), block: 'start' });
        }
        break;
      }

      case 'copy-json':
        event.preventDefault();
        copyBuilderJson();
        break;

      case 'reload-page':
        window.location.reload();
        break;

      default:
        break;
    }
  }

  /* ===================================================================
     八、表单生成器（新增 / 修改）
     =================================================================== */

  function openBuilder(mode, restaurantId) {
    if (!state.data) {
      showToast('饭馆数据还没加载好，请稍候再试。');
      return;
    }

    const targetMode = mode === 'edit' ? 'edit' : 'create';
    if (targetMode === 'edit' && !state.data.restaurants.some(item => item.id === restaurantId)) {
      showToast('没有找到这条饭馆记录，请刷新页面后再试。');
      return;
    }

    try {
      prepareBuilder(targetMode, restaurantId || null);
    } catch (error) {
      console.error('[寻味地图] 打开表单失败：', error);
      showToast('打开表单失败，请刷新页面后重试。');
      return;
    }

    state.lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dialog = els.builderDialog;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }

    document.body.classList.add('modal-open');
    mountToastForBuilder();
    els.builderBody.scrollTop = 0;

    window.setTimeout(() => {
      if (els.bName) els.bName.focus();
    }, 60);
  }

  function closeBuilder() {
    const dialog = els.builderDialog;
    if (!dialog) return;

    if (typeof dialog.close === 'function' && dialog.open) {
      document.body.classList.remove('modal-open');
      dialog.close();
    } else {
      dialog.removeAttribute('open');
      handleBuilderClose();
    }
  }

  function handleBuilderClose() {
    document.body.classList.remove('modal-open');

    if (els.toast) {
      if (state.toastTimer) {
        clearTimeout(state.toastTimer);
        state.toastTimer = null;
      }
      els.toast.classList.remove('is-visible');
      els.toast.textContent = '';
      if (els.toast.parentElement !== document.body) {
        document.body.appendChild(els.toast);
      }
    }

    const previous = state.lastFocus;
    state.lastFocus = null;
    if (previous && document.contains(previous) && typeof previous.focus === 'function') {
      window.setTimeout(() => previous.focus(), 0);
    }
  }

  /**
   * 弹窗打开时，把全局 toast 临时移动到 dialog 内。
   * 原因：原生 dialog 位于浏览器顶层（top layer），留在 body 里的 toast 会被
   * 弹窗和遮罩挡住，用户看不到“已复制”之类的反馈。
   */
  function mountToastForBuilder() {
    if (!els.toast) return;
    if (state.toastTimer) {
      clearTimeout(state.toastTimer);
      state.toastTimer = null;
    }
    els.toast.classList.remove('is-visible');
    els.toast.textContent = '';
    if (els.toast.parentElement !== els.builderDialog) {
      els.builderDialog.appendChild(els.toast);
    }
  }

  function handleBuilderBackdropClick(event) {
    // 点击遮罩（事件目标正好是 dialog 本身）时关闭；点击弹窗内容不会触发
    if (event.target === els.builderDialog) {
      closeBuilder();
    }
  }

  /** 为弹窗准备表单内容（只改 DOM，不负责打开弹窗） */
  function prepareBuilder(mode, restaurantId) {
    const original = mode === 'edit'
      ? state.data.restaurants.find(item => item.id === restaurantId)
      : null;

    if (mode === 'edit' && !original) {
      throw new Error('没有找到要修改的饭馆记录');
    }

    const isEdit = Boolean(original);
    state.builder = {
      mode: isEdit ? 'edit' : 'create',
      editingId: isEdit ? original.id : null,
      original: original || null,
      provinceCode: '',
      cityId: '',
      categoryIds: isEdit ? original.categoryIds.slice() : [],
      result: null
    };

    els.builderForm.reset();
    clearFormErrors();
    els.builderResult.hidden = true;
    els.resultCode.textContent = '';

    els.builderKicker.textContent = isEdit ? 'EDIT A PLACE' : 'ADD A PLACE';
    els.builderTitle.textContent = isEdit ? '修改饭馆信息' : '新增一家饭馆';
    els.builderSubmit.innerHTML = `${iconSvg('i-code')} ${isEdit ? '生成修改 JSON' : '生成 JSON'}`;
    els.builderNotice.classList.toggle('is-edit', isEdit);

    if (isEdit) {
      els.builderNotice.innerHTML =
        `正在修改 <strong>${escapeHtml(original.name)}</strong>（ID：<code>${escapeHtml(original.id)}</code>）。` +
        '生成后，请在 data.json 里按 <strong>Ctrl+F</strong> 搜索这个 ID，用新 JSON <strong>整条替换</strong>旧记录。' +
        (original.isSample
          ? ' 这是一条示例数据：如果这次改成了真实门店信息，请记得取消勾选下方的「这是示例数据」。'
          : '');
    } else {
      els.builderNotice.innerHTML =
        '填好后点击「生成 JSON」，再把结果粘贴进 data.json 的 <code>restaurants</code> 数组。' +
        '请只填写真实、公开的饭馆信息，不要填写广告、虚假评价或他人隐私。';
    }

    renderBuilderCategories();
    populateBuilderProvinces();

    if (isEdit) {
      const city = state.data.cityById.get(original.cityId);
      const wantedProvince = city ? city.provinceCode : '';
      els.bProvince.value = wantedProvince;
      state.builder.provinceCode = els.bProvince.value || '';
      populateBuilderCities(state.builder.provinceCode, original.cityId);

      els.bName.value = original.name;
      els.bAddress.value = original.address;
      els.bPrice.value = original.price;
      els.bRating.value = original.rating === null ? '' : String(original.rating);
      els.bDishes.value = original.recommendedDishes.join('，');
      els.bTags.value = original.tags.join('，');
      els.bDescription.value = original.description;
      els.bIsSample.checked = Boolean(original.isSample);
    } else {
      // 新增时，如果当前筛选了省份 / 城市 / 分类，就顺手预填，减少重复选择
      const filters = state.filters;
      let wantedCity = filters.city || '';
      let wantedProvince = filters.province || '';
      const cityInfo = wantedCity ? state.data.cityById.get(wantedCity) : null;

      if (wantedCity && !cityInfo) wantedCity = '';
      if (cityInfo) wantedProvince = cityInfo.provinceCode;
      if (wantedProvince && !state.data.regions.some(region => region.code === wantedProvince)) {
        wantedProvince = '';
        wantedCity = '';
      }
      if (wantedCity) {
        const ensureCity = state.data.cityById.get(wantedCity);
        if (!ensureCity || ensureCity.provinceCode !== wantedProvince) wantedCity = '';
      }

      els.bProvince.value = wantedProvince;
      state.builder.provinceCode = els.bProvince.value || '';
      populateBuilderCities(state.builder.provinceCode, wantedCity);

      if (filters.category && state.data.categoryById.has(filters.category)) {
        state.builder.categoryIds = [filters.category];
      }
      els.bIsSample.checked = false;
    }

    syncBuilderCategoryChecks();
    updateDescCount();

    els.builderResult.hidden = true;
    els.resultEditLink.hidden = !state.repo;
    els.resultGhHint.hidden = !!state.repo;
  }

  function renderBuilderCategories() {
    els.bCategories.innerHTML = state.data.categories.map(category => (
      '<label class="check-chip">' +
        `<input type="checkbox" name="category" value="${escapeHtml(category.id)}">` +
        `<span><span aria-hidden="true">${escapeHtml(category.icon)}</span>${escapeHtml(category.name)}</span>` +
      '</label>'
    )).join('');
    syncBuilderCategoryChecks();
  }

  function syncBuilderCategoryChecks() {
    const selected = state.builder.categoryIds;
    els.bCategories.querySelectorAll('input[type="checkbox"]').forEach(input => {
      input.checked = selected.includes(input.value);
    });
  }

  function getCheckedBuilderCategories() {
    return Array.from(els.bCategories.querySelectorAll('input[type="checkbox"]:checked'))
      .map(input => input.value);
  }

  function populateBuilderProvinces() {
    const options = ['<option value="">请选择省份</option>'];
    for (const region of state.data.regions) {
      options.push(`<option value="${escapeHtml(region.code)}">${escapeHtml(region.name)}</option>`);
    }
    els.bProvince.innerHTML = options.join('');
  }

  function populateBuilderCities(provinceCode, selectedCityId) {
    const region = state.data.regions.find(item => item.code === provinceCode);
    if (!region) {
      els.bCity.innerHTML = '<option value="">请先选择省份</option>';
      els.bCity.disabled = true;
      state.builder.cityId = '';
      return;
    }

    els.bCity.disabled = false;
    els.bCity.innerHTML =
      '<option value="">请选择城市</option>' +
      region.cities.map(city => `<option value="${escapeHtml(city.id)}">${escapeHtml(city.name)}</option>`).join('');

    els.bCity.value = selectedCityId || '';
    if (els.bCity.value !== (selectedCityId || '')) {
      els.bCity.value = '';
    }
    state.builder.cityId = els.bCity.value;
  }

  function updateDescCount() {
    els.bDescCount.textContent = String(els.bDescription.value.length);
  }

  /** 清空表单，回到“新增”的初始状态（不重新套用筛选条件） */
  function clearBuilderForCreate() {
    state.builder.categoryIds = [];
    state.builder.provinceCode = '';
    state.builder.cityId = '';
    state.builder.result = null;

    els.builderForm.reset();
    clearFormErrors();

    els.bProvince.value = '';
    populateBuilderCities('');
    syncBuilderCategoryChecks();
    updateDescCount();

    els.builderResult.hidden = true;
    els.resultCode.textContent = '';
  }

  function resetBuilderForm() {
    if (!state.data) return;

    if (state.builder.mode === 'edit' && state.builder.editingId) {
      // 编辑模式下“清空重填”= 恢复到原始饭馆信息
      try {
        prepareBuilder('edit', state.builder.editingId);
      } catch (error) {
        console.error('[寻味地图] 重置表单失败：', error);
        showToast('重置表单失败，请关闭弹窗后重试。');
        return;
      }
    } else {
      clearBuilderForCreate();
    }

    els.builderBody.scrollTop = 0;
    window.setTimeout(() => {
      if (els.bName) els.bName.focus();
    }, 0);
  }

  function invalidateBuilderResult() {
    if (!state.builder.result) return;
    state.builder.result = null;
    els.builderResult.hidden = true;
    els.resultCode.textContent = '';
  }

  function handleBuilderInput(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    invalidateBuilderResult();

    if (target.id) {
      clearFieldError(target.id);
    }
    if (target.id === 'bDescription') {
      updateDescCount();
    }
  }

  function handleBuilderChange(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    invalidateBuilderResult();

    if (target.id === 'bProvince') {
      state.builder.provinceCode = els.bProvince.value;
      populateBuilderCities(state.builder.provinceCode);
      clearFieldError('bProvince');
      clearFieldError('bCity');
    } else if (target.id === 'bCity') {
      state.builder.cityId = els.bCity.value || '';
      clearFieldError('bCity');
    } else if (target.name === 'category') {
      state.builder.categoryIds = getCheckedBuilderCategories();
      clearFieldError('bCategories');
    }
  }

  function collectBuilderInput() {
    return {
      name: els.bName.value.trim(),
      provinceCode: els.bProvince.value,
      cityId: els.bCity.value,
      categoryIds: getCheckedBuilderCategories(),
      address: els.bAddress.value.trim(),
      price: els.bPrice.value.trim(),
      ratingRaw: els.bRating.value.trim(),
      dishesRaw: els.bDishes.value.trim(),
      tagsRaw: els.bTags.value.trim(),
      description: els.bDescription.value.trim(),
      isSample: els.bIsSample.checked
    };
  }

  /** 把中文/英文逗号、顿号、分号分隔的文本拆成去重后的数组 */
  function parseList(raw) {
    const result = [];
    for (const part of String(raw).split(/[,，、;；\n]+/)) {
      const value = part.trim();
      if (value && !result.includes(value)) result.push(value);
    }
    return result;
  }

  function validateBuilder(input) {
    const errors = {};

    if (!input.name) {
      errors.bName = '请填写饭馆名称。';
    } else if (input.name.length > LIMITS.name) {
      errors.bName = `饭馆名称不能超过 ${LIMITS.name} 个字。`;
    }

    const region = state.data.regions.find(item => item.code === input.provinceCode);
    if (!input.provinceCode || !region) {
      errors.bProvince = '请选择省份。';
    }

    const city = input.cityId ? state.data.cityById.get(input.cityId) : null;
    if (!input.cityId || !city) {
      errors.bCity = '请选择城市。';
    } else if (region && city.provinceCode !== region.code) {
      errors.bCity = '城市与省份不匹配，请重新选择。';
    }

    const categoryIds = Array.from(new Set(input.categoryIds))
      .filter(categoryId => state.data.categoryById.has(categoryId));
    if (!categoryIds.length) {
      errors.bCategories = '请至少选择一种餐饮分类。';
    }

    if (!input.address) {
      errors.bAddress = '请填写详细地址。';
    } else if (input.address.length > LIMITS.address) {
      errors.bAddress = `详细地址不能超过 ${LIMITS.address} 个字。`;
    }

    if (input.price.length > LIMITS.price) {
      errors.bPrice = `参考人均不能超过 ${LIMITS.price} 个字。`;
    }

    let rating = null;
    if (input.ratingRaw !== '') {
      const num = Number(input.ratingRaw);
      if (!Number.isFinite(num) || num < 0 || num > 5) {
        errors.bRating = '评分需为 0 到 5 之间的数字；不评分可以留空。';
      } else {
        rating = Math.round(num * 10) / 10;
      }
    }

    const dishes = parseList(input.dishesRaw);
    if (dishes.length > LIMITS.dishCount) {
      errors.bDishes = `推荐菜品最多 ${LIMITS.dishCount} 个，当前是 ${dishes.length} 个。`;
    } else if (dishes.some(dish => dish.length > LIMITS.dishLength)) {
      errors.bDishes = `单个菜品名称不能超过 ${LIMITS.dishLength} 个字。`;
    }

    const tags = parseList(input.tagsRaw);
    if (tags.length > LIMITS.tagCount) {
      errors.bTags = `特色标签最多 ${LIMITS.tagCount} 个，当前是 ${tags.length} 个。`;
    } else if (tags.some(tag => tag.length > LIMITS.tagLength)) {
      errors.bTags = `单个标签不能超过 ${LIMITS.tagLength} 个字。`;
    }

    if (!input.description) {
      errors.bDescription = '请填写一句话介绍。';
    } else if (input.description.length > LIMITS.description) {
      errors.bDescription = `一句话介绍不能超过 ${LIMITS.description} 个字。`;
    }

    return {
      errors,
      data: {
        name: input.name,
        provinceCode: input.provinceCode,
        cityId: input.cityId,
        categoryIds,
        address: input.address,
        price: input.price,
        rating,
        dishes,
        tags,
        description: input.description,
        isSample: Boolean(input.isSample)
      }
    };
  }

  function setFieldError(key, message) {
    const errorEl = document.getElementById(`err-${key}`);
    if (errorEl) errorEl.textContent = message;

    const control = els[key];
    if (control && ['INPUT', 'SELECT', 'TEXTAREA'].includes(control.tagName)) {
      control.setAttribute('aria-invalid', 'true');
    }
  }

  function clearFieldError(key) {
    const errorEl = document.getElementById(`err-${key}`);
    if (errorEl && errorEl.textContent) errorEl.textContent = '';

    const control = els[key];
    if (control && ['INPUT', 'SELECT', 'TEXTAREA'].includes(control.tagName)) {
      control.removeAttribute('aria-invalid');
    }
  }

  function clearFormErrors() {
    for (const key of FIELD_ORDER) {
      clearFieldError(key);
    }
  }

  function showBuilderErrors(errors) {
    clearFormErrors();

    let firstField = null;
    for (const key of FIELD_ORDER) {
      if (errors[key]) {
        setFieldError(key, errors[key]);
        if (!firstField) firstField = key;
      }
    }

    if (!firstField) return;

    const target = firstField === 'bCategories'
      ? els.bCategories.querySelector('input[type="checkbox"]')
      : els[firstField];

    if (target && typeof target.focus === 'function') {
      target.focus();
    }
  }

  function handleBuilderSubmit(event) {
    event.preventDefault();
    if (!state.data) return;

    if (state.builder.mode === 'edit' && !state.builder.editingId) {
      showToast('找不到要修改的原始记录，请关闭弹窗后重试。');
      return;
    }

    const input = collectBuilderInput();
    const validation = validateBuilder(input);

    if (Object.keys(validation.errors).length) {
      showBuilderErrors(validation.errors);
      showToast('请先修正表单中标红的项目。');
      return;
    }

    clearFormErrors();
    const data = validation.data;
    const now = new Date();
    const today = localDateString(now);

    let id;
    if (state.builder.mode === 'edit') {
      id = state.builder.editingId;
    } else {
      const base = `${data.cityId}-${now.getTime().toString(36)}`;
      id = base;
      let counter = 1;
      while (state.data.restaurants.some(item => item.id === id)) {
        id = `${base}-${counter}`;
        counter += 1;
      }
    }

    const entry = {
      id,
      name: data.name,
      cityId: data.cityId,
      categoryIds: data.categoryIds,
      address: data.address,
      price: data.price,
      rating: data.rating,
      recommendedDishes: data.dishes,
      tags: data.tags,
      description: data.description,
      updatedAt: today
    };

    // 是否标记为示例数据由表单里的「这是示例数据」复选框决定。
    // 新增时默认不勾选；修改示例条目时默认保留勾选，改成真实门店信息后可手动取消，避免把演示数据误当成真实信息。
    if (data.isSample) {
      entry.isSample = true;
    }

    state.builder.result = {
      entry,
      json: JSON.stringify(entry, null, 2),
      mode: state.builder.mode,
      id
    };

    renderBuilderResult();
    showToast(
      state.builder.mode === 'edit'
        ? '修改后的 JSON 已生成，请复制并整条替换旧记录。'
        : '新饭馆 JSON 已生成，请复制后追加到 data.json。'
    );
  }

  function renderBuilderResult() {
    const result = state.builder.result;
    if (!result) return;

    const isEdit = result.mode === 'edit';

    els.resultTitle.textContent = isEdit
      ? '已生成修改后的条目，请按下面步骤替换'
      : '已生成新条目，请按下面步骤提交';
    els.resultMeta.textContent = isEdit ? '修改 · 整条替换' : '新增 · 追加到末尾';
    els.resultCode.textContent = result.json;
    els.resultGhHint.hidden = !!state.repo;
    els.resultEditLink.hidden = !state.repo;

    const firstStep = state.repo
      ? '<li>点击「复制 JSON」，再点击「打开 data.json 编辑页」。</li>'
      : '<li>点击「复制 JSON」先保存好。当前是本地预览，无法一键打开 GitHub；部署到 GitHub Pages 后这里会出现编辑页按钮。</li>';

    if (isEdit) {
      els.resultSteps.innerHTML = [
        firstStep,
        `<li>在 GitHub 编辑页按 <strong>Ctrl+F</strong> 搜索这条记录的 ID：<code>${escapeHtml(result.id)}</code>。</li>`,
        '<li>用新 JSON <strong>整条替换</strong>原来的 <code>{ ... }</code> 记录，注意保留它前后正确的英文逗号与缩进。</li>',
        '<li>点击右上角绿色的 <strong>Commit changes…</strong>，按提示创建分支并发起 Pull Request，填写说明后等待审核合并。</li>'
      ].join('');
    } else {
      els.resultSteps.innerHTML = [
        firstStep,
        '<li>在 GitHub 编辑页找到 <code>"restaurants": [</code>，滚动到数组末尾（最后一条饭馆的 <code>}</code> 后面）。</li>',
        '<li>先在上一条记录末尾补一个英文逗号 <code>,</code>，换行后粘贴刚复制的 JSON；最后一条记录末尾<strong>不要</strong>加逗号。</li>',
        '<li>点击右上角绿色的 <strong>Commit changes…</strong>，按提示创建分支并发起 Pull Request，填写说明后等待审核合并。</li>'
      ].join('');
    }

    els.builderResult.hidden = false;

    window.requestAnimationFrame(() => {
      if (state.builder.result !== result) return;
      els.builderResult.scrollIntoView({ behavior: motionBehavior(), block: 'start' });
    });
  }

  async function copyBuilderJson() {
    if (!state.builder.result) {
      showToast('还没有生成 JSON，请先填写表单。');
      return;
    }

    const copied = await copyTextToClipboard(state.builder.result.json);
    if (copied) {
      showToast('JSON 已复制，去 data.json 里粘贴吧。');
    } else {
      selectResultCode();
      showToast('浏览器不允许自动复制，已选中 JSON，请按 Ctrl+C 复制。');
    }
  }

  /**
   * 复制文本：优先用 Clipboard API；失败时退回临时 textarea + execCommand。
   * 兼容通过 file:// 直接调试的场景。
   */
  async function copyTextToClipboard(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      // 某些浏览器会拒绝剪贴板权限，继续尝试回退方案
    }

    const host = els.builderDialog && els.builderDialog.open ? els.builderDialog : document.body;
    const previousFocus = document.activeElement;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.setAttribute('aria-hidden', 'true');
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    host.appendChild(textarea);

    let ok = false;
    try {
      textarea.focus();
      textarea.select();
      textarea.setSelectionRange(0, textarea.value.length);
      ok = document.execCommand('copy');
    } catch (error) {
      ok = false;
    }

    host.removeChild(textarea);
    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus();
    }
    return ok;
  }

  function selectResultCode() {
    const codeEl = els.resultCode;
    if (!codeEl) return;

    const pre = codeEl.parentElement;
    if (pre && typeof pre.focus === 'function') {
      pre.focus({ preventScroll: true });
    }

    const range = document.createRange();
    range.selectNodeContents(codeEl);
    const selection = window.getSelection();
    if (!selection) return;
    selection.removeAllRanges();
    selection.addRange(range);
  }

  /* ===================================================================
     九、提示条
     =================================================================== */

  function ensureToastLayer() {
    if (!els.toast || !els.builderDialog) return;
    const dialogOpen = typeof els.builderDialog.open === 'boolean'
      ? els.builderDialog.open
      : els.builderDialog.hasAttribute('open');

    if (dialogOpen) {
      if (els.toast.parentElement !== els.builderDialog) {
        els.builderDialog.appendChild(els.toast);
      }
    } else if (els.toast.parentElement !== document.body) {
      document.body.appendChild(els.toast);
    }
  }

  function showToast(message) {
    if (!els.toast) return;
    ensureToastLayer();
    els.toast.textContent = '';
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');

    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => {
      state.toastTimer = null;
      els.toast.classList.remove('is-visible');
    }, 3000);
  }

  /* ===================================================================
     十、工具函数
     =================================================================== */

  const HTML_ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/[&<>"']/g, character => HTML_ESCAPE_MAP[character]);
  }

  function iconSvg(name) {
    return `<svg class="icon" aria-hidden="true"><use href="#${name}"></use></svg>`;
  }

  function asString(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function cleanStringList(value) {
    if (!Array.isArray(value)) return [];
    const result = [];
    for (const item of value) {
      if (typeof item !== 'string') continue;
      const text = item.trim();
      if (text && !result.includes(text)) result.push(text);
    }
    return result;
  }

  function normalizeSearchText(value) {
    return String(value === null || value === undefined ? '' : value)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function shortCityName(name) {
    return String(name).replace(/市$/, '') || String(name);
  }

  function isIsoDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parts = value.split('-').map(Number);
    const year = parts[0];
    const month = parts[1];
    const day = parts[2];
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }

  function localDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function motionBehavior() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return 'auto';
      }
    } catch (error) {
      // 忽略 matchMedia 异常
    }
    return 'smooth';
  }
})();
