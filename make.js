const fs = require('fs'), path = require('path');
const files = `
.gitignore
README.md
proxy/.dev.vars.example
proxy/package.json
proxy/tsconfig.json
proxy/wrangler.toml
proxy/src/auth.ts
proxy/src/cache.ts
proxy/src/index.ts
proxy/src/queue.ts
proxy/src/types.ts
app/.env.example
app/App.tsx
app/app.json
app/babel.config.js
app/index.ts
app/package.json
app/tsconfig.json
app/src/api/endpoints.ts
app/src/api/queueClient.ts
app/src/api/types.ts
app/src/components/AppointmentCard.tsx
app/src/components/BranchSelectorModal.tsx
app/src/components/ScreenWrapper.tsx
app/src/components/StateViews.tsx
app/src/components/StatusBadge.tsx
app/src/demo/demoData.ts
app/src/demo/demoHandler.ts
app/src/hooks/useMyDocQueries.ts
app/src/hooks/useNetworkStatus.ts
app/src/navigation/DoctorTabs.tsx
app/src/navigation/PatientTabs.tsx
app/src/navigation/RootNavigator.tsx
app/src/navigation/types.ts
app/src/screens/auth/LoginScreen.tsx
app/src/screens/doctor/DoctorPatientsScreen.tsx
app/src/screens/doctor/DoctorProfileScreen.tsx
app/src/screens/doctor/DoctorScheduleScreen.tsx
app/src/screens/doctor/LocalProtocolScreen.tsx
app/src/screens/doctor/PatientCardScreen.tsx
app/src/screens/patient/BookingFlowScreen.tsx
app/src/screens/patient/DoctorReviewsScreen.tsx
app/src/screens/patient/MyAppointmentsScreen.tsx
app/src/screens/patient/PatientHomeScreen.tsx
app/src/screens/patient/PatientProfileScreen.tsx
app/src/screens/patient/RescheduleScreen.tsx
app/src/store/authStore.tsx
app/src/theme/theme.ts
app/src/utils/date.ts
app/src/utils/format.ts
`.trim().split('\n');
for (const f of files) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (!fs.existsSync(f)) fs.writeFileSync(f, '');
}
console.log('Создано файлов:', files.length);
