import React, {useState, useEffect, useCallback} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, RefreshControl, Modal, TextInput,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';
import BranchSelector from '../../components/BranchSelector';

// ─── Constants ────────────────────────────────────────────────────────────────

const QUESTION_TYPES = ['MCQ', 'Multiple_Correct', 'True_False', 'Short_Answer'];
const DIFFICULTY_LEVELS = ['Easy', 'Medium', 'Hard'];
const BLOOM_LEVELS = ['Remember', 'Understand', 'Apply', 'Analyze', 'Evaluate', 'Create'];

const REVIEW_TABS  = ['All', 'Pending', 'Approved', 'Rejected'];
const REVIEW_STATUSES = [null, 'pending', 'approved', 'rejected'];

const REVIEW_COLORS = {
  pending:  '#d97706',
  approved: '#16a34a',
  rejected: '#dc2626',
};
const DIFFICULTY_COLORS = {Easy: '#16a34a', Medium: '#d97706', Hard: '#dc2626'};

const EMPTY_FORM = {
  questionCode: '', questionText: '', questionType: 'MCQ',
  difficultyLevel: 'Medium', bloomLevel: 'Remember',
  marks: '1', negativeMarks: '0', topic: '', subtopic: '',
  explanation: '',
  options: [
    {optionLabel: 'A', optionText: '', isCorrect: false, displayOrder: 1},
    {optionLabel: 'B', optionText: '', isCorrect: false, displayOrder: 2},
    {optionLabel: 'C', optionText: '', isCorrect: false, displayOrder: 3},
    {optionLabel: 'D', optionText: '', isCorrect: false, displayOrder: 4},
  ],
};

const TRUE_FALSE_OPTIONS = [
  {optionLabel: 'A', optionText: 'True',  isCorrect: true,  displayOrder: 1},
  {optionLabel: 'B', optionText: 'False', isCorrect: false, displayOrder: 2},
];

// ─── Inline picker ────────────────────────────────────────────────────────────

const InlinePicker = ({label, options, value, onChange}) => {
  const [open, setOpen] = useState(false);
  return (
    <View style={fStyles.field}>
      <Text style={fStyles.label}>{label}</Text>
      <TouchableOpacity style={fStyles.picker} onPress={() => setOpen(true)}>
        <Text style={fStyles.pickerText}>{value || 'Select...'}</Text>
        <Text style={fStyles.pickerArrow}>▾</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={fStyles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={fStyles.sheet}>
            <View style={fStyles.sheetHandle} />
            <Text style={fStyles.sheetTitle}>{label}</Text>
            {options.map(o => (
              <TouchableOpacity key={o} style={[fStyles.opt, value === o && fStyles.optActive]}
                onPress={() => { onChange(o); setOpen(false); }}>
                <Text style={[fStyles.optText, value === o && fStyles.optTextActive]}>{o}</Text>
                {value === o && <Text style={fStyles.optCheck}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

// ─── Question Form Modal ──────────────────────────────────────────────────────

const QuestionFormModal = ({visible, question, orgId, branchId, userId, onClose, onSaved}) => {
  const isEdit = !!question;
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (question) {
      // Map API response back to form
      const rawOpts = question.optionsList || question.options_list || [];
      let opts = EMPTY_FORM.options.map(o => ({...o}));
      if (Array.isArray(rawOpts) && rawOpts.length > 0) {
        opts = rawOpts.map((o, i) => ({
          optionLabel: o.optionLabel || String.fromCharCode(65 + i),
          optionText: o.optionText || o.text || '',
          isCorrect: !!o.isCorrect,
          displayOrder: o.displayOrder || i + 1,
        }));
        // ensure at least 4 options for MCQ
        while (opts.length < 4 && question.questionType === 'MCQ') {
          const idx = opts.length;
          opts.push({optionLabel: String.fromCharCode(65 + idx), optionText: '', isCorrect: false, displayOrder: idx + 1});
        }
      }
      setForm({
        questionCode: question.questionCode || '',
        questionText: question.questionText || question.question || '',
        questionType: question.questionType || 'MCQ',
        difficultyLevel: question.difficultyLevel || question.difficulty || 'Medium',
        bloomLevel: question.bloomLevel || 'Remember',
        marks: String(question.marks || '1'),
        negativeMarks: String(question.negativeMarks || question.negativeMarkValue || '0'),
        topic: question.topicName || question.topic || '',
        subtopic: question.subtopicName || question.subtopic || '',
        explanation: question.explanation || '',
        options: opts,
      });
    } else {
      setForm({...EMPTY_FORM, options: EMPTY_FORM.options.map(o => ({...o}))});
    }
  }, [question, visible]);

  const f = k => v => setForm(p => ({...p, [k]: v}));

  // When type changes, adjust options
  const handleTypeChange = type => {
    setForm(p => {
      let opts = p.options;
      if (type === 'True_False') {
        opts = TRUE_FALSE_OPTIONS.map(o => ({...o}));
      } else if (type === 'Short_Answer' || type === 'Long_Answer') {
        opts = [];
      } else if (type === 'MCQ' || type === 'Multiple_Correct') {
        if (p.questionType === 'True_False' || !p.options.length) {
          opts = EMPTY_FORM.options.map(o => ({...o, isCorrect: false}));
        }
      }
      return {...p, questionType: type, options: opts};
    });
  };

  const setOptionText = (idx, text) => {
    setForm(p => {
      const opts = [...p.options];
      opts[idx] = {...opts[idx], optionText: text};
      return {...p, options: opts};
    });
  };

  const setCorrectOption = (idx) => {
    setForm(p => {
      const opts = p.options.map((o, i) => {
        if (p.questionType === 'MCQ') {
          return {...o, isCorrect: i === idx};
        }
        // Multiple_Correct: toggle
        return i === idx ? {...o, isCorrect: !o.isCorrect} : o;
      });
      return {...p, options: opts};
    });
  };

  const validate = () => {
    if (!form.questionText.trim()) return 'Question text is required';
    if (!form.marks || isNaN(Number(form.marks))) return 'Valid marks required';
    const hasOptions = form.questionType === 'MCQ' || form.questionType === 'Multiple_Correct' || form.questionType === 'True_False';
    if (hasOptions) {
      const filledOpts = form.options.filter(o => o.optionText.trim());
      if (filledOpts.length < 2) return 'At least 2 options required';
      const hasCorrect = form.options.some(o => o.isCorrect);
      if (!hasCorrect) return 'Please mark at least one correct answer';
    }
    return null;
  };

  const save = async () => {
    const err = validate();
    if (err) return Alert.alert('Validation', err);
    setSaving(true);
    try {
      const optionsList = form.options.filter(o => o.optionText.trim()).map(o => ({
        optionLabel: o.optionLabel,
        optionText: o.optionText.trim(),
        isCorrect: o.isCorrect,
        displayOrder: o.displayOrder,
      }));

      const payload = {
        questionCode: form.questionCode.trim() || `Q${Date.now()}`,
        questionText: form.questionText.trim(),
        questionType: form.questionType,
        difficultyLevel: form.difficultyLevel,
        bloomLevel: form.bloomLevel,
        marks: Number(form.marks),
        negativeMarks: Number(form.negativeMarks) || 0,
        explanation: form.explanation.trim() || undefined,
        organizationId: orgId,
        branchId,
        createdBy: userId,
        ...(form.topic.trim() && {topicName: form.topic.trim()}),
        ...(form.subtopic.trim() && {subtopicName: form.subtopic.trim()}),
        ...(optionsList.length > 0 && {optionsList}),
      };

      if (isEdit) {
        await examinationService.updateQuestion(question.questionId || question.id, payload);
      } else {
        await examinationService.createQuestion(payload);
      }
      onSaved();
      onClose();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const hasOptions = form.questionType === 'MCQ' || form.questionType === 'Multiple_Correct' || form.questionType === 'True_False';
  const isMultiple = form.questionType === 'Multiple_Correct';
  const isTrueFalse = form.questionType === 'True_False';

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{flex: 1}}>
        <View style={fStyles.container}>
          {/* Header */}
          <View style={fStyles.header}>
            <Text style={fStyles.headerTitle}>{isEdit ? 'Edit Question' : 'Create Question'}</Text>
            <TouchableOpacity onPress={onClose}><Text style={fStyles.closeBtn}>✕</Text></TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={fStyles.body} keyboardShouldPersistTaps="handled">
            {/* Question Code */}
            <View style={fStyles.field}>
              <Text style={fStyles.label}>Question Code (auto-generated if empty)</Text>
              <TextInput style={fStyles.input} value={form.questionCode} onChangeText={f('questionCode')}
                placeholder="e.g. MATH-Q001" placeholderTextColor="#94a3b8" />
            </View>

            {/* Question Text */}
            <View style={fStyles.field}>
              <Text style={fStyles.label}>Question Text *</Text>
              <TextInput style={[fStyles.input, fStyles.textarea]} value={form.questionText}
                onChangeText={f('questionText')} placeholder="Enter the question..." multiline
                numberOfLines={4} textAlignVertical="top" placeholderTextColor="#94a3b8" />
            </View>

            {/* Type + Difficulty row */}
            <View style={fStyles.row}>
              <View style={{flex: 1}}>
                <InlinePicker label="Question Type *" options={QUESTION_TYPES}
                  value={form.questionType} onChange={handleTypeChange} />
              </View>
              <View style={{width: 10}} />
              <View style={{flex: 1}}>
                <InlinePicker label="Difficulty *" options={DIFFICULTY_LEVELS}
                  value={form.difficultyLevel} onChange={f('difficultyLevel')} />
              </View>
            </View>

            {/* Bloom Level */}
            <InlinePicker label="Bloom's Level" options={BLOOM_LEVELS}
              value={form.bloomLevel} onChange={f('bloomLevel')} />

            {/* Marks row */}
            <View style={fStyles.row}>
              <View style={{flex: 1}}>
                <View style={fStyles.field}>
                  <Text style={fStyles.label}>Marks *</Text>
                  <TextInput style={fStyles.input} value={form.marks} onChangeText={f('marks')}
                    placeholder="1" keyboardType="decimal-pad" placeholderTextColor="#94a3b8" />
                </View>
              </View>
              <View style={{width: 10}} />
              <View style={{flex: 1}}>
                <View style={fStyles.field}>
                  <Text style={fStyles.label}>Negative Marks</Text>
                  <TextInput style={fStyles.input} value={form.negativeMarks} onChangeText={f('negativeMarks')}
                    placeholder="0" keyboardType="decimal-pad" placeholderTextColor="#94a3b8" />
                </View>
              </View>
            </View>

            {/* Topic + Subtopic */}
            <View style={fStyles.row}>
              <View style={{flex: 1}}>
                <View style={fStyles.field}>
                  <Text style={fStyles.label}>Topic</Text>
                  <TextInput style={fStyles.input} value={form.topic} onChangeText={f('topic')}
                    placeholder="e.g. Algebra" placeholderTextColor="#94a3b8" />
                </View>
              </View>
              <View style={{width: 10}} />
              <View style={{flex: 1}}>
                <View style={fStyles.field}>
                  <Text style={fStyles.label}>Subtopic</Text>
                  <TextInput style={fStyles.input} value={form.subtopic} onChangeText={f('subtopic')}
                    placeholder="e.g. Linear Equations" placeholderTextColor="#94a3b8" />
                </View>
              </View>
            </View>

            {/* Options */}
            {hasOptions && (
              <View style={fStyles.optionsSection}>
                <Text style={fStyles.optionsSectionTitle}>
                  Answer Options *
                  {isMultiple && <Text style={fStyles.optionsHint}> (tap all correct answers)</Text>}
                  {!isMultiple && !isTrueFalse && <Text style={fStyles.optionsHint}> (tap correct answer)</Text>}
                </Text>
                {form.options.map((opt, idx) => (
                  <View key={opt.optionLabel} style={[fStyles.optionRow, opt.isCorrect && fStyles.optionRowCorrect]}>
                    <TouchableOpacity
                      style={[fStyles.optionRadio, opt.isCorrect && fStyles.optionRadioCorrect]}
                      onPress={() => setCorrectOption(idx)}
                      disabled={isTrueFalse}>
                      {opt.isCorrect && <View style={fStyles.optionRadioInner} />}
                    </TouchableOpacity>
                    <View style={fStyles.optionLabelWrap}>
                      <Text style={[fStyles.optionLabel, opt.isCorrect && {color: '#16a34a'}]}>
                        {opt.optionLabel}
                      </Text>
                    </View>
                    <TextInput
                      style={[fStyles.optionInput, opt.isCorrect && fStyles.optionInputCorrect]}
                      value={opt.optionText}
                      onChangeText={text => setOptionText(idx, text)}
                      placeholder={isTrueFalse ? opt.optionText : `Option ${opt.optionLabel}...`}
                      placeholderTextColor="#94a3b8"
                      editable={!isTrueFalse}
                    />
                  </View>
                ))}
                <Text style={fStyles.correctHint}>
                  {isMultiple ? '☑ Tap circles to mark one or more correct answers'
                    : '○ Tap circle to mark the correct answer'}
                </Text>
              </View>
            )}

            {/* Explanation */}
            <View style={fStyles.field}>
              <Text style={fStyles.label}>Explanation / Solution (optional)</Text>
              <TextInput style={[fStyles.input, {height: 80}]} value={form.explanation}
                onChangeText={f('explanation')} placeholder="Explain the correct answer..."
                multiline textAlignVertical="top" placeholderTextColor="#94a3b8" />
            </View>
          </ScrollView>

          <View style={fStyles.footer}>
            <TouchableOpacity style={fStyles.cancelBtn} onPress={onClose}>
              <Text style={fStyles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={fStyles.saveBtn} onPress={save} disabled={saving}>
              {saving
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={fStyles.saveBtnText}>{isEdit ? 'Update' : 'Create'} Question</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ─── Reject Dialog ────────────────────────────────────────────────────────────

const RejectDialog = ({visible, onClose, onConfirm, loading}) => {
  const [reason, setReason] = useState('');
  useEffect(() => { if (!visible) setReason(''); }, [visible]);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Reject Question</Text>
          <View style={{padding: 16}}>
            <Text style={styles.fieldLabel}>Reason for rejection *</Text>
            <TextInput
              style={[styles.textInput, {height: 80}]}
              value={reason} onChangeText={setReason}
              placeholder="Explain why this question is rejected..."
              placeholderTextColor="#94a3b8" multiline textAlignVertical="top"
            />
          </View>
          <View style={styles.sheetFooter}>
            <TouchableOpacity style={styles.sheetCancelBtn} onPress={onClose}>
              <Text style={styles.sheetCancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.sheetDangerBtn, !reason.trim() && {opacity: 0.4}]}
              onPress={() => onConfirm(reason)} disabled={!reason.trim() || loading}>
              {loading
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={styles.sheetConfirmBtnText}>Reject</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ─── Review Filter Row ────────────────────────────────────────────────────────

const REVIEW_TAB_COLORS = {1: '#d97706', 2: '#16a34a', 3: '#dc2626'};

const ReviewFilterRow = ({search, onSearch, activeTab, onTabChange, counts}) => {
  const [open, setOpen] = useState(false);
  const tabLabel = REVIEW_TABS[activeTab];
  const tabColor = REVIEW_TAB_COLORS[activeTab] || '#0f4c75';
  const tabCount = activeTab === 0 ? counts.all : [counts.pending, counts.approved, counts.rejected][activeTab - 1];
  return (
    <View style={styles.filterRow}>
      <TextInput
        style={styles.searchInput}
        placeholder="Search questions, codes, topics..."
        placeholderTextColor="#94a3b8"
        value={search}
        onChangeText={onSearch}
      />
      {search ? (
        <TouchableOpacity onPress={() => onSearch('')} style={{paddingHorizontal: 6}}>
          <Text style={styles.clearBtn}>✕</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity
        style={[styles.statusDropdown, {borderColor: activeTab === 0 ? '#0f4c75' : tabColor}]}
        onPress={() => setOpen(true)}>
        <Text style={[styles.statusDropdownText, {color: activeTab === 0 ? '#0f4c75' : tabColor}]}>
          {tabLabel}{tabCount > 0 ? ` (${tabCount})` : ''}
        </Text>
        <Text style={[styles.statusDropdownArrow, {color: activeTab === 0 ? '#0f4c75' : tabColor}]}>▾</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={filterModalStyles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={filterModalStyles.sheet}>
            <View style={filterModalStyles.handle} />
            <Text style={filterModalStyles.title}>Filter by Status</Text>
            {REVIEW_TABS.map((tab, i) => {
              const c = i === 0 ? counts.all : [counts.pending, counts.approved, counts.rejected][i - 1];
              return (
                <TouchableOpacity key={tab} style={[filterModalStyles.opt, activeTab === i && filterModalStyles.optActive]}
                  onPress={() => { onTabChange(i); setOpen(false); }}>
                  <Text style={[filterModalStyles.optText, activeTab === i && filterModalStyles.optTextActive]}>
                    {tab}{c > 0 ? `  (${c})` : ''}
                  </Text>
                  {activeTab === i && <Text style={filterModalStyles.optCheck}>✓</Text>}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const filterModalStyles = StyleSheet.create({
  overlay: {flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)'},
  sheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 32, paddingHorizontal: 16},
  handle: {width: 40, height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', alignSelf: 'center', marginVertical: 12},
  title: {fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 8},
  opt: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  optActive: {backgroundColor: '#f0f9ff'},
  optText: {fontSize: 15, color: '#334155'},
  optTextActive: {color: '#0f4c75', fontWeight: '700'},
  optCheck: {fontSize: 16, color: '#0f4c75'},
});

// ─── Main Screen ──────────────────────────────────────────────────────────────

const QuestionBankScreen = () => {
  const {orgId, branchId: authBranchId, primaryRole, userId} = useAuth();
  const isOrgAdmin = primaryRole === 'ORG_ADMIN';
  const isStudent  = primaryRole === 'STUDENT';
  const canManage  = !isStudent;
  const canReview  = primaryRole === 'ORG_ADMIN' || primaryRole === 'BRANCH_MANAGER';

  const [selectedBranchId, setSelectedBranchId] = useState(authBranchId || null);
  const [activeTab, setActiveTab] = useState(0);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [actionLoading, setActionLoading] = useState(null);

  // Modals
  const [formVisible, setFormVisible] = useState(false);
  const [editingQ, setEditingQ] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  const effectiveBranchId = selectedBranchId || authBranchId;

  useEffect(() => {
    if (orgId && effectiveBranchId) load();
    else { setQuestions([]); setLoading(false); }
  }, [selectedBranchId, activeTab]);

  const load = useCallback(async (isRefresh = false) => {
    if (!orgId || !effectiveBranchId) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const status = REVIEW_STATUSES[activeTab];
      let data;
      if (status) {
        data = await examinationService.getQuestionsByReviewStatus(status, orgId, effectiveBranchId);
      } else {
        data = await examinationService.getQuestionsByOrgBranch(orgId, effectiveBranchId);
      }
      setQuestions(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setLoading(false); setRefreshing(false); }
  }, [orgId, effectiveBranchId, activeTab]);

  const handleApprove = async q => {
    const qId = q.questionId || q.id;
    setActionLoading(qId);
    try {
      await examinationService.approveQuestion(qId, userId);
      load();
      Alert.alert('Approved', 'Question has been approved successfully.');
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setActionLoading(null); }
  };

  const handleReject = async (q, reason) => {
    const qId = q.questionId || q.id;
    setActionLoading(qId);
    try {
      await examinationService.rejectQuestion(qId, userId, reason);
      setRejectTarget(null);
      load();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setActionLoading(null); }
  };

  const handleDelete = q => {
    const qId = q.questionId || q.id;
    Alert.alert('Delete Question', 'Delete this question permanently?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        setActionLoading(qId);
        try {
          await examinationService.deleteQuestion(qId);
          load();
        } catch (e) {
          Alert.alert('Error', e.message);
        } finally { setActionLoading(null); }
      }},
    ]);
  };

  const filtered = search.trim()
    ? questions.filter(q => {
        const s = search.toLowerCase();
        const text = (q.questionText || q.question || '').toLowerCase();
        const code = (q.questionCode || '').toLowerCase();
        const topic = (q.topicName || q.topic || '').toLowerCase();
        return text.includes(s) || code.includes(s) || topic.includes(s);
      })
    : questions;

  const reviewCounts = {
    pending:  questions.filter(q => (q.reviewStatus || q.review_status) === 'pending').length,
    approved: questions.filter(q => (q.reviewStatus || q.review_status) === 'approved').length,
    rejected: questions.filter(q => (q.reviewStatus || q.review_status) === 'rejected').length,
  };

  return (
    <View style={styles.container}>
      {isOrgAdmin && (
        <BranchSelector
          orgId={orgId}
          selectedBranchId={selectedBranchId}
          onChange={id => setSelectedBranchId(id)}
          allowAll={false}
          onFirstBranchLoaded={id => { if (!selectedBranchId) setSelectedBranchId(id); }}
        />
      )}

      {/* Search + Review filter row */}
      <ReviewFilterRow
        search={search}
        onSearch={setSearch}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        counts={{all: questions.length, ...reviewCounts}}
      />

      <View style={styles.countBar}>
        <Text style={styles.countText}>{filtered.length} question{filtered.length !== 1 ? 's' : ''}</Text>
        {activeTab === 1 && filtered.length > 0 && canReview && (
          <Text style={styles.countHint}>Tap a card to review</Text>
        )}
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, i) => String(item.questionId || item.id || i)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />}
          renderItem={({item}) => {
            const qId = item.questionId || item.id;
            const busy = actionLoading === qId;
            const reviewStatus = item.reviewStatus || item.review_status || 'pending';
            const rc = REVIEW_COLORS[reviewStatus] || '#64748b';
            const dc = DIFFICULTY_COLORS[item.difficultyLevel || item.difficulty] || '#64748b';
            const isPending = reviewStatus === 'pending';
            const options = item.optionsList || item.options_list || [];
            return (
              <View style={styles.card}>
                {/* Top row */}
                <View style={styles.cardTop}>
                  <View style={{flex: 1}}>
                    <Text style={styles.qText} numberOfLines={3}>
                      {item.questionText || item.question || 'Question'}
                    </Text>
                  </View>
                  <View style={{alignItems: 'flex-end', marginLeft: 8}}>
                    <View style={[styles.chip, {backgroundColor: rc + '20'}]}>
                      <Text style={[styles.chipText, {color: rc}]}>{reviewStatus.toUpperCase()}</Text>
                    </View>
                  </View>
                </View>

                {/* Meta */}
                <View style={styles.metaRow}>
                  <View style={[styles.typeBadge]}><Text style={styles.typeBadgeText}>{item.questionType || 'MCQ'}</Text></View>
                  <View style={[styles.diffBadge, {backgroundColor: dc + '15'}]}>
                    <Text style={[styles.diffBadgeText, {color: dc}]}>{item.difficultyLevel || item.difficulty || '—'}</Text>
                  </View>
                  <Text style={styles.marksText}>🏆 {item.marks || 1} mark{item.marks !== 1 ? 's' : ''}</Text>
                  {(item.topicName || item.topic) && (
                    <Text style={styles.topicText} numberOfLines={1}>📌 {item.topicName || item.topic}</Text>
                  )}
                </View>

                {/* Code & bloom */}
                {(item.questionCode || item.bloomLevel) && (
                  <View style={styles.codeRow}>
                    {item.questionCode ? <Text style={styles.codeText}>{item.questionCode}</Text> : null}
                    {item.bloomLevel ? <Text style={styles.bloomText}>Bloom: {item.bloomLevel}</Text> : null}
                  </View>
                )}

                {/* Options preview (MCQ only) */}
                {Array.isArray(options) && options.length > 0 && (
                  <View style={styles.optPreview}>
                    {options.slice(0, 4).map((opt, i) => (
                      <View key={i} style={[styles.optPreviewRow, opt.isCorrect && styles.optPreviewCorrect]}>
                        <Text style={[styles.optPreviewLabel, opt.isCorrect && {color: '#16a34a'}]}>
                          {opt.optionLabel || String.fromCharCode(65 + i)}.
                        </Text>
                        <Text style={[styles.optPreviewText, opt.isCorrect && {color: '#16a34a', fontWeight: '600'}]}
                          numberOfLines={1}>{opt.optionText}</Text>
                        {opt.isCorrect && <Text style={styles.correctMark}>✓</Text>}
                      </View>
                    ))}
                  </View>
                )}

                {/* Reject comment */}
                {reviewStatus === 'rejected' && item.reviewComments && (
                  <View style={styles.rejectNote}>
                    <Text style={styles.rejectNoteText}>❌ {item.reviewComments}</Text>
                  </View>
                )}

                {/* Actions */}
                {busy ? (
                  <View style={styles.actRow}><ActivityIndicator color="#0f4c75" /></View>
                ) : (
                  <View style={styles.actRow}>
                    {canManage && (
                      <TouchableOpacity style={styles.editBtn}
                        onPress={() => { setEditingQ(item); setFormVisible(true); }}>
                        <Text style={styles.editBtnText}>✏ Edit</Text>
                      </TouchableOpacity>
                    )}
                    {canReview && isPending && (
                      <>
                        <TouchableOpacity style={styles.approveBtn} onPress={() => handleApprove(item)}>
                          <Text style={styles.approveBtnText}>✓ Approve</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.rejectBtn} onPress={() => setRejectTarget(item)}>
                          <Text style={styles.rejectBtnText}>✕ Reject</Text>
                        </TouchableOpacity>
                      </>
                    )}
                    {canManage && (
                      <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(item)}>
                        <Text style={styles.deleteBtnText}>🗑</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyText}>
                {!effectiveBranchId
                  ? 'Select a branch to view questions'
                  : search
                    ? 'No questions match your search'
                    : activeTab > 0
                      ? `No ${REVIEW_TABS[activeTab].toLowerCase()} questions`
                      : 'No questions in the bank yet'}
              </Text>
              {canManage && activeTab === 0 && !search && effectiveBranchId && (
                <Text style={styles.emptyHint}>Tap "+ Create Question" to add one</Text>
              )}
            </View>
          }
          contentContainerStyle={{padding: 16, paddingBottom: 100}}
        />
      )}

      {/* FAB */}
      {canManage && effectiveBranchId && (
        <TouchableOpacity style={styles.fab}
          onPress={() => { setEditingQ(null); setFormVisible(true); }}>
          <Text style={styles.fabText}>+ Create Question</Text>
        </TouchableOpacity>
      )}

      <QuestionFormModal
        visible={formVisible}
        question={editingQ}
        orgId={orgId}
        branchId={effectiveBranchId}
        userId={userId}
        onClose={() => { setFormVisible(false); setEditingQ(null); }}
        onSaved={() => load()}
      />

      <RejectDialog
        visible={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        onConfirm={reason => handleReject(rejectTarget, reason)}
        loading={!!actionLoading}
      />
    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 60},
  emptyIcon: {fontSize: 48, marginBottom: 12},
  emptyText: {fontSize: 15, color: '#94a3b8', textAlign: 'center', paddingHorizontal: 24},
  emptyHint: {fontSize: 13, color: '#0f4c75', marginTop: 8, fontWeight: '600'},

  filterRow: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  searchInput: {flex: 1, backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9, fontSize: 14, color: '#1e293b'},
  clearBtn: {fontSize: 14, color: '#94a3b8'},
  statusDropdown: {flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, marginLeft: 8, backgroundColor: '#f8fafc'},
  statusDropdownText: {fontSize: 12, fontWeight: '600', marginRight: 4},
  statusDropdownArrow: {fontSize: 11},
  countBar: {flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#f8fafc'},
  countText: {fontSize: 12, color: '#64748b'},
  countHint: {fontSize: 12, color: '#0f4c75', fontWeight: '600'},

  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardTop: {flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10},
  qText: {fontSize: 14, fontWeight: '600', color: '#1e293b', lineHeight: 20},
  chip: {paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12},
  chipText: {fontSize: 10, fontWeight: '700'},
  metaRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8, alignItems: 'center'},
  typeBadge: {backgroundColor: '#eff6ff', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10},
  typeBadgeText: {fontSize: 11, color: '#2563eb', fontWeight: '600'},
  diffBadge: {paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10},
  diffBadgeText: {fontSize: 11, fontWeight: '600'},
  marksText: {fontSize: 11, color: '#64748b'},
  topicText: {fontSize: 11, color: '#7c3aed', maxWidth: 120},
  codeRow: {flexDirection: 'row', gap: 12, marginBottom: 8},
  codeText: {fontSize: 11, color: '#94a3b8', fontFamily: 'monospace'},
  bloomText: {fontSize: 11, color: '#6b7280'},

  optPreview: {borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 8, marginBottom: 8},
  optPreviewRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 3, gap: 6},
  optPreviewCorrect: {backgroundColor: '#f0fdf4', borderRadius: 6, paddingHorizontal: 6},
  optPreviewLabel: {fontSize: 12, fontWeight: '700', color: '#64748b', width: 20},
  optPreviewText: {flex: 1, fontSize: 12, color: '#475569'},
  correctMark: {fontSize: 14, color: '#16a34a', fontWeight: '700'},

  rejectNote: {backgroundColor: '#fef2f2', borderRadius: 8, padding: 8, marginBottom: 8, borderLeftWidth: 3, borderLeftColor: '#dc2626'},
  rejectNoteText: {fontSize: 12, color: '#dc2626'},

  actRow: {flexDirection: 'row', gap: 8, marginTop: 8},
  editBtn: {paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#eff6ff', borderWidth: 1, borderColor: '#bfdbfe'},
  editBtnText: {fontSize: 12, color: '#2563eb', fontWeight: '600'},
  approveBtn: {paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8, backgroundColor: '#dcfce7', borderWidth: 1, borderColor: '#bbf7d0'},
  approveBtnText: {fontSize: 12, color: '#16a34a', fontWeight: '700'},
  rejectBtn: {paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8, backgroundColor: '#fee2e2'},
  rejectBtnText: {fontSize: 12, color: '#dc2626', fontWeight: '700'},
  deleteBtn: {paddingHorizontal: 12, paddingVertical: 7, borderRadius: 8, backgroundColor: '#fef2f2'},
  deleteBtnText: {fontSize: 14},

  fab: {position: 'absolute', bottom: 24, right: 20, backgroundColor: '#0f4c75', borderRadius: 28, paddingHorizontal: 20, paddingVertical: 14, elevation: 6, shadowColor: '#000', shadowOffset: {width: 0, height: 3}, shadowOpacity: 0.2, shadowRadius: 6},
  fabText: {color: '#fff', fontWeight: '700', fontSize: 15},

  // Reject modal
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 24},
  sheetHandle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  sheetTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  fieldLabel: {fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6},
  textInput: {borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#1e293b', backgroundColor: '#f8fafc'},
  sheetFooter: {flexDirection: 'row', padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: '#e2e8f0'},
  sheetCancelBtn: {flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingVertical: 12, alignItems: 'center'},
  sheetCancelBtnText: {fontSize: 14, color: '#64748b', fontWeight: '600'},
  sheetDangerBtn: {flex: 2, backgroundColor: '#dc2626', borderRadius: 10, paddingVertical: 12, alignItems: 'center'},
  sheetConfirmBtnText: {fontSize: 14, color: '#fff', fontWeight: '700'},
});

const fStyles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f4c75', paddingHorizontal: 16, paddingVertical: 14, paddingTop: Platform.OS === 'ios' ? 52 : 14},
  headerTitle: {color: '#fff', fontSize: 16, fontWeight: '700'},
  closeBtn: {color: '#fff', fontSize: 22, fontWeight: '300'},
  body: {padding: 16, paddingBottom: 40},
  row: {flexDirection: 'row'},
  field: {marginBottom: 12},
  label: {fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6},
  input: {borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#1e293b', backgroundColor: '#fff'},
  textarea: {height: 100, textAlignVertical: 'top'},
  picker: {flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#fff'},
  pickerText: {flex: 1, fontSize: 14, color: '#1e293b'},
  pickerArrow: {fontSize: 12, color: '#64748b'},
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 24, maxHeight: '60%'},
  sheetHandle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  sheetTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  opt: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f8fafc'},
  optActive: {backgroundColor: '#f0f9ff'},
  optText: {flex: 1, fontSize: 14, color: '#1e293b'},
  optTextActive: {color: '#0f4c75', fontWeight: '700'},
  optCheck: {fontSize: 16, color: '#0f4c75'},
  footer: {flexDirection: 'row', padding: 16, gap: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0'},
  cancelBtn: {flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingVertical: 13, alignItems: 'center'},
  cancelBtnText: {fontSize: 14, color: '#64748b', fontWeight: '600'},
  saveBtn: {flex: 2, backgroundColor: '#0f4c75', borderRadius: 10, paddingVertical: 13, alignItems: 'center'},
  saveBtnText: {fontSize: 14, color: '#fff', fontWeight: '700'},

  // Options section
  optionsSection: {marginBottom: 12, backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#e2e8f0'},
  optionsSectionTitle: {fontSize: 13, fontWeight: '700', color: '#1e293b', marginBottom: 10},
  optionsHint: {fontSize: 12, color: '#64748b', fontWeight: '400'},
  optionRow: {flexDirection: 'row', alignItems: 'center', marginBottom: 8, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 8, borderWidth: 1, borderColor: 'transparent'},
  optionRowCorrect: {backgroundColor: '#f0fdf4', borderColor: '#86efac'},
  optionRadio: {width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#cbd5e1', justifyContent: 'center', alignItems: 'center', marginRight: 8},
  optionRadioCorrect: {borderColor: '#16a34a'},
  optionRadioInner: {width: 10, height: 10, borderRadius: 5, backgroundColor: '#16a34a'},
  optionLabelWrap: {width: 24, alignItems: 'center', marginRight: 6},
  optionLabel: {fontSize: 13, fontWeight: '700', color: '#64748b'},
  optionInput: {flex: 1, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13, color: '#1e293b', backgroundColor: '#fff'},
  optionInputCorrect: {borderColor: '#86efac', backgroundColor: '#fff'},
  correctHint: {fontSize: 11, color: '#94a3b8', marginTop: 6, textAlign: 'center'},
});

export default QuestionBankScreen;
