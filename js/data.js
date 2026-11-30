// ==========================================================================
// js/data.js : SHARED STATE & LOCALSTORAGE (loaded first by donor.html and admin.html)
// ==========================================================================
const STORAGE_KEY = 'safestay_system_data_v1';

// Default Seed Data
const defaultData = {
  registeredAdmins: [
    { email: 'admin.safestay@g.msuiit.edu.ph', password: 'AdminSafeStay2026!' }
  ],
  activeDrive: {
    title: 'Bagyong Paeng Student Boarder Relief Drive',
    description: 'Coordinating emergency sustenance, bedding packs, and hygiene support directly for affected university student boarders and community evacuation facilities across Iligan City.',
    image: 'bg_homepage.png'
  },
  donations: [
    { id: 'ST-1048', donor: 'Maria Santos', item: 'Blankets', quantity: 10, unit: 'pcs', status: 'To Receive', date: '2026-10-29' },
    { id: 'ST-1042', donor: 'MSU-IIT Student Council', item: 'Canned goods', quantity: 1, unit: 'pcs', status: 'Received', date: '2026-10-29' },
    { id: 'ST-1039', donor: 'Juan Dela Cruz', item: 'Noodles', quantity: 50, unit: 'pcs', status: 'Distributed', date: '2026-12-03' }
  ],
  inventory: [
    { id: 'DS-201', donor: 'Anonymous', item: 'Canned goods', category: 'Food', quantity: 10, unit: 'pcs', date: '2026-10-29' },
    { id: 'DS-212', donor: 'Juan', item: 'Noodles', category: 'Food', quantity: 1, unit: 'pcs', date: '2026-12-03' },
    { id: 'DS-291', donor: 'IPAG', item: 'T-shirt', category: 'Clothing', quantity: 50, unit: 'pcs', date: '2026-12-19' }
  ],
  distributions: [
    { id: 'DS-201', item: 'Canned goods', quantity: 10, beneficiary: 'Brgy. Acmac Drive', date: '2026-10-29' },
    { id: 'DS-212', item: 'Noodles', quantity: 1, beneficiary: 'Mental Health Week', date: '2026-12-03' },
    { id: 'DS-291', item: 'T-shirt', quantity: 50, beneficiary: 'Community Pantry', date: '2026-12-19' }
  ]
};

function loadAppData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const data = saved ? JSON.parse(saved) : defaultData;
    if (!data.registeredAdmins) data.registeredAdmins = defaultData.registeredAdmins; // Older saved data may lack admin accounts
    if (data.activeDrive && data.activeDrive.image === 'bg_homepage.jpg') {
      data.activeDrive.image = 'bg_homepage.png';
    }
    return data;
  } catch (e) {
    return defaultData;
  }
}

function saveAppData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('LocalStorage write failed:', e);
  }
}

let appData = loadAppData();
