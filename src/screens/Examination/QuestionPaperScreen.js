import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, RefreshControl} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';

const QuestionPaperScreen = () => {
  const {orgId, branchId} = useAuth();
  const [papers, setPapers] = useState([]);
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
      const data = await examinationService.getAllQuestionPapers(params);
      setPapers(Array.isArray(data) ? data : []);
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
      data={papers}
      keyExtractor={(item, i) => String(item.paperId || item.id || i)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
      renderItem={({item}) => (
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.paperIcon}>📄</Text>
            <View style={styles.paperInfo}>
              <Text style={styles.paperTitle}>{item.paperName || item.title || 'Question Paper'}</Text>
              <Text style={styles.paperMeta}>{item.subject || ''}</Text>
            </View>
          </View>
          <View style={styles.details}>
            {item.totalQuestions && <Text style={styles.detail}>❓ {item.totalQuestions} questions</Text>}
            {item.totalMarks && <Text style={styles.detail}>🏆 {item.totalMarks} marks</Text>}
            {item.duration && <Text style={styles.detail}>⏱ {item.duration} mins</Text>}
          </View>
          {item.description && <Text style={styles.description} numberOfLines={2}>{item.description}</Text>}
        </View>
      )}
      ListEmptyComponent={
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📄</Text>
          <Text style={styles.emptyText}>No question papers found</Text>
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
  paperIcon: {fontSize: 28, marginRight: 12},
  paperInfo: {flex: 1},
  paperTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b'},
  paperMeta: {fontSize: 12, color: '#64748b', marginTop: 2},
  details: {flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 8},
  detail: {fontSize: 13, color: '#64748b'},
  description: {fontSize: 13, color: '#64748b', lineHeight: 18},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
});

export default QuestionPaperScreen;
