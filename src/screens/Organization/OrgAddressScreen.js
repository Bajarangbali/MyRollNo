import React, {useState, useEffect} from 'react';
import {View, Text, FlatList, TouchableOpacity, StyleSheet, Alert, ActivityIndicator, Modal, TextInput, ScrollView} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {organizationService} from '../../services/organizationService';

const EMPTY_FORM = {addressLine1: '', addressLine2: '', city: '', state: '', country: '', postalCode: ''};

const OrgAddressScreen = () => {
  const {orgId} = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {if (orgId) load();}, [orgId]);

  const load = async () => {
    try {
      setLoading(true);
      const data = await organizationService.getAddresses(orgId);
      setAddresses(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {setForm(EMPTY_FORM); setEditId(null); setModalVisible(true);};
  const openEdit = item => {
    setForm({
      addressLine1: item.addressLine1 || '',
      addressLine2: item.addressLine2 || '',
      city: item.city || '',
      state: item.state || '',
      country: item.country || '',
      postalCode: item.postalCode || '',
    });
    setEditId(item.id || item.addressId);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.addressLine1 || !form.city) {
      Alert.alert('Validation', 'Address Line 1 and City are required');
      return;
    }
    setSaving(true);
    try {
      if (editId) {
        await organizationService.updateAddress(orgId, editId, form);
      } else {
        await organizationService.createAddress(orgId, form);
      }
      setModalVisible(false);
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (addressId) => {
    Alert.alert('Delete', 'Remove this address?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await organizationService.deleteAddress(orgId, addressId);
          load();
        } catch (e) {
          Alert.alert('Error', e.message);
        }
      }},
    ]);
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
        <Text style={styles.addBtnText}>+ Add Address</Text>
      </TouchableOpacity>

      <FlatList
        data={addresses}
        keyExtractor={(item, i) => String(item.id || item.addressId || i)}
        renderItem={({item}) => (
          <View style={styles.card}>
            <Text style={styles.addressLine}>{item.addressLine1}</Text>
            {item.addressLine2 ? <Text style={styles.addressSub}>{item.addressLine2}</Text> : null}
            <Text style={styles.addressSub}>{[item.city, item.state, item.postalCode].filter(Boolean).join(', ')}</Text>
            <Text style={styles.addressSub}>{item.country}</Text>
            <View style={styles.actions}>
              <TouchableOpacity style={styles.editBtn} onPress={() => openEdit(item)}>
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item.id || item.addressId)}>
                <Text style={styles.deleteBtnText}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No addresses added yet.</Text>}
      />

      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editId ? 'Edit Address' : 'Add Address'}</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            {[
              {key: 'addressLine1', label: 'Address Line 1 *'},
              {key: 'addressLine2', label: 'Address Line 2'},
              {key: 'city', label: 'City *'},
              {key: 'state', label: 'State'},
              {key: 'country', label: 'Country'},
              {key: 'postalCode', label: 'Postal Code'},
            ].map(({key, label}) => (
              <View key={key} style={styles.inputGroup}>
                <Text style={styles.inputLabel}>{label}</Text>
                <TextInput
                  style={styles.input}
                  value={form[key]}
                  onChangeText={v => setForm(f => ({...f, [key]: v}))}
                  placeholder={label}
                />
              </View>
            ))}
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
  addressLine: {fontSize: 15, fontWeight: '600', color: '#1e293b', marginBottom: 4},
  addressSub: {fontSize: 13, color: '#64748b', marginBottom: 2},
  actions: {flexDirection: 'row', gap: 8, marginTop: 12},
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
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 8},
  saveBtnText: {color: '#fff', fontWeight: '700', fontSize: 16},
});

export default OrgAddressScreen;
