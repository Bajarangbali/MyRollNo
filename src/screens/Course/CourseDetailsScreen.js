import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator} from 'react-native';
import {courseService} from '../../services/courseService';

const CourseDetailsScreen = ({route, navigation}) => {
  const {courseId, courseData} = route.params || {};
  const [course, setCourse] = useState(courseData || null);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(!courseData);
  const [subjectsLoading, setSubjectsLoading] = useState(true);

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

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;
  if (!course) return <View style={styles.center}><Text style={styles.empty}>Course not found</Text></View>;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Course Header */}
      <View style={styles.courseHeader}>
        <Text style={styles.courseName}>{course.courseName || course.name}</Text>
        {(course.courseCode || course.courseLevel) && (
          <Text style={styles.courseCode}>{course.courseCode || course.courseLevel}</Text>
        )}
        {course.category && <Text style={styles.courseCode}>{course.category}</Text>}
      </View>

      {/* Course Info */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Course Details</Text>
        <InfoRow label="Fees" value={course.courseFee !== undefined ? `₹${course.courseFee}` : course.fees !== undefined ? `₹${course.fees}` : null} />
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
        <Text style={styles.cardTitle}>Subjects ({subjects.length})</Text>
        {subjectsLoading ? (
          <ActivityIndicator color="#0f4c75" style={{margin: 16}} />
        ) : subjects.length === 0 ? (
          <Text style={styles.noSubjects}>No subjects added yet</Text>
        ) : (
          subjects.map((subject, idx) => (
            <TouchableOpacity
              key={subject.courseSubjectId || subject.subjectId || subject.id || idx}
              style={styles.subjectItem}
              onPress={() => navigation.navigate('CourseSubject', {
                courseId,
                subjectId: subject.courseSubjectId || subject.subjectId || subject.id,
                subjectData: subject,
              })}>
              <View style={styles.subjectLeft}>
                <View style={styles.subjectNum}>
                  <Text style={styles.subjectNumText}>{idx + 1}</Text>
                </View>
                <View>
                  <Text style={styles.subjectName}>{subject.subjectName || subject.name || subject.title || `Subject ${idx + 1}`}</Text>
                  {(subject.subjectCode || subject.code) && <Text style={styles.subjectCode}>{subject.subjectCode || subject.code}</Text>}
                </View>
              </View>
              <Text style={styles.subjectArrow}>›</Text>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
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
  courseHeader: {backgroundColor: '#0f4c75', borderRadius: 14, padding: 20, marginBottom: 16},
  courseName: {fontSize: 20, fontWeight: '700', color: '#fff', marginBottom: 6},
  courseCode: {fontSize: 13, color: 'rgba(255,255,255,0.7)', marginBottom: 10},
  badge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: 'flex-start'},
  badgeText: {fontSize: 12, fontWeight: '600'},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  cardTitle: {fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 14},
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  infoLabel: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  infoValue: {fontSize: 13, color: '#1e293b', fontWeight: '500'},
  descRow: {paddingTop: 10},
  description: {fontSize: 13, color: '#64748b', lineHeight: 20, marginTop: 4},
  noSubjects: {textAlign: 'center', color: '#94a3b8', paddingVertical: 20, fontSize: 14},
  subjectItem: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  subjectLeft: {flexDirection: 'row', alignItems: 'center', flex: 1},
  subjectNum: {width: 28, height: 28, borderRadius: 14, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  subjectNumText: {fontSize: 12, fontWeight: '700', color: '#0f4c75'},
  subjectName: {fontSize: 14, fontWeight: '600', color: '#1e293b'},
  subjectCode: {fontSize: 12, color: '#64748b', marginTop: 2},
  subjectArrow: {fontSize: 20, color: '#94a3b8'},
});

export default CourseDetailsScreen;
