import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { DoctorPatientsScreen } from '../screens/doctor/DoctorPatientsScreen';
import { DoctorProfileScreen } from '../screens/doctor/DoctorProfileScreen';
import { DoctorScheduleScreen } from '../screens/doctor/DoctorScheduleScreen';
import { LocalProtocolScreen } from '../screens/doctor/LocalProtocolScreen';
import { PatientCardScreen } from '../screens/doctor/PatientCardScreen';
import { colors } from '../theme/theme';
import { DoctorStackParamList, DoctorTabParamList } from './types';

const Tab = createBottomTabNavigator<DoctorTabParamList>();
const Stack = createNativeStackNavigator<DoctorStackParamList>();

const DoctorBottomTabs: React.FC = () => (
  <Tab.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.textMuted,
      tabBarStyle: {
        backgroundColor: colors.surface,
        borderTopColor: colors.border,
        height: 62,
        paddingBottom: 8,
        paddingTop: 6,
      },
      tabBarLabelStyle: {
        fontSize: 12,
        fontWeight: '600',
      },
      tabBarIcon: ({ color, size }) => {
        let iconName: keyof typeof Ionicons.glyphMap = 'calendar-outline';
        if (route.name === 'DoctorSchedule') iconName = 'calendar-outline';
        if (route.name === 'DoctorPatients') iconName = 'people-outline';
        if (route.name === 'DoctorProfile') iconName = 'medkit-outline';
        return <Ionicons name={iconName} size={size} color={color} />;
      },
    })}
  >
    <Tab.Screen
      name="DoctorSchedule"
      component={DoctorScheduleScreen}
      options={{ title: 'Расписание' }}
    />
    <Tab.Screen
      name="DoctorPatients"
      component={DoctorPatientsScreen}
      options={{ title: 'Пациенты' }}
    />
    <Tab.Screen
      name="DoctorProfile"
      component={DoctorProfileScreen}
      options={{ title: 'Профиль' }}
    />
  </Tab.Navigator>
);

export const DoctorNavigator: React.FC = () => (
  <Stack.Navigator
    screenOptions={{
      headerTintColor: colors.primaryDark,
      headerStyle: { backgroundColor: colors.surface },
      headerTitleStyle: { fontWeight: '700', color: colors.text },
    }}
  >
    <Stack.Screen
      name="DoctorTabs"
      component={DoctorBottomTabs}
      options={{ headerShown: false }}
    />
    <Stack.Screen
      name="PatientCard"
      component={PatientCardScreen}
      options={{ title: 'Карточка пациента' }}
    />
    <Stack.Screen
      name="LocalProtocol"
      component={LocalProtocolScreen}
      options={{ title: 'Локальный протокол' }}
    />
  </Stack.Navigator>
);