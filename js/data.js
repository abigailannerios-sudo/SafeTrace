// ==========================================================================
// js/data.js : CENTRALIZED DATA LAYER (Supabase PostgreSQL + localStorage)
// Mirrors the 5 ERD entities: admin, inventory_item, donation, distribution, drive
// ==========================================================================
const STORAGE_KEY = 'safestay_system_data_v3';

const defaultData = {
  admins: [
    { adminId: 1, email: 'admin.safestay@g.msuiit.edu.ph', password: 'AdminSafeStay2026!' }
  ],
  activeDrive: {
    driveId: 1,
    title: 'Bagyong Paeng Student Boarder Relief Drive',
    description: 'Coordinating emergency sustenance, bedding packs, and hygiene support directly for affected university student boarders across Iligan City.',
    image: 'bg_homepage.png',
    images: ['bg_homepage.png'],
    status: 'Current'
  },
  donations: [
    { referenceCode: 'ST-1048', donorName: 'Maria Santos', type: 'goods', itemId: null, itemName: 'Blankets', category: 'Bedding', quantity: 10, amount: 0, unit: 'pcs', status: 'To Receive', date: '2026-10-29', hub: 'MISSC Storage Hub (MSU-IIT Main)', dropOffDate: '', notes: '' },
    { referenceCode: 'ST-1042', donorName: 'MSU-IIT Student Council', type: 'goods', itemId: 1, itemName: 'Canned goods', category: 'Food', quantity: 10, amount: 0, unit: 'cans', status: 'Received', date: '2026-10-29', hub: 'MISSC Storage Hub (MSU-IIT Main)', dropOffDate: '', notes: '' },
    { referenceCode: 'ST-1039', donorName: 'Juan Dela Cruz', type: 'goods', itemId: 2, itemName: 'Noodles', category: 'Food', quantity: 50, amount: 0, unit: 'packs', status: 'Distributed', date: '2026-12-03', hub: 'Student Center Assistance Desk', dropOffDate: '', notes: '' }
  ],
  inventory: [
    { itemId: 1, name: 'Canned goods', category: 'Food', quantity: 10, unit: 'cans' },
    { itemId: 2, name: 'Noodles', category: 'Food', quantity: 5, unit: 'packs' },
    { itemId: 3, name: 'T-shirt', category: 'Clothing', quantity: 50, unit: 'pcs' }
  ],
  distributions: [
    { distributionId: 'DS-201', itemId: 1, itemName: 'Canned goods', quantity: 10, beneficiary: 'Brgy. Acmac Drive', dispatchedAt: '2026-10-29' },
    { distributionId: 'DS-212', itemId: 2, itemName: 'Noodles', quantity: 5, beneficiary: 'Mental Health Week', dispatchedAt: '2026-12-03' },
    { distributionId: 'DS-291', itemId: 3, itemName: 'T-shirt', quantity: 20, beneficiary: 'Community Pantry', dispatchedAt: '2026-12-19' }
  ]
};

// Initialize Supabase Client when keys are configured in js/supabase-config.js
let supabaseClient = null;

function isSupabaseConfigured() {
  const cfg = window.SAFETRACE_SUPABASE_CONFIG;
  return Boolean(
    cfg &&
    cfg.url &&
    cfg.anonKey &&
    !cfg.url.includes('YOUR_SUPABASE') &&
    !cfg.anonKey.includes('YOUR_SUPABASE') &&
    window.supabase &&
    typeof window.supabase.createClient === 'function'
  );
}

if (isSupabaseConfigured()) {
  try {
    supabaseClient = window.supabase.createClient(
      window.SAFETRACE_SUPABASE_CONFIG.url,
      window.SAFETRACE_SUPABASE_CONFIG.anonKey
    );
  } catch (err) {
    console.warn('Supabase init failed, falling back to localStorage:', err);
    supabaseClient = null;
  }
}

function normalizeActiveDrive(drive) {
  const base = drive || defaultData.activeDrive;
  const rawImgs = Array.isArray(base.images) ? base.images : [base.image || 'bg_homepage.png'];
  const imgs = rawImgs
    .map(s => String(s || '').trim())
    .map(s => (!s || s === 'bg_homepage.jpg' ? 'bg_homepage.png' : s))
    .filter(Boolean);
  if (imgs.length === 0) imgs.push('bg_homepage.png');

  return {
    driveId: base.driveId || 1,
    title: base.title || defaultData.activeDrive.title,
    description: base.description || defaultData.activeDrive.description,
    image: imgs[0],
    images: imgs,
    status: base.status === 'Upcoming' ? 'Upcoming' : 'Current'
  };
}

function loadAppData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const data = saved ? JSON.parse(saved) : JSON.parse(JSON.stringify(defaultData));
    if (!Array.isArray(data.admins) || data.admins.length === 0) data.admins = [...defaultData.admins];
    if (!Array.isArray(data.donations)) data.donations = [];
    if (!Array.isArray(data.inventory)) data.inventory = [];
    if (!Array.isArray(data.distributions)) data.distributions = [];
    data.activeDrive = normalizeActiveDrive(data.activeDrive);
    return data;
  } catch (err) {
    return JSON.parse(JSON.stringify(defaultData));
  }
}

function saveAppData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (err) {
    console.error('LocalStorage write failed:', err);
  }
}

let appData = loadAppData();

// ==========================================================================
// ASYNC CLOUD DATA OPERATIONS (Supabase PostgreSQL with localStorage fallback)
// ==========================================================================
async function fetchAppDataAsync() {
  if (!supabaseClient) {
    appData = loadAppData();
    return appData;
  }

  try {
    const [adminRes, invRes, donRes, distRes, driveRes] = await Promise.all([
      supabaseClient.from('admin').select('admin_id, email, password_hash'),
      supabaseClient.from('inventory_item').select('*').order('item_id', { ascending: true }),
      supabaseClient.from('donation').select('*').order('donation_date', { ascending: false }),
      supabaseClient.from('distribution').select('*').order('dispatched_at', { ascending: false }),
      supabaseClient.from('drive').select('*').eq('drive_id', 1).maybeSingle()
    ]);

    const err = adminRes.error || invRes.error || donRes.error || distRes.error || driveRes.error;
    if (err) throw new Error(err.message);

    appData = {
      admins: (adminRes.data && adminRes.data.length > 0)
        ? adminRes.data.map(r => ({ adminId: r.admin_id, email: r.email, password: r.password_hash }))
        : [...defaultData.admins],
      activeDrive: driveRes.data
        ? normalizeActiveDrive({
            driveId: driveRes.data.drive_id,
            title: driveRes.data.title,
            description: driveRes.data.description,
            image: driveRes.data.image,
            images: driveRes.data.images,
            status: driveRes.data.status
          })
        : normalizeActiveDrive(defaultData.activeDrive),
      inventory: (invRes.data || []).map(r => ({
        itemId: r.item_id,
        name: r.name,
        category: r.category || 'General Relief',
        quantity: Number(r.quantity) || 0,
        unit: r.unit || 'pcs'
      })),
      donations: (donRes.data || []).map(r => ({
        referenceCode: r.reference_code,
        donorName: r.donor_name || 'Anonymous Donor',
        type: r.type || 'goods',
        itemId: r.item_id || null,
        itemName: r.item_name || '',
        category: r.category || 'General Relief',
        quantity: Number(r.quantity) || 0,
        amount: Number(r.amount) || 0,
        unit: r.unit || 'pcs',
        status: r.status || 'To Receive',
        date: r.donation_date || '',
        hub: r.hub || '',
        dropOffDate: r.drop_off_date || '',
        notes: r.notes || ''
      })),
      distributions: (distRes.data || []).map(r => ({
        distributionId: r.distribution_id,
        itemId: r.item_id || null,
        itemName: r.item_name || '',
        quantity: Number(r.quantity) || 0,
        beneficiary: r.beneficiary || '',
        dispatchedAt: r.dispatched_at || ''
      }))
    };

    saveAppData(appData);
    return appData;
  } catch (err) {
    console.warn('Supabase fetch failed, using cached localStorage:', err);
    appData = loadAppData();
    return appData;
  }
}

async function registerAdminAsync(email, password) {
  if (!supabaseClient) return { ok: true, local: true };
  const { error } = await supabaseClient
    .from('admin')
    .insert({ email, password_hash: password });
  if (error) console.error('registerAdminAsync error:', error);
  return { ok: !error, error };
}

async function insertDonationAsync(donation) {
  if (!supabaseClient) return { ok: true, local: true };
  const { error } = await supabaseClient.from('donation').insert({
    reference_code: donation.referenceCode,
    donor_name: donation.donorName,
    type: donation.type || 'goods',
    item_id: donation.itemId || null,
    item_name: donation.itemName,
    category: donation.category || 'General Relief',
    quantity: donation.quantity || 1,
    amount: donation.amount || 0,
    unit: donation.unit || 'pcs',
    status: donation.status || 'To Receive',
    donation_date: donation.date || new Date().toISOString().slice(0, 10),
    hub: donation.hub || '',
    drop_off_date: donation.dropOffDate || null,
    notes: donation.notes || ''
  });
  if (error) console.error('insertDonationAsync error:', error);
  return { ok: !error, error };
}

async function upsertInventoryItemAsync(invItem, isNew) {
  if (!supabaseClient) return { ok: true, local: true };
  if (isNew) {
    const { data, error } = await supabaseClient
      .from('inventory_item')
      .insert({
        name: invItem.name,
        category: invItem.category || 'General Relief',
        quantity: invItem.quantity,
        unit: invItem.unit || 'pcs'
      })
      .select()
      .maybeSingle();
    if (error) console.error('upsertInventoryItemAsync insert error:', error);
    if (data && data.item_id) invItem.itemId = data.item_id;
    return { ok: !error, error, itemId: data?.item_id || null };
  }

  const { error } = await supabaseClient
    .from('inventory_item')
    .update({ quantity: invItem.quantity })
    .eq('name', invItem.name);
  if (error) console.error('upsertInventoryItemAsync update error:', error);
  return { ok: !error, error, itemId: invItem.itemId || null };
}

async function confirmReceiptAsync(donation, invItem, isNewInventory) {
  if (!supabaseClient) return { ok: true, local: true };
  let linkedItemId = donation.itemId || null;

  if (donation.type !== 'cash' && invItem) {
    const invRes = await upsertInventoryItemAsync(invItem, isNewInventory);
    if (invRes.itemId) linkedItemId = invRes.itemId;
  }

  const { error } = await supabaseClient
    .from('donation')
    .update({
      status: 'Received',
      item_id: linkedItemId,
      donation_date: donation.date || new Date().toISOString().slice(0, 10)
    })
    .eq('reference_code', donation.referenceCode);

  if (error) console.error('confirmReceiptAsync error:', error);
  return { ok: !error, error };
}

async function dispatchGoodsAsync(invItem, distRecord) {
  if (!supabaseClient) return { ok: true, local: true };

  const invRes = await supabaseClient
    .from('inventory_item')
    .update({ quantity: invItem.quantity })
    .eq('name', invItem.name);

  const distRes = await supabaseClient.from('distribution').insert({
    distribution_id: distRecord.distributionId,
    item_id: invItem.itemId || null,
    item_name: distRecord.itemName,
    quantity: distRecord.quantity,
    beneficiary: distRecord.beneficiary,
    dispatched_at: distRecord.dispatchedAt
  });

  const err = invRes.error || distRes.error;
  if (err) console.error('dispatchGoodsAsync error:', err);
  return { ok: !err, error: err };
}

async function postDriveAsync(driveObj, adminId) {
  if (!supabaseClient) return { ok: true, local: true };
  const normalized = normalizeActiveDrive(driveObj);
  const { error } = await supabaseClient.from('drive').upsert({
    drive_id: 1,
    title: normalized.title,
    description: normalized.description,
    image: normalized.image,
    images: normalized.images,
    status: normalized.status,
    admin_id: adminId || null
  });
  if (error) console.error('postDriveAsync error:', error);
  return { ok: !error, error };
}
