import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import { TEAM_SIZE, ADMIN_EMAILS, DEFAULT_MINING_RATE_PER_SECOND } from '../utils/constants';

export async function signIn(email: string, password: string) {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  // Auto-promote admin emails
  const isAdmin = ADMIN_EMAILS.includes(email.toLowerCase());
  await setDoc(
    doc(db, 'users', credential.user.uid),
    {
      lastLoginAt: serverTimestamp(),
      ...(isAdmin ? { role: 'admin' } : {}),
    },
    { merge: true }
  );
  return credential.user;
}

export async function signUp(
  email: string,
  password: string,
  displayName: string
) {
  const credential = await createUserWithEmailAndPassword(
    auth,
    email,
    password
  );
  // Create user document
  await setDoc(doc(db, 'users', credential.user.uid), {
    email,
    displayName,
    role: 'member',
    profitShareRatio: 1 / TEAM_SIZE,
    miningRatePerSecond: DEFAULT_MINING_RATE_PER_SECOND,
    walletAddress: '',
    offChainBalance: 0,
    createdAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
    isActive: true,
  });
  return credential.user;
}

export async function signOut() {
  await firebaseSignOut(auth);
}

export function onAuthChange(callback: (user: FirebaseUser | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export function getCurrentUser() {
  return auth.currentUser;
}
