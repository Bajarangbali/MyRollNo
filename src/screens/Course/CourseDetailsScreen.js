import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
} from 'react-native';
import {courseService} from '../../services/courseService';
import {useAuth} from '../../context/AuthContext';

const SUBJECT_STATUSES = ['ACTIVE', 'INACTIVE'];

const ChipSelector = ({options, value, onChange}) => (
  <View style={styles.chipRow}>
    {options.map(opt => (
      <TouchableOpacity
        key={opt}
        style={[styles.chip, value === opt && styles.chipActive]}
        onPress={() => onChange(opt)}>
        <Text style={[styles.chipText, value === opt && styles.chipTextActive]}>{opt}</Text>
      </TouchableOpacity>
    ))}
  </View>
);

const EMPTY_SUBJECT_FORM = {subjectName: '', description: '', language: 'English', status: 'ACTIVE'};

const CourseDetailsScreen = ({route, navigation}) => {
  const {courseId, courseData} = route.params || {};
  const {primaryRole} = useAuth();
  const canEdit = ['ORG_ADMIN', 'BRANCH_MANAGER'].includes(primaryRole);

  const [course, setCourse] = useState(courseData || null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(!courseData);
  const [subjectsLoading, setSubjectsLoading] = useState(true);

  // Subject modal state
  const [subjectModal, setSubjectModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [subjectForm, setSubjectForm] = useState(EMPTY_SUBJECT_FORM);
  const [subjectSaving, setSubjectSaving] = useState(false);

  useEffect(() => {
    if (!courseData && courseId) loadCourse();
    if (courseId) loadSubjects();
  }, [courseId]);

  const loadCourse = async () => {
    try {
      const data = await courseService.getCourseById(courseId);
      setCourse(data);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const loadSubjects = async () => {
    try {
      const data = await courseService.getCourseSubjects(courseId);
      setSubjects(Array.isArray(data) ? data : []);
    } catch {
      setSubjects([]);
    } finally {
      setSubjectsLoading(false);
    }
  };

  const openAddSubject = () => {
    setEditingSubject(null);
    setSubjectForm(EMPTY_SUBJECT_FORM);
    setSubjectModal(true);
  };

  const openEditSubject = subject => {
    setEditingSubject(subject);
    setSubjectForm({
      subjectName: subject.subjectName || subject.name || subject.title || '',
      description: subject.description || '',
      language: subject.language || 'English',
      status: subject.status || 'ACTIVE',
    });
    setSubjectModal(true);
  };

  const handleSaveSubject = async () => {
    if (!subjectForm.subjectName.trim()) {
      Alert.alert('Validation', 'Subject name is required.');
      return;
    }
    setSubjectSaving(true);
    try {
      const data = {
        subjectName: subjectForm.subjectName.trim(),
        description: subjectForm.description.trim(),
        language: subjectForm.language.trim() || 'English',
        status: subjectForm.status,
      };
      if (editingSubject) {
        const subjectId = editingSubject.courseSubjectId || editingSubject.subjectId || editingSubject.id;
        await courseService.updateCourseSubject(courseId, subjectId, data);
      } else {
        await courseService.createCourseSubject(courseId, data);
      }
      setSubjectModal(false);
      loadSubjects();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save subject.');
    } finally {
      setSubjectSaving(false);
    }
  };

  const handleDeleteSubject = subject => {
    const subjectId = subject.courseSubjectId || subject.subjectId || subject.id;
    const name = subject.subjectName || subject.name || subject.title || 'this subject';
    Alert.alert(
      'Delete Subject',
      `Are you sure you want to delete "${name}"?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await courseService.deleteCourseSubject(courseId, subjectId);
              loadSubjects();
            } catch (e) {
              Alert.alert('Error', e.message || 'Failed to delete subject.');
            }
          },
        },
      ],
    );
  };

  const handleDeleteCourse = () => {
    const name = course?.courseName || course?.name || 'this course';
    Alert.alert(
      'Delete Course',
      `Are you sure you want to delete "${name}"? This action cannot be undone.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await courseService.deleteCourse(courseId);
              navigation.goBack();
            } catch (e) {
              Alert.alert('Error', e.message || 'Failed to delete course.');
            }
          },
        },
      ],
    );
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;
  if (!course) return <View style={styles.center}><Text style={styles.empty}>Course not found</Text></View>;

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Course Header */}
        <View style={styles.courseHeader}>
          <View style={styles.courseHeaderTop}>
            <View style={{flex: 1}}>
              <Text style={styles.courseName}>{course.courseName || course.name}</Text>
              {(course.courseCode || course.courseLevel) && (
                <Text style={styles.courseCode}>{course.courseCode || course.courseLevel}</Text>
              )}
              {course.category && <Text style={styles.courseCode}>{course.category}</Text>}
            </View>
            {canEdit && (
              <TouchableOpacity
                style={styles.editBtn}
                onPress={() =>
                  navigation.navigate('CourseForm', {
                    courseId,
                    courseData: course,
                    branchId: course.branchId,
                    onSaved: () => loadCourse(),
                  })
                }>
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Delete Course */}
        {canEdit && (
          <TouchableOpacity style={styles.deleteCourseBtn} onPress={handleDeleteCourse}>
            <Text style={styles.deleteCourseBtnText}>Delete Course</Text>
          </TouchableOpacity>
        )}

        {/* Course Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Course Details</Text>
          <InfoRow label="Fees" value={course.courseFee !== undefined ? `\u20B9${course.courseFee}` : course.fees !== undefined ? `\u20B9${course.fees}` : null} />
          <InfoRow label="Level" value={course.courseLevel || course.level} />
          <InfoRow label="Category" value={course.category} />
          <InfoRow label="Difficulty" value={course.difficultyLevel} />
          <InfoRow label="Language" value={course.courseLanguage} />
          <InfoRow label="Format" value={course.format} />
          <InfoRow label="Start Date" value={course.startDate} />
          <InfoRow label="End Date" value={course.endDate} />
          <InfoRow label="Students Enrolled" value={course.enrollmentCount} />
          <InfoRow label="Rating" value={course.rating ? `${course.rating} / 5` : null} />
          {course.prerequisites && (
            <View style={styles.descRow}>
              <Text style={styles.infoLabel}>Prerequisites</Text>
              <Text style={styles.description}>{course.prerequisites}</Text>
            </View>
          )}
          {course.description && (
            <View style={styles.descRow}>
              <Text style={styles.infoLabel}>Description</Text>
              <Text style={styles.description}>{course.description}</Text>
            </View>
          )}
        </View>

        {/* Subjects */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>Subjects ({subjects.length})</Text>
            {canEdit && (
              <TouchableOpacity style={styles.addBtn} onPress={openAddSubject}>
                <Text style={styles.addBtnText}>+ Add Subject</Text>
              </TouchableOpacity>
            )}
          </View>
          {subjectsLoading ? (
            <ActivityIndicator color="#0f4c75" style={{margin: 16}} />
          ) : subjects.length === 0 ? (
            <Text style={styles.noSubjects}>No subjects added yet</Text>
          ) : (
            subjects.map((subject, idx) => (
              <View
                key={subject.courseSubjectId || subject.subjectId || subject.id || idx}
                style={styles.subjectItem}>
                <TouchableOpacity
                  style={styles.subjectLeft}
                  onPress={() =>
                    navigation.navigate('CourseSubject', {
                      courseId,
                      subjectId: subject.courseSubjectId || subject.subjectId || subject.id,
                      subjectData: subject,
                    })
                  }>
                  <View style={styles.subjectNum}>
                    <Text style={styles.subjectNumText}>{idx + 1}</Text>
                  </View>
                  <View style={{flex: 1}}>
                    <Text style={styles.subjectName}>{subject.subjectName || subject.name || subject.title || `Subject ${idx + 1}`}</Text>
                    {(subject.subjectCode || subject.code) && (
                      <Text style={styles.subjectCode}>{subject.subjectCode || subject.code}</Text>
                    )}
                  </View>
                </TouchableOpacity>
                {canEdit ? (
                  <View style={styles.subjectActions}>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => openEditSubject(subject)}>
                      <Text style={styles.actionBtnEdit}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.actionBtnDelContainer]}
                      onPress={() => handleDeleteSubject(subject)}>
                      <Text style={styles.actionBtnDel}>Del</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.subjectArrow}>&rsaquo;</Text>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Subject Modal */}
      <Modal
        visible={subjectModal}
        animationType="slide"
        transparent
        onRequestClose={() => setSubjectModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalTitleRow}>
              <Text style={styles.modalTitle}>
                {editingSubject ? 'Edit Subject' : 'Add Subject'}
              </Text>
              <TouchableOpacity onPress={() => setSubjectModal(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Subject Name *</Text>
              <TextInput
                style={styles.input}
                value={subjectForm.subjectName}
                onChangeText={v => setSubjectForm(f => ({...f, subjectName: v}))}
                placeholder="Enter subject name"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={subjectForm.description}
                onChangeText={v => setSubjectForm(f => ({...f, description: v}))}
                placeholder="Enter description"
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />

              <Text style={styles.label}>Language</Text>
              <TextInput
                style={styles.input}
                value={subjectForm.language}
                onChangeText={v => setSubjectForm(f => ({...f, language: v}))}
                placeholder="e.g. English"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>Status</Text>
              <ChipSelector
                options={SUBJECT_STATUSES}
                value={subjectForm.status}
                onChange={v => setSubjectForm(f => ({...f, status: v}))}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setSubjectModal(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, subjectSaving && styles.saveBtnDisabled]}
                onPress={handleSaveSubject}
                disabled={subjectSaving}>
                {subjectSaving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>{editingSubject ? 'Update' : 'Save'}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const InfoRow = ({label, value}) => {
  if (!value && value !== 0) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  content: {padding: 16, paddingBottom: 40},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  empty: {fontSize: 16, color: '#94a3b8'},

  courseHeader: {backgroundColor: '#0f4c75', borderRadius: 14, padding: 20, marginBottom: 10},
  courseHeaderTop: {flexDirection: 'row', alignItems: 'flex-start'},
  courseName: {fontSize: 20, fontWeight: '700', color: '#fff', marginBottom: 6},
  courseCode: {fontSize: 13, color: 'rgba(255,255,255,0.7)', marginBottom: 4},
  editBtn: {backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, marginLeft: 10},
  editBtnText: {fontSize: 13, fontWeight: '700', color: '#fff'},

  deleteCourseBtn: {alignSelf: 'flex-end', marginBottom: 10, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: '#ef4444'},
  deleteCourseBtnText: {fontSize: 13, fontWeight: '600', color: '#ef4444'},

  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  cardTitleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14},
  cardTitle: {fontSize: 16, fontWeight: '700', color: '#1e293b'},
  addBtn: {backgroundColor: '#eff6ff', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8},
  addBtnText: {fontSize: 13, fontWeight: '700', color: '#0f4c75'},

  infoRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  infoLabel: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  infoValue: {fontSize: 13, color: '#1e293b', fontWeight: '500'},
  descRow: {paddingTop: 10},
  description: {fontSize: 13, color: '#64748b', lineHeight: 20, marginTop: 4},

  noSubjects: {textAlign: 'center', color: '#94a3b8', paddingVertical: 20, fontSize: 14},
  subjectItem: {flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  subjectLeft: {flexDirection: 'row', alignItems: 'center', flex: 1},
  subjectNum: {width: 28, height: 28, borderRadius: 14, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  subjectNumText: {fontSize: 12, fontWeight: '700', color: '#0f4c75'},
  subjectName: {fontSize: 14, fontWeight: '600', color: '#1e293b'},
  subjectCode: {fontSize: 12, color: '#64748b', marginTop: 2},
  subjectArrow: {fontSize: 20, color: '#94a3b8'},
  subjectActions: {flexDirection: 'row', gap: 6},
  actionBtn: {paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#eff6ff'},
  actionBtnDelContainer: {backgroundColor: '#fef2f2'},
  actionBtnEdit: {fontSize: 12, fontWeight: '700', color: '#0f4c75'},
  actionBtnDel: {fontSize: 12, fontWeight: '700', color: '#ef4444'},

  // Modal
  modalOverlay: {flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)'},
  modalSheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '85%'},
  modalHandle: {width: 40, height: 4, borderRadius: 2, backgroundColor: '#cbd5e1', alignSelf: 'center', marginTop: 10, marginBottom: 4},
  modalTitleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  modalTitle: {fontSize: 17, fontWeight: '700', color: '#1e293b'},
  modalClose: {fontSize: 18, color: '#94a3b8', fontWeight: '600'},
  modalBody: {paddingHorizontal: 20, paddingTop: 10},
  modalFooter: {flexDirection: 'row', padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: '#f1f5f9'},
  cancelBtn: {flex: 1, paddingVertical: 13, borderRadius: 10, borderWidth: 1, borderColor: '#cbd5e1', alignItems: 'center'},
  cancelBtnText: {fontSize: 15, color: '#64748b', fontWeight: '600'},
  saveBtn: {flex: 1, paddingVertical: 13, borderRadius: 10, backgroundColor: '#0f4c75', alignItems: 'center'},
  saveBtnDisabled: {opacity: 0.7},
  saveBtnText: {fontSize: 15, color: '#fff', fontWeight: '700'},

  // Form inside modal
  label: {fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 12},
  input: {borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, fontSize: 14, color: '#1e293b', backgroundColor: '#f8fafc'},
  multiline: {minHeight: 80, textAlignVertical: 'top'},
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4},
  chip: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#e2e8f0'},
  chipActive: {backgroundColor: '#0f4c75'},
  chipText: {fontSize: 13, color: '#475569', fontWeight: '500'},
  chipTextActive: {color: '#fff', fontWeight: '700'},
});

export default CourseDetailsScreen;
