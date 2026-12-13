import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
export const app =
  getApps()[0] ||
  initializeApp({
    apiKey: "AIzaSyAMO3Ketl2NnoGlgVwT9rzAE-9jAC9fSMY",
    authDomain: "geanepinheirodatabase.firebaseapp.com",
    projectId: "geanepinheirodatabase",
    storageBucket: "geanepinheirodatabase.firebasestorage.app",
    messagingSenderId: "263246128727",
    appId: "1:263246128727:web:615dfe7f2a63641a192512",
    measurementId: "G-PY9ZHJKF82",
  });
export const auth = getAuth(app);
export async function analytics() {
  const sdk = await import("firebase/analytics");
  if (await sdk.isSupported()) sdk.getAnalytics(app);
}
