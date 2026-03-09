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
const getLectureType = videoUrl => {
  if (!videoUrl) return null;
  if (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be')) return 'youtube';
  if (videoUrl.startsWith('<iframe')) return 'embed';
  if (videoUrl.startsWith('http')) return 'video';
  if (/\.(mp4|mov|webm|mkv|avi)$/i.test(videoUrl)) return 'file';
  return null;
};

const lectureTypeIcon = type => ({youtube: '▶️', embed: '🎞️', video: '🎥', file: '📹'}[type] || '📄');
const lectureTypeLabel = type => ({youtube: 'YouTube', embed: 'Embedded', video: 'Video', file: 'Video File'}[type] || '');

const DAYS_OF_WEEK = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const REPETITION_PATTERNS = ['NONE', 'DAILY', 'WEEKLY', 'BI_WEEKLY', 'MONTHLY'];

const ChipSelector = ({options, value, onChange, small}) => (
  <View style={[styles.chipRow, small && styles.chipRowSmall]}>
    {options.map(opt => (
      <TouchableOpacity
        key={opt}
        style={[styles.chip, small && styles.chipSmall, value === opt && styles.chipActive]}
        onPress={() => onChange(opt)}>
        <Text style={[styles.chipText, small && styles.chipTextSmall, value === opt && styles.chipTextActive]}>
          {small ? opt.substring(0, 3) : opt}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
);

const EMPTY_LECTURE_FORM = {lectureName: '', videoUrl: '', duration: '', language: 'English', description: ''};
const EMPTY_SCHEDULE_FORM = {dayOfWeek: 'MONDAY', startTime: '', endTime: '', room: '', repetitionPattern: 'NONE'};

const CourseSubjectScreen = ({route, navigation}) => {
  const {courseId, subjectId, subjectData} = route.params || {};
  const {primaryRole} = useAuth();
  const canEdit = ['ORG_ADMIN', 'BRANCH_MANAGER'].includes(primaryRole);
  const canManageLecture = canEdit || primaryRole === 'TEACHER';

  const [subject, setSubject] = useState(subjectData || null);
  const [lectures, setLectures] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(!subjectData);
  const [lecturesLoading, setLecturesLoading] = useState(true);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('lectures');

  // Lecture modal
  const [lectureModal, setLectureModal] = useState(false);
  const [editingLecture, setEditingLecture] = useState(null);
  const [lectureForm, setLectureForm] = useState(EMPTY_LECTURE_FORM);
  const [lectureSaving, setLectureSaving] = useState(false);

  // Schedule modal
  const [scheduleModal, setScheduleModal] = useState(false);
  const [scheduleForm, setScheduleForm] = useState(EMPTY_SCHEDULE_FORM);
  const [scheduleSaving, setScheduleSaving] = useState(false);

  useEffect(() => {
    if (!subjectData) loadSubject();
    loadLectures();
    loadSchedules();
  }, []);

  const loadSubject = async () => {
    try {
      const data = await courseService.getCourseSubjectById(courseId, subjectId);
      setSubject(data);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const loadLectures = async () => {
    try {
      const data = await courseService.getCourseLectures(courseId, subjectId);
      setLectures(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Lectures Error', e.message);
      setLectures([]);
    } finally {
      setLecturesLoading(false);
    }
  };

  const loadSchedules = async () => {
    try {
      const data = await courseService.getCourseSchedules(courseId, subjectId);
      setSchedules(Array.isArray(data) ? data : []);
    } catch (e) {
      setSchedules([]);
    } finally {
      setSchedulesLoading(false);
    }
  };

  // ─── Lecture CRUD ───────────────────────────────────────────────────────────

  const openAddLecture = () => {
    setEditingLecture(null);
    setLectureForm(EMPTY_LECTURE_FORM);
    setLectureModal(true);
  };

  const openEditLecture = lec => {
    setEditingLecture(lec);
    setLectureForm({
      lectureName: lec.lectureName || lec.title || '',
      videoUrl: lec.videoUrl || '',
      duration: lec.duration !== undefined ? String(lec.duration) : '',
      language: lec.language || 'English',
      description: lec.description || '',
    });
    setLectureModal(true);
  };

  const handleSaveLecture = async () => {
    if (!lectureForm.lectureName.trim()) {
      Alert.alert('Validation', 'Lecture name is required.');
      return;
    }
    setLectureSaving(true);
    try {
      const data = {
        lectureName: lectureForm.lectureName.trim(),
        videoUrl: lectureForm.videoUrl.trim() || null,
        duration: lectureForm.duration ? parseFloat(lectureForm.duration) : null,
        language: lectureForm.language.trim() || 'English',
        description: lectureForm.description.trim(),
      };
      if (editingLecture) {
        const lectureId = editingLecture.courseLectureId || editingLecture.lectureId || editingLecture.id;
        await courseService.updateLecture(courseId, subjectId, lectureId, data);
      } else {
        await courseService.createLecture(courseId, subjectId, data);
      }
      setLectureModal(false);
      loadLectures();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save lecture.');
    } finally {
      setLectureSaving(false);
    }
  };

  const handleDeleteLecture = lec => {
    const lectureId = lec.courseLectureId || lec.lectureId || lec.id;
    const name = lec.lectureName || lec.title || 'this lecture';
    Alert.alert(
      'Delete Lecture',
      `Are you sure you want to delete "${name}"?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await courseService.deleteLecture(courseId, subjectId, lectureId);
              loadLectures();
            } catch (e) {
              Alert.alert('Error', e.message || 'Failed to delete lecture.');
            }
          },
        },
      ],
    );
  };

  // ─── Schedule CRUD ──────────────────────────────────────────────────────────

  const openAddSchedule = () => {
    setScheduleForm(EMPTY_SCHEDULE_FORM);
    setScheduleModal(true);
  };

  const handleSaveSchedule = async () => {
    if (!scheduleForm.startTime.trim() || !scheduleForm.endTime.trim()) {
      Alert.alert('Validation', 'Start time and end time are required.');
      return;
    }
    setScheduleSaving(true);
    try {
      const data = {
        dayOfWeek: scheduleForm.dayOfWeek,
        startTime: scheduleForm.startTime.trim(),
        endTime: scheduleForm.endTime.trim(),
        room: scheduleForm.room.trim() || null,
        repetitionPattern: scheduleForm.repetitionPattern,
      };
      await courseService.createSchedule(courseId, subjectId, data);
      setScheduleModal(false);
      loadSchedules();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save schedule.');
    } finally {
      setScheduleSaving(false);
    }
  };

  const handleDeleteSchedule = sched => {
    const scheduleId = sched.scheduleId || sched.courseScheduleId || sched.id;
    Alert.alert(
      'Delete Schedule',
      `Delete the ${sched.dayOfWeek} schedule (${sched.startTime} - ${sched.endTime})?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await courseService.deleteSchedule(courseId, subjectId, scheduleId);
              loadSchedules();
            } catch (e) {
              Alert.alert('Error', e.message || 'Failed to delete schedule.');
            }
          },
        },
      ],
    );
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Subject Header */}
        <View style={styles.header}>
          <Text style={styles.subjectName}>{subject?.subjectName || subject?.name || subject?.title || 'Subject'}</Text>
          {(subject?.subjectCode || subject?.code) && <Text style={styles.subjectCode}>Code: {subject.subjectCode || subject.code}</Text>}
          {subject?.credits && <Text style={styles.subjectMeta}>Credits: {subject.credits}</Text>}
          {subject?.language && <Text style={styles.subjectMeta}>Language: {subject.language}</Text>}
        </View>

        {subject?.description && (
          <View style={styles.card}>
            <Text style={styles.description}>{subject.description}</Text>
          </View>
        )}

        {/* Section Tabs */}
        <View style={styles.sectionTabs}>
          <TouchableOpacity
            style={[styles.sectionTab, activeSection === 'lectures' && styles.sectionTabActive]}
            onPress={() => setActiveSection('lectures')}>
            <Text style={[styles.sectionTabText, activeSection === 'lectures' && styles.sectionTabTextActive]}>
              Lectures ({lectures.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.sectionTab, activeSection === 'schedules' && styles.sectionTabActive]}
            onPress={() => setActiveSection('schedules')}>
            <Text style={[styles.sectionTabText, activeSection === 'schedules' && styles.sectionTabTextActive]}>
              Schedules ({schedules.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Lectures */}
        {activeSection === 'lectures' && (
          <View style={styles.card}>
            {canManageLecture && (
              <TouchableOpacity style={styles.addRowBtn} onPress={openAddLecture}>
                <Text style={styles.addRowBtnText}>+ Add Lecture</Text>
              </TouchableOpacity>
            )}
            {lecturesLoading ? (
              <ActivityIndicator color="#0f4c75" style={{margin: 16}} />
            ) : lectures.length === 0 ? (
              <Text style={styles.emptySection}>No lectures added yet</Text>
            ) : (
              lectures.map((lec, idx) => {
                const vType = getLectureType(lec.videoUrl);
                const handlePlay = () => {
                  if (vType) {
                    navigation.navigate('LecturePlayer', {
                      title: lec.title || lec.lectureName || `Lecture ${idx + 1}`,
                      videoUrl: lec.videoUrl,
                    });
                  } else {
                    Alert.alert('Info', 'No playable video link available for this lecture.');
                  }
                };
                return (
                  <View key={lec.courseLectureId || lec.lectureId || lec.id || idx} style={styles.listItem}>
                    <TouchableOpacity
                      style={styles.listItemMain}
                      onPress={vType ? handlePlay : undefined}
                      activeOpacity={vType ? 0.7 : 1}>
                      <View style={styles.listItemNum}>
                        <Text style={styles.listItemNumText}>{idx + 1}</Text>
                      </View>
                      <View style={styles.listItemInfo}>
                        <Text style={styles.listItemTitle}>{lec.title || lec.lectureName || `Lecture ${idx + 1}`}</Text>
                        <View style={styles.lectureMetaRow}>
                          {lec.duration > 0 && <Text style={styles.listItemMeta}>{lec.duration} mins</Text>}
                          {lec.language && <Text style={styles.listItemMeta}>{lec.language}</Text>}
                          {vType && <Text style={styles.listItemMeta}>{lectureTypeLabel(vType)}</Text>}
                        </View>
                      </View>
                      {vType && <Text style={styles.videoIcon}>{lectureTypeIcon(vType)}</Text>}
                    </TouchableOpacity>
                    {canManageLecture && (
                      <View style={styles.rowActions}>
                        <TouchableOpacity
                          style={styles.actionBtn}
                          onPress={() => openEditLecture(lec)}>
                          <Text style={styles.actionBtnEdit}>Edit</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionBtn, styles.actionBtnDelContainer]}
                          onPress={() => handleDeleteLecture(lec)}>
                          <Text style={styles.actionBtnDel}>Del</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        {/* Schedules */}
        {activeSection === 'schedules' && (
          <View style={styles.card}>
            {canManageLecture && (
              <TouchableOpacity style={styles.addRowBtn} onPress={openAddSchedule}>
                <Text style={styles.addRowBtnText}>+ Add Schedule</Text>
              </TouchableOpacity>
            )}
            {schedulesLoading ? (
              <ActivityIndicator color="#0f4c75" style={{margin: 16}} />
            ) : schedules.length === 0 ? (
              <Text style={styles.emptySection}>No schedules added yet</Text>
            ) : (
              schedules.map((sched, idx) => (
                <View key={sched.scheduleId || sched.id || idx} style={styles.scheduleItem}>
                  <View style={styles.scheduleDay}>
                    <Text style={styles.scheduleDayText}>{sched.dayOfWeek?.substring(0, 3) || 'Day'}</Text>
                  </View>
                  <View style={styles.scheduleInfo}>
                    <Text style={styles.scheduleTime}>{sched.startTime} – {sched.endTime}</Text>
                    {sched.room && <Text style={styles.scheduleRoom}>{sched.room}</Text>}
                    {sched.teacher && <Text style={styles.scheduleTeacher}>{sched.teacher}</Text>}
                    {sched.repetitionPattern && sched.repetitionPattern !== 'NONE' && (
                      <Text style={styles.scheduleRoom}>{sched.repetitionPattern}</Text>
                    )}
                  </View>
                  {canManageLecture && (
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.actionBtnDelContainer]}
                      onPress={() => handleDeleteSchedule(sched)}>
                      <Text style={styles.actionBtnDel}>Del</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Lecture Modal */}
      <Modal
        visible={lectureModal}
        animationType="slide"
        transparent
        onRequestClose={() => setLectureModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalTitleRow}>
              <Text style={styles.modalTitle}>{editingLecture ? 'Edit Lecture' : 'Add Lecture'}</Text>
              <TouchableOpacity onPress={() => setLectureModal(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Lecture Name *</Text>
              <TextInput
                style={styles.input}
                value={lectureForm.lectureName}
                onChangeText={v => setLectureForm(f => ({...f, lectureName: v}))}
                placeholder="Enter lecture name"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>Video URL</Text>
              <TextInput
                style={styles.input}
                value={lectureForm.videoUrl}
                onChangeText={v => setLectureForm(f => ({...f, videoUrl: v}))}
                placeholder="YouTube URL or video URL"
                placeholderTextColor="#94a3b8"
                autoCapitalize="none"
              />

              <Text style={styles.label}>Duration (minutes)</Text>
              <TextInput
                style={styles.input}
                value={lectureForm.duration}
                onChangeText={v => setLectureForm(f => ({...f, duration: v}))}
                placeholder="Duration in minutes"
                placeholderTextColor="#94a3b8"
                keyboardType="numeric"
              />

              <Text style={styles.label}>Language</Text>
              <TextInput
                style={styles.input}
                value={lectureForm.language}
                onChangeText={v => setLectureForm(f => ({...f, language: v}))}
                placeholder="e.g. English"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={lectureForm.description}
                onChangeText={v => setLectureForm(f => ({...f, description: v}))}
                placeholder="Enter description"
                placeholderTextColor="#94a3b8"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setLectureModal(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, lectureSaving && styles.saveBtnDisabled]}
                onPress={handleSaveLecture}
                disabled={lectureSaving}>
                {lectureSaving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>{editingLecture ? 'Update' : 'Save'}</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Schedule Modal */}
      <Modal
        visible={scheduleModal}
        animationType="slide"
        transparent
        onRequestClose={() => setScheduleModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalTitleRow}>
              <Text style={styles.modalTitle}>Add Schedule</Text>
              <TouchableOpacity onPress={() => setScheduleModal(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
              <Text style={styles.label}>Day of Week</Text>
              <ChipSelector
                options={DAYS_OF_WEEK}
                value={scheduleForm.dayOfWeek}
                onChange={v => setScheduleForm(f => ({...f, dayOfWeek: v}))}
                small
              />

              <Text style={styles.label}>Start Time</Text>
              <TextInput
                style={styles.input}
                value={scheduleForm.startTime}
                onChangeText={v => setScheduleForm(f => ({...f, startTime: v}))}
                placeholder="HH:MM e.g. 09:00"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>End Time</Text>
              <TextInput
                style={styles.input}
                value={scheduleForm.endTime}
                onChangeText={v => setScheduleForm(f => ({...f, endTime: v}))}
                placeholder="HH:MM e.g. 10:00"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>Room / Location</Text>
              <TextInput
                style={styles.input}
                value={scheduleForm.room}
                onChangeText={v => setScheduleForm(f => ({...f, room: v}))}
                placeholder="Room or location"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.label}>Repetition Pattern</Text>
              <ChipSelector
                options={REPETITION_PATTERNS}
                value={scheduleForm.repetitionPattern}
                onChange={v => setScheduleForm(f => ({...f, repetitionPattern: v}))}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setScheduleModal(false)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, scheduleSaving && styles.saveBtnDisabled]}
                onPress={handleSaveSchedule}
                disabled={scheduleSaving}>
                {scheduleSaving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.saveBtnText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  content: {padding: 16, paddingBottom: 40},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  header: {backgroundColor: '#0f4c75', borderRadius: 14, padding: 20, marginBottom: 12},
  subjectName: {fontSize: 20, fontWeight: '700', color: '#fff', marginBottom: 4},
  subjectCode: {fontSize: 13, color: 'rgba(255,255,255,0.7)'},
  subjectMeta: {fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 4},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  description: {fontSize: 14, color: '#64748b', lineHeight: 22},

  sectionTabs: {flexDirection: 'row', backgroundColor: '#fff', borderRadius: 10, padding: 4, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  sectionTab: {flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8},
  sectionTabActive: {backgroundColor: '#0f4c75'},
  sectionTabText: {fontSize: 14, color: '#64748b', fontWeight: '500'},
  sectionTabTextActive: {color: '#fff', fontWeight: '700'},

  addRowBtn: {backgroundColor: '#eff6ff', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, alignSelf: 'flex-start', marginBottom: 12},
  addRowBtnText: {fontSize: 13, fontWeight: '700', color: '#0f4c75'},

  emptySection: {textAlign: 'center', color: '#94a3b8', paddingVertical: 20, fontSize: 14},

  listItem: {borderBottomWidth: 1, borderBottomColor: '#f1f5f9', paddingVertical: 10},
  listItemMain: {flexDirection: 'row', alignItems: 'center'},
  listItemNum: {width: 28, height: 28, borderRadius: 14, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  listItemNumText: {fontSize: 12, fontWeight: '700', color: '#0f4c75'},
  listItemInfo: {flex: 1},
  listItemTitle: {fontSize: 14, fontWeight: '600', color: '#1e293b'},
  lectureMetaRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4},
  listItemMeta: {fontSize: 12, color: '#64748b'},
  videoIcon: {fontSize: 18},

  rowActions: {flexDirection: 'row', gap: 6, marginTop: 6, marginLeft: 40},
  actionBtn: {paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#eff6ff'},
  actionBtnDelContainer: {backgroundColor: '#fef2f2'},
  actionBtnEdit: {fontSize: 12, fontWeight: '700', color: '#0f4c75'},
  actionBtnDel: {fontSize: 12, fontWeight: '700', color: '#ef4444'},

  scheduleItem: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  scheduleDay: {width: 44, height: 44, borderRadius: 10, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  scheduleDayText: {fontSize: 12, fontWeight: '700', color: '#0f4c75'},
  scheduleInfo: {flex: 1},
  scheduleTime: {fontSize: 14, fontWeight: '600', color: '#1e293b'},
  scheduleRoom: {fontSize: 12, color: '#64748b', marginTop: 2},
  scheduleTeacher: {fontSize: 12, color: '#64748b', marginTop: 2},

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
  chipRowSmall: {gap: 6},
  chip: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#e2e8f0'},
  chipSmall: {paddingHorizontal: 10, paddingVertical: 6},
  chipActive: {backgroundColor: '#0f4c75'},
  chipText: {fontSize: 13, color: '#475569', fontWeight: '500'},
  chipTextSmall: {fontSize: 12},
  chipTextActive: {color: '#fff', fontWeight: '700'},
});

export default CourseSubjectScreen;
