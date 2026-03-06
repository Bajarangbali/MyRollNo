import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, RefreshControl} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';

const RegistrationsScreen = () => {
  const {orgId, branchId, primaryRole} = useAuth();
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);

  useEffect(() => {load();}, []);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {};
      if (orgId) params.organizationId = orgId;
      if (branchId) params.branchId = branchId;
      const data = await examinationService.getRegistrations(params);
      setRegistrations(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleUpdateStatus = async (regId, status) => {
    setActionLoading(regId);
    try {
      await examinationService.updateRegistrationStatus(regId, status);
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const statusColor = s => ({'PENDING': '#d97706', 'APPROVED': '#16a34a', 'REJECTED': '#dc2626', 'REGISTERED': '#2563eb'}[s] || '#64748b');
  const isAdmin = primaryRole === 'ORG_ADMIN' || primaryRole === 'BRANCH_MANAGER';

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <FlatList
      data={registrations}
      keyExtractor={(item, i) => String(item.registrationId || item.id || i)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
      renderItem={({item}) => {
        const rid = item.registrationId || item.id;
        const sc = statusColor(item.status);
        return (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.regInfo}>
                <Text style={styles.studentName}>{item.studentName || item.userName || `Reg #${rid}`}</Text>
                <Text style={styles.examName}>{item.examinationName || item.examName || '—'}</Text>
              </View>
              <View style={[styles.statusBadge, {backgroundColor: sc + '20'}]}>
                <Text style={[styles.statusText, {color: sc}]}>{item.status || '—'}</Text>
              </View>
            </View>
            {item.registeredAt && <Text style={styles.date}>📅 {new Date(item.registeredAt).toLocaleDateString()}</Text>}

            {isAdmin && item.status === 'PENDING' && (
              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.approveBtn, actionLoading === rid && styles.btnDisabled]}
                  onPress={() => handleUpdateStatus(rid, 'APPROVED')}
                  disabled={!!actionLoading}>
                  {actionLoading === rid ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.approveBtnText}>Approve</Text>}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.rejectBtn, actionLoading === rid && styles.btnDisabled]}
                  onPress={() => handleUpdateStatus(rid, 'REJECTED')}
                  disabled={!!actionLoading}>
                  <Text style={styles.rejectBtnText}>Reject</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      }}
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyText}>No registrations found</Text>
        </View>
      }
      contentContainerStyle={{padding: 16, paddingBottom: 40}}
    />
  );
};

const styles = StyleSheet.create({
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8},
  regInfo: {flex: 1},
  studentName: {fontSize: 15, fontWeight: '600', color: '#1e293b'},
  examName: {fontSize: 13, color: '#64748b', marginTop: 2},
  statusBadge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20},
  statusText: {fontSize: 11, fontWeight: '600'},
  date: {fontSize: 12, color: '#64748b', marginBottom: 10},
  actions: {flexDirection: 'row', gap: 10},
  approveBtn: {flex: 1, backgroundColor: '#16a34a', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  approveBtnText: {color: '#fff', fontWeight: '700', fontSize: 14},
  rejectBtn: {flex: 1, backgroundColor: '#fee2e2', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  rejectBtnText: {color: '#dc2626', fontWeight: '700', fontSize: 14},
  btnDisabled: {opacity: 0.5},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
});

export default RegistrationsScreen;
