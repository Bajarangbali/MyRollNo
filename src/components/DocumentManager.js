import React, {useState, useEffect, useCallback} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  ScrollView,
  Platform,
} from 'react-native';
import DocumentPicker from 'react-native-document-picker';
import {WebView} from 'react-native-webview';
import ReactNativeBlobUtil from 'react-native-blob-util';
import {useAuth} from '../context/AuthContext';
import {fileService} from '../services/fileService';
import {specService} from '../services/specService';

const ALL_CATEGORIES = [
  {key: 'PROFILE', label: 'Profile'},
  {key: 'CONTACT', label: 'Contact'},
  {key: 'ADDRESS', label: 'Address'},
];


const DOC_TYPES = ['GENERAL', 'CERTIFICATE', 'INVOICE', 'REPORT', 'FORM', 'OTHER'];

const FILE_ICONS = {
  pdf: '📄', jpg: '🖼️', jpeg: '🖼️', png: '🖼️',
  doc: '📝', docx: '📝', xls: '📊', xlsx: '📊', default: '📎',
};

const getFileExt = name => (name || '').split('.').pop().toLowerCase();
const getFileIcon = name => FILE_ICONS[getFileExt(name)] || FILE_ICONS.default;
const formatDate = iso => {
  if (!iso) return 'N/A';
  try { return new Date(iso).toLocaleDateString('en-US', {year: 'numeric', month: 'short', day: 'numeric'}); }
  catch { return iso; }
};

const MIME_TYPES = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const getMimeType = name => MIME_TYPES[getFileExt(name)] || 'application/octet-stream';
const isImage = name => ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(getFileExt(name));

const getContactIcon = type => ({'EMAIL': '📧', 'PHONE': '📱', 'FAX': '📠', 'WEBSITE': '🌐'}[type] || '📞');
const getContactLabel = item => `${getContactIcon(item.contactType)} ${item.value || item.contactValue || ''}`;
const getAddressLabel = item => `📍 ${item.addressLine1}${item.city ? ', ' + item.city : ''}`;

/**
 * Reusable DocumentManager — embeds inline in any entity screen.
 *
 * Props:
 *   entityType:       'organization' | 'branch' | 'student' | 'teacher'
 *   docRefId:         the entity's primary ID
 *   title:            section heading (default 'Documents')
 *   defaultCategory:  which tab to open on mount (default 'PROFILE')
 *   fetchContacts:    optional async fn () => Contact[] — provides contacts for this entity
 *   fetchAddresses:   optional async fn () => Address[] — provides addresses for this entity
 */
const DocumentManager = ({
  entityType,
  docRefId,
  title = 'Documents',
  defaultCategory = 'PROFILE',
  categories = ALL_CATEGORIES,
  fetchContacts,
  fetchAddresses,
}) => {
  const {orgId} = useAuth();
  const [activeCategory, setActiveCategory] = useState(categories[0]?.key || defaultCategory);
  const [allDocs, setAllDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [pickedFile, setPickedFile] = useState(null);
  const [displayName, setDisplayName] = useState('');
  const [docType, setDocType] = useState('GENERAL');

  // Document viewer state
  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerDoc, setViewerDoc] = useState(null);
  const [viewerBase64, setViewerBase64] = useState(null);
  const [viewerLoading, setViewerLoading] = useState(false);

  // Contact / Address selector state
  const [contacts, setContacts] = useState([]);
  const [selectedContact, setSelectedContact] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [loadingEntities, setLoadingEntities] = useState(false);

  // Category config IDs from spec API (e.g. {PROFILE: 42, CONTACT: 43, ADDRESS: 44})
  const [categoryIds, setCategoryIds] = useState({});

  // Fetch categoryId for each visible category on mount
  useEffect(() => {
    if (!entityType || !orgId) return;
    const configType = `${entityType.toUpperCase()}.CATEGORY`;
    Promise.all(
      categories.map(cat =>
        specService.fetchConfigOptions({configType, ShortDesc: cat.key, tenantId: String(orgId)})
          .then(data => ({key: cat.key, configId: data?.[0]?.configId || null}))
          .catch(() => ({key: cat.key, configId: null}))
      )
    ).then(results => {
      const map = {};
      results.forEach(r => { if (r.configId) map[r.key] = r.configId; });
      setCategoryIds(map);
    });
  }, [entityType, orgId]); // eslint-disable-line react-hooks/exhaustive-deps

  const buildFilters = useCallback((category, contactId, addressId) => {
    // The API uses docRefId as the entity-specific ID:
    //   PROFILE  → docRefId = org/branch/entity ID
    //   CONTACT  → docRefId = contactId
    //   ADDRESS  → docRefId = addressId
    const entityId = docRefId;
    const refId =
      category === 'CONTACT' && contactId ? contactId :
      category === 'ADDRESS' && addressId ? addressId :
      entityId;

    // category string casing must match what the web app sends
    const categoryStr =
      category === 'PROFILE'  ? 'PROFILE' :
      category === 'ADDRESS'  ? 'Address' :
      category === 'CONTACT'  ? 'Contact' :
      category;

    const filters = {orgId};
    if (entityType === 'organization') filters.orgId = entityId;
    else if (entityType === 'branch')  filters.branchId = entityId;
    else if (entityType === 'student') filters.studentId = entityId;
    else if (entityType === 'teacher') filters.teacherId = entityId;

    filters.docRefId = refId;
    filters.category = categoryStr;

    if (categoryIds[category]) {
      filters.categoryId = categoryIds[category];
      filters.categoryName = category;
    }

    if (category === 'PROFILE') {
      filters.profileId = entityId;
    } else if (category === 'CONTACT' && contactId) {
      filters.contactId = contactId;
    } else if (category === 'ADDRESS' && addressId) {
      filters.addressId = addressId;
    }

    return filters;
  }, [entityType, docRefId, orgId, categoryIds]);

  const fetchDocs = useCallback(async (category, contactId, addressId) => {
    if (!orgId || !docRefId) { setLoading(false); return; }
    // Don't fetch until a contact/address is selected
    if (category === 'CONTACT' && !contactId) { setAllDocs([]); setLoading(false); return; }
    if (category === 'ADDRESS' && !addressId)  { setAllDocs([]); setLoading(false); return; }
    try {
      setLoading(true);
      const data = await fileService.fetchDocuments(buildFilters(category, contactId, addressId));
      setAllDocs(Array.isArray(data) ? data : []);
    } catch {
      setAllDocs([]);
    } finally {
      setLoading(false);
    }
  }, [buildFilters, orgId, docRefId]);

  // Load contacts/addresses when the relevant tab becomes active (only once)
  useEffect(() => {
    if (activeCategory === 'CONTACT' && fetchContacts && contacts.length === 0) {
      setLoadingEntities(true);
      fetchContacts()
        .then(data => {
          const list = Array.isArray(data) ? data : [];
          setContacts(list);
          if (list.length > 0) setSelectedContact(list[0]);
        })
        .catch(() => {})
        .finally(() => setLoadingEntities(false));
    }
    if (activeCategory === 'ADDRESS' && fetchAddresses && addresses.length === 0) {
      setLoadingEntities(true);
      fetchAddresses()
        .then(data => {
          const list = Array.isArray(data) ? data : [];
          setAddresses(list);
          if (list.length > 0) setSelectedAddress(list[0]);
        })
        .catch(() => {})
        .finally(() => setLoadingEntities(false));
    }
  }, [activeCategory]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch docs whenever category or selected contact/address changes
  useEffect(() => {
    const cId = selectedContact
      ? (selectedContact.branchContactId || selectedContact.id || selectedContact.contactId)
      : null;
    const aId = selectedAddress
      ? (selectedAddress.branchAddressId || selectedAddress.id || selectedAddress.addressId)
      : null;
    fetchDocs(activeCategory, cId, aId);
  }, [activeCategory, selectedContact, selectedAddress, fetchDocs]);

  const handleViewDoc = async doc => {
    if (isImage(doc.docName)) {
      // Images: show inline in our viewer modal
      setViewerDoc(doc);
      setViewerBase64(null);
      setViewerVisible(true);
      setViewerLoading(true);
      try {
        const result = await fileService.getDocumentContent(doc.docId, orgId);
        const base64 = typeof result === 'string' ? result : (result?.content || result?.data || result?.base64 || null);
        if (!base64) throw new Error('No content returned from server.');
        setViewerBase64(base64);
      } catch (e) {
        Alert.alert('Preview Error', e?.message || 'Could not load document.');
        setViewerVisible(false);
      } finally {
        setViewerLoading(false);
      }
    } else {
      // PDFs and other files: save to temp file and open with system app
      setViewerDoc(doc);
      setViewerLoading(true);
      try {
        const result = await fileService.getDocumentContent(doc.docId, orgId);
        const base64 = typeof result === 'string' ? result : (result?.content || result?.data || result?.base64 || null);
        if (!base64) throw new Error('No content returned from server.');

        const ext = getFileExt(doc.docName) || 'pdf';
        const mime = getMimeType(doc.docName);
        const fileName = `${doc.docId}.${ext}`;
        const dirs = ReactNativeBlobUtil.fs.dirs;
        const path = `${dirs.CacheDir}/${fileName}`;

        await ReactNativeBlobUtil.fs.writeFile(path, base64, 'base64');

        if (Platform.OS === 'android') {
          await ReactNativeBlobUtil.android.actionViewIntent(path, mime);
        } else {
          await ReactNativeBlobUtil.ios.openDocument(path);
        }
      } catch (e) {
        Alert.alert('Open Error', e?.message || 'Could not open document.');
      } finally {
        setViewerLoading(false);
        setViewerDoc(null);
      }
    }
  };

  const handlePickFile = async () => {
    try {
      const res = await DocumentPicker.pick({
        type: [DocumentPicker.types.allFiles],
        allowMultiSelection: false,
      });
      const file = res[0];
      setPickedFile(file);
      setDisplayName(file.name.replace(/\.[^/.]+$/, ''));
      setModalVisible(true);
    } catch (e) {
      if (!DocumentPicker.isCancel(e)) {
        Alert.alert('Error', 'Could not open file picker.');
      }
    }
  };

  const handleUpload = async () => {
    if (!displayName.trim()) {
      Alert.alert('Validation', 'Display name is required.');
      return;
    }
    setUploading(true);
    try {
      const cId = selectedContact
        ? (selectedContact.branchContactId || selectedContact.contactId || selectedContact.id)
        : null;
      const aId = selectedAddress
        ? (selectedAddress.branchAddressId || selectedAddress.addressId || selectedAddress.id)
        : null;

      // docRefId for upload must match what the API stores — contact/address ID for those categories
      const uploadRefId =
        activeCategory === 'CONTACT' && cId ? cId :
        activeCategory === 'ADDRESS' && aId ? aId :
        docRefId;

      const categoryStr =
        activeCategory === 'PROFILE' ? 'PROFILE' :
        activeCategory === 'ADDRESS' ? 'Address' :
        activeCategory === 'CONTACT' ? 'Contact' :
        activeCategory;

      const metaData = {
        docDisplayName: displayName.trim(),
        docName: pickedFile.name,
        docRefId: uploadRefId,
        docType,
        docTypeId: docType,
        categoryName: categoryStr,
        ...(categoryIds[activeCategory] && {categoryId: categoryIds[activeCategory]}),
        sentBy: 'mobile',
        recdDts: new Date().toISOString().split('T')[0],
        recdMode: 'upload',
        isRedacted: 'No',
        createdBy: 'System',
        lastUpdateBy: 'System',
        orgId,
        ...(entityType === 'organization' && {orgId: docRefId}),
        ...(entityType === 'branch'       && {branchId: docRefId}),
        ...(entityType === 'student'      && {studentId: docRefId}),
        ...(entityType === 'teacher'      && {teacherId: docRefId}),
        ...(activeCategory === 'CONTACT' && cId && {contactId: cId}),
        ...(activeCategory === 'ADDRESS' && aId && {addressId: aId}),
      };

      const rnFile = {
        uri: Platform.OS === 'ios' ? pickedFile.uri.replace('file://', '') : pickedFile.uri,
        name: pickedFile.name,
        type: pickedFile.type || 'application/octet-stream',
      };

      const created = await fileService.uploadDocumentWithContent(rnFile, metaData);
      // Inject categoryName so client-side filter works immediately
      setAllDocs(prev => [...prev, {...created, categoryName: activeCategory}]);
      closeModal();
      Alert.alert('Success', 'Document uploaded successfully.');
    } catch (e) {
      Alert.alert('Upload Failed', e.message || 'Could not upload document.');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = doc => {
    Alert.alert(
      'Delete Document',
      `Delete "${doc.docDisplayName}"? This cannot be undone.`,
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'Delete', style: 'destructive',
          onPress: async () => {
            try {
              await fileService.deleteDocument(doc.docId, orgId);
              setAllDocs(prev => prev.filter(d => d.docId !== doc.docId));
            } catch (e) {
              Alert.alert('Error', e.message || 'Could not delete document.');
            }
          },
        },
      ],
    );
  };

  const closeModal = () => {
    setModalVisible(false);
    setPickedFile(null);
    setDisplayName('');
    setDocType('GENERAL');
  };

  return (
    <View style={styles.container}>
      {/* Section header */}
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <TouchableOpacity style={styles.uploadBtn} onPress={handlePickFile}>
          <Text style={styles.uploadBtnText}>+ Upload</Text>
        </TouchableOpacity>
      </View>

      {/* Category tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabsContent}>
        {categories.map(cat => {
          const count = allDocs.filter(d => {
            const c = d.categoryName?.toUpperCase() || 'PROFILE';
            return c === cat.key;
          }).length;
          return (
            <TouchableOpacity
              key={cat.key}
              style={[styles.tab, activeCategory === cat.key && styles.tabActive]}
              onPress={() => setActiveCategory(cat.key)}>
              <Text style={[styles.tabText, activeCategory === cat.key && styles.tabTextActive]}>
                {cat.label}
              </Text>
              {count > 0 && (
                <View style={[styles.tabBadge, activeCategory === cat.key && styles.tabBadgeActive]}>
                  <Text style={[styles.tabBadgeText, activeCategory === cat.key && styles.tabBadgeTextActive]}>
                    {count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Contact selector — shown only on Contact tab */}
      {activeCategory === 'CONTACT' && (
        loadingEntities ? (
          <View style={styles.center}><ActivityIndicator color="#0f4c75" /></View>
        ) : contacts.length === 0 ? (
          <View style={styles.entityEmpty}>
            <Text style={styles.entityEmptyText}>No contacts found for this entity.</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.entityScroll}
            contentContainerStyle={styles.entityScrollContent}>
            {contacts.map(c => {
              const id = c.branchContactId || c.id || c.contactId;
              const selId = selectedContact ? (selectedContact.branchContactId || selectedContact.id || selectedContact.contactId) : null;
              const isActive = id === selId;
              return (
                <TouchableOpacity
                  key={String(id)}
                  style={[styles.entityChip, isActive && styles.entityChipActive]}
                  onPress={() => setSelectedContact(c)}>
                  <Text style={[styles.entityChipText, isActive && styles.entityChipTextActive]}>
                    {getContactLabel(c)}
                  </Text>
                  {c.isPrimary && (
                    <Text style={[styles.entityChipSub, isActive && styles.entityChipSubActive]}>
                      Primary
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )
      )}

      {/* Address selector — shown only on Address tab */}
      {activeCategory === 'ADDRESS' && (
        loadingEntities ? (
          <View style={styles.center}><ActivityIndicator color="#0f4c75" /></View>
        ) : addresses.length === 0 ? (
          <View style={styles.entityEmpty}>
            <Text style={styles.entityEmptyText}>No addresses found for this entity.</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.entityScroll}
            contentContainerStyle={styles.entityScrollContent}>
            {addresses.map(a => {
              const id = a.branchAddressId || a.id || a.addressId;
              const selId = selectedAddress ? (selectedAddress.branchAddressId || selectedAddress.id || selectedAddress.addressId) : null;
              const isActive = id === selId;
              return (
                <TouchableOpacity
                  key={String(id)}
                  style={[styles.entityChip, isActive && styles.entityChipActive]}
                  onPress={() => setSelectedAddress(a)}>
                  <Text style={[styles.entityChipText, isActive && styles.entityChipTextActive]}>
                    {getAddressLabel(a)}
                  </Text>
                  {a.city ? (
                    <Text style={[styles.entityChipSub, isActive && styles.entityChipSubActive]}>
                      {[a.city, a.state].filter(Boolean).join(', ')}
                    </Text>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )
      )}

      {/* Document list */}
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#0f4c75" />
        </View>
      ) : (activeCategory === 'CONTACT' && !selectedContact) ||
         (activeCategory === 'ADDRESS' && !selectedAddress) ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Select a {activeCategory === 'CONTACT' ? 'contact' : 'address'} above to view its documents.
          </Text>
        </View>
      ) : allDocs.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            No {categories.find(c => c.key === activeCategory)?.label} documents yet.
          </Text>
          <TouchableOpacity onPress={handlePickFile}>
            <Text style={styles.emptyLink}>Upload your first document</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={allDocs}
          keyExtractor={d => String(d.docId)}
          scrollEnabled={false}
          renderItem={({item}) => (
            <View style={styles.docRow}>
              <Text style={styles.docIcon}>{getFileIcon(item.docName)}</Text>
              <View style={styles.docInfo}>
                <Text style={styles.docName} numberOfLines={1}>{item.docDisplayName}</Text>
                <Text style={styles.docMeta}>
                  {item.docTypeId || 'GENERAL'} · {formatDate(item.recdDts)}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.viewBtn}
                onPress={() => handleViewDoc(item)}
                disabled={viewerLoading && viewerDoc?.docId === item.docId}>
                {viewerLoading && viewerDoc?.docId === item.docId
                  ? <ActivityIndicator size="small" color="#0f4c75" />
                  : <Text style={styles.viewBtnText}>👁</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item)}>
                <Text style={styles.deleteBtnText}>🗑</Text>
              </TouchableOpacity>
            </View>
          )}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
        />
      )}

      {/* Document Viewer Modal */}
      <Modal visible={viewerVisible} animationType="slide" onRequestClose={() => setViewerVisible(false)}>
        <View style={styles.viewerContainer}>
          <View style={styles.viewerHeader}>
            <Text style={styles.viewerTitle} numberOfLines={1}>
              {viewerDoc?.docDisplayName || 'Document'}
            </Text>
            <TouchableOpacity onPress={() => setViewerVisible(false)} style={styles.viewerClose}>
              <Text style={styles.viewerCloseText}>✕</Text>
            </TouchableOpacity>
          </View>

          {viewerLoading ? (
            <View style={styles.viewerCenter}>
              <ActivityIndicator size="large" color="#0f4c75" />
              <Text style={styles.viewerLoadingText}>Loading document...</Text>
            </View>
          ) : viewerBase64 ? (
            isImage(viewerDoc?.docName) ? (
              // Show images directly
              <View style={styles.viewerCenter}>
                <View style={styles.imageWrapper}>
                  <WebView
                    source={{
                      html: `<html><body style="margin:0;background:#000;display:flex;align-items:center;justify-content:center;height:100vh"><img src="data:${getMimeType(viewerDoc.docName)};base64,${viewerBase64}" style="max-width:100%;max-height:100vh;object-fit:contain"/></body></html>`,
                    }}
                    style={{flex: 1}}
                    scalesPageToFit
                  />
                </View>
              </View>
            ) : (
              // Show PDFs and other files in WebView
              <WebView
                source={{
                  uri: `data:${getMimeType(viewerDoc?.docName)};base64,${viewerBase64}`,
                }}
                style={{flex: 1}}
                scalesPageToFit
                originWhitelist={['*']}
                onError={() => Alert.alert('Error', 'Cannot preview this file type.')}
              />
            )
          ) : null}
        </View>
      </Modal>

      {/* Upload Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={closeModal}>
        <View style={styles.overlay}>
          <View style={styles.modal}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Upload Document</Text>
                <Text style={styles.modalSubtitle}>
                  Category: {categories.find(c => c.key === activeCategory)?.label}
                </Text>
              </View>
              <TouchableOpacity onPress={closeModal}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalBody}>
              {pickedFile && (
                <View style={styles.fileChip}>
                  <Text style={styles.fileChipIcon}>{getFileIcon(pickedFile.name)}</Text>
                  <View style={{flex: 1}}>
                    <Text style={styles.fileChipName} numberOfLines={1}>{pickedFile.name}</Text>
                    <Text style={styles.fileChipSize}>
                      {((pickedFile.size || 0) / 1024 / 1024).toFixed(2)} MB
                    </Text>
                  </View>
                </View>
              )}

              <Text style={styles.fieldLabel}>Display Name *</Text>
              <TextInput
                style={styles.input}
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Enter document display name"
                placeholderTextColor="#94a3b8"
              />

              <Text style={styles.fieldLabel}>Document Type</Text>
              <View style={styles.typeGrid}>
                {DOC_TYPES.map(t => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.typeChip, docType === t && styles.typeChipActive]}
                    onPress={() => setDocType(t)}>
                    <Text style={[styles.typeChipText, docType === t && styles.typeChipTextActive]}>
                      {t}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={closeModal}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmBtn, uploading && styles.confirmBtnDisabled]}
                onPress={handleUpload}
                disabled={uploading}>
                {uploading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.confirmBtnText}>Upload</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    overflow: 'hidden',
    marginTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  title: {fontSize: 15, fontWeight: '700', color: '#0f4c75'},
  uploadBtn: {
    backgroundColor: '#0f4c75',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
  },
  uploadBtnText: {color: '#fff', fontSize: 13, fontWeight: '600'},
  // Category tabs
  tabsScroll: {borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  tabsContent: {paddingHorizontal: 12, paddingVertical: 8, gap: 8},
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    gap: 6,
  },
  tabActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  tabText: {fontSize: 13, fontWeight: '500', color: '#64748b'},
  tabTextActive: {color: '#fff'},
  tabBadge: {
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tabBadgeActive: {backgroundColor: 'rgba(255,255,255,0.25)'},
  tabBadgeText: {fontSize: 11, fontWeight: '700', color: '#64748b'},
  tabBadgeTextActive: {color: '#fff'},
  // Entity selector (Contact / Address chips)
  entityScroll: {borderBottomWidth: 1, borderBottomColor: '#e2e8f0', backgroundColor: '#f8fafc'},
  entityScrollContent: {paddingHorizontal: 12, paddingVertical: 10, gap: 8},
  entityChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#fff',
    minWidth: 120,
  },
  entityChipActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  entityChipText: {fontSize: 13, fontWeight: '600', color: '#1e293b'},
  entityChipTextActive: {color: '#fff'},
  entityChipSub: {fontSize: 11, color: '#64748b', marginTop: 2},
  entityChipSubActive: {color: 'rgba(255,255,255,0.7)'},
  entityEmpty: {padding: 16, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  entityEmptyText: {fontSize: 13, color: '#94a3b8'},
  // List
  center: {padding: 24, alignItems: 'center'},
  emptyBox: {padding: 24, alignItems: 'center'},
  emptyText: {color: '#64748b', fontSize: 14},
  emptyLink: {color: '#0f4c75', fontSize: 13, marginTop: 8, fontWeight: '600'},
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  docIcon: {fontSize: 22, marginRight: 12},
  docInfo: {flex: 1},
  docName: {fontSize: 14, fontWeight: '600', color: '#1e293b'},
  docMeta: {fontSize: 12, color: '#64748b', marginTop: 2},
  viewBtn: {padding: 8},
  viewBtnText: {fontSize: 18},
  deleteBtn: {padding: 8},
  deleteBtnText: {fontSize: 18},
  // Viewer
  viewerContainer: {flex: 1, backgroundColor: '#000'},
  viewerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f4c75',
    paddingHorizontal: 16,
    paddingVertical: 14,
    paddingTop: Platform.OS === 'ios' ? 50 : 14,
  },
  viewerTitle: {flex: 1, color: '#fff', fontSize: 15, fontWeight: '700'},
  viewerClose: {padding: 4},
  viewerCloseText: {color: '#fff', fontSize: 20, fontWeight: '300'},
  viewerCenter: {flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#1e293b'},
  viewerLoadingText: {color: '#94a3b8', marginTop: 12, fontSize: 14},
  imageWrapper: {flex: 1, width: '100%'},
  sep: {height: 1, backgroundColor: '#f1f5f9', marginHorizontal: 16},
  // Modal
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0f4c75',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  modalTitle: {color: '#fff', fontSize: 16, fontWeight: '700'},
  modalSubtitle: {color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 2},
  modalClose: {color: '#fff', fontSize: 20, fontWeight: '300'},
  modalBody: {padding: 20, paddingBottom: 8},
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f9ff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#bae6fd',
    gap: 10,
  },
  fileChipIcon: {fontSize: 24},
  fileChipName: {fontSize: 13, fontWeight: '600', color: '#0369a1'},
  fileChipSize: {fontSize: 11, color: '#64748b', marginTop: 2},
  fieldLabel: {fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 12},
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1e293b',
    backgroundColor: '#f8fafc',
  },
  typeGrid: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4},
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  typeChipActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  typeChipText: {fontSize: 12, fontWeight: '500', color: '#475569'},
  typeChipTextActive: {color: '#fff'},
  modalFooter: {
    flexDirection: 'row',
    padding: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelBtnText: {fontSize: 14, fontWeight: '600', color: '#64748b'},
  confirmBtn: {
    flex: 1,
    backgroundColor: '#0f4c75',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  confirmBtnDisabled: {opacity: 0.6},
  confirmBtnText: {fontSize: 14, fontWeight: '600', color: '#fff'},
});

export default DocumentManager;
