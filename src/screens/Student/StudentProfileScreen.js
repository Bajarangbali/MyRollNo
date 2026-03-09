import React, {useState, useEffect} from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator,
} from 'react-native';
import {userService} from '../../services/userService';
import {useAuth} from '../../context/AuthContext';
import DocumentManager from '../../components/DocumentManager';

function normalizeStudent(data) {
  if (!data) return {};
  const u = data.user ?? data;
  return {
    id: u.id || u.userId || data.enrollment_id || data.enrollmentId,
    firstName: u.firstName || u.first_name || '',
    lastName: u.lastName || u.last_name || '',
    email: u.email || '',
    phoneNumber: u.phoneNumber || u.phone_number || u.mobileNumber || '',
    gender: u.gender || '',
    dateOfBirth: u.dateOfBirth || u.date_of_birth || '',
    status: u.status || data.status || '',
    userType: u.userType || u.user_type || '',
    rollNumber: u.rollNumber || u.roll_number || data.rollNumber || '',
    admissionNumber: u.admissionNumber || u.admission_number || data.admissionNumber || '',
    academicYear: u.academicYear || u.academic_year || data.academicYear || '',
    enrollmentId: data.enrollmentId || data.id || data.enrollment_id || '',
    enrollmentType: data.enrollmentType || data.enrollment_type || '',
    enrollmentStatus: data.status || u.status || '',
    branchId: data.branchId || data.branch_id || u.branchId || '',
    createDts: u.createDts || u.createdAt || data.createDts || '',
    address: u.address || '',
    city: u.city || '',
    state: u.state || '',
  };
}

const STATUS_COLORS = {
  ACTIVE:     '#16a34a',
  INACTIVE:   '#dc2626',
  REGISTERED: '#d97706',
  SUSPENDED:  '#7c3aed',
  APPROVED:   '#16a34a',
};

const StudentProfileScreen = ({route}) => {
  const {studentId, studentData} = route.params || {};
  const {primaryRole} = useAuth();
  const isAdmin = primaryRole === 'ORG_ADMIN' || primaryRole === 'BRANCH_MANAGER';

  const [student, setStudent] = useState(studentData ? normalizeStudent(studentData) : null);
  const [loading, setLoading] = useState(!studentData && !!studentId);
  const [changingStatus, setChangingStatus] = useState(false);

  useEffect(() => {
    if (!studentData && studentId) load();
  }, []);

  const load = async () => {
    try {
      setLoading(true);
      const data = await userService.getStudentById(studentId);
      setStudent(normalizeStudent(data));
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async () => {
    const newStatus = student.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    Alert.alert('Change Status', `Set student to ${newStatus}?`, [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Confirm',
        onPress: async () => {
          setChangingStatus(true);
          try {
            await userService.updateUserStatus(student.id || studentId, newStatus);
            setStudent(s => ({...s, status: newStatus}));
          } catch (e) {
            Alert.alert('Error', e.message);
          } finally {
            setChangingStatus(false);
          }
        },
      },
    ]);
  };

  const formatDate = d => {
    if (!d) return '—';
    return d.split('T')[0];
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#059669" /></View>;
  }
  if (!student) {
    return <View style={styles.center}><Text style={styles.empty}>Student not found</Text></View>;
  }

  const name = `${student.firstName} ${student.lastName}`.trim() || 'Student';
  const initials = name.split(' ').map(n => n[0]).filter(Boolean).join('').substring(0, 2).toUpperCase() || '??';
  const statusColor = STATUS_COLORS[student.enrollmentStatus || student.status] || '#64748b';
  const displayStatus = student.enrollmentStatus || student.status || '—';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.nameText}>{name}</Text>
        <View style={[styles.statusBadge, {backgroundColor: statusColor + '20'}]}>
          <Text style={[styles.statusText, {color: statusColor}]}>{displayStatus}</Text>
        </View>
        {student.userType ? <Text style={styles.roleText}>{student.userType}</Text> : null}
      </View>

      {/* Personal Info */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Personal Information</Text>
        <InfoRow label="First Name" value={student.firstName} />
        <InfoRow label="Last Name" value={student.lastName} />
        <InfoRow label="Email" value={student.email} />
        <InfoRow label="Phone" value={student.phoneNumber} />
        {student.gender ? <InfoRow label="Gender" value={student.gender} /> : null}
        {student.dateOfBirth ? <InfoRow label="Date of Birth" value={formatDate(student.dateOfBirth)} /> : null}
        {student.address ? <InfoRow label="Address" value={student.address} /> : null}
        {student.city ? <InfoRow label="City" value={student.city} /> : null}
        {student.state ? <InfoRow label="State" value={student.state} /> : null}
      </View>

      {/* Academic Info */}
      {(student.rollNumber || student.admissionNumber || student.academicYear || student.enrollmentType) ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Academic Information</Text>
          {student.rollNumber ? <InfoRow label="Roll Number" value={student.rollNumber} /> : null}
          {student.admissionNumber ? <InfoRow label="Admission Number" value={student.admissionNumber} /> : null}
          {student.academicYear ? <InfoRow label="Academic Year" value={student.academicYear} /> : null}
          {student.enrollmentType ? <InfoRow label="Enrollment Type" value={student.enrollmentType} /> : null}
          {student.enrollmentId ? <InfoRow label="Enrollment ID" value={String(student.enrollmentId)} /> : null}
          {student.branchId ? <InfoRow label="Branch ID" value={String(student.branchId)} /> : null}
          {student.createDts ? <InfoRow label="Joined On" value={formatDate(student.createDts)} /> : null}
        </View>
      ) : null}

      {/* Admin Actions */}
      {isAdmin && student.status && (
        <TouchableOpacity
          style={[styles.actionBtn, {backgroundColor: student.status === 'ACTIVE' ? '#fee2e2' : '#dcfce7'}]}
          onPress={handleToggleStatus}
          disabled={changingStatus}>
          {changingStatus ? (
            <ActivityIndicator color={student.status === 'ACTIVE' ? '#dc2626' : '#16a34a'} />
          ) : (
            <Text style={[styles.actionBtnText, {color: student.status === 'ACTIVE' ? '#dc2626' : '#16a34a'}]}>
              {student.status === 'ACTIVE' ? 'Deactivate Student' : 'Activate Student'}
            </Text>
          )}
        </TouchableOpacity>
      )}

      {/* Documents */}
      {(student.id || studentId) && (
        <DocumentManager
          entityType="student"
          docRefId={student.id || studentId}
          title="Student Documents"
          categories={[{key: 'PROFILE', label: 'Profile'}]}
        />
      )}
    </ScrollView>
  );
};

const InfoRow = ({label, value}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '—'}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  content: {padding: 16, paddingBottom: 40},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  empty: {fontSize: 16, color: '#94a3b8'},
  avatarSection: {alignItems: 'center', paddingVertical: 24},
  avatar: {width: 80, height: 80, borderRadius: 40, backgroundColor: '#059669', justifyContent: 'center', alignItems: 'center', marginBottom: 12},
  avatarText: {color: '#fff', fontSize: 28, fontWeight: '700'},
  nameText: {fontSize: 20, fontWeight: '700', color: '#1e293b', marginBottom: 8},
  statusBadge: {paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, marginBottom: 4},
  statusText: {fontSize: 13, fontWeight: '600'},
  roleText: {fontSize: 13, color: '#64748b', marginTop: 4},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  cardTitle: {fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 14},
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  infoLabel: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  infoValue: {fontSize: 13, color: '#1e293b', fontWeight: '500', maxWidth: '55%', textAlign: 'right'},
  actionBtn: {borderRadius: 10, padding: 16, alignItems: 'center', marginBottom: 16},
  actionBtnText: {fontSize: 15, fontWeight: '700'},
});

export default StudentProfileScreen;
