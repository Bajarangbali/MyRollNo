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

  const [session, setSession] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState((duration || 60) * 60); // seconds
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [result, setResult] = useState(null);

  const timerRef = useRef(null);

  // Prevent back nav during exam
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!submitted) {
        Alert.alert('Exit Exam', 'Are you sure you want to exit? Your progress will be lost.', [
          {text: 'Stay', style: 'cancel'},
          {text: 'Exit', style: 'destructive', onPress: () => navigation.goBack()},
        ]);
        return true;
      }
      return false;
    });
    return () => backHandler.remove();
  }, [submitted]);

  useEffect(() => {
    loadSession();
    return () => {if (timerRef.current) clearInterval(timerRef.current);};
  }, []);

  useEffect(() => {
    if (session && !submitted) {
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
    return () => {if (timerRef.current) clearInterval(timerRef.current);};
  }, [session, submitted]);

  const loadSession = async () => {
    try {
      const data = await examinationService.startExam(examId);
      setSession(data);
      const qs = data.questions || data.questionList || [];
      setQuestions(qs);
      // Initialize answers map
      const initAnswers = {};
      qs.forEach(q => {initAnswers[q.questionId || q.id] = null;});
      setAnswers(initAnswers);
    } catch (e) {
      Alert.alert('Error', e.message, [{text: 'Go Back', onPress: () => navigation.goBack()}]);
    } finally {
      setLoading(false);
    }
  };

  const handleAutoSubmit = useCallback(() => {
    if (!submitted) {
      Alert.alert('Time Up!', 'Your exam has been auto-submitted.', [{text: 'OK'}]);
      submitExam();
    }
  }, [submitted]);

  const selectAnswer = (questionId, optionIndex) => {
    setAnswers(prev => ({...prev, [questionId]: optionIndex}));
  };

  const submitExam = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setSubmitting(true);
    try {
      const answerList = Object.entries(answers).map(([questionId, selectedOption]) => ({
        questionId: parseInt(questionId),
        selectedOption,
      }));
      const res = await examinationService.submitExam(examId, {
        sessionId: session?.sessionId,
        answers: answerList,
        userId,
      });
      setResult(res);
      setSubmitted(true);
    } catch (e) {
      Alert.alert('Submission Error', e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmSubmit = () => {
    const answered = Object.values(answers).filter(a => a !== null).length;
    const unanswered = questions.length - answered;
    Alert.alert(
      'Submit Exam',
      `You have answered ${answered} of ${questions.length} questions.${unanswered > 0 ? `\n${unanswered} question(s) unanswered.` : ''}\n\nSubmit now?`,
      [
        {text: 'Cancel', style: 'cancel'},
        {text: 'Submit', style: 'default', onPress: submitExam},
      ],
    );
  };

  const formatTime = secs => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const timeColor = timeLeft < 300 ? '#dc2626' : timeLeft < 600 ? '#d97706' : '#16a34a';

  if (loading) return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color="#0f4c75" />
      <Text style={styles.loadingText}>Loading exam...</Text>
    </View>
  );

  // Submitted — show result
  if (submitted && result) {
    const score = result.score || result.totalScore || 0;
    const total = result.totalMarks || totalMarks || 100;
    const passed = result.passed ?? (score >= (result.passingMarks || total * 0.4));
    return (
      <View style={styles.resultContainer}>
        <View style={[styles.resultBadge, {backgroundColor: passed ? '#dcfce7' : '#fee2e2'}]}>
          <Text style={styles.resultIcon}>{passed ? '🎉' : '😔'}</Text>
          <Text style={[styles.resultStatus, {color: passed ? '#16a34a' : '#dc2626'}]}>
            {passed ? 'PASSED' : 'FAILED'}
          </Text>
          <Text style={styles.resultScore}>{score} / {total}</Text>
          <Text style={styles.resultPercent}>{Math.round((score / total) * 100)}%</Text>
        </View>
        <Text style={styles.examTitleResult}>{examTitle}</Text>
        {result.correctAnswers !== undefined && (
          <Text style={styles.resultDetail}>Correct: {result.correctAnswers} | Wrong: {result.wrongAnswers || 0}</Text>
        )}
        <TouchableOpacity style={styles.doneBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.doneBtnText}>Done</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // No questions — exam submitted without result
  if (submitted) {
    return (
      <View style={styles.center}>
        <Text style={styles.submittedIcon}>✅</Text>
        <Text style={styles.submittedText}>Exam Submitted!</Text>
        <TouchableOpacity style={styles.doneBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.doneBtnText}>Done</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (questions.length === 0) return (
    <View style={styles.center}>
      <Text style={styles.emptyIcon}>📭</Text>
      <Text style={styles.emptyText}>No questions found for this exam</Text>
      <TouchableOpacity style={styles.doneBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.doneBtnText}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );

  const currentQ = questions[currentIdx];
  const qId = currentQ?.questionId || currentQ?.id;
  const options = currentQ?.options || currentQ?.answerOptions || [];
  const answered = Object.values(answers).filter(a => a !== null).length;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle} numberOfLines={1}>{examTitle}</Text>
          <Text style={styles.headerSub}>{answered}/{questions.length} answered</Text>
        </View>
        <View style={[styles.timer, {backgroundColor: timeColor + '20'}]}>
          <Text style={[styles.timerText, {color: timeColor}]}>{formatTime(timeLeft)}</Text>
        </View>
      </View>

      {/* Question Progress */}
      <View style={styles.progress}>
        <View style={[styles.progressBar, {width: `${((currentIdx + 1) / questions.length) * 100}%`}]} />
      </View>
      <Text style={styles.questionCount}>Question {currentIdx + 1} of {questions.length}</Text>

      {/* Question */}
      <ScrollView style={styles.questionArea} contentContainerStyle={{padding: 16}}>
        <Text style={styles.questionText}>{currentQ?.questionText || currentQ?.question || `Question ${currentIdx + 1}`}</Text>

        {/* Options */}
        {options.map((opt, idx) => {
          const optText = typeof opt === 'string' ? opt : opt.text || opt.optionText || `Option ${idx + 1}`;
          const isSelected = answers[qId] === idx;
          return (
            <TouchableOpacity
              key={idx}
              style={[styles.option, isSelected && styles.optionSelected]}
              onPress={() => selectAnswer(qId, idx)}>
              <View style={[styles.optionCircle, isSelected && styles.optionCircleSelected]}>
                <Text style={[styles.optionLetter, isSelected && styles.optionLetterSelected]}>
                  {String.fromCharCode(65 + idx)}
                </Text>
              </View>
              <Text style={[styles.optionText, isSelected && styles.optionTextSelected]} numberOfLines={3}>{optText}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Navigation */}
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
            {submitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitBtnText}>Submit Exam</Text>}
          </TouchableOpacity>
        )}
      </View>

      {/* Quick Nav */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickNav} contentContainerStyle={{padding: 8, gap: 8}}>
        {questions.map((q, idx) => {
          const qid = q.questionId || q.id;
          const isAnswered = answers[qid] !== null;
          const isCurrent = currentIdx === idx;
          return (
            <TouchableOpacity
              key={idx}
              style={[styles.quickNavItem, isCurrent && styles.quickNavItemCurrent, isAnswered && !isCurrent && styles.quickNavItemAnswered]}
              onPress={() => setCurrentIdx(idx)}>
              <Text style={[styles.quickNavItemText, (isCurrent || isAnswered) && styles.quickNavItemTextActive]}>
                {idx + 1}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24},
  loadingText: {marginTop: 12, fontSize: 15, color: '#64748b'},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#0f4c75', padding: 16},
  headerTitle: {fontSize: 16, fontWeight: '700', color: '#fff', maxWidth: 200},
  headerSub: {fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2},
  timer: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8},
  timerText: {fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums']},
  progress: {height: 4, backgroundColor: '#e2e8f0'},
  progressBar: {height: 4, backgroundColor: '#0f4c75'},
  questionCount: {fontSize: 12, color: '#64748b', textAlign: 'center', paddingVertical: 6},
  questionArea: {flex: 1},
  questionText: {fontSize: 16, fontWeight: '600', color: '#1e293b', marginBottom: 20, lineHeight: 24},
  option: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, borderWidth: 2, borderColor: 'transparent', shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  optionSelected: {borderColor: '#0f4c75', backgroundColor: '#eff6ff'},
  optionCircle: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  optionCircleSelected: {backgroundColor: '#0f4c75'},
  optionLetter: {fontSize: 14, fontWeight: '700', color: '#64748b'},
  optionLetterSelected: {color: '#fff'},
  optionText: {flex: 1, fontSize: 14, color: '#1e293b', lineHeight: 20},
  optionTextSelected: {color: '#0f4c75', fontWeight: '600'},
  navRow: {flexDirection: 'row', justifyContent: 'space-between', padding: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e2e8f0'},
  navBtn: {paddingHorizontal: 20, paddingVertical: 12, borderRadius: 8, backgroundColor: '#f1f5f9'},
  navBtnDisabled: {opacity: 0.3},
  navBtnText: {fontSize: 14, color: '#64748b', fontWeight: '600'},
  navBtnNext: {paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8, backgroundColor: '#0f4c75'},
  navBtnNextText: {fontSize: 14, color: '#fff', fontWeight: '700'},
  submitBtn: {paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8, backgroundColor: '#16a34a'},
  submitBtnText: {fontSize: 14, color: '#fff', fontWeight: '700'},
  quickNav: {backgroundColor: '#fff', maxHeight: 56, borderTopWidth: 1, borderTopColor: '#e2e8f0'},
  quickNavItem: {width: 36, height: 36, borderRadius: 8, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center'},
  quickNavItemCurrent: {backgroundColor: '#0f4c75'},
  quickNavItemAnswered: {backgroundColor: '#dcfce7'},
  quickNavItemText: {fontSize: 12, fontWeight: '600', color: '#64748b'},
  quickNavItemTextActive: {color: '#fff'},
  // Result screen
  resultContainer: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#f0f4f8'},
  resultBadge: {width: 200, height: 200, borderRadius: 100, justifyContent: 'center', alignItems: 'center', marginBottom: 24},
  resultIcon: {fontSize: 48, marginBottom: 8},
  resultStatus: {fontSize: 20, fontWeight: '800'},
  resultScore: {fontSize: 28, fontWeight: '700', color: '#1e293b', marginTop: 4},
  resultPercent: {fontSize: 16, color: '#64748b'},
  examTitleResult: {fontSize: 18, fontWeight: '700', color: '#1e293b', textAlign: 'center', marginBottom: 8},
  resultDetail: {fontSize: 14, color: '#64748b', marginBottom: 24},
  doneBtn: {backgroundColor: '#0f4c75', borderRadius: 12, paddingHorizontal: 40, paddingVertical: 14},
  doneBtnText: {color: '#fff', fontSize: 16, fontWeight: '700'},
  submittedIcon: {fontSize: 64, marginBottom: 16},
  submittedText: {fontSize: 20, fontWeight: '700', color: '#1e293b', marginBottom: 24},
  emptyIcon: {fontSize: 48, marginBottom: 16},
  emptyText: {fontSize: 16, color: '#94a3b8', marginBottom: 24},
});

export default ExamSessionScreen;
