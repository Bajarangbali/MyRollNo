import React, {useState, useEffect} from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {ActivityIndicator, View} from 'react-native';
import {useAuth} from '../context/AuthContext';
import {branchService} from '../services/branchService';

// Auth
import LoginScreen from '../screens/Auth/LoginScreen';

// Dashboard
import DashboardScreen from '../screens/Dashboard/DashboardScreen';

// Organization
import OrgProfileScreen from '../screens/Organization/OrgProfileScreen';
import OrgAddressScreen from '../screens/Organization/OrgAddressScreen';
import OrgContactScreen from '../screens/Organization/OrgContactScreen';

// Branch
import BranchHubScreen from '../screens/Branch/BranchHubScreen';
import BranchProfileScreen from '../screens/Branch/BranchProfileScreen';
import BranchAddressScreen from '../screens/Branch/BranchAddressScreen';
import BranchContactScreen from '../screens/Branch/BranchContactScreen';
import BranchHolidayScreen from '../screens/Branch/BranchHolidayScreen';
import StaffHolidayScreen from '../screens/Staff/StaffHolidayScreen';

// Staff
import StaffMembersScreen from '../screens/Staff/StaffMembersScreen';
import StaffProfileScreen from '../screens/Staff/StaffProfileScreen';

// Student
import StudentListScreen from '../screens/Student/StudentListScreen';
import StudentProfileScreen from '../screens/Student/StudentProfileScreen';
import StudentAdmissionsScreen from '../screens/Student/StudentAdmissionsScreen';

// Course
import CourseListScreen from '../screens/Course/CourseListScreen';
import CourseDetailsScreen from '../screens/Course/CourseDetailsScreen';
import CourseSubjectScreen from '../screens/Course/CourseSubjectScreen';
import CourseFormScreen from '../screens/Course/CourseFormScreen';
import LecturePlayerScreen from '../screens/Course/LecturePlayerScreen';

// Examination
import ExaminationListScreen from '../screens/Examination/ExaminationListScreen';
import ExamSessionScreen from '../screens/Examination/ExamSessionScreen';
import QuestionPaperScreen from '../screens/Examination/QuestionPaperScreen';
import QuestionBankScreen from '../screens/Examination/QuestionBankScreen';
import RegistrationsScreen from '../screens/Examination/RegistrationsScreen';
import ResultsScreen from '../screens/Examination/ResultsScreen';
import SubscriptionScreen from '../screens/Examination/SubscriptionScreen';

// Profile
import UserProfileScreen from '../screens/Profile/UserProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const NAV_THEME = {
  headerStyle: {backgroundColor: '#0f4c75'},
  headerTintColor: '#fff',
  headerTitleStyle: {fontWeight: 'bold'},
};

// ─── Tab Icons (pure JS, no native font required) ────────────────────────────

const HomeIcon = ({color, size}) => (
  <View style={{width: size, height: size, alignItems: 'center', justifyContent: 'center'}}>
    {/* Roof */}
    <View style={{width: 0, height: 0, borderLeftWidth: size * 0.5, borderRightWidth: size * 0.5,
      borderBottomWidth: size * 0.42, borderStyle: 'solid',
      borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: color}} />
    {/* Walls */}
    <View style={{width: size * 0.62, height: size * 0.4, backgroundColor: color,
      alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 0}}>
      {/* Door */}
      <View style={{width: size * 0.22, height: size * 0.28, backgroundColor: '#fff', borderTopLeftRadius: 2, borderTopRightRadius: 2}} />
    </View>
  </View>
);

const BookIcon = ({color, size}) => (
  <View style={{width: size, height: size, alignItems: 'center', justifyContent: 'center'}}>
    <View style={{flexDirection: 'row', width: size * 0.86, height: size * 0.72,
      borderWidth: 1.5, borderColor: color, borderRadius: 2, overflow: 'hidden'}}>
      <View style={{flex: 1, borderRightWidth: 1, borderRightColor: color}} />
      <View style={{flex: 1}} />
    </View>
    <View style={{width: 1.5, height: size * 0.72, backgroundColor: color,
      position: 'absolute'}} />
  </View>
);

const ExamIcon = ({color, size}) => (
  <View style={{width: size * 0.7, height: size * 0.86,
    borderWidth: 1.5, borderColor: color, borderRadius: 3,
    paddingTop: size * 0.15, paddingHorizontal: size * 0.1,
    justifyContent: 'center'}}>
    {[0, 1, 2].map(i => (
      <View key={i} style={{height: 1.5, backgroundColor: color,
        marginBottom: i < 2 ? size * 0.14 : 0,
        width: i === 2 ? '60%' : '100%'}} />
    ))}
    {/* Clip tab */}
    <View style={{width: size * 0.3, height: size * 0.12, backgroundColor: color,
      borderRadius: 2, position: 'absolute', top: -size * 0.06,
      alignSelf: 'center'}} />
  </View>
);

const PersonIcon = ({color, size}) => (
  <View style={{width: size, height: size, alignItems: 'center', justifyContent: 'center'}}>
    {/* Head */}
    <View style={{width: size * 0.36, height: size * 0.36, borderRadius: size * 0.18,
      backgroundColor: color, marginBottom: size * 0.06}} />
    {/* Shoulders */}
    <View style={{width: size * 0.68, height: size * 0.36, borderTopLeftRadius: size * 0.34,
      borderTopRightRadius: size * 0.34, backgroundColor: color}} />
  </View>
);

const GraduationIcon = ({color, size}) => (
  <View style={{width: size, height: size, alignItems: 'center', justifyContent: 'center'}}>
    {/* Board/cap top */}
    <View style={{width: size * 0.72, height: size * 0.18, backgroundColor: color,
      borderRadius: 2, marginBottom: size * 0.06}} />
    {/* Book spine */}
    <View style={{width: size * 0.56, height: size * 0.52,
      borderWidth: 1.5, borderColor: color, borderRadius: 2,
      alignItems: 'center', justifyContent: 'center'}}>
      <View style={{width: size * 0.28, height: 1.5, backgroundColor: color, marginBottom: 4}} />
      <View style={{width: size * 0.28, height: 1.5, backgroundColor: color}} />
    </View>
  </View>
);

// ─── Course label logic (ported from labelUtils) ──────────────────────────────

const getCourseTabLabel = branchType => {
  if (!branchType) return 'Courses';
  const t = branchType.toLowerCase();
  if (['college', 'university'].includes(t)) return 'Degrees';
  if (t === 'coaching') return 'Courses';
  return 'Classes';
};

const getCourseTabIcon = branchType => {
  if (!branchType) return 'book';
  const t = branchType.toLowerCase();
  if (['college', 'university'].includes(t)) return 'school';
  if (t === 'coaching') return 'book';
  return 'class'; // school icon for classes
};

// ─── Stacks ───────────────────────────────────────────────────────────────────

// Dashboard + all manage screens merged — navigable from the Dashboard hub
const HomeStack = () => (
  <Stack.Navigator screenOptions={NAV_THEME}>
    <Stack.Screen name="Dashboard" component={DashboardScreen} options={{title: 'MyRollNo', headerShown: false}} />
    <Stack.Screen name="BranchHub" component={BranchHubScreen} options={{title: 'Branch Hub'}} />
    <Stack.Screen name="BranchProfile" component={BranchProfileScreen} options={{title: 'Branch Profile'}} />
    <Stack.Screen name="BranchAddress" component={BranchAddressScreen} options={{title: 'Branch Addresses'}} />
    <Stack.Screen name="BranchContact" component={BranchContactScreen} options={{title: 'Branch Contacts'}} />
    <Stack.Screen name="BranchHoliday" component={BranchHolidayScreen} options={{title: 'Branch Holidays'}} />
    <Stack.Screen name="OrgProfile" component={OrgProfileScreen} options={{title: 'Organization'}} />
    <Stack.Screen name="OrgAddress" component={OrgAddressScreen} options={{title: 'Org Addresses'}} />
    <Stack.Screen name="OrgContact" component={OrgContactScreen} options={{title: 'Org Contacts'}} />
    <Stack.Screen name="StaffMembers" component={StaffMembersScreen} options={{title: 'Employees'}} />
    <Stack.Screen name="StaffProfile" component={StaffProfileScreen} options={{title: 'Staff Profile'}} />
    <Stack.Screen name="StudentList" component={StudentListScreen} options={{title: 'Students'}} />
    <Stack.Screen name="StudentProfile" component={StudentProfileScreen} options={{title: 'Student Profile'}} />
    <Stack.Screen name="StudentAdmissions" component={StudentAdmissionsScreen} options={{title: 'Admissions'}} />
  </Stack.Navigator>
);

const CourseStack = () => (
  <Stack.Navigator screenOptions={NAV_THEME}>
    <Stack.Screen name="CourseList" component={CourseListScreen} options={{title: 'Courses'}} />
    <Stack.Screen name="CourseDetails" component={CourseDetailsScreen} options={{title: 'Course Details'}} />
    <Stack.Screen name="CourseSubject" component={CourseSubjectScreen} options={{title: 'Subject'}} />
    <Stack.Screen name="CourseForm" component={CourseFormScreen} options={({route}) => ({title: route.params?.courseId ? 'Edit Course' : 'New Course'})} />
    <Stack.Screen name="LecturePlayer" component={LecturePlayerScreen} options={{title: 'Lecture', headerStyle: {backgroundColor: '#000'}, headerTintColor: '#fff'}} />
  </Stack.Navigator>
);

const ExamStack = () => (
  <Stack.Navigator screenOptions={NAV_THEME}>
    <Stack.Screen name="ExaminationList" component={ExaminationListScreen} options={{title: 'Examinations'}} />
    <Stack.Screen name="ExamSession" component={ExamSessionScreen} options={{title: 'Take Exam', headerShown: false}} />
    <Stack.Screen name="QuestionPaper" component={QuestionPaperScreen} options={{title: 'Question Papers'}} />
    <Stack.Screen name="QuestionBank" component={QuestionBankScreen} options={{title: 'Question Bank'}} />
    <Stack.Screen name="Registrations" component={RegistrationsScreen} options={{title: 'Registrations'}} />
    <Stack.Screen name="Results" component={ResultsScreen} options={{title: 'Results'}} />
    <Stack.Screen name="Subscription" component={SubscriptionScreen} options={{title: 'Subscriptions'}} />
  </Stack.Navigator>
);

const ProfileStack = () => (
  <Stack.Navigator screenOptions={NAV_THEME}>
    <Stack.Screen name="UserProfile" component={UserProfileScreen} options={{title: 'My Profile'}} />
    <Stack.Screen name="StaffHoliday" component={StaffHolidayScreen} options={{title: 'Holidays'}} />
  </Stack.Navigator>
);

// ─── Main Tab Navigator ───────────────────────────────────────────────────────

const MainTabs = ({branchType}) => {
  const courseLabel = getCourseTabLabel(branchType);
  const courseIcon  = getCourseTabIcon(branchType);

  return (
    <Tab.Navigator
      screenOptions={({route}) => ({
        headerShown: false,
        tabBarActiveTintColor: '#0f4c75',
        tabBarInactiveTintColor: '#94a3b8',
        tabBarStyle: {
          paddingBottom: 10,
          paddingTop: 6,
          borderTopWidth: 1,
          borderTopColor: '#e2e8f0',
          backgroundColor: '#fff',
        },
        tabBarLabelStyle: {fontSize: 11, fontWeight: '600'},
        tabBarIcon: ({color}) => {
          const s = 24;
          if (route.name === 'HomeTab')    return <HomeIcon color={color} size={s} />;
          if (route.name === 'ExamTab')    return <ExamIcon color={color} size={s} />;
          if (route.name === 'ProfileTab') return <PersonIcon color={color} size={s} />;
          // CourseTab — icon changes by branch type
          if (courseIcon === 'school')     return <GraduationIcon color={color} size={s} />;
          return <BookIcon color={color} size={s} />;
        },
      })}>
      <Tab.Screen name="HomeTab"    component={HomeStack}    options={{title: 'Home'}} />
      <Tab.Screen name="CourseTab"  component={CourseStack}  options={{title: courseLabel}} />
      <Tab.Screen name="ExamTab"    component={ExamStack}    options={{title: 'Exams'}} />
      <Tab.Screen name="ProfileTab" component={ProfileStack} options={{title: 'Profile'}} />
    </Tab.Navigator>
  );
};

// ─── Root Navigator ───────────────────────────────────────────────────────────

const AppNavigator = () => {
  const {isAuthenticated, loading, branchId} = useAuth();
  const [branchType, setBranchType] = useState(null);

  useEffect(() => {
    if (!branchId) return;
    branchService.getBranchProfile(branchId)
      .then(res => {
        const bt = res?.data?.branchType || res?.branchType || null;
        if (bt) setBranchType(bt);
      })
      .catch(() => {});
  }, [branchId]);

  if (loading) {
    return (
      <View style={{flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff'}}>
        <ActivityIndicator size="large" color="#0f4c75" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? (
        <MainTabs branchType={branchType} />
      ) : (
        <Stack.Navigator screenOptions={{headerShown: false}}>
          <Stack.Screen name="Login" component={LoginScreen} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
};

export default AppNavigator;
