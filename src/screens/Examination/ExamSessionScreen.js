import React, {useState, useEffect, useRef, useCallback} from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Alert, ActivityIndicator, BackHandler, Platform,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';

const ExamSessionScreen = ({route, navigation}) => {
  const {examId, examTitle, duration, totalMarks} = route.params || {};
  const {userId} = useAuth();

  const [sessionId, setSessionId] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});    // { questionId: optionValue }
  const [flagged, setFlagged] = useState({});    // { questionId: bool }
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState((duration || 60) * 60);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);

  const timerRef = useRef(null);
  const saveDebounceRef = useRef(null);

  // Block hardware back during active exam
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!submitted) {
        Alert.alert('Exit Exam', 'Exit now? Your progress may be lost.', [
          {text: 'Stay', style: 'cancel'},
          {text: 'Exit', style: 'destructive', onPress: () => navigation.goBack()},
        ]);
        return true;
      }
      return false;
    });
    return () => handler.remove();
  }, [submitted]);

  useEffect(() => {
    loadExam();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    };
  }, []);

  // Start countdown after session is ready
  useEffect(() => {
    if (sessionId && !submitted) {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            handleAutoSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [sessionId, submitted]);

  // ─── Load exam: papers → items → questions + start session ────────────────

  const loadExam = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      // 1. Get question papers for this exam
      const papers = await examinationService.getQuestionPapersByExam(examId);
      if (!papers?.length) throw new Error('No question paper found for this exam. Please contact your administrator.');

      const paper = papers[0];
      const paperId = paper.paperId || paper.id;

      // 2. Get items in the paper
      const items = await examinationService.getPaperItems(paperId);
      if (!items?.length) throw new Error('No questions found in this exam paper. Please contact your administrator.');

      // 3. Load each question with options in parallel
      const qResults = await Promise.all(
        items.map(item =>
          examinationService.getQuestionWithOptions(item.questionId).then(q => ({
            ...q,
            marks: item.marks,
            questionNumber: item.questionNumber || item.order || item.sequence,
          })).catch(() => null)
        )
      );
      const loadedQuestions = qResults.filter(Boolean);
      if (!loadedQuestions.length) throw new Error('Failed to load questions. Please try again.');

      setQuestions(loadedQuestions);

      // Init answer & flag maps
      const initAnswers = {};
      const initFlagged = {};
      loadedQuestions.forEach(q => {
        const qid = q.questionId || q.id;
        initAnswers[qid] = null;
        initFlagged[qid] = false;
      });
      setAnswers(initAnswers);
      setFlagged(initFlagged);

      // 4. Find student's registration for this exam
      let registrationId = null;
      try {
        const regs = await examinationService.getRegistrationsByStudent(userId);
        const myReg = (regs || []).find(r =>
          String(r.examId || r.examinationId) === String(examId)
        );
        registrationId = myReg?.registrationId || myReg?.id || null;
      } catch {
        // Registration lookup failure is non-fatal
      }

      // 5. Start exam session
      const now = new Date();
      const endTime = new Date(now.getTime() + (duration || 60) * 60 * 1000);
      const sessionPayload = {
        examId,
        studentId: userId,
        ...(registrationId && {registrationId}),
        sessionToken: `sess_${userId}_${examId}_${now.getTime()}`,
        startTime: now.toISOString(),
        scheduledEndTime: endTime.toISOString(),
        sessionStatus: 'active',
        proctoringEnabled: false,
      };
      const sess = await examinationService.startExamSession(sessionPayload);
      setSessionId(sess?.sessionId || sess?.id);

    } catch (e) {
      setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // ─── Auto-save answer (debounced, best-effort) ────────────────────────────

  const saveAnswerToServer = useCallback((qId, value, qNumber) => {
    if (!sessionId) return;
    if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    saveDebounceRef.current = setTimeout(async () => {
      try {
        await examinationService.saveAnswer(sessionId, {
          examId,
          studentId: userId,
          questionId: qId,
          questionNumber: qNumber,
          answerText: value !== null ? String(value) : '',
          isAttempted: value !== null,
          isFlagged: flagged[qId] || false,
          answerStatus: value !== null ? 'attempted' : 'not_attempted',
        });
      } catch {
        // best-effort — local state is source of truth until submit
      }
    }, 1500);
  }, [sessionId, examId, userId, flagged]);

  const selectAnswer = (questionId, optionValue, questionNumber) => {
    setAnswers(prev => ({...prev, [questionId]: optionValue}));
    saveAnswerToServer(questionId, optionValue, questionNumber);
  };

  const toggleFlag = questionId => {
    setFlagged(prev => ({...prev, [questionId]: !prev[questionId]}));
  };

  // ─── Submit ───────────────────────────────────────────────────────────────

  const submitExam = async (submissionType = 'manual') => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (saveDebounceRef.current) clearTimeout(saveDebounceRef.current);
    setSubmitting(true);
    try {
      const res = await examinationService.submitExamSession(sessionId, submissionType);
      setResult(res);
      setSubmitted(true);
    } catch (e) {
      Alert.alert('Submission Error', e.message || 'Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAutoSubmit = useCallback(() => {
    if (!submitted) {
      Alert.alert('Time Up!', 'Your exam has been auto-submitted.');
      submitExam('timeout');
    }
  }, [submitted, sessionId]);

  const confirmSubmit = () => {
    const answered = Object.values(answers).filter(a => a !== null).length;
    const flaggedCount = Object.values(flagged).filter(Boolean).length;
    const unanswered = questions.length - answered;
    Alert.alert(
      'Submit Exam',
      `Answered: ${answered}/${questions.length}${unanswered > 0 ? `\n${unanswered} unanswered` : ''}${flaggedCount > 0 ? `\n${flaggedCount} flagged for review` : ''}\n\nSubmit now?`,
      [
        {text: 'Review', style: 'cancel'},
        {text: 'Submit', onPress: () => submitExam('manual')},
      ],
    );
  };

  // ─── Helpers ──────────────────────────────────────────────────────────────

  const formatTime = secs => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const timeColor = timeLeft < 60 ? '#dc2626' : timeLeft < 300 ? '#d97706' : '#16a34a';
  const answered = Object.values(answers).filter(a => a !== null).length;

  // ─── Loading / Error ──────────────────────────────────────────────────────

  if (loading) return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color="#0f4c75" />
      <Text style={styles.loadingText}>Loading exam...</Text>
      <Text style={styles.loadingSubText}>Fetching questions, please wait</Text>
    </View>
  );

  if (loadError) return (
    <View style={styles.center}>
      <Text style={styles.errorIcon}>⚠️</Text>
      <Text style={styles.errorText}>{loadError}</Text>
      <TouchableOpacity style={styles.retryBtn} onPress={loadExam}>
        <Text style={styles.retryBtnText}>Retry</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.backBtnText}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );

  // ─── Result screen ────────────────────────────────────────────────────────

  if (submitted) {
    if (result) {
      const obtained = result.obtainedMarks ?? result.totalMarksObtained ?? result.score ?? 0;
      const total = result.totalMarks ?? totalMarks ?? 100;
      const pct = total > 0 ? Math.round((obtained / total) * 100) : 0;
      const passed = result.passFailStatus === 'PASS' || result.passed === true || pct >= 40;
      return (
        <View style={styles.resultContainer}>
          <View style={[styles.resultBadge, {backgroundColor: passed ? '#dcfce7' : '#fee2e2'}]}>
            <Text style={styles.resultIcon}>{passed ? '🎉' : '😔'}</Text>
            <Text style={[styles.resultStatus, {color: passed ? '#16a34a' : '#dc2626'}]}>
              {passed ? 'PASSED' : 'FAILED'}
            </Text>
            <Text style={styles.resultScore}>{obtained} / {total}</Text>
            <Text style={styles.resultPercent}>{pct}%</Text>
          </View>
          <Text style={styles.examTitleResult}>{examTitle}</Text>
          <View style={styles.resultStats}>
            {result.correctAnswers != null && (
              <View style={styles.statItem}>
                <Text style={[styles.statValue, {color: '#16a34a'}]}>{result.correctAnswers}</Text>
                <Text style={styles.statLabel}>Correct</Text>
              </View>
            )}
            {result.wrongAnswers != null && (
              <View style={styles.statItem}>
                <Text style={[styles.statValue, {color: '#dc2626'}]}>{result.wrongAnswers}</Text>
                <Text style={styles.statLabel}>Wrong</Text>
              </View>
            )}
            {result.skippedQuestions != null && (
              <View style={styles.statItem}>
                <Text style={[styles.statValue, {color: '#64748b'}]}>{result.skippedQuestions}</Text>
                <Text style={styles.statLabel}>Skipped</Text>
              </View>
            )}
          </View>
          <TouchableOpacity style={styles.doneBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.doneBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return (
      <View style={styles.center}>
        <Text style={styles.submittedIcon}>✅</Text>
        <Text style={styles.submittedText}>Exam Submitted!</Text>
        <Text style={styles.submittedSub}>Your result will be published shortly.</Text>
        <TouchableOpacity style={styles.doneBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.doneBtnText}>Done</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!questions.length) return (
    <View style={styles.center}>
      <Text style={styles.emptyIcon}>📭</Text>
      <Text style={styles.emptyText}>No questions found for this exam</Text>
      <TouchableOpacity style={styles.doneBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.doneBtnText}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );

  // ─── Exam UI ──────────────────────────────────────────────────────────────

  const currentQ = questions[currentIdx];
  const qId = currentQ?.questionId || currentQ?.id;
  const qNumber = currentQ?.questionNumber || currentIdx + 1;
  const options = currentQ?.options || currentQ?.answerOptions || [];
  const isFlagged = flagged[qId] || false;

  const getQStatus = (q) => {
    const id = q.questionId || q.id;
    const isCurr = id === qId;
    const isAns = answers[id] !== null;
    const isFlag = flagged[id];
    if (isCurr) return styles.qNavCurrent;
    if (isAns && isFlag) return styles.qNavAnsweredFlagged;
    if (isAns) return styles.qNavAnswered;
    if (isFlag) return styles.qNavFlagged;
    return styles.qNavUnanswered;
  };

  const getQTextStyle = (q) => {
    const id = q.questionId || q.id;
    const isCurr = id === qId;
    const isAns = answers[id] !== null;
    const isFlag = flagged[id];
    if (isCurr || isAns || isFlag) return styles.qNavTextActive;
    return styles.qNavText;
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{flex: 1}}>
          <Text style={styles.headerTitle} numberOfLines={1}>{examTitle}</Text>
          <Text style={styles.headerSub}>{answered}/{questions.length} answered</Text>
        </View>
        <View style={[styles.timer, {backgroundColor: timeColor + '20'}]}>
          <Text style={[styles.timerText, {color: timeColor}]}>{formatTime(timeLeft)}</Text>
        </View>
      </View>

      {/* Progress bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, {width: `${((currentIdx + 1) / questions.length) * 100}%`}]} />
      </View>

      {/* Question counter + flag */}
      <View style={styles.qCountRow}>
        <Text style={styles.qCount}>Q {currentIdx + 1} of {questions.length}</Text>
        {currentQ?.marks != null && <Text style={styles.qMarks}>🏆 {currentQ.marks} marks</Text>}
        <TouchableOpacity style={[styles.flagBtn, isFlagged && styles.flagBtnActive]} onPress={() => toggleFlag(qId)}>
          <Text style={styles.flagBtnText}>{isFlagged ? '🚩 Flagged' : '⚑ Flag'}</Text>
        </TouchableOpacity>
      </View>

      {/* Question + options */}
      <ScrollView style={styles.questionArea} contentContainerStyle={{padding: 16, paddingBottom: 8}}>
        <Text style={styles.questionText}>{currentQ?.questionText || currentQ?.question || `Question ${currentIdx + 1}`}</Text>

        {options.map((opt, idx) => {
          const optText = typeof opt === 'string' ? opt : opt.optionText || opt.text || `Option ${idx + 1}`;
          const optId = typeof opt === 'object' ? (opt.optionId || opt.id || idx) : idx;
          const isSelected = answers[qId] === optId;
          return (
            <TouchableOpacity key={idx} style={[styles.option, isSelected && styles.optionSelected]}
              onPress={() => selectAnswer(qId, optId, qNumber)}>
              <View style={[styles.optionCircle, isSelected && styles.optionCircleSelected]}>
                <Text style={[styles.optionLetter, isSelected && styles.optionLetterSelected]}>
                  {String.fromCharCode(65 + idx)}
                </Text>
              </View>
              <Text style={[styles.optionText, isSelected && styles.optionTextSelected]} numberOfLines={4}>
                {optText}
              </Text>
              {isSelected && <Text style={styles.selectedCheck}>✓</Text>}
            </TouchableOpacity>
          );
        })}

        {answers[qId] !== null && (
          <TouchableOpacity style={styles.clearBtn} onPress={() => selectAnswer(qId, null, qNumber)}>
            <Text style={styles.clearBtnText}>✕ Clear Answer</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Navigation buttons */}
      <View style={styles.navRow}>
        <TouchableOpacity
          style={[styles.navBtn, currentIdx === 0 && styles.navBtnDisabled]}
          onPress={() => setCurrentIdx(i => Math.max(0, i - 1))}
          disabled={currentIdx === 0}>
          <Text style={styles.navBtnText}>← Prev</Text>
        </TouchableOpacity>

        {currentIdx < questions.length - 1 ? (
          <TouchableOpacity style={styles.navBtnNext} onPress={() => setCurrentIdx(i => i + 1)}>
            <Text style={styles.navBtnNextText}>Next →</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.submitBtn} onPress={confirmSubmit} disabled={submitting}>
            {submitting
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.submitBtnText}>Submit Exam</Text>}
          </TouchableOpacity>
        )}
      </View>

      {/* Quick navigator */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.qNav} contentContainerStyle={{padding: 8, gap: 6}}>
        {questions.map((q, idx) => (
          <TouchableOpacity key={idx} style={[styles.qNavItem, getQStatus(q)]}
            onPress={() => setCurrentIdx(idx)}>
            <Text style={getQTextStyle(q)}>{idx + 1}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={styles.submitCompactBtn} onPress={confirmSubmit} disabled={submitting}>
          {submitting
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.submitCompactBtnText}>Submit</Text>}
        </TouchableOpacity>
      </ScrollView>

      {/* Legend */}
      <View style={styles.legend}>
        <View style={styles.legendItem}><View style={[styles.legendDot, {backgroundColor: '#0f4c75'}]} /><Text style={styles.legendText}>Current</Text></View>
        <View style={styles.legendItem}><View style={[styles.legendDot, {backgroundColor: '#16a34a'}]} /><Text style={styles.legendText}>Answered</Text></View>
        <View style={styles.legendItem}><View style={[styles.legendDot, {backgroundColor: '#d97706'}]} /><Text style={styles.legendText}>Flagged</Text></View>
        <View style={styles.legendItem}><View style={[styles.legendDot, {backgroundColor: '#e2e8f0'}]} /><Text style={styles.legendText}>Not attempted</Text></View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24},
  loadingText: {marginTop: 16, fontSize: 16, fontWeight: '600', color: '#1e293b'},
  loadingSubText: {marginTop: 6, fontSize: 13, color: '#64748b'},
  errorIcon: {fontSize: 48, marginBottom: 16},
  errorText: {fontSize: 14, color: '#dc2626', textAlign: 'center', marginBottom: 20, lineHeight: 22},
  retryBtn: {backgroundColor: '#0f4c75', borderRadius: 10, paddingHorizontal: 32, paddingVertical: 13, marginBottom: 12},
  retryBtnText: {color: '#fff', fontWeight: '700', fontSize: 15},
  backBtn: {paddingHorizontal: 24, paddingVertical: 12},
  backBtnText: {color: '#64748b', fontSize: 14},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 15, color: '#94a3b8', marginBottom: 20, textAlign: 'center'},

  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f4c75', padding: 14, paddingTop: Platform.OS === 'ios' ? 52 : 14},
  headerTitle: {fontSize: 15, fontWeight: '700', color: '#fff'},
  headerSub: {fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2},
  timer: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8},
  timerText: {fontSize: 20, fontWeight: '700'},

  progressTrack: {height: 4, backgroundColor: '#e2e8f0'},
  progressFill: {height: 4, backgroundColor: '#0f4c75'},

  qCountRow: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  qCount: {fontSize: 13, color: '#64748b', fontWeight: '600'},
  qMarks: {fontSize: 12, color: '#0f4c75', fontWeight: '600', marginLeft: 12},
  flagBtn: {marginLeft: 'auto', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, borderWidth: 1, borderColor: '#e2e8f0', backgroundColor: '#f8fafc'},
  flagBtnActive: {borderColor: '#d97706', backgroundColor: '#fef9c3'},
  flagBtnText: {fontSize: 12, fontWeight: '600', color: '#64748b'},

  questionArea: {flex: 1},
  questionText: {fontSize: 16, fontWeight: '600', color: '#1e293b', marginBottom: 20, lineHeight: 26},
  option: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 2, borderColor: 'transparent', shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  optionSelected: {borderColor: '#0f4c75', backgroundColor: '#eff6ff'},
  optionCircle: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  optionCircleSelected: {backgroundColor: '#0f4c75'},
  optionLetter: {fontSize: 13, fontWeight: '700', color: '#64748b'},
  optionLetterSelected: {color: '#fff'},
  optionText: {flex: 1, fontSize: 14, color: '#1e293b', lineHeight: 20},
  optionTextSelected: {color: '#0f4c75', fontWeight: '600'},
  selectedCheck: {fontSize: 16, color: '#0f4c75', fontWeight: '700', marginLeft: 8},
  clearBtn: {alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 14, borderRadius: 16, backgroundColor: '#f1f5f9', marginTop: 4},
  clearBtnText: {fontSize: 12, color: '#94a3b8', fontWeight: '600'},

  navRow: {flexDirection: 'row', justifyContent: 'space-between', padding: 10, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0'},
  navBtn: {paddingHorizontal: 20, paddingVertical: 11, borderRadius: 8, backgroundColor: '#f1f5f9'},
  navBtnDisabled: {opacity: 0.3},
  navBtnText: {fontSize: 14, color: '#64748b', fontWeight: '600'},
  navBtnNext: {paddingHorizontal: 24, paddingVertical: 11, borderRadius: 8, backgroundColor: '#0f4c75'},
  navBtnNextText: {fontSize: 14, color: '#fff', fontWeight: '700'},
  submitBtn: {paddingHorizontal: 24, paddingVertical: 11, borderRadius: 8, backgroundColor: '#16a34a'},
  submitBtnText: {fontSize: 14, color: '#fff', fontWeight: '700'},

  qNav: {backgroundColor: '#fff', maxHeight: 58, borderTopWidth: 1, borderTopColor: '#e2e8f0'},
  qNavItem: {width: 36, height: 36, borderRadius: 8, justifyContent: 'center', alignItems: 'center'},
  qNavCurrent: {backgroundColor: '#0f4c75'},
  qNavAnswered: {backgroundColor: '#dcfce7'},
  qNavFlagged: {backgroundColor: '#fef9c3', borderWidth: 1, borderColor: '#d97706'},
  qNavAnsweredFlagged: {backgroundColor: '#dcfce7', borderWidth: 1, borderColor: '#d97706'},
  qNavUnanswered: {backgroundColor: '#f1f5f9'},
  qNavText: {fontSize: 12, fontWeight: '600', color: '#64748b'},
  qNavTextActive: {fontSize: 12, fontWeight: '700', color: '#0f4c75'},
  submitCompactBtn: {paddingHorizontal: 14, height: 36, borderRadius: 8, backgroundColor: '#16a34a', justifyContent: 'center', alignItems: 'center'},
  submitCompactBtnText: {color: '#fff', fontWeight: '700', fontSize: 12},

  legend: {flexDirection: 'row', justifyContent: 'center', gap: 12, paddingVertical: 6, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#f1f5f9'},
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: 4},
  legendDot: {width: 10, height: 10, borderRadius: 5},
  legendText: {fontSize: 10, color: '#64748b'},

  // Result screen
  resultContainer: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#f0f4f8'},
  resultBadge: {width: 180, height: 180, borderRadius: 90, justifyContent: 'center', alignItems: 'center', marginBottom: 24},
  resultIcon: {fontSize: 40, marginBottom: 8},
  resultStatus: {fontSize: 18, fontWeight: '800'},
  resultScore: {fontSize: 28, fontWeight: '700', color: '#1e293b', marginTop: 6},
  resultPercent: {fontSize: 16, color: '#64748b', marginTop: 2},
  examTitleResult: {fontSize: 16, fontWeight: '700', color: '#1e293b', textAlign: 'center', marginBottom: 20},
  resultStats: {flexDirection: 'row', gap: 24, marginBottom: 32},
  statItem: {alignItems: 'center'},
  statValue: {fontSize: 24, fontWeight: '800'},
  statLabel: {fontSize: 12, color: '#64748b', fontWeight: '600', marginTop: 4},
  doneBtn: {backgroundColor: '#0f4c75', borderRadius: 12, paddingHorizontal: 40, paddingVertical: 14},
  doneBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},

  // Submitted without result
  submittedIcon: {fontSize: 64, marginBottom: 16},
  submittedText: {fontSize: 20, fontWeight: '700', color: '#1e293b', marginBottom: 8},
  submittedSub: {fontSize: 14, color: '#64748b', marginBottom: 28, textAlign: 'center'},
});

export default ExamSessionScreen;
