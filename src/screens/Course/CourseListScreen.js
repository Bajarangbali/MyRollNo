import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet, Alert, ActivityIndicator, RefreshControl} from 'react-native';
import {courseService} from '../../services/courseService';
import {useAuth} from '../../context/AuthContext';
import BranchSelector from '../../components/BranchSelector';

const CourseListScreen = ({navigation}) => {
  const {orgId, branchId: authBranchId, primaryRole} = useAuth();
  const isOrgAdmin = !authBranchId;
  const canEdit = ['ORG_ADMIN', 'BRANCH_MANAGER'].includes(primaryRole);
  const [selectedBranchId, setSelectedBranchId] = useState(authBranchId || null);
  const [noBranches, setNoBranches] = useState(false);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (isOrgAdmin && !selectedBranchId) { setCourses([]); setLoading(false); return; }
    load();
  }, [selectedBranchId]);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {organizationId: orgId};
      if (selectedBranchId) params.branchId = selectedBranchId;
      const data = await courseService.searchCourses(params);
      setCourses(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filtered = search.trim()
    ? courses.filter(c => (c.courseName || c.name || '').toLowerCase().includes(search.toLowerCase()))
    : courses;

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={styles.container}>

      {isOrgAdmin && !noBranches && (
        <BranchSelector
          orgId={orgId}
          selectedBranchId={selectedBranchId}
          onChange={id => setSelectedBranchId(id)}
          allowAll={false}
          onFirstBranchLoaded={id => { if (!selectedBranchId) setSelectedBranchId(id); }}
          onNoBranches={() => { setNoBranches(true); setLoading(false); }}
        />
      )}
      <View style={styles.searchBar}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search courses..."
          value={search}
          onChangeText={setSearch}
          placeholderTextColor="#94a3b8"
        />
        {search ? <TouchableOpacity onPress={() => setSearch('')}><Text style={styles.clearSearch}>✕</Text></TouchableOpacity> : null}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item, i) => String(item.courseId || item.id || i)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
        renderItem={({item}) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() => navigation.navigate('CourseDetails', {courseId: item.courseId || item.id, courseData: item})}>
            <View style={styles.cardTop}>
              <View style={styles.courseIconContainer}>
                <Text style={styles.courseIcon}>📚</Text>
              </View>
              <View style={styles.courseInfo}>
                <Text style={styles.courseName} numberOfLines={2}>{item.courseName || item.name || 'Course'}</Text>
                <Text style={styles.courseCode}>{item.courseCode || item.category || item.courseLevel || ''}</Text>
              </View>
              {item.category && (
                <View style={[styles.badge, {backgroundColor: '#eff6ff'}]}>
                  <Text style={[styles.badgeText, {color: '#0f4c75'}]}>{item.category}</Text>
                </View>
              )}
            </View>
            {item.description && (
              <Text style={styles.description} numberOfLines={2}>{item.description}</Text>
            )}
            <View style={styles.metaRow}>
              {item.courseLevel && <Text style={styles.meta}>🎯 {item.courseLevel}</Text>}
              {(item.courseFee !== undefined || item.fees !== undefined) && (
                <Text style={styles.meta}>💰 ₹{item.courseFee ?? item.fees}</Text>
              )}
              {item.enrollmentCount !== undefined && <Text style={styles.meta}>👥 {item.enrollmentCount}</Text>}
              <Text style={styles.viewMore}>Subjects →</Text>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📚</Text>
            <Text style={styles.emptyText}>
              {noBranches
                ? 'No branches created yet. Please create a branch first.'
                : isOrgAdmin && !selectedBranchId
                  ? 'Select a branch to view courses'
                  : search ? 'No courses found' : 'No courses yet'}
            </Text>
          </View>
        }
        contentContainerStyle={{padding: 16, paddingBottom: 100}}
      />
      {canEdit && (
        <TouchableOpacity
          style={styles.fab}
          onPress={() =>
            navigation.navigate('CourseForm', {
              branchId: selectedBranchId,
              onSaved: () => load(),
            })
          }>
          <Text style={styles.fabText}>+</Text>
        </TouchableOpacity>
      )}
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
  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardTop: {flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10},
  courseIconContainer: {width: 44, height: 44, borderRadius: 10, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  courseIcon: {fontSize: 22},
  courseInfo: {flex: 1},
  courseName: {fontSize: 15, fontWeight: '700', color: '#1e293b', lineHeight: 20},
  courseCode: {fontSize: 12, color: '#64748b', marginTop: 2},
  badge: {paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20},
  badgeText: {fontSize: 11, fontWeight: '600'},
  description: {fontSize: 13, color: '#64748b', marginBottom: 10, lineHeight: 18},
  metaRow: {flexDirection: 'row', alignItems: 'center', gap: 12},
  meta: {fontSize: 12, color: '#64748b'},
  viewMore: {marginLeft: 'auto', fontSize: 13, color: '#0f4c75', fontWeight: '600'},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
  fab: {position: 'absolute', bottom: 24, right: 24, width: 52, height: 52, borderRadius: 26, backgroundColor: '#0f4c75', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOffset: {width: 0, height: 4}, shadowOpacity: 0.25, shadowRadius: 6, elevation: 6},
  fabText: {fontSize: 28, color: '#fff', lineHeight: 34},
});

export default CourseListScreen;
