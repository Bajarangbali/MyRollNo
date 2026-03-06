import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, RefreshControl} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {branchService} from '../../services/branchService';

const BranchHubScreen = ({navigation}) => {
  const {orgId, updateOrgContext} = useAuth();
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {if (orgId) load();}, [orgId]);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await branchService.searchBranches(orgId);
      setBranches(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const selectBranch = branch => {
    updateOrgContext({branchId: branch.branchId || branch.id});
    navigation.navigate('BranchProfile', {branchId: branch.branchId || branch.id, branchName: branch.branchName});
  };

  const statusColor = s => ({ACTIVE: '#16a34a', INACTIVE: '#dc2626', PENDING: '#d97706'}[s] || '#64748b');

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={styles.container}>
      <FlatList
        data={branches}
        keyExtractor={(item, i) => String(item.branchId || item.id || i)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
        renderItem={({item}) => (
          <TouchableOpacity style={styles.card} onPress={() => selectBranch(item)}>
            <View style={styles.cardHeader}>
              <View style={styles.branchIcon}>
                <Text style={styles.branchIconText}>🏫</Text>
              </View>
              <View style={styles.branchInfo}>
                <Text style={styles.branchName}>{item.branchName || 'Branch'}</Text>
                <Text style={styles.branchCode}>{item.branchCode || ''}</Text>
              </View>
              <View style={[styles.statusBadge, {backgroundColor: statusColor(item.status) + '20'}]}>
                <Text style={[styles.statusText, {color: statusColor(item.status)}]}>{item.status || 'ACTIVE'}</Text>
              </View>
            </View>
            {item.city && <Text style={styles.branchAddress}>📍 {[item.city, item.state].filter(Boolean).join(', ')}</Text>}
            <Text style={styles.viewProfile}>View Profile →</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🏫</Text>
            <Text style={styles.emptyText}>No branches found</Text>
          </View>
        }
        contentContainerStyle={{padding: 16, paddingBottom: 40}}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardHeader: {flexDirection: 'row', alignItems: 'center', marginBottom: 8},
  branchIcon: {width: 44, height: 44, borderRadius: 10, backgroundColor: '#e0f2fe', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  branchIconText: {fontSize: 22},
  branchInfo: {flex: 1},
  branchName: {fontSize: 16, fontWeight: '700', color: '#1e293b'},
  branchCode: {fontSize: 12, color: '#64748b', marginTop: 2},
  statusBadge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20},
  statusText: {fontSize: 11, fontWeight: '600'},
  branchAddress: {fontSize: 13, color: '#64748b', marginBottom: 8},
  viewProfile: {fontSize: 13, color: '#0f4c75', fontWeight: '600'},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
});

export default BranchHubScreen;
