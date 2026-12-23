# 🏫 Biddalok by SoftDows (বিদ্যালোক)
### School & Institution Management Desktop Software (PC EXE & Web)

**Biddalok (বিদ্যালোক)** একটি আধুনিক, সুপার ফাস্ট ও অফলাইন-ফার্স্ট স্কুল এবং শিক্ষাপ্রতিষ্ঠান ম্যানেজমেন্ট সফটওয়্যার। এটি ইন্টারনেট সংযোগ ছাড়াই পিসিতে স্বয়ংক্রিয়ভাবে সুপার ফাস্ট ডাটাবেজ সহ কাজ করে।

---

## 👨‍💻 ডেভেলপার ও সাপোর্ট পরিচিতি (Developer & Support)
- **প্রতিষ্ঠাতা ও ডেভেলপার:** আনসার আহাম্মদ (Ansar Ahammad)
- **প্রতিষ্ঠান:** SoftDows (সফটডাউস)
- **মোবাইল:** 01813011052
- **ইমেইল:** ahammadansar75@gmail.com
- **ওয়েবসাইট:** [softdows.com/biddalok](https://softdows.com/biddalok)
- **বর্তমান ভার্সন:** v1.1.0

---

## 🛠️ প্রযুক্তি ও টুলচেইন ভার্সন (Technology Stack & Toolchain)
- **Runtime Environment:** Node.js v20+ / Electron v33.2.1
- **Frontend Core:** React 19, TypeScript 5.8
- **Build Tool:** Vite 6
- **Styling:** Tailwind CSS v4
- **State Management:** Zustand v5 (with local/indexedDB hybrid persistence)
- **Database Engine:** Dexie.js v4.4 (IndexedDB)
- **Package Manager:** npm (canonical lockfile `package-lock.json`)

---

## 💻 প্রজেক্ট রান ও ডেভেলপমেন্ট গাইড (Development & Scripts)

### ১. ডিপেনডেন্সি ইন্সটল (Clean Reproducible Install)
```bash
npm ci
```
*(অথবা সাধারণ ডেভেলপমেন্টে: `npm install`)*

### ২. টাইপচেক ও লিন্টিং (Type Safety & Code Quality)
```bash
# TypeScript type checking (Zero error threshold)
npm run typecheck

# Code quality & ESLint checking
npm run lint
```

### ৩. অটোমেটেড টেস্ট রান (Unit & Characterization Tests)
```bash
npm run test
```

### ৪. ডেভেলপমেন্ট মোড (Live Development)
```bash
# Web & Server mode (Port 3000)
npm run dev

# Electron Desktop mode with hot preview
npm run electron:dev
```

### ৫. প্রডাকশন বিল্ড ও ইন্সটলার (Production Build & Installer)
```bash
# Web production bundle
npm run build

# Windows Desktop Installer (.exe) build
npm run electron:build:win
```

বিল্ড সম্পন্ন হলে **`release/`** ফোল্ডারে ইনস্টলার পাওয়া যাবে:
1. `Biddalok by SoftDows Setup 1.1.0.exe` (NSIS Installer)
2. `Biddalok by SoftDows 1.1.0.exe` (Portable EXE)

---

## ⚡ অফলাইন সুপার ফাস্ট ডাটাবেজ ও ব্যাকআপ সুবিধা
- **IndexedDB (Dexie v4) + LocalStorage Hybrid Architecture:** পিসিতে হাজার হাজার শিক্ষার্থীর তথ্য মুহূর্তের মধ্যে লোড হবে।
- **ওয়ান-ক্লিক ব্যাকআপ ও রিস্টোর:** সিস্টেম অ্যাডমিন থেকে যেকোনো সময় পুরো প্রতিষ্ঠানের সব ডেটা এনক্রিপ্ট/ডিক্রিপ্ট ফরম্যাটে `.json` ফাইলে ব্যাকআপ ও রিস্টোর করা যায়।
- **জিরো কনফিগারেশন:** কোনো আলাদা SQL সার্ভার বা বাহ্যিক ক্লাউড ডাটাবেজ ছাড়া শতভাগ অফলাইনে ব্যবহারযোগ্য।

---

## 📜 কপিরাইট ও লাইসেন্স
&copy; 2026 **SoftDows** (Developed by **Ansar Ahammad**). Licensed under the **Apache License, Version 2.0** — see [LICENSE](./LICENSE) and [NOTICE](./NOTICE). Third-party libraries and bundled fonts remain under their respective licenses ([THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)).
