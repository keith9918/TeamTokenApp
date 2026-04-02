import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import {
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import {
  getOrCreateAssociatedTokenAccount,
  createTransferInstruction,
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token';

const db = admin.firestore();

// Load from environment / Secret Manager
function getTreasuryKeypair(): Keypair {
  const secretKey = process.env.TREASURY_SECRET_KEY;
  if (!secretKey) {
    throw new HttpsError('internal', 'Treasury key not configured');
  }
  const keyArray = JSON.parse(secretKey);
  return Keypair.fromSecretKey(new Uint8Array(keyArray));
}

function getConnection(): Connection {
  const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
  return new Connection(rpcUrl, 'confirmed');
}

function getTokenMint(): PublicKey {
  const mint = process.env.TOKEN_MINT_ADDRESS;
  if (!mint) throw new HttpsError('internal', 'Token mint not configured');
  return new PublicKey(mint);
}

// ── Calculate Shares (Preview) ──
export const calculateShares = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Must be logged in');
  }

  // Check admin role
  const userDoc = await db.doc(`users/${request.auth.uid}`).get();
  if (userDoc.data()?.role !== 'admin') {
    throw new HttpsError('permission-denied', 'Admin only');
  }

  const { totalAmount } = request.data;
  if (!totalAmount || totalAmount <= 0) {
    throw new HttpsError('invalid-argument', 'Invalid amount');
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
export const distributeTokens = onCall(
  { timeoutSeconds: 300 },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Must be logged in');
    }

    const userDoc = await db.doc(`users/${request.auth.uid}`).get();
    if (userDoc.data()?.role !== 'admin') {
      throw new HttpsError('permission-denied', 'Admin only');
    }

    const { totalAmount } = request.data;
    if (!totalAmount || totalAmount <= 0) {
      throw new HttpsError('invalid-argument', 'Invalid amount');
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
      .filter((m: any) => m.walletAddress);

    if (members.length === 0) {
      throw new HttpsError('failed-precondition', 'No members with wallets');
    }

    // Create batch record
    const batchRef = db.collection('distribution_batches').doc();
    const distributions: any[] = [];

    // Get treasury ATA
    const treasuryATA = await getOrCreateAssociatedTokenAccount(
      connection,
      treasury,
      mintAddress,
      treasury.publicKey
    );

    // Process members in groups of 5
    const BATCH_SIZE = 5;
    for (let i = 0; i < members.length; i += BATCH_SIZE) {
      const batch = members.slice(i, i + BATCH_SIZE);
      const tx = new Transaction();

      for (const member of batch) {
        const memberData = member as any;
        const amount = totalAmount * memberData.profitShareRatio;
        const rawAmount = Math.floor(amount * Math.pow(10, tokenDecimals));

        try {
          const memberPubkey = new PublicKey(memberData.walletAddress);
          const memberATA = await getOrCreateAssociatedTokenAccount(
            connection,
            treasury,
            mintAddress,
            memberPubkey
          );

          tx.add(
            createTransferInstruction(
              treasuryATA.address,
              memberATA.address,
              treasury.publicKey,
              rawAmount,
              [],
              TOKEN_PROGRAM_ID
            )
          );

          distributions.push({
            userId: member.uid,
            walletAddress: memberData.walletAddress,
            ratio: memberData.profitShareRatio,
            amount,
            solanaSignature: '',
            status: 'pending',
          });
        } catch (error: any) {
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
          const signature = await sendAndConfirmTransaction(connection, tx, [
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
                offChainBalance: admin.firestore.FieldValue.increment(
                  -distributions[j].amount
                ),
              });
            }
          }
          await firestoreBatch.commit();
        } catch (error: any) {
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
  }
);
