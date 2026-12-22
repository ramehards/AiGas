const selectedOffers = new Map();
const presets = {
  indie: { sub:'cursor', api:40, gpu:0, mac:'macm4', policy:'balanced' },
  agent: { sub:'claude', api:80, gpu:0, mac:'macm4', policy:'balanced' },
  media: { sub:'gpt', api:50, gpu:120, mac:'', policy:'balanced' },
  team: { sub:'gpt', api:150, gpu:60, mac:'macpro', policy:'compliant' }
};
const policies = {
  balanced: ['relayone','gpu4090'],
  cheapest: ['cloudbridge','gpuindie'],
  compliant: ['deepgate','gpua100']
};

function initCompare() {
  const resources = cat => ITEMS.filter(it => it.cat === cat);
  const subscriptions = resources('sub').map(it => `<label><input type="checkbox" value="${it.id}"> ${it.name}</label>`).join('');
  const select = cat => `<label class="field">${categories[cat]}<select id="plan-${cat}">
    ${cat==='mac'?'<option value="">不使用</option>':''}
    ${resources(cat).map(it => `<option value="${it.id}">${it.name} · ${money(it.price)}${it.unit}</option>`).join('')}
    </select></label>`;
  $('planFields').innerHTML = `<div class="plan-subs">${subscriptions}</div>` + ['api','gpu','mac'].map(select).join('');
  $('planFields').addEventListener('change', e => {
    $('cmpScenario').value = 'custom';
    if (['plan-api','plan-gpu'].includes(e.target.id)) $('inPolicy').value = 'custom';
    renderCompare();
  });
  applyCmpScenario();
}

function applyCmpScenario() {
  const preset = presets[$('cmpScenario').value];
  if (!preset) { $('planDetails').open = true; return; }
  selectedOffers.clear();
  all('.plan-subs input').forEach(el => el.checked = el.value === preset.sub);
  $('inApiUsd').value = preset.api;
  $('inGpuHrs').value = preset.gpu;
  $('plan-mac').value = preset.mac;
  $('inPolicy').value = preset.policy;
  applyPolicy();
}
function applyPolicy() {
  const policy = policies[$('inPolicy').value];
  if (policy) [$('plan-api').value, $('plan-gpu').value] = policy;
  else $('planDetails').open = true;
  renderCompare();
}
function useHomePlan() {
  selectedOffers.clear();
  const ids = all('.calc-row.selected').map(el => el.dataset.id);
  all('.plan-subs input').forEach(el => el.checked = ids.includes(el.value));
  $('inApiUsd').value = $('inGpuHrs').value = 0;
  $('plan-mac').value = '';
  showCustomPlan();
}
function addToPlan(id,index) {
  if (index == null) selectedOffers.delete(id);
  else selectedOffers.set(id,byId(id).offers[index]);
  const { cat } = byId(id);
  if (cat === 'sub') document.querySelector(`.plan-subs input[value="${id}"]`).checked = true;
  else {
    $('plan-'+cat).value = id;
    if (cat !== 'mac') $('inPolicy').value = 'custom';
    if (cat === 'gpu' && !$('inGpuHrs').valueAsNumber) $('inGpuHrs').value = 1;
    if (cat === 'api' && !$('inApiUsd').valueAsNumber) $('inApiUsd').value = 1;
  }
  showCustomPlan();
}
function showCustomPlan() {
  $('cmpScenario').value = 'custom';
  $('planDetails').open = true;
  renderCompare();
  switchView('compare');
}

function quantity(id) {
  const field = $(id);
  const n = Math.min(+field.max, Math.max(+field.min, field.valueAsNumber || 0));
  if (field.value && field.valueAsNumber !== n) field.value = n;
  return n;
}

// Calculate in cents. Each side uses the same quantities and reference SKU.
function monthlyBill() {
  const rows = [];
  function add(item, qty, suffix='') {
    if (!item || !qty) return;
    const offer = selectedOffers.get(item.id) || item.offers.find(o=>o.safe) || item.offers[0];
    item = {...item, price:offer.price, safe:offer.safe, credit:offer.credit};
    rows.push({item, label:item.name + suffix, shop:offer.shop,
      cost:Math.round(item.price*100*qty), retail:Math.round(item.retail*100*qty)});
  }
  all('.plan-subs input:checked').forEach(el => add(byId(el.value),1));
  const usd = quantity('inApiUsd'), hours = quantity('inGpuHrs');
  add(byId($('plan-api').value),usd,` × $${usd}`);
  add(byId($('plan-gpu').value),hours,` × ${hours}h`);
  add(byId($('plan-mac').value),1);
  const fees = Math.round(rows.reduce((sum,r) => sum + r.retail * ({sub:0.03,api:0.04}[r.item.cat] || 0),0));
  const cost = rows.reduce((sum,r) => sum+r.cost,0);
  const retail = rows.reduce((sum,r) => sum+r.retail,fees);
  return {rows,fees,cost,retail,diff:retail-cost};
}

function renderCompare() {
  const bill = monthlyBill();
  const {rows,fees,diff,retail} = bill;
  const column = key => {
    const opt = key === 'cost';
    const line = (name,rate,amount) => `<div class="cmp-row"><span>${name}</span><span class="right">${rate}</span><span class="right ${opt?'win-num':''}">${money(amount/100)}</span></div>`;
    return `<div class="cmp-col"><div class="cmp-brand"><div class="cmp-brand-ico">${opt?'TP':'RT'}</div><h3>${opt?'TokenPulse 组合':'常规直购参考'}</h3></div>
      <div class="cmp-row head"><span>资源项</span><span class="right">单价口径</span><span class="right">每月费用</span></div>
      ${rows.map(r => line(r.label+(opt?`<small>${r.shop}</small>`:''),money(opt?r.item.price:r.item.retail)+r.item.unit,r[key])).join('')}
      ${line('通道手续费',opt?'已含':'订阅 3% · API 4%',opt?0:fees)}
      <div class="cmp-total-wrap">每月合计<span class="cmp-total-num ${opt?'mint':''}">${money(bill[key]/100)}</span></div></div>`;
  };
  $('cmpProviders').innerHTML = column('cost')+column('retail');
  $('cmpSavingsBanner').innerHTML = `每月少支出 <span>${money(diff/100)}</span> · 费用降低 <span>${retail?(100*diff/retail).toFixed(1):0}%</span>`;
  const warning = rows.some(r => !r.item.safe) ? '含未通过质保 / 实测筛选的资源 · ' : '';
  $('cmpFootNote').textContent = rows.length ? `${warning}组合最低信用分 ${Math.min(...rows.map(r=>r.item.credit))} · 年预计节省 ${money(diff*12/100)}` : '请选择至少一项资源或填写用量';
}

async function copyPlan() {
  const {rows,cost,retail,diff} = monthlyBill();
  if (!rows.length) return showToast('请先选择资源');
  const text = ['TokenPulse 月度配单 · 演示估算', ...rows.map(r => `${r.label}（${r.shop}）：${money(r.cost/100)}`),
    `合计 ${money(cost/100)}，常规直购 ${money(retail/100)}，每月省 ${money(diff/100)}`, $('cmpFootNote').textContent].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    showToast('已复制配单方案');
  } catch { previewText('请手动复制配单方案',text); }
}
