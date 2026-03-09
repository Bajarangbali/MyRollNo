import React, {useState, useEffect} from 'react';
import {
  View, Text, ScrollView, TextInput, TouchableOpacity,
  StyleSheet, Alert, ActivityIndicator, Modal,
} from 'react-native';
import {branchService} from '../../services/branchService';
import DocumentManager from '../../components/DocumentManager';

const BranchProfileScreen = ({route, navigation}) => {
  const {branchId} = route.params || {};
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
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
        panId: data.panId || '',
        uanId: data.uanId || '',
        registrationDate: data.registrationDate?.split('T')[0] || '',
        effectiveDate: data.effectiveDate?.split('T')[0] || '',
        endDate: data.endDate?.split('T')[0] || '',
        branchType: data.branchType || '',
        branchDescription: data.branchDescription || '',
      });
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!form.branchName.trim()) {
      Alert.alert('Validation', 'Branch name is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        createdBy: profile?.createdBy || 'System',
        lastUpdateBy: 'System',
      };
      await branchService.updateBranch(branchId, payload);
      await load();
      setModalVisible(false);
      Alert.alert('Success', 'Branch updated successfully');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const formatDate = d => {
    if (!d) return '—';
    const s = d.split('T')[0];
    const parts = s.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : s;
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;
  if (!profile) return <View style={styles.center}><Text style={styles.empty}>Branch not found</Text></View>;

  const statusColor = profile.status === 'ACTIVE' ? '#16a34a' : '#dc2626';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Avatar + Name */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(profile.branchName || 'B').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.branchName}>{profile.branchName || '—'}</Text>
        <View style={[styles.statusBadge, {backgroundColor: statusColor + '20'}]}>
          <Text style={[styles.statusText, {color: statusColor}]}>{profile.status || '—'}</Text>
        </View>
      </View>

      {/* Profile Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Branch Profile</Text>
          <TouchableOpacity onPress={() => setModalVisible(true)}>
            <Text style={styles.editBtn}>Edit</Text>
          </TouchableOpacity>
        </View>
        <InfoRow label="Branch Name" value={profile.branchName} />
        <InfoRow label="Branch Code" value={profile.branchCode} />
        <InfoRow label="Branch Type" value={profile.branchType} />
        <InfoRow label="PAN ID" value={profile.panId} />
        <InfoRow label="UAN ID" value={profile.uanId} />
        <InfoRow label="Registration Date" value={formatDate(profile.registrationDate)} />
        <InfoRow label="Effective Date" value={formatDate(profile.effectiveDate)} />
        <InfoRow label="End Date" value={formatDate(profile.endDate)} />
        <InfoRow label="Description" value={profile.branchDescription} />
      </View>

      {/* Metadata */}
      <View style={[styles.card, styles.metaCard]}>
        <Text style={styles.metaTitle}>System Information</Text>
        <InfoRow label="Created On" value={formatDate(profile.createDts)} />
        <InfoRow label="Created By" value={profile.createdBy} />
        <InfoRow label="Last Updated" value={formatDate(profile.lastUpdatedDts)} />
        <InfoRow label="Updated By" value={profile.lastUpdateBy} />
      </View>

      {/* Navigate to Addresses / Contacts / Holidays */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Branch Details</Text>
        <NavItem icon="📍" title="Addresses" onPress={() => navigation.navigate('BranchAddress', {branchId})} />
        <NavItem icon="📞" title="Contacts" onPress={() => navigation.navigate('BranchContact', {branchId})} />
        <NavItem icon="🎉" title="Holidays" onPress={() => navigation.navigate('BranchHoliday', {branchId})} />
      </View>

      {/* People */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>People</Text>
        <NavItem icon="👥" title="Employees" onPress={() => navigation.navigate('StaffMembers', {branchId})} />
        <NavItem icon="🎓" title="Students" onPress={() => navigation.navigate('StudentList', {branchId})} />
        <NavItem icon="📋" title="Admissions" onPress={() => navigation.navigate('StudentAdmissions', {branchId})} />
      </View>

      {/* Profile Documents */}
      {branchId && (
        <DocumentManager
          entityType="branch"
          docRefId={branchId}
          title="Profile Documents"
          categories={[{key: 'PROFILE', label: 'Profile'}]}
        />
      )}

      {/* Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Branch</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            <FormField
              label="Branch Name *"
              value={form.branchName}
              onChangeText={v => setForm(f => ({...f, branchName: v}))}
            />
            <FormField
              label="PAN ID"
              value={form.panId}
              onChangeText={v => setForm(f => ({...f, panId: v}))}
              autoCapitalize="characters"
            />
            <FormField
              label="UAN ID"
              value={form.uanId}
              onChangeText={v => setForm(f => ({...f, uanId: v}))}
            />
            <FormField
              label="Registration Date (YYYY-MM-DD)"
              value={form.registrationDate}
              onChangeText={v => setForm(f => ({...f, registrationDate: v}))}
              placeholder="2024-01-01"
            />
            <FormField
              label="Effective Date (YYYY-MM-DD)"
              value={form.effectiveDate}
              onChangeText={v => setForm(f => ({...f, effectiveDate: v}))}
              placeholder="2024-01-01"
            />
            <FormField
              label="End Date (YYYY-MM-DD)"
              value={form.endDate}
              onChangeText={v => setForm(f => ({...f, endDate: v}))}
              placeholder="2024-12-31"
            />
            <FormField
              label="Branch Type"
              value={form.branchType}
              onChangeText={v => setForm(f => ({...f, branchType: v}))}
            />
            <FormField
              label="Description"
              value={form.branchDescription}
              onChangeText={v => setForm(f => ({...f, branchDescription: v}))}
              multiline
            />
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

const FormField = ({label, value, onChangeText, multiline, placeholder, autoCapitalize}) => (
  <View style={styles.inputGroup}>
    <Text style={styles.inputLabel}>{label}</Text>
    <TextInput
      style={[styles.input, multiline && {height: 80, textAlignVertical: 'top'}]}
      value={value}
      onChangeText={onChangeText}
      multiline={multiline}
      placeholder={placeholder || label}
      placeholderTextColor="#94a3b8"
      autoCapitalize={autoCapitalize || 'sentences'}
    />
  </View>
);

const NavItem = ({icon, title, onPress}) => (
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
  empty: {fontSize: 16, color: '#94a3b8'},
  avatarSection: {alignItems: 'center', paddingVertical: 24},
  avatar: {width: 72, height: 72, borderRadius: 36, backgroundColor: '#0f4c75', justifyContent: 'center', alignItems: 'center', marginBottom: 12},
  avatarText: {color: '#fff', fontSize: 30, fontWeight: '700'},
  branchName: {fontSize: 20, fontWeight: '700', color: '#1e293b', marginBottom: 8, textAlign: 'center'},
  statusBadge: {paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20},
  statusText: {fontSize: 13, fontWeight: '600'},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  cardHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14},
  cardTitle: {fontSize: 16, fontWeight: '700', color: '#1e293b'},
  editBtn: {fontSize: 14, color: '#0f4c75', fontWeight: '600'},
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  infoLabel: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  infoValue: {fontSize: 13, color: '#1e293b', fontWeight: '500', maxWidth: '55%', textAlign: 'right'},
  metaCard: {backgroundColor: '#f8fafc'},
  metaTitle: {fontSize: 13, fontWeight: '700', color: '#64748b', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5},
  navItem: {flexDirection: 'row', alignItems: 'center', paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  navIcon: {fontSize: 18, marginRight: 12},
  navTitle: {flex: 1, fontSize: 15, color: '#1e293b', fontWeight: '500'},
  navArrow: {fontSize: 20, color: '#94a3b8'},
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

export default BranchProfileScreen;
