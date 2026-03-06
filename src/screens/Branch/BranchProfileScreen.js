import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator} from 'react-native';
import {branchService} from '../../services/branchService';

const BranchProfileScreen = ({route}) => {
  const {branchId, branchName} = route.params || {};
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {if (branchId) load();}, [branchId]);

  const load = async () => {
    try {
      setLoading(true);
      const data = await branchService.getBranchProfile(branchId);
      setProfile(data);
      setForm({
        branchName: data.branchName || '',
        branchCode: data.branchCode || '',
        branchType: data.branchType || '',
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
      await branchService.updateBranch(branchId, form);
      await load();
      setEditing(false);
      Alert.alert('Success', 'Branch updated');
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
          <Text style={styles.cardTitle}>Branch Profile</Text>
          <TouchableOpacity onPress={() => setEditing(!editing)}>
            <Text style={styles.editBtn}>{editing ? 'Cancel' : 'Edit'}</Text>
          </TouchableOpacity>
        </View>

        {[
          {key: 'branchName', label: 'Branch Name'},
          {key: 'branchCode', label: 'Branch Code'},
          {key: 'branchType', label: 'Branch Type'},
          {key: 'description', label: 'Description', multiline: true},
        ].map(({key, label, multiline}) => (
          <View key={key} style={styles.field}>
            <Text style={styles.fieldLabel}>{label}</Text>
            {editing ? (
              <TextInput
                style={[styles.fieldInput, multiline && {height: 80, textAlignVertical: 'top'}]}
                value={form[key]}
                onChangeText={v => setForm(f => ({...f, [key]: v}))}
                placeholder={label}
                multiline={multiline}
              />
            ) : (
              <Text style={styles.fieldValue}>{profile[key] || '—'}</Text>
            )}
          </View>
        ))}

        {profile && (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Status:</Text>
            <View style={[styles.badge, {backgroundColor: profile.status === 'ACTIVE' ? '#dcfce7' : '#fee2e2'}]}>
              <Text style={[styles.badgeText, {color: profile.status === 'ACTIVE' ? '#16a34a' : '#dc2626'}]}>
                {profile.status || '—'}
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
    </ScrollView>
  );
};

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
});

export default BranchProfileScreen;
