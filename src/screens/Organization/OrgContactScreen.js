import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Modal, TextInput, ScrollView} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {organizationService} from '../../services/organizationService';

const EMPTY_FORM = {contactType: 'EMAIL', value: '', isPrimary: false};

const OrgContactScreen = () => {
  const {orgId} = useAuth();
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {if (orgId) load();}, [orgId]);

  const load = async () => {
    try {
      setLoading(true);
      const data = await organizationService.getContacts(orgId);
      setContacts(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {setForm(EMPTY_FORM); setEditId(null); setModalVisible(true);};
  const openEdit = item => {
    setForm({contactType: item.contactType || 'EMAIL', value: item.value || item.contactValue || '', isPrimary: item.isPrimary || false});
    setEditId(item.id || item.contactId);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.value) {
      Alert.alert('Validation', 'Contact value is required');
      return;
    }
    setSaving(true);
    try {
      if (editId) {
        await organizationService.updateContact(orgId, editId, form);
      } else {
        await organizationService.createContact(orgId, form);
      }
      setModalVisible(false);
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async contactId => {
    Alert.alert('Delete', 'Remove this contact?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await organizationService.deleteContact(orgId, contactId);
          load();
        } catch (e) {
          Alert.alert('Error', e.message);
        }
      }},
    ]);
  };

  const contactIcon = type => ({'EMAIL': '📧', 'PHONE': '📱', 'FAX': '📠', 'WEBSITE': '🌐'}[type] || '📞');

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
        <Text style={styles.addBtnText}>+ Add Contact</Text>
      </TouchableOpacity>

      <FlatList
        data={contacts}
        keyExtractor={(item, i) => String(item.id || item.contactId || i)}
        renderItem={({item}) => (
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <Text style={styles.contactIcon}>{contactIcon(item.contactType)}</Text>
              <View style={styles.contactInfo}>
                <Text style={styles.contactType}>{item.contactType}</Text>
                <Text style={styles.contactValue}>{item.value || item.contactValue}</Text>
              </View>
              {item.isPrimary && <View style={styles.primaryBadge}><Text style={styles.primaryText}>Primary</Text></View>}
            </View>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.editBtn} onPress={() => openEdit(item)}>
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item.id || item.contactId)}>
                <Text style={styles.deleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No contacts added yet.</Text>}
      />

      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editId ? 'Edit Contact' : 'Add Contact'}</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Contact Type</Text>
              <View style={styles.typeRow}>
                {['EMAIL', 'PHONE', 'FAX', 'WEBSITE'].map(t => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.typeChip, form.contactType === t && styles.typeChipActive]}
                    onPress={() => setForm(f => ({...f, contactType: t}))}>
                    <Text style={[styles.typeChipText, form.contactType === t && styles.typeChipTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Value *</Text>
              <TextInput
                style={styles.input}
                value={form.value}
                onChangeText={v => setForm(f => ({...f, value: v}))}
                placeholder="Enter contact value"
                keyboardType={form.contactType === 'PHONE' ? 'phone-pad' : 'default'}
                autoCapitalize="none"
              />
            </View>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8', padding: 16},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  addBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 14, alignItems: 'center', marginBottom: 16},
  addBtnText: {color: '#fff', fontWeight: '700', fontSize: 15},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  cardRow: {flexDirection: 'row', alignItems: 'center', marginBottom: 10},
  contactIcon: {fontSize: 24, marginRight: 12},
  contactInfo: {flex: 1},
  contactType: {fontSize: 11, color: '#64748b', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5},
  contactValue: {fontSize: 15, color: '#1e293b', fontWeight: '500', marginTop: 2},
  primaryBadge: {backgroundColor: '#fef9c3', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10},
  primaryText: {fontSize: 11, color: '#854d0e', fontWeight: '600'},
  actions: {flexDirection: 'row', gap: 8},
  editBtn: {backgroundColor: '#e0f2fe', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8},
  editBtnText: {color: '#0284c7', fontWeight: '600', fontSize: 13},
  deleteBtn: {backgroundColor: '#fee2e2', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8},
  deleteBtnText: {color: '#dc2626', fontWeight: '600', fontSize: 13},
  empty: {textAlign: 'center', color: '#94a3b8', marginTop: 40, fontSize: 15},
  modal: {flex: 1, backgroundColor: '#fff'},
  modalHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  modalTitle: {fontSize: 18, fontWeight: '700', color: '#1e293b'},
  closeBtn: {fontSize: 20, color: '#64748b'},
  modalBody: {padding: 16},
  inputGroup: {marginBottom: 16},
  inputLabel: {fontSize: 13, color: '#64748b', fontWeight: '500', marginBottom: 6},
  input: {borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, fontSize: 15, backgroundColor: '#f8fafc'},
  typeRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  typeChip: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0'},
  typeChipActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  typeChipText: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  typeChipTextActive: {color: '#fff'},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 8},
  saveBtnText: {color: '#fff', fontWeight: '700', fontSize: 16},
});

export default OrgContactScreen;
