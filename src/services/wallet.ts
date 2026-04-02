import { Keypair } from '@solana/web3.js';
import * as Crypto from 'expo-crypto';
import { Buffer } from 'buffer';
import { Platform } from 'react-native';
import { updateUserWallet } from './firestore';
import { gcm } from '@noble/ciphers/aes.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

// Web fallback for SecureStore (localStorage)
const storage = {
  async getItemAsync(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return localStorage.getItem(key);
    }
    const SecureStore = require('expo-secure-store');
    return SecureStore.getItemAsync(key);
  },
  async setItemAsync(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
      return;
    }
    const SecureStore = require('expo-secure-store');
    return SecureStore.setItemAsync(key, value);
  },
  async deleteItemAsync(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      localStorage.removeItem(key);
      return;
    }
    const SecureStore = require('expo-secure-store');
    return SecureStore.deleteItemAsync(key);
  },
};

const WALLET_SK_KEY = 'wallet_encrypted_sk';
const WALLET_PK_KEY = 'wallet_public_key';
const WALLET_SALT_KEY = 'wallet_salt';
const WALLET_ENC_VERSION_KEY = 'wallet_enc_version';

const CURRENT_ENC_VERSION = 2;
const PBKDF2_ITERATIONS = 10000;

// ── V2: AES-256-GCM encryption ──

function deriveKeyV2(pin: string, salt: Uint8Array): Uint8Array {
  const encoder = new TextEncoder();
  return pbkdf2(sha256, encoder.encode(pin), salt, {
    c: PBKDF2_ITERATIONS,
    dkLen: 32,
  });
}

function encryptV2(secretKey: Uint8Array, pin: string): { salt: string; nonce: string; ciphertext: string } {
  const salt = Crypto.getRandomBytes(32);
  const nonce = Crypto.getRandomBytes(12); // 96-bit nonce for AES-GCM
  const key = deriveKeyV2(pin, salt);
  const cipher = gcm(key, nonce);
  const ciphertext = cipher.encrypt(secretKey);

  return {
    salt: bytesToHex(salt),
    nonce: bytesToHex(nonce),
    ciphertext: bytesToHex(ciphertext),
  };
}

function decryptV2(ciphertextHex: string, nonceHex: string, saltHex: string, pin: string): Uint8Array {
  const salt = hexToBytes(saltHex);
  const nonce = hexToBytes(nonceHex);
  const ciphertext = hexToBytes(ciphertextHex);
  const key = deriveKeyV2(pin, salt);
  const cipher = gcm(key, nonce);
  return cipher.decrypt(ciphertext); // Throws if auth tag fails (wrong PIN)
}

// ── V1 (legacy): XOR encryption ──

async function deriveKeyV1(pin: string, salt: string): Promise<Uint8Array> {
  const input = pin + salt;
  const hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    input
  );
  return Buffer.from(hash, 'hex');
}

function xorEncrypt(data: Uint8Array, key: Uint8Array): Uint8Array {
  const result = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    result[i] = data[i] ^ key[i % key.length];
  }
  return result;
}

// ── Storage helpers ──

async function storeEncryptedV2(
  encData: { salt: string; nonce: string; ciphertext: string },
  publicKey: string
) {
  // Store as JSON blob
  const blob = JSON.stringify({
    v: CURRENT_ENC_VERSION,
    s: encData.salt,
    n: encData.nonce,
    c: encData.ciphertext,
  });
  await storage.setItemAsync(WALLET_SK_KEY, blob);
  await storage.setItemAsync(WALLET_PK_KEY, publicKey);
  await storage.setItemAsync(WALLET_ENC_VERSION_KEY, String(CURRENT_ENC_VERSION));
  // Clean up legacy salt key
  await storage.deleteItemAsync(WALLET_SALT_KEY).catch(() => {});
}

async function getEncryptionVersion(): Promise<number> {
  const ver = await storage.getItemAsync(WALLET_ENC_VERSION_KEY);
  return ver ? parseInt(ver, 10) : 1;
}

// ── Public API ──

export async function generateWallet(
  uid: string,
  pin: string
): Promise<{ publicKey: string; created: boolean }> {
  // Check if wallet already exists
  const existingPk = await storage.getItemAsync(WALLET_PK_KEY);
  if (existingPk) {
    return { publicKey: existingPk, created: false };
  }

  // Generate new keypair
  const keypair = Keypair.generate();
  const publicKey = keypair.publicKey.toBase58();
  const secretKey = keypair.secretKey;

  // Encrypt with V2 (AES-256-GCM)
  const encData = encryptV2(secretKey, pin);
  await storeEncryptedV2(encData, publicKey);

  // Update Firestore with public key only
  await updateUserWallet(uid, publicKey);

  return { publicKey, created: true };
}

export async function getStoredPublicKey(): Promise<string | null> {
  return storage.getItemAsync(WALLET_PK_KEY);
}

export async function getKeypair(pin: string): Promise<Keypair | null> {
  try {
    const encryptedRaw = await storage.getItemAsync(WALLET_SK_KEY);
    if (!encryptedRaw) return null;

    const version = await getEncryptionVersion();
    let secretKeyBytes: Uint8Array;

    if (version >= 2) {
      // V2: AES-256-GCM
      const blob = JSON.parse(encryptedRaw);
      secretKeyBytes = decryptV2(blob.c, blob.n, blob.s, pin);
    } else {
      // V1 (legacy): XOR — decrypt then migrate to V2
      const salt = await storage.getItemAsync(WALLET_SALT_KEY);
      if (!salt) return null;

      const encKey = await deriveKeyV1(pin, salt);
      const encrypted = Buffer.from(encryptedRaw, 'hex');
      secretKeyBytes = xorEncrypt(new Uint8Array(encrypted), encKey);

      // Verify the decrypted key produces a valid keypair
      const testKeypair = Keypair.fromSecretKey(secretKeyBytes);
      const storedPk = await storage.getItemAsync(WALLET_PK_KEY);
      if (testKeypair.publicKey.toBase58() !== storedPk) {
        return null; // Wrong PIN
      }

      // Migrate to V2
      const newEnc = encryptV2(secretKeyBytes, pin);
      await storeEncryptedV2(newEnc, storedPk!);
    }

    return Keypair.fromSecretKey(secretKeyBytes);
  } catch {
    return null; // Wrong PIN or corrupted data
  }
}

export async function hasWallet(): Promise<boolean> {
  const pk = await storage.getItemAsync(WALLET_PK_KEY);
  return pk !== null;
}

export async function deleteWallet(): Promise<void> {
  await storage.deleteItemAsync(WALLET_SK_KEY);
  await storage.deleteItemAsync(WALLET_PK_KEY);
  await storage.deleteItemAsync(WALLET_SALT_KEY);
  await storage.deleteItemAsync(WALLET_ENC_VERSION_KEY);
}
