import React from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { signOut } from '../../services/auth';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { TOKEN_SYMBOL } from '../../utils/constants';

export default function ProfileScreen() {
  const { user, isAdmin } = useAuth();
  const router = useRouter();

  const handleSignOut = async () => {
    const confirmed = Platform.OS === 'web'
      ? window.confirm('Are you sure you want to sign out?')
      : await new Promise<boolean>((resolve) => {
          Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
            { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' },
            { text: 'Sign Out', onPress: () => resolve(true), style: 'destructive' },
          ]);
        });
    if (!confirmed) return;
    try {
      await signOut();
    } catch (error: any) {
      if (Platform.OS === 'web') {
        window.alert(error.message);
      } else {
        Alert.alert('Error', error.message);
      }
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Profile Header */}
      <View style={styles.profileHeader}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.displayName || 'U').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.name}>{user?.displayName || 'Team Member'}</Text>
        <Text style={styles.email}>{user?.email || ''}</Text>
        <Badge
          text={isAdmin ? 'Admin' : 'Member'}
          variant={isAdmin ? 'info' : 'success'}
        />
      </View>

      {/* Account Info */}
      <Card title="Account Info">
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Role</Text>
          <Text style={styles.infoValue}>{user?.role || 'member'}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Profit Share</Text>
          <Text style={styles.infoValue}>
            {((user?.profitShareRatio || 0) * 100).toFixed(2)}%
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Off-chain Balance</Text>
          <Text style={styles.infoValue}>
            {(user?.offChainBalance || 0).toFixed(2)} {TOKEN_SYMBOL}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Wallet</Text>
          <Text style={styles.infoValue} numberOfLines={1}>
            {user?.walletAddress
              ? `${user.walletAddress.slice(0, 8)}...${user.walletAddress.slice(-8)}`
              : 'Not created'}
          </Text>
        </View>
      </Card>

      {/* Team Info */}
      <Card title="Team">
        <Text style={styles.teamText}>
          You are part of a 17-member team. Your share ratio determines
          the portion of tokens you receive during distributions.
        </Text>
      </Card>

      {/* Admin Panel Link */}
      {isAdmin && (
        <Button
          title="Admin Panel"
          onPress={() => router.push('/(admin)/members')}
          variant="secondary"
          size="large"
          style={styles.adminBtn}
        />
      )}

      {/* Sign Out */}
      <Button
        title="Sign Out"
        onPress={handleSignOut}
        variant="danger"
        size="large"
        style={styles.signOutBtn}
      />

      {/* App Info */}
      <Text style={styles.version}>VectorKeith v1.0.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117' },
  content: { padding: 16, paddingBottom: 48 },
  profileHeader: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#6C5CE7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  avatarText: { fontSize: 32, fontWeight: '800', color: '#FFFFFF' },
  name: { fontSize: 22, fontWeight: '700', color: '#FFFFFF' },
  email: { fontSize: 14, color: '#636E72' },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3436',
  },
  infoLabel: { fontSize: 14, color: '#636E72' },
  infoValue: { fontSize: 14, color: '#FFFFFF', fontWeight: '600', maxWidth: '50%' },
  teamText: { fontSize: 13, color: '#B2BEC3', lineHeight: 20 },
  adminBtn: { marginTop: 8 },
  signOutBtn: { marginTop: 12 },
  version: {
    fontSize: 12,
    color: '#636E72',
    textAlign: 'center',
    marginTop: 24,
  },
});
