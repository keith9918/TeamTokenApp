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
exports.expireMiningSessions = exports.settleMining = exports.startMining = void 0;
const https_1 = require("firebase-functions/v2/https");
const scheduler_1 = require("firebase-functions/v2/scheduler");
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
// ── Start Mining Session ──
exports.startMining = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Must be logged in');
    }
    const uid = request.auth.uid;
    const dateStr = getTodayDateString();
    // Check if there's already an active session
    const activeSessions = await db
        .collection('mining_sessions')
        .where('userId', '==', uid)
        .where('status', '==', 'active')
        .get();
    if (!activeSessions.empty) {
        // Settle existing sessions first
        for (const doc of activeSessions.docs) {
            await settleSession(doc.id, doc.data());
        }
    }
    // Create new session
    const sessionRef = db.collection('mining_sessions').doc();
    await sessionRef.set({
        userId: uid,
        startedAt: admin.firestore.FieldValue.serverTimestamp(),
        lastHeartbeat: admin.firestore.FieldValue.serverTimestamp(),
        endedAt: null,
        accumulatedSeconds: 0,
        tokensEarned: 0,
        status: 'active',
        date: dateStr,
    });
    return { sessionId: sessionRef.id };
});
// ── Settle Mining Session ──
exports.settleMining = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Must be logged in');
    }
    const { sessionId } = request.data;
    if (!sessionId) {
        throw new https_1.HttpsError('invalid-argument', 'Session ID required');
    }
    const sessionRef = db.doc(`mining_sessions/${sessionId}`);
    const sessionSnap = await sessionRef.get();
    if (!sessionSnap.exists) {
        throw new https_1.HttpsError('not-found', 'Session not found');
    }
    const sessionData = sessionSnap.data();
    if (sessionData.userId !== request.auth.uid) {
        throw new https_1.HttpsError('permission-denied', 'Not your session');
    }
    if (sessionData.status !== 'active') {
        return {
            tokensEarned: sessionData.tokensEarned || 0,
            duration: sessionData.accumulatedSeconds || 0,
        };
    }
    return settleSession(sessionId, sessionData);
});
async function settleSession(sessionId, sessionData) {
    const config = await getRewardsConfig();
    const uid = sessionData.userId;
    const dateStr = sessionData.date || getTodayDateString();
    // Calculate duration based on heartbeat timestamps
    const startedAt = sessionData.startedAt?.toDate?.();
    const lastHeartbeat = sessionData.lastHeartbeat?.toDate?.();
    if (!startedAt || !lastHeartbeat) {
        throw new Error('Invalid session timestamps');
    }
    const durationSeconds = Math.floor((lastHeartbeat.getTime() - startedAt.getTime()) / 1000);
    // Get today's existing mining data
    const rewardRef = db.doc(`users/${uid}/rewards/${dateStr}`);
    const rewardSnap = await rewardRef.get();
    const existingMiningSeconds = rewardSnap.data()?.miningAccumulatedSeconds || 0;
    // Apply daily cap
    const maxSeconds = config.maxMiningHoursPerDay * 3600;
    const remainingSeconds = Math.max(0, maxSeconds - existingMiningSeconds);
    const validSeconds = Math.min(durationSeconds, remainingSeconds);
    // Calculate tokens
    const tokensEarned = validSeconds * config.miningRatePerSecond;
    // Batch write
    const batch = db.batch();
    // Update session
    batch.update(db.doc(`mining_sessions/${sessionId}`), {
        status: 'settled',
        endedAt: admin.firestore.FieldValue.serverTimestamp(),
        accumulatedSeconds: validSeconds,
        tokensEarned,
    });
    // Update daily rewards
    const currentEarnings = rewardSnap.data()?.totalDayEarnings || 0;
    const currentMiningTokens = rewardSnap.data()?.miningTokensEarned || 0;
    batch.set(rewardRef, {
        miningAccumulatedSeconds: existingMiningSeconds + validSeconds,
        miningTokensEarned: currentMiningTokens + tokensEarned,
        totalDayEarnings: currentEarnings + tokensEarned,
    }, { merge: true });
    // Update user balance
    if (tokensEarned > 0) {
        batch.update(db.doc(`users/${uid}`), {
            offChainBalance: admin.firestore.FieldValue.increment(tokensEarned),
        });
        // Create transaction
        batch.create(db.collection('transactions').doc(), {
            userId: uid,
            type: 'mining',
            amount: tokensEarned,
            solanaSignature: null,
            status: 'confirmed',
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            note: `Mining reward: ${validSeconds}s at ${config.miningRatePerSecond}/s`,
        });
    }
    await batch.commit();
    return { tokensEarned, duration: validSeconds };
}
// ── Scheduled: Expire stale mining sessions ──
// Runs every 5 minutes to auto-settle sessions with no heartbeat for 2+ minutes
exports.expireMiningSessions = (0, scheduler_1.onSchedule)('every 5 minutes', async () => {
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
    const staleSessions = await db
        .collection('mining_sessions')
        .where('status', '==', 'active')
        .where('lastHeartbeat', '<', admin.firestore.Timestamp.fromDate(twoMinutesAgo))
        .get();
    for (const doc of staleSessions.docs) {
        try {
            await settleSession(doc.id, doc.data());
            console.log(`Auto-settled session ${doc.id}`);
        }
        catch (error) {
            console.error(`Failed to settle session ${doc.id}:`, error);
        }
    }
});
//# sourceMappingURL=settleMining.js.map