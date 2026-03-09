import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, RefreshControl, ScrollView, Modal,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';
import BranchSelector from '../../components/BranchSelector';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmtDate = d => { try { return new Date(d).toLocaleDateString('en-IN'); } catch { return d || ''; } };

const gradeFor = pct => {
  if (pct >= 90) return {g: 'A+', color: '#16a34a'};
  if (pct >= 75) return {g: 'A',  color: '#16a34a'};
  if (pct >= 60) return {g: 'B',  color: '#0891b2'};
  if (pct >= 50) return {g: 'C',  color: '#d97706'};
  if (pct >= 40) return {g: 'D',  color: '#d97706'};
  return {g: 'F', color: '#dc2626'};
};

// ─── Exam Picker ──────────────────────────────────────────────────────────────

const ExamPicker = ({exams, selectedId, onSelect, loading}) => {
  const [open, setOpen] = useState(false);
  const selected = exams.find(e => (e.examinationId || e.id) === selectedId);
  const label = selected ? (selected.examName || selected.examinationName || 'Exam') : 'Select Exam';
  if (loading) return (
    <View style={styles.pickerRow}>
      <ActivityIndicator size="small" color="#0f4c75" />
      <Text style={styles.pickerLoading}>Loading exams...</Text>
    </View>
  );
  return (
    <View style={styles.pickerRow}>
      <Text style={styles.pickerLabel}>Exam</Text>
      <TouchableOpacity style={styles.pickerBtn} onPress={() => setOpen(true)} activeOpacity={0.7}>
        <Text style={styles.pickerText} numberOfLines={1}>{label}</Text>
        <Text style={styles.pickerArrow}>▾</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Select Exam</Text>
            <FlatList
              data={exams.filter((e, i, arr) => arr.findIndex(x => (x.examinationId || x.id) === (e.examinationId || e.id)) === i)}
              keyExtractor={(item, index) => `exam-${item.examinationId || item.id || index}`}
              renderItem={({item}) => {
                const eid = item.examinationId || item.id;
                const active = eid === selectedId;
                return (
                  <TouchableOpacity style={[styles.sheetOpt, active && styles.sheetOptActive]}
                    onPress={() => { onSelect(eid); setOpen(false); }}>
                    <View style={{flex: 1}}>
                      <Text style={[styles.sheetOptText, active && styles.sheetOptTextActive]}>
                        {item.examName || item.examinationName}
                      </Text>
                      <Text style={styles.sheetOptSub}>{item.examCode} · {item.status}</Text>
                    </View>
                    {active && <Text style={{color: '#0f4c75', fontSize: 16}}>✓</Text>}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={<Text style={{padding: 16, color: '#94a3b8'}}>No exams found</Text>}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

// ─── Analytics Card Strip ─────────────────────────────────────────────────────

const AnalyticsStrip = ({stats}) => {
  if (!stats) return null;
  const items = [
    {label: 'Avg Score', value: `${Math.round(stats.averageScore || 0)}%`, color: '#0f4c75'},
    {label: 'Pass Rate', value: `${Math.round(stats.passRate || 0)}%`, color: '#16a34a'},
    {label: 'Students', value: stats.totalStudents || 0, color: '#0891b2'},
    {label: 'Highest', value: stats.highestScore != null ? `${stats.highestScore}` : '—', color: '#16a34a'},
    {label: 'Lowest',  value: stats.lowestScore  != null ? `${stats.lowestScore}` : '—', color: '#dc2626'},
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.analyticsScroll}
      contentContainerStyle={styles.analyticsContent}>
      {items.map(item => (
        <View key={item.label} style={styles.analyticsCard}>
          <Text style={[styles.analyticsValue, {color: item.color}]}>{item.value}</Text>
          <Text style={styles.analyticsLabel}>{item.label}</Text>
        </View>
      ))}
    </ScrollView>
  );
};

// ─── Admin Results View ───────────────────────────────────────────────────────

const AdminResults = ({orgId, branchId, isOrgAdmin}) => {
  const [selectedBranchId, setSelectedBranchId] = useState(branchId || null);
  const [exams, setExams] = useState([]);
  const [examsLoading, setExamsLoading] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [results, setResults] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [detailItem, setDetailItem] = useState(null);

  const effectiveBranchId = selectedBranchId || branchId;

  useEffect(() => {
    if (orgId && effectiveBranchId) loadExams();
  }, [selectedBranchId, orgId]);

  useEffect(() => {
    if (selectedExamId) loadResults();
  }, [selectedExamId]);

  const loadExams = async () => {
    setExamsLoading(true);
    try {
      const data = await examinationService.getExaminationsByOrganization(orgId, effectiveBranchId);
      setExams(Array.isArray(data) ? data : []);
      setSelectedExamId(null);
      setResults([]);
      setStats(null);
    } catch (e) {
      Alert.alert('Error loading exams', e.message);
    } finally { setExamsLoading(false); }
  };

  const loadResults = async (isRefresh = false) => {
    if (!selectedExamId) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [res, st] = await Promise.all([
        examinationService.getAllStudentResults(selectedExamId),
        examinationService.getExamStatistics(selectedExamId).catch(() => null),
      ]);
      setResults(Array.isArray(res) ? res : []);
      setStats(st);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setLoading(false); setRefreshing(false); }
  };

  const normalize = raw => {
    const obtained = raw.obtainedMarks ?? raw.totalMarksObtained ?? raw.score ?? 0;
    const total = raw.totalMarks ?? raw.totalMarksPossible ?? raw.maxMarks ?? 100;
    const pct = total > 0 ? Math.round((obtained / total) * 100) : 0;
    const passed = raw.passFailStatus === 'PASS' || raw.status === 'PASS' ||
                   raw.passed === true || pct >= (raw.passingMarks ? Math.round((raw.passingMarks / total) * 100) : 40);
    return {id: raw.resultId || raw.id, obtained, total, pct, passed,
            studentId: raw.studentId, studentName: raw.studentName || raw.fullName,
            completedAt: raw.completedAt || raw.submittedAt,
            timeTaken: raw.totalTimeTakenSeconds || raw.timeTaken,
            correctAnswers: raw.correctAnswers, wrongAnswers: raw.wrongAnswers};
  };

  const rows = results.map(normalize);

  return (
    <View style={{flex: 1}}>
      {isOrgAdmin && (
        <BranchSelector
          orgId={orgId}
          selectedBranchId={selectedBranchId}
          onChange={id => setSelectedBranchId(id)}
          allowAll={false}
          onFirstBranchLoaded={id => { if (!selectedBranchId) setSelectedBranchId(id); }}
        />
      )}
      <ExamPicker exams={exams} selectedId={selectedExamId} onSelect={setSelectedExamId} loading={examsLoading} />

      {!selectedExamId ? (
        <View style={styles.center}>
          <Text style={styles.emptyIcon}>📊</Text>
          <Text style={styles.emptyText}>Select an exam to view results</Text>
        </View>
      ) : loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item, i) => String(item.id || i)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadResults(true)} colors={['#0f4c75']} />}
          ListHeaderComponent={<AnalyticsStrip stats={stats} />}
          renderItem={({item}) => {
            const {g, color} = gradeFor(item.pct);
            return (
              <TouchableOpacity style={styles.card} onPress={() => setDetailItem(item)}>
                <View style={styles.cardRow}>
                  <View style={[styles.gradeCircle, {borderColor: color}]}>
                    <Text style={[styles.gradeText, {color}]}>{g}</Text>
                  </View>
                  <View style={{flex: 1, marginLeft: 12}}>
                    <Text style={styles.studentName} numberOfLines={1}>
                      {item.studentName || `Student ${item.studentId || ''}`}
                    </Text>
                    <Text style={styles.scoreText}>{item.obtained} / {item.total} marks</Text>
                    {item.completedAt ? <Text style={styles.dateText}>📅 {fmtDate(item.completedAt)}</Text> : null}
                  </View>
                  <View style={{alignItems: 'flex-end'}}>
                    <Text style={[styles.pctText, {color}]}>{item.pct}%</Text>
                    <View style={[styles.passBadge, {backgroundColor: (item.passed ? '#16a34a' : '#dc2626') + '20'}]}>
                      <Text style={[styles.passBadgeText, {color: item.passed ? '#16a34a' : '#dc2626'}]}>
                        {item.passed ? 'PASS' : 'FAIL'}
                      </Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>📊</Text>
              <Text style={styles.emptyText}>No results found for this exam</Text>
            </View>
          }
          contentContainerStyle={{padding: 16, paddingBottom: 40}}
        />
      )}

      {/* Detail Modal */}
      <Modal visible={!!detailItem} transparent animationType="slide" onRequestClose={() => setDetailItem(null)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setDetailItem(null)}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Result Details</Text>
            {detailItem && (() => {
              const {g, color} = gradeFor(detailItem.pct);
              return (
                <View style={{padding: 16}}>
                  <View style={styles.detailHeader}>
                    <View style={[styles.bigGradeCircle, {borderColor: color}]}>
                      <Text style={[styles.bigGradeText, {color}]}>{g}</Text>
                      <Text style={[styles.bigPct, {color}]}>{detailItem.pct}%</Text>
                    </View>
                    <View style={{flex: 1, marginLeft: 16}}>
                      <Text style={styles.detailName}>{detailItem.studentName || `Student ${detailItem.studentId}`}</Text>
                      <Text style={styles.detailScore}>{detailItem.obtained} / {detailItem.total} marks</Text>
                      <View style={[styles.passBadge, {backgroundColor: (detailItem.passed ? '#16a34a' : '#dc2626') + '20', alignSelf: 'flex-start', marginTop: 6}]}>
                        <Text style={[styles.passBadgeText, {color: detailItem.passed ? '#16a34a' : '#dc2626'}]}>
                          {detailItem.passed ? 'PASSED' : 'FAILED'}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View style={styles.detailGrid}>
                    {detailItem.correctAnswers != null && (
                      <View style={styles.detailCell}>
                        <Text style={styles.detailCellValue}>{detailItem.correctAnswers}</Text>
                        <Text style={styles.detailCellLabel}>Correct</Text>
                      </View>
                    )}
                    {detailItem.wrongAnswers != null && (
                      <View style={styles.detailCell}>
                        <Text style={[styles.detailCellValue, {color: '#dc2626'}]}>{detailItem.wrongAnswers}</Text>
                        <Text style={styles.detailCellLabel}>Wrong</Text>
                      </View>
                    )}
                    {detailItem.timeTaken != null && (
                      <View style={styles.detailCell}>
                        <Text style={styles.detailCellValue}>{Math.round(detailItem.timeTaken / 60)}m</Text>
                        <Text style={styles.detailCellLabel}>Time Taken</Text>
                      </View>
                    )}
                  </View>
                  {detailItem.completedAt && (
                    <Text style={styles.detailDate}>Completed: {fmtDate(detailItem.completedAt)}</Text>
                  )}
                </View>
              );
            })()}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

// ─── Student Results View ─────────────────────────────────────────────────────

const StudentResults = ({userId}) => {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { load(); }, []);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await examinationService.getStudentResults(userId);
      setResults(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setLoading(false); setRefreshing(false); }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <FlatList
      data={results}
      keyExtractor={(item, i) => String(item.resultId || item.id || i)}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
      renderItem={({item}) => {
        const obtained = item.obtainedMarks ?? item.totalMarksObtained ?? item.score ?? 0;
        const total = item.totalMarks ?? item.maxMarks ?? 100;
        const pct = total > 0 ? Math.round((obtained / total) * 100) : 0;
        const passed = item.passFailStatus === 'PASS' || item.passed === true || pct >= 40;
        const {g, color} = gradeFor(pct);
        return (
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={[styles.scoreCircle, {borderColor: color}]}>
                <Text style={[styles.scoreCirclePct, {color}]}>{pct}%</Text>
                <Text style={[styles.scoreCircleGrade, {color}]}>{g}</Text>
              </View>
              <View style={{flex: 1, marginLeft: 14}}>
                <Text style={styles.examTitle} numberOfLines={2}>
                  {item.examinationName || item.examName || 'Examination'}
                </Text>
                <Text style={styles.scoreDetail}>{obtained} / {total} marks</Text>
                {item.correctAnswers != null && (
                  <Text style={styles.correctWrong}>✅ {item.correctAnswers}  ❌ {item.wrongAnswers || 0}</Text>
                )}
                {item.completedAt && <Text style={styles.dateText}>📅 {fmtDate(item.completedAt)}</Text>}
              </View>
              <View style={[styles.passBadge, {backgroundColor: (passed ? '#16a34a' : '#dc2626') + '20'}]}>
                <Text style={[styles.passBadgeText, {color: passed ? '#16a34a' : '#dc2626'}]}>
                  {passed ? 'PASS' : 'FAIL'}
                </Text>
              </View>
            </View>
          </View>
        );
      }}
      ListEmptyComponent={
        <View style={styles.center}>
          <Text style={styles.emptyIcon}>📊</Text>
          <Text style={styles.emptyText}>No results yet. Complete an exam to see your results here.</Text>
        </View>
      }
      contentContainerStyle={{padding: 16, paddingBottom: 40}}
    />
  );
};

// ─── Main Screen ──────────────────────────────────────────────────────────────

const ResultsScreen = () => {
  const {orgId, branchId, primaryRole, userId} = useAuth();
  const isStudent = primaryRole === 'STUDENT';
  const isOrgAdmin = primaryRole === 'ORG_ADMIN';

  if (isStudent) return <StudentResults userId={userId} />;
  return <AdminResults orgId={orgId} branchId={branchId} isOrgAdmin={isOrgAdmin} />;
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 60},
  emptyIcon: {fontSize: 48, marginBottom: 12},
  emptyText: {fontSize: 15, color: '#94a3b8', textAlign: 'center', paddingHorizontal: 24},

  pickerRow: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  pickerLabel: {fontSize: 13, fontWeight: '600', color: '#64748b', minWidth: 36, marginRight: 10},
  pickerBtn: {flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8},
  pickerText: {flex: 1, fontSize: 14, fontWeight: '600', color: '#0f4c75'},
  pickerArrow: {fontSize: 12, color: '#64748b', marginLeft: 6},
  pickerLoading: {fontSize: 13, color: '#64748b', marginLeft: 8},

  // Analytics
  analyticsScroll: {backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  analyticsContent: {paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row'},
  analyticsCard: {backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, minWidth: 80, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0', marginRight: 10},
  analyticsValue: {fontSize: 18, fontWeight: '800'},
  analyticsLabel: {fontSize: 10, color: '#64748b', fontWeight: '600', marginTop: 3, textTransform: 'uppercase'},

  // Cards
  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardRow: {flexDirection: 'row', alignItems: 'center'},
  gradeCircle: {width: 48, height: 48, borderRadius: 24, borderWidth: 2, justifyContent: 'center', alignItems: 'center'},
  gradeText: {fontSize: 18, fontWeight: '800'},
  studentName: {fontSize: 14, fontWeight: '700', color: '#1e293b'},
  scoreText: {fontSize: 12, color: '#0f4c75', fontWeight: '600', marginTop: 2},
  dateText: {fontSize: 11, color: '#94a3b8', marginTop: 2},
  pctText: {fontSize: 18, fontWeight: '800'},
  passBadge: {paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, marginTop: 4},
  passBadgeText: {fontSize: 11, fontWeight: '700'},

  // Student result card
  scoreCircle: {width: 64, height: 64, borderRadius: 32, borderWidth: 2, justifyContent: 'center', alignItems: 'center'},
  scoreCirclePct: {fontSize: 16, fontWeight: '800'},
  scoreCircleGrade: {fontSize: 12, fontWeight: '700'},
  examTitle: {fontSize: 14, fontWeight: '700', color: '#1e293b'},
  scoreDetail: {fontSize: 12, color: '#0f4c75', fontWeight: '600', marginTop: 2},
  correctWrong: {fontSize: 12, color: '#64748b', marginTop: 2},

  // Detail modal
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 24, maxHeight: '80%'},
  sheetHandle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  sheetTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  sheetOpt: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f8fafc'},
  sheetOptActive: {backgroundColor: '#f0f9ff'},
  sheetOptText: {fontSize: 14, color: '#1e293b', fontWeight: '500'},
  sheetOptTextActive: {color: '#0f4c75', fontWeight: '700'},
  sheetOptSub: {fontSize: 12, color: '#94a3b8', marginTop: 2},

  detailHeader: {flexDirection: 'row', alignItems: 'center', marginBottom: 20},
  bigGradeCircle: {width: 72, height: 72, borderRadius: 36, borderWidth: 3, justifyContent: 'center', alignItems: 'center'},
  bigGradeText: {fontSize: 22, fontWeight: '800'},
  bigPct: {fontSize: 12, fontWeight: '600'},
  detailName: {fontSize: 16, fontWeight: '700', color: '#1e293b'},
  detailScore: {fontSize: 13, color: '#0f4c75', fontWeight: '600', marginTop: 4},
  detailGrid: {flexDirection: 'row', marginBottom: 12},
  detailCell: {flex: 1, backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, alignItems: 'center', marginRight: 12},
  detailCellValue: {fontSize: 20, fontWeight: '800', color: '#1e293b'},
  detailCellLabel: {fontSize: 11, color: '#64748b', fontWeight: '600', marginTop: 3},
  detailDate: {fontSize: 12, color: '#94a3b8'},
});

export default ResultsScreen;
