// Firebase configuration and initialization
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDZ0RFm-yQJedwyYldx8DEJNVODYKp96As",
  authDomain: "daily-life-tracker-bd.firebaseapp.com",
  projectId: "daily-life-tracker-bd",
  storageBucket: "daily-life-tracker-bd.firebasestorage.app",
  messagingSenderId: "1051950717201",
  appId: "1:1051950717201:web:2f5c76dfd79168d41e14b0",
  measurementId: "G-S1BMFJHMT8"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Google Auth Provider
export const googleProvider = new GoogleAuthProvider();

// Configure Google Provider to force account selection and show popup
googleProvider.setCustomParameters({
  prompt: 'select_account',
  display: 'popup'
});

// Initialize Analytics (optional)
export const analytics = typeof window !== "undefined" ? getAnalytics(app) : null;

export { app };