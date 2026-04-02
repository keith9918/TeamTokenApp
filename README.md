# VectorKeith (VK) - Team Token Distribution App

Cross-platform mobile app for distributing VK tokens to your 17-member team.

## Tech Stack
- **Frontend**: React Native (Expo SDK 55 + Expo Router)
- **Backend**: Firebase (Auth + Firestore + Cloud Functions)
- **Blockchain**: Solana SPL Token (@solana/web3.js v1)
- **Token**: VK (VectorKeith) - `ABZT6GgE9MaziW9baPzZvbVYSxzXNDmAjYZQq8uGpump`

## Quick Start

### 1. Firebase Setup (One-time)

```bash
# Login to Firebase
firebase login

# Create a new project
firebase projects:create vectorkeith-app

# Set the default project
firebase use vectorkeith-app

# Enable Auth and Firestore in Firebase Console:
# https://console.firebase.google.com
# 1. Go to Authentication > Sign-in method > Enable Email/Password
# 2. Go to Firestore Database > Create database > Start in production mode
```

### 2. Get Firebase Config

Go to Firebase Console > Project Settings > General > Your apps > Add app > Web

Copy the config and update `src/utils/constants.ts`:

```typescript
export const FIREBASE_CONFIG = {
  apiKey: 'YOUR_ACTUAL_API_KEY',
  authDomain: 'vectorkeith-app.firebaseapp.com',
  projectId: 'vectorkeith-app',
  storageBucket: 'vectorkeith-app.appspot.com',
  messagingSenderId: 'YOUR_SENDER_ID',
  appId: 'YOUR_APP_ID',
};
```

### 3. Initialize Firestore Data

In Firebase Console > Firestore, create these documents:

**Collection: `config` > Document: `rewards`**
```json
{
  "dailyLoginAmount": 100,
  "checkinAmount": 50,
  "miningRatePerSecond": 0.01,
  "maxMiningHoursPerDay": 8
}
```

**Collection: `config` > Document: `token`**
```json
{
  "mintAddress": "ABZT6GgE9MaziW9baPzZvbVYSxzXNDmAjYZQq8uGpump",
  "decimals": 6,
  "symbol": "VK",
  "name": "VectorKeith"
}
```

### 4. Deploy Cloud Functions

```bash
cd functions
npm run build
cd ..
firebase deploy --only functions
```

### 5. Deploy Firestore Rules

```bash
firebase deploy --only firestore:rules
```

### 6. Run the App

```bash
# Start development server
npx expo start

# Run on Android
npx expo start --android

# Run on iOS
npx expo start --ios
```

### 7. Build for Distribution

```bash
# Install EAS CLI
npm install -g eas-cli

# Login to Expo
eas login

# Build Android APK
eas build --platform android --profile preview

# Build iOS
eas build --platform ios --profile preview
```

## Features
- Daily login & check-in rewards (VK tokens)
- Idle mining (earn VK per second while app runs)
- Solana wallet generation (encrypted on-device)
- Real-time VK token price from DexScreener
- Admin panel for profit-share ratio management
- On-chain SPL token distribution to team wallets

## Project Structure
```
src/
  app/          - Expo Router pages
  components/   - Reusable UI components
  services/     - Business logic (Firebase, Solana, Mining)
  hooks/        - React hooks
  store/        - Zustand state management
  types/        - TypeScript definitions
  utils/        - Constants, formatters

functions/      - Firebase Cloud Functions
  src/rewards/      - Login, check-in, mining rewards
  src/distribution/ - On-chain token distribution
  src/admin/        - Admin operations
```
