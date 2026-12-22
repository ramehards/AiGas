const $ = id => document.getElementById(id);
const all = selector => [...document.querySelectorAll(selector)];
const categories = { all:'全部', sub:'AI 订阅', api:'API 中转', gpu:'GPU 算力', mac:'Mac 托管' };
const money = n => '¥' + n.toLocaleString('zh-CN', {maximumFractionDigits:2});
const byId = id => ITEMS.find(item => item.id === id);
let ITEMS = [], activeCat = 'all', rankCat = 'api', rankScope = 'all';
let current, toastTimer, detailSafe, selectedSku = 'gpt', cardsMode = false;

// Only trusted identifiers and colors enter event attributes and inline styles.
function readCatalog(raw) {
  const items = JSON.parse(raw, (_, v) => typeof v === 'string'
    ? v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;') : v);
  const ids = new Set();
  for (const item of items) {
    if (!/^[a-z0-9_-]+$/.test(item.id) || ids.has(item.id) || !/^#[a-f0-9]{6}$/i.test(item.color) ||
        !item.offers.length || !(item.retail > 0) || item.offers.some(o => !Number.isFinite(o.price) || o.price < 0)) {
      throw new Error('Invalid item: ' + item.id);
    }
    ids.add(item.id);
    item.offers.sort((a,b) => a.price - b.price);
    const preferred = item.offers.find(o => o.safe);
    item.safe = Boolean(preferred);
    item.price = (preferred || item.offers[0]).price;
    item.save = Math.round(100 * (1 - item.price/item.retail));
    if (item.cat === 'sub') {
      item.m1 = preferred ? '含费质保价' : '含费最低';
      item.m2 = '30 天质保';
      const long = item.offers.find(o => o.safe && o.warranty.startsWith('30天'));
      item.m2v = long ? money(long.price) : '暂无';
    }
    if (item.m2 === '720h 折算') item.m2v = money(item.price * 720);
  }
  return items;
}

function showToast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3500);
}

function switchView(name) {
  if (location.hash === '#' + name) route();
  else location.hash = name;
}
function openDetail(id) { switchView('detail/' + id); }
function route() {
  all('dialog[open]').forEach(d => d.close());
  let [view, id, scope] = location.hash.slice(1).split('/');
  if (!$('view-' + view) || (view === 'detail' && !byId(id))) view = 'home';
  if (view === 'detail') {
    current = byId(id);
    renderDetail(scope === 'safe' || (scope !== 'all' && current.safe));
  }
  all('.view').forEach(el => el.classList.toggle('active', el.id === 'view-' + view));
  all('[data-view]').forEach(el => el.classList.toggle('active', el.dataset.view === (view === 'detail' ? 'plaza' : view)));
  const title = view === 'detail' ? current.name : document.querySelector(`.nav-link[data-view="${view}"]`).textContent;
  document.title = title + ' · TokenPulse 智价雷达';
  window.scrollTo({top:0, behavior:'instant'});
}
function toggleDrawer(open) { open ? $('drawer').showModal() : $('drawer').close(); }
function toggleTheme() {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  $('themeBtn').textContent = root.dataset.theme === 'dark' ? '浅色' : '深色';
  try { localStorage.setItem('tp:theme', root.dataset.theme); } catch {}
  renderRankings();
}
function matches(item, query, offers = item.offers) {
  const text = [categories[item.cat], item.name, item.slug, item.desc, item.tag, ...offers.map(o => o.shop+' '+o.desc+' '+o.warranty)].join(' ').toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(term => text.includes(term));
}
function runHeroSearch() {
  resetCatalog('all', $('heroSearch').value.trim());
  switchView('plaza');
}
function openCmd() {
  all('dialog[open]').forEach(d => d.close());
  $('cmdInput').value = '';
  renderCmd();
  $('cmdModal').showModal();
}
function renderCmd() {
  const list = ITEMS.filter(it => matches(it, $('cmdInput').value));
  $('cmdList').innerHTML = list.map(it => `<button class="cmd-result" onclick="openDetail('${it.id}')">${it.name}<span class="mono">${money(it.price)}${it.unit}</span></button>`).join('') || '未找到匹配资源';
}
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); }
  if (e.key === 'Enter' && !e.isComposing && e.target === $('cmdInput')) $('cmdList').firstElementChild?.click();
});

// ==================== HOME MARQUEE & MAC WINDOW ====================
function renderMarquee() {
  const sample = ITEMS.filter(it => it.safe);
  const build = it => `<a class="mq-card" href="#detail/${it.id}">
    <div class="mq-top">
      <div class="mq-vendor"><span class="ava-sm" style="background:${it.color}">${it.abbr}</span>${categories[it.cat]}</div>
      <span class="pill pill-emerald mono">省 ${it.save}%</span>
    </div>
    <div class="mq-name">${it.name}</div>
    <div class="mq-price-row">
      <div><span class="mq-price">${money(it.price)}</span>${it.unit}<span class="mq-orig">${money(it.retail)}</span></div>
      <span class="mono" style="font-size:11px;color:var(--ink-3);">${it.credit} 分</span>
    </div>
  </a>`;
  ['mqRow1','mqRow2'].forEach((id, i) => {
    const cards = sample.filter((_, j) => j%2 === i).map(build).join('');
    $(id).innerHTML = cards + cards;
  });
}
function switchMacTool(t, btn) {
  document.querySelectorAll('.mac-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('tool-calc').style.display = t === 'calc' ? 'block' : 'none';
  document.getElementById('tool-bench').style.display = t === 'bench' ? 'block' : 'none';
  if (t === 'bench') renderMacBench();
}
function recalcHome(el) {
  if (el) el.setAttribute('aria-pressed', el.classList.toggle('selected'));
  let off = 0, opt = 0;
  document.querySelectorAll('#tool-calc .calc-row.selected').forEach(r => {
    const it = byId(r.dataset.id);
    off += it.retail; opt += it.price;
  });
  document.getElementById('homeOff').textContent = '¥' + off;
  document.getElementById('homeOpt').textContent = '¥' + opt.toFixed(1);
  $('homeYearSave').textContent = money((off - opt) * 12);
}
function renderMacBench() {
  const id = document.getElementById('macBenchSel').value;
  const r = ITEMS.find(x => x.id === id);
  document.getElementById('macBenchCard').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div><div class="mono" style="font-size:10.5px;color:var(--ad-gold);">DEMO SNAPSHOT · 模拟演示</div><div style="font-size:16px;font-weight:700;">${r.name}</div></div>
      <span class="pill ${r.safe?'pill-emerald':'pill-rose'} mono">${r.credit} 分 · 指纹 ${r.fp}</span>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px;">
      <div style="background:rgba(255,255,255,0.06);padding:10px;border-radius:8px;"><div style="font-size:11px;color:#A9BAD1;">TTFT</div><div class="mono" style="font-size:15px;font-weight:700;">${r.ttft}</div></div>
      <div style="background:rgba(255,255,255,0.06);padding:10px;border-radius:8px;"><div style="font-size:11px;color:#A9BAD1;">输出速度</div><div class="mono" style="font-size:15px;font-weight:700;">${r.tps}</div></div>
      <div style="background:rgba(255,255,255,0.06);padding:10px;border-radius:8px;"><div style="font-size:11px;color:#A9BAD1;">隐藏多计</div><div class="mono" style="font-size:15px;font-weight:700;color:${r.safe?'#4ADE80':'#FB7185'}">${r.pad}</div></div>
    </div>
    <div style="font-size:11.5px;color:#A9BAD1;">样本量 n=${r.sampleN} · 不接触真实 Key</div>`;
}

// ==================== RANKINGS ====================
function setRankCatByName(c) { setRankCat(c, document.querySelector(`[data-rcat="${c}"]`)); }
function setRankCat(c, btn) { rankCat = c; document.querySelectorAll('[data-rcat]').forEach(b => b.classList.remove('active')); btn.classList.add('active'); renderRankings(); }
function setRankScope(s) { rankScope = s; document.getElementById('segAll').classList.toggle('active', s==='all'); document.getElementById('segVerified').classList.toggle('active', s==='verified'); renderRankings(); }
function renderRankings() {
  const labelMap = { api:'API 中转', sub:'AI 订阅', gpu:'GPU 算力', mac:'Mac 托管' };
  const list = ITEMS.filter(x => x.cat === rankCat && (rankScope === 'all' || x.credit >= 80)).sort((a,b) => b.credit - a.credit);
  $('top5Title').textContent = `${labelMap[rankCat]} Top ${Math.min(5,list.length)}`;
  if (!list.length) {
    $('top5List').textContent = '此筛选条件下暂无资源';
    ['rankKpis','rankTableBody','scatterSvg','growthList'].forEach(id => $(id).replaceChildren());
    return;
  }

  document.getElementById('top5List').innerHTML = list.slice(0, 5).map((it, i) => `
    <a class="top5-row" href="#detail/${it.id}">
      <span class="mono" style="color:var(--ink-3);font-size:12.5px;">${i+1}</span>
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <span class="vendor-ava" style="width:28px;height:28px;font-size:10px;background:${it.color}">${it.abbr}</span>
        <div style="min-width:0;"><div style="font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.name}</div><div style="font-size:11px;color:var(--ink-3);">${it.slug}</div></div>
      </div>
      <div><span class="pill ${it.safe?'pill-emerald':'pill-rose'}">${it.safe?'已核验':'风险预警'}</span></div>
      <div class="thin-bar"><span style="width:${it.credit}%;${it.credit<60?'background:var(--rose)':''}"></span></div>
      <div class="mono" style="text-align:right;font-weight:700;color:${it.credit>=80?'var(--emerald)':it.credit<60?'var(--rose)':'var(--ink)'}">${it.credit}</div>
    </a>`).join('');

  const best = list[0], cheap = list.slice().sort((a,b)=>a.price-b.price)[0], maxN = list.slice().sort((a,b)=>b.sampleN-a.sampleN)[0];
  const avg = Math.round(list.reduce((s,x)=>s+x.credit,0)/list.length);
  document.getElementById('rankKpis').innerHTML = `
    <div class="kpi-card"><div class="kpi-lbl">最高信用分</div><div><div class="kpi-name">${best.name}</div><div class="kpi-num" style="color:var(--emerald)">${best.credit}<small>分</small></div></div></div>
    <div class="kpi-card"><div class="kpi-lbl">最低含费价</div><div><div class="kpi-name">${cheap.name}</div><div class="kpi-num">¥${cheap.price<10?cheap.price.toFixed(2):cheap.price}<small>${cheap.unit}</small></div></div></div>
    <div class="kpi-card"><div class="kpi-lbl">最大实测样本</div><div><div class="kpi-name">${maxN.name}</div><div class="kpi-num">${maxN.sampleN}<small>条</small></div></div></div>
    <div class="kpi-card"><div class="kpi-lbl">平均信用</div><div><div class="kpi-name">${list.length} 个收录项</div><div class="kpi-num">${avg}<small>分</small></div></div></div>
    <div class="kpi-card wide"><div><div class="kpi-lbl">置信度说明</div><div class="kpi-name" style="margin:4px 0 0;">实心圆 n≥100，空心圆为观察样本</div></div><button class="btn btn-soft btn-sm" onclick="switchView('trust')">查看口径</button></div>`;

  document.getElementById('growthList').innerHTML = list.map(it => `<div class="growth-row"><div style="display:flex;align-items:center;gap:8px;"><span class="ava-sm" style="background:${it.color}">${it.abbr}</span><span>${it.name}</span></div><span class="mono" style="font-weight:600;color:${it.growth.startsWith('+')?'var(--emerald)':'var(--ink-3)'}">${it.growth}</span></div>`).join('');
  document.getElementById('rankTableBody').innerHTML = list.map((it, i) => `<tr>
    <td class="mono" style="color:var(--ink-3)">${i+1}</td>
    <td><div style="font-weight:600;">${it.name}</div><div class="mono" style="font-size:11.5px;color:var(--ink-3);">${it.slug}</div></td>
    <td><span class="pill ${it.safe?'pill-emerald':'pill-rose'}">${it.safe?it.tag:'风险提示'}</span></td>
    <td class="mono" style="font-weight:700;color:${it.credit>=80?'var(--emerald)':it.credit<60?'var(--rose)':'var(--ink)'}">${it.credit}</td>
    <td class="mono">¥${it.price<10?it.price.toFixed(2):it.price}${it.unit}</td>
    <td class="mono" style="color:var(--ink-2)">${it.sampleN>=100?'Established':it.sampleN>=20?'Growing':'Limited'} · ${it.sampleN}</td>
    <td><button class="btn btn-ghost btn-sm" onclick="openDetail('${it.id}')">详情 ↗</button></td>
  </tr>`).join('');
  renderScatter(list);
}
function renderScatter(list) {
  const svg = document.getElementById('scatterSvg'); if (!svg) return;
  const maxC = Math.max(...list.map(x => x.price), 0.01) * 1.15;
  const gridCol = getComputedStyle(document.documentElement).getPropertyValue('--grid-line');
  const txtCol = getComputedStyle(document.documentElement).getPropertyValue('--ink-3');
  let lines = '';
  [40, 60, 80, 100].forEach(v => {
    const y = 240 - ((v - 30) / 70) * 205;
    lines += `<line x1="48" y1="${y}" x2="616" y2="${y}" stroke="${gridCol}" stroke-width="1"/><text x="38" y="${y+4}" text-anchor="end" fill="${txtCol}" font-size="11" font-family="JetBrains Mono">${v}</text>`;
  });
  const dots = list.map(it => {
    const x = 68 + (it.price / maxC) * 520;
    const y = Math.min(238, Math.max(32, 240 - ((it.credit - 30) / 70) * 205));
    const est = it.sampleN >= 100;
    const lbl = it.name.includes('·') ? it.name.split('·')[1].trim().split(' ')[0] : it.name.split(' ')[0];
    return `<g style="cursor:pointer" onclick="openDetail('${it.id}')"><circle cx="${x}" cy="${y}" r="${est?8:7}" fill="${est?it.color:'none'}" stroke="${it.color}" stroke-width="2.2"/><text x="${x}" y="${y-13}" text-anchor="middle" fill="${txtCol}" font-size="10.5">${lbl}</text></g>`;
  }).join('');
  svg.innerHTML = `${lines}<text x="330" y="270" text-anchor="middle" fill="${txtCol}" font-size="11">← 更便宜 · 含费成本 (${list[0].unit}) · 更贵 →</text>${dots}`;
}

// ==================== BUSINESS & PRO ====================
function updateBizPreview() {
  const s = document.getElementById('bizSlot').value, d = document.getElementById('bizDur').value;
  const priceMap = { sku:{7:89,30:269}, ann:{7:299,30:899}, relay:{7:199,30:599} };
  const tagMap = { sku:'置顶广告', ann:'顶栏公告广告', relay:'API 推荐广告' };
  const subMap = { sku:'Plus 月付直充 · 30 天质保赔付 · 到手 ¥99.00', ann:'全站顶栏固定 1 席 · 强隔离展示不干扰自然排序', relay:'官转指纹 12/12 · 综合倍率 0.20x · 实时探针' };
  document.getElementById('bpTag').textContent = tagMap[s];
  document.getElementById('bpName').textContent = document.getElementById('bizName').value || '你的品牌';
  document.getElementById('bpSub').textContent = subMap[s];
  document.getElementById('bpPrice').textContent = '¥' + priceMap[s][d].toFixed(2);
}

function previewBooking() {
  const lines = ['品牌：'+$('bpName').textContent, $('bpTag').textContent, $('bizDur').value+' 天', '预算：'+$('bpPrice').textContent];
  previewText('投放意向 · 未预订', lines.join('\n'));
}
function previewDraft(event) {
  event.preventDefault();
  const form = event.target;
  const lines = [...form.querySelectorAll('.field')].map(field =>
    field.querySelector('label').textContent + '：' + field.querySelector('input,textarea,select').value.trim());
  previewText('本地草稿 · 未提交', lines.join('\n'));
}
function previewText(title, text) {
  $('cmTitle').textContent = title;
  const box = document.createElement('textarea');
  box.readOnly = true;
  box.value = text;
  box.rows = 8;
  $('cmBody').replaceChildren(box);
  $('creditModal').showModal();
  box.select();
}
function switchTrust(tab) {
  all('[data-ttab]').forEach(btn => {
    const active = btn.dataset.ttab === tab;
    btn.classList.toggle('active', active);
    $('ttab-'+btn.dataset.ttab).style.display = active ? (tab === 'join' ? 'block' : 'grid') : 'none';
  });
}

// Catalog and offer detail
function toggleSafeOnly() {
  const safe = $('safeSwitch').classList.toggle('on');
  $('safeSwitch').setAttribute('aria-checked', safe);
  renderCatalog();
}
function resetCatalog(cat = 'all', query = '') {
  $('filters').reset();
  $('catalogSearch').value = query;
  $('catalogSort').value = 'price';
  cardsMode = false;
  selectedSku = '';
  $('safeSwitch').classList.add('on');
  $('safeSwitch').setAttribute('aria-checked','true');
  activeCat = cat;
  renderCatalog();
}
function toggleCatalogLayout() {
  cardsMode = !cardsMode;
  renderCatalog();
}
function renderCatalog() {
  const safe = $('safeSwitch').classList.contains('on');
  const minCredit = +$('filters').elements.creditMin.value;
  const range = $('maxPriceRange');
  const limit = range.value === range.max ? Infinity : +range.value;
  $('maxPriceLabel').textContent = limit === Infinity ? '不限' : '≤' + money(limit);
  const sources = all('.flt-src:checked').map(el => el.value);
  const filtered = ITEMS.flatMap(it => it.offers.filter(o => (!safe || o.safe) && sources.includes(o.src) &&
    o.price <= limit && matches(it, $('catalogSearch').value,[o])).map(o => ({it,o})));
  all('[name=creditMin]').forEach(input => {
    input.closest('label').querySelector('em').textContent = filtered.filter(({it,o}) => o.credit >= +input.value && (activeCat==='all'||activeCat===it.cat)).length;
  });
  const select = cat => filtered.filter(({it,o}) => o.credit >= minCredit && (cat === 'all' || cat === it.cat));
  $('catPills').innerHTML = Object.entries(categories).map(([cat,name]) =>
    `<button class="cat-pill ${cat === activeCat ? 'active':''}" onclick="activeCat='${cat}';renderCatalog()">${name}<i>${select(cat).length}</i></button>`).join('');
  const sort = $('catalogSort').value;
  const results = select(activeCat);
  const list = [...new Set(results.map(r => r.it))];
  const board = $('catalogBoard');
  $('layoutBtn').textContent = cardsMode ? '供应商列表' : '资源卡片';
  $('catalogGrid').replaceChildren();
  board.replaceChildren();
  if (!list.length) {
    board.innerHTML = '<div class="empty">暂无匹配报价，请调整关键词或筛选条件。<button class="btn btn-soft btn-sm" onclick="resetCatalog()">重置筛选</button></div>';
    return;
  }
  const offers = it => results.filter(r=>r.it===it).map(r=>r.o);
  if (cardsMode) {
    const cards = list.map(it => {
      const matches = offers(it);
      const price = matches[0].price;
      return {...it,price,offers:matches,credit:Math.max(...matches.map(o=>o.credit)),save:1-price/it.retail};
    });
    cards.sort((a,b) => sort === 'price' ? a.price-b.price : b[sort]-a[sort]);
    $('catalogGrid').innerHTML = cards.map(catalogCard).join('');
    return;
  }
  const it = list.find(it => it.id===selectedSku) || list[0];
  selectedSku = it.id;
  const rows = offers(it);
  if (sort==='credit') rows.sort((a,b)=>b.credit-a.credit);
  board.innerHTML = `<div class="board-head"><label class="sku-picker">选择同款规格<select class="clean-select" onchange="selectedSku=this.value;renderCatalog()" id="skuPicker">
    ${list.map(x=>`<option value="${x.id}" ${x===it?'selected':''}>${x.name} · ${offers(x).length} 家</option>`).join('')}</select></label>
    <a class="detail-link" href="#detail/${it.id}/all">查看全部 ${it.offers.length} 家 →</a></div>` + supplierTable(it,rows);
}

function supplierTable(it, rows) {
  const sources = {indie:'个人店铺',verified:'核验第三方',official:'官方 / 商业云'};
  const prices = rows.map(o=>o.price);
  const low = Math.min(...prices);
  return `<div class="suppliers"><div class="supplier-row col-labels"><span>供应商 · ${rows.length} 家</span><span>交付方式 / 规格</span><span>质保 / SLA</span><span>信用分</span><span>含费到手价</span><span>操作</span></div>
    ${rows.map(o=>{
      const index = it.offers.indexOf(o);
      return `<div class="supplier-row">
        <div class="supplier-name"><span class="vendor-ava" style="--hue:${o.shop.charCodeAt(0)%360}">${o.shop.slice(0,1)}</span><div><strong>${o.shop}</strong><small>${sources[o.src]} · 域名 ${o.domain}</small></div></div>
        <span class="delivery">${o.desc}</span>
        <span class="pill pill-${o.safe?'muted':'rose'}">${o.warranty}</span>
        <button class="score mono ${o.credit>=80?'good':o.credit<60?'bad':''}" onclick="openCredit('${it.id}',${index})">${o.credit} 分</button>
        <div class="supplier-price"><strong class="mono ${o.price===low && o.safe?'good':''}">${money(o.price)}</strong>${it.unit}<small>含手续费 ${money(o.fee)}</small></div>
        <button class="btn btn-soft btn-sm" onclick="showOffer('${it.id}',${index})">看报价 →</button>
      </div>`;
    }).join('')}</div>`;
}

function renderQuick(id) {
  const it = byId(id);
  const picks = {gpt:'ChatGPT Plus',claude:'Claude Pro',cursor:'Cursor Pro',gemini:'Gemini Pro',relayone:'RelayOne API',gpu4090:'RTX 4090',macm4:'Mac mini M4'};
  $('quickPicks').innerHTML = Object.entries(picks).map(([key,label]) => `<button class="cat-pill ${key===id?'active':''}" onclick="renderQuick('${key}')">${label}<i>${byId(key).offers.length}</i></button>`).join('');
  const safe = it.offers.filter(o => o.safe);
  $('homeBoard').innerHTML = supplierTable(it,safe.slice(0,5)) + `<div class="board-foot"><span>优先展示有质保或实测的低价渠道</span><a href="#detail/${id}/all" class="detail-link">查看全部 ${it.offers.length} 家供应商 →</a></div>`;
}
function catalogCard(it) {
  const spec = (label, value, win=false) => `<div><div class="spec-lbl">${label}</div><div class="spec-val ${win?'win':''}">${value}</div></div>`;
  return `<article class="m-card" onclick="openDetail('${it.id}')">
    <div class="m-top"><span class="vendor-ava" style="background:${it.color}">${it.abbr}</span>
      ${it.badge ? `<span class="pill pill-${!it.safe?'rose':it.credit<80?'amber':'emerald'}">${it.badge}</span>`:''}</div>
    <h3 class="m-title">${it.name}</h3><div class="m-slug">${it.slug}</div>
    <p class="m-desc">${it.desc}</p>
    <div class="m-tags"><span class="pill pill-${it.safe?'muted':'rose'}">${it.tag}</span><span class="pill pill-muted mono">${it.offers.length} 家供应商</span></div>
    <div class="m-specs">${spec('筛选后最低',money(it.price)+it.unit,it.offers[0].safe)}${spec('零售参考',money(it.retail))}${spec('最低价渠道',it.offers[0].shop)}${spec('最高信用分',it.credit+'/100',it.credit>=80)}</div>
    <div class="m-hover-bar" onclick="event.stopPropagation()">
      <a class="btn btn-emerald btn-sm" href="#detail/${it.id}">查看报价</a>
      <button class="btn btn-ghost btn-sm" onclick="addToPlan('${it.id}')">配单</button>
      <button class="btn btn-ghost btn-sm" onclick="openCredit('${it.id}')">信用</button>
    </div></article>`;
}
function openCredit(id, index) {
  const it = byId(id), offer = it.offers[index];
  const score = offer?.credit ?? it.credit;
  const stats = offer ? [['域名年龄',offer.domain],['质保 / SLA',offer.warranty],['含费价格',money(offer.price)]] :
    [['样本量','n='+it.sampleN],['指标',it.tag],[it.m2,it.m2v],[it.m3,it.m3v]];
  $('cmTitle').textContent = (offer?.shop || it.name) + ' · 信用明细';
  $('cmBody').innerHTML = `<strong class="mono">${score} / 100</strong><div class="thin-bar"><span style="width:${Number(score)}%"></span></div>` +
    stats.map(([l,v]) => `<div class="growth-row"><span>${l}</span><strong>${v}</strong></div>`).join('') +
    '<p class="hint">演示评分 · 广告不影响自然排名</p>';
  $('creditModal').showModal();
}
function renderDetail(safe) {
  detailSafe = safe;
  const it = current;
  const eligible = it.offers.filter(o => o.safe);
  const shown = safe ? eligible : it.offers;
  $('detTitle').textContent = it.name;
  $('detDesc').textContent = it.desc;
  $('detPills').innerHTML = `<span class="pill pill-muted">演示报价 · ${categories[it.cat]}</span>
    <button class="pill pill-${it.safe?'emerald':'rose'}" onclick="openCredit('${it.id}')">${it.credit} 分 · 看明细</button>`;
  $('watchBtn').textContent = watchPrice(it.id) === null ? '降价提醒' : '取消提醒';
  $('detGoBtn').disabled = !shown.length;
  $('detGoBtn').onclick = () => showOffer(it.id,it.offers.indexOf(shown[0]));
  const anchors = [[safe?'质保 / 实测最低':'全部渠道最低',shown[0]?.price], [it.offRegion,it.offLow], ['零售参考价',it.retail]];
  $('detAnchors').innerHTML = anchors.map(([name,price]) => `<div class="kpi-card"><div class="kpi-lbl">${name}</div>
    <div class="kpi-num">${price == null?'暂无':money(price)+`<small>${it.unit}</small>`}</div></div>`).join('');
  $('detBuckets').innerHTML = `<button class="cat-pill ${safe?'':'active'}" onclick="setDetailScope(false)">全部报价 ${it.offers.length}</button>
    <button class="cat-pill ${safe?'active':''}" onclick="setDetailScope(true)">仅看质保 / 实测 ${eligible.length}</button>`;
  const ad = it.ad;
  $('detOffers').innerHTML = (ad ? `<div class="ad-strip"><div><span class="pill pill-ad">赞助广告</span> <strong>${ad.name}</strong>
    <p class="ad-sub">${ad.desc} · 不参与自然排序</p></div><strong class="mono">${money(ad.price)}</strong></div>` : '') +
    (shown.length ? supplierTable(it,$('detailSort').value==='credit' ? [...shown].sort((a,b)=>b.credit-a.credit) : shown) : '<p class="empty">暂无符合条件的报价</p>');
}
function setDetailScope(safe) {
  history.replaceState(null,'',`#detail/${current.id}/${safe?'safe':'all'}`);
  renderDetail(safe);
}
function showOffer(id,index) {
  const it = byId(id);
  const offer = it.offers[index];
  $('cmTitle').textContent = offer.shop;
  $('cmBody').innerHTML = `<p>${it.name} · ${offer.warranty}</p><p class="growth-row">${offer.desc}</p>
    <p class="mono">${money(offer.price-offer.fee)} + ${money(offer.fee)} 手续费 = ${money(offer.price)}${it.unit}</p>
    <p class="hint">演示报价 · ${offer.credit} 分 · 零售参考 ${money(it.retail)}${it.unit}</p>
    <button class="btn btn-mint" onclick="addToPlan('${id}',${index})">选这家配单 →</button>`;
  $('creditModal').showModal();
}
function watchPrice(id) {
  try { return localStorage.getItem('tp:watch:'+id); } catch { return null; }
}
function toggleWatch() {
  const key = 'tp:watch:'+current.id;
  const enable = watchPrice(current.id) === null;
  try {
    if (enable) localStorage.setItem(key,current.price);
    else localStorage.removeItem(key);
    $('watchBtn').textContent = enable ? '取消提醒' : '降价提醒';
    showToast(enable ? '已关注目录价，下次访问本站时检查降价' : '已取消提醒');
  } catch { showToast('浏览器未允许本地存储'); }
}

function renderHome() {
  const promo = byId('cursor');
  $('promoOffer').textContent = `${promo.name} ${money(promo.price)} · 省 ${promo.save}%`;
  const shops = ITEMS.flatMap(it=>it.offers.map(o=>o.shop));
  $('marketStats').textContent = `${new Set(shops).size} 家供应商 · ${shops.length} 条演示报价`;
  renderQuick('gpt');
  $('homeSubscriptions').innerHTML = ['gpt','claude','cursor'].map(byId).map(it => `<button class="calc-row selected" aria-pressed="true" data-id="${it.id}" onclick="recalcHome(this)">
    <span><strong>${it.name}</strong><small>官价 ${money(it.retail)} → 含费 ${money(it.price)}</small></span><span class="pill pill-emerald mono">-${it.save}%</span></button>`).join('');
  $('macBenchSel').innerHTML = ITEMS.filter(it=>it.cat==='api').map(it=>`<option value="${it.id}">${it.name} · ${it.credit} 分 · ${it.tag}</option>`).join('');
  recalcHome();
  renderMarquee();
}

async function init() {
  try {
    const res = await fetch('products.json',{cache:'no-cache'});
    if (!res.ok) throw new Error(res.status);
    ITEMS = readCatalog(await res.text());
    $('themeBtn').textContent = document.documentElement.dataset.theme === 'dark' ? '浅色' : '深色';
    renderHome();
    renderCatalog();
    renderRankings();
    initCompare();
    updateBizPreview();
    window.addEventListener('hashchange', route);
    route();
    const drops = ITEMS.filter(it => it.price < Number(watchPrice(it.id)));
    if (drops.length) showToast('关注的资源已降价：'+drops.map(it=>it.name).join('、'));
  } catch (error) {
    console.error(error);
    $('loadError').hidden = false;
    document.querySelector('main').hidden = true;
  }
}
init();
