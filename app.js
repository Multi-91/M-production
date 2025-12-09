// app.js
const API_BASE = 'https://script.google.com/macros/s/AKfycbxc7uytd-vQLY9aZLJ0Gs1xu8XW8fcjYx3fQovL847c0Iwi-Xmk8eS6dOtPqX9WEzrG/exec';
const API_TOKEN = 'AIzaSyBVESKRpksT-UqBS8OJnntFJE_hiG0Ck0k';

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.add('d-none'));
  document.getElementById(id).classList.remove('d-none');
}

async function apiGet(entity, params={}) {
  const url = new URL(API_BASE);
  url.searchParams.set('token', API_TOKEN);
  url.searchParams.set('entity', entity);
  url.searchParams.set('action', params.action || 'list');
  if (params.id) url.searchParams.set('id', params.id);
  if (params.range) url.searchParams.set('range', params.range);
  const res = await fetch(url);
  const json = await res.json();
  if (!json.ok) throw new Error(json.error);
  return json.data;
}

async function apiPost(body) {
  const res = await fetch(API_BASE, {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({...body, token: API_TOKEN})
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error);
  return json.data;
}

// ====== Render awal ======
document.addEventListener('DOMContentLoaded', async () => {
  showPage('dashboard');
  await Promise.all([loadDashboard(), loadProducts(), loadCustomers(), loadTransactions(), loadPayments()]);
});

// ====== Dashboard & Charts ======
let salesChart, topProductsChart;
async function loadDashboard() {
  const report = await apiGet('Transactions', {action:'report', range:'day'});
  const labels = Object.keys(report.totals).sort();
  const values = labels.map(k => report.totals[k]);

  const ctx1 = document.getElementById('salesChart').getContext('2d');
  salesChart && salesChart.destroy();
  salesChart = new Chart(ctx1, {
    type: 'line',
    data: { labels, datasets:[{ label:'Penjualan Harian', data: values, borderColor:'#0d6efd', fill:false }] },
    options: { responsive:true, plugins:{ legend:{ display:true } } }
  });

  const top = report.topProducts;
  const labels2 = top.map(x => x.product_id);
  const values2 = top.map(x => x.qty);
  const ctx2 = document.getElementById('topProductsChart').getContext('2d');
  topProductsChart && topProductsChart.destroy();
  topProductsChart = new Chart(ctx2, {
    type: 'bar',
    data: { labels: labels2, datasets:[{ label:'Top Produk (Qty)', data: values2, backgroundColor:'#198754' }] },
    options: { responsive:true }
  });
}

// ====== Produk ======
async function loadProducts() {
  const rows = await apiGet('Products');
  const tbody = document.querySelector('#productsTable tbody');
  tbody.innerHTML = '';
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.sku || ''}</td>
      <td>${r.name || ''}</td>
      <td>${r.category_id || ''}</td>
      <td>${r.price || 0}</td>
      <td>${r.stock || 0}</td>
      <td>
        <button class="btn btn-sm btn-outline-primary" onclick='editProduct(${JSON.stringify(r)})'>Edit</button>
        <button class="btn btn-sm btn-outline-danger" onclick='deleteProduct("${r.id}")'>Hapus</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function editProduct(r) {
  document.getElementById('prod_id').value = r.id || '';
  document.getElementById('prod_sku').value = r.sku || '';
  document.getElementById('prod_name').value = r.name || '';
  document.getElementById('prod_cat').value = r.category_id || '';
  document.getElementById('prod_price').value = r.price || 0;
  document.getElementById('prod_stock').value = r.stock || 0;
  new bootstrap.Modal(document.getElementById('productModal')).show();
}

async function deleteProduct(id) {
  if (!confirm('Hapus produk ini?')) return;
  await apiPost({ entity:'Products', action:'delete', data:{ id } });
  await loadProducts();
}

async function saveProduct(e) {
  e.preventDefault();
  const data = {
    id: document.getElementById('prod_id').value || undefined,
    sku: document.getElementById('prod_sku').value,
    name: document.getElementById('prod_name').value,
    category_id: document.getElementById('prod_cat').value,
    price: Number(document.getElementById('prod_price').value),
    stock: Number(document.getElementById('prod_stock').value),
  };
  const action = data.id ? 'update' : 'create';
  await apiPost({ entity:'Products', action, data });
  bootstrap.Modal.getInstance(document.getElementById('productModal')).hide();
  await loadProducts();
}

// ====== Pelanggan ======
async function loadCustomers() {
  const rows = await apiGet('Customers');
  const tbody = document.querySelector('#customersTable tbody');
  tbody.innerHTML = '';
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.name || ''}</td>
      <td>${r.phone || ''}</td>
      <td>${r.address || ''}</td>
      <td>
        <button class="btn btn-sm btn-outline-primary" onclick='editCustomer(${JSON.stringify(r)})'>Edit</button>
        <button class="btn btn-sm btn-outline-danger" onclick='deleteCustomer("${r.id}")'>Hapus</button>
      </td>`;
    tbody.appendChild(tr);
  });
}

function editCustomer(r) {
  document.getElementById('cust_id').value = r.id || '';
  document.getElementById('cust_name').value = r.name || '';
  document.getElementById('cust_phone').value = r.phone || '';
  document.getElementById('cust_address').value = r.address || '';
  new bootstrap.Modal(document.getElementById('customerModal')).show();
}

async function deleteCustomer(id) {
  if (!confirm('Hapus pelanggan ini?')) return;
  await apiPost({ entity:'Customers', action:'delete', data:{ id } });
  await loadCustomers();
}

async function saveCustomer(e) {
  e.preventDefault();
  const data = {
    id: document.getElementById('cust_id').value || undefined,
    name: document.getElementById('cust_name').value,
    phone: document.getElementById('cust_phone').value,
    address: document.getElementById('cust_address').value,
  };
  const action = data.id ? 'update' : 'create';
  await apiPost({ entity:'Customers', action, data });
  bootstrap.Modal.getInstance(document.getElementById('customerModal')).hide();
  await loadCustomers();
}

// ====== Transaksi ======
async function loadTransactions() {
  const rows = await apiGet('Transactions');
  const customers = await apiGet('Customers');
  const custMap = Object.fromEntries(customers.map(c => [String(c.id), c.name]));
  const tbody = document.querySelector('#transactionsTable tbody');
  tbody.innerHTML = '';
  rows.forEach(t => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${t.date?.slice(0,10) || ''}</td>
      <td>${custMap[String(t.customer_id)] || t.customer_id || ''}</td>
      <td>${t.total || 0}</td>
      <td>${t.status || ''}</td>
      <td><button class="btn btn-sm btn-outline-secondary" onclick='viewTransaction("${t.id}")'>Detail</button></td>`;
    tbody.appendChild(tr);
  });
}

function startTransaction() {
  // Contoh transaksi dummy; integrasikan dengan UI cart kamu.
  const transaction = {
    date: new Date().toISOString(),
    customer_id: prompt('ID Pelanggan?') || '',
    subtotal: 100000,
    tax: 10000,
    discount: 0,
    total: 110000,
    status: 'PAID',
    created_by: 'admin'
  };
  const items = [
    { product_id: prompt('ID Produk?') || 'PROD-1', qty: 1, price: 110000 }
  ];
  const payments = [
    { method: 'CASH', amount: 110000, ref: 'CASH-001' }
  ];
  commitTransaction(transaction, items, payments);
}

async function commitTransaction(transaction, items, payments) {
  await apiPost({
    entity: 'Transactions',
    action: 'transaction_commit',
    transaction, items, payments
  });
  await Promise.all([loadTransactions(), loadDashboard(), loadProducts(), loadPayments()]);
}

function viewTransaction(id) {
  alert('Tampilkan detail transaksi: ' + id);
}

// ====== Pembayaran ======
async function loadPayments() {
  const rows = await apiGet('Payments');
  const tbody = document.querySelector('#paymentsTable tbody');
  tbody.innerHTML = '';
  rows.forEach(p => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${p.transaction_id}</td>
      <td>${p.method}</td>
      <td>${p.amount}</td>
      <td>${p.paid_at?.slice(0,19) || ''}</td>`;
    tbody.appendChild(tr);
  });
}
