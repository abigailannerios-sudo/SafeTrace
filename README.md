# SafeTrace — MSU-IIT SafeStay Connect Donation & Inventory Portal

**SafeTrace** is a web-based donation transparency, pledge tracking, warehouse inventory, and relief distribution management system built for **MSU-IIT SafeStay Connect (MISSC)** in Iligan City.

## Group Members (CCC181 – Culminating Project)
* **OTOC** — System Architecture, Data/Persistence Layer (`js/data.js`), Core Donor & Admin Workflows
* **MONERA** — Requirements (SRS/RTM), System Diagrams, UI/UX Prototyping, Campaigns & Media Module
* **RIOS** — Git/GitHub Collaboration, Security & Validation, QA Testing & Inspection, Documentation

## Current Scope vs. Future ITE 198 Integration
* **CCC181 (Active Now):** Runs on browser `localStorage` (`safestay_system_data_v3`) with seeded sample data for reliable local/offline demonstration.
* **ITE 198 (Staged):** `js/data.js` already includes `isSupabaseConfigured()`, Supabase client setup, and async CRUD helpers (`fetchAppDataAsync`, `insertDonationAsync`, `confirmReceiptAsync`, `dispatchGoodsAsync`, `postDriveAsync`) for future PostgreSQL integration.

## Repository Structure
```text
├── index.html             # Public Donor & Student Transparency Portal
├── admin.html             # Restricted MISSC Administrator Workspace
├── css/
│   ├── brand.css          # Brand variables, shared modals, badges & form styles
│   ├── donor.css          # Donor portal & campaign carousel styles
│   └── admin.css          # Admin auth & 5-tab workspace styles
├── js/
│   ├── supabase-config.js # Placeholder Supabase config (kept empty for CCC181)
│   ├── data.js            # Data layer (Supabase + localStorage fallback)
│   ├── donor.js           # Donor pledges, QR zoom, carousel & reference tracker
│   └── admin.js           # Admin auth, KPIs, intake, stock updates & dispatches
├── Classic.png            # SafeTrace flat shield logo
├── 3d.png                 # SafeTrace 3D shield logo
└── bg_homepage.jpg        # Default campaign banner image
