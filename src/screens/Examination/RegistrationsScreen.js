import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, RefreshControl, Modal,
  TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {examinationService} from '../../services/examinationService';
import BranchSelector from '../../components/BranchSelector';

// ─── Constants ────────────────────────────────────────────────────────────────

const PAYMENT_STATUSES = ['pending', 'paid', 'waived', 'refunded'];
const PAYMENT_COLORS = {pending: '#d97706', paid: '#16a34a', waived: '#0891b2', refunded: '#dc2626'};
const ATTEND_COLORS = {registered: '#64748b', present: '#16a34a', absent: '#dc2626', disqualified: '#dc2626'};

const fmtDate = d => { try { return new Date(d).toLocaleDateString('en-IN'); } catch { return d || ''; } };

// ─── Sub-components ───────────────────────────────────────────────────────────

const ExamPicker = ({exams, selectedId, onSelect, loading}) => {
  const [open, setOpen] = useState(false);
  const selected = exams.find(e => (e.examinationId || e.id) === selectedId);
  const label = selected ? (selected.examName || selected.examinationName || 'Exam') : 'Select Exam';
  if (loading) return (
    <View style={styles.examPickerRow}>
      <ActivityIndicator size="small" color="#0f4c75" />
      <Text style={styles.examPickerLoading}>Loading exams...</Text>
    </View>
  );
  return (
    <View style={styles.examPickerRow}>
      <Text style={styles.examPickerLabel}>Exam</Text>
      <TouchableOpacity style={styles.examPickerBtn} onPress={() => setOpen(true)} activeOpacity={0.7}>
        <Text style={styles.examPickerText} numberOfLines={1}>{label}</Text>
        <Text style={styles.examPickerArrow}>▾</Text>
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
                      <Text style={styles.sheetOptSub}>{item.examCode || ''} · {item.status || ''}</Text>
                    </View>
                    {active && <Text style={styles.sheetOptCheck}>✓</Text>}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={<Text style={styles.emptyText}>No exams found</Text>}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

// ─── Admin View ───────────────────────────────────────────────────────────────

const AdminRegistrations = ({orgId, branchId, isOrgAdmin}) => {
  const [selectedBranchId, setSelectedBranchId] = useState(branchId || null);
  const [exams, setExams] = useState([]);
  const [examsLoading, setExamsLoading] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState(null);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [search, setSearch] = useState('');

  // Payment dialog
  const [paymentReg, setPaymentReg] = useState(null);
  const [paymentStatus, setPaymentStatus] = useState('');
  const [paymentRef, setPaymentRef] = useState('');

  // Cancel dialog
  const [cancelReg, setCancelReg] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const effectiveBranchId = selectedBranchId || branchId;

  useEffect(() => {
    if (orgId && effectiveBranchId) loadExams();
  }, [selectedBranchId, orgId]);

  useEffect(() => {
    if (selectedExamId) loadRegistrations();
  }, [selectedExamId]);

  const loadExams = async () => {
    setExamsLoading(true);
    try {
      const data = await examinationService.getExaminationsByOrganization(orgId, effectiveBranchId);
      setExams(Array.isArray(data) ? data : []);
      setSelectedExamId(null);
      setRegistrations([]);
    } catch (e) {
      Alert.alert('Error loading exams', e.message);
    } finally { setExamsLoading(false); }
  };

  const loadRegistrations = async (isRefresh = false) => {
    if (!selectedExamId) return;
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await examinationService.getRegistrationsByExam(selectedExamId);
      setRegistrations(Array.isArray(data) ? data : []);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setLoading(false); setRefreshing(false); }
  };

  const handlePaymentUpdate = async () => {
    if (!paymentReg || !paymentStatus) return;
    const regId = paymentReg.registrationId || paymentReg.id;
    setActionLoading(regId);
    try {
      await examinationService.updatePaymentStatus(regId, paymentStatus, paymentRef);
      setPaymentReg(null);
      loadRegistrations();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setActionLoading(null); }
  };

  const handleCancel = async () => {
    if (!cancelReg || !cancelReason.trim()) return;
    const regId = cancelReg.registrationId || cancelReg.id;
    setActionLoading(regId);
    try {
      await examinationService.cancelRegistration(regId, cancelReason.trim());
      setCancelReg(null);
      setCancelReason('');
      loadRegistrations();
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setActionLoading(null); }
  };

  const filtered = search
    ? registrations.filter(r => {
        const s = search.toLowerCase();
        return (r.registrationNumber || '').toLowerCase().includes(s) ||
               (r.hallTicketNumber || '').toLowerCase().includes(s) ||
               (r.studentId || '').toString().includes(s);
      })
    : registrations;

  return (
    <View style={{flex: 1}}>
      {isOrgAdmin && (
        <BranchSelector
          orgId={orgId}
          selectedBranchId={selectedBranchId}
          onChange={id => setSelectedBranchId(id)}
          allowAll={false}
          onFirstBranchLoaded={id => { if (!selectedBranchId) setSelectedBranchId(id); }}
        />
      )}
      <ExamPicker exams={exams} selectedId={selectedExamId} onSelect={setSelectedExamId} loading={examsLoading} />

      {!selectedExamId ? (
        <View style={styles.center}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyText}>Select an exam to view registrations</Text>
        </View>
      ) : loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>
      ) : (
        <>
          <View style={styles.searchRow}>
            <TextInput style={styles.searchInput} placeholder="Search by reg#, hall ticket, student ID..."
              placeholderTextColor="#94a3b8" value={search} onChangeText={setSearch} />
            {search ? <TouchableOpacity onPress={() => setSearch('')}><Text style={styles.clearBtn}>✕</Text></TouchableOpacity> : null}
          </View>
          <View style={styles.countRow}>
            <Text style={styles.countText}>{filtered.length} registration{filtered.length !== 1 ? 's' : ''}</Text>
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(item, i) => String(item.registrationId || item.id || i)}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadRegistrations(true)} colors={['#0f4c75']} />}
            renderItem={({item}) => {
              const rid = item.registrationId || item.id;
              const busy = actionLoading === rid;
              const pc = PAYMENT_COLORS[item.paymentStatus] || '#64748b';
              const ac = ATTEND_COLORS[item.attendanceStatus] || '#64748b';
              return (
                <View style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={styles.regAvatar}>
                      <Text style={styles.regAvatarText}>#{String(rid).slice(-3)}</Text>
                    </View>
                    <View style={{flex: 1}}>
                      <Text style={styles.regNumber}>Reg: {item.registrationNumber || `#${rid}`}</Text>
                      {item.hallTicketNumber ? <Text style={styles.hallTicket}>🎫 Hall Ticket: {item.hallTicketNumber}</Text> : null}
                      {item.studentId ? <Text style={styles.studentId}>👤 Student ID: {item.studentId}</Text> : null}
                      <Text style={styles.regDate}>📅 {fmtDate(item.registrationDate || item.createdAt)}</Text>
                    </View>
                    <View>
                      <View style={[styles.statusChip, {backgroundColor: pc + '20'}]}>
                        <Text style={[styles.statusChipText, {color: pc}]}>{item.paymentStatus || 'pending'}</Text>
                      </View>
                      <View style={[styles.statusChip, {backgroundColor: ac + '20', marginTop: 4}]}>
                        <Text style={[styles.statusChipText, {color: ac}]}>{item.attendanceStatus || '—'}</Text>
                      </View>
                    </View>
                  </View>
                  {busy ? (
                    <View style={styles.actRow}><ActivityIndicator color="#0f4c75" /></View>
                  ) : item.attendanceStatus !== 'disqualified' && (
                    <View style={styles.actRow}>
                      <TouchableOpacity style={styles.payBtn}
                        onPress={() => { setPaymentReg(item); setPaymentStatus(item.paymentStatus || 'pending'); setPaymentRef(''); }}>
                        <Text style={styles.payBtnText}>💳 Payment</Text>
                      </TouchableOpacity>
                      {item.attendanceStatus !== 'absent' && (
                        <TouchableOpacity style={styles.cancelBtn}
                          onPress={() => { setCancelReg(item); setCancelReason(''); }}>
                          <Text style={styles.cancelBtnText}>✕ Cancel</Text>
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
                <Text style={styles.emptyText}>{search ? 'No matches found' : 'No registrations for this exam'}</Text>
              </View>
            }
            contentContainerStyle={{padding: 16, paddingBottom: 40}}
          />
        </>
      )}

      {/* Payment Modal */}
      <Modal visible={!!paymentReg} transparent animationType="slide" onRequestClose={() => setPaymentReg(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Update Payment Status</Text>
            <View style={{padding: 16}}>
              <Text style={styles.fieldLabel}>Payment Status</Text>
              <View style={{flexDirection: 'row', flexWrap: 'wrap', marginBottom: 14}}>
                {PAYMENT_STATUSES.map(s => {
                  const color = PAYMENT_COLORS[s];
                  const active = paymentStatus === s;
                  return (
                    <TouchableOpacity key={s}
                      style={[styles.statusChipBtn, {borderColor: color}, active && {backgroundColor: color}]}
                      onPress={() => setPaymentStatus(s)}>
                      <Text style={[{fontSize: 13, fontWeight: '600', color}, active && {color: '#fff'}]}>
                        {s.toUpperCase()}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.fieldLabel}>Payment Reference (optional)</Text>
              <TextInput style={styles.textInput} value={paymentRef} onChangeText={setPaymentRef}
                placeholder="e.g. TXN123456" placeholderTextColor="#94a3b8" />
            </View>
            <View style={styles.sheetFooter}>
              <TouchableOpacity style={styles.sheetCancelBtn} onPress={() => setPaymentReg(null)}>
                <Text style={styles.sheetCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetConfirmBtn} onPress={handlePaymentUpdate} disabled={!!actionLoading}>
                {actionLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.sheetConfirmBtnText}>Update Payment</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Cancel Modal */}
      <Modal visible={!!cancelReg} transparent animationType="slide" onRequestClose={() => setCancelReg(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Cancel Registration</Text>
            <View style={{padding: 16}}>
              <Text style={styles.fieldLabel}>Reason for Cancellation *</Text>
              <TextInput style={[styles.textInput, {height: 80}]} value={cancelReason} onChangeText={setCancelReason}
                placeholder="Enter reason..." placeholderTextColor="#94a3b8" multiline textAlignVertical="top" />
            </View>
            <View style={styles.sheetFooter}>
              <TouchableOpacity style={styles.sheetCancelBtn} onPress={() => setCancelReg(null)}>
                <Text style={styles.sheetCancelBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.sheetDangerBtn, !cancelReason.trim() && {opacity: 0.4}]}
                onPress={handleCancel} disabled={!cancelReason.trim() || !!actionLoading}>
                {actionLoading ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.sheetConfirmBtnText}>Cancel Registration</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

// ─── Student View ─────────────────────────────────────────────────────────────

const StudentRegistrations = ({orgId, branchId, userId}) => {
  const [tab, setTab] = useState(0); // 0=Available, 1=My Registrations
  const [availableExams, setAvailableExams] = useState([]);
  const [myRegistrations, setMyRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [registering, setRegistering] = useState(null);
  const [regDialog, setRegDialog] = useState(null);
  const [specialReq, setSpecialReq] = useState('');

  useEffect(() => { loadAll(); }, []);

  const loadAll = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [exams, regs] = await Promise.all([
        orgId && branchId
          ? examinationService.getExaminationsByOrganization(orgId, branchId)
          : Promise.resolve([]),
        userId
          ? examinationService.getRegistrationsByStudent(userId).catch(() => [])
          : Promise.resolve([]),
      ]);
      const examList = Array.isArray(exams) ? exams : [];
      const regList = Array.isArray(regs) ? regs : [];
      // Only show SCHEDULED or ACTIVE exams as available
      setAvailableExams(examList.filter(e => e.status === 'SCHEDULED' || e.status === 'ACTIVE'));
      setMyRegistrations(regList);
    } catch (e) {
      Alert.alert('Error', e.message);
    } finally { setLoading(false); setRefreshing(false); }
  };

  const isRegistered = examId =>
    myRegistrations.some(r => String(r.examId || r.examinationId) === String(examId));

  const handleRegister = async () => {
    if (!regDialog) return;
    const examId = regDialog.examinationId || regDialog.id;
    setRegistering(examId);
    try {
      const payload = {
        examId,
        studentId: userId,
        registrationNumber: `REG${Date.now()}`,
        registrationDate: new Date().toISOString(),
        paymentStatus: 'pending',
        eligibilityStatus: 'eligible',
        attendanceStatus: 'registered',
        isActive: true,
        ...(specialReq.trim() && {specialRequirements: specialReq.trim()}),
      };
      await examinationService.registerForExam(payload);
      setRegDialog(null);
      setSpecialReq('');
      loadAll();
      Alert.alert('Success', 'You have been registered for the exam!');
    } catch (e) {
      Alert.alert('Registration Failed', e.message);
    } finally { setRegistering(null); }
  };

  const regPayColor = s => PAYMENT_COLORS[s] || '#64748b';

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;

  return (
    <View style={{flex: 1}}>
      {/* Tabs */}
      <View style={styles.tabBar}>
        {['Available Exams', 'My Registrations'].map((t, i) => (
          <TouchableOpacity key={i} style={[styles.tabItem, tab === i && styles.tabItemActive]}
            onPress={() => setTab(i)}>
            <Text style={[styles.tabText, tab === i && styles.tabTextActive]}>{t}</Text>
            {i === 1 && myRegistrations.length > 0 && (
              <View style={[styles.tabBadge, tab === i && styles.tabBadgeActive]}>
                <Text style={[styles.tabBadgeText, tab === i && styles.tabBadgeTextActive]}>{myRegistrations.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {tab === 0 ? (
        <FlatList
          data={availableExams}
          keyExtractor={(item, i) => String(item.examinationId || item.id || i)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadAll(true)} colors={['#0f4c75']} />}
          renderItem={({item}) => {
            const examId = item.examinationId || item.id;
            const registered = isRegistered(examId);
            const busy = registering === examId;
            const sc = ({ACTIVE: '#16a34a', SCHEDULED: '#2563eb'})[item.status] || '#64748b';
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={styles.examIconWrap}><Text style={styles.examIcon}>📝</Text></View>
                  <View style={{flex: 1}}>
                    <Text style={styles.examTitle} numberOfLines={2}>
                      {item.examName || item.examinationName}
                    </Text>
                    {item.examCode ? <Text style={styles.examCode}>{item.examCode}</Text> : null}
                  </View>
                  <View style={[styles.statusChip, {backgroundColor: sc + '20'}]}>
                    <Text style={[styles.statusChipText, {color: sc}]}>{item.status}</Text>
                  </View>
                </View>
                <View style={styles.metaRow}>
                  {item.examType ? <Text style={styles.meta}>📌 {item.examType}</Text> : null}
                  {item.totalMarks != null && <Text style={styles.meta}>🏆 {item.totalMarks} marks</Text>}
                  {item.durationMinutes != null && <Text style={styles.meta}>⏱ {item.durationMinutes} mins</Text>}
                  {(item.examDate || item.startDate) ? <Text style={styles.meta}>📅 {item.examDate || item.startDate}</Text> : null}
                </View>
                {registered ? (
                  <View style={styles.registeredBadge}>
                    <Text style={styles.registeredBadgeText}>✓ Already Registered</Text>
                  </View>
                ) : busy ? (
                  <View style={styles.actRow}><ActivityIndicator color="#0f4c75" /></View>
                ) : (
                  <TouchableOpacity style={styles.registerBtn}
                    onPress={() => { setRegDialog(item); setSpecialReq(''); }}>
                    <Text style={styles.registerBtnText}>Register Now →</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>📝</Text>
              <Text style={styles.emptyText}>No exams available for registration</Text>
            </View>
          }
          contentContainerStyle={{padding: 16, paddingBottom: 40}}
        />
      ) : (
        <FlatList
          data={myRegistrations}
          keyExtractor={(item, i) => String(item.registrationId || item.id || i)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadAll(true)} colors={['#0f4c75']} />}
          renderItem={({item}) => {
            const pc = regPayColor(item.paymentStatus);
            return (
              <View style={styles.card}>
                <Text style={styles.regNumber}>Reg: {item.registrationNumber || `#${item.registrationId || item.id}`}</Text>
                {item.hallTicketNumber ? <Text style={styles.hallTicket}>🎫 Hall Ticket: {item.hallTicketNumber}</Text> : null}
                <Text style={styles.regDate}>📅 Registered: {fmtDate(item.registrationDate || item.createdAt)}</Text>
                <View style={styles.metaRow}>
                  <View style={[styles.statusChip, {backgroundColor: pc + '20'}]}>
                    <Text style={[styles.statusChipText, {color: pc}]}>Payment: {item.paymentStatus || 'pending'}</Text>
                  </View>
                  {item.attendanceStatus && (
                    <View style={[styles.statusChip, {backgroundColor: (ATTEND_COLORS[item.attendanceStatus] || '#64748b') + '20'}]}>
                      <Text style={[styles.statusChipText, {color: ATTEND_COLORS[item.attendanceStatus] || '#64748b'}]}>
                        {item.attendanceStatus}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyText}>You have no exam registrations yet</Text>
            </View>
          }
          contentContainerStyle={{padding: 16, paddingBottom: 40}}
        />
      )}

      {/* Register Dialog */}
      <Modal visible={!!regDialog} transparent animationType="slide" onRequestClose={() => setRegDialog(null)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Register for Exam</Text>
            {regDialog && (
              <View style={{padding: 16}}>
                <View style={styles.regExamInfo}>
                  <Text style={styles.regExamName}>{regDialog.examName || regDialog.examinationName}</Text>
                  <Text style={styles.regExamMeta}>
                    {regDialog.examType} · {regDialog.durationMinutes} mins · {regDialog.totalMarks} marks
                  </Text>
                </View>
                <Text style={styles.fieldLabel}>Special Requirements (optional)</Text>
                <TextInput style={[styles.textInput, {height: 80}]}
                  value={specialReq} onChangeText={setSpecialReq}
                  placeholder="Any special accommodations or needs..."
                  placeholderTextColor="#94a3b8" multiline textAlignVertical="top" />
                <Text style={styles.paymentNote}>
                  ℹ Payment of ₹{regDialog.examFee || 0} will be collected separately.
                </Text>
              </View>
            )}
            <View style={styles.sheetFooter}>
              <TouchableOpacity style={styles.sheetCancelBtn} onPress={() => setRegDialog(null)}>
                <Text style={styles.sheetCancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.sheetConfirmBtn} onPress={handleRegister}
                disabled={!!registering}>
                {registering ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.sheetConfirmBtnText}>Confirm Registration</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
};

// ─── Main Screen ──────────────────────────────────────────────────────────────

const RegistrationsScreen = () => {
  const {orgId, branchId, primaryRole, userId} = useAuth();
  const isStudent = primaryRole === 'STUDENT';
  const isOrgAdmin = primaryRole === 'ORG_ADMIN';

  if (isStudent) {
    return <StudentRegistrations orgId={orgId} branchId={branchId} userId={userId} />;
  }
  return <AdminRegistrations orgId={orgId} branchId={branchId} isOrgAdmin={isOrgAdmin} />;
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 60},
  emptyIcon: {fontSize: 48, marginBottom: 12},
  emptyText: {fontSize: 15, color: '#94a3b8', textAlign: 'center', paddingHorizontal: 24},

  // Exam picker
  examPickerRow: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  examPickerLabel: {fontSize: 13, fontWeight: '600', color: '#64748b', minWidth: 36},
  examPickerBtn: {flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8},
  examPickerText: {flex: 1, fontSize: 14, fontWeight: '600', color: '#0f4c75'},
  examPickerArrow: {fontSize: 12, color: '#64748b', marginLeft: 6},
  examPickerLoading: {fontSize: 13, color: '#64748b', marginLeft: 8},

  // Search
  searchRow: {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  searchInput: {flex: 1, backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9, fontSize: 14, color: '#1e293b'},
  clearBtn: {fontSize: 14, color: '#94a3b8', paddingLeft: 8},
  countRow: {paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#f8fafc'},
  countText: {fontSize: 12, color: '#64748b'},

  // Card
  card: {backgroundColor: '#fff', borderRadius: 14, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.06, shadowRadius: 6, elevation: 3},
  cardTop: {flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10},
  regAvatar: {width: 44, height: 44, borderRadius: 22, backgroundColor: '#0f4c75', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  regAvatarText: {color: '#fff', fontSize: 11, fontWeight: '700'},
  regNumber: {fontSize: 14, fontWeight: '700', color: '#1e293b'},
  hallTicket: {fontSize: 12, color: '#0891b2', marginTop: 2},
  studentId: {fontSize: 12, color: '#64748b', marginTop: 2},
  regDate: {fontSize: 12, color: '#94a3b8', marginTop: 2},
  metaRow: {flexDirection: 'row', flexWrap: 'wrap', marginTop: 8},
  meta: {fontSize: 12, color: '#64748b'},
  statusChip: {paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12},
  statusChipText: {fontSize: 11, fontWeight: '600'},
  actRow: {flexDirection: 'row', marginTop: 12},
  payBtn: {flex: 1, backgroundColor: '#eff6ff', borderRadius: 8, paddingVertical: 9, alignItems: 'center', borderWidth: 1, borderColor: '#bfdbfe'},
  payBtnText: {fontSize: 12, color: '#2563eb', fontWeight: '700'},
  cancelBtn: {flex: 1, backgroundColor: '#fee2e2', borderRadius: 8, paddingVertical: 9, alignItems: 'center'},
  cancelBtnText: {fontSize: 12, color: '#dc2626', fontWeight: '700'},

  // Tabs
  tabBar: {flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  tabItem: {flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 13},
  tabItemActive: {borderBottomWidth: 2, borderBottomColor: '#0f4c75'},
  tabText: {fontSize: 13, color: '#64748b', fontWeight: '500'},
  tabTextActive: {color: '#0f4c75', fontWeight: '700'},
  tabBadge: {backgroundColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1, marginLeft: 5},
  tabBadgeActive: {backgroundColor: '#0f4c75'},
  tabBadgeText: {fontSize: 11, fontWeight: '700', color: '#64748b'},
  tabBadgeTextActive: {color: '#fff'},

  // Available exams
  examIconWrap: {width: 44, height: 44, borderRadius: 10, backgroundColor: '#fef9c3', justifyContent: 'center', alignItems: 'center', marginRight: 12},
  examIcon: {fontSize: 22},
  examTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b'},
  examCode: {fontSize: 11, color: '#0f4c75', fontWeight: '600', marginTop: 2},
  registerBtn: {backgroundColor: '#0f4c75', borderRadius: 8, paddingVertical: 11, alignItems: 'center', marginTop: 12},
  registerBtnText: {color: '#fff', fontWeight: '700', fontSize: 13},
  registeredBadge: {backgroundColor: '#dcfce7', borderRadius: 8, paddingVertical: 9, alignItems: 'center', marginTop: 12},
  registeredBadgeText: {color: '#16a34a', fontWeight: '700', fontSize: 13},

  // Modals
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  sheet: {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 24, maxHeight: '80%'},
  sheetHandle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  sheetTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  sheetOpt: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f8fafc'},
  sheetOptActive: {backgroundColor: '#f0f9ff'},
  sheetOptText: {fontSize: 14, color: '#1e293b', fontWeight: '500'},
  sheetOptTextActive: {color: '#0f4c75', fontWeight: '700'},
  sheetOptSub: {fontSize: 12, color: '#94a3b8', marginTop: 2},
  sheetOptCheck: {fontSize: 16, color: '#0f4c75'},
  sheetFooter: {flexDirection: 'row', padding: 16, borderTopWidth: 1, borderTopColor: '#e2e8f0'},
  sheetCancelBtn: {flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingVertical: 12, alignItems: 'center'},
  sheetCancelBtnText: {fontSize: 14, color: '#64748b', fontWeight: '600'},
  sheetConfirmBtn: {flex: 2, backgroundColor: '#0f4c75', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginLeft: 12},
  sheetConfirmBtnText: {fontSize: 14, color: '#fff', fontWeight: '700'},
  sheetDangerBtn: {flex: 2, backgroundColor: '#dc2626', borderRadius: 10, paddingVertical: 12, alignItems: 'center', marginLeft: 12},

  // Payment status chips
  statusChipBtn: {paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, backgroundColor: '#fff', marginRight: 8, marginBottom: 8},

  // Form
  fieldLabel: {fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6},
  textInput: {borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#1e293b', backgroundColor: '#f8fafc'},

  // Register dialog extras
  regExamInfo: {backgroundColor: '#f0f9ff', borderRadius: 10, padding: 12, marginBottom: 16, borderLeftWidth: 3, borderLeftColor: '#0f4c75'},
  regExamName: {fontSize: 14, fontWeight: '700', color: '#1e293b', marginBottom: 4},
  regExamMeta: {fontSize: 12, color: '#64748b'},
  paymentNote: {fontSize: 12, color: '#64748b', marginTop: 12, backgroundColor: '#f8fafc', padding: 10, borderRadius: 8},
});

export default RegistrationsScreen;
