// Source for live-sdk.js (Firebase, trimmed to what live.js uses). Rebuild:
//   npm i firebase@13.5.1 esbuild && npx esbuild live-sdk.src.js --bundle --minify --format=iife --global-name=PressFB --outfile=live-sdk.js
export { initializeApp } from 'firebase/app';
export { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, signInAnonymously, connectAuthEmulator } from 'firebase/auth';
export { getDatabase, connectDatabaseEmulator, ref, set, get, onValue, remove, serverTimestamp, goOffline, goOnline } from 'firebase/database';
