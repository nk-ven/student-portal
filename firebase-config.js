// Firebase configuration (filled with the values you provided)
// If you need to update these later, replace the values below
const firebaseConfig = {
  apiKey: "AIzaSyBPG6dys_xNYORYJXKNL6snLt_08HA-AHk",
  authDomain: "balo-c18bc.firebaseapp.com",
  projectId: "balo-c18bc",
  storageBucket: "balo-c18bc.firebasestorage.app",
  messagingSenderId: "34491254584",
  appId: "1:34491254584:web:63e5b458c56b53e0dfe3cd",
  measurementId: "G-LTJXBNF9SY"
};

// Initialize Firebase using the compat SDK if it's loaded via script tags
if (typeof firebase !== 'undefined') {
  try {
    // Avoid re-initializing if already initialized
    if (!firebase.apps || firebase.apps.length === 0) {
      firebase.initializeApp(firebaseConfig);
    }
    const fbDB = firebase.firestore();
    const fbStorage = firebase.storage();
    const fbAuth = firebase.auth();

    // expose to window for the app to use
    window.fbDB = fbDB;
    window.fbStorage = fbStorage;
    window.fbAuth = fbAuth;
    console.log('Firebase initialized (compat)');
  } catch (err) {
    console.warn('Firebase initialization error:', err);
  }
} else {
  // If modular SDK is loaded as modules elsewhere, provide the config object for that usage
  window._firebaseConfig = firebaseConfig;
}

  // If you want to use a custom collection name for student documents, set it here:
  // You told me your database/collection name is `a123` — we expose that as FIRESTORE_COLLECTION
  window.FIRESTORE_COLLECTION = window.FIRESTORE_COLLECTION || 'a123';

