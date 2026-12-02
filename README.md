# FinHub
Split expenses · personal ledger · birthdays · sticky notes. All data is stored locally (localStorage), works offline.

## Run locally
    npm install
    npm run dev          # http://localhost:5173
    npm run dev -- --host   # also reachable from your phone on the same Wi-Fi

## Build Android APK (Capacitor)
    npm install @capacitor/core @capacitor/cli @capacitor/android
    npm run build
    npx cap add android
    npx cap sync
    npx cap open android   # opens Android Studio -> Build > Build APK(s)
After every code change: `npm run build && npx cap sync`.
