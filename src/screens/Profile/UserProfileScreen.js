import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {userService} from '../../services/userService';

const UserProfileScreen = () => {
  const {email, userId, primaryRole, roles, orgId, branchId, logout} = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {loadProfile();}, []);

  const loadProfile = async () => {
    try {
      const data = await userService.getMyProfile();
      setProfile(data);
      setForm({
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        phoneNumber: data.phoneNumber || '',
      });
    } catch (e) {
      // silently fail — show what we have from auth context
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await userService.updateProfile(form);
      await loadProfile();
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

  const displayName = profile
    ? `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || email
    : email;

  const initials = displayName
    ? displayName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
    : '??';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <Text style={styles.displayName}>{displayName}</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.roleBadgeText}>{primaryRole}</Text>
        </View>
      </View>

      {/* Profile */}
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
            <InfoRow label="Email" value={email} />
            <InfoOrField label="Phone" value={form.phoneNumber} editable={editing}
              onChange={v => setForm(f => ({...f, phoneNumber: v}))}
              keyboardType="phone-pad" />
            {profile?.gender && <InfoRow label="Gender" value={profile.gender} />}
            {profile?.dateOfBirth && <InfoRow label="Date of Birth" value={profile.dateOfBirth} />}
          </>
        )}
      </View>

      {editing && (
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save Profile</Text>}
        </TouchableOpacity>
      )}

      {/* Session Info */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Session</Text>
        {orgId && <InfoRow label="Organization ID" value={String(orgId)} />}
        {branchId && <InfoRow label="Branch ID" value={String(branchId)} />}
        <View style={styles.rolesSection}>
          <Text style={styles.rolesLabel}>Roles</Text>
          <View style={styles.rolesRow}>
            {roles.filter(r => !r.includes('default') && !r.includes('offline')).map((r, i) => (
              <View key={i} style={styles.roleChip}>
                <Text style={styles.roleChipText}>{r}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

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
  rolesSection: {marginTop: 10},
  rolesLabel: {fontSize: 13, color: '#64748b', fontWeight: '500', marginBottom: 8},
  rolesRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6},
  roleChip: {backgroundColor: '#f1f5f9', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20},
  roleChipText: {fontSize: 11, color: '#475569', fontWeight: '500'},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginBottom: 16},
  saveBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
  logoutBtn: {backgroundColor: '#fee2e2', borderRadius: 10, padding: 16, alignItems: 'center'},
  logoutBtnText: {color: '#dc2626', fontSize: 16, fontWeight: '700'},
});

export default UserProfileScreen;
