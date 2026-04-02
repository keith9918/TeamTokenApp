// Solana RPC endpoint - use a dedicated provider in production
export const SOLANA_RPC_URL = 'https://api.mainnet-beta.solana.com';
// For development/testing, use devnet:
// export const SOLANA_RPC_URL = 'https://api.devnet.solana.com';

// VK Token mint address (Pump.fun)
export const TOKEN_MINT_ADDRESS = 'ABZT6GgE9MaziW9baPzZvbVYSxzXNDmAjYZQq8uGpump';

// Token info
export const TOKEN_SYMBOL = 'VK';
export const TOKEN_NAME = 'VectorKeith';
export const TOKEN_DECIMALS = 6; // Pump.fun standard

// Reward defaults (overridden by Firestore config/rewards)
export const DEFAULT_DAILY_LOGIN_AMOUNT = 100;
export const DEFAULT_CHECKIN_AMOUNT = 50;
export const DEFAULT_MINING_RATE_PER_SECOND = 0.01;

// Mining heartbeat interval (ms)
export const HEARTBEAT_INTERVAL = 30000; // 30 seconds
export const HEARTBEAT_EXPIRY = 120000; // 2 minutes

// Price API
export const DEXSCREENER_API_BASE = 'https://api.dexscreener.com';
export const PRICE_CACHE_TTL = 60000; // 60 seconds

// Firebase config
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAkQCy9HYBfG-98mJhym9FRJl6s3yzqMMo',
  authDomain: 'vectorkeith.firebaseapp.com',
  projectId: 'vectorkeith',
  storageBucket: 'vectorkeith.firebasestorage.app',
  messagingSenderId: '909915175838',
  appId: '1:909915175838:web:abb4c68e022efc5b6c348f',
  measurementId: 'G-BMSVD3RH8G',
};

// App
export const APP_NAME = 'VectorKeith';
export const TEAM_SIZE = 17;

// Admin emails — these accounts auto-promote to admin on login
export const ADMIN_EMAILS = [
  'sizhuo.xu@outlook.com',
];
