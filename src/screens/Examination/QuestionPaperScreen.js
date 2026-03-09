import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, RefreshControl, Modal, TextInput,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';
import BranchSelector from '../../components/BranchSelector';

// ─── Exam Picker ──────────────────────────────────────────────────────────────

const ExamPicker = ({exams, selectedId, onSelect, loading, compact}) => {
  const [open, setOpen] = useState(false);
  const selected = exams.find(e => (e.examinationId || e.id) === selectedId);
  const label = selected ? (selected.examName || selected.examinationName || 'Exam') : 'All Exams';

  if (compact) {
    if (loading) return <ActivityIndicator size="small" color="#0f4c75" style={{marginLeft: 8}} />;
    return (
      <>
        <TouchableOpacity
          style={[styles.examFilterBtn, selectedId && styles.examFilterBtnActive]}
          onPress={() => setOpen(true)}>
          <Text style={[styles.examFilterText, selectedId && styles.examFilterTextActive]} numberOfLines={1}>
            {label}
          </Text>
          <Text style={[styles.examFilterArrow, selectedId && {color: '#fff'}]}>▾</Text>
        </TouchableOpacity>
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
            <View style={styles.sheet}>
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>Filter by Exam</Text>
              <TouchableOpacity style={[styles.sheetOpt, !selectedId && styles.sheetOptActive]}
                onPress={() => { onSelect(null); setOpen(false); }}>
                <Text style={[styles.sheetOptText, !selectedId && styles.sheetOptTextActive]}>All Exams</Text>
                {!selectedId && <Text style={{color: '#0f4c75', fontSize: 16}}>✓</Text>}
              </TouchableOpacity>
              <FlatList
                data={exams.filter((e, i, arr) => arr.findIndex(x => (x.examinationId || x.id) === (e.examinationId || e.id)) === i)}
                keyExtractor={(item, index) => `exam-${item.examinationId || item.id || index}`}
                renderItem={({item}) => {
                  const eid = item.examinationId || item.id;
                  const active = eid === selectedId;
                  return (
                    <TouchableOpacity style={[styles.sheetOpt, active && styles.sheetOptActive]}
                      onPress={() => { onSelect(eid); setOpen(false); }}>
                      <View style={{flex: 1}}>
                        <Text style={[styles.sheetOptText, active && styles.sheetOptTextActive]}>
                          {item.examName || item.examinationName}
                        </Text>
                        <Text style={styles.sheetOptSub}>{item.examCode} · {item.status}</Text>
                      </View>
                      {active && <Text style={{color: '#0f4c75', fontSize: 16}}>✓</Text>}
                    </TouchableOpacity>
                  );
                }}
                ListEmptyComponent={<Text style={{padding: 16, color: '#94a3b8'}}>No exams found</Text>}
              />
            </View>
          </TouchableOpacity>
        </Modal>
      </>
    );
  }

  if (loading) return (
    <View style={styles.pickerRow}>
      <ActivityIndicator size="small" color="#0f4c75" />
      <Text style={styles.pickerLoading}>Loading exams...</Text>
    </View>
  );
  return (
    <View style={styles.pickerRow}>
      <Text style={styles.pickerLabel}>Exam</Text>
      <TouchableOpacity style={styles.pickerBtn} onPress={() => setOpen(true)} activeOpacity={0.7}>
        <Text style={styles.pickerText} numberOfLines={1}>{label}</Text>
        <Text style={styles.pickerArrow}>▾</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Select Exam</Text>
            <FlatList
              data={exams.filter((e, i, arr) => arr.findIndex(x => (x.examinationId || x.id) === (e.examinationId || e.id)) === i)}
              keyExtractor={(item, index) => `exam-${item.examinationId || item.id || index}`}
              renderItem={({item}) => {
                const eid = item.examinationId || item.id;
                const active = eid === selectedId;
                return (
                  <TouchableOpacity style={[styles.sheetOpt, active && styles.sheetOptActive]}
                    onPress={() => { onSelect(eid); setOpen(false); }}>
                    <View style={{flex: 1}}>
                      <Text style={[styles.sheetOptText, active && styles.sheetOptTextActive]}>
                        {item.examName || item.examinationName}
                      </Text>
                      <Text style={styles.sheetOptSub}>{item.examCode} · {item.status}</Text>
                    </View>
                    {active && <Text style={{color: '#0f4c75', fontSize: 16}}>✓</Text>}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={<Text style={{padding: 16, color: '#94a3b8'}}>No exams found</Text>}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

// ─── Question View Modal ──────────────────────────────────────────────────────

const QuestionsModal = ({paper, visible, onClose}) => {
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (visible && paper) {
      setError(null);
      setQuestions([]);
      loadQuestions();
    } else {
      setQuestions([]);
      setError(null);
    }
  }, [visible, paper]);

  const loadQuestions = async () => {
    const paperId = paper.paperId || paper.questionPaperId || paper.id;
    if (!paperId) { setError('Invalid paper ID'); return; }
    setLoading(true);
    try {
      const items = await examinationService.getPaperItems(paperId);
      if (!Array.isArray(items) || !items.length) {
        setQuestions([]);
        setLoading(false);
        return;
      }
      // Handle different field names for questionId
      const qList = await Promise.all(
        items.map((item, idx) => {
          const qId = item.questionId || item.question_id || item.questionsId || item.id;
          if (!qId) return Promise.resolve({
            questionText: `Question ${idx + 1}`,
            marks: item.marks,
            questionNumber: item.questionNumber || item.order || idx + 1,
            options: [],
          });
          return examinationService.getQuestionWithOptions(qId)
            .then(q => {
              // q might be nested: { question: {...}, options: [...] } or flat
              const flat = (q && typeof q === 'object' && q.question && typeof q.question === 'object')
                ? {...q.question, options: q.options || q.answerOptions || []}
                : q;
              return {
                questionId: flat.questionId || flat.id || qId,
                questionText: typeof flat.questionText === 'string' ? flat.questionText : '',
                questionTextHtml: typeof flat.questionTextHtml === 'string' ? flat.questionTextHtml : '',
                questionType: typeof flat.questionType === 'string' ? flat.questionType : '',
                difficultyLevel: typeof flat.difficultyLevel === 'string' ? flat.difficultyLevel : '',
                bloomLevel: typeof flat.bloomLevel === 'string' ? flat.bloomLevel : '',
                marks: item.marks ?? flat.marks,
                negativeMarks: flat.negativeMarks,
                options: Array.isArray(flat.options) ? flat.options
                  : Array.isArray(flat.answerOptions) ? flat.answerOptions : [],
                questionNumber: item.questionNumber || item.order || idx + 1,
              };
            })
            .catch(() => ({
              questionText: `Question ${idx + 1} (failed to load)`,
              marks: item.marks,
              questionNumber: item.questionNumber || item.order || idx + 1,
              options: [],
            }));
        })
      );
      setQuestions(qList.filter(Boolean));
    } catch (e) {
      setError(e.message || 'Failed to load questions');
    } finally {
      setLoading(false);
    }
  };

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={qStyles.root}>
        {/* Header */}
        <View style={qStyles.header}>
          <TouchableOpacity onPress={onClose} style={qStyles.closeBtn}>
            <Text style={qStyles.closeBtnText}>←</Text>
          </TouchableOpacity>
          <Text style={qStyles.headerTitle} numberOfLines={1}>
            {paper?.paperName || 'Question Paper'}
          </Text>
        </View>

        {/* Meta bar */}
        <View style={qStyles.metaBar}>
          <Text style={qStyles.metaItem}>📄 {paper?.paperCode || '—'}</Text>
          <Text style={qStyles.metaDot}>·</Text>
          <Text style={qStyles.metaItem}>❓ {paper?.totalQuestions ?? '—'} Qs</Text>
          <Text style={qStyles.metaDot}>·</Text>
          <Text style={qStyles.metaItem}>🏆 {paper?.totalMarks ?? '—'} marks</Text>
          {(paper?.isFinal || paper?.status === 'final' || paper?.status === 'FINALIZED') && (
            <View style={qStyles.finalBadge}><Text style={qStyles.finalBadgeText}>✓ Final</Text></View>
          )}
        </View>

        {/* Content */}
        {loading ? (
          <View style={qStyles.center}>
            <ActivityIndicator size="large" color="#0f4c75" />
            <Text style={qStyles.loadingText}>Loading questions...</Text>
          </View>
        ) : error ? (
          <View style={qStyles.center}>
            <Text style={qStyles.errorIcon}>⚠️</Text>
            <Text style={qStyles.errorText}>{error}</Text>
            <TouchableOpacity style={qStyles.retryBtn} onPress={() => { setError(null); loadQuestions(); }}>
              <Text style={qStyles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !questions.length ? (
          <View style={qStyles.center}>
            <Text style={qStyles.emptyIcon}>📭</Text>
            <Text style={qStyles.emptyText}>No questions in this paper yet</Text>
          </View>
        ) : (
          <FlatList
            data={questions}
            keyExtractor={(item, i) => String(item.questionId || item.id || i)}
            contentContainerStyle={{padding: 16, paddingBottom: 40}}
            renderItem={({item, index}) => {
              const options = Array.isArray(item.options) ? item.options
                : Array.isArray(item.answerOptions) ? item.answerOptions : [];
              // Safely extract question text — API may return questionText, questionTextHtml, or nested object
              const qText = typeof item.questionText === 'string' && item.questionText
                ? item.questionText.replace(/<[^>]*>/g, '')
                : typeof item.questionTextHtml === 'string' && item.questionTextHtml
                  ? item.questionTextHtml.replace(/<[^>]*>/g, '')
                  : `Question ${index + 1}`;
              return (
                <View style={qStyles.qCard}>
                  <View style={qStyles.qHeader}>
                    <View style={qStyles.qNumBadge}>
                      <Text style={qStyles.qNum}>{item.questionNumber || index + 1}</Text>
                    </View>
                    <View style={{flex: 1}}>
                      <Text style={qStyles.qText}>{qText}</Text>
                      <View style={qStyles.qMeta}>
                        {typeof item.questionType === 'string' ? <Text style={qStyles.qMetaChip}>{item.questionType}</Text> : null}
                        {item.marks != null ? <Text style={qStyles.qMetaChip}>🏆 {item.marks} marks</Text> : null}
                        {typeof item.difficultyLevel === 'string' ? <Text style={qStyles.qMetaChip}>⚡ {item.difficultyLevel}</Text> : null}
                      </View>
                    </View>
                  </View>
                  {options.length > 0 && (
                    <View style={qStyles.optList}>
                      {options.map((opt, oi) => {
                        const isCorrect = opt.isCorrect || opt.correct;
                        const rawText = typeof opt === 'string' ? opt : (opt.optionText || opt.text || '');
                        const text = typeof rawText === 'string' ? rawText : `Option ${oi + 1}`;
                        return (
                          <View key={oi} style={[qStyles.optRow, isCorrect && qStyles.optRowCorrect]}>
                            <View style={[qStyles.optBadge, isCorrect && qStyles.optBadgeCorrect]}>
                              <Text style={[qStyles.optBadgeText, isCorrect && {color: '#fff'}]}>
                                {String.fromCharCode(65 + oi)}
                              </Text>
                            </View>
                            <Text style={[qStyles.optText, isCorrect && qStyles.optTextCorrect]}>{text}</Text>
                            {isCorrect && <Text style={qStyles.correctMark}>✓</Text>}
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            }}
          />
        )}
      </View>
    </Modal>
  );
};

const qStyles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#f0f4f8'},
  header: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#0f4c75',
    paddingTop: Platform.OS === 'ios' ? 54 : 16, paddingBottom: 14, paddingHorizontal: 12},
  closeBtn: {marginRight: 10, padding: 4},
  closeBtnText: {color: '#fff', fontSize: 22, fontWeight: '300'},
  headerTitle: {flex: 1, color: '#fff', fontSize: 16, fontWeight: '700'},
  metaBar: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  metaItem: {fontSize: 12, color: '#64748b', marginRight: 4},
  metaDot: {fontSize: 12, color: '#cbd5e1', marginRight: 4},
  finalBadge: {marginLeft: 8, backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10},
  finalBadgeText: {fontSize: 11, fontWeight: '700', color: '#16a34a'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32},
  loadingText: {marginTop: 12, fontSize: 14, color: '#64748b'},
  errorIcon: {fontSize: 40, marginBottom: 12},
  errorText: {fontSize: 15, color: '#dc2626', textAlign: 'center', marginBottom: 16},
  retryBtn: {backgroundColor: '#0f4c75', paddingHorizontal: 24, paddingVertical: 10, borderRadius: 10},
  retryBtnText: {color: '#fff', fontWeight: '700'},
  emptyIcon: {fontSize: 48, marginBottom: 12},
  emptyText: {fontSize: 15, color: '#94a3b8', textAlign: 'center'},
  qCard: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12,
    shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.06, shadowRadius: 4, elevation: 2},
  qHeader: {flexDirection: 'row', marginBottom: 10},
  qNumBadge: {width: 28, height: 28, borderRadius: 14, backgroundColor: '#0f4c75',
    justifyContent: 'center', alignItems: 'center', marginRight: 12, marginTop: 2},
  qNum: {color: '#fff', fontSize: 12, fontWeight: '700'},
  qText: {fontSize: 14, fontWeight: '600', color: '#1e293b', lineHeight: 20},
  qMeta: {flexDirection: 'row', flexWrap: 'wrap', marginTop: 6},
  qMetaChip: {fontSize: 11, color: '#64748b', backgroundColor: '#f1f5f9',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, marginRight: 6, marginBottom: 4},
  optList: {borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 10},
  optRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 8,
    paddingHorizontal: 6, borderRadius: 8, marginBottom: 4},
  optRowCorrect: {backgroundColor: '#dcfce7'},
  optBadge: {width: 24, height: 24, borderRadius: 12, backgroundColor: '#f1f5f9',
    justifyContent: 'center', alignItems: 'center', marginRight: 10},
  optBadgeCorrect: {backgroundColor: '#16a34a'},
  optBadgeText: {fontSize: 11, fontWeight: '700', color: '#64748b'},
  optText: {flex: 1, fontSize: 13, color: '#475569'},
  optTextCorrect: {color: '#15803d', fontWeight: '600'},
  correctMark: {fontSize: 16, color: '#16a34a', fontWeight: '700'},
});

// ─── Create Paper Modal ───────────────────────────────────────────────────────

const CreatePaperModal = ({visible, examId, orgId, branchId, userId, onClose, onCreated}) => {
  const [form, setForm] = useState({
    paperCode: '', paperName: '', version: '1',
    totalQuestions: '', totalMarks: '', randomizationEnabled: false,
  });
  const [saving, setSaving] = useState(false);

  const f = k => v => setForm(p => ({...p, [k]: v}));

  const save = async () => {
    if (!form.paperCode.trim()) return Alert.alert('Validation', 'Paper code is required');
    if (!form.paperName.trim()) return Alert.alert('Validation', 'Paper name is required');
    if (!form.totalQuestions || isNaN(Number(form.totalQuestions))) return Alert.alert('Validation', 'Total questions required');
    if (!form.totalMarks || isNaN(Number(form.totalMarks))) return Alert.alert('Validation', 'Total marks required');
    setSaving(true);
    try {
      await examinationService.createQuestionPaper({
        examId,
        organizationId: orgId,
        branchId,
        createdBy: userId,
        paperCode: form.paperCode.trim(),
        paperName: form.paperName.trim(),
        version: Number(form.version) || 1,
        totalQuestions: Number(form.totalQuestions),
        totalMarks: Number(form.totalMarks),
        questionSelectionType: 'manual',
        randomizationEnabled: form.randomizationEnabled,
        isFinal: false,
      });
      onCreated();
      onClose();
      setForm({paperCode: '', paperName: '', version: '1', totalQuestions: '', totalMarks: '', randomizationEnabled: false});
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setSaving(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={styles.createSheet}>
          <View style={styles.sheetHandle} />
          <Text style={styles.sheetTitle}>Create Question Paper</Text>
          <ScrollView contentContainerStyle={{padding: 16}}>
            <Text style={styles.fieldLabel}>Paper Code *</Text>
            <TextInput style={styles.textInput} value={form.paperCode} onChangeText={f('paperCode')}
              placeholder="e.g. MATH-QP-2025" placeholderTextColor="#94a3b8" autoCapitalize="characters" />
            <Text style={styles.fieldLabel}>Paper Name *</Text>
            <TextInput style={styles.textInput} value={form.paperName} onChangeText={f('paperName')}
              placeholder="e.g. Mathematics Final Paper" placeholderTextColor="#94a3b8" />
            <View style={{flexDirection: 'row', gap: 12}}>
              <View style={{flex: 1}}>
                <Text style={styles.fieldLabel}>Total Questions *</Text>
                <TextInput style={styles.textInput} value={form.totalQuestions} onChangeText={f('totalQuestions')}
                  placeholder="50" placeholderTextColor="#94a3b8" keyboardType="number-pad" />
              </View>
              <View style={{flex: 1}}>
                <Text style={styles.fieldLabel}>Total Marks *</Text>
                <TextInput style={styles.textInput} value={form.totalMarks} onChangeText={f('totalMarks')}
                  placeholder="100" placeholderTextColor="#94a3b8" keyboardType="number-pad" />
              </View>
            </View>
            <Text style={styles.fieldLabel}>Version</Text>
            <TextInput style={styles.textInput} value={form.version} onChangeText={f('version')}
              placeholder="1" placeholderTextColor="#94a3b8" keyboardType="number-pad" />
            <TouchableOpacity style={styles.toggleRow} onPress={() => f('randomizationEnabled')(!form.randomizationEnabled)}>
              <View style={[styles.toggle, form.randomizationEnabled && styles.toggleOn]}>
                <View style={[styles.toggleKnob, form.randomizationEnabled && styles.toggleKnobOn]} />
              </View>
              <Text style={styles.toggleLabel}>Randomize Question Order</Text>
            </TouchableOpacity>
          </ScrollView>
          <View style={styles.sheetFooter}>
            <TouchableOpacity style={styles.sheetCancelBtn} onPress={onClose}>
              <Text style={styles.sheetCancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.sheetConfirmBtn} onPress={save} disabled={saving}>
              {saving ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.sheetConfirmBtnText}>Create Paper</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ─── Main Screen ──────────────────────────────────────────────────────────────

const QuestionPaperScreen = () => {
  const {orgId, branchId: authBranchId, primaryRole, userId} = useAuth();
  const isOrgAdmin = primaryRole === 'ORG_ADMIN';
  const isStudent = primaryRole === 'STUDENT';
  const canManage = !isStudent;

  const [selectedBranchId, setSelectedBranchId] = useState(authBranchId || null);
  const [exams, setExams] = useState([]);
  const [examsLoading, setExamsLoading] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState(null); // optional filter only
  const [allPapers, setAllPapers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [search, setSearch] = useState('');

  // Modals
  const [viewPaper, setViewPaper] = useState(null);
  const [createVisible, setCreateVisible] = useState(false);

  const effectiveBranchId = selectedBranchId || authBranchId;

  useEffect(() => {
    if (orgId && effectiveBranchId) {
      loadExams();
      loadPapers();
    }
  }, [selectedBranchId, orgId]);

  const loadExams = async () => {
    setExamsLoading(true);
    try {
      const data = await examinationService.getExaminationsByOrganization(orgId, effectiveBranchId);
      setExams(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error loading exams', e.message);
    } finally { setExamsLoading(false); }
  };

  const loadPapers = async (isRefresh = false) => {
    if (!orgId || !effectiveBranchId) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await examinationService.getQuestionPapersByOrganization(orgId, effectiveBranchId);
      setAllPapers(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error loading papers', e.message);
    } finally { setLoading(false); setRefreshing(false); }
  };

  // Filter papers by selected exam and search
  const papers = allPapers.filter(p => {
    const matchesExam = !selectedExamId || (p.examId || p.examinationId) === selectedExamId;
    const matchesSearch = !search || (p.paperName || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.paperCode || '').toLowerCase().includes(search.toLowerCase());
    return matchesExam && matchesSearch;
  });

  const handleFinalize = paper => {
    const paperId = paper.paperId || paper.id;
    Alert.alert('Finalize Paper', 'Once finalized, the paper cannot be edited. Proceed?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Finalize', onPress: async () => {
        setActionLoading(paperId);
        try {
          await examinationService.finalizeQuestionPaper(paperId, userId);
          loadPapers();
          Alert.alert('Success', 'Question paper has been finalized!');
        } catch (e) {
          Alert.alert('Error', e.message);
        } finally { setActionLoading(null); }
      }},
    ]);
  };

  const handleDelete = paper => {
    const paperId = paper.paperId || paper.id;
    Alert.alert('Delete Paper', `Delete "${paper.paperName}"? This cannot be undone.`, [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Delete', style: 'destructive', onPress: async () => {
        setActionLoading(paperId);
        try {
          await examinationService.deleteQuestionPaper(paperId);
          loadPapers();
        } catch (e) {
          Alert.alert('Error', e.message);
        } finally { setActionLoading(null); }
      }},
    ]);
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

      {/* Search + optional exam filter row */}
      <View style={styles.filterRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search papers..."
          placeholderTextColor="#94a3b8"
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')} style={{paddingHorizontal: 6}}>
            <Text style={styles.clearBtn}>✕</Text>
          </TouchableOpacity>
        ) : null}
        <ExamPicker
          exams={exams}
          selectedId={selectedExamId}
          onSelect={id => setSelectedExamId(prev => prev === id ? null : id)}
          loading={examsLoading}
          compact
        />
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>
      ) : (
        <FlatList
          data={papers}
          keyExtractor={(item, i) => String(item.paperId || item.id || i)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadPapers(true)} colors={['#0f4c75']} />}
          renderItem={({item}) => {
            const pid = item.paperId || item.id;
            const busy = actionLoading === pid;
            const isFinalized = item.isFinal || item.isFinalized || item.status === 'FINALIZED' || item.status === 'final';
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.paperIconWrap}><Text style={styles.paperIcon}>📄</Text></View>
                  <View style={{flex: 1}}>
                    <View style={{flexDirection: 'row', alignItems: 'center'}}>
                      <Text style={[styles.paperName, {flex: 1}]} numberOfLines={1}>{item.paperName || 'Question Paper'}</Text>
                      <View style={[styles.statusBadge, {backgroundColor: isFinalized ? '#dcfce7' : '#fef9c3'}]}>
                        <Text style={[styles.statusBadgeText, {color: isFinalized ? '#16a34a' : '#d97706'}]}>
                          {isFinalized ? '✓ Final' : 'Draft'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.paperCode}>{item.paperCode || ''}</Text>
                    {item.version ? <Text style={styles.paperVersion}>v{item.version}</Text> : null}
                  </View>
                </View>

                <View style={styles.paperMeta}>
                  {item.totalQuestions != null && <Text style={styles.paperMetaItem}>❓ {item.totalQuestions} Qs</Text>}
                  {item.totalMarks != null && <Text style={styles.paperMetaItem}>🏆 {item.totalMarks} marks</Text>}
                  {item.randomizationEnabled && <Text style={styles.paperMetaItem}>🔀 Randomized</Text>}
                </View>

                {busy ? (
                  <View style={styles.actRow}><ActivityIndicator color="#0f4c75" /></View>
                ) : (
                  <View style={styles.actRow}>
                    <TouchableOpacity style={styles.viewBtn} onPress={() => setViewPaper(item)}>
                      <Text style={styles.viewBtnText}>👁 View Questions</Text>
                    </TouchableOpacity>
                    {canManage && !isFinalized && (
                      <TouchableOpacity style={styles.finalizeBtn} onPress={() => handleFinalize(item)}>
                        <Text style={styles.finalizeBtnText}>✓ Finalize</Text>
                      </TouchableOpacity>
                    )}
                    {canManage && !isFinalized && (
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
              <Text style={styles.emptyIcon}>📄</Text>
              <Text style={styles.emptyText}>
                {search || selectedExamId ? 'No papers match your filter' : 'No question papers yet'}
              </Text>
              {canManage && !search && !selectedExamId && (
                <Text style={styles.emptyHint}>Tap "+ Create Paper" to add one</Text>
              )}
            </View>
          }
          contentContainerStyle={{padding: 16, paddingBottom: 100}}
        />
      )}

      {/* FAB */}
      {canManage && (
        <TouchableOpacity style={styles.fab} onPress={() => setCreateVisible(true)}>
          <Text style={styles.fabText}>+ Create Paper</Text>
        </TouchableOpacity>
      )}

      <QuestionsModal paper={viewPaper} visible={!!viewPaper} onClose={() => setViewPaper(null)} />

      <CreatePaperModal
        visible={createVisible}
        examId={selectedExamId}
        orgId={orgId}
        branchId={effectiveBranchId}
        userId={userId}
        onClose={() => setCreateVisible(false)}
        onCreated={() => loadPapers()}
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
  examFilterBtn: {flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, marginLeft: 8, backgroundColor: '#f8fafc', maxWidth: 130},
  examFilterBtnActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  examFilterText: {fontSize: 12, fontWeight: '600', color: '#64748b', marginRight: 4, flex: 1},
  examFilterTextActive: {color: '#fff'},
  examFilterArrow: {fontSize: 11, color: '#64748b'},

  pickerRow: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  pickerLabel: {fontSize: 13, fontWeight: '600', color: '#64748b', minWidth: 36, marginRight: 10},
  pickerBtn: {flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8},
  pickerText: {flex: 1, fontSize: 14, fontWeight: '600', color: '#0f4c75'},
  pickerArrow: {fontSize: 12, color: '#64748b', marginLeft: 6},
  pickerLoading: {fontSize: 13, color: '#64748b', marginLeft: 8},

  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardTop: {flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10},
  paperIconWrap: {width: 44, height: 44, borderRadius: 10, backgroundColor: '#eff6ff', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  paperIcon: {fontSize: 22},
  paperName: {fontSize: 15, fontWeight: '700', color: '#1e293b', flex: 1},
  paperCode: {fontSize: 11, color: '#0f4c75', fontWeight: '600', marginTop: 2},
  paperVersion: {fontSize: 11, color: '#94a3b8', marginTop: 2},
  finalBadge: {backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10},
  finalBadgeText: {fontSize: 11, fontWeight: '700', color: '#16a34a'},
  statusBadge: {paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, marginLeft: 6},
  statusBadgeText: {fontSize: 11, fontWeight: '700'},
  paperMeta: {flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10},
  paperMetaItem: {fontSize: 12, color: '#64748b', marginRight: 12},
  actRow: {flexDirection: 'row'},
  viewBtn: {flex: 1, backgroundColor: '#eff6ff', borderRadius: 8, paddingVertical: 9, alignItems: 'center', borderWidth: 1, borderColor: '#bfdbfe'},
  viewBtnText: {fontSize: 12, color: '#2563eb', fontWeight: '700'},
  finalizeBtn: {paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, backgroundColor: '#dcfce7', borderWidth: 1, borderColor: '#bbf7d0', marginLeft: 8},
  finalizeBtnText: {fontSize: 12, color: '#16a34a', fontWeight: '700'},
  deleteBtn: {paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, backgroundColor: '#fee2e2', marginLeft: 8},
  deleteBtnText: {fontSize: 14},

  fab: {position: 'absolute', bottom: 24, right: 20, backgroundColor: '#0f4c75', borderRadius: 28, paddingHorizontal: 20, paddingVertical: 14, elevation: 6, shadowColor: '#000', shadowOffset: {width: 0, height: 3}, shadowOpacity: 0.2, shadowRadius: 6},
  fabText: {color: '#fff', fontWeight: '700', fontSize: 15},

  // Overlay / sheet
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '80%', paddingBottom: 24},
  createSheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '90%'},
  sheetHandle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  sheetTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  sheetOpt: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f8fafc'},
  sheetOptActive: {backgroundColor: '#f0f9ff'},
  sheetOptText: {fontSize: 14, color: '#1e293b', fontWeight: '500'},
  sheetOptTextActive: {color: '#0f4c75', fontWeight: '700'},
  sheetOptSub: {fontSize: 12, color: '#94a3b8', marginTop: 2},
  sheetFooter: {flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: '#e2e8f0'},
  sheetCancelBtn: {flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingVertical: 12, alignItems: 'center'},
  sheetCancelBtnText: {fontSize: 14, color: '#64748b', fontWeight: '600'},
  sheetConfirmBtn: {flex: 2, backgroundColor: '#0f4c75', borderRadius: 10, paddingVertical: 12, alignItems: 'center'},
  sheetConfirmBtnText: {fontSize: 14, color: '#fff', fontWeight: '700'},

  // Form
  fieldLabel: {fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 12},
  textInput: {borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#1e293b', backgroundColor: '#f8fafc', marginBottom: 4},
  toggleRow: {flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 12},
  toggle: {width: 44, height: 24, borderRadius: 12, backgroundColor: '#e2e8f0', justifyContent: 'center', paddingHorizontal: 2},
  toggleOn: {backgroundColor: '#0f4c75'},
  toggleKnob: {width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 2, elevation: 2},
  toggleKnobOn: {alignSelf: 'flex-end'},
  toggleLabel: {fontSize: 14, color: '#1e293b', fontWeight: '500'},

  // Question modal
  modalHeader: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f4c75', paddingHorizontal: 16, paddingVertical: 14, paddingTop: Platform.OS === 'ios' ? 52 : 14},
  modalHeaderTitle: {color: '#fff', fontSize: 16, fontWeight: '700', flex: 1},
  modalCloseBtn: {color: '#fff', fontSize: 22, fontWeight: '300', marginLeft: 12},
  paperMetaBar: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', gap: 12},
  paperMetaBarItem: {fontSize: 12, color: '#64748b'},
  finalizedBadge: {backgroundColor: '#dcfce7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10},

  // Question cards
  qCard: {backgroundColor: '#fff', borderRadius: 12, padding: 16, marginBottom: 12},
  qHeader: {flexDirection: 'row', gap: 12, marginBottom: 10},
  qNumBadge: {width: 28, height: 28, borderRadius: 14, backgroundColor: '#0f4c75', justifyContent: 'center', alignItems: 'center'},
  qNum: {color: '#fff', fontSize: 12, fontWeight: '700'},
  qText: {fontSize: 14, fontWeight: '600', color: '#1e293b', lineHeight: 20},
  qMeta: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6},
  qMetaItem: {fontSize: 11, color: '#64748b', backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10},
  optionsContainer: {borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: 10},
  optRow: {flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 8, marginBottom: 4},
  optRowCorrect: {backgroundColor: '#dcfce7'},
  optLetter: {width: 24, height: 24, borderRadius: 12, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', marginRight: 10},
  optLetterCorrect: {backgroundColor: '#16a34a'},
  optLetterText: {fontSize: 11, fontWeight: '700', color: '#64748b'},
  optText: {flex: 1, fontSize: 13, color: '#475569'},
  optTextCorrect: {color: '#15803d', fontWeight: '600'},
  correctMark: {fontSize: 16, color: '#16a34a', fontWeight: '700'},
});

export default QuestionPaperScreen;
