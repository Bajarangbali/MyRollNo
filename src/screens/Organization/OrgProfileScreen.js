import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {organizationService} from '../../services/organizationService';

const OrgProfileScreen = ({navigation}) => {
  const {orgId} = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (orgId) fetchProfile();
  }, [orgId]);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const data = await organizationService.getProfile(orgId);
      setProfile(data);
      setForm({
        organizationName: data.organizationName || '',
        registrationNumber: data.registrationNumber || '',
        websiteUrl: data.websiteUrl || '',
        description: data.description || '',
      });
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await organizationService.updateProfile(orgId, form);
      await fetchProfile();
      setEditing(false);
      Alert.alert('Success', 'Profile updated successfully');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Organization Profile</Text>
          <TouchableOpacity onPress={() => setEditing(!editing)}>
            <Text style={styles.editBtn}>{editing ? 'Cancel' : 'Edit'}</Text>
          </TouchableOpacity>
        </View>

        <Field label="Organization Name" value={form.organizationName} editable={editing}
          onChangeText={v => setForm(f => ({...f, organizationName: v}))} />
        <Field label="Registration Number" value={form.registrationNumber} editable={editing}
          onChangeText={v => setForm(f => ({...f, registrationNumber: v}))} />
        <Field label="Website" value={form.websiteUrl} editable={editing}
          onChangeText={v => setForm(f => ({...f, websiteUrl: v}))} />
        <Field label="Description" value={form.description} editable={editing} multiline
          onChangeText={v => setForm(f => ({...f, description: v}))} />

        {profile && (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Status:</Text>
            <View style={[styles.badge, {backgroundColor: profile.status === 'ACTIVE' ? '#dcfce7' : '#fee2e2'}]}>
              <Text style={[styles.badgeText, {color: profile.status === 'ACTIVE' ? '#16a34a' : '#dc2626'}]}>
                {profile.status}
              </Text>
            </View>
          </View>
        )}
      </View>

      {editing && (
        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save Changes</Text>}
        </TouchableOpacity>
      )}

      {/* Navigation to sub-pages */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>More Details</Text>
        <NavItem title="Addresses" icon="📍" onPress={() => navigation.navigate('OrgAddress')} />
        <NavItem title="Contacts" icon="📞" onPress={() => navigation.navigate('OrgContact')} />
      </View>
    </ScrollView>
  );
};

const Field = ({label, value, editable, onChangeText, multiline}) => (
  <View style={styles.field}>
    <Text style={styles.fieldLabel}>{label}</Text>
    {editable ? (
      <TextInput
        style={[styles.fieldInput, multiline && {height: 80, textAlignVertical: 'top'}]}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        placeholder={`Enter ${label.toLowerCase()}`}
      />
    ) : (
      <Text style={styles.fieldValue}>{value || '—'}</Text>
    )}
  </View>
);

const NavItem = ({title, icon, onPress}) => (
  <TouchableOpacity style={styles.navItem} onPress={onPress}>
    <Text style={styles.navIcon}>{icon}</Text>
    <Text style={styles.navTitle}>{title}</Text>
    <Text style={styles.navArrow}>›</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  content: {padding: 16, paddingBottom: 40},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16},
  cardTitle: {fontSize: 16, fontWeight: '700', color: '#1e293b'},
  editBtn: {fontSize: 14, color: '#0f4c75', fontWeight: '600'},
  field: {marginBottom: 14},
  fieldLabel: {fontSize: 12, color: '#64748b', fontWeight: '500', marginBottom: 4},
  fieldValue: {fontSize: 15, color: '#1e293b'},
  fieldInput: {borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 10, fontSize: 15, color: '#1e293b', backgroundColor: '#f8fafc'},
  metaRow: {flexDirection: 'row', alignItems: 'center', marginTop: 8},
  metaLabel: {fontSize: 13, color: '#64748b', marginRight: 8},
  badge: {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20},
  badgeText: {fontSize: 12, fontWeight: '600'},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginBottom: 16},
  saveBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
  navItem: {flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  navIcon: {fontSize: 20, marginRight: 12},
  navTitle: {flex: 1, fontSize: 15, color: '#1e293b', fontWeight: '500'},
  navArrow: {fontSize: 20, color: '#94a3b8'},
});

export default OrgProfileScreen;
