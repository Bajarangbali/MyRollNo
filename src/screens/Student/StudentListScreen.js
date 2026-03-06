import React, {useState, useEffect, useCallback} from 'react';
import {View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, Alert, ActivityIndicator, RefreshControl} from 'react-native';
import {userService} from '../../services/userService';
import {useAuth} from '../../context/AuthContext';
import BranchSelector from '../../components/BranchSelector';

const StudentListScreen = ({navigation}) => {
  const {orgId, branchId: authBranchId} = useAuth();
  const isOrgAdmin = !authBranchId;
  const [selectedBranchId, setSelectedBranchId] = useState(authBranchId || null);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {load(0, true);}, [selectedBranchId]);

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

  const handleSearch = useCallback(async text => {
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
  }, []);

  const initials = name => {
    if (!name) return '??';
    const parts = name.split(' ');
    return parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : name.substring(0, 2).toUpperCase();
  };

  const statusColor = s => ({ACTIVE: '#16a34a', INACTIVE: '#dc2626', REGISTERED: '#d97706', SUSPENDED: '#7c3aed'}[s] || '#64748b');

  if (loading && students.length === 0) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={styles.container}>
      {isOrgAdmin && (
        <BranchSelector
          orgId={orgId}
          selectedBranchId={selectedBranchId}
          onChange={id => setSelectedBranchId(id)}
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
        {search ? <TouchableOpacity onPress={() => handleSearch('')}><Text style={styles.clearSearch}>✕</Text></TouchableOpacity> : null}
      </View>

      <FlatList
        data={students}
        keyExtractor={(item, i) => String(item.id || item.userId || item.keycloakId || i)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(0, false)} colors={['#0f4c75']} />}
        onEndReached={() => {
          if (hasMore && !loading && !search) load(page + 1);
        }}
        onEndReachedThreshold={0.3}
        renderItem={({item}) => {
          const name = item.fullName || `${item.firstName || ''} ${item.lastName || ''}`.trim() || 'Student';
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => navigation.navigate('StudentProfile', {studentId: item.id || item.userId, studentData: item})}>
              <View style={[styles.avatar, {backgroundColor: '#059669'}]}>
                <Text style={styles.avatarText}>{initials(name)}</Text>
              </View>
              <View style={styles.info}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.email}>{item.email || '—'}</Text>
                {item.rollNumber && <Text style={styles.roll}>Roll: {item.rollNumber}</Text>}
              </View>
              <View style={[styles.statusBadge, {backgroundColor: statusColor(item.status) + '15'}]}>
                <Text style={[styles.statusText, {color: statusColor(item.status)}]}>{item.status || 'ACTIVE'}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🎓</Text>
            <Text style={styles.emptyText}>{search ? 'No students found' : 'No students yet'}</Text>
          </View>
        }
        ListFooterComponent={loading && students.length > 0 ? <ActivityIndicator style={{margin: 20}} color="#0f4c75" /> : null}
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
  avatar: {width: 46, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center', marginRight: 12},
  avatarText: {color: '#fff', fontSize: 15, fontWeight: '700'},
  info: {flex: 1},
  name: {fontSize: 15, fontWeight: '600', color: '#1e293b'},
  email: {fontSize: 12, color: '#64748b', marginTop: 2},
  roll: {fontSize: 12, color: '#0f4c75', fontWeight: '500', marginTop: 2},
  statusBadge: {paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20},
  statusText: {fontSize: 11, fontWeight: '600'},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
});

export default StudentListScreen;
