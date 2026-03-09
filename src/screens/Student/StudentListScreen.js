import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, TextInput,
  StyleSheet, Alert, ActivityIndicator, RefreshControl,
} from 'react-native';
import {userService} from '../../services/userService';
import {useAuth} from '../../context/AuthContext';
import BranchSelector from '../../components/BranchSelector';

const StudentListScreen = ({navigation, route}) => {
  const {orgId, branchId: authBranchId, primaryRole} = useAuth();
  const paramBranchId = route?.params?.branchId;
  const showBranchSelector = primaryRole === 'ORG_ADMIN' && !paramBranchId;
  const [selectedBranchId, setSelectedBranchId] = useState(paramBranchId || authBranchId || null);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(!(showBranchSelector && !selectedBranchId));
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    if (showBranchSelector && !selectedBranchId) return;
    load(0, true);
  }, [selectedBranchId]);

  const load = async (pageNum = 0, reset = false) => {
    if (pageNum === 0) {
      if (reset) setLoading(true);
      else setRefreshing(true);
    }
    try {
      const params = {page: pageNum, size: 20};
      if (orgId) params.organizationId = orgId;
      if (selectedBranchId) params.branchId = selectedBranchId;
      const data = await userService.searchStudents(params);
      if (reset || pageNum === 0) {
        setStudents(data);
      } else {
        setStudents(prev => [...prev, ...data]);
      }
      setHasMore(data.length === 20);
      setPage(pageNum);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleSearch = async text => {
    setSearch(text);
    if (!text.trim()) {
      load(0, true);
      return;
    }
    setLoading(true);
    try {
      const params = {q: text, page: 0, size: 20};
      if (orgId) params.organizationId = orgId;
      if (selectedBranchId) params.branchId = selectedBranchId;
      const data = await userService.searchStudents(params);
      setStudents(data);
      setHasMore(false);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const initials = name => {
    if (!name) return '??';
    const parts = name.trim().split(' ');
    return parts.length >= 2
      ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      : name.substring(0, 2).toUpperCase();
  };

  const statusColor = s => ({
    ACTIVE: '#16a34a', INACTIVE: '#dc2626',
    REGISTERED: '#d97706', SUSPENDED: '#7c3aed',
  }[s] || '#64748b');

  if (loading && students.length === 0) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#059669" /></View>;
  }

  return (
    <View style={styles.container}>
      {showBranchSelector && (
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
          placeholder="Search students..."
          value={search}
          onChangeText={handleSearch}
          placeholderTextColor="#94a3b8"
          returnKeyType="search"
        />
        {search ? (
          <TouchableOpacity onPress={() => handleSearch('')}>
            <Text style={styles.clearSearch}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={students}
        keyExtractor={(item, i) => {
          const u = item.user ?? item;
          return String(u.id || u.userId || item.enrollmentId || item.id || i);
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(0, false)} colors={['#059669']} />
        }
        onEndReached={() => {
          if (hasMore && !loading && !search) load(page + 1);
        }}
        onEndReachedThreshold={0.3}
        renderItem={({item}) => {
          // Enrollment response: user data nested inside item.user
          const u = item.user ?? item;
          const firstName = u.firstName || u.first_name || '';
          const lastName = u.lastName || u.last_name || '';
          const fullName = u.fullName || u.full_name || '';
          const emailVal = u.email || item.email || '';
          const emailPrefix = emailVal ? emailVal.split('@')[0].replace(/[._]/g, ' ') : '';
          const name = fullName || `${firstName} ${lastName}`.trim() || emailPrefix || 'Student';
          const roll = u.rollNumber || u.roll_number || item.rollNumber || '';
          const admNo = u.admissionNumber || u.admission_number || item.admissionNumber || '';
          const status = item.status || u.status || '';
          const studentId = u.id || u.userId || item.enrollmentId || item.id;
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('StudentProfile', {
                studentId,
                studentData: item,
              })}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(name)}</Text>
              </View>
              <View style={styles.info}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.email}>{emailVal || '—'}</Text>
                <View style={styles.tagRow}>
                  {roll ? <Text style={styles.tag}>Roll: {roll}</Text> : null}
                  {admNo ? <Text style={[styles.tag, styles.tagSecondary]}>Adm: {admNo}</Text> : null}
                  {!roll && !admNo && status ? (
                    <Text style={[styles.tag, {color: statusColor(status)}]}>{status}</Text>
                  ) : null}
                </View>
              </View>
              <View style={[styles.statusBadge, {backgroundColor: statusColor(status) + '20'}]}>
                <Text style={[styles.statusText, {color: statusColor(status)}]}>
                  {status || '—'}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🎓</Text>
            <Text style={styles.emptyText}>
              {showBranchSelector && !selectedBranchId
                ? 'Select a branch to view students'
                : search ? 'No students found' : 'No students yet'}
            </Text>
          </View>
        }
        ListFooterComponent={
          loading && students.length > 0
            ? <ActivityIndicator style={{margin: 20}} color="#059669" />
            : null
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
  avatar: {width: 46, height: 46, borderRadius: 23, backgroundColor: '#059669', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  avatarText: {color: '#fff', fontSize: 15, fontWeight: '700'},
  info: {flex: 1},
  name: {fontSize: 15, fontWeight: '600', color: '#1e293b'},
  email: {fontSize: 12, color: '#64748b', marginTop: 2},
  tagRow: {flexDirection: 'row', marginTop: 4},
  tag: {fontSize: 11, color: '#059669', fontWeight: '600', marginRight: 10},
  tagSecondary: {color: '#0f4c75'},
  statusBadge: {paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20},
  statusText: {fontSize: 11, fontWeight: '600'},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8', textAlign: 'center'},
});

export default StudentListScreen;
