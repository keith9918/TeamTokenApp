import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useMining } from '../../hooks/useMining';
import { useBalance } from '../../hooks/useBalance';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { formatDuration } from '../../utils/format';
import { TOKEN_SYMBOL } from '../../utils/constants';

export default function MiningScreen() {
  const {
    isMining,
    elapsedSeconds,
    tokensEarnedThisSession,
    miningRate,
    dailyLoginClaimed,
    checkinClaimed,
    todayMiningSeconds,
    todayMiningTokens,
    todayTotalEarnings,
    startMining,
    stopMining,
    claimDailyLogin,
    claimCheckin,
  } = useMining();
  const { rewardsConfig } = useBalance();

  const handleToggleMining = async () => {
    try {
      if (isMining) {
        const result = await stopMining();
        Alert.alert(
          'Mining Stopped',
          `Earned ${result?.tokensEarned?.toFixed(2) || '0'} ${TOKEN_SYMBOL}`
        );
      } else {
        await startMining();
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Operation failed');
    }
  };

  const handleDailyLogin = async () => {
    try {
      const result = await claimDailyLogin();
      if (result.alreadyClaimed) {
        Alert.alert('Already Claimed', 'You already claimed today\'s login reward');
      } else {
        Alert.alert('Reward Claimed!', `+${result.amount} ${TOKEN_SYMBOL}`);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to claim');
    }
  };

  const handleCheckin = async () => {
    try {
      const result = await claimCheckin();
      if (result.alreadyClaimed) {
        Alert.alert('Already Checked In', 'Come back tomorrow!');
      } else {
        Alert.alert('Check-in Success!', `+${result.amount} ${TOKEN_SYMBOL}`);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to check in');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Daily Rewards Section */}
      <Card title="Daily Rewards">
        <View style={styles.rewardsRow}>
          <TouchableOpacity
            style={[styles.rewardItem, dailyLoginClaimed && styles.rewardClaimed]}
            onPress={handleDailyLogin}
            disabled={dailyLoginClaimed}
          >
            <Text style={styles.rewardIcon}>{dailyLoginClaimed ? 'v' : '+'}</Text>
            <Text style={styles.rewardTitle}>Login</Text>
            <Text style={styles.rewardAmount}>+{rewardsConfig.dailyLoginAmount}</Text>
            <Badge
              text={dailyLoginClaimed ? 'Claimed' : 'Claim'}
              variant={dailyLoginClaimed ? 'success' : 'warning'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.rewardItem, checkinClaimed && styles.rewardClaimed]}
            onPress={handleCheckin}
            disabled={checkinClaimed}
          >
            <Text style={styles.rewardIcon}>{checkinClaimed ? 'v' : '!'}</Text>
            <Text style={styles.rewardTitle}>Check-in</Text>
            <Text style={styles.rewardAmount}>+{rewardsConfig.checkinAmount}</Text>
            <Badge
              text={checkinClaimed ? 'Done' : 'Check In'}
              variant={checkinClaimed ? 'success' : 'info'}
            />
          </TouchableOpacity>
        </View>
      </Card>

      {/* Mining Section */}
      <Card title="Idle Mining">
        {/* Mining Button */}
        <View style={styles.miningCenter}>
          <TouchableOpacity
            style={[styles.miningButton, isMining && styles.miningButtonActive]}
            onPress={handleToggleMining}
            activeOpacity={0.8}
          >
            <Text style={styles.miningButtonIcon}>{isMining ? '||' : '>'}</Text>
            <Text style={styles.miningButtonText}>
              {isMining ? 'STOP' : 'START'}
            </Text>
          </TouchableOpacity>

          {/* Status */}
          <Badge
            text={isMining ? 'Mining Active' : 'Mining Idle'}
            variant={isMining ? 'success' : 'warning'}
          />
        </View>

        {/* Live Stats */}
        {isMining && (
          <View style={styles.liveStats}>
            <View style={styles.liveStat}>
              <Text style={styles.liveLabel}>Session Time</Text>
              <Text style={styles.liveValue}>{formatDuration(elapsedSeconds)}</Text>
            </View>
            <View style={styles.liveStat}>
              <Text style={styles.liveLabel}>Earned</Text>
              <Text style={[styles.liveValue, styles.greenText]}>
                +{(tokensEarnedThisSession || 0).toFixed(4)} {TOKEN_SYMBOL}
              </Text>
            </View>
            <View style={styles.liveStat}>
              <Text style={styles.liveLabel}>Rate</Text>
              <Text style={styles.liveValue}>{miningRate}/sec</Text>
            </View>
          </View>
        )}

      </Card>

      {/* Today's Summary */}
      <Card title="Today's Summary">
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Login Reward</Text>
          <Text style={styles.summaryValue}>
            {dailyLoginClaimed ? `+${rewardsConfig.dailyLoginAmount}` : '0'} {TOKEN_SYMBOL}
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Check-in</Text>
          <Text style={styles.summaryValue}>
            {checkinClaimed ? `+${rewardsConfig.checkinAmount}` : '0'} {TOKEN_SYMBOL}
          </Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Mining</Text>
          <Text style={styles.summaryValue}>
            +{(todayMiningTokens || 0).toFixed(2)} {TOKEN_SYMBOL}
          </Text>
        </View>
        <View style={[styles.summaryRow, styles.summaryTotal]}>
          <Text style={styles.summaryTotalLabel}>Total</Text>
          <Text style={styles.summaryTotalValue}>
            {(todayTotalEarnings || 0).toFixed(2)} {TOKEN_SYMBOL}
          </Text>
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117' },
  content: { padding: 16, paddingBottom: 32 },
  rewardsRow: { flexDirection: 'row', gap: 12 },
  rewardItem: {
    flex: 1,
    backgroundColor: '#2D3436',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  rewardClaimed: { opacity: 0.6 },
  rewardIcon: { fontSize: 24, color: '#6C5CE7', fontWeight: '700' },
  rewardTitle: { fontSize: 14, color: '#FFFFFF', fontWeight: '600' },
  rewardAmount: { fontSize: 18, color: '#00CE6D', fontWeight: '700' },
  miningCenter: { alignItems: 'center', paddingVertical: 24, gap: 16 },
  miningButton: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: '#2D3436',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#636E72',
  },
  miningButtonActive: {
    backgroundColor: '#00CE6D',
    borderColor: '#00B894',
  },
  miningButtonIcon: { fontSize: 36, color: '#FFFFFF', fontWeight: '800' },
  miningButtonText: { fontSize: 14, color: '#FFFFFF', fontWeight: '700', marginTop: 4 },
  liveStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#2D3436',
  },
  liveStat: { alignItems: 'center' },
  liveLabel: { fontSize: 11, color: '#636E72', marginBottom: 4 },
  liveValue: { fontSize: 16, color: '#FFFFFF', fontWeight: '700' },
  greenText: { color: '#00CE6D' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3436',
  },
  summaryLabel: { fontSize: 14, color: '#B2BEC3' },
  summaryValue: { fontSize: 14, color: '#FFFFFF', fontWeight: '600' },
  summaryTotal: { borderBottomWidth: 0, marginTop: 4 },
  summaryTotalLabel: { fontSize: 16, color: '#FFFFFF', fontWeight: '700' },
  summaryTotalValue: { fontSize: 16, color: '#00CE6D', fontWeight: '700' },
});
