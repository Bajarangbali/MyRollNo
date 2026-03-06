import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, StyleSheet, Alert, ActivityIndicator, RefreshControl} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';

const ResultsScreen = () => {
  const {orgId, branchId, userId, primaryRole} = useAuth();
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {load();}, []);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {};
      if (orgId) params.organizationId = orgId;
      if (branchId) params.branchId = branchId;
      if (primaryRole === 'STUDENT' && userId) params.studentId = userId;
      const data = await examinationService.getResults(params);
      setResults(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <FlatList
      data={results}
      keyExtractor={(item, i) => String(item.resultId || item.id || i)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
      renderItem={({item}) => {
        const score = item.score || item.totalScore || 0;
        const total = item.totalMarks || item.maxMarks || 100;
        const pct = Math.round((score / total) * 100);
        const passed = item.passed ?? (score >= (item.passingMarks || total * 0.4));
        const passColor = passed ? '#16a34a' : '#dc2626';

        return (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={styles.scoreCircle}>
                <Text style={[styles.scoreText, {color: passColor}]}>{pct}%</Text>
                <Text style={styles.scoreLabel}>{passed ? 'Pass' : 'Fail'}</Text>
              </View>
              <View style={styles.resultInfo}>
                <Text style={styles.examTitle} numberOfLines={2}>{item.examinationName || item.examName || 'Exam'}</Text>
                {item.studentName && <Text style={styles.studentName}>{item.studentName}</Text>}
                <Text style={styles.scoreDetail}>{score} / {total} marks</Text>
              </View>
            </View>
            {item.correctAnswers !== undefined && (
              <View style={styles.detailRow}>
                <Text style={styles.detail}>✅ Correct: {item.correctAnswers}</Text>
                <Text style={styles.detail}>❌ Wrong: {item.wrongAnswers || 0}</Text>
                {item.skipped !== undefined && <Text style={styles.detail}>⏭ Skipped: {item.skipped}</Text>}
              </View>
            )}
            {item.completedAt && <Text style={styles.date}>📅 {new Date(item.completedAt).toLocaleDateString()}</Text>}
          </View>
        );
      }}
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📊</Text>
          <Text style={styles.emptyText}>No results found</Text>
        </View>
      }
      contentContainerStyle={{padding: 16, paddingBottom: 40}}
    />
  );
};

const styles = StyleSheet.create({
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardTop: {flexDirection: 'row', alignItems: 'center', marginBottom: 10},
  scoreCircle: {width: 72, height: 72, borderRadius: 36, backgroundColor: '#f8fafc', borderWidth: 2, borderColor: '#e2e8f0', justifyContent: 'center', alignItems: 'center', marginRight: 14},
  scoreText: {fontSize: 18, fontWeight: '800'},
  scoreLabel: {fontSize: 11, color: '#64748b', fontWeight: '600'},
  resultInfo: {flex: 1},
  examTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 4},
  studentName: {fontSize: 13, color: '#64748b', marginBottom: 2},
  scoreDetail: {fontSize: 13, color: '#0f4c75', fontWeight: '600'},
  detailRow: {flexDirection: 'row', gap: 16, marginBottom: 6},
  detail: {fontSize: 13, color: '#64748b'},
  date: {fontSize: 12, color: '#94a3b8'},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
});

export default ResultsScreen;
