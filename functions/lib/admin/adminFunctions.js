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
exports.addMember = exports.updateRatios = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = __importStar(require("firebase-admin"));
const db = admin.firestore();
// ── Update Member Ratios ──
exports.updateRatios = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Must be logged in');
    }
    // Check admin
    const userDoc = await db.doc(`users/${request.auth.uid}`).get();
    if (userDoc.data()?.role !== 'admin') {
        throw new https_1.HttpsError('permission-denied', 'Admin only');
    }
    const { ratios } = request.data;
    if (!Array.isArray(ratios) || ratios.length === 0) {
        throw new https_1.HttpsError('invalid-argument', 'Ratios array required');
    }
    // Validate total equals ~1.0
    const total = ratios.reduce((sum, r) => sum + r.ratio, 0);
    if (Math.abs(total - 1) > 0.02) {
        throw new https_1.HttpsError('invalid-argument', `Total ratio must equal 1.0, got ${total.toFixed(4)}`);
    }
    const batch = db.batch();
    for (const { uid, ratio } of ratios) {
        batch.update(db.doc(`users/${uid}`), {
            profitShareRatio: ratio,
        });
    }
    await batch.commit();
    return { success: true, updatedCount: ratios.length };
});
// ── Add Team Member ──
exports.addMember = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Must be logged in');
    }
    const userDoc = await db.doc(`users/${request.auth.uid}`).get();
    if (userDoc.data()?.role !== 'admin') {
        throw new https_1.HttpsError('permission-denied', 'Admin only');
    }
    const { uid, displayName, email, role } = request.data;
    if (!uid || !displayName || !email) {
        throw new https_1.HttpsError('invalid-argument', 'Missing required fields');
    }
    // Count active members to calculate default ratio
    const activeMembers = await db
        .collection('users')
        .where('isActive', '==', true)
        .get();
    const newMemberCount = activeMembers.size + 1;
    const defaultRatio = 1 / newMemberCount;
    await db.doc(`users/${uid}`).set({
        email,
        displayName,
        role: role || 'member',
        profitShareRatio: defaultRatio,
        walletAddress: '',
        offChainBalance: 0,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        lastLoginAt: admin.firestore.FieldValue.serverTimestamp(),
        isActive: true,
    });
    return { success: true, uid, defaultRatio };
});
//# sourceMappingURL=adminFunctions.js.map