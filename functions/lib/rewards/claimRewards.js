"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.claimCheckin = exports.claimDailyLogin = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = __importStar(require("firebase-admin"));
const db = admin.firestore();
function getTodayDateString() {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const day = String(now.getUTCDate()).padStart(2, '0');
    return `${year}${month}${day}`;
}
async function getRewardsConfig() {
    const snap = await db.doc('config/rewards').get();
    if (!snap.exists) {
        return {
            dailyLoginAmount: 100,
            checkinAmount: 50,
            miningRatePerSecond: 0.01,
            maxMiningHoursPerDay: 8,
        };
    }
    return snap.data();
}
// ── Daily Login Reward ──
exports.claimDailyLogin = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Must be logged in');
    }
    const uid = request.auth.uid;
    const dateStr = getTodayDateString();
    const rewardDocRef = db.doc(`users/${uid}/rewards/${dateStr}`);
    const config = await getRewardsConfig();
    return db.runTransaction(async (tx) => {
        const rewardSnap = await tx.get(rewardDocRef);
        const rewardData = rewardSnap.data();
        if (rewardData?.dailyLoginClaimed) {
            return { success: true, amount: 0, alreadyClaimed: true };
        }
        const amount = config.dailyLoginAmount;
        const currentEarnings = rewardData?.totalDayEarnings || 0;
        tx.set(rewardDocRef, {
            dailyLoginClaimed: true,
            dailyLoginClaimedAt: admin.firestore.FieldValue.serverTimestamp(),
            totalDayEarnings: currentEarnings + amount,
        }, { merge: true });
        // Update user's off-chain balance
        tx.update(db.doc(`users/${uid}`), {
            offChainBalance: admin.firestore.FieldValue.increment(amount),
            lastLoginAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        // Create transaction record
        tx.create(db.collection('transactions').doc(), {
            userId: uid,
            type: 'daily_login',
            amount,
            solanaSignature: null,
            status: 'confirmed',
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            note: `Daily login reward: +${amount}`,
        });
        return { success: true, amount, alreadyClaimed: false };
    });
});
// ── Check-in Reward ──
exports.claimCheckin = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Must be logged in');
    }
    const uid = request.auth.uid;
    const dateStr = getTodayDateString();
    const rewardDocRef = db.doc(`users/${uid}/rewards/${dateStr}`);
    const config = await getRewardsConfig();
    return db.runTransaction(async (tx) => {
        const rewardSnap = await tx.get(rewardDocRef);
        const rewardData = rewardSnap.data();
        if (rewardData?.checkinClaimed) {
            return { success: true, amount: 0, alreadyClaimed: true };
        }
        const amount = config.checkinAmount;
        const currentEarnings = rewardData?.totalDayEarnings || 0;
        tx.set(rewardDocRef, {
            checkinClaimed: true,
            checkinClaimedAt: admin.firestore.FieldValue.serverTimestamp(),
            totalDayEarnings: currentEarnings + amount,
        }, { merge: true });
        tx.update(db.doc(`users/${uid}`), {
            offChainBalance: admin.firestore.FieldValue.increment(amount),
        });
        tx.create(db.collection('transactions').doc(), {
            userId: uid,
            type: 'checkin',
            amount,
            solanaSignature: null,
            status: 'confirmed',
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            note: `Daily check-in reward: +${amount}`,
        });
        return { success: true, amount, alreadyClaimed: false };
    });
});
//# sourceMappingURL=claimRewards.js.map