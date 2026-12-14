import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AuthProvider, useAuth } from './src/AuthContext';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import HomeScreen from './src/screens/HomeScreen';
import AlertsScreen from './src/screens/AlertsScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import BrowseScreen from './src/screens/donor/BrowseScreen';
import MyPledgesScreen from './src/screens/donor/MyPledgesScreen';
import NeedDetailScreen from './src/screens/donor/NeedDetailScreen';
import PledgeDetailScreen from './src/screens/donor/PledgeDetailScreen';
import DonateScreen from './src/screens/donor/DonateScreen';
import MyNeedsScreen from './src/screens/org/MyNeedsScreen';
import PostNeedScreen from './src/screens/org/PostNeedScreen';
import IncomingScreen from './src/screens/org/IncomingScreen';
import ScanScreen from './src/screens/org/ScanScreen';
import OrganizationsScreen from './src/screens/admin/OrganizationsScreen';
import AuditScreen from './src/screens/admin/AuditScreen';
import { colors } from './src/ui';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Filled icon when the tab is selected, outline icon when it is not
const icon = (name) => ({ focused, color, size }) => (
  <Ionicons name={focused ? name : `${name}-outline`} size={size} color={color} />
);

const tabOptions = { headerShown: false, tabBarActiveTintColor: colors.primary };

function DonorTabs() {
  return (
    <Tab.Navigator screenOptions={tabOptions}>
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ tabBarIcon: icon('stats-chart') }} />
      <Tab.Screen name="Browse" component={BrowseScreen} options={{ tabBarIcon: icon('search') }} />
      <Tab.Screen name="MyPledges" component={MyPledgesScreen} options={{ title: 'My pledges', tabBarIcon: icon('heart') }} />
      <Tab.Screen name="Alerts" component={AlertsScreen} options={{ tabBarIcon: icon('notifications') }} />
      <Tab.Screen name="Account" component={HomeScreen} options={{ tabBarIcon: icon('person-circle') }} />
    </Tab.Navigator>
  );
}

function OrgTabs() {
  return (
    <Tab.Navigator screenOptions={tabOptions}>
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ tabBarIcon: icon('stats-chart') }} />
      <Tab.Screen name="MyNeeds" component={MyNeedsScreen} options={{ title: 'My needs', tabBarIcon: icon('list') }} />
      <Tab.Screen name="Incoming" component={IncomingScreen} options={{ tabBarIcon: icon('file-tray') }} />
      <Tab.Screen name="Scan" component={ScanScreen} options={{ tabBarIcon: icon('qr-code') }} />
      <Tab.Screen name="Alerts" component={AlertsScreen} options={{ tabBarIcon: icon('notifications') }} />
      <Tab.Screen name="Account" component={HomeScreen} options={{ tabBarIcon: icon('person-circle') }} />
    </Tab.Navigator>
  );
}

function AdminTabs() {
  return (
    <Tab.Navigator screenOptions={tabOptions}>
      <Tab.Screen name="Dashboard" component={DashboardScreen} options={{ tabBarIcon: icon('stats-chart') }} />
      <Tab.Screen name="Organizations" component={OrganizationsScreen} options={{ tabBarIcon: icon('business') }} />
      <Tab.Screen name="Audit" component={AuditScreen} options={{ title: 'Audit trail', tabBarIcon: icon('shield-checkmark') }} />
      <Tab.Screen name="Account" component={HomeScreen} options={{ tabBarIcon: icon('person-circle') }} />
    </Tab.Navigator>
  );
}

function Root() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : user.role === 'donor' ? (
          <>
            <Stack.Screen name="DonorTabs" component={DonorTabs} />
            <Stack.Screen name="NeedDetail" component={NeedDetailScreen} options={{ headerShown: true, title: 'Need' }} />
            <Stack.Screen name="PledgeDetail" component={PledgeDetailScreen} options={{ headerShown: true, title: 'Pledge' }} />
            <Stack.Screen name="Donate" component={DonateScreen} options={{ headerShown: true, title: 'Donate anything' }} />
          </>
        ) : user.role === 'org' ? (
          <>
            <Stack.Screen name="OrgTabs" component={OrgTabs} />
            <Stack.Screen name="PostNeed" component={PostNeedScreen} options={{ headerShown: true, title: 'Post a need' }} />
          </>
        ) : (
          <Stack.Screen name="AdminTabs" component={AdminTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}