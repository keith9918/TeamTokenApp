import * as admin from 'firebase-admin';

admin.initializeApp();

// Re-export all cloud functions
export { claimDailyLogin, claimCheckin } from './rewards/claimRewards';
export { startMining, settleMining, expireMiningSessions } from './rewards/settleMining';
export { distributeTokens, calculateShares } from './distribution/distributeTokens';
export { updateRatios, addMember } from './admin/adminFunctions';
