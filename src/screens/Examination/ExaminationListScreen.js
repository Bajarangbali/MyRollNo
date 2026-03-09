import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, RefreshControl, TextInput, ScrollView,
  Modal, KeyboardAvoidingView, Platform,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';
import BranchSelector from '../../components/BranchSelector';

const STATUS_COLORS = {
  ACTIVE: '#16a34a', SCHEDULED: '#2563eb', COMPLETED: '#64748b',
  CANCELLED: '#dc2626', DRAFT: '#d97706', APPROVED: '#0891b2',
};
const EXAM_STATUSES = ['DRAFT', 'SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED'];
const EXAM_TYPES = ['THEORY', 'PRACTICAL', 'WRITTEN', 'ONLINE', 'MCQ'];
const EXAM_CATEGORIES = ['MIDTERM', 'FINAL', 'QUIZ', 'ASSIGNMENT', 'PROJECT'];

const EMPTY_FORM = {
  examName: '', examCode: '', examType: 'MCQ', examCategory: 'MIDTERM',
  examDate: '', startTime: '', durationMinutes: '', totalMarks: '',
  passingMarks: '', negativeMarkValue: '0', status: 'DRAFT',
  instructions: '', examRules: '',
};

const getStatusColor = s => STATUS_COLORS[s] || '#64748b';

const PickerRow = ({label, options, value, onChange}) => {
  const [open, setOpen] = useState(false);
  return (
    <View style={formStyles.field}>
      <Text style={formStyles.label}>{label}</Text>
      <TouchableOpacity style={formStyles.picker} onPress={() => setOpen(true)}>
        <Text style={formStyles.pickerText}>{value || 'Select...'}</Text>
        <Text style={formStyles.pickerArrow}>▾</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={formStyles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={formStyles.sheet}>
            <View style={formStyles.sheetHandle} />
            <Text style={formStyles.sheetTitle}>{label}</Text>
            {options.map(o => (
              <TouchableOpacity key={o} style={[formStyles.opt, value === o && formStyles.optActive]}
                onPress={() => { onChange(o); setOpen(false); }}>
                <Text style={[formStyles.optText, value === o && formStyles.optTextActive]}>{o}</Text>
                {value === o && <Text style={formStyles.optCheck}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const StatusFilterRow = ({search, onSearch, statusFilter, onStatusFilter}) => {
  const [open, setOpen] = useState(false);
  const label = statusFilter || 'All Status';
  const color = statusFilter ? getStatusColor(statusFilter) : '#64748b';
  return (
    <View style={styles.filterRow}>
      <TextInput
        style={styles.searchInput}
        placeholder="Search examinations..."
        placeholderTextColor="#94a3b8"
        value={search}
        onChangeText={onSearch}
      />
      {search ? (
        <TouchableOpacity onPress={() => onSearch('')} style={{paddingHorizontal: 6}}>
          <Text style={styles.clearBtn}>✕</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity style={[styles.statusDropdown, {borderColor: color}]} onPress={() => setOpen(true)}>
        <Text style={[styles.statusDropdownText, {color}]}>{label}</Text>
        <Text style={[styles.statusDropdownArrow, {color}]}>▾</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={formStyles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={formStyles.sheet}>
            <View style={formStyles.sheetHandle} />
            <Text style={formStyles.sheetTitle}>Filter by Status</Text>
            <TouchableOpacity style={[formStyles.opt, !statusFilter && formStyles.optActive]}
              onPress={() => { onStatusFilter(null); setOpen(false); }}>
              <Text style={[formStyles.optText, !statusFilter && formStyles.optTextActive]}>All Status</Text>
              {!statusFilter && <Text style={formStyles.optCheck}>✓</Text>}
            </TouchableOpacity>
            {EXAM_STATUSES.map(s => (
              <TouchableOpacity key={s} style={[formStyles.opt, statusFilter === s && formStyles.optActive]}
                onPress={() => { onStatusFilter(statusFilter === s ? null : s); setOpen(false); }}>
                <Text style={[formStyles.optText, statusFilter === s && formStyles.optTextActive]}>{s}</Text>
                {statusFilter === s && <Text style={formStyles.optCheck}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const ExamFormModal = ({visible, exam, orgId, branchId, userId, onClose, onSaved}) => {
  const isEdit = !!exam;
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (exam) {
      setForm({
        examName: exam.examName || exam.examinationName || '',
        examCode: exam.examCode || '',
        examType: exam.examType || 'MCQ',
        examCategory: exam.examCategory || 'MIDTERM',
        examDate: exam.examDate || exam.startDate || '',
        startTime: exam.startTime || '',
        durationMinutes: String(exam.durationMinutes || ''),
        totalMarks: String(exam.totalMarks || ''),
        passingMarks: String(exam.passingMarks || ''),
        negativeMarkValue: String(exam.negativeMarkValue || '0'),
        status: exam.status || 'DRAFT',
        instructions: exam.instructions || '',
        examRules: exam.examRules || '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [exam, visible]);

  const f = k => v => setForm(p => ({...p, [k]: v}));

  const validate = () => {
    if (!form.examName.trim()) return 'Exam name is required';
    if (!form.examCode.trim()) return 'Exam code is required';
    if (!form.examDate.trim()) return 'Exam date is required (YYYY-MM-DD)';
    if (!form.durationMinutes || isNaN(Number(form.durationMinutes))) return 'Valid duration is required';
    if (!form.totalMarks || isNaN(Number(form.totalMarks))) return 'Valid total marks is required';
    if (!form.passingMarks || isNaN(Number(form.passingMarks))) return 'Valid passing marks is required';
    return null;
  };

  const save = async () => {
    const err = validate();
    if (err) return Alert.alert('Validation', err);
    setSaving(true);
    try {
      const payload = {
        ...form,
        durationMinutes: Number(form.durationMinutes),
        totalMarks: Number(form.totalMarks),
        passingMarks: Number(form.passingMarks),
        negativeMarkValue: Number(form.negativeMarkValue) || 0,
        organizationId: orgId,
        branchId,
        createdBy: userId,
      };
      if (isEdit) {
        await examinationService.updateExamination(exam.examinationId || exam.id, payload);
      } else {
        await examinationService.createExamination(payload);
      }
      onSaved();
      onClose();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{flex: 1}}>
        <View style={formStyles.container}>
          <View style={formStyles.header}>
            <Text style={formStyles.headerTitle}>{isEdit ? 'Edit Examination' : 'Create Examination'}</Text>
            <TouchableOpacity onPress={onClose}><Text style={formStyles.closeBtn}>✕</Text></TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={formStyles.body}>
            <View style={formStyles.field}>
              <Text style={formStyles.label}>Exam Name *</Text>
              <TextInput style={formStyles.input} value={form.examName} onChangeText={f('examName')} placeholder="e.g. Mathematics Final Exam" placeholderTextColor="#94a3b8" />
            </View>
            <View style={formStyles.field}>
              <Text style={formStyles.label}>Exam Code *</Text>
              <TextInput style={formStyles.input} value={form.examCode} onChangeText={f('examCode')} placeholder="e.g. MATH-2025-F1" placeholderTextColor="#94a3b8" autoCapitalize="characters" />
            </View>
            <View style={formStyles.row}>
              <View style={{flex: 1}}>
                <PickerRow label="Exam Type *" options={EXAM_TYPES} value={form.examType} onChange={f('examType')} />
              </View>
              <View style={{width: 12}} />
              <View style={{flex: 1}}>
                <PickerRow label="Category *" options={EXAM_CATEGORIES} value={form.examCategory} onChange={f('examCategory')} />
              </View>
            </View>
            <View style={formStyles.field}>
              <Text style={formStyles.label}>Exam Date * (YYYY-MM-DD)</Text>
              <TextInput style={formStyles.input} value={form.examDate} onChangeText={f('examDate')} placeholder="2025-06-15" placeholderTextColor="#94a3b8" keyboardType="default" />
            </View>
            <View style={formStyles.row}>
              <View style={{flex: 1}}>
                <View style={formStyles.field}>
                  <Text style={formStyles.label}>Start Time (HH:MM)</Text>
                  <TextInput style={formStyles.input} value={form.startTime} onChangeText={f('startTime')} placeholder="10:00" placeholderTextColor="#94a3b8" />
                </View>
              </View>
              <View style={{width: 12}} />
              <View style={{flex: 1}}>
                <View style={formStyles.field}>
                  <Text style={formStyles.label}>Duration (mins) *</Text>
                  <TextInput style={formStyles.input} value={form.durationMinutes} onChangeText={f('durationMinutes')} placeholder="90" placeholderTextColor="#94a3b8" keyboardType="number-pad" />
                </View>
              </View>
            </View>
            <View style={formStyles.row}>
              <View style={{flex: 1}}>
                <View style={formStyles.field}>
                  <Text style={formStyles.label}>Total Marks *</Text>
                  <TextInput style={formStyles.input} value={form.totalMarks} onChangeText={f('totalMarks')} placeholder="100" placeholderTextColor="#94a3b8" keyboardType="number-pad" />
                </View>
              </View>
              <View style={{width: 12}} />
              <View style={{flex: 1}}>
                <View style={formStyles.field}>
                  <Text style={formStyles.label}>Passing Marks *</Text>
                  <TextInput style={formStyles.input} value={form.passingMarks} onChangeText={f('passingMarks')} placeholder="40" placeholderTextColor="#94a3b8" keyboardType="number-pad" />
                </View>
              </View>
            </View>
            <View style={formStyles.field}>
              <Text style={formStyles.label}>Negative Mark Value</Text>
              <TextInput style={formStyles.input} value={form.negativeMarkValue} onChangeText={f('negativeMarkValue')} placeholder="0" placeholderTextColor="#94a3b8" keyboardType="decimal-pad" />
            </View>
            <PickerRow label="Status" options={EXAM_STATUSES} value={form.status} onChange={f('status')} />
            <View style={formStyles.field}>
              <Text style={formStyles.label}>Instructions</Text>
              <TextInput style={[formStyles.input, formStyles.textarea]} value={form.instructions} onChangeText={f('instructions')} placeholder="Exam instructions for students..." placeholderTextColor="#94a3b8" multiline numberOfLines={3} textAlignVertical="top" />
            </View>
            <View style={formStyles.field}>
              <Text style={formStyles.label}>Exam Rules</Text>
              <TextInput style={[formStyles.input, formStyles.textarea]} value={form.examRules} onChangeText={f('examRules')} placeholder="Rules and regulations..." placeholderTextColor="#94a3b8" multiline numberOfLines={3} textAlignVertical="top" />
            </View>
          </ScrollView>
          <View style={formStyles.footer}>
            <TouchableOpacity style={formStyles.cancelBtn} onPress={onClose}>
              <Text style={formStyles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={formStyles.saveBtn} onPress={save} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={formStyles.saveBtnText}>{isEdit ? 'Update' : 'Create'} Exam</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const ExaminationListScreen = ({navigation}) => {
  const {orgId, branchId: authBranchId, primaryRole, userId} = useAuth();
  const isOrgAdmin = primaryRole === 'ORG_ADMIN';
  const isStudent = primaryRole === 'STUDENT';
  const canManage = !isStudent;

  const [selectedBranchId, setSelectedBranchId] = useState(authBranchId || null);
  const [noBranches, setNoBranches] = useState(false);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(null);

  // Form modal
  const [formVisible, setFormVisible] = useState(false);
  const [editingExam, setEditingExam] = useState(null);

  // Action loading
  const [actionLoading, setActionLoading] = useState(null);

  const effectiveBranchId = selectedBranchId || authBranchId;

  useEffect(() => {
    if (orgId && effectiveBranchId) load();
    else if (!isOrgAdmin) load();
    else { setExams([]); setLoading(false); }
  }, [selectedBranchId, orgId]);

  const load = async (isRefresh = false) => {
    if (!orgId || !effectiveBranchId) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await examinationService.getExaminationsByOrganization(orgId, effectiveBranchId);
      setExams(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleDelete = exam => {
    const examId = exam.examinationId || exam.id;
    Alert.alert('Delete Exam', `Delete "${exam.examName || exam.examinationName}"? This cannot be undone.`, [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        setActionLoading(examId);
        try {
          await examinationService.deleteExamination(examId);
          load();
        } catch (e) {
          Alert.alert('Error', e.message);
        } finally {
          setActionLoading(null);
        }
      }},
    ]);
  };

  const handleStatusUpdate = (exam, status) => {
    const examId = exam.examinationId || exam.id;
    Alert.alert('Update Status', `Set exam status to "${status}"?`, [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Confirm', onPress: async () => {
        setActionLoading(examId);
        try {
          await examinationService.updateExaminationStatus(examId, status);
          load();
        } catch (e) {
          Alert.alert('Error', e.message);
        } finally {
          setActionLoading(null);
        }
      }},
    ]);
  };

  const filtered = exams.filter(e => {
    const name = (e.examName || e.examinationName || e.title || '').toLowerCase();
    return (!search || name.includes(search.toLowerCase())) &&
           (!statusFilter || e.status === statusFilter);
  });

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

      {/* Sub-navigation */}
      <View style={styles.subNav}>
        <TouchableOpacity style={styles.subNavItem} onPress={() => navigation.navigate('Registrations')}>
          <Text style={styles.subNavIcon}>📋</Text>
          <Text style={styles.subNavText}>{isStudent ? 'My\nRegistrations' : 'Registrations'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.subNavItem} onPress={() => navigation.navigate('Results')}>
          <Text style={styles.subNavIcon}>📊</Text>
          <Text style={styles.subNavText}>{isStudent ? 'My\nResults' : 'Results'}</Text>
        </TouchableOpacity>
        {canManage && (
          <TouchableOpacity style={styles.subNavItem} onPress={() => navigation.navigate('QuestionPaper')}>
            <Text style={styles.subNavIcon}>📄</Text>
            <Text style={styles.subNavText}>Question{'\n'}Papers</Text>
          </TouchableOpacity>
        )}
        {canManage && (
          <TouchableOpacity style={styles.subNavItem} onPress={() => navigation.navigate('QuestionBank')}>
            <Text style={styles.subNavIcon}>🗃️</Text>
            <Text style={styles.subNavText}>Question{'\n'}Bank</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search + Status filter row */}
      <StatusFilterRow
        search={search}
        onSearch={setSearch}
        statusFilter={statusFilter}
        onStatusFilter={setStatusFilter}
      />

      <FlatList
        data={filtered}
        keyExtractor={(item, i) => String(item.examinationId || item.id || i)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
        renderItem={({item}) => {
          const sc = getStatusColor(item.status);
          const examName = item.examName || item.examinationName || item.title || 'Examination';
          const examId = item.examinationId || item.id;
          const busy = actionLoading === examId;
          const isDraft = item.status === 'DRAFT';
          const isScheduled = item.status === 'SCHEDULED';
          const isActive = item.status === 'ACTIVE';
          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.examIconWrap}>
                  <Text style={styles.examIcon}>📝</Text>
                </View>
                <View style={styles.examInfo}>
                  <Text style={styles.examTitle} numberOfLines={2}>{examName}</Text>
                  {item.examCode ? <Text style={styles.examCode}>{item.examCode}</Text> : null}
                  {item.examType ? <Text style={styles.examType}>{item.examType}</Text> : null}
                </View>
                <View style={[styles.statusBadge, {backgroundColor: sc + '20'}]}>
                  <Text style={[styles.statusText, {color: sc}]}>{item.status || '—'}</Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                {item.examCategory ? <Text style={styles.meta}>🏷 {item.examCategory}</Text> : null}
                {item.totalMarks != null && <Text style={styles.meta}>🏆 {item.totalMarks} marks</Text>}
                {item.passingMarks != null && <Text style={styles.meta}>✅ Pass: {item.passingMarks}</Text>}
                {item.durationMinutes != null && <Text style={styles.meta}>⏱ {item.durationMinutes} mins</Text>}
                {(item.examDate || item.startDate) && <Text style={styles.meta}>📅 {item.examDate || item.startDate}</Text>}
              </View>

              {item.instructions ? <Text style={styles.instructions} numberOfLines={2}>{item.instructions}</Text> : null}

              {busy ? (
                <View style={styles.actionsRow}><ActivityIndicator color="#0f4c75" /></View>
              ) : (
                <View style={styles.actionsRow}>
                  {/* Student: Take Exam */}
                  {isStudent && isActive && (
                    <TouchableOpacity
                      style={styles.takeBtn}
                      onPress={() => navigation.navigate('ExamSession', {
                        examId, examTitle: examName,
                        duration: item.durationMinutes, totalMarks: item.totalMarks,
                      })}>
                      <Text style={styles.takeBtnText}>▶ Take Exam</Text>
                    </TouchableOpacity>
                  )}

                  {/* Admin actions */}
                  {canManage && (
                    <>
                      <TouchableOpacity style={styles.editBtn}
                        onPress={() => { setEditingExam(item); setFormVisible(true); }}>
                        <Text style={styles.editBtnText}>✏ Edit</Text>
                      </TouchableOpacity>

                      {isDraft && (
                        <TouchableOpacity style={styles.scheduleBtn}
                          onPress={() => handleStatusUpdate(item, 'SCHEDULED')}>
                          <Text style={styles.scheduleBtnText}>📅 Schedule</Text>
                        </TouchableOpacity>
                      )}
                      {isScheduled && (
                        <TouchableOpacity style={styles.activateBtn}
                          onPress={() => handleStatusUpdate(item, 'ACTIVE')}>
                          <Text style={styles.activateBtnText}>▶ Activate</Text>
                        </TouchableOpacity>
                      )}
                      {isActive && (
                        <TouchableOpacity style={styles.completeBtn}
                          onPress={() => handleStatusUpdate(item, 'COMPLETED')}>
                          <Text style={styles.completeBtnText}>✓ Complete</Text>
                        </TouchableOpacity>
                      )}
                      {isDraft && (
                        <TouchableOpacity style={styles.deleteBtn}
                          onPress={() => handleDelete(item)}>
                          <Text style={styles.deleteBtnText}>🗑</Text>
                        </TouchableOpacity>
                      )}
                    </>
                  )}
                </View>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📝</Text>
            <Text style={styles.emptyText}>
              {noBranches
                ? 'No branches created yet'
                : isOrgAdmin && !effectiveBranchId
                  ? 'Select a branch to view examinations'
                  : search || statusFilter ? 'No matching examinations' : 'No examinations found'}
            </Text>
          </View>
        }
        contentContainerStyle={{padding: 16, paddingBottom: 100}}
      />

      {/* FAB for create */}
      {canManage && effectiveBranchId && (
        <TouchableOpacity style={styles.fab}
          onPress={() => { setEditingExam(null); setFormVisible(true); }}>
          <Text style={styles.fabText}>+ Create Exam</Text>
        </TouchableOpacity>
      )}

      <ExamFormModal
        visible={formVisible}
        exam={editingExam}
        orgId={orgId}
        branchId={effectiveBranchId}
        userId={userId}
        onClose={() => { setFormVisible(false); setEditingExam(null); }}
        onSaved={() => load()}
      />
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
  filterRow: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  searchInput: {flex: 1, backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9, fontSize: 14, color: '#1e293b'},
  clearBtn: {fontSize: 14, color: '#94a3b8'},
  statusDropdown: {flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, marginLeft: 8, backgroundColor: '#f8fafc'},
  statusDropdownText: {fontSize: 12, fontWeight: '600', marginRight: 4},
  statusDropdownArrow: {fontSize: 11},
  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardTop: {flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10},
  examIconWrap: {width: 44, height: 44, borderRadius: 10, backgroundColor: '#fef9c3', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  examIcon: {fontSize: 22},
  examInfo: {flex: 1},
  examTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b'},
  examCode: {fontSize: 11, color: '#0f4c75', fontWeight: '600', marginTop: 2},
  examType: {fontSize: 11, color: '#94a3b8', marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.5},
  statusBadge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20},
  statusText: {fontSize: 11, fontWeight: '600'},
  metaRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8},
  meta: {fontSize: 12, color: '#64748b'},
  instructions: {fontSize: 13, color: '#94a3b8', marginBottom: 8},
  actionsRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6},
  takeBtn: {flex: 1, backgroundColor: '#0f4c75', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  takeBtnText: {color: '#fff', fontWeight: '700', fontSize: 13},
  editBtn: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe'},
  editBtnText: {fontSize: 12, color: '#2563eb', fontWeight: '600'},
  scheduleBtn: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#fef9c3', borderWidth: 1, borderColor: '#fde68a'},
  scheduleBtnText: {fontSize: 12, color: '#d97706', fontWeight: '600'},
  activateBtn: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#dcfce7', borderWidth: 1, borderColor: '#bbf7d0'},
  activateBtnText: {fontSize: 12, color: '#16a34a', fontWeight: '600'},
  completeBtn: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0'},
  completeBtnText: {fontSize: 12, color: '#64748b', fontWeight: '600'},
  deleteBtn: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, backgroundColor: '#fee2e2'},
  deleteBtnText: {fontSize: 14},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8', textAlign: 'center', paddingHorizontal: 24},
  fab: {position: 'absolute', bottom: 24, right: 20, backgroundColor: '#0f4c75', borderRadius: 28, paddingHorizontal: 20, paddingVertical: 14, elevation: 6, shadowColor: '#000', shadowOffset: {width: 0, height: 3}, shadowOpacity: 0.2, shadowRadius: 6},
  fabText: {color: '#fff', fontWeight: '700', fontSize: 15},
});

const formStyles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f4c75', paddingHorizontal: 16, paddingVertical: 14, paddingTop: Platform.OS === 'ios' ? 52 : 14},
  headerTitle: {color: '#fff', fontSize: 16, fontWeight: '700'},
  closeBtn: {color: '#fff', fontSize: 22, fontWeight: '300'},
  body: {padding: 16, paddingBottom: 40},
  row: {flexDirection: 'row'},
  field: {marginBottom: 14},
  label: {fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6},
  input: {borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#1e293b', backgroundColor: '#fff'},
  textarea: {height: 80, textAlignVertical: 'top'},
  picker: {flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff'},
  pickerText: {flex: 1, fontSize: 14, color: '#1e293b'},
  pickerArrow: {fontSize: 12, color: '#64748b'},
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 24},
  sheetHandle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  sheetTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  opt: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f8fafc'},
  optActive: {backgroundColor: '#f0f9ff'},
  optText: {flex: 1, fontSize: 14, color: '#1e293b'},
  optTextActive: {color: '#0f4c75', fontWeight: '700'},
  optCheck: {fontSize: 16, color: '#0f4c75'},
  footer: {flexDirection: 'row', padding: 16, gap: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0'},
  cancelBtn: {flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingVertical: 13, alignItems: 'center'},
  cancelBtnText: {fontSize: 14, color: '#64748b', fontWeight: '600'},
  saveBtn: {flex: 2, backgroundColor: '#0f4c75', borderRadius: 10, paddingVertical: 13, alignItems: 'center'},
  saveBtnText: {fontSize: 14, color: '#fff', fontWeight: '700'},
});

export default ExaminationListScreen;
