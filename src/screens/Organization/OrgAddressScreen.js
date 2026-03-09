import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, Modal, TextInput, ScrollView, Switch, RefreshControl,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {organizationService} from '../../services/organizationService';
import {specService} from '../../services/specService';
import DocumentManager from '../../components/DocumentManager';

const EMPTY_FORM = {
  addressLine1: '', addressLine2: '', landmark: '',
  city: '', state: '', country: '', pincode: '',
  addressType: 'PRIMARY', latitude: '', longitude: '', isPrimary: false,
};

// Simple bottom-sheet picker modal
const PickerModal = ({visible, title, options, loading, onSelect, onClose}) => (
  <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <TouchableOpacity style={pickerStyles.overlay} activeOpacity={1} onPress={onClose}>
      <View style={pickerStyles.sheet}>
        <View style={pickerStyles.handle} />
        <Text style={pickerStyles.title}>{title}</Text>
        {loading ? (
          <ActivityIndicator style={{marginVertical: 24}} color="#0f4c75" />
        ) : (
          <FlatList
            data={options}
            keyExtractor={item => String(item.configId)}
            renderItem={({item}) => (
              <TouchableOpacity
                style={pickerStyles.option}
                onPress={() => { onSelect(item); onClose(); }}>
                <Text style={pickerStyles.optionText}>{item.longDesc}</Text>
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={pickerStyles.empty}>No options available</Text>}
            ItemSeparatorComponent={() => <View style={pickerStyles.sep} />}
          />
        )}
      </View>
    </TouchableOpacity>
  </Modal>
);

const pickerStyles = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '60%', paddingBottom: 8},
  handle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  title: {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  option: {paddingHorizontal: 16, paddingVertical: 14},
  optionText: {fontSize: 14, color: '#1e293b', fontWeight: '500'},
  sep: {height: 1, backgroundColor: '#f8fafc', marginHorizontal: 16},
  empty: {textAlign: 'center', color: '#94a3b8', padding: 24},
});

const OrgAddressScreen = () => {
  const {orgId} = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  // Config: countries + states
  const [countryOptions, setCountryOptions] = useState([]);
  const [stateOptions, setStateOptions] = useState([]);
  const [countryLoading, setCountryLoading] = useState(false);
  const [stateLoading, setStateLoading] = useState(false);
  const [countryConfigId, setCountryConfigId] = useState(null);

  // Picker modal state
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showStatePicker, setShowStatePicker] = useState(false);

  useEffect(() => {if (orgId) load();}, [orgId]);

  // Load countries when form modal opens
  useEffect(() => {
    if (!modalVisible || countryOptions.length > 0) return;
    setCountryLoading(true);
    specService.fetchConfigOptions({configType: 'COUNTRY', tenantId: String(orgId)})
      .then(data => setCountryOptions(data || []))
      .finally(() => setCountryLoading(false));
  }, [modalVisible]);

  // Load states when country changes
  useEffect(() => {
    if (!countryConfigId) { setStateOptions([]); return; }
    setStateLoading(true);
    specService.fetchConfigOptions({assoConfigCode: countryConfigId, tenantId: String(orgId)})
      .then(data => setStateOptions(data || []))
      .finally(() => setStateLoading(false));
  }, [countryConfigId]);

  // When editing and countryOptions load, resolve configId from stored shortName
  useEffect(() => {
    if (!modalVisible || !form.country || !countryOptions.length) return;
    const matched = countryOptions.find(o => o.shortName === form.country);
    if (matched && matched.configId !== countryConfigId) {
      setCountryConfigId(matched.configId);
    }
  }, [modalVisible, countryOptions, form.country]);

  const load = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await organizationService.getAddresses(orgId);
      setAddresses(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const openAdd = () => {
    setForm(EMPTY_FORM);
    setEditId(null);
    setCountryConfigId(null);
    setStateOptions([]);
    setModalVisible(true);
  };

  const openEdit = item => {
    setForm({
      addressLine1: item.addressLine1 || '',
      addressLine2: item.addressLine2 || '',
      landmark: item.landmark || '',
      city: item.city || '',
      state: item.state || '',
      country: item.country || '',
      pincode: item.pincode || '',
      addressType: item.addressType || 'PRIMARY',
      latitude: item.latitude != null ? String(item.latitude) : '',
      longitude: item.longitude != null ? String(item.longitude) : '',
      isPrimary: item.isPrimary || false,
    });
    setEditId(item.addressId || item.id);
    setCountryConfigId(null); // resolved by useEffect when countryOptions load
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.addressLine1.trim()) {
      Alert.alert('Validation', 'Address Line 1 is required');
      return;
    }
    if (!form.city.trim()) {
      Alert.alert('Validation', 'City is required');
      return;
    }
    if (!form.country) {
      Alert.alert('Validation', 'Country is required');
      return;
    }
    if (!form.state) {
      Alert.alert('Validation', 'State is required');
      return;
    }
    if (!form.pincode.trim()) {
      Alert.alert('Validation', 'Postal code is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        organizationId: orgId,
        latitude: form.latitude ? parseFloat(form.latitude) : null,
        longitude: form.longitude ? parseFloat(form.longitude) : null,
        createdBy: 'System',
        lastUpdateBy: 'System',
      };
      if (editId) {
        await organizationService.updateAddress(orgId, editId, payload);
      } else {
        await organizationService.createAddress(orgId, payload);
      }
      setModalVisible(false);
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = addressId => {
    Alert.alert('Delete Address', 'Remove this address?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await organizationService.deleteAddress(orgId, addressId);
            load();
          } catch (e) {
            Alert.alert('Error', e.message);
          }
        },
      },
    ]);
  };

  const formatDate = d => {
    if (!d) return '—';
    return d.split('T')[0];
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
        <Text style={styles.addBtnText}>+ Add Address</Text>
      </TouchableOpacity>

      <FlatList
        data={addresses.slice().sort((a, b) => {
          if (a.isPrimary === b.isPrimary) return 0;
          return a.isPrimary ? -1 : 1;
        })}
        keyExtractor={(item, i) => String(item.addressId || item.id || i)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
        renderItem={({item}) => {
          const id = item.addressId || item.id;
          const isExpanded = expandedId === id;
          return (
            <View style={styles.card}>
              {/* Card Header */}
              <TouchableOpacity
                style={styles.cardHeader}
                onPress={() => setExpandedId(isExpanded ? null : id)}
                activeOpacity={0.7}>
                <View style={styles.cardHeaderLeft}>
                  <Text style={styles.addressLine1}>{item.addressLine1 || '—'}</Text>
                  <Text style={styles.addressSubLine}>
                    {[item.city, item.state].filter(Boolean).join(', ')}
                    {item.pincode ? ' - ' + item.pincode : ''}
                  </Text>
                </View>
                <View style={styles.cardHeaderRight}>
                  {item.isPrimary && (
                    <View style={styles.primaryBadge}>
                      <Text style={styles.primaryText}>Primary</Text>
                    </View>
                  )}
                  <Text style={styles.chevron}>{isExpanded ? '▲' : '▼'}</Text>
                </View>
              </TouchableOpacity>

              {isExpanded && (
                <>
                  <View style={styles.divider} />

                  {/* Details */}
                  <View style={styles.detailsGrid}>
                    {item.addressLine2 ? <InfoRow label="Address Line 2" value={item.addressLine2} /> : null}
                    {item.landmark ? <InfoRow label="Landmark" value={item.landmark} /> : null}
                    <InfoRow label="City" value={item.city} />
                    <InfoRow label="State" value={item.state} />
                    <InfoRow label="Country" value={item.country} />
                    <InfoRow label="Postal Code" value={item.pincode} />
                    {item.addressType ? <InfoRow label="Type" value={item.addressType} /> : null}
                    {item.latitude ? <InfoRow label="Latitude" value={String(item.latitude)} /> : null}
                    {item.longitude ? <InfoRow label="Longitude" value={String(item.longitude)} /> : null}
                  </View>

                  {/* Metadata */}
                  {(item.createDts || item.createdBy) && (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaText}>
                        Created {formatDate(item.createDts)}{item.createdBy ? ` by ${item.createdBy}` : ''}
                      </Text>
                      {item.lastUpdatedDts && (
                        <Text style={styles.metaText}>
                          Updated {formatDate(item.lastUpdatedDts)}{item.lastUpdateBy ? ` by ${item.lastUpdateBy}` : ''}
                        </Text>
                      )}
                    </View>
                  )}

                  <View style={styles.divider} />

                  {/* Documents */}
                  <DocumentManager
                    entityType="organization"
                    docRefId={orgId}
                    title="Address Documents"
                    categories={[{key: 'ADDRESS', label: 'Address'}]}
                    fetchAddresses={() => Promise.resolve([item])}
                  />

                  <View style={styles.divider} />

                  {/* Actions */}
                  <View style={styles.actions}>
                    <TouchableOpacity style={styles.editBtn} onPress={() => openEdit(item)}>
                      <Text style={styles.editBtnText}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(id)}>
                      <Text style={styles.deleteBtnText}>Delete</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📍</Text>
            <Text style={styles.emptyText}>No addresses added yet</Text>
          </View>
        }
        contentContainerStyle={{padding: 16, paddingBottom: 40}}
      />

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editId ? 'Edit Address' : 'Add Address'}</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>

            <FormField label="Address Line 1 *" value={form.addressLine1}
              onChangeText={v => setForm(f => ({...f, addressLine1: v}))} />
            <FormField label="Address Line 2" value={form.addressLine2}
              onChangeText={v => setForm(f => ({...f, addressLine2: v}))} />
            <FormField label="Landmark" value={form.landmark}
              onChangeText={v => setForm(f => ({...f, landmark: v}))} />

            {/* Country Picker */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Country *</Text>
              <TouchableOpacity
                style={styles.pickerBtn}
                onPress={() => setShowCountryPicker(true)}>
                <Text style={[styles.pickerBtnText, !form.country && styles.placeholderText]}>
                  {form.country
                    ? (countryOptions.find(o => o.shortName === form.country)?.longDesc || form.country)
                    : 'Select Country'}
                </Text>
                <Text style={styles.pickerArrow}>▾</Text>
              </TouchableOpacity>
            </View>

            {/* State Picker */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>State *</Text>
              <TouchableOpacity
                style={[styles.pickerBtn, !form.country && styles.pickerBtnDisabled]}
                onPress={() => { if (form.country) setShowStatePicker(true); }}
                disabled={!form.country}>
                <Text style={[styles.pickerBtnText, !form.state && styles.placeholderText]}>
                  {form.state
                    ? (stateOptions.find(o => o.shortName === form.state)?.longDesc || form.state)
                    : (!form.country ? 'Select country first' : 'Select State')}
                </Text>
                <Text style={styles.pickerArrow}>{stateLoading ? '...' : '▾'}</Text>
              </TouchableOpacity>
            </View>

            <FormField label="City *" value={form.city}
              onChangeText={v => setForm(f => ({...f, city: v}))} />
            <FormField label="Postal Code *" value={form.pincode}
              onChangeText={v => setForm(f => ({...f, pincode: v}))}
              keyboardType="numeric" maxLength={6} />
            <FormField label="Latitude" value={form.latitude}
              onChangeText={v => setForm(f => ({...f, latitude: v}))}
              keyboardType="decimal-pad" />
            <FormField label="Longitude" value={form.longitude}
              onChangeText={v => setForm(f => ({...f, longitude: v}))}
              keyboardType="decimal-pad" />

            {/* Address Type */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Address Type</Text>
              <View style={styles.chipRow}>
                {['PRIMARY', 'SECONDARY', 'BILLING', 'SHIPPING'].map(t => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.chip, form.addressType === t && styles.chipActive]}
                    onPress={() => setForm(f => ({...f, addressType: t}))}>
                    <Text style={[styles.chipText, form.addressType === t && styles.chipTextActive]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Primary toggle */}
            <View style={styles.switchRow}>
              <Text style={styles.inputLabel}>Set as primary address</Text>
              <Switch
                value={form.isPrimary}
                onValueChange={v => setForm(f => ({...f, isPrimary: v}))}
                trackColor={{true: '#0f4c75'}}
                thumbColor={form.isPrimary ? '#fff' : '#f4f3f4'}
              />
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
              {saving
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.saveBtnText}>{editId ? 'Update Address' : 'Add Address'}</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* Country Picker */}
      <PickerModal
        visible={showCountryPicker}
        title="Select Country"
        options={countryOptions}
        loading={countryLoading}
        onClose={() => setShowCountryPicker(false)}
        onSelect={item => {
          setForm(f => ({...f, country: item.shortName, state: ''}));
          setCountryConfigId(item.configId);
          setStateOptions([]);
        }}
      />

      {/* State Picker */}
      <PickerModal
        visible={showStatePicker}
        title="Select State"
        options={stateOptions}
        loading={stateLoading}
        onClose={() => setShowStatePicker(false)}
        onSelect={item => setForm(f => ({...f, state: item.shortName}))}
      />
    </View>
  );
};

const InfoRow = ({label, value}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '—'}</Text>
  </View>
);

const FormField = ({label, value, onChangeText, keyboardType, maxLength}) => (
  <View style={styles.inputGroup}>
    <Text style={styles.inputLabel}>{label}</Text>
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChangeText}
      placeholder={label}
      placeholderTextColor="#94a3b8"
      keyboardType={keyboardType || 'default'}
      maxLength={maxLength}
    />
  </View>
);

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  addBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 14, alignItems: 'center', margin: 16, marginBottom: 0},
  addBtnText: {color: '#fff', fontWeight: '700', fontSize: 15},
  card: {backgroundColor: '#fff', borderRadius: 12, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2, overflow: 'hidden'},
  cardHeader: {flexDirection: 'row', alignItems: 'center', padding: 14},
  cardHeaderLeft: {flex: 1},
  cardHeaderRight: {flexDirection: 'row', alignItems: 'center', gap: 8},
  addressLine1: {fontSize: 15, fontWeight: '600', color: '#1e293b'},
  addressSubLine: {fontSize: 13, color: '#64748b', marginTop: 2},
  primaryBadge: {backgroundColor: '#fef9c3', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10},
  primaryText: {fontSize: 11, color: '#854d0e', fontWeight: '600'},
  chevron: {fontSize: 12, color: '#94a3b8'},
  divider: {height: 1, backgroundColor: '#f1f5f9'},
  detailsGrid: {padding: 14},
  infoRow: {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f8fafc'},
  infoLabel: {fontSize: 12, color: '#64748b', fontWeight: '500'},
  infoValue: {fontSize: 13, color: '#1e293b', fontWeight: '500', maxWidth: '55%', textAlign: 'right'},
  metaRow: {paddingHorizontal: 14, paddingBottom: 10},
  metaText: {fontSize: 11, color: '#94a3b8'},
  actions: {flexDirection: 'row', gap: 8, padding: 14},
  editBtn: {backgroundColor: '#e0f2fe', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8},
  editBtnText: {color: '#0284c7', fontWeight: '600', fontSize: 13},
  deleteBtn: {backgroundColor: '#fee2e2', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8},
  deleteBtnText: {color: '#dc2626', fontWeight: '600', fontSize: 13},
  emptyContainer: {alignItems: 'center', marginTop: 60},
  emptyIcon: {fontSize: 48, marginBottom: 12},
  emptyText: {fontSize: 16, color: '#94a3b8'},
  // Modal
  modal: {flex: 1, backgroundColor: '#fff'},
  modalHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f4c75', padding: 16, paddingTop: 52},
  modalTitle: {fontSize: 18, fontWeight: '700', color: '#fff'},
  closeBtn: {fontSize: 20, color: '#fff', paddingHorizontal: 8},
  modalBody: {padding: 16, paddingBottom: 40},
  inputGroup: {marginBottom: 16},
  inputLabel: {fontSize: 13, color: '#475569', fontWeight: '600', marginBottom: 6},
  input: {borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, fontSize: 15, color: '#1e293b', backgroundColor: '#f8fafc'},
  pickerBtn: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, backgroundColor: '#f8fafc'},
  pickerBtnDisabled: {opacity: 0.5},
  pickerBtnText: {fontSize: 15, color: '#1e293b', flex: 1},
  placeholderText: {color: '#94a3b8'},
  pickerArrow: {fontSize: 12, color: '#64748b', marginLeft: 8},
  chipRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  chip: {paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0'},
  chipActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  chipText: {fontSize: 12, color: '#475569', fontWeight: '500'},
  chipTextActive: {color: '#fff', fontWeight: '700'},
  switchRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 8},
  saveBtnText: {color: '#fff', fontWeight: '700', fontSize: 16},
});

export default OrgAddressScreen;
