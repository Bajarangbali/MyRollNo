import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator} from 'react-native';
import {courseService} from '../../services/courseService';
import {SERVICE_URLS} from '../../constants/api';

const getLectureType = videoUrl => {
  if (!videoUrl) return null;
  if (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be')) return 'youtube';
  if (videoUrl.startsWith('<iframe')) return 'embed';
  if (videoUrl.startsWith('http')) return 'video';
  // server file path like /root/uploads/file.mp4 or just filename.mp4
  if (/\.(mp4|mov|webm|mkv|avi)$/i.test(videoUrl)) return 'file';
  return null;
};

const buildVideoUrl = videoUrl => {
  if (!videoUrl) return null;
  if (videoUrl.startsWith('http')) return videoUrl;
  // strip server filesystem prefix, keep filename
  const filename = videoUrl.split('/').pop();
  return `${SERVICE_URLS.course}/uploads/${filename}`;
};

const lectureTypeIcon = type => ({youtube: '▶️', embed: '🎞️', video: '🎥', file: '📹'}[type] || '📄');
const lectureTypeLabel = type => ({youtube: 'YouTube', embed: 'Embedded', video: 'Video', file: 'Video File'}[type] || '');

const extractYouTubeId = url => {
  const m = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
};

const extractEmbedSrc = iframe => {
  const m = iframe.match(/src="([^"]+)"/);
  return m ? m[1] : null;
};

const CourseSubjectScreen = ({route, navigation}) => {
  const {courseId, subjectId, subjectData} = route.params || {};
  const [subject, setSubject] = useState(subjectData || null);
  const [lectures, setLectures] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(!subjectData);
  const [lecturesLoading, setLecturesLoading] = useState(true);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('lectures');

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

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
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
                <TouchableOpacity
                  key={lec.courseLectureId || lec.lectureId || lec.id || idx}
                  style={styles.listItem}
                  onPress={vType ? handlePlay : undefined}
                  activeOpacity={vType ? 0.7 : 1}>
                  <View style={styles.listItemNum}>
                    <Text style={styles.listItemNumText}>{idx + 1}</Text>
                  </View>
                  <View style={styles.listItemInfo}>
                    <Text style={styles.listItemTitle}>{lec.title || lec.lectureName || `Lecture ${idx + 1}`}</Text>
                    <View style={styles.lectureMetaRow}>
                      {lec.duration > 0 && <Text style={styles.listItemMeta}>⏱ {lec.duration} mins</Text>}
                      {lec.language && <Text style={styles.listItemMeta}>🌐 {lec.language}</Text>}
                      {vType && <Text style={styles.listItemMeta}>{lectureTypeLabel(vType)}</Text>}
                    </View>
                  </View>
                  {vType && <Text style={styles.videoIcon}>{lectureTypeIcon(vType)}</Text>}
                </TouchableOpacity>
              );
            })
          )}
        </View>
      )}

      {/* Schedules */}
      {activeSection === 'schedules' && (
        <View style={styles.card}>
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
                  {sched.room && <Text style={styles.scheduleRoom}>📍 {sched.room}</Text>}
                  {sched.teacher && <Text style={styles.scheduleTeacher}>👤 {sched.teacher}</Text>}
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </ScrollView>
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
  emptySection: {textAlign: 'center', color: '#94a3b8', paddingVertical: 20, fontSize: 14},
  listItem: {flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  listItemNum: {width: 28, height: 28, borderRadius: 14, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  listItemNumText: {fontSize: 12, fontWeight: '700', color: '#0f4c75'},
  listItemInfo: {flex: 1},
  listItemTitle: {fontSize: 14, fontWeight: '600', color: '#1e293b'},
  lectureMetaRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4},
  listItemMeta: {fontSize: 12, color: '#64748b'},
  videoIcon: {fontSize: 18},
  scheduleItem: {flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  scheduleDay: {width: 44, height: 44, borderRadius: 10, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  scheduleDayText: {fontSize: 12, fontWeight: '700', color: '#0f4c75'},
  scheduleInfo: {flex: 1},
  scheduleTime: {fontSize: 14, fontWeight: '600', color: '#1e293b'},
  scheduleRoom: {fontSize: 12, color: '#64748b', marginTop: 2},
  scheduleTeacher: {fontSize: 12, color: '#64748b', marginTop: 2},
});

export default CourseSubjectScreen;
