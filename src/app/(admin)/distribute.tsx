import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  Alert,
  Pressable,
  Platform,
} from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import {
  getAllMembers,
  distributeToMember,
  distributeOnChain,
  previewDistribution,
} from '../../services/distribution';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { formatTokenAmount, shortenAddress } from '../../utils/format';
import { TOKEN_SYMBOL } from '../../utils/constants';

type DistributeTab = 'offchain' | 'onchain';

interface MemberItem {
  uid: string;
  displayName?: string;
  email?: string;
  offChainBalance?: number;
  walletAddress?: string;
}

export default function AdminDistributeScreen() {
  const { user } = useAuth();
  const [tab, setTab] = useState<DistributeTab>('offchain');
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Off-chain state
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [distributing, setDistributing] = useState(false);

  // On-chain state
  const [onChainAmount, setOnChainAmount] = useState('');
  const [onChainPreview, setOnChainPreview] = useState<
    { userId: string; displayName?: string; amount: number; ratio: number; walletAddress?: string }[]
  >([]);
  const [onChainResults, setOnChainResults] = useState<
    { userId: string; amount: number; status: string }[]
  >([]);
  const [onChainLoading, setOnChainLoading] = useState(false);
  const [showResults, setShowResults] = useState(false);

  useEffect(() => {
    loadMembers();
  }, []);

  const loadMembers = async () => {
    setLoading(true);
    try {
      const data = await getAllMembers();
      setMembers(data as MemberItem[]);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to load members');
    }
    setLoading(false);
  };

  // ── Off-chain distribution ──

  const handleDistribute = async () => {
    if (!selectedUid) {
      Alert.alert('Error', 'Please select a member');
      return;
    }
    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }

    const member = members.find((m) => m.uid === selectedUid);
    const name = member?.displayName || member?.email || 'Unknown';

    const confirmed = Platform.OS === 'web'
      ? window.confirm(`Send ${formatTokenAmount(amt)} ${TOKEN_SYMBOL} to ${name}?`)
      : await new Promise<boolean>((resolve) => {
          Alert.alert('Confirm', `Send ${formatTokenAmount(amt)} ${TOKEN_SYMBOL} to ${name}?`, [
            { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' },
            { text: 'Send', onPress: () => resolve(true) },
          ]);
        });

    if (!confirmed) return;

    setDistributing(true);
    try {
      await distributeToMember(user!.uid, selectedUid, amt, note);
      const msg = `${formatTokenAmount(amt)} ${TOKEN_SYMBOL} sent to ${name}`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Success', msg);
      }
      setAmount('');
      setNote('');
      setSelectedUid(null);
      loadMembers();
    } catch (e: any) {
      const errMsg = e.message || 'Distribution failed';
      if (Platform.OS === 'web') {
        window.alert('Error: ' + errMsg);
      } else {
        Alert.alert('Error', errMsg);
      }
    }
    setDistributing(false);
  };

  // ── On-chain distribution ──

  const handlePreview = async () => {
    const amt = parseFloat(onChainAmount);
    if (isNaN(amt) || amt <= 0) {
      Alert.alert('Error', 'Please enter a valid total amount');
      return;
    }

    setOnChainLoading(true);
    try {
      const shares = await previewDistribution(amt);
      setOnChainPreview(shares);
      setShowResults(false);
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Failed to calculate shares');
    }
    setOnChainLoading(false);
  };

  const handleOnChainDistribute = async () => {
    if (onChainPreview.length === 0) {
      Alert.alert('Error', 'Please preview first');
      return;
    }

    const membersWithWallet = onChainPreview.filter((m) => m.walletAddress);
    if (membersWithWallet.length === 0) {
      Alert.alert('Error', 'No members have Solana wallets set up');
      return;
    }

    const totalAmt = parseFloat(onChainAmount);
    const confirmed = Platform.OS === 'web'
      ? window.confirm(
          `Send ${formatTokenAmount(totalAmt)} ${TOKEN_SYMBOL} on-chain to ${membersWithWallet.length} members?`
        )
      : await new Promise<boolean>((resolve) => {
          Alert.alert(
            'Confirm On-Chain Transfer',
            `This will send ${formatTokenAmount(totalAmt)} ${TOKEN_SYMBOL} to ${membersWithWallet.length} wallets on Solana mainnet.\n\nThis action is irreversible.`,
            [
              { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' },
              { text: 'Send On-Chain', onPress: () => resolve(true), style: 'destructive' },
            ]
          );
        });

    if (!confirmed) return;

    setOnChainLoading(true);
    try {
      const result = await distributeOnChain(totalAmt);
      setOnChainResults(result.distributions);
      setShowResults(true);

      const successCount = result.distributions.filter((r) => r.status === 'confirmed').length;
      const failCount = result.distributions.filter((r) => r.status === 'failed').length;

      const msg = `Distributed to ${successCount} members.${failCount > 0 ? ` ${failCount} failed.` : ''}`;
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Distribution Complete', msg);
      }
    } catch (e: any) {
      const errMsg = e.message || 'On-chain distribution failed';
      if (Platform.OS === 'web') {
        window.alert('Error: ' + errMsg);
      } else {
        Alert.alert('Error', errMsg);
      }
    }
    setOnChainLoading(false);
  };

  if (loading) {
    return <LoadingSpinner fullScreen text="Loading members..." />;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.header}>Distribute Tokens</Text>

      {/* Tab Selector */}
      <View style={styles.tabRow}>
        <Pressable
          style={[styles.tabBtn, tab === 'offchain' && styles.tabBtnActive]}
          onPress={() => setTab('offchain')}
        >
          <Text style={[styles.tabText, tab === 'offchain' && styles.tabTextActive]}>
            Off-Chain
          </Text>
        </Pressable>
        <Pressable
          style={[styles.tabBtn, tab === 'onchain' && styles.tabBtnActive]}
          onPress={() => setTab('onchain')}
        >
          <Text style={[styles.tabText, tab === 'onchain' && styles.tabTextActive]}>
            On-Chain (Solana)
          </Text>
        </Pressable>
      </View>

      {tab === 'offchain' ? (
        <>
          {/* Select Member */}
          <Card title="1. Select Member">
            {members.map((m) => (
              <Pressable
                key={m.uid}
                style={[
                  styles.memberItem,
                  selectedUid === m.uid && styles.memberItemSelected,
                ]}
                onPress={() => setSelectedUid(m.uid)}
              >
                <View style={styles.memberLeft}>
                  <Text style={[
                    styles.memberName,
                    selectedUid === m.uid && styles.memberNameSelected,
                  ]}>
                    {m.displayName || 'No Name'}
                  </Text>
                  <Text style={styles.memberEmail}>{m.email}</Text>
                </View>
                <View style={styles.memberRight}>
                  <Text style={styles.memberBalance}>
                    {formatTokenAmount(m.offChainBalance || 0)} {TOKEN_SYMBOL}
                  </Text>
                  {selectedUid === m.uid && (
                    <Badge text="Selected" variant="success" />
                  )}
                </View>
              </Pressable>
            ))}
          </Card>

          {/* Amount Input */}
          {selectedUid && (
            <Card title="2. Enter Amount">
              <TextInput
                style={styles.amountInput}
                value={amount}
                onChangeText={setAmount}
                placeholder="Amount of VK"
                placeholderTextColor="#636E72"
                keyboardType="numeric"
              />
              <TextInput
                style={styles.noteInput}
                value={note}
                onChangeText={setNote}
                placeholder="Note (optional)"
                placeholderTextColor="#636E72"
              />

              {/* Quick amount buttons */}
              <View style={styles.quickAmounts}>
                {[100, 500, 1000, 5000].map((v) => (
                  <Pressable
                    key={v}
                    style={styles.quickBtn}
                    onPress={() => setAmount(String(v))}
                  >
                    <Text style={styles.quickBtnText}>{v}</Text>
                  </Pressable>
                ))}
              </View>

              <Button
                title={distributing ? 'Sending...' : 'Send Tokens'}
                onPress={handleDistribute}
                loading={distributing}
                size="large"
                style={styles.sendBtn}
              />
            </Card>
          )}
        </>
      ) : (
        <>
          {/* On-Chain Distribution */}
          <Card title="1. Total Amount to Distribute">
            <Text style={styles.onChainHint}>
              Tokens will be split by each member's profit share ratio and sent to their Solana wallets.
            </Text>
            <TextInput
              style={styles.amountInput}
              value={onChainAmount}
              onChangeText={(text) => {
                setOnChainAmount(text);
                setOnChainPreview([]);
                setShowResults(false);
              }}
              placeholder="Total VK to distribute"
              placeholderTextColor="#636E72"
              keyboardType="numeric"
            />

            <View style={styles.quickAmounts}>
              {[1000, 5000, 10000, 50000].map((v) => (
                <Pressable
                  key={v}
                  style={styles.quickBtn}
                  onPress={() => {
                    setOnChainAmount(String(v));
                    setOnChainPreview([]);
                    setShowResults(false);
                  }}
                >
                  <Text style={styles.quickBtnText}>{formatTokenAmount(v)}</Text>
                </Pressable>
              ))}
            </View>

            <Button
              title={onChainLoading ? 'Calculating...' : 'Preview Distribution'}
              onPress={handlePreview}
              loading={onChainLoading && onChainPreview.length === 0}
              variant="secondary"
              size="large"
              style={styles.sendBtn}
            />
          </Card>

          {/* Preview */}
          {onChainPreview.length > 0 && !showResults && (
            <Card title="2. Preview">
              {onChainPreview.map((m) => (
                <View key={m.userId} style={styles.previewRow}>
                  <View style={styles.memberLeft}>
                    <Text style={styles.memberName}>{m.displayName || 'Unknown'}</Text>
                    {m.walletAddress ? (
                      <Text style={styles.walletAddr}>
                        {shortenAddress(m.walletAddress)}
                      </Text>
                    ) : (
                      <Text style={styles.noWallet}>No wallet</Text>
                    )}
                  </View>
                  <View style={styles.memberRight}>
                    <Text style={styles.memberBalance}>
                      {formatTokenAmount(m.amount)} {TOKEN_SYMBOL}
                    </Text>
                    <Badge
                      text={m.walletAddress ? 'Ready' : 'Skip'}
                      variant={m.walletAddress ? 'success' : 'warning'}
                    />
                  </View>
                </View>
              ))}

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Eligible Members</Text>
                <Text style={styles.totalValue}>
                  {onChainPreview.filter((m) => m.walletAddress).length} / {onChainPreview.length}
                </Text>
              </View>

              <Button
                title={onChainLoading ? 'Sending...' : 'Send On-Chain'}
                onPress={handleOnChainDistribute}
                loading={onChainLoading}
                size="large"
                variant="primary"
                style={styles.sendBtn}
              />
            </Card>
          )}

          {/* Results */}
          {showResults && onChainResults.length > 0 && (
            <Card title="3. Results">
              {onChainResults.map((r, i) => (
                <View key={i} style={styles.resultRow}>
                  <View style={styles.memberLeft}>
                    <Text style={styles.memberName}>{r.userId}</Text>
                    <Text style={styles.memberEmail}>
                      {formatTokenAmount(r.amount)} {TOKEN_SYMBOL}
                    </Text>
                  </View>
                  <View style={styles.memberRight}>
                    <Badge
                      text={r.status === 'confirmed' ? 'Sent' : 'Failed'}
                      variant={r.status === 'confirmed' ? 'success' : 'error'}
                    />
                  </View>
                </View>
              ))}
            </Card>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117' },
  content: { padding: 16, paddingBottom: 32 },
  header: { fontSize: 22, fontWeight: '700', color: '#FFFFFF', marginBottom: 16 },
  tabRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#2D3436',
    alignItems: 'center',
  },
  tabBtnActive: { backgroundColor: '#6C5CE7' },
  tabText: { color: '#636E72', fontSize: 14, fontWeight: '600' },
  tabTextActive: { color: '#FFFFFF' },
  memberItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2D3436',
    marginBottom: 8,
  },
  memberItemSelected: {
    borderColor: '#6C5CE7',
    backgroundColor: 'rgba(108, 92, 231, 0.1)',
  },
  memberLeft: { flex: 1, gap: 2 },
  memberName: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  memberNameSelected: { color: '#6C5CE7' },
  memberEmail: { fontSize: 12, color: '#636E72' },
  memberRight: { alignItems: 'flex-end', gap: 4 },
  memberBalance: { fontSize: 13, color: '#00CE6D', fontWeight: '600' },
  amountInput: {
    backgroundColor: '#2D3436',
    borderRadius: 12,
    padding: 16,
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: '700',
    textAlign: 'center',
  },
  noteInput: {
    backgroundColor: '#2D3436',
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: '#FFFFFF',
    marginTop: 10,
  },
  quickAmounts: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  quickBtn: {
    flex: 1,
    backgroundColor: '#2D3436',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  quickBtnText: { color: '#DFE6E9', fontSize: 14, fontWeight: '600' },
  sendBtn: { marginTop: 16 },
  onChainHint: {
    fontSize: 13,
    color: '#B2BEC3',
    marginBottom: 12,
    lineHeight: 18,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3436',
  },
  resultRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3436',
  },
  walletAddr: { fontSize: 11, color: '#6C5CE7', fontFamily: Platform.OS === 'web' ? 'monospace' : undefined },
  noWallet: { fontSize: 11, color: '#D63031' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    marginTop: 8,
  },
  totalLabel: { fontSize: 14, color: '#B2BEC3', fontWeight: '600' },
  totalValue: { fontSize: 14, color: '#FFFFFF', fontWeight: '700' },
});
