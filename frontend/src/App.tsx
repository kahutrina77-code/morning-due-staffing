import { Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireAuth } from "./auth/RequireAuth";
import { AppShell } from "./components/AppShell";
import { AccountPage } from "./pages/AccountPage";
import { CaregiverDetailPage } from "./pages/CaregiverDetailPage";
import { CaregiverFormPage } from "./pages/CaregiverFormPage";
import { CaregiversPage } from "./pages/CaregiversPage";
import { ChangePasswordPage } from "./pages/ChangePasswordPage";
import { ComingSoon } from "./pages/ComingSoon";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="caregivers" element={<CaregiversPage />} />
            <Route path="caregivers/new" element={<CaregiverFormPage />} />
            <Route path="caregivers/:id" element={<CaregiverDetailPage />} />
            <Route path="caregivers/:id/edit" element={<CaregiverFormPage />} />
            <Route path="facilities" element={<ComingSoon title="Facilities" />} />
            <Route path="postings" element={<ComingSoon title="Postings" />} />
            <Route path="account" element={<AccountPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}