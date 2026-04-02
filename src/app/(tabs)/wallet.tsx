import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
  TextInput,
  Platform,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useAuth } from '../../hooks/useAuth';
import { useWallet } from '../../hooks/useWallet';
import { useTransactions } from '../../hooks/useTransactions';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { shortenAddress, formatTokenAmount } from '../../utils/format';
import { TOKEN_SYMBOL } from '../../utils/constants';
import type { Transaction } from '../../types/transaction';

export default function WalletScreen() {
  const { user } = useAuth();
  const {
    publicKey,
    hasWallet,
    onChainBalance,
    solBalance,
    isLoadingBalance,
    createWallet,
    refreshBalances,
  } = useWallet();
  const { transactions, isLoading: txLoading } = useTransactions();
  const [pin, setPin] = useState('');
  const [creatingWallet, setCreatingWallet] = useState(false);

  const handleCreateWallet = async () => {
    if (pin.length < 6) {
      Alert.alert('Error', 'PIN must be at least 6 digits');
      return;
    }
    if (!user) return;

    setCreatingWallet(true);
    try {
      const result = await createWallet(user.uid, pin);
      Alert.alert(
        'Wallet Created',
        `Your wallet address:\n${result.publicKey}\n\nPlease remember your PIN!`
      );
      setPin('');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to create wallet');
    } finally {
      setCreatingWallet(false);
    }
  };

  const copyAddress = async () => {
    if (publicKey) {
      try {
        if (Platform.OS === 'web' && navigator.clipboard) {
          await navigator.clipboard.writeText(publicKey);
        } else {
          await Clipboard.setStringAsync(publicKey);
        }
        Alert.alert('Copied', 'Wallet address copied to clipboard');
      } catch (error) {
        Alert.alert('Error', 'Failed to copy address');
      }
    }
  };

  const getTransactionTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      daily_login: 'Login Reward',
      checkin: 'Check-in',
      mining: 'Mining',
      distribution: 'Distribution',
      admin_adjustment: 'Admin',
    };
    return labels[type] || type;
  };

  const getTransactionColor = (type: string) => {
    if (type === 'distribution') return '#6C5CE7';
    if (type === 'admin_adjustment') return '#FDCB6E';
    return '#00CE6D';
  };

  if (!hasWallet) {
    return (
      <View style={styles.container}>
        <View style={styles.createWalletContainer}>
          <Text style={styles.createTitle}>Create Your Wallet</Text>
          <Text style={styles.createSubtitle}>
            Generate a Solana wallet to receive token distributions
          </Text>

          <Text style={styles.label}>Set a 6-digit PIN</Text>
          <TextInput
            style={styles.pinInput}
            value={pin}
            onChangeText={setPin}
            placeholder="Enter 6-digit PIN"
            placeholderTextColor="#636E72"
            keyboardType="numeric"
            maxLength={6}
            secureTextEntry
          />
          <Text style={styles.pinHint}>
            This PIN encrypts your private key. Keep it safe!
          </Text>

          <Button
            title="Generate Wallet"
            onPress={handleCreateWallet}
            loading={creatingWallet}
            size="large"
            style={styles.createButton}
          />
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Wallet Address */}
      <Card title="Wallet Address">
        <TouchableOpacity onPress={copyAddress} style={styles.addressRow}>
          <Text style={styles.addressFull}>{publicKey}</Text>
          <Text style={styles.copyHint}>Tap to copy</Text>
        </TouchableOpacity>
      </Card>

      {/* Balances */}
      <View style={styles.balancesRow}>
        <Card style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>On-Chain</Text>
          <Text style={styles.balanceValue}>
            {formatTokenAmount(onChainBalance)}
          </Text>
          <Text style={styles.balanceUnit}>{TOKEN_SYMBOL}</Text>
        </Card>

        <Card style={styles.balanceCard}>
          <Text style={styles.balanceLabel}>Pending</Text>
          <Text style={[styles.balanceValue, styles.pendingColor]}>
            {formatTokenAmount(user?.offChainBalance || 0)}
          </Text>
          <Text style={styles.balanceUnit}>{TOKEN_SYMBOL}</Text>
        </Card>
      </View>

      {/* SOL Balance */}
      <Card>
        <View style={styles.solRow}>
          <Text style={styles.solLabel}>SOL Balance</Text>
          <Text style={styles.solValue}>{(solBalance || 0).toFixed(6)} SOL</Text>
        </View>
      </Card>

      {/* Refresh */}
      <Button
        title="Refresh Balances"
        onPress={refreshBalances}
        variant="secondary"
        loading={isLoadingBalance}
        size="small"
        style={styles.refreshBtn}
      />

      {/* Transaction History */}
      <Card title="Transaction History">
        {txLoading ? (
          <LoadingSpinner />
        ) : transactions.length === 0 ? (
          <Text style={styles.emptyText}>No transactions yet</Text>
        ) : (
          transactions.map((tx: Transaction) => (
            <View key={tx.id} style={styles.txRow}>
              <View style={styles.txLeft}>
                <Badge
                  text={getTransactionTypeLabel(tx.type)}
                  variant={tx.status === 'confirmed' ? 'success' : 'warning'}
                />
                <Text style={styles.txNote}>{tx.note}</Text>
              </View>
              <Text
                style={[
                  styles.txAmount,
                  { color: getTransactionColor(tx.type) },
                ]}
              >
                +{formatTokenAmount(tx.amount)}
              </Text>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117' },
  content: { padding: 16, paddingBottom: 32 },
  createWalletContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  createTitle: { fontSize: 28, fontWeight: '800', color: '#FFFFFF', textAlign: 'center' },
  createSubtitle: {
    fontSize: 14,
    color: '#636E72',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 32,
  },
  label: { fontSize: 14, color: '#B2BEC3', marginBottom: 8, fontWeight: '500' },
  pinInput: {
    backgroundColor: '#1E272E',
    borderRadius: 12,
    padding: 16,
    fontSize: 24,
    color: '#FFFFFF',
    textAlign: 'center',
    letterSpacing: 8,
    borderWidth: 1,
    borderColor: '#2D3436',
  },
  pinHint: { fontSize: 12, color: '#636E72', textAlign: 'center', marginTop: 8 },
  createButton: { marginTop: 24 },
  addressRow: {
    backgroundColor: '#2D3436',
    borderRadius: 8,
    padding: 12,
  },
  addressFull: {
    fontSize: 12,
    color: '#DFE6E9',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace' }),
    lineHeight: 18,
  },
  copyHint: { fontSize: 11, color: '#6C5CE7', marginTop: 4, fontWeight: '600' },
  balancesRow: { flexDirection: 'row', gap: 12 },
  balanceCard: { flex: 1, alignItems: 'center', paddingVertical: 20 },
  balanceLabel: { fontSize: 12, color: '#636E72', marginBottom: 4 },
  balanceValue: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  pendingColor: { color: '#FDCB6E' },
  balanceUnit: { fontSize: 12, color: '#636E72', marginTop: 2 },
  solRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  solLabel: { fontSize: 14, color: '#636E72' },
  solValue: { fontSize: 16, color: '#FFFFFF', fontWeight: '600' },
  refreshBtn: { alignSelf: 'center', marginVertical: 8 },
  emptyText: { color: '#636E72', textAlign: 'center', paddingVertical: 20 },
  txRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3436',
  },
  txLeft: { flex: 1, gap: 4 },
  txNote: { fontSize: 12, color: '#636E72' },
  txAmount: { fontSize: 16, fontWeight: '700' },
});

