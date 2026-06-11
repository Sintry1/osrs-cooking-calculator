// OSRS Cooking Profit Calculator
// Assumes the player wears the Cooking cape (level 99) and therefore never burns food.
// Profit per item = (cooked/finished price - 2% GE tax) - cost of the raw ingredient(s).
//
// "Raw ingredient(s)" is the cost of the LAST assembly step. For a simple cook that is just
// the raw item (e.g. Raw lobster). For multi-part foods (e.g. Tuna potato) it is the sum of the
// items combined in the final step (Potato with butter + Tuna and corn), each bought off the GE.

const API_URL = 'https://prices.runescape.wiki/api/v1/osrs/latest';

// GE tax: 2% of the sale price, rounded down. Items under 50 gp are exempt. Capped at 5,000,000 gp/item.
const GE_TAX_RATE = 0.02;
const GE_TAX_EXEMPT_BELOW = 50;
const GE_TAX_CAP = 5_000_000;

// COOKING_DATA — every cookable food that can be made on a range or fire (no iron spit).
// { name, cat, lvl, hp, product: <cooked item id>, inputs: [[id, label], ...] }
// Each input is bought off the GE; inputs summed give the "raw cost". All IDs verified against
// the OSRS Wiki price mapping. Iron-spit foods (bird/beast meat, rabbit, chompy, jubbly) and
// non-tradeable foods (lava eel) are intentionally excluded.
const COOKING_DATA = [
    // ---- Fish & shellfish (cooked on a range/fire) ----
    { name: 'Shrimps',      cat: 'Fish', lvl: 1,  hp: 3,  product: 315,   inputs: [[317,   'Raw shrimps']] },
    { name: 'Anchovies',    cat: 'Fish', lvl: 1,  hp: 1,  product: 319,   inputs: [[321,   'Raw anchovies']] },
    { name: 'Sardine',      cat: 'Fish', lvl: 1,  hp: 4,  product: 325,   inputs: [[327,   'Raw sardine']] },
    { name: 'Herring',      cat: 'Fish', lvl: 5,  hp: 5,  product: 347,   inputs: [[345,   'Raw herring']] },
    { name: 'Mackerel',     cat: 'Fish', lvl: 10, hp: 6,  product: 355,   inputs: [[353,   'Raw mackerel']] },
    { name: 'Trout',        cat: 'Fish', lvl: 15, hp: 7,  product: 333,   inputs: [[335,   'Raw trout']] },
    { name: 'Cod',          cat: 'Fish', lvl: 18, hp: 7,  product: 339,   inputs: [[341,   'Raw cod']] },
    { name: 'Pike',         cat: 'Fish', lvl: 20, hp: 8,  product: 351,   inputs: [[349,   'Raw pike']] },
    { name: 'Salmon',       cat: 'Fish', lvl: 25, hp: 9,  product: 329,   inputs: [[331,   'Raw salmon']] },
    { name: 'Slimy eel',    cat: 'Fish', lvl: 28, hp: 10, product: 3381,  inputs: [[3379,  'Raw slimy eel']] },
    { name: 'Tuna',         cat: 'Fish', lvl: 30, hp: 10, product: 361,   inputs: [[359,   'Raw tuna']] },
    { name: 'Karambwan',    cat: 'Fish', lvl: 30, hp: 18, product: 3144,  inputs: [[3142,  'Raw karambwan']] },
    { name: 'Rainbow fish', cat: 'Fish', lvl: 35, hp: 11, product: 10136, inputs: [[10138, 'Raw rainbow fish']] },
    { name: 'Cave eel',     cat: 'Fish', lvl: 38, hp: 11, product: 5003,  inputs: [[5001,  'Raw cave eel']] },
    { name: 'Lobster',      cat: 'Fish', lvl: 40, hp: 12, product: 379,   inputs: [[377,   'Raw lobster']] },
    { name: 'Bass',         cat: 'Fish', lvl: 43, hp: 13, product: 365,   inputs: [[363,   'Raw bass']] },
    { name: 'Swordfish',    cat: 'Fish', lvl: 45, hp: 14, product: 373,   inputs: [[371,   'Raw swordfish']] },
    { name: 'Monkfish',     cat: 'Fish', lvl: 62, hp: 16, product: 7946,  inputs: [[7944,  'Raw monkfish']] },
    { name: 'Shark',        cat: 'Fish', lvl: 80, hp: 20, product: 385,   inputs: [[383,   'Raw shark']] },
    { name: 'Sea turtle',   cat: 'Fish', lvl: 82, hp: 21, product: 397,   inputs: [[395,   'Raw sea turtle']] },
    { name: 'Halibut',      cat: 'Fish', lvl: 83, hp: 20, product: 32336, inputs: [[32333, 'Raw halibut']] },
    { name: 'Anglerfish',   cat: 'Fish', lvl: 84, hp: 22, product: 13441, inputs: [[13439, 'Raw anglerfish']] },
    { name: 'Dark crab',    cat: 'Fish', lvl: 90, hp: 22, product: 11936, inputs: [[11934, 'Raw dark crab']] },
    { name: 'Manta ray',    cat: 'Fish', lvl: 91, hp: 22, product: 391,   inputs: [[389,   'Raw manta ray']] },

    // ---- Sailing / deep-sea seafood (cooked on a range/fire) ----
    { name: 'Red crab meat',     cat: 'Fish', lvl: 21, hp: 8,  product: 31689, inputs: [[31686, 'Raw red crab meat']] },
    { name: 'Blue crab meat',    cat: 'Fish', lvl: 48, hp: 14, product: 31695, inputs: [[31692, 'Raw blue crab meat']] },
    { name: 'Swordtip squid',    cat: 'Fish', lvl: 56, hp: 15, product: 31556, inputs: [[31553, 'Raw swordtip squid']] },
    { name: 'Giant krill',       cat: 'Fish', lvl: 69, hp: 17, product: 32312, inputs: [[32309, 'Raw giant krill']] },
    { name: 'Jumbo squid',       cat: 'Fish', lvl: 71, hp: 17, product: 31564, inputs: [[31561, 'Raw jumbo squid']] },
    { name: 'Haddock',           cat: 'Fish', lvl: 73, hp: 18, product: 32320, inputs: [[32317, 'Raw haddock']] },
    { name: 'Rainbow crab meat', cat: 'Fish', lvl: 77, hp: 19, product: 31703, inputs: [[31700, 'Raw rainbow crab meat']] },
    { name: 'Yellowfin',         cat: 'Fish', lvl: 79, hp: 19, product: 32328, inputs: [[32325, 'Raw yellowfin']] },
    { name: 'Bluefin',           cat: 'Fish', lvl: 87, hp: 22, product: 32344, inputs: [[32341, 'Raw bluefin']] },
    { name: 'Marlin',            cat: 'Fish', lvl: 91, hp: 24, product: 32352, inputs: [[32349, 'Raw marlin']] },

    // ---- Meat (cooked on a range/fire) ----
    { name: 'Cooked meat (beef)', cat: 'Meat', lvl: 1, hp: 3, product: 2142, inputs: [[2132, 'Raw beef']] },
    { name: 'Cooked meat (rat)',  cat: 'Meat', lvl: 1, hp: 3, product: 2142, inputs: [[2134, 'Raw rat meat']] },
    { name: 'Cooked meat (bear)', cat: 'Meat', lvl: 1, hp: 3, product: 2142, inputs: [[2136, 'Raw bear meat']] },
    { name: 'Cooked chicken',     cat: 'Meat', lvl: 1, hp: 3, product: 2140, inputs: [[2138, 'Raw chicken']] },

    // ---- Hunter meats cooked directly on a range/fire (Varlamore "Hunters' Rumours" creatures; no iron spit) ----
    { name: 'T-bone steak',       cat: 'Meat', lvl: 13, hp: 9,  product: 33109, inputs: [[33106, 'Raw t-bone steak']] },
    { name: 'Wild kebbit',        cat: 'Meat', lvl: 23, hp: 8,  product: 29128, inputs: [[29104, 'Raw wild kebbit']] },
    { name: 'Larupia',            cat: 'Meat', lvl: 31, hp: 11, product: 29146, inputs: [[29122, 'Raw larupia']] },
    { name: 'Barb-tailed kebbit', cat: 'Meat', lvl: 32, hp: 12, product: 29131, inputs: [[29101, 'Raw barb-tailed kebbit']] },
    { name: 'Graahk',             cat: 'Meat', lvl: 41, hp: 14, product: 29149, inputs: [[29119, 'Raw graahk']] },
    { name: 'Kyatt',              cat: 'Meat', lvl: 51, hp: 17, product: 29152, inputs: [[29125, 'Raw kyatt']] },
    { name: 'Pyre fox',           cat: 'Meat', lvl: 59, hp: 19, product: 29137, inputs: [[29110, 'Raw pyre fox']] },
    { name: 'Sunlight antelope',  cat: 'Meat', lvl: 68, hp: 21, product: 29140, inputs: [[29116, 'Raw sunlight antelope']] },
    { name: 'Dashing kebbit',     cat: 'Meat', lvl: 82, hp: 23, product: 29134, inputs: [[29107, 'Raw dashing kebbit']] },
    { name: 'Moonlight antelope', cat: 'Meat', lvl: 92, hp: 26, product: 29143, inputs: [[29113, 'Raw moonlight antelope']] },

    // ---- Potato dishes (multi-part: cost = sum of the final assembly step's components) ----
    { name: 'Baked potato',       cat: 'Potato', lvl: 7,  hp: 4,  product: 6701, inputs: [[1942, 'Potato']] },
    { name: 'Potato with butter', cat: 'Potato', lvl: 39, hp: 14, product: 6703, inputs: [[6701, 'Baked potato'], [6697, 'Pat of butter']] },
    { name: 'Potato with cheese', cat: 'Potato', lvl: 47, hp: 16, product: 6705, inputs: [[6701, 'Baked potato'], [1985, 'Cheese']] },
    { name: 'Chilli potato',      cat: 'Potato', lvl: 41, hp: 14, product: 7054, inputs: [[6703, 'Potato with butter'], [7062, 'Chilli con carne']] },
    { name: 'Egg potato',         cat: 'Potato', lvl: 51, hp: 16, product: 7056, inputs: [[6703, 'Potato with butter'], [7064, 'Egg and tomato']] },
    { name: 'Mushroom potato',    cat: 'Potato', lvl: 64, hp: 20, product: 7058, inputs: [[6703, 'Potato with butter'], [7066, 'Mushroom & onion']] },
    { name: 'Tuna potato',        cat: 'Potato', lvl: 68, hp: 22, product: 7060, inputs: [[6703, 'Potato with butter'], [7068, 'Tuna and corn']] },

    // ---- Pies (cook an uncooked pie -> cooked pie). Two sourcing options:
    //      `inputs`  = buy the components (pie shell + filling) and assemble the raw pie yourself.
    //      `rawAlt`  = just buy the ready-made raw/uncooked pie off the GE. ----
    { name: 'Redberry pie',    cat: 'Pie', lvl: 10, hp: 5,  product: 2325,  rawAlt: [2321,  'Uncooked berry pie'],       inputs: [[2315, 'Pie shell'], [1951, 'Redberries']] },
    { name: 'Meat pie',        cat: 'Pie', lvl: 20, hp: 6,  product: 2327,  rawAlt: [2319,  'Uncooked meat pie'],        inputs: [[2315, 'Pie shell'], [2142, 'Cooked meat']] },
    { name: 'Apple pie',       cat: 'Pie', lvl: 30, hp: 7,  product: 2323,  rawAlt: [2317,  'Uncooked apple pie'],       inputs: [[2315, 'Pie shell'], [1955, 'Cooking apple']] },
    { name: 'Garden pie',      cat: 'Pie', lvl: 34, hp: 6,  product: 7178,  rawAlt: [7176,  'Raw garden pie'],           inputs: [[2315, 'Pie shell'], [1982, 'Tomato'], [1957, 'Onion'], [1965, 'Cabbage']] },
    { name: 'Fish pie',        cat: 'Pie', lvl: 47, hp: 6,  product: 7188,  rawAlt: [7186,  'Raw fish pie'],             inputs: [[2315, 'Pie shell'], [333, 'Trout'], [339, 'Cod'], [1942, 'Potato']] },
    { name: 'Botanical pie',   cat: 'Pie', lvl: 52, hp: 7,  product: 19662, rawAlt: [19656, 'Uncooked botanical pie'],   inputs: [[2315, 'Pie shell'], [19653, 'Golovanova fruit top']] },
    { name: 'Mushroom pie',    cat: 'Pie', lvl: 60, hp: 8,  product: 21690, rawAlt: [21684, 'Uncooked mushroom pie'],    inputs: [[2315, 'Pie shell'], [21626, 'Sulliuscep cap']] },
    { name: 'Admiral pie',     cat: 'Pie', lvl: 70, hp: 8,  product: 7198,  rawAlt: [7196,  'Raw admiral pie'],          inputs: [[2315, 'Pie shell'], [329, 'Salmon'], [361, 'Tuna'], [1942, 'Potato']] },
    { name: 'Dragonfruit pie', cat: 'Pie', lvl: 73, hp: 10, product: 22795, rawAlt: [22789, 'Uncooked dragonfruit pie'], inputs: [[2315, 'Pie shell'], [22929, 'Dragonfruit']] },
    { name: 'Wild pie',        cat: 'Pie', lvl: 85, hp: 11, product: 7208,  rawAlt: [7206,  'Raw wild pie'],             inputs: [[2315, 'Pie shell'], [2136, 'Raw bear meat'], [2876, 'Raw chompy'], [3226, 'Raw rabbit']] },
    { name: 'Summer pie',      cat: 'Pie', lvl: 95, hp: 11, product: 7218,  rawAlt: [7216,  'Raw summer pie'],           inputs: [[2315, 'Pie shell'], [5504, 'Strawberry'], [5982, 'Watermelon'], [1955, 'Cooking apple']] },

    // ---- Pizzas (add a topping to a Plain pizza; 2 ingredients) ----
    { name: 'Meat pizza',      cat: 'Pizza', lvl: 45, hp: 16, product: 2293, inputs: [[2289, 'Plain pizza'], [2142, 'Cooked meat']] },
    { name: 'Anchovy pizza',   cat: 'Pizza', lvl: 55, hp: 18, product: 2297, inputs: [[2289, 'Plain pizza'], [319,  'Anchovies']] },
    { name: 'Pineapple pizza', cat: 'Pizza', lvl: 65, hp: 22, product: 2301, inputs: [[2289, 'Plain pizza'], [2118, 'Pineapple ring']] },

    // ---- Other (bread, vegetable, wine, chocolate cake) ----
    { name: 'Bread',           cat: 'Other', lvl: 1,  hp: 5,  product: 2309, inputs: [[2307, 'Bread dough']] },
    { name: 'Cooked sweetcorn', cat: 'Other', lvl: 28, hp: 10, product: 5988, inputs: [[5986, 'Sweetcorn']] },
    { name: 'Jug of wine',     cat: 'Other', lvl: 35, hp: 11, product: 1993, inputs: [[1987, 'Grapes'], [1937, 'Jug of water']] },
    { name: 'Chocolate cake',  cat: 'Other', lvl: 50, hp: 15, product: 1897, inputs: [[1891, 'Cake'], [1973, 'Chocolate bar']] },
];

// Global state
let priceData = {};
let foods = [];
let currentSort = 'profit';
let currentCategory = 'all';

// DOM Elements
const refreshBtn = document.getElementById('refreshBtn');
const statusText = document.getElementById('statusText');
const lastUpdated = document.getElementById('lastUpdated');
const loadingSpinner = document.getElementById('loadingSpinner');
const foodContainer = document.getElementById('foodContainer');
const errorMessage = document.getElementById('errorMessage');
const sortSelect = document.getElementById('sortSelect');
const categorySelect = document.getElementById('categorySelect');
const bestDisplay = document.getElementById('bestDisplay');
const installPrompt = document.getElementById('installPrompt');
const installBtn = document.getElementById('installBtn');
const dismissInstall = document.getElementById('dismissInstall');

let deferredPrompt;

// Event Listeners
refreshBtn.addEventListener('click', loadPrices);
sortSelect.addEventListener('change', (e) => { currentSort = e.target.value; render(); });
categorySelect.addEventListener('change', (e) => { currentCategory = e.target.value; render(); });

// PWA install handlers
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    setTimeout(() => { if (installPrompt) installPrompt.classList.remove('hidden'); }, 3000);
});
if (installBtn) {
    installBtn.addEventListener('click', async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            await deferredPrompt.userChoice;
            deferredPrompt = null;
            installPrompt.classList.add('hidden');
        }
    });
}
if (dismissInstall) {
    dismissInstall.addEventListener('click', () => installPrompt.classList.add('hidden'));
}

// ---- Pricing helpers ----
function getPrice(itemId) {
    const item = priceData[itemId.toString()];
    if (!item) return null;
    const high = item.high || 0;
    const low = item.low || 0;
    if (high && low) return Math.floor((high + low) / 2);
    return high || low || null;
}

// GE tax taken from the seller on the cooked/finished item.
function geTax(price) {
    if (price < GE_TAX_EXEMPT_BELOW) return 0;
    return Math.min(Math.floor(price * GE_TAX_RATE), GE_TAX_CAP);
}

function formatGP(amount) {
    if (amount === null || amount === undefined) return 'N/A';
    return Math.round(amount).toLocaleString() + ' gp';
}

function formatProfit(profit) {
    if (profit === null || profit === undefined) return 'N/A';
    const r = Math.round(profit);
    return (r >= 0 ? '+' : '') + r.toLocaleString() + ' gp';
}

function formatROI(roi) {
    if (roi === null || roi === undefined) return 'N/A';
    return (roi >= 0 ? '+' : '') + roi.toFixed(1) + '%';
}

// ---- Core calculation ----
// Build one sourcing "method": a set of inputs you buy, with its cost/profit/ROI.
// Returns null if any input price is unavailable.
function buildMethod(label, inputDefs, netSale) {
    const inputs = inputDefs.map(([id, lbl]) => ({ id, label: lbl, price: getPrice(id) }));
    if (inputs.some(i => i.price === null)) return null;
    const cost = inputs.reduce((sum, i) => sum + i.price, 0);
    const profit = netSale - cost;
    const roi = cost > 0 ? (profit / cost * 100) : 0;
    return { label, inputs, cost, profit, roi };
}

function processFoods() {
    foods = [];

    COOKING_DATA.forEach((f) => {
        const cookedPrice = getPrice(f.product);
        if (cookedPrice === null) return;

        const tax = geTax(cookedPrice);
        const netSale = cookedPrice - tax;

        // Method 1: buy the components and assemble from scratch.
        // Method 2 (pies only): buy the ready-made raw pie instead.
        const methods = [];
        const fromComponents = buildMethod(f.rawAlt ? 'From ingredients' : 'Cook', f.inputs, netSale);
        if (fromComponents) methods.push(fromComponents);
        if (f.rawAlt) {
            const fromRaw = buildMethod('Buy raw pie', [f.rawAlt], netSale);
            if (fromRaw) methods.push(fromRaw);
        }
        if (methods.length === 0) return;

        // Headline figures use whichever sourcing method is most profitable.
        const best = methods.reduce((a, b) => (b.profit > a.profit ? b : a));

        foods.push({
            ...f,
            cookedPrice,
            tax,
            netSale,
            methods,
            bestLabel: best.label,
            rawCost: best.cost,
            profit: best.profit,
            roi: best.roi,
        });
    });
}

function getVisibleFoods() {
    let list = foods.slice();
    if (currentCategory !== 'all') {
        list = list.filter(f => f.cat === currentCategory);
    }
    switch (currentSort) {
        case 'profit': list.sort((a, b) => b.profit - a.profit); break;
        case 'roi':    list.sort((a, b) => b.roi - a.roi); break;
        case 'name':   list.sort((a, b) => a.name.localeCompare(b.name)); break;
        case 'level':  list.sort((a, b) => a.lvl - b.lvl); break;
    }
    return list;
}

const CAT_LABELS = {
    Fish: '🐟 Fish', Meat: '🥩 Meat', Potato: '🥔 Potato',
    Pie: '🥧 Pie', Pizza: '🍕 Pizza', Other: '🍽️ Other',
};

function render() {
    const list = getVisibleFoods();
    foodContainer.innerHTML = '';
    list.forEach(f => foodContainer.appendChild(createFoodCard(f)));

    // Header badge: best profit currently visible
    if (list.length > 0) {
        const best = list.reduce((a, b) => (b.profit > a.profit ? b : a));
        bestDisplay.textContent = `Best: ${best.name} (${formatProfit(best.profit)})`;
    } else {
        bestDisplay.textContent = '—';
    }
}

function createFoodCard(f) {
    const card = document.createElement('div');
    card.className = `food-card ${f.profit >= 0 ? 'profitable' : 'unprofitable'}`;

    // Inventory load: 28 slots per trip, but a multi-part food consumes one slot per
    // input item, so you can only make floor(28 / inputs) of it per inventory.
    const bestMethod = f.methods.find(m => m.label === f.bestLabel) || f.methods[0];
    const itemsPerInv = Math.floor(28 / bestMethod.inputs.length);
    const perInventory = f.profit * itemsPerInv;

    // One row per sourcing method. With a single method we show a compact line;
    // with two (pies) we show both and mark the cheaper "best" one.
    const methodRows = f.methods.map(m => {
        const breakdown = m.inputs.map(i => `${i.label} (${formatGP(i.price)})`).join(' + ');
        const isBest = f.methods.length > 1 && m.label === f.bestLabel;
        return `
            <div class="method-row ${isBest ? 'method-best' : ''}">
                <div class="method-head">
                    <span class="method-label">${m.label}${isBest ? ' ★' : ''}</span>
                    <span class="method-profit ${m.profit >= 0 ? 'profit-positive' : 'profit-negative'}">${formatProfit(m.profit)}</span>
                </div>
                <div class="method-detail">${breakdown} = ${formatGP(m.cost)} · ROI ${formatROI(m.roi)}</div>
            </div>`;
    }).join('');

    card.innerHTML = `
        <div class="food-header">
            <h2 class="food-name">${f.name}
                <span class="cat-badge">${CAT_LABELS[f.cat] || f.cat}</span>
                <span class="level-req">Lv.${f.lvl}</span>
            </h2>
            <div class="food-profit ${f.profit >= 0 ? 'profit-positive' : 'profit-negative'}">
                ${formatProfit(f.profit)}
            </div>
        </div>

        <div class="food-methods">${methodRows}</div>

        <div class="food-details">
            <div class="detail-item">
                <span class="detail-label">Cooked price</span>
                <span class="detail-value">${formatGP(f.cookedPrice)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">GE tax (2%)</span>
                <span class="detail-value">−${formatGP(f.tax)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Net sale</span>
                <span class="detail-value">${formatGP(f.netSale)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Best cost</span>
                <span class="detail-value">${formatGP(f.rawCost)}</span>
            </div>
        </div>

        <div class="food-footer">
            <span class="roi-badge ${f.roi >= 0 ? 'roi-positive' : 'roi-negative'}">
                ROI: ${formatROI(f.roi)}
            </span>
            <span class="meta-text">
                ${f.hp} HP · ${formatProfit(perInventory)}/inv (${itemsPerInv})
            </span>
        </div>
    `;

    return card;
}

// ---- Load ----
async function loadPrices() {
    try {
        setLoading(true);
        errorMessage.classList.add('hidden');
        foodContainer.innerHTML = '';
        statusText.textContent = 'Fetching prices...';

        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Failed to fetch prices');

        const data = await response.json();
        priceData = data.data || {};

        processFoods();
        render();

        const now = new Date();
        lastUpdated.textContent = `Updated: ${now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
        statusText.textContent = `${foods.length} foods priced`;
        setLoading(false);
    } catch (error) {
        console.error('Error loading prices:', error);
        setLoading(false);
        errorMessage.classList.remove('hidden');
        statusText.textContent = 'Failed to load prices';
    }
}

function setLoading(isLoading) {
    if (isLoading) {
        refreshBtn.classList.add('loading');
        refreshBtn.disabled = true;
        loadingSpinner.classList.remove('hidden');
    } else {
        refreshBtn.classList.remove('loading');
        refreshBtn.disabled = false;
        loadingSpinner.classList.add('hidden');
    }
}

// Register Service Worker for PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./service-worker.js')
            .then(reg => console.log('ServiceWorker registered:', reg))
            .catch(err => console.log('ServiceWorker registration failed:', err));
    });
}

// Load prices on app start
window.addEventListener('load', loadPrices);

// Pull to refresh
let touchStartY = 0, touchEndY = 0;
document.addEventListener('touchstart', (e) => { touchStartY = e.touches[0].clientY; });
document.addEventListener('touchmove', (e) => { touchEndY = e.touches[0].clientY; });
document.addEventListener('touchend', () => {
    if (touchEndY - touchStartY > 100 && window.scrollY === 0) loadPrices();
});
