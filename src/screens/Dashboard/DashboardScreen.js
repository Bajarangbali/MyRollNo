import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';

const ROLE_CONFIG = {
  ORG_ADMIN: {
    greeting: 'Organization Admin',
    color: '#0f4c75',
    cards: [
      {icon: '🏢', title: 'Organization', nav: 'ManageTab', screen: 'OrgProfile'},
      {icon: '🏫', title: 'Branch Hub', nav: 'ManageTab', screen: 'BranchHub'},
      {icon: '👥', title: 'Staff Members', nav: 'ManageTab', screen: 'StaffMembers'},
      {icon: '🎓', title: 'Students', nav: 'ManageTab', screen: 'StudentList'},
      {icon: '📋', title: 'Admissions', nav: 'ManageTab', screen: 'StudentAdmissions'},
      {icon: '📚', title: 'Courses', nav: 'CourseTab', screen: 'CourseList'},
      {icon: '📝', title: 'Examinations', nav: 'ExamTab', screen: 'ExaminationList'},
      {icon: '📁', title: 'Documents', nav: 'FileTab', screen: 'DocumentManager'},
    ],
  },
  BRANCH_MANAGER: {
    greeting: 'Branch Manager',
    color: '#1d6fa4',
    cards: [
      {icon: '🏫', title: 'Branch Hub', nav: 'ManageTab', screen: 'BranchHub'},
      {icon: '👥', title: 'Staff Members', nav: 'ManageTab', screen: 'StaffMembers'},
      {icon: '🎓', title: 'Students', nav: 'ManageTab', screen: 'StudentList'},
      {icon: '📋', title: 'Admissions', nav: 'ManageTab', screen: 'StudentAdmissions'},
      {icon: '📚', title: 'Courses', nav: 'CourseTab', screen: 'CourseList'},
      {icon: '📝', title: 'Examinations', nav: 'ExamTab', screen: 'ExaminationList'},
      {icon: '📁', title: 'Documents', nav: 'FileTab', screen: 'DocumentManager'},
    ],
  },
  TEACHER: {
    greeting: 'Teacher',
    color: '#2563eb',
    cards: [
      {icon: '📚', title: 'My Courses', nav: 'CourseTab', screen: 'CourseList'},
      {icon: '📝', title: 'Examinations', nav: 'ExamTab', screen: 'ExaminationList'},
      {icon: '❓', title: 'Question Papers', nav: 'ExamTab', screen: 'QuestionPaper'},
      {icon: '📊', title: 'Results', nav: 'ExamTab', screen: 'Results'},
      {icon: '📁', title: 'Documents', nav: 'FileTab', screen: 'DocumentManager'},
    ],
  },
  STUDENT: {
    greeting: 'Student',
    color: '#059669',
    cards: [
      {icon: '📚', title: 'My Courses', nav: 'CourseTab', screen: 'CourseList'},
      {icon: '📝', title: 'My Exams', nav: 'ExamTab', screen: 'ExaminationList'},
      {icon: '📊', title: 'My Results', nav: 'ExamTab', screen: 'Results'},
      {icon: '📋', title: 'Registration', nav: 'ExamTab', screen: 'Registrations'},
      {icon: '📁', title: 'Documents', nav: 'FileTab', screen: 'DocumentManager'},
    ],
  },
};

const DashboardScreen = ({navigation}) => {
  const {email, primaryRole, orgId, branchId, roles, logout} = useAuth();
  const config = ROLE_CONFIG[primaryRole] || ROLE_CONFIG.STUDENT;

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
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={[styles.header, {backgroundColor: config.color}]}>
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

      {/* Quick Access Grid */}
      <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>Quick Access</Text>
        <View style={styles.cardsRow}>
          {config.cards.map((card, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.card}
              onPress={() => navigateTo(card.nav, card.screen)}>
              <Text style={styles.cardIcon}>{card.icon}</Text>
              <Text style={styles.cardTitle}>{card.title}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: '#f0f4f8'},
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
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
  grid: {padding: 16, paddingBottom: 40},
  sectionTitle: {fontSize: 18, fontWeight: '700', color: '#1e293b', marginBottom: 16},
  cardsRow: {flexDirection: 'row', flexWrap: 'wrap', gap: 12},
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: '47%',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  cardIcon: {fontSize: 32, marginBottom: 10},
  cardTitle: {fontSize: 13, fontWeight: '600', color: '#1e293b', textAlign: 'center'},
});

export default DashboardScreen;
