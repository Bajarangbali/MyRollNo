import React, {useState} from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, Modal, FlatList,
} from 'react-native';
import {courseService} from '../../services/courseService';
import {useAuth} from '../../context/AuthContext';
import useCourseConfigs from '../../hooks/useCourseConfigs';

// ─── ConfigDropdown ────────────────────────────────────────────────────────────
// Modal-based dropdown for spec-driven options with many items (cascading fields)
const ConfigDropdown = ({label, options, selectedId, onChange, placeholder, loading: optLoading}) => {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.id === selectedId);

  return (
    <>
      <TouchableOpacity
        style={[styles.input, styles.dropdownTrigger]}
        onPress={() => setOpen(true)}
        activeOpacity={0.7}>
        {optLoading
          ? <ActivityIndicator size="small" color="#0f4c75" />
          : <>
              <Text style={selected ? styles.dropdownValue : styles.dropdownPlaceholder} numberOfLines={1}>
                {selected ? selected.label : placeholder || `Select ${label}`}
              </Text>
              <Text style={styles.dropdownArrow}>▾</Text>
            </>}
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>{label}</Text>
            {options.length === 0 ? (
              <Text style={styles.sheetEmpty}>No options available</Text>
            ) : (
              <FlatList
                data={options}
                keyExtractor={item => item.id}
                renderItem={({item}) => {
                  const active = item.id === selectedId;
                  return (
                    <TouchableOpacity
                      style={[styles.sheetOption, active && styles.sheetOptionActive]}
                      onPress={() => { onChange(item.id); setOpen(false); }}>
                      <Text style={[styles.sheetOptionText, active && styles.sheetOptionTextActive]}>
                        {item.label}
                      </Text>
                      {active && <Text style={styles.sheetCheck}>✓</Text>}
                    </TouchableOpacity>
                  );
                }}
                ItemSeparatorComponent={() => <View style={styles.sep} />}
              />
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

// ─── ChipSelector ──────────────────────────────────────────────────────────────
// Used for shorter lists (format, status, difficulty, language)
const ChipSelector = ({options, value, onChange}) => (
  <View style={styles.chipRow}>
    {options.map(opt => {
      const active = value === opt.id || value === opt.shortName;
      return (
        <TouchableOpacity
          key={opt.id}
          style={[styles.chip, active && styles.chipActive]}
          onPress={() => onChange(opt.shortName || opt.id)}>
          <Text style={[styles.chipText, active && styles.chipTextActive]}>
            {opt.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

// ─── Main Screen ───────────────────────────────────────────────────────────────

const CourseFormScreen = ({route, navigation}) => {
  const {courseId, courseData, branchId, onSaved} = route.params || {};
  const {orgId} = useAuth();
  const isEdit = !!courseId;

  // Form stores IDs for cascading dropdowns, shortNames for global configs
  const [form, setForm] = useState({
    categoryId:    courseData?.categoryId    || courseData?.category    || null,
    courseNameId:  courseData?.courseNameId  || courseData?.courseNameConfigId || null,
    courseLevelId: courseData?.courseLevelId || courseData?.courseLevelConfigId || null,
    description:   courseData?.description   || '',
    prerequisites: courseData?.prerequisites || '',
    startDate:     courseData?.startDate     || '',
    endDate:       courseData?.endDate       || '',
    courseFee:     courseData?.courseFee !== undefined
                     ? String(courseData.courseFee)
                     : courseData?.fees !== undefined ? String(courseData.fees) : '',
    format:        courseData?.format        || '',
    courseLanguage:courseData?.courseLanguage|| '',
    status:        courseData?.status        || '',
    difficultyLevel:courseData?.difficultyLevel || '',
  });

  const set = (key, val) => setForm(prev => ({...prev, [key]: val}));

  // Hook — passes selected IDs for cascading
  const {
    loading: configLoading,
    categoryOptions,
    courseNameOptions,
    courseLevelOptions,
    formatOptions,
    languageOptions,
    statusOptions,
    difficultyOptions,
  } = useCourseConfigs(form.categoryId, form.courseNameId);

  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!form.categoryId && !form.courseNameId) {
      Alert.alert('Validation', 'Please select a category and course name.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        category:       form.categoryId    || undefined,
        courseName:     form.courseNameId  || undefined,
        courseLevel:    form.courseLevelId || undefined,
        description:    form.description.trim()    || undefined,
        prerequisites:  form.prerequisites.trim()  || undefined,
        startDate:      form.startDate.trim()       || undefined,
        endDate:        form.endDate.trim()         || undefined,
        courseFee:      form.courseFee ? parseFloat(form.courseFee) : undefined,
        format:         form.format        || undefined,
        courseLanguage: form.courseLanguage|| undefined,
        status:         form.status        || undefined,
        difficultyLevel:form.difficultyLevel|| undefined,
        organizationId: orgId,
        branchId:       branchId || undefined,
      };

      if (isEdit) {
        await courseService.updateCourse(courseId, payload);
      } else {
        const formData = new FormData();
        Object.entries(payload).forEach(([k, v]) => {
          if (v !== undefined && v !== null) formData.append(k, String(v));
        });
        await courseService.createCourse(formData);
      }

      Alert.alert('Success', isEdit ? 'Course updated.' : 'Course created.');
      onSaved?.();
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to save course.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

      {/* ── Course Selection (cascading) ─────────────────────────────── */}
      <Text style={styles.sectionHeader}>Course Selection</Text>

      <Text style={styles.label}>Category *</Text>
      <ConfigDropdown
        label="Category"
        options={categoryOptions}
        selectedId={form.categoryId}
        onChange={id => { set('categoryId', id); set('courseNameId', null); set('courseLevelId', null); }}
        loading={configLoading}
      />

      <Text style={styles.label}>Course Name *</Text>
      <ConfigDropdown
        label="Course Name"
        options={courseNameOptions}
        selectedId={form.courseNameId}
        onChange={id => { set('courseNameId', id); set('courseLevelId', null); }}
        placeholder={form.categoryId ? 'Select course name' : 'Select a category first'}
        loading={configLoading}
      />

      <Text style={styles.label}>Course Level / Specialization</Text>
      <ConfigDropdown
        label="Course Level"
        options={courseLevelOptions}
        selectedId={form.courseLevelId}
        onChange={id => set('courseLevelId', id)}
        placeholder={form.courseNameId ? 'Select level' : 'Select course name first'}
        loading={configLoading}
      />

      {/* ── Details ──────────────────────────────────────────────────── */}
      <Text style={styles.sectionHeader}>Details</Text>

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={form.description}
        onChangeText={v => set('description', v)}
        placeholder="Enter course description"
        placeholderTextColor="#94a3b8"
        multiline numberOfLines={4} textAlignVertical="top"
      />

      <Text style={styles.label}>Prerequisites</Text>
      <TextInput
        style={styles.input}
        value={form.prerequisites}
        onChangeText={v => set('prerequisites', v)}
        placeholder="e.g. Basic Math, Grade 10"
        placeholderTextColor="#94a3b8"
      />

      {/* ── Schedule & Fees ───────────────────────────────────────────── */}
      <Text style={styles.sectionHeader}>Schedule & Fees</Text>

      <Text style={styles.label}>Start Date</Text>
      <TextInput
        style={styles.input}
        value={form.startDate}
        onChangeText={v => set('startDate', v)}
        placeholder="YYYY-MM-DD"
        placeholderTextColor="#94a3b8"
      />

      <Text style={styles.label}>End Date</Text>
      <TextInput
        style={styles.input}
        value={form.endDate}
        onChangeText={v => set('endDate', v)}
        placeholder="YYYY-MM-DD"
        placeholderTextColor="#94a3b8"
      />

      <Text style={styles.label}>Course Fee (₹)</Text>
      <TextInput
        style={styles.input}
        value={form.courseFee}
        onChangeText={v => set('courseFee', v)}
        placeholder="Enter fee amount"
        placeholderTextColor="#94a3b8"
        keyboardType="numeric"
      />

      {/* ── Format & Settings ─────────────────────────────────────────── */}
      <Text style={styles.sectionHeader}>Format & Settings</Text>

      <Text style={styles.label}>Format</Text>
      {formatOptions.length > 0
        ? <ChipSelector options={formatOptions} value={form.format} onChange={v => set('format', v)} />
        : <TextInput style={styles.input} value={form.format} onChangeText={v => set('format', v)} placeholder="e.g. ONLINE, OFFLINE, HYBRID" placeholderTextColor="#94a3b8" />}

      <Text style={styles.label}>Language</Text>
      {languageOptions.length > 0
        ? <ConfigDropdown label="Language" options={languageOptions} selectedId={form.courseLanguage}
            onChange={v => set('courseLanguage', v)} loading={configLoading} />
        : <TextInput style={styles.input} value={form.courseLanguage} onChangeText={v => set('courseLanguage', v)} placeholder="e.g. English, Hindi" placeholderTextColor="#94a3b8" />}

      <Text style={styles.label}>Status</Text>
      {statusOptions.length > 0
        ? <ChipSelector options={statusOptions} value={form.status} onChange={v => set('status', v)} />
        : <TextInput style={styles.input} value={form.status} onChangeText={v => set('status', v)} placeholder="e.g. ACTIVE, INACTIVE" placeholderTextColor="#94a3b8" />}

      <Text style={styles.label}>Difficulty Level</Text>
      {difficultyOptions.length > 0
        ? <ChipSelector options={difficultyOptions} value={form.difficultyLevel} onChange={v => set('difficultyLevel', v)} />
        : <TextInput style={styles.input} value={form.difficultyLevel} onChangeText={v => set('difficultyLevel', v)} placeholder="e.g. BEGINNER, INTERMEDIATE" placeholderTextColor="#94a3b8" />}

      <TouchableOpacity
        style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
        onPress={handleSave}
        disabled={saving}>
        {saving
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.saveBtnText}>{isEdit ? 'Update Course' : 'Create Course'}</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container:    {flex: 1, backgroundColor: '#fff'},
  content:      {padding: 16, paddingBottom: 40},
  sectionHeader:{fontSize: 15, fontWeight: '700', color: '#0f4c75', marginTop: 20, marginBottom: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', paddingBottom: 6},
  label:        {fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 12},
  input:        {borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, padding: 10, fontSize: 14, color: '#1e293b', backgroundColor: '#f8fafc'},
  multiline:    {minHeight: 100, textAlignVertical: 'top'},

  // Dropdown trigger
  dropdownTrigger:     {flexDirection: 'row', alignItems: 'center', minHeight: 44},
  dropdownValue:       {flex: 1, fontSize: 14, color: '#1e293b'},
  dropdownPlaceholder: {flex: 1, fontSize: 14, color: '#94a3b8'},
  dropdownArrow:       {fontSize: 12, color: '#64748b', marginLeft: 6},

  // Chips
  chipRow:      {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4},
  chip:         {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#e2e8f0'},
  chipActive:   {backgroundColor: '#0f4c75'},
  chipText:     {fontSize: 13, color: '#475569', fontWeight: '500'},
  chipTextActive:{color: '#fff', fontWeight: '700'},

  // Modal sheet
  overlay:           {flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end'},
  sheet:             {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '65%', paddingBottom: 12},
  sheetHandle:       {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  sheetTitle:        {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  sheetEmpty:        {textAlign: 'center', color: '#94a3b8', padding: 24, fontSize: 14},
  sheetOption:       {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14},
  sheetOptionActive: {backgroundColor: '#f0f9ff'},
  sheetOptionText:   {flex: 1, fontSize: 14, color: '#1e293b', fontWeight: '500'},
  sheetOptionTextActive:{color: '#0f4c75', fontWeight: '700'},
  sheetCheck:        {fontSize: 16, color: '#0f4c75', fontWeight: '700'},
  sep:               {height: 1, backgroundColor: '#f8fafc', marginHorizontal: 16},

  // Save button
  saveBtn:          {marginTop: 28, backgroundColor: '#0f4c75', borderRadius: 10, paddingVertical: 16, alignItems: 'center'},
  saveBtnDisabled:  {opacity: 0.7},
  saveBtnText:      {fontSize: 16, fontWeight: '700', color: '#fff'},
});

export default CourseFormScreen;
