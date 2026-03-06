import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, ActivityIndicator} from 'react-native';
import {userService} from '../../services/userService';
import {useAuth} from '../../context/AuthContext';

const StudentProfileScreen = ({route}) => {
  const {studentId, studentData} = route.params || {};
  const {primaryRole} = useAuth();
  const [profile, setProfile] = useState(studentData || null);
  const [loading, setLoading] = useState(!studentData);
  const [changingStatus, setChangingStatus] = useState(false);

  useEffect(() => {
    if (!studentData && studentId) load();
  }, []);

  const load = async () => {
    try {
      setLoading(true);
      const data = await userService.getStudentById(studentId);
      setProfile(data);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async () => {
    const newStatus = profile.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    Alert.alert('Change Status', `Set student to ${newStatus}?`, [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Confirm', onPress: async () => {
        setChangingStatus(true);
        try {
          await userService.updateUserStatus(studentId, newStatus);
          setProfile(p => ({...p, status: newStatus}));
        } catch (e) {
          Alert.alert('Error', e.message);
        } finally {
          setChangingStatus(false);
        }
      }},
    ]);
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;
  if (!profile) return <View style={styles.center}><Text style={styles.empty}>Student not found</Text></View>;

  const name = profile.fullName || `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || 'Student';
  const statusColor = {ACTIVE: '#16a34a', INACTIVE: '#dc2626', REGISTERED: '#d97706', SUSPENDED: '#7c3aed'}[profile.status] || '#64748b';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.name}>{name}</Text>
        <View style={[styles.statusBadge, {backgroundColor: statusColor + '15'}]}>
          <Text style={[styles.statusText, {color: statusColor}]}>{profile.status}</Text>
        </View>
      </View>

      {/* Info Cards */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Personal Information</Text>
        <InfoRow label="Email" value={profile.email} />
        <InfoRow label="Phone" value={profile.phoneNumber} />
        <InfoRow label="Gender" value={profile.gender} />
        <InfoRow label="Date of Birth" value={profile.dateOfBirth} />
        <InfoRow label="User Type" value={profile.userType} />
      </View>

      {(profile.rollNumber || profile.admissionNumber || profile.academicYear) && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Academic Information</Text>
          <InfoRow label="Roll Number" value={profile.rollNumber} />
          <InfoRow label="Admission Number" value={profile.admissionNumber} />
          <InfoRow label="Academic Year" value={profile.academicYear} />
          <InfoRow label="Enrollment Status" value={profile.enrollmentStatus} />
        </View>
      )}

      {/* Admin Actions */}
      {(primaryRole === 'ORG_ADMIN' || primaryRole === 'BRANCH_MANAGER') && (
        <TouchableOpacity
          style={[styles.actionBtn, {backgroundColor: profile.status === 'ACTIVE' ? '#fee2e2' : '#dcfce7'}]}
          onPress={handleToggleStatus}
          disabled={changingStatus}>
          {changingStatus ? (
            <ActivityIndicator color={profile.status === 'ACTIVE' ? '#dc2626' : '#16a34a'} />
          ) : (
            <Text style={[styles.actionBtnText, {color: profile.status === 'ACTIVE' ? '#dc2626' : '#16a34a'}]}>
              {profile.status === 'ACTIVE' ? 'Deactivate Student' : 'Activate Student'}
            </Text>
          )}
        </TouchableOpacity>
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
  name: {fontSize: 20, fontWeight: '700', color: '#1e293b', marginBottom: 8},
  statusBadge: {paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20},
  statusText: {fontSize: 13, fontWeight: '600'},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  cardTitle: {fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 14},
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  infoLabel: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  infoValue: {fontSize: 13, color: '#1e293b', fontWeight: '500', maxWidth: '55%', textAlign: 'right'},
  actionBtn: {borderRadius: 10, padding: 16, alignItems: 'center', marginBottom: 16},
  actionBtnText: {fontSize: 15, fontWeight: '700'},
});

export default StudentProfileScreen;
