import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, Modal, TextInput, ScrollView, RefreshControl,
} from 'react-native';
import {branchService} from '../../services/branchService';

const HOLIDAY_TYPES = ['Public', 'Religious', 'National', 'Academic', 'Other'];
const RECURRING_OPTIONS = ['None', 'Yearly', 'Monthly', 'Weekly'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

const TYPE_COLORS = {
  Public:   {bg: '#dbeafe', text: '#1d4ed8'},
  Religious:{bg: '#fce7f3', text: '#9d174d'},
  National: {bg: '#dcfce7', text: '#15803d'},
  Academic: {bg: '#fef9c3', text: '#92400e'},
  Other:    {bg: '#f1f5f9', text: '#475569'},
};

// holidayDate can be an array [year, month, day] or a string "YYYY-MM-DD"
function parseDateParts(date) {
  if (!date) return null;
  if (Array.isArray(date) && date.length >= 3) {
    return {year: date[0], month: date[1], day: date[2]};
  }
  if (typeof date === 'string') {
    const s = date.split('T')[0].split('-');
    if (s.length === 3) {
      return {year: Number(s[0]), month: Number(s[1]), day: Number(s[2])};
    }
  }
  return null;
}

function getDayNum(date) {
  const p = parseDateParts(date);
  if (!p) return '—';
  return String(p.day).padStart(2, '0');
}

function getMonthShort(date) {
  const p = parseDateParts(date);
  if (!p) return '';
  const m = p.month - 1;
  return (m >= 0 && m < 12) ? MONTHS[m] : '';
}

function getDayOfWeek(date) {
  const p = parseDateParts(date);
  if (!p) return '';
  try {
    const d = new Date(p.year, p.month - 1, p.day);
    return DAYS[d.getDay()] || '';
  } catch (e) {
    return '';
  }
}

function formatDate(date) {
  const p = parseDateParts(date);
  if (!p) return '—';
  const dd = String(p.day).padStart(2, '0');
  const mm = String(p.month).padStart(2, '0');
  return `${dd}/${mm}/${p.year}`;
}

// Convert date to YYYY-MM-DD string for form editing
function dateToString(date) {
  const p = parseDateParts(date);
  if (!p) return '';
  const dd = String(p.day).padStart(2, '0');
  const mm = String(p.month).padStart(2, '0');
  return `${p.year}-${mm}-${dd}`;
}

// For sorting: convert to comparable string
function dateToSortKey(date) {
  const p = parseDateParts(date);
  if (!p) return '';
  const dd = String(p.day).padStart(2, '0');
  const mm = String(p.month).padStart(2, '0');
  return `${p.year}-${mm}-${dd}`;
}

const EMPTY_FORM = {
  holidayName: '',
  holidayType: 'Public',
  holidayDate: '',
  recurringFrequency: 'None',
  region: '',
  notes: '',
};

const BranchHolidayScreen = ({route}) => {
  const {branchId} = route.params || {};
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [filterType, setFilterType] = useState('All');

  useEffect(() => {
    if (branchId) {
      load();
    } else {
      setLoading(false);
    }
  }, [branchId]);

  const load = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      const data = await branchService.getAllHolidays(branchId);
      const list = Array.isArray(data) ? data : (data && data.content ? data.content : []);
      setHolidays(list);
    } catch (e) {
      setError(e.message || 'Failed to load holidays');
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
      holidayName: item.holidayName || '',
      holidayType: item.holidayType || 'Public',
      holidayDate: dateToString(item.holidayDate),
      recurringFrequency: item.recurringFrequency || 'None',
      region: item.region || '',
      notes: item.notes || '',
    });
    setEditId(item.holidayId || item.id || null);
    setModalVisible(true);
  };

  const handleSave = async () => {
    if (!form.holidayName.trim()) {
      Alert.alert('Validation', 'Holiday name is required');
      return;
    }
    if (!form.holidayDate.trim()) {
      Alert.alert('Validation', 'Holiday date is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        holidayName: form.holidayName.trim(),
        holidayType: form.holidayType,
        holidayDate: form.holidayDate,
        recurringFrequency: form.recurringFrequency,
        region: form.region.trim(),
        notes: form.notes.trim(),
        branchId: branchId,
      };
      if (editId) {
        await branchService.updateHoliday(branchId, editId, payload);
      } else {
        await branchService.createHoliday(branchId, payload);
      }
      setModalVisible(false);
      load();
    } catch (e) {
      Alert.alert('Error', e.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = holidayId => {
    Alert.alert('Delete Holiday', 'Remove this holiday?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await branchService.deleteHoliday(branchId, holidayId);
            load();
          } catch (e) {
            Alert.alert('Error', e.message || 'Delete failed');
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0f4c75" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const filtered = filterType === 'All'
    ? holidays
    : holidays.filter(h => h.holidayType === filterType);

  const sorted = filtered.slice().sort((a, b) => {
    const ka = dateToSortKey(a.holidayDate);
    const kb = dateToSortKey(b.holidayDate);
    if (!ka) return 1;
    if (!kb) return -1;
    return ka < kb ? -1 : 1;
  });

  return (
    <View style={styles.container}>
      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContainer}>
        {['All'].concat(HOLIDAY_TYPES).map(t => (
          <TouchableOpacity
            key={t}
            style={filterType === t ? styles.chipActive : styles.chip}
            onPress={() => setFilterType(t)}>
            <Text style={filterType === t ? styles.chipTextActive : styles.chipText}>{t}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Add button + count */}
      <View style={styles.toolbar}>
        <Text style={styles.countText}>{sorted.length} holiday{sorted.length !== 1 ? 's' : ''}</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
          <Text style={styles.addBtnText}>+ Add Holiday</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={sorted}
        keyExtractor={(item, i) => String(item.holidayId || item.id || i)}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />
        }
        renderItem={({item}) => {
          const tc = TYPE_COLORS[item.holidayType] || TYPE_COLORS.Other;
          const id = item.holidayId || item.id;
          return (
            <View style={styles.card}>
              <View style={styles.cardLeft}>
                <Text style={styles.dateDay}>{getDayNum(item.holidayDate)}</Text>
                <Text style={styles.dateMonth}>{getMonthShort(item.holidayDate)}</Text>
                <Text style={styles.dateDow}>{getDayOfWeek(item.holidayDate)}</Text>
              </View>
              <View style={styles.cardRight}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.holidayName} numberOfLines={1}>{item.holidayName || '—'}</Text>
                  <View style={[styles.typeBadge, {backgroundColor: tc.bg}]}>
                    <Text style={[styles.typeText, {color: tc.text}]}>{item.holidayType || ''}</Text>
                  </View>
                </View>
                {item.region ? <Text style={styles.metaText}>Region: {item.region}</Text> : null}
                {item.recurringFrequency && item.recurringFrequency !== 'None'
                  ? <Text style={styles.metaText}>Repeats: {item.recurringFrequency}</Text>
                  : null}
                {item.notes ? <Text style={styles.notesText} numberOfLines={2}>{item.notes}</Text> : null}
                <Text style={styles.dateFullText}>{formatDate(item.holidayDate)}</Text>
                <View style={styles.actions}>
                  <TouchableOpacity style={styles.editBtn} onPress={() => openEdit(item)}>
                    <Text style={styles.editBtnText}>Edit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(id)}>
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>No holidays found</Text>
            <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
              <Text style={styles.addBtnText}>+ Add Holiday</Text>
            </TouchableOpacity>
          </View>
        }
        contentContainerStyle={styles.listContent}
      />

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{editId ? 'Edit Holiday' : 'Add Holiday'}</Text>
            <TouchableOpacity onPress={() => setModalVisible(false)}>
              <Text style={styles.closeBtn}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Holiday Name *</Text>
              <TextInput
                style={styles.input}
                value={form.holidayName}
                onChangeText={v => setForm(f => ({...f, holidayName: v}))}
                placeholder="e.g., Republic Day"
                placeholderTextColor="#94a3b8"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Date * (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.input}
                value={form.holidayDate}
                onChangeText={v => setForm(f => ({...f, holidayDate: v}))}
                placeholder="2024-01-26"
                placeholderTextColor="#94a3b8"
                keyboardType="numbers-and-punctuation"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Holiday Type</Text>
              <View style={styles.chipRow}>
                {HOLIDAY_TYPES.map(t => (
                  <TouchableOpacity
                    key={t}
                    style={form.holidayType === t ? styles.chipActive : styles.chip}
                    onPress={() => setForm(f => ({...f, holidayType: t}))}>
                    <Text style={form.holidayType === t ? styles.chipTextActive : styles.chipText}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Recurring Frequency</Text>
              <View style={styles.chipRow}>
                {RECURRING_OPTIONS.map(r => (
                  <TouchableOpacity
                    key={r}
                    style={form.recurringFrequency === r ? styles.chipActive : styles.chip}
                    onPress={() => setForm(f => ({...f, recurringFrequency: r}))}>
                    <Text style={form.recurringFrequency === r ? styles.chipTextActive : styles.chipText}>{r}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Region</Text>
              <TextInput
                style={styles.input}
                value={form.region}
                onChangeText={v => setForm(f => ({...f, region: v}))}
                placeholder="e.g., All, North India"
                placeholderTextColor="#94a3b8"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Notes</Text>
              <TextInput
                style={[styles.input, styles.inputMultiline]}
                value={form.notes}
                onChangeText={v => setForm(f => ({...f, notes: v}))}
                placeholder="Optional notes"
                placeholderTextColor="#94a3b8"
                multiline
              />
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
              {saving
                ? <ActivityIndicator color="#fff" />
                : <Text style={styles.saveBtnText}>{editId ? 'Update Holiday' : 'Add Holiday'}</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24},
  errorText: {fontSize: 15, color: '#dc2626', textAlign: 'center', marginBottom: 16},
  retryBtn: {backgroundColor: '#0f4c75', borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10},
  retryBtnText: {color: '#fff', fontWeight: '700'},
  filterScroll: {flexGrow: 0, paddingTop: 12},
  filterContainer: {paddingHorizontal: 16, paddingBottom: 4},
  toolbar: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8},
  countText: {fontSize: 13, color: '#64748b'},
  addBtn: {backgroundColor: '#0f4c75', borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8},
  addBtnText: {color: '#fff', fontWeight: '700', fontSize: 13},
  listContent: {paddingHorizontal: 16, paddingBottom: 40},
  card: {backgroundColor: '#fff', borderRadius: 12, marginBottom: 10, flexDirection: 'row', shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2, overflow: 'hidden'},
  cardLeft: {width: 58, backgroundColor: '#f0f4f8', alignItems: 'center', justifyContent: 'center', padding: 8},
  dateDay: {fontSize: 22, fontWeight: '800', color: '#0f4c75'},
  dateMonth: {fontSize: 10, color: '#64748b', fontWeight: '600', textTransform: 'uppercase'},
  dateDow: {fontSize: 10, color: '#94a3b8'},
  cardRight: {flex: 1, padding: 12},
  cardTitleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4},
  holidayName: {fontSize: 14, fontWeight: '700', color: '#1e293b', flex: 1, marginRight: 8},
  typeBadge: {paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8},
  typeText: {fontSize: 10, fontWeight: '700'},
  metaText: {fontSize: 12, color: '#64748b', marginTop: 2},
  notesText: {fontSize: 12, color: '#94a3b8', marginTop: 2, fontStyle: 'italic'},
  dateFullText: {fontSize: 11, color: '#94a3b8', marginTop: 4},
  actions: {flexDirection: 'row', marginTop: 8},
  editBtn: {backgroundColor: '#e0f2fe', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6, marginRight: 8},
  editBtnText: {color: '#0284c7', fontWeight: '600', fontSize: 12},
  deleteBtn: {backgroundColor: '#fee2e2', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6},
  deleteBtnText: {color: '#dc2626', fontWeight: '600', fontSize: 12},
  emptyContainer: {alignItems: 'center', paddingTop: 60},
  emptyText: {fontSize: 16, color: '#94a3b8', marginBottom: 16},
  chip: {paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', marginRight: 8},
  chipActive: {paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#0f4c75', borderWidth: 1, borderColor: '#0f4c75', marginRight: 8},
  chipText: {fontSize: 13, color: '#475569', fontWeight: '500'},
  chipTextActive: {fontSize: 13, color: '#fff', fontWeight: '700'},
  chipRow: {flexDirection: 'row', flexWrap: 'wrap'},
  modal: {flex: 1, backgroundColor: '#fff'},
  modalHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f4c75', padding: 16, paddingTop: 52},
  modalTitle: {fontSize: 18, fontWeight: '700', color: '#fff'},
  closeBtn: {fontSize: 20, color: '#fff', paddingHorizontal: 8},
  modalBody: {padding: 16, paddingBottom: 40},
  inputGroup: {marginBottom: 16},
  inputLabel: {fontSize: 13, color: '#475569', fontWeight: '600', marginBottom: 6},
  input: {borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, padding: 12, fontSize: 15, color: '#1e293b', backgroundColor: '#f8fafc'},
  inputMultiline: {height: 80, textAlignVertical: 'top'},
  saveBtn: {backgroundColor: '#0f4c75', borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 8},
  saveBtnText: {color: '#fff', fontWeight: '700', fontSize: 16},
});

export default BranchHolidayScreen;
