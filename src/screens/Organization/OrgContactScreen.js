import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, Modal, TextInput, ScrollView, Switch, RefreshControl,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {organizationService} from '../../services/organizationService';
import {specService} from '../../services/specService';
import DocumentManager from '../../components/DocumentManager';

const EMPTY_FORM = {contactType: '', contactValue: '', description: '', isPrimary: false};

const CONTACT_ICONS = {EMAIL: '📧', MOBILE: '📱', LANDLINE: '☎️', FAX: '📠', WEBSITE: '🌐'};
const getContactIcon = type => {
  const key = type?.toUpperCase();
  return CONTACT_ICONS[key] || '📞';
};

const getKeyboardType = shortName => {
  if (shortName === 'EMAIL') return 'email-address';
  if (shortName === 'MOBILE' || shortName === 'LANDLINE') return 'phone-pad';
  return 'default';
};

const OrgContactScreen = () => {
  const {orgId} = useAuth();
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  // Config: contact types
  const [contactTypeOptions, setContactTypeOptions] = useState([]);
  const [contactTypeLoading, setContactTypeLoading] = useState(false);

  // Picker modal
  const [showTypePicker, setShowTypePicker] = useState(false);

  useEffect(() => {if (orgId) load();}, [orgId]);

  // Load contact types when modal opens
  useEffect(() => {
    if (!modalVisible || contactTypeOptions.length > 0) return;
    setContactTypeLoading(true);
    specService.fetchConfigOptions({configType: 'ORGANIZATION.CONTACT_TYPE', tenantId: String(orgId)})
      .then(data => setContactTypeOptions(data || []))
      .finally(() => setContactTypeLoading(false));
  }, [modalVisible]);

  const load = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await organizationService.getContacts(orgId);
      setContacts(Array.isArray(data) ? data : []);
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
    setModalVisible(true);
  };

  const openEdit = item => {
    setForm({
      contactType: item.contactType || '',
      contactValue: item.contactValue || item.value || '',
      description: item.description || '',
      isPrimary: item.isPrimary || false,
    });
    setEditId(item.contactId || item.id);
    setModalVisible(true);
  };

  const getSelectedTypeShortName = () => {
    const option = contactTypeOptions.find(o => o.longDesc === form.contactType);
    return option?.shortName || form.contactType?.toUpperCase() || '';
  };

  const validateContact = () => {
    if (!form.contactType) { Alert.alert('Validation', 'Contact type is required'); return false; }
    if (!form.contactValue.trim()) { Alert.alert('Validation', 'Contact value is required'); return false; }
    const shortName = getSelectedTypeShortName();
    if (shortName === 'EMAIL') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactValue)) {
        Alert.alert('Validation', 'Invalid email format (e.g., user@example.com)');
        return false;
      }
    } else if (shortName === 'MOBILE') {
      if (!/^\+?[0-9]{10,15}$/.test(form.contactValue.replace(/[\s-]/g, ''))) {
        Alert.alert('Validation', 'Invalid mobile number (10-15 digits)');
        return false;
      }
    } else if (shortName === 'LANDLINE') {
      if (!/^[0-9]{6,15}$/.test(form.contactValue.replace(/[\s\-()]/g, ''))) {
        Alert.alert('Validation', 'Invalid landline number (6-15 digits)');
        return false;
      }
    }
    return true;
  };

  const handleSave = async () => {
    if (!validateContact()) return;
    setSaving(true);
    try {
      const payload = {
        contactType: form.contactType,
        contactValue: form.contactValue.trim(),
        description: form.description,
        isPrimary: form.isPrimary,
        organizationId: orgId,
        createdBy: 'System',
        lastUpdateBy: 'System',
      };
      if (editId) {
        await organizationService.updateContact(orgId, editId, payload);
      } else {
        await organizationService.createContact(orgId, payload);
      }
      setModalVisible(false);
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = contactId => {
    Alert.alert('Delete Contact', 'Remove this contact?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await organizationService.deleteContact(orgId, contactId);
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
        <Text style={styles.addBtnText}>+ Add Contact</Text>
      </TouchableOpacity>

      <FlatList
        data={contacts.slice().sort((a, b) => {
          if (a.isPrimary === b.isPrimary) return 0;
          return a.isPrimary ? -1 : 1;
        })}
        keyExtractor={(item, i) => String(item.contactId || item.id || i)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
        renderItem={({item}) => {
          const id = item.contactId || item.id;
          const isExpanded = expandedId === id;
          const icon = getContactIcon(item.contactType);
          const value = item.contactValue || item.value || '—';
          return (
            <View style={styles.card}>
              {/* Card Header */}
              <TouchableOpacity
                style={styles.cardHeader}
                onPress={() => setExpandedId(isExpanded ? null : id)}
                activeOpacity={0.7}>
                <Text style={styles.contactIconLarge}>{icon}</Text>
                <View style={styles.contactHeaderInfo}>
                  <Text style={styles.contactType}>{item.contactType || '—'}</Text>
                  <Text style={styles.contactValue} numberOfLines={1}>{value}</Text>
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

                  <View style={styles.detailsGrid}>
                    <InfoRow label="Contact Type" value={item.contactType} />
                    <InfoRow label="Contact Value" value={value} />
                    {item.description ? <InfoRow label="Description" value={item.description} /> : null}
                    <InfoRow label="Primary" value={item.isPrimary ? 'Yes' : 'No'} />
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
                    title="Contact Documents"
                    categories={[{key: 'CONTACT', label: 'Contact'}]}
                    fetchContacts={() => Promise.resolve([item])}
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
            <Text style={styles.emptyIcon}>📞</Text>
            <Text style={styles.emptyText}>No contacts added yet</Text>
          </View>
        }
        contentContainerStyle={{padding: 16, paddingBottom: 40}}
      />

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editId ? 'Edit Contact' : 'Add Contact'}</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>

            {/* Contact Type Picker */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Contact Type *</Text>
              <TouchableOpacity
                style={styles.pickerBtn}
                onPress={() => setShowTypePicker(true)}>
                <Text style={[styles.pickerBtnText, !form.contactType && styles.placeholderText]}>
                  {form.contactType || 'Select Contact Type'}
                </Text>
                <Text style={styles.pickerArrow}>{contactTypeLoading ? '...' : '▾'}</Text>
              </TouchableOpacity>
            </View>

            {/* Contact Value */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Contact Value *
                {form.contactType ? (
                  <Text style={styles.hintText}>
                    {'  '}
                    {getSelectedTypeShortName() === 'EMAIL' ? '(e.g., user@example.com)'
                      : getSelectedTypeShortName() === 'MOBILE' ? '(e.g., +919876543210)'
                      : getSelectedTypeShortName() === 'LANDLINE' ? '(e.g., 04012345678)'
                      : ''}
                  </Text>
                ) : null}
              </Text>
              <TextInput
                style={styles.input}
                value={form.contactValue}
                onChangeText={v => setForm(f => ({...f, contactValue: v}))}
                placeholder="Enter contact value"
                placeholderTextColor="#94a3b8"
                keyboardType={getKeyboardType(getSelectedTypeShortName())}
                autoCapitalize="none"
              />
            </View>

            {/* Description */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Description</Text>
              <TextInput
                style={[styles.input, {height: 80, textAlignVertical: 'top'}]}
                value={form.description}
                onChangeText={v => setForm(f => ({...f, description: v}))}
                placeholder="Optional description"
                placeholderTextColor="#94a3b8"
                multiline
              />
            </View>

            {/* Primary toggle */}
            <View style={styles.switchRow}>
              <Text style={styles.inputLabel}>Set as primary contact</Text>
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
                : <Text style={styles.saveBtnText}>{editId ? 'Update Contact' : 'Add Contact'}</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      {/* Contact Type Picker */}
      <Modal visible={showTypePicker} transparent animationType="slide" onRequestClose={() => setShowTypePicker(false)}>
        <TouchableOpacity style={pickerOverlayStyles.overlay} activeOpacity={1} onPress={() => setShowTypePicker(false)}>
          <View style={pickerOverlayStyles.sheet}>
            <View style={pickerOverlayStyles.handle} />
            <Text style={pickerOverlayStyles.title}>Select Contact Type</Text>
            {contactTypeLoading ? (
              <ActivityIndicator style={{marginVertical: 24}} color="#0f4c75" />
            ) : (
              <FlatList
                data={contactTypeOptions}
                keyExtractor={item => String(item.configId)}
                renderItem={({item}) => (
                  <TouchableOpacity
                    style={pickerOverlayStyles.option}
                    onPress={() => {
                      setForm(f => ({...f, contactType: item.longDesc, contactValue: ''}));
                      setShowTypePicker(false);
                    }}>
                    <Text style={pickerOverlayStyles.optionIcon}>{getContactIcon(item.shortName)}</Text>
                    <Text style={pickerOverlayStyles.optionText}>{item.longDesc}</Text>
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => <View style={pickerOverlayStyles.sep} />}
                ListEmptyComponent={<Text style={pickerOverlayStyles.empty}>No contact types available</Text>}
              />
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const InfoRow = ({label, value}) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value || '—'}</Text>
  </View>
);

const pickerOverlayStyles = StyleSheet.create({
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '55%', paddingBottom: 8},
  handle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  title: {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  option: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14},
  optionIcon: {fontSize: 20, marginRight: 12},
  optionText: {fontSize: 14, color: '#1e293b', fontWeight: '500'},
  sep: {height: 1, backgroundColor: '#f8fafc', marginHorizontal: 16},
  empty: {textAlign: 'center', color: '#94a3b8', padding: 24},
});

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  addBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 14, alignItems: 'center', margin: 16, marginBottom: 0},
  addBtnText: {color: '#fff', fontWeight: '700', fontSize: 15},
  card: {backgroundColor: '#fff', borderRadius: 12, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2, overflow: 'hidden'},
  cardHeader: {flexDirection: 'row', alignItems: 'center', padding: 14},
  cardHeaderRight: {flexDirection: 'row', alignItems: 'center', gap: 8},
  contactIconLarge: {fontSize: 24, marginRight: 12},
  contactHeaderInfo: {flex: 1},
  contactType: {fontSize: 11, color: '#64748b', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5},
  contactValue: {fontSize: 15, color: '#1e293b', fontWeight: '500', marginTop: 2},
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
  hintText: {fontSize: 11, color: '#94a3b8', fontWeight: '400'},
  input: {borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, fontSize: 15, color: '#1e293b', backgroundColor: '#f8fafc'},
  pickerBtn: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, backgroundColor: '#f8fafc'},
  pickerBtnText: {fontSize: 15, color: '#1e293b', flex: 1},
  placeholderText: {color: '#94a3b8'},
  pickerArrow: {fontSize: 12, color: '#64748b', marginLeft: 8},
  switchRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 8},
  saveBtnText: {color: '#fff', fontWeight: '700', fontSize: 16},
});

export default OrgContactScreen;
