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
exports.distributeTokens = exports.calculateShares = void 0;
const https_1 = require("firebase-functions/v2/https");
const admin = __importStar(require("firebase-admin"));
const web3_js_1 = require("@solana/web3.js");
const spl_token_1 = require("@solana/spl-token");
const db = admin.firestore();
// Load from environment / Secret Manager
function getTreasuryKeypair() {
    const secretKey = process.env.TREASURY_SECRET_KEY;
    if (!secretKey) {
        throw new https_1.HttpsError('internal', 'Treasury key not configured');
    }
    const keyArray = JSON.parse(secretKey);
    return web3_js_1.Keypair.fromSecretKey(new Uint8Array(keyArray));
}
function getConnection() {
    const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
    return new web3_js_1.Connection(rpcUrl, 'confirmed');
}
function getTokenMint() {
    const mint = process.env.TOKEN_MINT_ADDRESS;
    if (!mint)
        throw new https_1.HttpsError('internal', 'Token mint not configured');
    return new web3_js_1.PublicKey(mint);
}
// ── Calculate Shares (Preview) ──
exports.calculateShares = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Must be logged in');
    }
    // Check admin role
    const userDoc = await db.doc(`users/${request.auth.uid}`).get();
    if (userDoc.data()?.role !== 'admin') {
        throw new https_1.HttpsError('permission-denied', 'Admin only');
    }
    const { totalAmount } = request.data;
    if (!totalAmount || totalAmount <= 0) {
        throw new https_1.HttpsError('invalid-argument', 'Invalid amount');
    }
    const membersSnap = await db
        .collection('users')
        .where('isActive', '==', true)
        .get();
    return membersSnap.docs.map((doc) => {
        const data = doc.data();
        return {
            userId: doc.id,
            displayName: data.displayName,
            ratio: data.profitShareRatio,
            amount: totalAmount * data.profitShareRatio,
            walletAddress: data.walletAddress || '',
        };
    });
});
// ── Distribute Tokens (On-chain) ──
exports.distributeTokens = (0, https_1.onCall)({ timeoutSeconds: 300 }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError('unauthenticated', 'Must be logged in');
    }
    const userDoc = await db.doc(`users/${request.auth.uid}`).get();
    if (userDoc.data()?.role !== 'admin') {
        throw new https_1.HttpsError('permission-denied', 'Admin only');
    }
    const { totalAmount } = request.data;
    if (!totalAmount || totalAmount <= 0) {
        throw new https_1.HttpsError('invalid-argument', 'Invalid amount');
    }
    const connection = getConnection();
    const treasury = getTreasuryKeypair();
    const mintAddress = getTokenMint();
    const tokenDecimals = parseInt(process.env.TOKEN_DECIMALS || '6');
    // Get all active members
    const membersSnap = await db
        .collection('users')
        .where('isActive', '==', true)
        .get();
    const members = membersSnap.docs
        .map((doc) => ({ uid: doc.id, ...doc.data() }))
        .filter((m) => m.walletAddress);
    if (members.length === 0) {
        throw new https_1.HttpsError('failed-precondition', 'No members with wallets');
    }
    // Create batch record
    const batchRef = db.collection('distribution_batches').doc();
    const distributions = [];
    // Get treasury ATA
    const treasuryATA = await (0, spl_token_1.getOrCreateAssociatedTokenAccount)(connection, treasury, mintAddress, treasury.publicKey);
    // Process members in groups of 5
    const BATCH_SIZE = 5;
    for (let i = 0; i < members.length; i += BATCH_SIZE) {
        const batch = members.slice(i, i + BATCH_SIZE);
        const tx = new web3_js_1.Transaction();
        for (const member of batch) {
            const memberData = member;
            const amount = totalAmount * memberData.profitShareRatio;
            const rawAmount = Math.floor(amount * Math.pow(10, tokenDecimals));
            try {
                const memberPubkey = new web3_js_1.PublicKey(memberData.walletAddress);
                const memberATA = await (0, spl_token_1.getOrCreateAssociatedTokenAccount)(connection, treasury, mintAddress, memberPubkey);
                tx.add((0, spl_token_1.createTransferInstruction)(treasuryATA.address, memberATA.address, treasury.publicKey, rawAmount, [], spl_token_1.TOKEN_PROGRAM_ID));
                distributions.push({
                    userId: member.uid,
                    walletAddress: memberData.walletAddress,
                    ratio: memberData.profitShareRatio,
                    amount,
                    solanaSignature: '',
                    status: 'pending',
                });
            }
            catch (error) {
                distributions.push({
                    userId: member.uid,
                    walletAddress: memberData.walletAddress,
                    ratio: memberData.profitShareRatio,
                    amount,
                    solanaSignature: '',
                    status: 'failed',
                    error: error.message,
                });
            }
        }
        // Send transaction
        if (tx.instructions.length > 0) {
            const batchStartIdx = distributions.length - batch.length;
            try {
                const signature = await (0, web3_js_1.sendAndConfirmTransaction)(connection, tx, [
                    treasury,
                ]);
                // Update distribution entries with signature
                for (let j = batchStartIdx; j < distributions.length; j++) {
                    if (distributions[j].status === 'pending') {
                        distributions[j].solanaSignature = signature;
                        distributions[j].status = 'confirmed';
                    }
                }
                // Create transaction records
                const firestoreBatch = db.batch();
                for (let j = batchStartIdx; j < distributions.length; j++) {
                    if (distributions[j].status === 'confirmed') {
                        firestoreBatch.create(db.collection('transactions').doc(), {
                            userId: distributions[j].userId,
                            type: 'distribution',
                            amount: distributions[j].amount,
                            solanaSignature: signature,
                            status: 'confirmed',
                            createdAt: admin.firestore.FieldValue.serverTimestamp(),
                            note: `Token distribution: ${distributions[j].amount.toFixed(2)} tokens`,
                        });
                        // Deduct from off-chain balance
                        firestoreBatch.update(db.doc(`users/${distributions[j].userId}`), {
                            offChainBalance: admin.firestore.FieldValue.increment(-distributions[j].amount),
                        });
                    }
                }
                await firestoreBatch.commit();
            }
            catch (error) {
                console.error('Transaction failed:', error);
                for (let j = batchStartIdx; j < distributions.length; j++) {
                    if (distributions[j].status === 'pending') {
                        distributions[j].status = 'failed';
                    }
                }
            }
        }
    }
    // Save batch record
    await batchRef.set({
        triggeredBy: request.auth.uid,
        totalAmount,
        memberCount: members.length,
        status: distributions.every((d) => d.status === 'confirmed')
            ? 'completed'
            : 'partial_failure',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        completedAt: admin.firestore.FieldValue.serverTimestamp(),
        distributions,
    });
    return {
        batchId: batchRef.id,
        status: 'completed',
        distributions: distributions.map((d) => ({
            userId: d.userId,
            amount: d.amount,
            status: d.status,
        })),
    };
});
//# sourceMappingURL=distributeTokens.js.map