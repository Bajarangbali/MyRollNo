import React, {useState, useEffect} from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, Modal,
} from 'react-native';
import {userService} from '../../services/userService';
import DocumentManager from '../../components/DocumentManager';

// Normalize user data from either enrollment or direct user API response
function normalizeUser(data) {
  if (!data) return {};
  // enrollment response nests user inside data.user
  const u = data.user ?? data;
  return {
    id: u.id || u.userId || data.enrollment_id || data.enrollmentId,
    firstName: u.firstName || u.first_name || '',
    lastName: u.lastName || u.last_name || '',
    email: u.email || '',
    phoneNumber: u.phoneNumber || u.phone_number || u.mobileNumber || '',
    gender: u.gender || '',
    dateOfBirth: u.dateOfBirth || u.date_of_birth || '',
    designation: u.designation || data.designation || '',
    status: u.status || data.status || '',
    userType: u.userType || u.user_type || data.enrollmentType || data.enrollment_type || '',
    branchId: data.branchId || data.branch_id || u.branchId || '',
    enrollmentId: data.enrollmentId || data.id || data.enrollment_id || '',
    enrollmentType: data.enrollmentType || data.enrollment_type || '',
    enrollmentStatus: data.status || '',
    createDts: u.createDts || u.createdAt || '',
    createdBy: u.createdBy || '',
  };
}

const StaffProfileScreen = ({route}) => {
  const {staffId, staffData} = route.params || {};
  const [normalized, setNormalized] = useState(staffData ? normalizeUser(staffData) : null);
  const [loading, setLoading] = useState(!staffData && !!staffId);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!staffData && staffId) {
      load();
    } else if (staffData) {
      const n = normalizeUser(staffData);
      setNormalized(n);
      setForm({
        firstName: n.firstName,
        lastName: n.lastName,
        phoneNumber: n.phoneNumber,
        designation: n.designation,
      });
    }
  }, []);

  const load = async () => {
    try {
      setLoading(true);
      const data = await userService.getStaffById(staffId);
      const n = normalizeUser(data);
      setNormalized(n);
      setForm({
        firstName: n.firstName,
        lastName: n.lastName,
        phoneNumber: n.phoneNumber,
        designation: n.designation,
      });
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!form.firstName.trim()) {
      Alert.alert('Validation', 'First name is required');
      return;
    }
    setSaving(true);
    try {
      const uid = normalized?.id || staffId;
      await userService.updateStaff(uid, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phoneNumber: form.phoneNumber.trim(),
        designation: form.designation.trim(),
      });
      setNormalized(n => ({...n, ...form}));
      setModalVisible(false);
      Alert.alert('Success', 'Staff profile updated');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const formatDate = d => {
    if (!d) return '—';
    return d.split('T')[0];
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;
  }

  if (!normalized) {
    return <View style={styles.center}><Text style={styles.empty}>Staff not found</Text></View>;
  }

  const displayName = `${normalized.firstName} ${normalized.lastName}`.trim() || 'Employee';
  const initials = displayName.split(' ').map(n => n[0]).filter(Boolean).join('').substring(0, 2).toUpperCase() || '??';
  const statusColor = normalized.status === 'ACTIVE' || normalized.enrollmentStatus === 'APPROVED' ? '#16a34a' : '#dc2626';
  const displayStatus = normalized.enrollmentStatus || normalized.status || '—';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.displayName}>{displayName}</Text>
        <View style={[styles.statusBadge, {backgroundColor: statusColor + '20'}]}>
          <Text style={[styles.statusText, {color: statusColor}]}>{displayStatus}</Text>
        </View>
        {normalized.userType ? (
          <Text style={styles.roleText}>{normalized.userType}</Text>
        ) : null}
      </View>

      {/* Profile Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Profile Details</Text>
          <TouchableOpacity onPress={() => setModalVisible(true)}>
            <Text style={styles.editBtn}>Edit</Text>
          </TouchableOpacity>
        </View>
        <InfoRow label="First Name" value={normalized.firstName} />
        <InfoRow label="Last Name" value={normalized.lastName} />
        <InfoRow label="Email" value={normalized.email} />
        <InfoRow label="Phone" value={normalized.phoneNumber} />
        <InfoRow label="Designation" value={normalized.designation} />
        {normalized.gender ? <InfoRow label="Gender" value={normalized.gender} /> : null}
        {normalized.dateOfBirth ? <InfoRow label="Date of Birth" value={formatDate(normalized.dateOfBirth)} /> : null}
      </View>

      {/* Enrollment Info */}
      {(normalized.enrollmentType || normalized.branchId) ? (
        <View style={[styles.card, styles.metaCard]}>
          <Text style={styles.metaTitle}>Enrollment Info</Text>
          {normalized.enrollmentType ? <InfoRow label="Enrollment Type" value={normalized.enrollmentType} /> : null}
          {normalized.enrollmentStatus ? <InfoRow label="Status" value={normalized.enrollmentStatus} /> : null}
          {normalized.branchId ? <InfoRow label="Branch ID" value={String(normalized.branchId)} /> : null}
          {normalized.enrollmentId ? <InfoRow label="Enrollment ID" value={String(normalized.enrollmentId)} /> : null}
          {normalized.createDts ? <InfoRow label="Joined On" value={formatDate(normalized.createDts)} /> : null}
          {normalized.createdBy ? <InfoRow label="Added By" value={normalized.createdBy} /> : null}
        </View>
      ) : null}

      {/* Documents */}
      {(normalized.id || staffId) && (
        <DocumentManager
          entityType="teacher"
          docRefId={normalized.id || staffId}
          title="Staff Documents"
          categories={[{key: 'PROFILE', label: 'Profile'}]}
        />
      )}

      {/* Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Staff Profile</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            <FormField label="First Name *" value={form.firstName}
              onChangeText={v => setForm(f => ({...f, firstName: v}))} />
            <FormField label="Last Name" value={form.lastName}
              onChangeText={v => setForm(f => ({...f, lastName: v}))} />
            <FormField label="Phone" value={form.phoneNumber}
              onChangeText={v => setForm(f => ({...f, phoneNumber: v}))}
              keyboardType="phone-pad" />
            <FormField label="Designation" value={form.designation}
              onChangeText={v => setForm(f => ({...f, designation: v}))} />
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
              {saving
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.saveBtnText}>Save Changes</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
};

const InfoRow = ({label, value}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '—'}</Text>
  </View>
);

const FormField = ({label, value, onChangeText, keyboardType}) => (
  <View style={styles.inputGroup}>
    <Text style={styles.inputLabel}>{label}</Text>
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChangeText}
      placeholder={label}
      placeholderTextColor="#94a3b8"
      keyboardType={keyboardType || 'default'}
      autoCapitalize={keyboardType === 'phone-pad' ? 'none' : 'words'}
    />
  </View>
);

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  content: {padding: 16, paddingBottom: 40},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  empty: {fontSize: 16, color: '#94a3b8'},
  avatarSection: {alignItems: 'center', paddingVertical: 24},
  avatarCircle: {width: 80, height: 80, borderRadius: 40, backgroundColor: '#0f4c75', justifyContent: 'center', alignItems: 'center', marginBottom: 12},
  avatarText: {color: '#fff', fontSize: 28, fontWeight: '700'},
  displayName: {fontSize: 20, fontWeight: '700', color: '#1e293b', marginBottom: 8},
  statusBadge: {paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, marginBottom: 4},
  statusText: {fontSize: 13, fontWeight: '600'},
  roleText: {fontSize: 13, color: '#64748b', marginTop: 4},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14},
  cardTitle: {fontSize: 16, fontWeight: '700', color: '#1e293b'},
  editBtn: {fontSize: 14, color: '#0f4c75', fontWeight: '600'},
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  infoLabel: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  infoValue: {fontSize: 13, color: '#1e293b', fontWeight: '500', maxWidth: '55%', textAlign: 'right'},
  metaCard: {backgroundColor: '#f8fafc'},
  metaTitle: {fontSize: 13, fontWeight: '700', color: '#64748b', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5},
  modal: {flex: 1, backgroundColor: '#fff'},
  modalHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f4c75', padding: 16, paddingTop: 52},
  modalTitle: {fontSize: 18, fontWeight: '700', color: '#fff'},
  closeBtn: {fontSize: 20, color: '#fff', paddingHorizontal: 8},
  modalBody: {padding: 16, paddingBottom: 40},
  inputGroup: {marginBottom: 16},
  inputLabel: {fontSize: 13, color: '#475569', fontWeight: '600', marginBottom: 6},
  input: {borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, fontSize: 15, color: '#1e293b', backgroundColor: '#f8fafc'},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 8},
  saveBtnText: {color: '#fff', fontWeight: '700', fontSize: 16},
});

export default StaffProfileScreen;
