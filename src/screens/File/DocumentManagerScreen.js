import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, RefreshControl, Modal, TextInput, ScrollView,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {fileService} from '../../services/fileService';

const DOC_TYPES = ['GENERAL', 'CERTIFICATE', 'INVOICE', 'REPORT', 'FORM', 'OTHER'];

const typeIcon = t => ({'CERTIFICATE': '🏅', 'INVOICE': '🧾', 'REPORT': '📊', 'FORM': '📋', 'GENERAL': '📄', 'OTHER': '📎'}[t] || '📄');

const DocumentManagerScreen = () => {
  const {orgId} = useAuth();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState({docName: '', docType: 'GENERAL', description: ''});
  const [saving, setSaving] = useState(false);
  const [filterType, setFilterType] = useState('ALL');

  useEffect(() => {load();}, [orgId]);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const filters = {};
      if (orgId) filters.orgId = orgId;
      if (filterType !== 'ALL') filters.docType = filterType;
      const data = await fileService.fetchDocuments(filters);
      setDocuments(Array.isArray(data) ? data : []);
    } catch (e) {
      // Show empty instead of error for file fetching
      setDocuments([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {load();}, [filterType]);

  const handleUpload = async () => {
    if (!form.docName.trim()) {
      Alert.alert('Validation', 'Document name is required');
      return;
    }
    setSaving(true);
    try {
      await fileService.uploadDocumentWithContent(
        null,
        {
          docName: form.docName,
          docType: form.docType,
          description: form.description,
          orgId,
        },
      );
      setModalVisible(false);
      setForm({docName: '', docType: 'GENERAL', description: ''});
      load();
    } catch (e) {
      Alert.alert('Error', e.message || 'Upload failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (docId) => {
    Alert.alert('Delete Document', 'Are you sure?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await fileService.deleteDocument(docId, orgId);
          load();
        } catch (e) {
          Alert.alert('Error', e.message);
        }
      }},
    ]);
  };

  const filtered = filterType === 'ALL' ? documents : documents.filter(d => d.docType === filterType);

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={styles.container}>
      {/* Filter Chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterBar} contentContainerStyle={{padding: 12, gap: 8}}>
        {['ALL', ...DOC_TYPES].map(type => (
          <TouchableOpacity
            key={type}
            style={[styles.filterChip, filterType === type && styles.filterChipActive]}
            onPress={() => setFilterType(type)}>
            <Text style={[styles.filterChipText, filterType === type && styles.filterChipTextActive]}>{type}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <TouchableOpacity style={styles.uploadBtn} onPress={() => setModalVisible(true)}>
        <Text style={styles.uploadBtnText}>+ Upload Document</Text>
      </TouchableOpacity>

      <FlatList
        data={filtered}
        keyExtractor={(item, i) => String(item.docId || item.id || i)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
        renderItem={({item}) => (
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <Text style={styles.docIcon}>{typeIcon(item.docType)}</Text>
              <View style={styles.docInfo}>
                <Text style={styles.docName}>{item.docName || item.fileName || 'Document'}</Text>
                <Text style={styles.docType}>{item.docType || 'GENERAL'}</Text>
                {item.description && <Text style={styles.docDesc} numberOfLines={1}>{item.description}</Text>}
              </View>
              <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item.docId || item.id)}>
                <Text style={styles.deleteBtnText}>🗑</Text>
              </TouchableOpacity>
            </View>
            {item.createdAt && <Text style={styles.docDate}>📅 {new Date(item.createdAt).toLocaleDateString()}</Text>}
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📁</Text>
            <Text style={styles.emptyText}>No documents found</Text>
            <Text style={styles.emptyHint}>Tap "Upload Document" to add files</Text>
          </View>
        }
        contentContainerStyle={{padding: 16, paddingBottom: 40}}
      />

      {/* Upload Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Upload Document</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Document Name *</Text>
              <TextInput
                style={styles.input}
                value={form.docName}
                onChangeText={v => setForm(f => ({...f, docName: v}))}
                placeholder="Enter document name"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Document Type</Text>
              <View style={styles.typeRow}>
                {DOC_TYPES.map(t => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.typeChip, form.docType === t && styles.typeChipActive]}
                    onPress={() => setForm(f => ({...f, docType: t}))}>
                    <Text style={[styles.typeChipText, form.docType === t && styles.typeChipTextActive]}>
                      {typeIcon(t)} {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Description</Text>
              <TextInput
                style={[styles.input, {height: 80, textAlignVertical: 'top'}]}
                value={form.description}
                onChangeText={v => setForm(f => ({...f, description: v}))}
                placeholder="Optional description"
                multiline
              />
            </View>

            <View style={styles.fileHint}>
              <Text style={styles.fileHintText}>📎 File attachment coming soon</Text>
              <Text style={styles.fileHintSub}>Document metadata will be saved</Text>
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={handleUpload} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save Document</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center'},
  filterBar: {backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', maxHeight: 56},
  filterChip: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0'},
  filterChipActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  filterChipText: {fontSize: 12, color: '#64748b', fontWeight: '500'},
  filterChipTextActive: {color: '#fff'},
  uploadBtn: {backgroundColor: '#0f4c75', margin: 16, marginBottom: 8, borderRadius: 10, padding: 14, alignItems: 'center'},
  uploadBtnText: {color: '#fff', fontWeight: '700', fontSize: 15},
  card: {backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  cardRow: {flexDirection: 'row', alignItems: 'center'},
  docIcon: {fontSize: 28, marginRight: 12},
  docInfo: {flex: 1},
  docName: {fontSize: 15, fontWeight: '600', color: '#1e293b'},
  docType: {fontSize: 11, color: '#64748b', fontWeight: '500', textTransform: 'uppercase', marginTop: 2},
  docDesc: {fontSize: 12, color: '#94a3b8', marginTop: 2},
  docDate: {fontSize: 12, color: '#94a3b8', marginTop: 6},
  deleteBtn: {padding: 8},
  deleteBtnText: {fontSize: 18},
  emptyContainer: {alignItems: 'center', marginTop: 80},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8', marginBottom: 8},
  emptyHint: {fontSize: 13, color: '#cbd5e1'},
  modal: {flex: 1, backgroundColor: '#fff'},
  modalHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  modalTitle: {fontSize: 18, fontWeight: '700', color: '#1e293b'},
  closeBtn: {fontSize: 20, color: '#64748b'},
  modalBody: {padding: 16},
  inputGroup: {marginBottom: 16},
  inputLabel: {fontSize: 13, color: '#64748b', fontWeight: '500', marginBottom: 6},
  input: {borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, fontSize: 15, backgroundColor: '#f8fafc'},
  typeRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  typeChip: {paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0'},
  typeChipActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  typeChipText: {fontSize: 12, color: '#64748b', fontWeight: '500'},
  typeChipTextActive: {color: '#fff'},
  fileHint: {backgroundColor: '#f8fafc', borderRadius: 10, padding: 16, alignItems: 'center', marginBottom: 16},
  fileHintText: {fontSize: 14, color: '#64748b', fontWeight: '600'},
  fileHintSub: {fontSize: 12, color: '#94a3b8', marginTop: 4},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center'},
  saveBtnText: {color: '#fff', fontWeight: '700', fontSize: 16},
});

export default DocumentManagerScreen;
