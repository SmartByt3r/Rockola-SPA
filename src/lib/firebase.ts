import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyCdz5GhI0nAKKbK77t6EI9K9zmNVlAtZYg',
  authDomain: 'rockola-ed7c5.firebaseapp.com',
  projectId: 'rockola-ed7c5',
  storageBucket: 'rockola-ed7c5.firebasestorage.app',
  messagingSenderId: '16916129452',
  appId: '1:16916129452:web:1e7a47fe3bd635d7bc2109',
};

export const GOOGLE_WEB_CLIENT_ID = '16916129452-8n4ovb9cpl5mst32atrulmst1a41m2gi.apps.googleusercontent.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
