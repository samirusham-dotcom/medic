import { NavigationContainer } from '@react-navigation/native';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { useAuth } from '../store/authStore';
import { colors } from '../theme/theme';
import { DoctorNavigator } from './DoctorTabs';
import { PatientNavigator } from './PatientTabs';

export const RootNavigator: React.FC = () => {
  const { isBootstrapping, isAuthenticated, activeRole } = useAuth();

  if (isBootstrapping) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {!isAuthenticated ? (
        <LoginScreen />
      ) : activeRole === 'doctor' ? (
        <DoctorNavigator />
      ) : (
        <PatientNavigator />
      )}
    </NavigationContainer>
  );
};