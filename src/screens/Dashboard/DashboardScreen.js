import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  StatusBar,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuth} from '../../context/AuthContext';
import {reportService} from '../../services/reportService';

// ─── Initial-based icon (works on all platforms, no font linking needed) ───────
const CircleIcon = ({letter, color, size = 52}) => (
  <View
    style={{
      width: size,
      height: size,
      borderRadius: size / 2,
      backgroundColor: color,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
      shadowColor: color,
      shadowOffset: {width: 0, height: 3},
      shadowOpacity: 0.35,
      shadowRadius: 6,
      elevation: 4,
    }}>
    <Text style={{color: '#fff', fontSize: size * 0.38, fontWeight: '800', letterSpacing: -0.5}}>
      {letter}
    </Text>
  </View>
);

const ROLE_CONFIG = {
  ORG_ADMIN: {
    greeting: 'Organization Admin',
    color: '#0f4c75',
    cards: [
      {letter: 'O', iconColor: '#0f4c75', title: 'Organization',   nav: 'HomeTab', screen: 'OrgProfile'},
      {letter: 'B', iconColor: '#1d6fa4', title: 'Branch Hub',     nav: 'HomeTab', screen: 'BranchHub'},
      {letter: 'E', iconColor: '#7c3aed', title: 'Employee',       nav: 'HomeTab', screen: 'StaffMembers'},
      {letter: 'S', iconColor: '#059669', title: 'Students',       nav: 'HomeTab', screen: 'StudentList'},
      {letter: 'A', iconColor: '#d97706', title: 'Admissions',     nav: 'HomeTab', screen: 'StudentAdmissions'},
      {letter: 'C', iconColor: '#2563eb', title: 'Courses',        nav: 'CourseTab', screen: 'CourseList'},
      {letter: 'X', iconColor: '#dc2626', title: 'Examinations',   nav: 'ExamTab',   screen: 'ExaminationList'},
    ],
  },
  BRANCH_MANAGER: {
    greeting: 'Branch Manager',
    color: '#1d6fa4',
    cards: [
      {letter: 'B', iconColor: '#1d6fa4', title: 'Branch Hub',     nav: 'HomeTab', screen: 'BranchHub'},
      {letter: 'E', iconColor: '#7c3aed', title: 'Employee',       nav: 'HomeTab', screen: 'StaffMembers'},
      {letter: 'S', iconColor: '#059669', title: 'Students',       nav: 'HomeTab', screen: 'StudentList'},
      {letter: 'A', iconColor: '#d97706', title: 'Admissions',     nav: 'HomeTab', screen: 'StudentAdmissions'},
      {letter: 'C', iconColor: '#2563eb', title: 'Courses',        nav: 'CourseTab', screen: 'CourseList'},
      {letter: 'X', iconColor: '#dc2626', title: 'Examinations',   nav: 'ExamTab',   screen: 'ExaminationList'},
    ],
  },
  TEACHER: {
    greeting: 'Teacher',
    color: '#2563eb',
    cards: [
      {letter: 'C', iconColor: '#2563eb', title: 'My Courses',      nav: 'CourseTab',  screen: 'CourseList'},
      {letter: 'X', iconColor: '#dc2626', title: 'Examinations',    nav: 'ExamTab',    screen: 'ExaminationList'},
      {letter: 'Q', iconColor: '#7c3aed', title: 'Question Papers', nav: 'ExamTab',    screen: 'QuestionPaper'},
      {letter: 'R', iconColor: '#059669', title: 'Results',         nav: 'ExamTab',    screen: 'Results'},
      {letter: 'H', iconColor: '#f59e0b', title: 'Holidays',        nav: 'ProfileTab', screen: 'StaffHoliday'},
    ],
  },
  STUDENT: {
    greeting: 'Student',
    color: '#059669',
    cards: [
      {letter: 'C', iconColor: '#2563eb', title: 'My Courses',    nav: 'CourseTab',  screen: 'CourseList'},
      {letter: 'X', iconColor: '#dc2626', title: 'My Exams',      nav: 'ExamTab',    screen: 'ExaminationList'},
      {letter: 'R', iconColor: '#059669', title: 'My Results',    nav: 'ExamTab',    screen: 'Results'},
      {letter: 'G', iconColor: '#d97706', title: 'Registration',  nav: 'ExamTab',    screen: 'Registrations'},
      {letter: 'H', iconColor: '#f59e0b', title: 'Holidays',      nav: 'ProfileTab', screen: 'StaffHoliday'},
    ],
  },
};

const STAT_CARDS = [
  {key: 'total_students',     label: 'Total Students',  letter: 'S', iconColor: '#0f4c75', color: '#0f4c75', bg: '#e0f2fe'},
  {key: 'total_branch_heads', label: 'Branch Heads',    letter: 'B', iconColor: '#059669', color: '#059669', bg: '#dcfce7'},
  {key: 'total_teachers',     label: 'Total Teachers',  letter: 'T', iconColor: '#d97706', color: '#d97706', bg: '#fef9c3'},
  {key: 'total_staff',        label: 'Total Employee',  letter: 'E', iconColor: '#7c3aed', color: '#7c3aed', bg: '#ede9fe'},
];

const ANDROID_EXTRA_TOP =
  Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : 0;

const DashboardScreen = ({navigation}) => {
  const {email, primaryRole, orgId, branchId, roles, logout} = useAuth();
  const config = ROLE_CONFIG[primaryRole] || ROLE_CONFIG.STUDENT;
  const isStudent = primaryRole === 'STUDENT';

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);

  useEffect(() => {
    if (!orgId || isStudent) return;
    const fetchStats = async () => {
      setStatsLoading(true);
      try {
        const result = await reportService.executeDashboardReport(orgId, branchId);
        if (result?.data?.length > 0) setStats(result.data[0]);
      } catch {
        // non-fatal — dashboard still works without stats
      } finally {
        setStatsLoading(false);
      }
    };
    fetchStats();
  }, [orgId, branchId]);

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Logout', style: 'destructive', onPress: logout},
    ]);
  };

  const navigateTo = (tabName, screenName) => {
    navigation.navigate(tabName, {screen: screenName});
  };

  return (
    <SafeAreaView style={[styles.safe, {backgroundColor: config.color}]} edges={['top']}>
      <View style={styles.content}>
        {/* Header */}
        <View style={[styles.header, {backgroundColor: config.color, paddingTop: 16 + ANDROID_EXTRA_TOP}]}>
          <View style={styles.headerContent}>
            <View>
              <Text style={styles.headerRole}>{config.greeting}</Text>
              <Text style={styles.headerEmail} numberOfLines={1}>{email}</Text>
              <Text style={styles.headerOrg}>
                {orgId ? `Org: ${orgId}` : `Roles: ${roles.join(', ') || 'none'}`}
              </Text>
            </View>
            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
              <Text style={styles.logoutBtnText}>Logout</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.welcomeBadge}>
            <Text style={styles.welcomeText}>Welcome back!</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Stats Cards — admin/manager/teacher only */}
          {!isStudent && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Overview</Text>
              {statsLoading ? (
                <View style={styles.statsLoading}>
                  <ActivityIndicator color="#0f4c75" />
                </View>
              ) : (
                <View style={styles.statsGrid}>
                  {STAT_CARDS.map((card, idx) => (
                    <View
                      key={card.key}
                      style={[
                        styles.statCard,
                        {backgroundColor: card.bg},
                        idx % 2 === 0 && {marginRight: 12},
                      ]}>
                      {/* <CircleIcon letter={card.letter} color={card.iconColor} size={44} /> */}
                      <Text style={[styles.statValue, {color: card.color}]}>
                        {stats?.[card.key] ?? 0}
                      </Text>
                      <Text style={styles.statLabel}>{card.label}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Student welcome panel */}
          {isStudent && (
            <View style={styles.studentPanel}>
              <Text style={styles.studentPanelTitle}>Welcome to your portal</Text>
              <Text style={styles.studentPanelSub}>
                Use the tabs below to access your courses, exams, and more.
              </Text>
            </View>
          )}

          {/* Quick Access */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Access</Text>
            <View style={styles.cardsRow}>
              {config.cards.map((card, idx) => (
                <TouchableOpacity
                  key={idx}
                  style={[styles.card, idx % 2 === 0 && {marginRight: 12}]}
                  onPress={() => navigateTo(card.nav, card.screen)}>
                  <CircleIcon letter={card.letter} color={card.iconColor} size={52} />
                  <Text style={styles.cardTitle}>{card.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1},
  content: {flex: 1, backgroundColor: '#f0f4f8'},
  header: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerRole: {fontSize: 22, fontWeight: 'bold', color: '#fff'},
  headerEmail: {fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2, maxWidth: 220},
  headerOrg: {fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 2},
  logoutBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  logoutBtnText: {color: '#fff', fontSize: 13, fontWeight: '600'},
  welcomeBadge: {
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  welcomeText: {color: '#fff', fontSize: 13},
  scroll: {padding: 16, paddingBottom: 40},
  section: {marginBottom: 24},
  sectionTitle: {fontSize: 18, fontWeight: '700', color: '#1e293b', marginBottom: 14},
  // Stats
  statsLoading: {height: 120, justifyContent: 'center', alignItems: 'center'},
  statsGrid: {flexDirection: 'row', flexWrap: 'wrap'},
  statCard: {
    width: '47%',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  statValue: {fontSize: 26, fontWeight: '800', lineHeight: 30},
  statLabel: {fontSize: 12, fontWeight: '500', color: '#64748b', marginTop: 4, textAlign: 'center'},
  // Student panel
  studentPanel: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  studentPanelTitle: {fontSize: 17, fontWeight: '700', color: '#1e293b'},
  studentPanelSub: {fontSize: 13, color: '#64748b', textAlign: 'center', marginTop: 8, lineHeight: 20},
  // Quick access
  cardsRow: {flexDirection: 'row', flexWrap: 'wrap'},
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: '47%',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  cardTitle: {fontSize: 13, fontWeight: '600', color: '#1e293b', textAlign: 'center'},
});

export default DashboardScreen;
