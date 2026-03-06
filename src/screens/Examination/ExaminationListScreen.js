import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, RefreshControl, Modal, TextInput, ScrollView,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';
import BranchSelector from '../../components/BranchSelector';

const STATUS_COLORS = {
  ACTIVE: '#16a34a',
  SCHEDULED: '#2563eb',
  COMPLETED: '#64748b',
  CANCELLED: '#dc2626',
  DRAFT: '#d97706',
  APPROVED: '#0891b2',
};

const getStatusColor = s => STATUS_COLORS[s] || '#64748b';

const EXAM_TYPES = ['MCQ', 'WRITTEN', 'PRACTICAL', 'MIXED'];
const EXAM_STATUSES = ['DRAFT', 'SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED'];

const emptyForm = {
  examinationName: '',
  examType: 'MCQ',
  status: 'DRAFT',
  totalMarks: '100',
  passingMarks: '40',
  durationMinutes: '60',
  startDate: '',
  endDate: '',
  description: '',
  negativeMarking: false,
  negativeMarkValue: '0',
};

const ExaminationListScreen = ({navigation}) => {
  const {orgId, branchId: authBranchId, primaryRole, userId} = useAuth();
  const isOrgAdmin = primaryRole === 'ORG_ADMIN';
  const isBranchManager = primaryRole === 'BRANCH_MANAGER';
  const isTeacher = primaryRole === 'TEACHER';
  const isStudent = primaryRole === 'STUDENT';
  const canManage = isOrgAdmin || isBranchManager || isTeacher;

  const [selectedBranchId, setSelectedBranchId] = useState(authBranchId || null);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(null);

  // Create/Edit modal
  const [modalVisible, setModalVisible] = useState(false);
  const [editingExam, setEditingExam] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {load();}, [selectedBranchId]);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      let data = [];
      const branchToUse = selectedBranchId || authBranchId;
      if (orgId && branchToUse) {
        data = await examinationService.getExaminationsByOrganization(orgId, branchToUse);
      } else {
        const params = {};
        if (orgId) params.organizationId = orgId;
        if (branchToUse) params.branchId = branchToUse;
        data = await examinationService.getAllExaminations(params);
      }
      setExams(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const openCreate = () => {
    setEditingExam(null);
    setForm(emptyForm);
    setModalVisible(true);
  };

  const openEdit = exam => {
    setEditingExam(exam);
    setForm({
      examinationName: exam.examinationName || exam.title || '',
      examType: exam.examType || 'MCQ',
      status: exam.status || 'DRAFT',
      totalMarks: String(exam.totalMarks || 100),
      passingMarks: String(exam.passingMarks || 40),
      durationMinutes: String(exam.durationMinutes || 60),
      startDate: exam.startDate || '',
      endDate: exam.endDate || '',
      description: exam.description || '',
      negativeMarking: exam.negativeMarking || false,
      negativeMarkValue: String(exam.negativeMarkValue || 0),
    });
    setModalVisible(true);
  };

  const saveExam = async () => {
    if (!form.examinationName.trim()) {
      Alert.alert('Validation', 'Examination name is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        examinationName: form.examinationName.trim(),
        examType: form.examType,
        status: form.status,
        totalMarks: parseInt(form.totalMarks) || 100,
        passingMarks: parseInt(form.passingMarks) || 40,
        durationMinutes: parseInt(form.durationMinutes) || 60,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        description: form.description || null,
        negativeMarking: form.negativeMarking,
        negativeMarkValue: parseFloat(form.negativeMarkValue) || 0,
        organizationId: orgId,
        branchId: selectedBranchId || authBranchId,
        createdBy: userId,
      };
      if (editingExam) {
        await examinationService.updateExamination(
          editingExam.examinationId || editingExam.id,
          payload,
        );
      } else {
        await examinationService.createExamination(payload);
      }
      setModalVisible(false);
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = exam => {
    Alert.alert(
      'Delete Examination',
      `Delete "${exam.examinationName || exam.title}"?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete', style: 'destructive', onPress: async () => {
            try {
              await examinationService.deleteExamination(exam.examinationId || exam.id);
              load();
            } catch (e) {
              Alert.alert('Error', e.message);
            }
          },
        },
      ],
    );
  };

  const filtered = exams.filter(e => {
    const name = (e.examinationName || e.title || '').toLowerCase();
    const matchSearch = !search || name.includes(search.toLowerCase());
    const matchStatus = !statusFilter || e.status === statusFilter;
    return matchSearch && matchStatus;
  });

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={styles.container}>
      {isOrgAdmin && (
        <BranchSelector
          orgId={orgId}
          selectedBranchId={selectedBranchId}
          onChange={id => setSelectedBranchId(id)}
        />
      )}

      {/* Sub-navigation */}
      <View style={styles.subNav}>
        {canManage && (
          <TouchableOpacity style={styles.subNavItem} onPress={() => navigation.navigate('QuestionPaper')}>
            <Text style={styles.subNavIcon}>📄</Text>
            <Text style={styles.subNavText}>Question{'\n'}Papers</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.subNavItem} onPress={() => navigation.navigate('Registrations')}>
          <Text style={styles.subNavIcon}>📋</Text>
          <Text style={styles.subNavText}>{isStudent ? 'My\nRegistrations' : 'Registrations'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.subNavItem} onPress={() => navigation.navigate('Results')}>
          <Text style={styles.subNavIcon}>📊</Text>
          <Text style={styles.subNavText}>{isStudent ? 'My\nResults' : 'Results'}</Text>
        </TouchableOpacity>
        {canManage && (
          <TouchableOpacity style={styles.subNavItem} onPress={openCreate}>
            <Text style={styles.subNavIcon}>➕</Text>
            <Text style={styles.subNavText}>New{'\n'}Exam</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search examinations..."
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {/* Status filter chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow} contentContainerStyle={styles.filterContent}>
        <TouchableOpacity
          style={[styles.filterChip, !statusFilter && styles.filterChipActive]}
          onPress={() => setStatusFilter(null)}>
          <Text style={[styles.filterChipText, !statusFilter && styles.filterChipTextActive]}>All</Text>
        </TouchableOpacity>
        {EXAM_STATUSES.map(s => (
          <TouchableOpacity
            key={s}
            style={[styles.filterChip, statusFilter === s && {backgroundColor: getStatusColor(s), borderColor: getStatusColor(s)}]}
            onPress={() => setStatusFilter(statusFilter === s ? null : s)}>
            <Text style={[styles.filterChipText, statusFilter === s && styles.filterChipTextActive]}>{s}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <FlatList
        data={filtered}
        keyExtractor={(item, i) => String(item.examinationId || item.id || i)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
        renderItem={({item}) => {
          const sc = getStatusColor(item.status);
          const canTake = isStudent && item.status === 'ACTIVE';
          const examId = item.examinationId || item.id;
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.examIconContainer}>
                  <Text style={styles.examIcon}>📝</Text>
                </View>
                <View style={styles.examInfo}>
                  <Text style={styles.examTitle} numberOfLines={2}>
                    {item.examinationName || item.title || 'Examination'}
                  </Text>
                  <Text style={styles.examType}>{item.examType || '—'}</Text>
                </View>
                <View style={[styles.statusBadge, {backgroundColor: sc + '20'}]}>
                  <Text style={[styles.statusText, {color: sc}]}>{item.status || '—'}</Text>
                </View>
              </View>

              <View style={styles.examDetails}>
                {item.totalMarks != null && <Text style={styles.detail}>🏆 {item.totalMarks} marks</Text>}
                {item.passingMarks != null && <Text style={styles.detail}>✅ Pass: {item.passingMarks}</Text>}
                {item.durationMinutes != null && <Text style={styles.detail}>⏱ {item.durationMinutes} mins</Text>}
                {item.startDate && <Text style={styles.detail}>📅 {new Date(item.startDate).toLocaleDateString()}</Text>}
              </View>

              {item.description ? (
                <Text style={styles.description} numberOfLines={2}>{item.description}</Text>
              ) : null}

              <View style={styles.cardActions}>
                {canTake && (
                  <TouchableOpacity
                    style={styles.takeExamBtn}
                    onPress={() => navigation.navigate('ExamSession', {
                      examId,
                      examTitle: item.examinationName || item.title,
                      duration: item.durationMinutes,
                      totalMarks: item.totalMarks,
                    })}>
                    <Text style={styles.takeExamBtnText}>Take Exam →</Text>
                  </TouchableOpacity>
                )}
                {canManage && (
                  <View style={styles.adminActions}>
                    <TouchableOpacity style={styles.editBtn} onPress={() => openEdit(item)}>
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.deleteBtn} onPress={() => confirmDelete(item)}>
                      <Text style={styles.deleteBtnText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📝</Text>
            <Text style={styles.emptyText}>
              {search || statusFilter ? 'No matching examinations' : 'No examinations found'}
            </Text>
          </View>
        }
        contentContainerStyle={{padding: 16, paddingBottom: 40}}
      />

      {/* Create/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editingExam ? 'Edit Examination' : 'New Examination'}</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.modalClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody} contentContainerStyle={{paddingBottom: 40}}>
            <Text style={styles.fieldLabel}>Examination Name *</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter examination name"
              value={form.examinationName}
              onChangeText={v => setForm(f => ({...f, examinationName: v}))}
            />

            <Text style={styles.fieldLabel}>Exam Type</Text>
            <View style={styles.chipRow}>
              {EXAM_TYPES.map(t => (
                <TouchableOpacity
                  key={t}
                  style={[styles.typeChip, form.examType === t && styles.typeChipActive]}
                  onPress={() => setForm(f => ({...f, examType: t}))}>
                  <Text style={[styles.typeChipText, form.examType === t && styles.typeChipTextActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Status</Text>
            <View style={styles.chipRow}>
              {EXAM_STATUSES.map(s => (
                <TouchableOpacity
                  key={s}
                  style={[styles.typeChip, form.status === s && {backgroundColor: getStatusColor(s), borderColor: getStatusColor(s)}]}
                  onPress={() => setForm(f => ({...f, status: s}))}>
                  <Text style={[styles.typeChipText, form.status === s && styles.typeChipTextActive]}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.row3}>
              <View style={{flex: 1}}>
                <Text style={styles.fieldLabel}>Total Marks</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={form.totalMarks}
                  onChangeText={v => setForm(f => ({...f, totalMarks: v}))}
                />
              </View>
              <View style={{flex: 1, marginLeft: 8}}>
                <Text style={styles.fieldLabel}>Passing Marks</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={form.passingMarks}
                  onChangeText={v => setForm(f => ({...f, passingMarks: v}))}
                />
              </View>
              <View style={{flex: 1, marginLeft: 8}}>
                <Text style={styles.fieldLabel}>Duration (min)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="numeric"
                  value={form.durationMinutes}
                  onChangeText={v => setForm(f => ({...f, durationMinutes: v}))}
                />
              </View>
            </View>

            <Text style={styles.fieldLabel}>Start Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              placeholder="2024-01-01"
              value={form.startDate}
              onChangeText={v => setForm(f => ({...f, startDate: v}))}
            />

            <Text style={styles.fieldLabel}>End Date (YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              placeholder="2024-01-31"
              value={form.endDate}
              onChangeText={v => setForm(f => ({...f, endDate: v}))}
            />

            <Text style={styles.fieldLabel}>Description</Text>
            <TextInput
              style={[styles.input, {height: 80, textAlignVertical: 'top'}]}
              placeholder="Optional description"
              multiline
              value={form.description}
              onChangeText={v => setForm(f => ({...f, description: v}))}
            />

            <View style={styles.negRow}>
              <Text style={styles.fieldLabel}>Negative Marking</Text>
              <TouchableOpacity
                style={[styles.toggle, form.negativeMarking && styles.toggleOn]}
                onPress={() => setForm(f => ({...f, negativeMarking: !f.negativeMarking}))}>
                <Text style={styles.toggleText}>{form.negativeMarking ? 'ON' : 'OFF'}</Text>
              </TouchableOpacity>
            </View>
            {form.negativeMarking && (
              <>
                <Text style={styles.fieldLabel}>Negative Mark Value</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  value={form.negativeMarkValue}
                  onChangeText={v => setForm(f => ({...f, negativeMarkValue: v}))}
                />
              </>
            )}

            <TouchableOpacity style={styles.saveBtn} onPress={saveExam} disabled={saving}>
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>{editingExam ? 'Update Examination' : 'Create Examination'}</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  subNav: {flexDirection: 'row', backgroundColor: '#fff', paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', justifyContent: 'space-around'},
  subNavItem: {alignItems: 'center', minWidth: 64, paddingHorizontal: 4},
  subNavIcon: {fontSize: 20, marginBottom: 2},
  subNavText: {fontSize: 10, color: '#0f4c75', fontWeight: '600', textAlign: 'center'},
  searchRow: {backgroundColor: '#fff', padding: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  searchInput: {backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9, fontSize: 14, color: '#1e293b'},
  filterRow: {backgroundColor: '#fff', maxHeight: 48, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  filterContent: {paddingHorizontal: 12, paddingVertical: 8, gap: 8},
  filterChip: {paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0'},
  filterChipActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  filterChipText: {fontSize: 12, color: '#475569', fontWeight: '500'},
  filterChipTextActive: {color: '#fff', fontWeight: '700'},
  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardTop: {flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10},
  examIconContainer: {width: 44, height: 44, borderRadius: 10, backgroundColor: '#fef9c3', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  examIcon: {fontSize: 22},
  examInfo: {flex: 1},
  examTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b'},
  examType: {fontSize: 11, color: '#94a3b8', marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.5},
  statusBadge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20},
  statusText: {fontSize: 11, fontWeight: '600'},
  examDetails: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8},
  detail: {fontSize: 12, color: '#64748b'},
  description: {fontSize: 13, color: '#94a3b8', marginBottom: 8},
  cardActions: {marginTop: 4},
  takeExamBtn: {backgroundColor: '#0f4c75', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  takeExamBtnText: {color: '#fff', fontWeight: '700', fontSize: 14},
  adminActions: {flexDirection: 'row', gap: 8},
  editBtn: {flex: 1, borderRadius: 8, paddingVertical: 8, alignItems: 'center', backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe'},
  editBtnText: {color: '#2563eb', fontWeight: '600', fontSize: 13},
  deleteBtn: {flex: 1, borderRadius: 8, paddingVertical: 8, alignItems: 'center', backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca'},
  deleteBtnText: {color: '#dc2626', fontWeight: '600', fontSize: 13},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8'},
  // Modal
  modalContainer: {flex: 1, backgroundColor: '#f0f4f8'},
  modalHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f4c75', padding: 16, paddingTop: 52},
  modalTitle: {fontSize: 18, fontWeight: '700', color: '#fff'},
  modalClose: {fontSize: 20, color: '#fff', paddingHorizontal: 8},
  modalBody: {flex: 1, padding: 16},
  fieldLabel: {fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 12},
  input: {backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 11, fontSize: 14, color: '#1e293b', borderWidth: 1, borderColor: '#e2e8f0'},
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  typeChip: {paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0'},
  typeChipActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  typeChipText: {fontSize: 13, color: '#475569', fontWeight: '500'},
  typeChipTextActive: {color: '#fff', fontWeight: '700'},
  row3: {flexDirection: 'row'},
  negRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12},
  toggle: {paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#e2e8f0'},
  toggleOn: {backgroundColor: '#16a34a'},
  toggleText: {fontSize: 13, fontWeight: '700', color: '#fff'},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 24},
  saveBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
});

export default ExaminationListScreen;
