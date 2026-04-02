import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TextInput,
  Alert,
} from 'react-native';
import { doc, writeBatch, updateDoc } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { getAllActiveMembers, getRewardsConfig } from '../../services/firestore';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { TOKEN_SYMBOL } from '../../utils/constants';

interface MemberRate {
  uid: string;
  displayName: string;
  rate: number;
  inputValue: string;
}

interface GlobalConfig {
  dailyLoginAmount: number;
  checkinAmount: number;
}

export default function AdminRatiosScreen() {
  const [members, setMembers] = useState<MemberRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingRates, setSavingRates] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [config, setConfig] = useState<GlobalConfig>({
    dailyLoginAmount: 100,
    checkinAmount: 50,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [memberData, configData] = await Promise.all([
        getAllActiveMembers(),
        getRewardsConfig(),
      ]);
      setMembers(
        memberData.map((m) => ({
          uid: m.uid,
          displayName: m.displayName,
          rate: m.miningRatePerSecond ?? configData.miningRatePerSecond ?? 0.01,
          inputValue: String(m.miningRatePerSecond ?? configData.miningRatePerSecond ?? 0.01),
        }))
      );
      setConfig({
        dailyLoginAmount: configData.dailyLoginAmount,
        checkinAmount: configData.checkinAmount,
      });
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const updateRate = (uid: string, text: string) => {
    setMembers((prev) =>
      prev.map((m) => {
        if (m.uid !== uid) return m;
        return { ...m, inputValue: text, rate: parseFloat(text) || 0 };
      })
    );
  };

  const setAllSameRate = () => {
    Alert.prompt
      ? Alert.prompt('Set All Rates', 'Enter rate per second:', (text) => {
          const rate = parseFloat(text) || 0;
          setMembers((prev) =>
            prev.map((m) => ({ ...m, rate, inputValue: String(rate) }))
          );
        })
      : (() => {
          const rate = 0.01;
          setMembers((prev) =>
            prev.map((m) => ({ ...m, rate, inputValue: String(rate) }))
          );
        })();
  };

  const saveRates = async () => {
    setSavingRates(true);
    try {
      const batch = writeBatch(db);
      for (const member of members) {
        batch.update(doc(db, 'users', member.uid), {
          miningRatePerSecond: member.rate,
        });
      }
      await batch.commit();
      Alert.alert('Success', 'Mining rates updated for all members');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to save rates');
    } finally {
      setSavingRates(false);
    }
  };

  const saveGlobalConfig = async () => {
    setSavingConfig(true);
    try {
      await updateDoc(doc(db, 'config', 'rewards'), {
        dailyLoginAmount: config.dailyLoginAmount,
        checkinAmount: config.checkinAmount,
      });
      Alert.alert('Success', 'Global settings updated');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to save config');
    } finally {
      setSavingConfig(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullScreen text="Loading..." />;
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* ── Per-User Mining Rates ── */}
      <Text style={styles.header}>Member Mining Rates</Text>
      <Text style={styles.subheader}>
        Set different rates to control each member's mining earnings
      </Text>

      <Button
        title="Set All to 0.01"
        onPress={() => {
          setMembers((prev) =>
            prev.map((m) => ({ ...m, rate: 0.01, inputValue: '0.01' }))
          );
        }}
        variant="ghost"
        size="small"
        style={styles.resetBtn}
      />

      {members.map((member) => {
        return (
          <Card key={member.uid}>
            <View style={styles.memberRow}>
              <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{member.displayName}</Text>
              </View>
              <View style={styles.rateInputRow}>
                <TextInput
                  style={styles.rateInput}
                  value={member.inputValue}
                  onChangeText={(text) => updateRate(member.uid, text)}
                  keyboardType="decimal-pad"
                  placeholder="0.01"
                  placeholderTextColor="#636E72"
                />
                <Text style={styles.rateUnit}>/sec</Text>
              </View>
            </View>
            {/* Visual bar relative to max rate among members */}
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${Math.min(
                      (member.rate / Math.max(...members.map((m) => m.rate), 0.001)) * 100,
                      100
                    )}%`,
                  },
                ]}
              />
            </View>
          </Card>
        );
      })}

      <Button
        title="Save Mining Rates"
        onPress={saveRates}
        loading={savingRates}
        size="large"
        style={styles.saveBtn}
      />

      {/* ── Global Settings ── */}
      <Text style={[styles.header, { marginTop: 24 }]}>Global Settings</Text>

      <Card title="Reward Amounts">
        <View style={styles.configRow}>
          <Text style={styles.configLabel}>Daily Login Reward</Text>
          <View style={styles.configInputRow}>
            <TextInput
              style={styles.configInput}
              value={String(config.dailyLoginAmount)}
              onChangeText={(t) =>
                setConfig((c) => ({ ...c, dailyLoginAmount: parseFloat(t) || 0 }))
              }
              keyboardType="numeric"
            />
            <Text style={styles.configUnit}>{TOKEN_SYMBOL}</Text>
          </View>
        </View>

        <View style={styles.configRow}>
          <Text style={styles.configLabel}>Check-in Reward</Text>
          <View style={styles.configInputRow}>
            <TextInput
              style={styles.configInput}
              value={String(config.checkinAmount)}
              onChangeText={(t) =>
                setConfig((c) => ({ ...c, checkinAmount: parseFloat(t) || 0 }))
              }
              keyboardType="numeric"
            />
            <Text style={styles.configUnit}>{TOKEN_SYMBOL}</Text>
          </View>
        </View>

        <Button
          title="Save Global Settings"
          onPress={saveGlobalConfig}
          loading={savingConfig}
          variant="secondary"
          style={styles.saveConfigBtn}
        />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117' },
  content: { padding: 16, paddingBottom: 48 },
  header: { fontSize: 22, fontWeight: '700', color: '#FFFFFF', marginBottom: 4 },
  subheader: { fontSize: 13, color: '#636E72', marginBottom: 16 },
  resetBtn: { alignSelf: 'flex-end', marginBottom: 8 },

  memberRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  memberInfo: { flex: 1, gap: 2 },
  memberName: { fontSize: 15, color: '#FFFFFF', fontWeight: '600' },
  rateInputRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rateInput: {
    backgroundColor: '#2D3436',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 16,
    color: '#00CE6D',
    fontWeight: '700',
    width: 80,
    textAlign: 'center',
  },
  rateUnit: { fontSize: 13, color: '#636E72' },
  barTrack: {
    height: 6,
    backgroundColor: '#2D3436',
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#00CE6D',
    borderRadius: 3,
  },
  saveBtn: { marginTop: 16 },

  configRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3436',
  },
  configLabel: { fontSize: 14, color: '#B2BEC3', flex: 1 },
  configInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  configInput: {
    backgroundColor: '#2D3436',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    fontSize: 16,
    color: '#6C5CE7',
    fontWeight: '700',
    width: 80,
    textAlign: 'center',
  },
  configUnit: { fontSize: 13, color: '#636E72', width: 40 },
  saveConfigBtn: { marginTop: 12 },
});
