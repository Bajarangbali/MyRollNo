import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {userService} from '../../services/userService';

const STATUS_COLORS = {
  APPROVED: {bg: '#dcfce7', text: '#15803d'},
  PENDING_APPROVAL: {bg: '#fef9c3', text: '#a16207'},
  REJECTED: {bg: '#fee2e2', text: '#dc2626'},
};

const UserProfileScreen = ({navigation}) => {
  const {email, primaryRole, orgId, branchId, logout} = useAuth();
  const [user, setUser] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {loadData();}, []);

  const loadData = async () => {
    try {
      const data = await userService.getMyEnrollments();
      const u = data?.user ?? null;
      setUser(u);
      setEnrollments(data?.enrollments ?? []);
      if (u) {
        setForm({
          firstName: u.first_name || '',
          lastName: u.last_name || '',
          phoneNumber: u.phone_number || '',
        });
      }
    } catch (e) {
      // silently fall back to auth context data
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await userService.updateProfile(form);
      await loadData();
      setEditing(false);
      Alert.alert('Success', 'Profile updated');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Logout', style: 'destructive', onPress: logout},
    ]);
  };

  const displayName = user?.full_name?.trim() ||
    `${user?.first_name || ''} ${user?.last_name || ''}`.trim() ||
    email;

  const initials = displayName
    ? displayName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
    : '??';

  const userType = user?.user_type || primaryRole;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.displayName}>{displayName}</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>{userType}</Text>
        </View>
      </View>

      {/* Profile Details */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>My Profile</Text>
          {!loading && (
            <TouchableOpacity onPress={() => setEditing(!editing)}>
              <Text style={styles.editBtn}>{editing ? 'Cancel' : 'Edit'}</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <ActivityIndicator color="#0f4c75" style={{margin: 16}} />
        ) : (
          <>
            <InfoOrField label="First Name" value={form.firstName} editable={editing}
              onChange={v => setForm(f => ({...f, firstName: v}))} />
            <InfoOrField label="Last Name" value={form.lastName} editable={editing}
              onChange={v => setForm(f => ({...f, lastName: v}))} />
            <InfoRow label="Email" value={user?.email || email} />
            <InfoOrField label="Phone" value={form.phoneNumber} editable={editing}
              onChange={v => setForm(f => ({...f, phoneNumber: v}))}
              keyboardType="phone-pad" />
            {user?.gender && <InfoRow label="Gender" value={user.gender} />}
            {user?.date_of_birth && <InfoRow label="Date of Birth" value={user.date_of_birth} />}
            {user?.nationality && <InfoRow label="Nationality" value={user.nationality} />}
            {user?.blood_group && <InfoRow label="Blood Group" value={user.blood_group} />}
            {user?.status && <InfoRow label="Account Status" value={user.status} />}
          </>
        )}
      </View>

      {editing && (
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save Profile</Text>}
        </TouchableOpacity>
      )}

      {/* Enrollments */}
      {!loading && enrollments.length > 0 && (
        <View style={styles.card}>
          <Text style={[styles.cardTitle, {marginBottom: 14}]}>My Enrollments</Text>
          {enrollments.map((enr, i) => {
            const colors = STATUS_COLORS[enr.status] || {bg: '#f1f5f9', text: '#475569'};
            return (
              <View key={enr.enrollment_id ?? i} style={[styles.enrollCard, i > 0 && {marginTop: 10}]}>
                <View style={styles.enrollHeader}>
                  <Text style={styles.enrollType}>{enr.enrollment_type}</Text>
                  <View style={[styles.statusBadge, {backgroundColor: colors.bg}]}>
                    <Text style={[styles.statusText, {color: colors.text}]}>
                      {enr.status?.replace('_', ' ')}
                    </Text>
                  </View>
                </View>
                {enr.organization_id ? <InfoRow label="Org ID" value={String(enr.organization_id)} /> : null}
                {enr.branch_id ? <InfoRow label="Branch ID" value={String(enr.branch_id)} /> : null}
                {enr.roll_number ? <InfoRow label="Roll No." value={enr.roll_number} /> : null}
                {enr.admission_number ? <InfoRow label="Admission No." value={enr.admission_number} /> : null}
                {enr.class_name ? <InfoRow label="Class" value={enr.class_name} /> : null}
                {enr.section_name ? <InfoRow label="Section" value={enr.section_name} /> : null}
                {enr.applied_at && (
                  <InfoRow label="Applied At" value={new Date(enr.applied_at).toLocaleDateString()} />
                )}
                {enr.approved_at && (
                  <InfoRow label="Approved At" value={new Date(enr.approved_at).toLocaleDateString()} />
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* Session */}
      {(orgId || branchId) && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Session</Text>
          {orgId && <InfoRow label="Organization ID" value={String(orgId)} />}
          {branchId && <InfoRow label="Branch ID" value={String(branchId)} />}
        </View>
      )}

      {/* Quick Links */}
      {(primaryRole === 'TEACHER' || primaryRole === 'BRANCH_MANAGER' || primaryRole === 'STUDENT') && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Quick Links</Text>
          <TouchableOpacity style={styles.navItem} onPress={() => navigation.navigate('StaffHoliday')}>
            <Text style={styles.navIcon}>🎉</Text>
            <Text style={styles.navTitle}>Branch Holidays</Text>
            <Text style={styles.navArrow}>›</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Logout */}
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Text style={styles.logoutBtnText}>🔓 Logout</Text>
      </TouchableOpacity>
    </ScrollView>
  );
};

const InfoRow = ({label, value}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '—'}</Text>
  </View>
);

const InfoOrField = ({label, value, editable, onChange, keyboardType}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    {editable ? (
      <TextInput
        style={styles.inlineInput}
        value={value}
        onChangeText={onChange}
        placeholder={label}
        keyboardType={keyboardType || 'default'}
      />
    ) : (
      <Text style={styles.infoValue}>{value || '—'}</Text>
    )}
  </View>
);

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  content: {padding: 16, paddingBottom: 40},
  avatarSection: {alignItems: 'center', paddingVertical: 24},
  avatar: {width: 88, height: 88, borderRadius: 44, backgroundColor: '#0f4c75', justifyContent: 'center', alignItems: 'center', marginBottom: 12},
  avatarText: {color: '#fff', fontSize: 30, fontWeight: '700'},
  displayName: {fontSize: 20, fontWeight: '700', color: '#1e293b', marginBottom: 8},
  roleBadge: {backgroundColor: '#eff6ff', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20},
  roleBadgeText: {fontSize: 13, color: '#0f4c75', fontWeight: '700'},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14},
  cardTitle: {fontSize: 16, fontWeight: '700', color: '#1e293b'},
  editBtn: {fontSize: 14, color: '#0f4c75', fontWeight: '600'},
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  infoLabel: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  infoValue: {fontSize: 13, color: '#1e293b', fontWeight: '500', maxWidth: '55%', textAlign: 'right'},
  inlineInput: {fontSize: 13, color: '#1e293b', borderBottomWidth: 1, borderBottomColor: '#0f4c75', paddingVertical: 2, minWidth: 120, textAlign: 'right'},
  enrollCard: {backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#e2e8f0'},
  enrollHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8},
  enrollType: {fontSize: 14, fontWeight: '700', color: '#1e293b'},
  statusBadge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20},
  statusText: {fontSize: 11, fontWeight: '700'},
  rolesSection: {marginTop: 10},
  rolesLabel: {fontSize: 13, color: '#64748b', fontWeight: '500', marginBottom: 8},
  rolesRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  roleChip: {backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20},
  roleChipText: {fontSize: 11, color: '#475569', fontWeight: '500'},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginBottom: 16},
  saveBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
  navItem: {flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  navIcon: {fontSize: 18, marginRight: 12},
  navTitle: {flex: 1, fontSize: 15, color: '#1e293b', fontWeight: '500'},
  navArrow: {fontSize: 20, color: '#94a3b8'},
  logoutBtn: {backgroundColor: '#fee2e2', borderRadius: 10, padding: 16, alignItems: 'center'},
  logoutBtnText: {color: '#dc2626', fontSize: 16, fontWeight: '700'},
});

export default UserProfileScreen;
