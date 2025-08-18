
import { initializeApp, getApp, getApps } from 'firebase/app';
import { getStorage } from 'firebase/storage';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';


const firebaseConfig = {
  projectId: 'whisperwaves-jtpeu',
  appId: '1:962056902526:web:ca6946ded7954dab9cc52f',
  storageBucket: 'whisperwaves-jtpeu.firebasestorage.app',
  apiKey: 'AIzaSyCzkSgFznNU28DDU7dGDafqYFCwApC55JI',
  authDomain: 'whisperwaves-jtpeu.firebaseapp.com',
  messagingSenderId: '962056902526',
  measurementId: '',
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const storage = getStorage(app);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();


export { app, storage, auth, db, googleProvider };
