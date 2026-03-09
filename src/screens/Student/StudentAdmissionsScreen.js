import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, RefreshControl, ScrollView, TextInput,
  Modal, KeyboardAvoidingView, Platform,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {userService} from '../../services/userService';
import BranchSelector from '../../components/BranchSelector';

// ─── Constants ────────────────────────────────────────────────────────────────

const ALL_STATUSES = [
  'PENDING_APPROVAL', 'APPROVED', 'REJECTED',
  'ACTIVE', 'INACTIVE', 'SUSPENDED', 'WITHDRAWN',
];

const STATUS_COLORS = {
  PENDING_APPROVAL: '#d97706',
  APPROVED:         '#0ea5e9',
  REJECTED:         '#dc2626',
  ACTIVE:           '#16a34a',
  INACTIVE:         '#94a3b8',
  SUSPENDED:        '#f59e0b',
  WITHDRAWN:        '#64748b',
};

// ─── Enrollment mapper (mirrors web mapEnrollment) ────────────────────────────

const mapEnrollment = raw => {
  const u = raw.user || {};
  const sp = u.studentProfile || u.student_profile || {};
  return {
    enrollmentId: raw.enrollment_id || raw.enrollmentId || raw.id,
    firstName:    u.first_name    || u.firstName    || '',
    lastName:     u.last_name     || u.lastName     || '',
    fullName:     u.full_name     || u.fullName     ||
                  `${u.first_name || ''} ${u.last_name || ''}`.trim(),
    email:        u.email || '',
    phone:        u.phone_number  || u.phoneNumber  || '',
    gender:       u.gender || '',
    dateOfBirth:  u.date_of_birth || u.dateOfBirth  || '',
    nationality:  u.nationality   || '',
    bloodGroup:   u.blood_group   || u.bloodGroup   || '',
    fatherName:       sp.father_name       || sp.fatherName       || raw.fatherName       || '',
    fatherOccupation: sp.father_occupation || sp.fatherOccupation || raw.fatherOccupation || '',
    fatherPhone:      sp.father_phone      || sp.fatherPhone      || raw.fatherPhone      || '',
    motherName:       sp.mother_name       || sp.motherName       || raw.motherName       || '',
    motherOccupation: sp.mother_occupation || sp.motherOccupation || raw.motherOccupation || '',
    motherPhone:      sp.mother_phone      || sp.motherPhone      || raw.motherPhone      || '',
    guardianName:     sp.guardian_name     || sp.guardianName     || raw.guardianName     || '',
    guardianRelation: sp.guardian_relation || sp.guardianRelation || raw.guardianRelation || '',
    guardianPhone:    sp.guardian_phone    || sp.guardianPhone    || raw.guardianPhone    || '',
    addressLine1: sp.address_line1 || sp.addressLine1 || raw.addressLine1 || '',
    addressLine2: sp.address_line2 || sp.addressLine2 || raw.addressLine2 || '',
    city:         sp.city    || raw.city    || '',
    state:        sp.state   || raw.state   || '',
    pincode:      sp.pincode || raw.pincode || '',
    country:      sp.country || raw.country || 'India',
    status:           raw.status            || 'PENDING_APPROVAL',
    enrollmentType:   raw.enrollment_type   || raw.enrollmentType   || 'STUDENT',
    appliedAt:        raw.applied_at        || raw.appliedAt        || raw.createdAt || '',
    approvedAt:       raw.approved_at       || raw.approvedAt       || '',
    classAssigned:    raw.class_name        || raw.className        || raw.classAssigned    || '',
    sectionAssigned:  raw.section_name      || raw.sectionName      || raw.sectionAssigned  || '',
    rollNumber:       raw.roll_number       || raw.rollNumber       || '',
    admissionNumber:  raw.admission_number  || raw.admissionNumber  || '',
    academicYear:     raw.academic_year     || raw.academicYear     || '',
  };
};

const fmtDate = d => {
  if (!d) return '';
  try { return new Date(d).toLocaleDateString('en-IN'); }
  catch { return d; }
};

// ─── Small reusable components ────────────────────────────────────────────────

const StatusBadge = ({status}) => {
  const color = STATUS_COLORS[status] || '#64748b';
  return (
    <View style={[styles.badge, {backgroundColor: color + '20', borderColor: color + '40', borderWidth: 1}]}>
      <Text style={[styles.badgeText, {color}]}>{(status || '').replace(/_/g, ' ')}</Text>
    </View>
  );
};

const DetailSection = ({title, fields}) => {
  const rows = fields.filter(f => f.value);
  if (!rows.length) return null;
  return (
    <View style={styles.detailSection}>
      <Text style={styles.detailSectionTitle}>{title}</Text>
      {rows.map(f => (
        <View key={f.label} style={styles.detailRow}>
          <Text style={styles.detailLabel}>{f.label}</Text>
          <Text style={styles.detailValue}>{f.value}</Text>
        </View>
      ))}
    </View>
  );
};

const FormField = ({label, value, onChange, placeholder, multiline}) => (
  <View style={styles.formField}>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      style={[styles.fieldInput, multiline && styles.textarea]}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder || label}
      placeholderTextColor="#94a3b8"
      multiline={multiline}
      numberOfLines={multiline ? 4 : 1}
      textAlignVertical={multiline ? 'top' : 'center'}
    />
  </View>
);

// ─── Enrollment Card ──────────────────────────────────────────────────────────

const EnrollmentCard = ({item, onPress, onApprove, onReject, onActivate, onSuspend, actionLoading}) => {
  const name = item.fullName || `${item.firstName} ${item.lastName}`.trim() || item.email || 'Unknown';
  const initials = name.split(' ').map(n => n[0]).filter(Boolean).join('').substring(0, 2).toUpperCase() || '?';
  const status = item.status || 'PENDING_APPROVAL';
  const color  = STATUS_COLORS[status] || '#64748b';
  const busy   = actionLoading === item.enrollmentId;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.75}>

      {/* Top row: avatar · name/email · status */}
      <View style={styles.cardTop}>
        <View style={[styles.avatar, {backgroundColor: color}]}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        <View style={styles.cardInfo}>
          <Text style={styles.cardName} numberOfLines={1}>{name}</Text>
          {item.email ? <Text style={styles.cardSub} numberOfLines={1}>✉ {item.email}</Text> : null}
          {item.phone ? <Text style={styles.cardSub}>📞 {item.phone}</Text> : null}
        </View>
        <StatusBadge status={status} />
      </View>

      {/* Parent row */}
      {(item.fatherName || item.motherName) && (
        <View style={styles.parentRow}>
          {item.fatherName ? <Text style={styles.parentText}>👨 {item.fatherName}</Text> : null}
          {item.motherName ? <Text style={styles.parentText}>👩 {item.motherName}</Text> : null}
        </View>
      )}

      {/* Meta row */}
      {(item.appliedAt || item.academicYear || item.admissionNumber) ? (
        <View style={styles.metaRow}>
          {item.appliedAt     ? <Text style={styles.metaText}>Applied: {fmtDate(item.appliedAt)}</Text>   : null}
          {item.academicYear  ? <Text style={styles.metaText}>Year: {item.academicYear}</Text>            : null}
          {item.admissionNumber ? <Text style={styles.metaText}>Adm: {item.admissionNumber}</Text>       : null}
        </View>
      ) : null}

      {/* Action buttons */}
      {busy ? (
        <View style={styles.actionsRow}><ActivityIndicator color="#0f4c75" /></View>
      ) : status === 'PENDING_APPROVAL' ? (
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.approveBtn} onPress={onApprove}>
            <Text style={styles.approveBtnText}>✓  Approve</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.rejectBtn} onPress={onReject}>
            <Text style={styles.rejectBtnText}>✕  Reject</Text>
          </TouchableOpacity>
        </View>
      ) : status === 'APPROVED' ? (
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.activateBtn} onPress={onActivate}>
            <Text style={styles.activateBtnText}>▶  Activate</Text>
          </TouchableOpacity>
        </View>
      ) : status === 'ACTIVE' ? (
        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.suspendBtn} onPress={onSuspend}>
            <Text style={styles.suspendBtnText}>⏸  Suspend</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

// ─── Main Screen ──────────────────────────────────────────────────────────────

const EMPTY_APPROVAL = {classAssigned: '', sectionAssigned: '', rollNumber: '', admissionNumber: '', academicYear: ''};

const StudentAdmissionsScreen = () => {
  const {orgId, branchId: authBranchId, primaryRole} = useAuth();
  const showBranchSelector = primaryRole === 'ORG_ADMIN';

  const [selectedBranchId, setSelectedBranchId] = useState(authBranchId || null);
  const [enrolledBranchIds, setEnrolledBranchIds] = useState([]);
  const [enrollments, setEnrollments]   = useState([]);
  const [loading, setLoading]           = useState(!(showBranchSelector && !authBranchId));
  const [refreshing, setRefreshing]     = useState(false);
  const [activeTab, setActiveTab]       = useState(0); // 0=All, 1..7=status index
  const [search, setSearch]             = useState('');
  const [actionLoading, setActionLoading] = useState(null);

  // Detail modal
  const [detailItem, setDetailItem]     = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);

  // Approve modal
  const [selectedEnrollment, setSelectedEnrollment] = useState(null);
  const [approveVisible, setApproveVisible] = useState(false);
  const [approvalData, setApprovalData] = useState(EMPTY_APPROVAL);

  // Reject modal
  const [rejectVisible, setRejectVisible] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  // Status dropdown
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);

  // ── Data fetching ────────────────────────────────────────────────────────────

  useEffect(() => {
    if (showBranchSelector) {
      userService.getMyEnrollments()
        .then(data => {
          const ids = (data?.enrollments ?? [])
            .map(e => e.branch_id)
            .filter(id => id && id !== 0);
          setEnrolledBranchIds(ids);
        })
        .catch(() => {});
    }
  }, [showBranchSelector]);

  useEffect(() => {
    if (showBranchSelector && !selectedBranchId) return;
    fetchAll();
  }, [selectedBranchId]);

  const fetchAll = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const promises = ALL_STATUSES.map(status =>
        userService.searchEnrollments({
          enrollmentType: 'STUDENT',
          ...(orgId           && {organizationId: orgId}),
          ...(selectedBranchId && {branchId: selectedBranchId}),
          status,
          page: 0,
          size: 100,
        }).catch(() => [])
      );
      const results = await Promise.all(promises);
      const all     = results.flat().map(mapEnrollment);
      const unique  = [...new Map(all.map(e => [String(e.enrollmentId), e])).values()];
      setEnrollments(unique);
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to load enrollments');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // ── Filtering ────────────────────────────────────────────────────────────────

  const filtered = enrollments.filter(e => {
    if (activeTab > 0 && e.status !== ALL_STATUSES[activeTab - 1]) return false;
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      (e.fullName || `${e.firstName} ${e.lastName}`).toLowerCase().includes(s) ||
      (e.email      || '').toLowerCase().includes(s) ||
      (e.phone      || '').toLowerCase().includes(s) ||
      (e.fatherName || '').toLowerCase().includes(s) ||
      (e.motherName || '').toLowerCase().includes(s)
    );
  });

  const countOf = status => enrollments.filter(e => e.status === status).length;

  // ── Action handlers ──────────────────────────────────────────────────────────

  const handleApprove = async () => {
    if (!selectedEnrollment) return;
    setActionLoading(selectedEnrollment.enrollmentId);
    try {
      await userService.approveEnrollment(selectedEnrollment.enrollmentId, {
        ...(selectedBranchId                 && {branchId:         selectedBranchId}),
        ...(approvalData.classAssigned       && {classId:          approvalData.classAssigned}),
        ...(approvalData.sectionAssigned     && {sectionId:        approvalData.sectionAssigned}),
        ...(approvalData.rollNumber          && {rollNumber:       approvalData.rollNumber}),
        ...(approvalData.admissionNumber     && {admissionNumber:  approvalData.admissionNumber}),
        ...(approvalData.academicYear        && {academicYear:     approvalData.academicYear}),
      });
      setApproveVisible(false);
      setSelectedEnrollment(null);
      setApprovalData(EMPTY_APPROVAL);
      fetchAll();
      Alert.alert('Success', 'Enrollment approved successfully!');
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to approve enrollment');
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!selectedEnrollment || !rejectReason.trim()) return;
    setActionLoading(selectedEnrollment.enrollmentId);
    try {
      await userService.rejectEnrollment(selectedEnrollment.enrollmentId, rejectReason.trim());
      setRejectVisible(false);
      setSelectedEnrollment(null);
      setRejectReason('');
      fetchAll();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to reject enrollment');
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivate = async enrollment => {
    setActionLoading(enrollment.enrollmentId);
    try {
      await userService.updateEnrollmentStatus(enrollment.enrollmentId, 'ACTIVE');
      fetchAll();
    } catch (e) {
      Alert.alert('Error', e.message || 'Failed to activate student');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSuspend = enrollment => {
    Alert.alert('Suspend Student', 'Are you sure you want to suspend this student?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Suspend', style: 'destructive', onPress: async () => {
        setActionLoading(enrollment.enrollmentId);
        try {
          await userService.updateEnrollmentStatus(enrollment.enrollmentId, 'SUSPENDED');
          fetchAll();
        } catch (e) {
          Alert.alert('Error', e.message || 'Failed to suspend student');
        } finally {
          setActionLoading(null);
        }
      }},
    ]);
  };

  // ── Render ───────────────────────────────────────────────────────────────────

  const STATUS_OPTIONS = [
    {label: 'All', value: 0, count: enrollments.length, color: '#0f4c75'},
    ...ALL_STATUSES.map((s, i) => ({
      label: s.replace(/_/g, ' '),
      value: i + 1,
      count: countOf(s),
      color: STATUS_COLORS[s] || '#64748b',
    })),
  ];

  const activeOption = STATUS_OPTIONS.find(o => o.value === activeTab) || STATUS_OPTIONS[0];

  return (
    <View style={styles.container}>

      {/* Branch Selector */}
      {showBranchSelector && (
        <BranchSelector
          orgId={orgId}
          selectedBranchId={selectedBranchId}
          onChange={id => { setSelectedBranchId(id); setActiveTab(0); setSearch(''); }}
          allowAll={false}
          onFirstBranchLoaded={id => { if (!selectedBranchId) setSelectedBranchId(id); }}
          filterBranchIds={enrolledBranchIds.length > 0 ? enrolledBranchIds : undefined}
        />
      )}

      {/* Status Dropdown */}
      <View style={styles.statusDropdownRow}>
        <Text style={styles.statusDropdownLabel}>Status</Text>
        <TouchableOpacity
          style={styles.statusDropdown}
          onPress={() => setStatusDropdownOpen(true)}
          activeOpacity={0.7}>
          <View style={[styles.statusDot, {backgroundColor: activeOption.color}]} />
          <Text style={styles.statusDropdownText} numberOfLines={1}>
            {activeOption.label}
          </Text>
          <View style={styles.statusDropdownBadge}>
            <Text style={styles.statusDropdownBadgeText}>{activeOption.count}</Text>
          </View>
          <Text style={styles.statusDropdownArrow}>▾</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={statusDropdownOpen} animationType="slide" transparent onRequestClose={() => setStatusDropdownOpen(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setStatusDropdownOpen(false)}>
          <View style={styles.statusSheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Filter by Status</Text>
            <FlatList
              data={STATUS_OPTIONS}
              keyExtractor={item => String(item.value)}
              renderItem={({item}) => {
                const isActive = item.value === activeTab;
                return (
                  <TouchableOpacity
                    style={[styles.statusOption, isActive && styles.statusOptionActive]}
                    onPress={() => { setActiveTab(item.value); setSearch(''); setStatusDropdownOpen(false); }}>
                    <View style={[styles.statusDot, {backgroundColor: item.color}]} />
                    <Text style={[styles.statusOptionText, isActive && styles.statusOptionTextActive]}>
                      {item.label}
                    </Text>
                    <View style={[styles.statusOptionBadge, {backgroundColor: item.color + '20'}]}>
                      <Text style={[styles.statusOptionBadgeText, {color: item.color}]}>{item.count}</Text>
                    </View>
                    {isActive && <Text style={[styles.optionCheck, {color: item.color}]}>✓</Text>}
                  </TouchableOpacity>
                );
              }}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
            />
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Search bar */}
      <View style={styles.searchBar}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search name, email, phone, parent..."
          value={search}
          onChangeText={setSearch}
          placeholderTextColor="#94a3b8"
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={styles.clearBtn}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Sub-header */}
      <View style={styles.subHeader}>
        <Text style={styles.subHeaderText}>
          {filtered.length} of {enrollments.length} enrollment{enrollments.length !== 1 ? 's' : ''}
          {activeTab > 0 ? ` · ${ALL_STATUSES[activeTab - 1].replace(/_/g, ' ')}` : ''}
        </Text>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => fetchAll()}>
          <Text style={styles.refreshBtnText}>↻ Refresh</Text>
        </TouchableOpacity>
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item, i) => String(item.enrollmentId || i)}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => fetchAll(true)} colors={['#0f4c75']} />
          }
          renderItem={({item}) => (
            <EnrollmentCard
              item={item}
              actionLoading={actionLoading}
              onPress={() => { setDetailItem(item); setDetailVisible(true); }}
              onApprove={() => { setSelectedEnrollment(item); setApproveVisible(true); }}
              onReject={() => { setSelectedEnrollment(item); setRejectVisible(true); }}
              onActivate={() => handleActivate(item)}
              onSuspend={() => handleSuspend(item)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyIcon}>📋</Text>
              <Text style={styles.emptyTitle}>No enrollments found</Text>
              <Text style={styles.emptySubtitle}>
                {showBranchSelector && !selectedBranchId
                  ? 'Select a branch to view enrollments'
                  : search
                    ? 'No results match your search'
                    : `No ${activeTab > 0 ? ALL_STATUSES[activeTab - 1].replace(/_/g, ' ') : ''} enrollments`}
              </Text>
            </View>
          }
          contentContainerStyle={{padding: 16, paddingBottom: 40}}
        />
      )}

      {/* ── Detail Modal ────────────────────────────────────────────────────── */}
      <Modal visible={detailVisible} animationType="slide" onRequestClose={() => setDetailVisible(false)}>
        <View style={styles.fullModal}>
          <View style={styles.fullModalHeader}>
            <Text style={styles.fullModalTitle}>Enrollment Details</Text>
            <TouchableOpacity onPress={() => setDetailVisible(false)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
          </View>
          {detailItem && (
            <ScrollView contentContainerStyle={styles.fullModalBody}>
              {/* Status row */}
              <View style={styles.statusRow}>
                <Text style={styles.statusRowLabel}>Enrollment Status</Text>
                <StatusBadge status={detailItem.status} />
              </View>

              <DetailSection title="STUDENT INFORMATION" fields={[
                {label: 'Full Name',     value: detailItem.fullName || `${detailItem.firstName} ${detailItem.lastName}`},
                {label: 'Email',         value: detailItem.email},
                {label: 'Phone',         value: detailItem.phone},
                {label: 'Gender',        value: detailItem.gender},
                {label: 'Date of Birth', value: fmtDate(detailItem.dateOfBirth)},
                {label: 'Nationality',   value: detailItem.nationality},
                {label: 'Blood Group',   value: detailItem.bloodGroup},
                {label: 'Enrollment ID', value: String(detailItem.enrollmentId || '')},
                {label: 'Applied Date',  value: fmtDate(detailItem.appliedAt)},
                {label: 'Approved Date', value: fmtDate(detailItem.approvedAt)},
              ]} />

              {(detailItem.fatherName || detailItem.motherName || detailItem.guardianName) && (
                <DetailSection title="PARENT / GUARDIAN INFORMATION" fields={[
                  {label: "Father's Name",       value: detailItem.fatherName},
                  {label: "Father's Occupation", value: detailItem.fatherOccupation},
                  {label: "Father's Phone",      value: detailItem.fatherPhone},
                  {label: "Mother's Name",       value: detailItem.motherName},
                  {label: "Mother's Occupation", value: detailItem.motherOccupation},
                  {label: "Mother's Phone",      value: detailItem.motherPhone},
                  {label: 'Guardian Name',       value: detailItem.guardianName},
                  {label: 'Guardian Relation',   value: detailItem.guardianRelation},
                  {label: 'Guardian Phone',      value: detailItem.guardianPhone},
                ]} />
              )}

              {(detailItem.classAssigned || detailItem.admissionNumber || detailItem.academicYear) && (
                <DetailSection title="ACADEMIC INFORMATION" fields={[
                  {label: 'Class Assigned',   value: detailItem.classAssigned},
                  {label: 'Section Assigned', value: detailItem.sectionAssigned},
                  {label: 'Roll Number',      value: detailItem.rollNumber},
                  {label: 'Admission Number', value: detailItem.admissionNumber},
                  {label: 'Academic Year',    value: detailItem.academicYear},
                ]} />
              )}

              {(detailItem.addressLine1 || detailItem.city) && (
                <DetailSection title="ADDRESS INFORMATION" fields={[
                  {label: 'Address Line 1', value: detailItem.addressLine1},
                  {label: 'Address Line 2', value: detailItem.addressLine2},
                  {label: 'City',           value: detailItem.city},
                  {label: 'State',          value: detailItem.state},
                  {label: 'Pincode',        value: detailItem.pincode},
                  {label: 'Country',        value: detailItem.country},
                ]} />
              )}
            </ScrollView>
          )}
        </View>
      </Modal>

      {/* ── Approve Modal ────────────────────────────────────────────────────── */}
      <Modal visible={approveVisible} animationType="slide" transparent onRequestClose={() => setApproveVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>✅  Approve Admission</Text>
              <TouchableOpacity onPress={() => setApproveVisible(false)}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.sheetInfo}>
              Assign class/section details for the student. All fields are optional and can be filled later.
            </Text>
            <ScrollView contentContainerStyle={styles.sheetBody}>
              <FormField label="Class Assigned"   value={approvalData.classAssigned}   onChange={v => setApprovalData(p => ({...p, classAssigned: v}))} />
              <FormField label="Section Assigned" value={approvalData.sectionAssigned} onChange={v => setApprovalData(p => ({...p, sectionAssigned: v}))} />
              <FormField label="Roll Number"      value={approvalData.rollNumber}      onChange={v => setApprovalData(p => ({...p, rollNumber: v}))} />
              <FormField label="Admission Number" value={approvalData.admissionNumber} onChange={v => setApprovalData(p => ({...p, admissionNumber: v}))} />
              <FormField label="Academic Year"    value={approvalData.academicYear}    onChange={v => setApprovalData(p => ({...p, academicYear: v}))} placeholder="e.g. 2025-2026" />
            </ScrollView>
            <View style={styles.sheetFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => { setApproveVisible(false); setApprovalData(EMPTY_APPROVAL); }}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmGreenBtn}
                onPress={handleApprove}
                disabled={!!actionLoading}>
                {actionLoading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.confirmBtnText}>Approve Admission</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Reject Modal ─────────────────────────────────────────────────────── */}
      <Modal visible={rejectVisible} animationType="slide" transparent onRequestClose={() => setRejectVisible(false)}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>❌  Reject Admission</Text>
              <TouchableOpacity onPress={() => { setRejectVisible(false); setRejectReason(''); }}>
                <Text style={styles.closeBtnText}>✕</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.sheetInfo}>
              Please provide a reason for rejecting this application.
            </Text>
            <View style={styles.sheetBody}>
              <FormField
                label="Reason for Rejection *"
                value={rejectReason}
                onChange={setRejectReason}
                placeholder="Enter the reason for rejecting this application..."
                multiline
              />
            </View>
            <View style={styles.sheetFooter}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => { setRejectVisible(false); setRejectReason(''); }}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmRedBtn, !rejectReason.trim() && styles.btnDisabled]}
                onPress={handleReject}
                disabled={!rejectReason.trim() || !!actionLoading}>
                {actionLoading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={styles.confirmBtnText}>Reject Admission</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </View>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center:    {flex: 1, justifyContent: 'center', alignItems: 'center'},

  // Status Dropdown
  statusDropdownRow:    {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', gap: 10},
  statusDropdownLabel:  {fontSize: 13, fontWeight: '600', color: '#64748b', minWidth: 48},
  statusDropdown:       {flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, gap: 8},
  statusDot:            {width: 8, height: 8, borderRadius: 4},
  statusDropdownText:   {flex: 1, fontSize: 14, fontWeight: '600', color: '#0f4c75'},
  statusDropdownBadge:  {backgroundColor: '#e2e8f0', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2},
  statusDropdownBadgeText: {fontSize: 11, fontWeight: '700', color: '#475569'},
  statusDropdownArrow:  {fontSize: 12, color: '#64748b'},
  statusSheet:          {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '70%', paddingBottom: 16},
  statusOption:         {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 10},
  statusOptionActive:   {backgroundColor: '#f0f9ff'},
  statusOptionText:     {flex: 1, fontSize: 14, color: '#1e293b', fontWeight: '500'},
  statusOptionTextActive: {color: '#0f4c75', fontWeight: '700'},
  statusOptionBadge:    {paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10},
  statusOptionBadgeText:{fontSize: 12, fontWeight: '700'},
  optionCheck:          {fontSize: 16, fontWeight: '700'},

  // Search
  searchBar:   {flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', margin: 12, marginBottom: 4, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: '#e2e8f0'},
  searchIcon:  {fontSize: 14, marginRight: 6},
  searchInput: {flex: 1, fontSize: 14, color: '#1e293b'},
  clearBtn:    {fontSize: 14, color: '#94a3b8', paddingLeft: 6},

  // Sub-header
  subHeader:     {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6},
  subHeaderText: {fontSize: 12, color: '#64748b'},
  refreshBtn:    {paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: '#e2e8f0'},
  refreshBtnText:{fontSize: 12, color: '#0f4c75', fontWeight: '600'},

  // Enrollment card
  card:       {backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  cardTop:    {flexDirection: 'row', alignItems: 'flex-start'},
  avatar:     {width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 10},
  avatarText: {color: '#fff', fontSize: 15, fontWeight: '700'},
  cardInfo:   {flex: 1},
  cardName:   {fontSize: 15, fontWeight: '600', color: '#1e293b'},
  cardSub:    {fontSize: 12, color: '#64748b', marginTop: 2},
  parentRow:  {flexDirection: 'row', gap: 16, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9'},
  parentText: {fontSize: 12, color: '#475569'},
  metaRow:    {flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6},
  metaText:   {fontSize: 11, color: '#94a3b8'},

  // Card action buttons
  actionsRow:      {flexDirection: 'row', gap: 10, marginTop: 12},
  approveBtn:      {flex: 1, backgroundColor: '#16a34a', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  approveBtnText:  {color: '#fff', fontWeight: '700', fontSize: 13},
  rejectBtn:       {flex: 1, backgroundColor: '#fee2e2', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  rejectBtnText:   {color: '#dc2626', fontWeight: '700', fontSize: 13},
  activateBtn:     {flex: 1, backgroundColor: '#0ea5e9', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  activateBtnText: {color: '#fff', fontWeight: '700', fontSize: 13},
  suspendBtn:      {flex: 1, backgroundColor: '#fef3c7', borderRadius: 8, paddingVertical: 10, alignItems: 'center'},
  suspendBtnText:  {color: '#d97706', fontWeight: '700', fontSize: 13},
  btnDisabled:     {opacity: 0.4},

  // Status badge
  badge:     {paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, alignSelf: 'flex-start'},
  badgeText: {fontSize: 10, fontWeight: '700'},

  // Empty
  emptyContainer: {alignItems: 'center', marginTop: 60},
  emptyIcon:      {fontSize: 48, marginBottom: 12},
  emptyTitle:     {fontSize: 16, fontWeight: '600', color: '#475569'},
  emptySubtitle:  {fontSize: 13, color: '#94a3b8', marginTop: 4, textAlign: 'center', paddingHorizontal: 32},

  // Full-screen detail modal
  fullModal:       {flex: 1, backgroundColor: '#f0f4f8'},
  fullModalHeader: {
    backgroundColor: '#0f4c75',
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    paddingTop: Platform.OS === 'ios' ? 50 : 14,
  },
  fullModalTitle: {color: '#fff', fontSize: 16, fontWeight: '700'},
  fullModalBody:  {padding: 16, paddingBottom: 40},
  closeBtn:       {padding: 4},
  closeBtnText:   {color: '#fff', fontSize: 20, fontWeight: '300'},

  statusRow:      {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0'},
  statusRowLabel: {fontSize: 13, fontWeight: '600', color: '#475569'},

  // Detail sections
  detailSection:      {backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: '#e2e8f0'},
  detailSectionTitle: {fontSize: 11, fontWeight: '700', color: '#0f4c75', marginBottom: 12, letterSpacing: 0.5},
  detailRow:          {flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  detailLabel:        {fontSize: 12, color: '#64748b', fontWeight: '500'},
  detailValue:        {fontSize: 12, color: '#1e293b', fontWeight: '500', maxWidth: '55%', textAlign: 'right'},

  // Bottom sheet (approve / reject)
  overlay:     {flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end'},
  sheet:       {backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '88%'},
  sheetHandle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  sheetHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#0f4c75',
    paddingHorizontal: 20, paddingVertical: 14,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
  },
  sheetTitle:  {color: '#fff', fontSize: 15, fontWeight: '700'},
  sheetInfo:   {fontSize: 13, color: '#475569', backgroundColor: '#f0f9ff', margin: 16, marginBottom: 4, padding: 12, borderRadius: 8, borderLeftWidth: 3, borderLeftColor: '#0ea5e9'},
  sheetBody:   {padding: 16, paddingTop: 8},
  sheetFooter: {flexDirection: 'row', padding: 16, gap: 12, borderTopWidth: 1, borderTopColor: '#e2e8f0'},

  cancelBtn:       {flex: 1, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 10, paddingVertical: 12, alignItems: 'center'},
  cancelBtnText:   {fontSize: 14, fontWeight: '600', color: '#64748b'},
  confirmGreenBtn: {flex: 1, backgroundColor: '#16a34a', borderRadius: 10, paddingVertical: 12, alignItems: 'center'},
  confirmRedBtn:   {flex: 1, backgroundColor: '#dc2626', borderRadius: 10, paddingVertical: 12, alignItems: 'center'},
  confirmBtnText:  {fontSize: 14, fontWeight: '600', color: '#fff'},

  // Form fields
  formField:  {marginBottom: 14},
  fieldLabel: {fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6},
  fieldInput: {borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: '#1e293b', backgroundColor: '#f8fafc'},
  textarea:   {height: 100, textAlignVertical: 'top'},
});

export default StudentAdmissionsScreen;
