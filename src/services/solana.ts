import { Connection, PublicKey, clusterApiUrl } from '@solana/web3.js';
import { getAssociatedTokenAddress, getAccount } from '@solana/spl-token';
import { SOLANA_RPC_URL, TOKEN_MINT_ADDRESS, TOKEN_DECIMALS } from '../utils/constants';

let connection: Connection | null = null;

export function getConnection(): Connection {
  if (!connection) {
    connection = new Connection(SOLANA_RPC_URL, 'confirmed');
  }
  return connection;
}

export async function getTokenBalance(walletAddress: string): Promise<number> {
  try {
    const conn = getConnection();
    const publicKey = new PublicKey(walletAddress);
    const mintKey = new PublicKey(TOKEN_MINT_ADDRESS);
    const ata = await getAssociatedTokenAddress(mintKey, publicKey);

    const account = await getAccount(conn, ata);
    return Number(account.amount) / Math.pow(10, TOKEN_DECIMALS);
  } catch {
    // Account doesn't exist yet or other error
    return 0;
  }
}

export async function getSolBalance(walletAddress: string): Promise<number> {
  try {
    const conn = getConnection();
    const publicKey = new PublicKey(walletAddress);
    const balance = await conn.getBalance(publicKey);
    return balance / 1e9; // Convert lamports to SOL
  } catch {
    return 0;
  }
}

export function isValidSolanaAddress(address: string): boolean {
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}
