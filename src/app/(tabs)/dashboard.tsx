import React, { useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, RefreshControl } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { useTokenPrice } from '../../hooks/useTokenPrice';
import { useMining } from '../../hooks/useMining';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatTokenAmount, formatPrice, formatPercentage } from '../../utils/format';
import { TOKEN_SYMBOL } from '../../utils/constants';

export default function DashboardScreen() {
  const { user } = useAuth();
  const { currentPrice, priceChange24h, refreshPrice } = useTokenPrice();
  const { isMining, miningRate, todayTotalEarnings } = useMining();
  const [refreshing, setRefreshing] = React.useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshPrice();
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setRefreshing(false);
    }
  }, [refreshPrice]);

  // Show real-time balance from Firestore (heartbeats already flush tokens to offChainBalance)
  const offChainBalance = user?.offChainBalance || 0;
  const balanceUsd = offChainBalance * currentPrice;
  const profitRatio = user?.profitShareRatio || 0;
  const todayEarnings = todayTotalEarnings || 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6C5CE7" />
      }
    >
      {/* Welcome */}
      <Text style={styles.welcome}>
        Welcome, {user?.displayName || 'Member'}
      </Text>

      {/* Balance Card */}
      <Card style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Total Balance</Text>
        <Text style={styles.balanceAmount}>
          {formatTokenAmount(offChainBalance)} {TOKEN_SYMBOL}
        </Text>
        <Text style={styles.balanceUsd}>
          {'\u2248'} {formatPrice(balanceUsd)} USD
        </Text>
        {isMining && (
          <Text style={styles.miningHint}>
            Mining at {miningRate}/sec
          </Text>
        )}
      </Card>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <Card style={styles.statCard}>
          <Text style={styles.statLabel}>Earning Rate</Text>
          <Text style={styles.statValue}>
            {isMining ? `${miningRate}/s` : 'Idle'}
          </Text>
          <Badge
            text={isMining ? 'Mining' : 'Stopped'}
            variant={isMining ? 'success' : 'warning'}
          />
        </Card>

        <Card style={styles.statCard}>
          <Text style={styles.statLabel}>Profit Share</Text>
          <Text style={styles.statValue}>
            {(profitRatio * 100).toFixed(1)}%
          </Text>
          <Badge text={profitRatio > 0 ? `1/${Math.round(1 / profitRatio)}` : 'N/A'} variant="info" />
        </Card>
      </View>

      {/* Today's Earnings */}
      <Card title="Today's Earnings">
        <Text style={styles.todayAmount}>
          {formatTokenAmount(todayEarnings)} {TOKEN_SYMBOL}
        </Text>
        <Text style={styles.todayUsd}>
          {'\u2248'} {formatPrice(todayEarnings * currentPrice)} USD
        </Text>
      </Card>

      {/* Token Price */}
      <Card title="Token Price">
        <View style={styles.priceRow}>
          <Text style={styles.priceValue}>{formatPrice(currentPrice)}</Text>
          <Badge
            text={formatPercentage(priceChange24h)}
            variant={priceChange24h >= 0 ? 'success' : 'error'}
          />
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117' },
  content: { padding: 16, paddingBottom: 32 },
  welcome: { fontSize: 22, fontWeight: '700', color: '#FFFFFF', marginBottom: 20 },
  balanceCard: {
    backgroundColor: '#6C5CE7',
    borderColor: '#7C6DF7',
    alignItems: 'center',
    paddingVertical: 28,
  },
  balanceLabel: { fontSize: 14, color: 'rgba(255,255,255,0.7)', marginBottom: 4 },
  balanceAmount: { fontSize: 32, fontWeight: '800', color: '#FFFFFF' },
  balanceUsd: { fontSize: 14, color: 'rgba(255,255,255,0.6)', marginTop: 4 },
  miningHint: { fontSize: 12, color: 'rgba(255,255,255,0.5)', marginTop: 4 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 0 },
  statCard: { flex: 1, alignItems: 'center' },
  statLabel: { fontSize: 12, color: '#636E72', marginBottom: 6 },
  statValue: { fontSize: 20, fontWeight: '700', color: '#FFFFFF', marginBottom: 8 },
  todayAmount: { fontSize: 24, fontWeight: '700', color: '#00CE6D' },
  todayUsd: { fontSize: 13, color: '#636E72', marginTop: 4 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  priceValue: { fontSize: 24, fontWeight: '700', color: '#FFFFFF' },
});
