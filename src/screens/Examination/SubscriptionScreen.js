import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, RefreshControl} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';

const SubscriptionScreen = () => {
  const {orgId, branchId} = useAuth();
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {load();}, []);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {};
      if (orgId) params.organizationId = orgId;
      const data = await examinationService.getSubscriptions(params);
      setSubscriptions(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const statusColor = s => ({'ACTIVE': '#16a34a', 'EXPIRED': '#dc2626', 'PENDING': '#d97706'}[s] || '#64748b');

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <FlatList
      data={subscriptions}
      keyExtractor={(item, i) => String(item.subscriptionId || item.id || i)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
      renderItem={({item}) => {
        const sc = statusColor(item.status);
        return (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.subIcon}>🔔</Text>
              <View style={styles.subInfo}>
                <Text style={styles.subTitle}>{item.subscriptionName || item.name || 'Subscription'}</Text>
                {item.description && <Text style={styles.subDesc} numberOfLines={2}>{item.description}</Text>}
              </View>
              <View style={[styles.statusBadge, {backgroundColor: sc + '20'}]}>
                <Text style={[styles.statusText, {color: sc}]}>{item.status || '—'}</Text>
              </View>
            </View>
            <View style={styles.metaRow}>
              {item.price !== undefined && <Text style={styles.meta}>💰 ₹{item.price}</Text>}
              {item.duration && <Text style={styles.meta}>⏳ {item.duration} days</Text>}
              {item.examsCount && <Text style={styles.meta}>📝 {item.examsCount} exams</Text>}
            </View>
            {item.expiresAt && (
              <Text style={styles.expiry}>
                Expires: {new Date(item.expiresAt).toLocaleDateString()}
              </Text>
            )}
          </View>
        );
      }}
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>🔔</Text>
          <Text style={styles.emptyText}>No subscriptions found</Text>
        </View>
      }
      contentContainerStyle={{padding: 16, paddingBottom: 40}}
    />
  );
};

const styles = StyleSheet.create({
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardTop: {flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10},
  subIcon: {fontSize: 28, marginRight: 12},
  subInfo: {flex: 1},
  subTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b'},
  subDesc: {fontSize: 13, color: '#64748b', marginTop: 4, lineHeight: 18},
  statusBadge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20},
  statusText: {fontSize: 11, fontWeight: '600'},
  metaRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 6},
  meta: {fontSize: 13, color: '#64748b'},
  expiry: {fontSize: 12, color: '#94a3b8'},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
});

export default SubscriptionScreen;
