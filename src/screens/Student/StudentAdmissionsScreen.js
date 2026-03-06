import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, RefreshControl} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {userService} from '../../services/userService';

const TABS = ['PENDING', 'APPROVED', 'REJECTED'];

const StudentAdmissionsScreen = ({navigation}) => {
  const {orgId, branchId} = useAuth();
  const [activeTab, setActiveTab] = useState('PENDING');
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);

  useEffect(() => {load();}, [activeTab, branchId]);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      let data;
      if (activeTab === 'PENDING') {
        data = await userService.getPendingEnrollments(branchId);
      } else {
        data = await userService.searchEnrollments({
          organizationId: orgId,
          status: activeTab,
          enrollmentType: 'STUDENT',
          page: 0,
          size: 50,
        });
      }
      setEnrollments(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleApprove = async enrollment => {
    const eid = enrollment.enrollmentId || enrollment.id;
    setActionLoading(eid);
    try {
      await userService.approveEnrollment(eid, {});
      Alert.alert('Success', 'Enrollment approved');
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async enrollment => {
    const eid = enrollment.enrollmentId || enrollment.id;
    Alert.alert('Reject Enrollment', 'Are you sure?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Reject', style: 'destructive', onPress: async () => {
        setActionLoading(eid);
        try {
          await userService.rejectEnrollment(eid, 'Rejected by admin');
          load();
        } catch (e) {
          Alert.alert('Error', e.message);
        } finally {
          setActionLoading(null);
        }
      }},
    ]);
  };

  const statusColor = {'PENDING': '#d97706', 'APPROVED': '#16a34a', 'REJECTED': '#dc2626'}[activeTab] || '#64748b';

  return (
    <View style={styles.container}>
      {/* Tabs */}
      <View style={styles.tabs}>
        {TABS.map(tab => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}>
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>
      ) : (
        <FlatList
          data={enrollments}
          keyExtractor={(item, i) => String(item.enrollmentId || item.id || i)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
          renderItem={({item}) => {
            const eid = item.enrollmentId || item.id;
            const isActioning = actionLoading === eid;
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View>
                    <Text style={styles.studentName}>{item.studentName || item.userName || `User #${item.userId || eid}`}</Text>
                    <Text style={styles.studentEmail}>{item.email || item.userEmail || '—'}</Text>
                  </View>
                  <View style={[styles.statusBadge, {backgroundColor: statusColor + '20'}]}>
                    <Text style={[styles.statusText, {color: statusColor}]}>{activeTab}</Text>
                  </View>
                </View>

                {item.academicYear && <Text style={styles.meta}>Academic Year: {item.academicYear}</Text>}
                {item.enrollmentType && <Text style={styles.meta}>Type: {item.enrollmentType}</Text>}
                {item.createdAt && <Text style={styles.meta}>Applied: {new Date(item.createdAt).toLocaleDateString()}</Text>}

                {activeTab === 'PENDING' && (
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={[styles.approveBtn, isActioning && styles.btnDisabled]}
                      onPress={() => handleApprove(item)}
                      disabled={isActioning}>
                      {isActioning ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.approveBtnText}>✓ Approve</Text>}
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.rejectBtn, isActioning && styles.btnDisabled]}
                      onPress={() => handleReject(item)}
                      disabled={isActioning}>
                      <Text style={styles.rejectBtnText}>✕ Reject</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>{activeTab === 'PENDING' ? '📋' : activeTab === 'APPROVED' ? '✅' : '❌'}</Text>
              <Text style={styles.emptyText}>No {activeTab.toLowerCase()} admissions</Text>
            </View>
          }
          contentContainerStyle={{padding: 16, paddingBottom: 40}}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  tabs: {flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  tab: {flex: 1, paddingVertical: 14, alignItems: 'center'},
  tabActive: {borderBottomWidth: 2, borderBottomColor: '#0f4c75'},
  tabText: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  tabTextActive: {color: '#0f4c75', fontWeight: '700'},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8},
  studentName: {fontSize: 15, fontWeight: '600', color: '#1e293b'},
  studentEmail: {fontSize: 12, color: '#64748b', marginTop: 2},
  statusBadge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20},
  statusText: {fontSize: 11, fontWeight: '600'},
  meta: {fontSize: 12, color: '#64748b', marginTop: 2},
  actions: {flexDirection: 'row', gap: 10, marginTop: 12},
  approveBtn: {flex: 1, backgroundColor: '#16a34a', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  approveBtnText: {color: '#fff', fontWeight: '700', fontSize: 14},
  rejectBtn: {flex: 1, backgroundColor: '#fee2e2', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  rejectBtnText: {color: '#dc2626', fontWeight: '700', fontSize: 14},
  btnDisabled: {opacity: 0.5},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
});

export default StudentAdmissionsScreen;
