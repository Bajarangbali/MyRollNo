import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, Alert, ActivityIndicator, RefreshControl} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {userService} from '../../services/userService';
import BranchSelector from '../../components/BranchSelector';

const StaffMembersScreen = ({navigation, route}) => {
  const {orgId, branchId: authBranchId, primaryRole} = useAuth();
  const paramBranchId = route?.params?.branchId;
  const isOrgAdmin = primaryRole === 'ORG_ADMIN' && !paramBranchId;
  const [selectedBranchId, setSelectedBranchId] = useState(paramBranchId || authBranchId || null);
  const [staff, setStaff] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (orgId && (selectedBranchId || !isOrgAdmin)) load();
    else { setStaff([]); setLoading(false); }
  }, [orgId, selectedBranchId]);
  useEffect(() => {
    if (!search.trim()) {
      setFiltered(staff);
    } else {
      const q = search.toLowerCase();
      setFiltered(staff.filter(s =>
        (s.fullName || s.first_name || s.firstName || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q) ||
        (s.enrollment_type || s.role || s.staffRole || '').toLowerCase().includes(q),
      ));
    }
  }, [search, staff]);

  const load = async (isRefresh = false) => {
    if (!orgId) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await userService.searchStaff(orgId, selectedBranchId);
      setStaff(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const initials = name => {
    if (!name) return '??';
    const parts = name.split(' ');
    return parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : name.substring(0, 2).toUpperCase();
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={styles.container}>
      {isOrgAdmin && (
        <BranchSelector
          orgId={orgId}
          selectedBranchId={selectedBranchId}
          onChange={id => setSelectedBranchId(id)}
          allowAll={false}
          onFirstBranchLoaded={id => { if (!selectedBranchId) setSelectedBranchId(id); }}
        />
      )}
      <View style={styles.searchBar}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search employee..."
          value={search}
          onChangeText={setSearch}
          placeholderTextColor="#94a3b8"
        />
        {search ? <TouchableOpacity onPress={() => setSearch('')}><Text style={styles.clearSearch}>✕</Text></TouchableOpacity> : null}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item, i) => String(item.id || item.staffId || i)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
        renderItem={({item}) => {
          // enrollment response has user nested inside item.user
          const u = item.user ?? item;
          const name = u.full_name || u.fullName || `${u.first_name || u.firstName || ''} ${u.last_name || u.lastName || ''}`.trim() || 'Employee';
          const email = u.email || '—';
          const role = item.enrollment_type || item.designation || u.user_type || u.userType || u.role || '—';
          const staffId = u.id || u.staffId || item.enrollment_id;
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('StaffProfile', {staffId, branchId: item.branch_id || selectedBranchId, staffData: item})}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarText}>{initials(name)}</Text>
              </View>
              <View style={styles.staffInfo}>
                <Text style={styles.staffName}>{name}</Text>
                <Text style={styles.staffEmail}>{email}</Text>
                <Text style={styles.staffRole}>{role}</Text>
              </View>
              <View style={[styles.statusDot, {backgroundColor: item.status === 'APPROVED' || u.status === 'ACTIVE' ? '#16a34a' : '#94a3b8'}]} />
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>{isOrgAdmin && !selectedBranchId ? '🏢' : '👥'}</Text>
            <Text style={styles.emptyText}>
              {isOrgAdmin && !selectedBranchId
                ? 'Select a branch to view staff'
                : search ? 'No results found' : 'No Employee found'}
            </Text>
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
  searchBar: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', margin: 16, marginBottom: 8, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  searchIcon: {fontSize: 16, marginRight: 8},
  searchInput: {flex: 1, fontSize: 15, color: '#1e293b'},
  clearSearch: {fontSize: 16, color: '#94a3b8', paddingLeft: 8},
  card: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  avatarCircle: {width: 46, height: 46, borderRadius: 23, backgroundColor: '#0f4c75', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  avatarText: {color: '#fff', fontSize: 15, fontWeight: '700'},
  staffInfo: {flex: 1},
  staffName: {fontSize: 15, fontWeight: '600', color: '#1e293b'},
  staffEmail: {fontSize: 12, color: '#64748b', marginTop: 2},
  staffRole: {fontSize: 12, color: '#0f4c75', fontWeight: '500', marginTop: 2},
  statusDot: {width: 10, height: 10, borderRadius: 5},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
});

export default StaffMembersScreen;
