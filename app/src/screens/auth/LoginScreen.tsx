import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookingStaff, UserRole } from '../../api/types';
import { DemoBanner, OfflineBanner } from '../../components/StateViews';
import { DEMO_PASSWORD } from '../../demo/demoData';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';
import { useAuth } from '../../store/authStore';
import { colors, radius, spacing } from '../../theme/theme';
import { formatPhoneMask, isValidKzPhone, normalizePhone } from '../../utils/format';

export const LoginScreen: React.FC = () => {
  const {
    isDemoMode,
    hasProxyConfigured,
    setDemoMode,
    sessionNotice,
    clearSessionNotice,
    login,
    registerPatient,
  } = useAuth();
  const { isOnline } = useNetworkStatus();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<UserRole>('patient');
  const [phoneInput, setPhoneInput] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Регистрация нового пациента
  const [regName, setRegName] = useState('');
  const [regDob, setRegDob] = useState('');
  const [regSex, setRegSex] = useState<'0' | '1'>('0');
  const [regResident, setRegResident] = useState(true);
  const [regIin, setRegIin] = useState('');

  // Модалка выбора врача (если в /users нет поля телефона)
  const [doctorModalVisible, setDoctorModalVisible] = useState(false);
  const [doctorList, setDoctorList] = useState<BookingStaff[]>([]);

  const handlePhoneChange = (value: string) => {
    setErrorText(null);
    setPhoneInput(formatPhoneMask(value));
  };

  const handleLogin = async (doctorStaffId?: number) => {
    setErrorText(null);
    clearSessionNotice();

    if (!isValidKzPhone(phoneInput)) {
      setErrorText('Введите корректный номер телефона в формате +7 (7XX) XXX-XX-XX.');
      return;
    }

    setBusy(true);
    try {
      const result = await login({
        phone: normalizePhone(phoneInput),
        password: password.trim() || undefined,
        role,
        doctorStaffId,
      });

      if (result.needsDoctorSelection && result.doctors) {
        setDoctorList(result.doctors);
        setDoctorModalVisible(true);
        return;
      }

      if (!result.ok) {
        if (result.networkFailed && !isDemoMode) {
          setErrorText(
            `${result.error || 'Прокси недоступен.'} Переключитесь на Демо-режим ниже для просмотра.`
          );
        } else {
          setErrorText(result.error || 'Не удалось выполнить вход.');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async () => {
    setErrorText(null);
    clearSessionNotice();

    if (!isValidKzPhone(phoneInput)) {
      setErrorText('Введите корректный номер телефона в формате +7 (7XX) XXX-XX-XX.');
      return;
    }
    if (!regName.trim()) {
      setErrorText('Укажите ФИО полностью.');
      return;
    }
    if (!/^\d{2}\.\d{2}\.\d{4}$/.test(regDob.trim())) {
      setErrorText('Укажите дату рождения в формате ДД.ММ.ГГГГ.');
      return;
    }
    if (regResident && !/^\d{12}$/.test(regIin.trim())) {
      setErrorText('Для резидента РК укажите ИИН из 12 цифр.');
      return;
    }

    setBusy(true);
    try {
      const res = await registerPatient({
        cl_name: regName.trim(),
        cl_dob: regDob.trim(),
        cl_sex: regSex,
        phone: normalizePhone(phoneInput),
        cl_resident: regResident,
        cl_iin: regResident ? regIin.trim() : undefined,
      });
      if (!res.ok) {
        setErrorText(res.error || 'Ошибка регистрации.');
      }
    } finally {
      setBusy(false);
    }
  };

  const fillDemoUser = (targetRole: UserRole) => {
    setMode('login');
    setRole(targetRole);
    setErrorText(null);
    if (targetRole === 'patient') {
      setPhoneInput('+7 (701) 111-22-33');
    } else {
      setPhoneInput('+7 (702) 222-33-44');
    }
    setPassword(DEMO_PASSWORD);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {isDemoMode ? <DemoBanner /> : null}
      {!isOnline ? <OfflineBanner /> : null}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBox}>
            <View style={styles.logoCircle}>
              <Ionicons name="medkit" size={32} color="#FFFFFF" />
            </View>
            <Text style={styles.brandTitle}>MyDoc</Text>
            <Text style={styles.brandSubtitle}>
              Запись к врачу и расписание клиники
            </Text>
          </View>

          {sessionNotice ? (
            <View style={styles.noticeBox}>
              <Ionicons name="information-circle-outline" size={18} color={colors.warning} />
              <Text style={styles.noticeText}>{sessionNotice}</Text>
            </View>
          ) : null}

          <View style={styles.card}>
            {/* Переключатель Вход / Регистрация */}
            <View style={styles.modeSwitch}>
              <TouchableOpacity
                style={[styles.modeBtn, mode === 'login' && styles.modeBtnActive]}
                onPress={() => {
                  setMode('login');
                  setErrorText(null);
                }}
              >
                <Text style={[styles.modeBtnText, mode === 'login' && styles.modeBtnTextActive]}>
                  Вход
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeBtn, mode === 'register' && styles.modeBtnActive]}
                onPress={() => {
                  setMode('register');
                  setRole('patient');
                  setErrorText(null);
                }}
              >
                <Text
                  style={[styles.modeBtnText, mode === 'register' && styles.modeBtnTextActive]}
                >
                  Регистрация
                </Text>
              </TouchableOpacity>
            </View>

            {mode === 'login' ? (
              <>
                <Text style={styles.fieldLabel}>Роль в приложении</Text>
                <View style={styles.roleSwitch}>
                  <TouchableOpacity
                    style={[styles.roleChip, role === 'patient' && styles.roleChipActive]}
                    onPress={() => setRole('patient')}
                  >
                    <Ionicons
                      name="person-outline"
                      size={16}
                      color={role === 'patient' ? '#FFFFFF' : colors.textSecondary}
                    />
                    <Text
                      style={[styles.roleChipText, role === 'patient' && styles.roleChipTextActive]}
                    >
                      Пациент
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.roleChip, role === 'doctor' && styles.roleChipActive]}
                    onPress={() => setRole('doctor')}
                  >
                    <Ionicons
                      name="medical-outline"
                      size={16}
                      color={role === 'doctor' ? '#FFFFFF' : colors.textSecondary}
                    />
                    <Text
                      style={[styles.roleChipText, role === 'doctor' && styles.roleChipTextActive]}
                    >
                      Врач
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : null}

            <Text style={styles.fieldLabel}>Номер телефона</Text>
            <TextInput
              style={styles.input}
              placeholder="+7 (701) 000-00-00"
              placeholderTextColor={colors.textMuted}
              keyboardType="phone-pad"
              value={phoneInput}
              onChangeText={handlePhoneChange}
              maxLength={18}
            />

            {mode === 'login' ? (
              <>
                <Text style={styles.fieldLabel}>Пароль</Text>
                <TextInput
                  style={styles.input}
                  placeholder={isDemoMode ? `Демо-пароль: ${DEMO_PASSWORD}` : 'Введите пароль'}
                  placeholderTextColor={colors.textMuted}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
                <Text style={styles.helperText}>
                  Примечание: проверка пароля и WhatsApp OTP не поддержана текущим API MyDoc и
                  активна только в Демо-режиме (тестовый пароль: {DEMO_PASSWORD}).
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.fieldLabel}>ФИО</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Иванов Иван Иванович"
                  placeholderTextColor={colors.textMuted}
                  value={regName}
                  onChangeText={setRegName}
                />

                <Text style={styles.fieldLabel}>Дата рождения (ДД.ММ.ГГГГ)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="14.05.1994"
                  placeholderTextColor={colors.textMuted}
                  value={regDob}
                  onChangeText={setRegDob}
                  maxLength={10}
                />

                <Text style={styles.fieldLabel}>Пол</Text>
                <View style={styles.roleSwitch}>
                  <TouchableOpacity
                    style={[styles.roleChip, regSex === '0' && styles.roleChipActive]}
                    onPress={() => setRegSex('0')}
                  >
                    <Text style={[styles.roleChipText, regSex === '0' && styles.roleChipTextActive]}>
                      Женский
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.roleChip, regSex === '1' && styles.roleChipActive]}
                    onPress={() => setRegSex('1')}
                  >
                    <Text style={[styles.roleChipText, regSex === '1' && styles.roleChipTextActive]}>
                      Мужской
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>Резидент РК</Text>
                  <Switch
                    value={regResident}
                    onValueChange={setRegResident}
                    trackColor={{ true: colors.primary, false: colors.border }}
                  />
                </View>

                {regResident ? (
                  <>
                    <Text style={styles.fieldLabel}>ИИН (12 цифр)</Text>
                    <TextInput
                      style={styles.input}
                      placeholder="940514450128"
                      placeholderTextColor={colors.textMuted}
                      keyboardType="number-pad"
                      value={regIin}
                      onChangeText={setRegIin}
                      maxLength={12}
                    />
                  </>
                ) : null}
              </>
            )}

            {errorText ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={colors.danger} />
                <Text style={styles.errorText}>{errorText}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.submitBtn, busy && styles.submitBtnDisabled]}
              onPress={() => (mode === 'login' ? void handleLogin() : void handleRegister())}
              disabled={busy}
              activeOpacity={0.8}
            >
              {busy ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.submitBtnText}>
                  {mode === 'login' ? 'Войти' : 'Создать карту и войти'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Переключение Демо-режима и быстрые кнопки для жюри */}
            <View style={styles.demoSection}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchLabel}>Демо-режим (локальные данные)</Text>
                  {!hasProxyConfigured ? (
                    <Text style={styles.helperText}>
                      EXPO_PUBLIC_API_URL не задан — используется встроенный симулятор.
                    </Text>
                  ) : null}
                </View>
                <Switch
                  value={isDemoMode}
                  disabled={!hasProxyConfigured}
                  onValueChange={(val) => setDemoMode(val)}
                  trackColor={{ true: colors.primary, false: colors.border }}
                />
              </View>

              {isDemoMode ? (
                <View style={styles.quickFillRow}>
                  <TouchableOpacity
                    style={styles.quickFillBtn}
                    onPress={() => fillDemoUser('patient')}
                  >
                    <Text style={styles.quickFillText}>Демо: Пациент</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickFillBtn}
                    onPress={() => fillDemoUser('doctor')}
                  >
                    <Text style={styles.quickFillText}>Демо: Врач</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Модалка выбора врача из /bookingstaff при отсутствии телефона в /users */}
      <Modal
        visible={doctorModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setDoctorModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Выберите профиль врача</Text>
                <Text style={styles.helperText}>
                  Тестовый вход: в ответе GET /users отсутствует поле телефона для автоматического
                  сопоставления.
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDoctorModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: spacing.sm, padding: spacing.lg }}>
              {doctorList.map((doc) => (
                <TouchableOpacity
                  key={doc.id}
                  style={styles.doctorPickItem}
                  onPress={() => {
                    setDoctorModalVisible(false);
                    void handleLogin(doc.id);
                  }}
                >
                  <Text style={styles.doctorPickName}>{doc.fullname}</Text>
                  {doc.position ? (
                    <Text style={styles.doctorPickPos}>{doc.position}</Text>
                  ) : null}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  brandBox: {
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
  },
  brandSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.warningBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  noticeText: {
    flex: 1,
    fontSize: 13,
    color: colors.demoBannerText,
    fontWeight: '600',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: 4,
    marginBottom: spacing.md,
  },
  modeBtn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  modeBtnActive: {
    backgroundColor: colors.surface,
  },
  modeBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  modeBtnTextActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.sm + 2,
    marginBottom: 6,
  },
  roleSwitch: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  roleChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  roleChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  roleChipText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  roleChipTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 48,
    fontSize: 15,
    color: colors.text,
  },
  helperText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 6,
    lineHeight: 16,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    gap: spacing.md,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: colors.danger,
    fontWeight: '600',
  },
  submitBtn: {
    marginTop: spacing.lg,
    backgroundColor: colors.primary,
    minHeight: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.7,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  demoSection: {
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  quickFillRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  quickFillBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickFillText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  doctorPickItem: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  doctorPickName: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  doctorPickPos: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
});