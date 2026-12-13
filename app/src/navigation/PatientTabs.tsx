import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { BookingFlowScreen } from '../screens/patient/BookingFlowScreen';
import { DoctorReviewsScreen } from '../screens/patient/DoctorReviewsScreen';
import { MyAppointmentsScreen } from '../screens/patient/MyAppointmentsScreen';
import { PatientHomeScreen } from '../screens/patient/PatientHomeScreen';
import { PatientProfileScreen } from '../screens/patient/PatientProfileScreen';
import { RescheduleScreen } from '../screens/patient/RescheduleScreen';
import { colors } from '../theme/theme';
import { PatientStackParamList, PatientTabParamList } from './types';

const Tab = createBottomTabNavigator<PatientTabParamList>();
const Stack = createNativeStackNavigator<PatientStackParamList>();

const PatientBottomTabs: React.FC = () => (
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
        let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';
        if (route.name === 'PatientHome') iconName = 'home-outline';
        if (route.name === 'BookingFlow') iconName = 'add-circle-outline';
        if (route.name === 'MyAppointments') iconName = 'calendar-outline';
        if (route.name === 'PatientProfile') iconName = 'person-outline';
        return <Ionicons name={iconName} size={size} color={color} />;
      },
    })}
  >
    <Tab.Screen
      name="PatientHome"
      component={PatientHomeScreen}
      options={{ title: 'Главная' }}
    />
    <Tab.Screen
      name="BookingFlow"
      component={BookingFlowScreen}
      options={{ title: 'Запись' }}
    />
    <Tab.Screen
      name="MyAppointments"
      component={MyAppointmentsScreen}
      options={{ title: 'Мои записи' }}
    />
    <Tab.Screen
      name="PatientProfile"
      component={PatientProfileScreen}
      options={{ title: 'Профиль' }}
    />
  </Tab.Navigator>
);

export const PatientNavigator: React.FC = () => (
  <Stack.Navigator
    screenOptions={{
      headerTintColor: colors.primaryDark,
      headerStyle: { backgroundColor: colors.surface },
      headerTitleStyle: { fontWeight: '700', color: colors.text },
    }}
  >
    <Stack.Screen
      name="PatientTabs"
      component={PatientBottomTabs}
      options={{ headerShown: false }}
    />
    <Stack.Screen
      name="DoctorReviews"
      component={DoctorReviewsScreen}
      options={{ title: 'Отзывы о враче' }}
    />
    <Stack.Screen
      name="Reschedule"
      component={RescheduleScreen}
      options={{ title: 'Перенос записи' }}
    />
  </Stack.Navigator>
);