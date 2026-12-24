# MARUF APP STORE — Render Deployment Guide

এই প্রজেক্টটি একটি **React + Vite Static Web App** এবং এটি সরাসরি আপনার আলাদা **`marufappstore`** Firebase প্রজেক্টের সাথে সংযুক্ত। কোনো আলাদা ব্যাকএন্ড সার্ভার বা গোপন API key লাগবে না।

## Option 1: Render Blueprint (সবচেয়ে সহজ — Recommended)
1. পুরো প্রজেক্টটি আপনার GitHub রিপোজিটরিতে Push করুন।
2. [Render Dashboard](https://dashboard.render.com/) এ গিয়ে **New → Blueprint** ক্লিক করুন।
3. আপনার GitHub রিপোজিটরি সিলেক্ট করুন।
4. Render নিজে থেকেই `render.yaml` পড়ে নিচের সবকিছু সেট করে নেবে:
   - **Type:** Static Site (`maruf-app-store`)
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
   - **Node Version:** `22`
   - **SPA Rewrite:** `/* -> /index.html` (যেকোনো পেজে Refresh দিলেও 404 আসবে না)
   - **Security Headers & Asset Caching**
5. **Apply** ক্লিক করলেই লাইভ হয়ে যাবে!

## Option 2: Manual Static Site
যদি ম্যানুয়ালি বানাতে চান:
- **New → Static Site** → GitHub repo সিলেক্ট করুন।
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `dist`
- **Environment Variable:** `NODE_VERSION` = `22`
- **Redirects/Rewrites** ট্যাবে গিয়ে যোগ করুন:
  - Source: `/*`
  - Destination: `/index.html`
  - Action: **Rewrite**

## Deploy করার পর অবশ্যই যেটি করবেন (Google Sign-In এর জন্য)
Render আপনাকে একটি লাইভ URL দেবে (যেমন `https://maruf-app-store.onrender.com`)।
1. [Firebase Console](https://console.firebase.google.com/project/marufappstore/authentication/settings) খুলুন (**`marufappstore`** প্রজেক্ট)।
2. **Authentication → Settings → Authorized domains** এ যান।
3. **Add domain** এ আপনার Render ডোমেইনটি (যেমন `maruf-app-store.onrender.com` — `https://` ছাড়া) যোগ করুন।
   - এটি না করলে **Google Sign-In** কাজ করবে না (`auth/unauthorized-domain`)।

## অতিরিক্ত নোট
- **Composite Indexes:** `firestore.indexes.json` ফাইলটি চাইলে Firebase CLI দিয়ে (`firebase deploy --only firestore:indexes`) বা Firebase Console থেকে যোগ করতে পারেন।
- **Security Rules:** `firestore.rules` ইতিমধ্যেই **`marufappstore`** প্রজেক্টে ডেপ্লয় করা আছে।
- **Secret Keys:** ফ্রন্টএন্ডে কোনো private/service-account key নেই। `firebase-applet-config.json` শুধু পাবলিক Firebase Web SDK কনফিগারেশন রাখে।
