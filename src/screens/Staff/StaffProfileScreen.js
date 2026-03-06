import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator} from 'react-native';
import {userService} from '../../services/userService';

const StaffProfileScreen = ({route}) => {
  const {staffId, staffData} = route.params || {};
  // Normalize: enrollment response nests user data inside item.user
  const rawData = staffData?.user ?? staffData ?? null;
  const [profile, setProfile] = useState(rawData);
  const [loading, setLoading] = useState(!rawData && !!staffId);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!rawData && staffId) load();
    else if (rawData) initForm(rawData);
  }, []);

  const load = async () => {
    try {
      setLoading(true);
      const data = await userService.getStaffById(staffId);
      setProfile(data);
      initForm(data);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const initForm = data => {
    setForm({
      firstName: data.first_name || data.firstName || '',
      lastName: data.last_name || data.lastName || '',
      email: data.email || '',
      phoneNumber: data.phone_number || data.phoneNumber || '',
      designation: data.designation || '',
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await userService.updateStaff(staffId, form);
      setEditing(false);
      Alert.alert('Success', 'Staff profile updated');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  const displayName = profile
    ? (profile.full_name || profile.fullName || `${profile.first_name || profile.firstName || ''} ${profile.last_name || profile.lastName || ''}`.trim() || 'Staff Member')
    : 'Staff Member';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>
            {displayName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.displayName}>{displayName}</Text>
        <Text style={styles.displayRole}>{profile?.role || profile?.userType || '—'}</Text>
      </View>

      {/* Profile Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Profile Details</Text>
          <TouchableOpacity onPress={() => setEditing(!editing)}>
            <Text style={styles.editBtn}>{editing ? 'Cancel' : 'Edit'}</Text>
          </TouchableOpacity>
        </View>

        {[
          {key: 'firstName', label: 'First Name'},
          {key: 'lastName', label: 'Last Name'},
          {key: 'email', label: 'Email'},
          {key: 'phoneNumber', label: 'Phone'},
          {key: 'designation', label: 'Designation'},
        ].map(({key, label}) => (
          <View key={key} style={styles.field}>
            <Text style={styles.fieldLabel}>{label}</Text>
            {editing ? (
              <TextInput
                style={styles.fieldInput}
                value={form[key]}
                onChangeText={v => setForm(f => ({...f, [key]: v}))}
                placeholder={label}
                keyboardType={key === 'phoneNumber' ? 'phone-pad' : 'default'}
                autoCapitalize={key === 'email' ? 'none' : 'words'}
              />
            ) : (
              <Text style={styles.fieldValue}>{profile?.[key] || '—'}</Text>
            )}
          </View>
        ))}

        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Status</Text>
          <View style={[styles.badge, {backgroundColor: profile?.status === 'ACTIVE' ? '#dcfce7' : '#fee2e2'}]}>
            <Text style={[styles.badgeText, {color: profile?.status === 'ACTIVE' ? '#16a34a' : '#dc2626'}]}>
              {profile?.status || '—'}
            </Text>
          </View>
        </View>
      </View>

      {editing && (
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save Changes</Text>}
        </TouchableOpacity>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  content: {padding: 16, paddingBottom: 40},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  avatarSection: {alignItems: 'center', paddingVertical: 24},
  avatarCircle: {width: 80, height: 80, borderRadius: 40, backgroundColor: '#0f4c75', justifyContent: 'center', alignItems: 'center', marginBottom: 12},
  avatarText: {color: '#fff', fontSize: 28, fontWeight: '700'},
  displayName: {fontSize: 20, fontWeight: '700', color: '#1e293b'},
  displayRole: {fontSize: 14, color: '#64748b', marginTop: 4},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16},
  cardTitle: {fontSize: 16, fontWeight: '700', color: '#1e293b'},
  editBtn: {fontSize: 14, color: '#0f4c75', fontWeight: '600'},
  field: {marginBottom: 14},
  fieldLabel: {fontSize: 12, color: '#64748b', fontWeight: '500', marginBottom: 4},
  fieldValue: {fontSize: 15, color: '#1e293b'},
  fieldInput: {borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 10, fontSize: 15, color: '#1e293b', backgroundColor: '#f8fafc'},
  badge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: 'flex-start'},
  badgeText: {fontSize: 12, fontWeight: '600'},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginBottom: 16},
  saveBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
});

export default StaffProfileScreen;
