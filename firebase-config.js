import { initializeApp } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";
import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDaDGnKA9lREhIdkT7LOfMRZTgxYUu_q5w",
  authDomain: "kiperflow.firebaseapp.com",
  projectId: "kiperflow",
  storageBucket: "kiperflow.firebasestorage.app",
  messagingSenderId: "684812476676",
  appId: "1:684812476676:web:7530f604fd09a66ebb7051",
  measurementId: "G-PB67PWXESF"
};

const isFirebaseConfigured =
  !!firebaseConfig.apiKey &&
  !!firebaseConfig.authDomain &&
  !!firebaseConfig.projectId &&
  !!firebaseConfig.appId;

let app = null;
let auth = null;
let provider = null;
let db = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  provider = new GoogleAuthProvider();
  db = getFirestore(app);
}

export { app, auth, provider, db, isFirebaseConfigured };