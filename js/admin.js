// ==========================================================================
// js/admin.js : ADMIN WORKSPACE LOGIC (admin.html)
// Requires js/data.js loaded first.
// ==========================================================================
const ADMIN_SESSION_KEY = 'safestay_admin_session_email';
let authMode = 'signin';
let currentAdminUser = null;
let draftCampaignImages = ['bg_homepage.png'];

function handleLogoReturnHome(event) {
  if (event) event.preventDefault();
  window.location.href = 'index.html';
}

function escapeAdminHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[ch]);
}

function formatAdminDate(dateValue) {
  if (!dateValue) return '';
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateValue;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric'
  }).toUpperCase();
}

// ==========================================================================
// 1. AUTHENTICATION (Sign In, Sign Up, Session Restore, Sign Out)
// ==========================================================================
function switchAuthMode(mode) {
  authMode = mode;
  const signInBtn = document.getElementById('Admin_Auth_Switch_SignIn_Btn');
  const signUpBtn = document.getElementById('Admin_Auth_Switch_SignUp_Btn');
  const confirmGroup = document.getElementById('signUpConfirmGroup');
  const confirmInput = document.getElementById('adminConfirmPasswordInput');
  const emailInput = document.getElementById('adminEmailInput');
  const passInput = document.getElementById('adminPasswordInput');
  const submitBtn = document.getElementById('Admin_Auth_Submit_Btn');
  const title = document.getElementById('authHeadingTitle');
  const sub = document.getElementById('authSubtext');

  if (mode === 'signin') {
    signInBtn.classList.add('active');
    signUpBtn.classList.remove('active');
    confirmGroup.classList.add('hidden');
    confirmInput.required = false;
    confirmInput.value = '';
    if (!emailInput.value.trim()) emailInput.value = 'admin.safestay@g.msuiit.edu.ph';
    if (!passInput.value) passInput.value = 'AdminSafeStay2026!';
    submitBtn.textContent = 'Sign In →';
    title.textContent = 'Welcome back, Admin';
    sub.textContent = 'Sign in to confirm inbound donations and manage inventory reserves.';
  } else {
    signUpBtn.classList.add('active');
    signInBtn.classList.remove('active');
    confirmGroup.classList.remove('hidden');
    confirmInput.required = true;
    confirmInput.value = '';
    if (emailInput.value.trim().toLowerCase() === 'admin.safestay@g.msuiit.edu.ph') emailInput.value = '';
    if (passInput.value === 'AdminSafeStay2026!') passInput.value = '';
    submitBtn.textContent = 'Create Admin Account';
    title.textContent = 'Register New Admin';
    sub.textContent = 'Authorized MSU-IIT personnel may create an administrator account.';
  }
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('adminEmailInput').value.trim().toLowerCase();
  const password = document.getElementById('adminPasswordInput').value;

  if (!email.endsWith('@g.msuiit.edu.ph')) {
    alert('Access Denied: Only official MSU-IIT accounts (@g.msuiit.edu.ph) are permitted.');
    return;
  }

  appData = await fetchAppDataAsync();
  if (!appData.admins || appData.admins.length === 0) {
    appData.admins = [...defaultData.admins];
  }

  if (authMode === 'signup') {
    const confirmPass = document.getElementById('adminConfirmPasswordInput').value;
    if (!password || password !== confirmPass) {
      alert('Passwords do not match. Please verify your password.');
      return;
    }

    const exists = appData.admins.find(a => String(a.email || '').toLowerCase() === email);
    if (exists) {
      alert('An administrator with this MSU-IIT email already exists. Please sign in instead.');
      switchAuthMode('signin');
      document.getElementById('adminEmailInput').value = email;
      document.getElementById('adminPasswordInput').value = '';
      return;
    }

    appData.admins.push({ adminId: appData.admins.length + 1, email, password });
    saveAppData(appData);
    await registerAdminAsync(email, password);
    alert('Admin account registered! Signing in to workspace...');
  } else {
    const match = appData.admins.find(
      a => String(a.email || '').toLowerCase() === email && a.password === password
    );
    const isDefaultDemo = email === 'admin.safestay@g.msuiit.edu.ph' && password === 'AdminSafeStay2026!';
    if (!match && !isDefaultDemo) {
      alert('Access Denied: Incorrect email or password. Please retry.');
      return;
    }
  }

  enterAdminWorkspace(email);
}

async function enterAdminWorkspace(email) {
  currentAdminUser = email;
  sessionStorage.setItem(ADMIN_SESSION_KEY, email);
  document.getElementById('activeAdminEmailDisplay').textContent = email;
  document.getElementById('adminAuthScreen').classList.add('hidden');
  document.getElementById('adminWorkspaceLayout').classList.remove('hidden');
  await renderAdminWorkspace();
}

function handleAdminSignOut() {
  currentAdminUser = null;
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  document.getElementById('adminWorkspaceLayout').classList.add('hidden');
  document.getElementById('adminAuthScreen').classList.remove('hidden');
  switchAuthMode('signin');
}

function openForgotPasswordModal() {
  document.getElementById('adminForgotPasswordModal').classList.remove('hidden');
}

function closeAdminModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
}

// ==========================================================================
// 2. TAB NAVIGATION & WORKSPACE RENDERING
// ==========================================================================
function switchAdminTab(tabName) {
  const tabs = ['dashboard', 'donations', 'inventory', 'distributions', 'campaigns'];
  tabs.forEach(t => {
    const el = document.getElementById(`adminTab${t.charAt(0).toUpperCase() + t.slice(1)}`);
    if (el) el.classList.toggle('hidden', t !== tabName);
  });

  const navButtons = [
    { name: 'dashboard', id: 'Admin_Nav_Dashboard_Btn' },
    { name: 'donations', id: 'Admin_Nav_Donations_Btn' },
    { name: 'inventory', id: 'Admin_Nav_Inventory_Btn' },
    { name: 'distributions', id: 'Admin_Nav_Distributions_Btn' },
    { name: 'campaigns', id: 'Admin_Nav_Campaigns_Btn' }
  ];

  navButtons.forEach(b => {
    const btn = document.getElementById(b.id);
    if (btn) btn.classList.toggle('active', b.name === tabName);
  });
}

function formatDonationSummary(d) {
  if (d.type === 'cash') {
    return `₱${Number(d.amount || 0).toLocaleString()} (${escapeAdminHtml(d.hub || 'QR')})`;
  }
  return `${Number(d.quantity) || 0} ${escapeAdminHtml(d.unit || 'pcs')} · ${escapeAdminHtml(d.itemName)}`;
}

async function renderAdminWorkspace() {
  appData = await fetchAppDataAsync();

  const donationsList = Array.isArray(appData.donations) ? appData.donations : [];
  const inventoryList = Array.isArray(appData.inventory) ? appData.inventory : [];
  const distributionsList = Array.isArray(appData.distributions) ? appData.distributions : [];
  const drive = appData.activeDrive || defaultData.activeDrive;

  // KPIs
  const pendingList = donationsList.filter(d => d.status === 'To Receive');
  document.getElementById('kpiTotalDonations').textContent = donationsList.length;
  document.getElementById('kpiToReceiveCount').textContent = `${pendingList.length} awaiting intake`;

  const totalUnits = inventoryList.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
  document.getElementById('kpiTotalStockUnits').textContent = totalUnits;
  document.getElementById('kpiInventoryCount').textContent = `${inventoryList.length} supply categories`;
  document.getElementById('kpiTotalDispatches').textContent = distributionsList.length;

  // Low-stock buffer alerts (quantity <= 10)
  const LOW_STOCK_THRESHOLD = 10;
  const lowStockItems = inventoryList.filter(i => (Number(i.quantity) || 0) <= LOW_STOCK_THRESHOLD);
  document.getElementById('kpiStockAlerts').textContent = lowStockItems.length;
  document.getElementById('kpiStockAlertsFooter').textContent =
    lowStockItems.length === 1
      ? '1 item below minimum threshold'
      : `${lowStockItems.length} items below minimum threshold`;

  const bufferBody = document.getElementById('adminBufferAlertsBody');
  if (lowStockItems.length === 0) {
    bufferBody.innerHTML =
      '<div style="font-size:12.5px; color:#64748b; text-align:center; padding:18px 8px;">All supplies are above the minimum buffer threshold.</div>';
  } else {
    bufferBody.innerHTML = lowStockItems.slice(0, 6).map(item => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      const pct = Math.max(8, Math.min(100, Math.round((qty / LOW_STOCK_THRESHOLD) * 100)));
      return `
        <div class="buffer-alert-item">
          <div class="buffer-alert-meta">
            <span class="buffer-alert-name">${escapeAdminHtml(item.name)}</span>
            <span class="buffer-alert-remaining">${qty} ${escapeAdminHtml(item.unit || 'pcs')} remaining</span>
          </div>
          <div class="buffer-alert-track">
            <div class="buffer-alert-fill" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  // Dashboard Recent Donations
  document.getElementById('dashboardRecentDonationsTbody').innerHTML = donationsList.slice(0, 5).map(d => {
    const statusLower = String(d.status || '').toLowerCase();
    const badgeCls =
      statusLower === 'to receive'
        ? 'badge-to-receive'
        : statusLower === 'distributed'
          ? 'badge-distributed'
          : 'badge-received';
    return `
      <tr>
        <td><strong>${escapeAdminHtml(d.referenceCode)}</strong></td>
        <td>${escapeAdminHtml(d.donorName)}</td>
        <td><strong>${formatDonationSummary(d)}</strong></td>
        <td>${d.type === 'cash' ? 'Cash' : 'Goods'}</td>
        <td><span class="badge-pill ${badgeCls}">● ${escapeAdminHtml(d.status)}</span></td>
        <td>
          ${d.status === 'To Receive'
            ? `<button type="button" class="btn-mark-received" onclick="confirmReceipt('${escapeAdminHtml(d.referenceCode)}')">✓ Mark as Received</button>`
            : `<span style="color:#64748B; font-size:11.5px;">Verified</span>`}
        </td>
      </tr>
    `;
  }).join('');

  // Full Donations Ledger
  document.getElementById('adminFullDonationsTbody').innerHTML = donationsList.map(d => {
    const statusUpper = String(d.status || 'To Receive').toUpperCase();
    const badgeCls =
      statusUpper === 'RECEIVED'
        ? 'badge-received'
        : statusUpper === 'TO RECEIVE'
          ? 'badge-to-receive'
          : 'badge-distributed';
    return `
      <tr>
        <td><strong>${escapeAdminHtml(d.referenceCode)}</strong></td>
        <td>${escapeAdminHtml(d.donorName)}</td>
        <td>${d.type === 'cash' ? 'CASH' : 'GOODS'}</td>
        <td><strong>${formatDonationSummary(d)}</strong></td>
        <td>${escapeAdminHtml(formatAdminDate(d.date))}</td>
        <td><span class="badge-pill ${badgeCls}">${escapeAdminHtml(statusUpper)}</span></td>
        <td>
          ${d.status === 'To Receive'
            ? `<button type="button" class="btn-mark-received" onclick="confirmReceipt('${escapeAdminHtml(d.referenceCode)}')">✓ Receive</button>`
            : `<span style="color:#64748B; font-size:11.5px;">Verified</span>`}
        </td>
      </tr>
    `;
  }).join('');

  // Full Inventory Table (with adjustStock)
  document.getElementById('adminFullInventoryTbody').innerHTML = inventoryList.map((inv, idx) => `
    <tr>
      <td><strong>INV-${String(inv.itemId || idx + 1).padStart(3, '0')}</strong></td>
      <td><strong>${escapeAdminHtml(inv.name)}</strong></td>
      <td>${escapeAdminHtml(inv.category || 'General Relief')}</td>
      <td><strong>${String(Number(inv.quantity) || 0).padStart(2, '0')}</strong></td>
      <td>${escapeAdminHtml(inv.unit || 'pcs')}</td>
      <td>
        <button type="button" class="btn-mark-received" onclick="adjustStock(${idx})">
          Update Qty
        </button>
      </td>
    </tr>
  `).join('');

  // Full Distribution Logs Table
  document.getElementById('adminFullDistributionsTbody').innerHTML = distributionsList.map(d => `
    <tr>
      <td><strong>${escapeAdminHtml(d.distributionId)}</strong></td>
      <td><strong>${escapeAdminHtml(d.itemName)}</strong></td>
      <td>${String(Number(d.quantity) || 0).padStart(2, '0')}</td>
      <td>${escapeAdminHtml(d.beneficiary)}</td>
      <td>${escapeAdminHtml(formatAdminDate(d.dispatchedAt))}</td>
    </tr>
  `).join('');

  // Populate Campaigns & Media Form
  document.getElementById('campaignTitleInput').value = drive.title;
  document.getElementById('campaignStatusInput').value = drive.status === 'Upcoming' ? 'Upcoming' : 'Current';
  document.getElementById('campaignDescInput').value = drive.description;
  document.getElementById('campaignImageInput').value = '';
  draftCampaignImages = Array.isArray(drive.images) && drive.images.length > 0
    ? [...drive.images]
    : [drive.image || 'bg_homepage.png'];
  renderAdminCampaignImagesPreview();
}

// ==========================================================================
// 3. CONFIRM RECEIPT & LOG INBOUND DONATION
// ==========================================================================
async function confirmReceipt(refCode) {
  const match = appData.donations.find(d => d.referenceCode === refCode);
  if (!match || match.status !== 'To Receive') return;

  match.status = 'Received';
  match.date = new Date().toISOString().slice(0, 10);

  let invItem = null;
  let isNewInventory = false;

  if (match.type !== 'cash') {
    invItem = appData.inventory.find(i => i.name.toLowerCase() === match.itemName.toLowerCase());
    if (invItem) {
      invItem.quantity = (Number(invItem.quantity) || 0) + parseInt(match.quantity, 10);
      match.itemId = invItem.itemId;
    } else {
      isNewInventory = true;
      invItem = {
        itemId: appData.inventory.length + 1,
        name: match.itemName,
        category: match.category || 'General Relief',
        quantity: parseInt(match.quantity, 10),
        unit: match.unit || 'pcs'
      };
      appData.inventory.push(invItem);
      match.itemId = invItem.itemId;
    }
  }

  saveAppData(appData);
  await confirmReceiptAsync(match, invItem, isNewInventory);
  await renderAdminWorkspace();
  alert(
    match.type === 'cash'
      ? `Cash donation ${refCode} (₱${Number(match.amount).toLocaleString()}) verified as Received!`
      : `Pledge ${refCode} marked as Received! Added ${match.quantity} ${match.unit} into warehouse stock.`
  );
}

function openLogDonationModal() {
  document.getElementById('adminLogDonationForm').reset();
  toggleLogDonationFields();
  document.getElementById('adminLogDonationModal').classList.remove('hidden');
}

function toggleLogDonationFields() {
  const isCash = document.getElementById('logDonationType').value === 'cash';
  document.getElementById('logGoodsFields').classList.toggle('hidden', isCash);
  document.getElementById('logCashFields').classList.toggle('hidden', !isCash);
  document.getElementById('logItemName').required = !isCash;
  document.getElementById('logItemQty').required = !isCash;
  document.getElementById('logItemUnit').required = !isCash;
  document.getElementById('logCashAmount').required = isCash;
}

async function handleLogDonationSubmit(e) {
  e.preventDefault();
  const donorName = document.getElementById('logDonorName').value.trim() || 'Anonymous Donor';
  const type = document.getElementById('logDonationType').value;
  const status = document.getElementById('logDonationStatus').value;
  const today = new Date().toISOString().slice(0, 10);

  const nextNum = appData.donations.reduce((max, d) => {
    const m = String(d.referenceCode || '').match(/\d+/);
    return m ? Math.max(max, parseInt(m[0], 10)) : max;
  }, 1048) + 1;
  const refCode = `ST-${nextNum}`;

  let newDonation;
  let invTarget = null;
  let isNewInv = false;

  if (type === 'cash') {
    const amount = parseFloat(document.getElementById('logCashAmount').value);
    const channel = document.getElementById('logCashChannel').value;
    if (isNaN(amount) || amount <= 0) return;

    newDonation = {
      referenceCode: refCode,
      donorName,
      type: 'cash',
      itemId: null,
      itemName: `Cash Donation (${channel})`,
      category: 'Monetary',
      quantity: 1,
      amount,
      unit: 'PHP',
      status,
      date: today,
      hub: channel,
      dropOffDate: '',
      notes: ''
    };
  } else {
    const itemName = document.getElementById('logItemName').value.trim();
    const category = document.getElementById('logItemCategory').value;
    const qty = parseInt(document.getElementById('logItemQty').value, 10);
    const unit = document.getElementById('logItemUnit').value.trim() || 'pcs';
    if (!itemName || isNaN(qty) || qty <= 0) return;

    invTarget = appData.inventory.find(i => i.name.toLowerCase() === itemName.toLowerCase());
    if (status === 'Received') {
      if (invTarget) {
        invTarget.quantity = (Number(invTarget.quantity) || 0) + qty;
      } else {
        isNewInv = true;
        invTarget = { itemId: appData.inventory.length + 1, name: itemName, category, quantity: qty, unit };
        appData.inventory.push(invTarget);
      }
    }

    newDonation = {
      referenceCode: refCode,
      donorName,
      type: 'goods',
      itemId: invTarget ? invTarget.itemId : null,
      itemName,
      category,
      quantity: qty,
      amount: 0,
      unit,
      status,
      date: today,
      hub: 'MISSC Storage Hub (MSU-IIT Main)',
      dropOffDate: '',
      notes: ''
    };
  }

  appData.donations.unshift(newDonation);
  saveAppData(appData);
  if (type === 'goods' && status === 'Received' && invTarget) {
    const invRes = await upsertInventoryItemAsync(invTarget, isNewInv);
    if (invRes.itemId) newDonation.itemId = invRes.itemId;
  }
  await insertDonationAsync(newDonation);

  closeAdminModals();
  await renderAdminWorkspace();
  alert(`Inbound donation ${refCode} logged as ${status}.`);
}

// ==========================================================================
// 4. INVENTORY MANAGEMENT (Add Item & Adjust Stock)
// ==========================================================================
function openAddInventoryModal() {
  document.getElementById('adminAddInventoryModal').classList.remove('hidden');
}

async function handleAddInventorySubmit(e) {
  e.preventDefault();
  const name = document.getElementById('newInvItemName').value.trim();
  const category = document.getElementById('newInvCategory').value;
  const qty = parseInt(document.getElementById('newInvQuantity').value, 10) || 0;
  const unit = document.getElementById('newInvUnit').value.trim() || 'pcs';
  if (!name) return;

  let target = appData.inventory.find(i => i.name.toLowerCase() === name.toLowerCase());
  let isNew = false;
  if (target) {
    target.quantity = (Number(target.quantity) || 0) + qty;
  } else {
    isNew = true;
    target = { itemId: appData.inventory.length + 1, name, category, quantity: qty, unit };
    appData.inventory.push(target);
  }

  saveAppData(appData);
  await upsertInventoryItemAsync(target, isNew);
  document.getElementById('adminAddInventoryForm').reset();
  closeAdminModals();
  await renderAdminWorkspace();
  alert(`${name} updated in warehouse inventory.`);
}

async function adjustStock(index) {
  const item = appData.inventory[index];
  if (!item) return;
  const newQty = prompt(`Enter updated available stock for ${item.name}:`, item.quantity);
  if (newQty !== null && !isNaN(parseInt(newQty, 10))) {
    item.quantity = Math.max(0, parseInt(newQty, 10));
    saveAppData(appData);
    await upsertInventoryItemAsync(item, false);
    await renderAdminWorkspace();
  }
}

// ==========================================================================
// 5. DISPATCH GOODS TO BENEFICIARY (Deduct Stock & Log Distribution)
// ==========================================================================
function openDispatchModal() {
  const select = document.getElementById('dispatchItemSelect');
  select.innerHTML = appData.inventory.map(i => `
    <option value="${escapeAdminHtml(i.name)}">${escapeAdminHtml(i.name)} (Available: ${Number(i.quantity) || 0} ${escapeAdminHtml(i.unit || 'pcs')})</option>
  `).join('');
  document.getElementById('adminDispatchModal').classList.remove('hidden');
}

async function handleDispatchSubmit(e) {
  e.preventDefault();
  const itemName = document.getElementById('dispatchItemSelect').value;
  const qty = parseInt(document.getElementById('dispatchQuantityInput').value, 10);
  const beneficiary = document.getElementById('dispatchBeneficiaryInput').value.trim();

  const invItem = appData.inventory.find(i => i.name === itemName);
  if (!invItem || isNaN(qty) || qty <= 0) return;

  if (qty > invItem.quantity) {
    alert(`Insufficient stock! Only ${invItem.quantity} ${invItem.unit} available.`);
    return;
  }

  invItem.quantity -= qty;
  const nextIdNum = appData.distributions.reduce((max, d) => {
    const m = String(d.distributionId || '').match(/\d+/);
    return m ? Math.max(max, parseInt(m[0], 10)) : max;
  }, 208) + 1;

  const newDist = {
    distributionId: `DS-${nextIdNum}`,
    itemId: invItem.itemId || null,
    itemName: invItem.name,
    quantity: qty,
    beneficiary,
    dispatchedAt: new Date().toISOString().slice(0, 10)
  };
  appData.distributions.unshift(newDist);

  saveAppData(appData);
  await dispatchGoodsAsync(invItem, newDist);
  document.getElementById('adminDispatchForm').reset();
  closeAdminModals();
  await renderAdminWorkspace();
  alert(`Relief Dispatched! Deducted ${qty} ${invItem.unit} of ${invItem.name} for ${beneficiary}.`);
}

// ==========================================================================
// 6. CAMPAIGNS & MEDIA (Post Current / Upcoming Drive with Multiple Photos)
// ==========================================================================
function renderAdminCampaignImagesPreview() {
  const container = document.getElementById('adminCampaignImagesPreview');
  if (!container) return;

  if (draftCampaignImages.length === 0) {
    container.innerHTML = '<div style="font-size:12px; color:#64748b; grid-column:1/-1;">No photos added yet. Upload photos or add an image filename/URL above.</div>';
    return;
  }

  container.innerHTML = draftCampaignImages.map((src, idx) => `
    <div class="campaign-thumb-card">
      <img
        src="${String(src).replace(/"/g, '&quot;')}"
        alt="Slide ${idx + 1}"
        onerror="if (!this.dataset.fb) { this.dataset.fb='1'; this.src='bg_homepage.png'; }"
      />
      <div class="campaign-thumb-footer">
        <span>Slide ${idx + 1}</span>
        <div class="campaign-thumb-actions">
          ${idx > 0 ? `<button type="button" class="campaign-thumb-btn" title="Move Left" onclick="moveCampaignImage(${idx}, -1)">←</button>` : ''}
          ${idx < draftCampaignImages.length - 1 ? `<button type="button" class="campaign-thumb-btn" title="Move Right" onclick="moveCampaignImage(${idx}, 1)">→</button>` : ''}
          <button type="button" class="campaign-thumb-btn remove" title="Remove" onclick="removeCampaignImage(${idx})">×</button>
        </div>
      </div>
    </div>
  `).join('');
}

function handleAddCampaignImageUrl() {
  const input = document.getElementById('campaignImageInput');
  const val = input ? input.value.trim() : '';
  if (!val) {
    alert('Please type an image filename (e.g., bg_homepage.png) or paste an image URL first.');
    return;
  }
  draftCampaignImages.push(val);
  input.value = '';
  renderAdminCampaignImagesPreview();
}

function compressImageFileToDataUrl(file, maxWidth = 1200, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleCampaignPhotoFiles(event) {
  const files = Array.from(event.target.files || []);
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    try {
      draftCampaignImages.push(await compressImageFileToDataUrl(file));
    } catch (err) {
      console.warn('Skipping unreadable image:', file.name, err);
    }
  }
  event.target.value = '';
  renderAdminCampaignImagesPreview();
}

function moveCampaignImage(index, delta) {
  const target = index + delta;
  if (target < 0 || target >= draftCampaignImages.length) return;
  const temp = draftCampaignImages[index];
  draftCampaignImages[index] = draftCampaignImages[target];
  draftCampaignImages[target] = temp;
  renderAdminCampaignImagesPreview();
}

function removeCampaignImage(index) {
  draftCampaignImages.splice(index, 1);
  renderAdminCampaignImagesPreview();
}

async function handleUpdateDriveSubmit(e) {
  e.preventDefault();
  const title = document.getElementById('campaignTitleInput').value.trim();
  const status = document.getElementById('campaignStatusInput').value;
  const description = document.getElementById('campaignDescInput').value.trim();
  const pendingInput = document.getElementById('campaignImageInput').value.trim();

  if (pendingInput) {
    draftCampaignImages.push(pendingInput);
    document.getElementById('campaignImageInput').value = '';
  }

  const finalImages = draftCampaignImages.length > 0 ? [...draftCampaignImages] : ['bg_homepage.png'];
  appData.activeDrive = {
    driveId: 1,
    title,
    description,
    image: finalImages[0],
    images: finalImages,
    status
  };

  const activeAdmin = (appData.admins || []).find(
    a => String(a.email || '').toLowerCase() === String(currentAdminUser || '').toLowerCase()
  );

  saveAppData(appData);
  await postDriveAsync(appData.activeDrive, activeAdmin ? activeAdmin.adminId : null);
  await renderAdminWorkspace();
  alert(`Relief Drive posted (${status}) with ${finalImages.length} photo${finalImages.length > 1 ? 's' : ''}!`);
}

// 7. Restore Session & Modal Listeners
document.addEventListener('DOMContentLoaded', () => {
  const savedEmail = sessionStorage.getItem(ADMIN_SESSION_KEY);
  if (savedEmail) {
    enterAdminWorkspace(savedEmail);
  }

  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', event => {
      if (event.target === overlay) closeAdminModals();
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeAdminModals();
  });
});
