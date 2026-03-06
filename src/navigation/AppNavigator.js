import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {ActivityIndicator, View, Text} from 'react-native';
import {useAuth} from '../context/AuthContext';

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
import LecturePlayerScreen from '../screens/Course/LecturePlayerScreen';

// Examination
import ExaminationListScreen from '../screens/Examination/ExaminationListScreen';
import ExamSessionScreen from '../screens/Examination/ExamSessionScreen';
import QuestionPaperScreen from '../screens/Examination/QuestionPaperScreen';
import RegistrationsScreen from '../screens/Examination/RegistrationsScreen';
import ResultsScreen from '../screens/Examination/ResultsScreen';
import SubscriptionScreen from '../screens/Examination/SubscriptionScreen';

// Files
import DocumentManagerScreen from '../screens/File/DocumentManagerScreen';

// Profile
import UserProfileScreen from '../screens/Profile/UserProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const NAV_THEME = {
  headerStyle: {backgroundColor: '#0f4c75'},
  headerTintColor: '#fff',
  headerTitleStyle: {fontWeight: 'bold'},
};

const tabIcon = (name, focused) => (
  <Text style={{fontSize: 22, opacity: focused ? 1 : 0.5}}>
    {name}
  </Text>
);

// ─── Sub-stacks ──────────────────────────────────────────────────────────────

const ManageStack = () => (
  <Stack.Navigator screenOptions={NAV_THEME}>
    <Stack.Screen name="BranchHub" component={BranchHubScreen} options={{title: 'Branch Hub'}} />
    <Stack.Screen name="BranchProfile" component={BranchProfileScreen} options={{title: 'Branch Profile'}} />
    <Stack.Screen name="OrgProfile" component={OrgProfileScreen} options={{title: 'Organization'}} />
    <Stack.Screen name="OrgAddress" component={OrgAddressScreen} options={{title: 'Org Addresses'}} />
    <Stack.Screen name="OrgContact" component={OrgContactScreen} options={{title: 'Org Contacts'}} />
    <Stack.Screen name="StaffMembers" component={StaffMembersScreen} options={{title: 'Staff Members'}} />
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
    <Stack.Screen name="LecturePlayer" component={LecturePlayerScreen} options={{title: 'Lecture', headerStyle: {backgroundColor: '#000'}, headerTintColor: '#fff'}} />
  </Stack.Navigator>
);

const ExamStack = () => (
  <Stack.Navigator screenOptions={NAV_THEME}>
    <Stack.Screen name="ExaminationList" component={ExaminationListScreen} options={{title: 'Examinations'}} />
    <Stack.Screen name="ExamSession" component={ExamSessionScreen} options={{title: 'Take Exam', headerShown: false}} />
    <Stack.Screen name="QuestionPaper" component={QuestionPaperScreen} options={{title: 'Question Papers'}} />
    <Stack.Screen name="Registrations" component={RegistrationsScreen} options={{title: 'Registrations'}} />
    <Stack.Screen name="Results" component={ResultsScreen} options={{title: 'Results'}} />
    <Stack.Screen name="Subscription" component={SubscriptionScreen} options={{title: 'Subscriptions'}} />
  </Stack.Navigator>
);

const FileStack = () => (
  <Stack.Navigator screenOptions={NAV_THEME}>
    <Stack.Screen name="DocumentManager" component={DocumentManagerScreen} options={{title: 'Documents'}} />
  </Stack.Navigator>
);

const ProfileStack = () => (
  <Stack.Navigator screenOptions={NAV_THEME}>
    <Stack.Screen name="UserProfile" component={UserProfileScreen} options={{title: 'My Profile'}} />
  </Stack.Navigator>
);

const DashboardStack = () => (
  <Stack.Navigator screenOptions={NAV_THEME}>
    <Stack.Screen name="Dashboard" component={DashboardScreen} options={{title: 'MyRollNo', headerShown: false}} />
  </Stack.Navigator>
);

// ─── Role-based Tab Navigators ────────────────────────────────────────────────

const OrgAdminTabs = () => (
  <Tab.Navigator
    screenOptions={{headerShown: false, tabBarActiveTintColor: '#0f4c75', tabBarStyle: {height: 60}}}>
    <Tab.Screen name="DashTab" component={DashboardStack} options={{title: 'Home', tabBarIcon: ({focused}) => tabIcon('🏠', focused)}} />
    <Tab.Screen name="ManageTab" component={ManageStack} options={{title: 'Manage', tabBarIcon: ({focused}) => tabIcon('🏢', focused)}} />
    <Tab.Screen name="CourseTab" component={CourseStack} options={{title: 'Courses', tabBarIcon: ({focused}) => tabIcon('📚', focused)}} />
    <Tab.Screen name="ExamTab" component={ExamStack} options={{title: 'Exams', tabBarIcon: ({focused}) => tabIcon('📝', focused)}} />
    <Tab.Screen name="FileTab" component={FileStack} options={{title: 'Files', tabBarIcon: ({focused}) => tabIcon('📁', focused)}} />
    <Tab.Screen name="ProfileTab" component={ProfileStack} options={{title: 'Profile', tabBarIcon: ({focused}) => tabIcon('👤', focused)}} />
  </Tab.Navigator>
);

const BranchManagerTabs = () => (
  <Tab.Navigator
    screenOptions={{headerShown: false, tabBarActiveTintColor: '#0f4c75', tabBarStyle: {height: 60}}}>
    <Tab.Screen name="DashTab" component={DashboardStack} options={{title: 'Home', tabBarIcon: ({focused}) => tabIcon('🏠', focused)}} />
    <Tab.Screen name="ManageTab" component={ManageStack} options={{title: 'Manage', tabBarIcon: ({focused}) => tabIcon('🏢', focused)}} />
    <Tab.Screen name="CourseTab" component={CourseStack} options={{title: 'Courses', tabBarIcon: ({focused}) => tabIcon('📚', focused)}} />
    <Tab.Screen name="ExamTab" component={ExamStack} options={{title: 'Exams', tabBarIcon: ({focused}) => tabIcon('📝', focused)}} />
    <Tab.Screen name="FileTab" component={FileStack} options={{title: 'Files', tabBarIcon: ({focused}) => tabIcon('📁', focused)}} />
    <Tab.Screen name="ProfileTab" component={ProfileStack} options={{title: 'Profile', tabBarIcon: ({focused}) => tabIcon('👤', focused)}} />
  </Tab.Navigator>
);

const TeacherTabs = () => (
  <Tab.Navigator
    screenOptions={{headerShown: false, tabBarActiveTintColor: '#0f4c75', tabBarStyle: {height: 60}}}>
    <Tab.Screen name="DashTab" component={DashboardStack} options={{title: 'Home', tabBarIcon: ({focused}) => tabIcon('🏠', focused)}} />
    <Tab.Screen name="CourseTab" component={CourseStack} options={{title: 'Courses', tabBarIcon: ({focused}) => tabIcon('📚', focused)}} />
    <Tab.Screen name="ExamTab" component={ExamStack} options={{title: 'Exams', tabBarIcon: ({focused}) => tabIcon('📝', focused)}} />
    <Tab.Screen name="FileTab" component={FileStack} options={{title: 'Files', tabBarIcon: ({focused}) => tabIcon('📁', focused)}} />
    <Tab.Screen name="ProfileTab" component={ProfileStack} options={{title: 'Profile', tabBarIcon: ({focused}) => tabIcon('👤', focused)}} />
  </Tab.Navigator>
);

const StudentTabs = () => (
  <Tab.Navigator
    screenOptions={{headerShown: false, tabBarActiveTintColor: '#0f4c75', tabBarStyle: {height: 60}}}>
    <Tab.Screen name="DashTab" component={DashboardStack} options={{title: 'Home', tabBarIcon: ({focused}) => tabIcon('🏠', focused)}} />
    <Tab.Screen name="CourseTab" component={CourseStack} options={{title: 'My Courses', tabBarIcon: ({focused}) => tabIcon('📚', focused)}} />
    <Tab.Screen name="ExamTab" component={ExamStack} options={{title: 'Exams', tabBarIcon: ({focused}) => tabIcon('📝', focused)}} />
    <Tab.Screen name="FileTab" component={FileStack} options={{title: 'Files', tabBarIcon: ({focused}) => tabIcon('📁', focused)}} />
    <Tab.Screen name="ProfileTab" component={ProfileStack} options={{title: 'Profile', tabBarIcon: ({focused}) => tabIcon('👤', focused)}} />
  </Tab.Navigator>
);

// ─── Root Navigator ───────────────────────────────────────────────────────────

const AppNavigator = () => {
  const {isAuthenticated, loading, primaryRole} = useAuth();

  if (loading) {
    return (
      <View style={{flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff'}}>
        <ActivityIndicator size="large" color="#0f4c75" />
      </View>
    );
  }

  const MainApp = () => {
    switch (primaryRole) {
      case 'ORG_ADMIN':
        return <OrgAdminTabs />;
      case 'BRANCH_MANAGER':
        return <BranchManagerTabs />;
      case 'TEACHER':
        return <TeacherTabs />;
      default:
        return <StudentTabs />;
    }
  };

  return (
    <NavigationContainer>
      {isAuthenticated ? (
        <MainApp />
      ) : (
        <Stack.Navigator screenOptions={{headerShown: false}}>
          <Stack.Screen name="Login" component={LoginScreen} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
};

export default AppNavigator;
