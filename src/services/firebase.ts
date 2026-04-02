import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';
import { FIREBASE_CONFIG } from '../utils/constants';

const app = initializeApp(FIREBASE_CONFIG);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const functions = getFunctions(app);

// Initialize default config documents if they don't exist
export async function ensureFirestoreConfig() {
  try {
    const rewardsRef = doc(db, 'config', 'rewards');
    const rewardsSnap = await getDoc(rewardsRef);
    if (!rewardsSnap.exists()) {
      await setDoc(rewardsRef, {
        dailyLoginAmount: 100,
        checkinAmount: 50,
        miningRatePerSecond: 0.01,
      });
      console.log('Created default rewards config');
    }

    const tokenRef = doc(db, 'config', 'token');
    const tokenSnap = await getDoc(tokenRef);
    if (!tokenSnap.exists()) {
      await setDoc(tokenRef, {
        mintAddress: 'ABZT6GgE9MaziW9baPzZvbVYSxzXNDmAjYZQq8uGpump',
        decimals: 6,
        symbol: 'VK',
        name: 'VectorKeith',
      });
      console.log('Created default token config');
    }
  } catch (error) {
    // Config creation may fail if rules haven't been deployed yet - that's ok
    console.warn('Config init skipped (may need admin login first):', error);
  }
}

export default app;
