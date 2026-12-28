import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: 'AIzaSyCOuxQl6NAWxUY9YvKXdsWePl6SwbJBdUo',
  authDomain: 'skillforge-studio.firebaseapp.com',
  projectId: 'skillforge-studio',
  storageBucket: 'skillforge-studio.firebasestorage.app',
  messagingSenderId: '475272453470',
  appId: '1:475272453470:web:0a3a00120cb6e24f9cc3cf',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(firebaseApp);
