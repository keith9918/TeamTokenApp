import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { getAllActiveMembers } from '../../services/firestore';
import { useAuth } from '../../hooks/useAuth';
import { useTokenPrice } from '../../hooks/useTokenPrice';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { shortenAddress, formatTokenAmount } from '../../utils/format';
import { TOKEN_SYMBOL } from '../../utils/constants';
import type { User } from '../../types/user';

export default function AdminMembersScreen() {
  const { isAdmin } = useAuth();
  const { currentPrice } = useTokenPrice();
  const [members, setMembers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState('');
  const pollTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchMembers = useCallback(async () => {
    try {
      const data = await getAllActiveMembers();
      setMembers(data);
      setError('');
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (e: any) {
      console.error('Fetch members failed:', e);
      setError(e.message || 'Failed to load members');
    }
  }, []);

  // Initial load + auto-refresh every 10 seconds
  useEffect(() => {
    if (!isAdmin) {
      Alert.alert('Access Denied', 'Admin only');
      router.back();
      return;
    }

    setLoading(true);
    fetchMembers().finally(() => setLoading(false));

    // Poll every 10 seconds for real-time feel
    pollTimer.current = setInterval(() => {
      if (autoRefresh) fetchMembers();
    }, 10000);

    return () => {
      if (pollTimer.current) clearInterval(pollTimer.current);
    };
  }, [isAdmin, autoRefresh]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMembers();
    setRefreshing(false);
  }, [fetchMembers]);

  const totalBalance = useMemo(() => members.reduce((sum, m) => sum + (m.offChainBalance || 0), 0), [members]);
  const totalValue = useMemo(() => totalBalance * currentPrice, [totalBalance, currentPrice]);

  if (loading) {
    return <LoadingSpinner fullScreen text="Loading members..." />;
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C5CE7" />
      }
    >
      <View style={styles.headerRow}>
        <Text style={styles.header}>Team Management</Text>
        <View style={styles.headerButtons}>
          <Button
            title={autoRefresh ? 'Auto: ON' : 'Auto: OFF'}
            onPress={() => setAutoRefresh(!autoRefresh)}
            variant={autoRefresh ? 'primary' : 'secondary'}
            size="small"
          />
          <Button title={refreshing ? 'Loading...' : 'Refresh'} onPress={onRefresh} variant="secondary" size="small" loading={refreshing} />
        </View>
      </View>
      {lastUpdated ? <Text style={styles.lastUpdated}>Last updated: {lastUpdated}</Text> : null}

      {error ? (
        <Card>
          <Text style={styles.errorText}>{error}</Text>
          <Button title="Retry" onPress={onRefresh} size="small" />
        </Card>
      ) : null}

      {/* Overview Card */}
      <Card title="Team Overview">
        <View style={styles.overviewRow}>
          <View style={styles.overviewItem}>
            <Text style={styles.overviewLabel}>Members</Text>
            <Text style={styles.overviewValue}>{members.length}</Text>
          </View>
          <View style={styles.overviewItem}>
            <Text style={styles.overviewLabel}>Total Balance</Text>
            <Text style={styles.overviewValueGreen}>
              {formatTokenAmount(totalBalance)} {TOKEN_SYMBOL}
            </Text>
          </View>
          <View style={styles.overviewItem}>
            <Text style={styles.overviewLabel}>Total Value</Text>
            <Text style={styles.overviewValuePurple}>
              ${totalValue.toFixed(2)}
            </Text>
          </View>
        </View>
        {currentPrice > 0 && (
          <Text style={styles.priceHint}>
            1 {TOKEN_SYMBOL} = ${currentPrice.toFixed(6)}
          </Text>
        )}
      </Card>

      {/* Quick Actions */}
      <View style={styles.actions}>
        <Button
          title="Adjust Ratios"
          onPress={() => router.push('/(admin)/ratios')}
          variant="secondary"
          size="small"
        />
        <Button
          title="Distribute"
          onPress={() => router.push('/(admin)/distribute')}
          size="small"
        />
      </View>

      {/* Members List */}
      {members.length === 0 ? (
        <Card>
          <Text style={styles.emptyText}>No members found</Text>
        </Card>
      ) : (
        members.map((member) => {
          const balance = member.offChainBalance || 0;
          const value = balance * currentPrice;
          return (
            <Card key={member.uid}>
              <View style={styles.memberRow}>
                <View style={styles.memberInfo}>
                  <View style={styles.memberHeader}>
                    <Text style={styles.memberName}>{member.displayName}</Text>
                    <Badge
                      text={member.role || 'member'}
                      variant={member.role === 'admin' ? 'info' : 'success'}
                    />
                  </View>
                  <Text style={styles.memberEmail}>{member.email}</Text>
                  <Text style={styles.memberWallet}>
                    {member.walletAddress
                      ? shortenAddress(member.walletAddress, 6)
                      : 'No wallet'}
                  </Text>
                </View>
                <View style={styles.memberStats}>
                  <Text style={styles.balance}>
                    {formatTokenAmount(balance)} {TOKEN_SYMBOL}
                  </Text>
                  {currentPrice > 0 && (
                    <Text style={styles.valueUsd}>${value.toFixed(4)}</Text>
                  )}
                </View>
              </View>
            </Card>
          );
        })
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117' },
  content: { padding: 16, paddingBottom: 32 },
  header: { fontSize: 22, fontWeight: '700', color: '#FFFFFF' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  headerButtons: { flexDirection: 'row', gap: 8 },
  lastUpdated: { fontSize: 11, color: '#636E72', marginBottom: 12 },
  overviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  overviewItem: { alignItems: 'center', flex: 1 },
  overviewLabel: { fontSize: 11, color: '#636E72', marginBottom: 4 },
  overviewValue: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  overviewValueGreen: { fontSize: 16, fontWeight: '800', color: '#00CE6D' },
  overviewValuePurple: { fontSize: 16, fontWeight: '800', color: '#6C5CE7' },
  priceHint: {
    fontSize: 11,
    color: '#636E72',
    textAlign: 'center',
    marginTop: 10,
  },
  actions: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  memberRow: { flexDirection: 'row', justifyContent: 'space-between' },
  memberInfo: { flex: 1, gap: 4 },
  memberHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  memberName: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
  memberEmail: { fontSize: 12, color: '#636E72' },
  memberWallet: { fontSize: 11, color: '#6C5CE7' },
  memberStats: { alignItems: 'flex-end', justifyContent: 'center', gap: 4 },
  balance: { fontSize: 14, color: '#00CE6D', fontWeight: '700' },
  valueUsd: { fontSize: 12, color: '#636E72' },
  errorText: { color: '#D63031', fontSize: 14, marginBottom: 8 },
  emptyText: { color: '#636E72', fontSize: 14, textAlign: 'center' },
});
