import { Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireAuth } from "./auth/RequireAuth";
import { AppShell } from "./components/AppShell";
import { AccountPage } from "./pages/AccountPage";
import { CaregiverDetailPage } from "./pages/CaregiverDetailPage";
import { CaregiverFormPage } from "./pages/CaregiverFormPage";
import { CaregiversPage } from "./pages/CaregiversPage";
import { ChangePasswordPage } from "./pages/ChangePasswordPage";
import { FacilitiesPage } from "./pages/FacilitiesPage";
import { FacilityDetailPage } from "./pages/FacilityDetailPage";
import { FacilityFormPage } from "./pages/FacilityFormPage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { PostingsPage } from "./pages/PostingsPage";
import { SubmitPostingPage } from "./pages/SubmitPostingPage";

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
            <Route path="caregivers/:id/submit" element={<SubmitPostingPage />} />
            <Route path="facilities" element={<FacilitiesPage />} />
            <Route path="facilities/new" element={<FacilityFormPage />} />
            <Route path="facilities/:id" element={<FacilityDetailPage />} />
            <Route path="facilities/:id/edit" element={<FacilityFormPage />} />
            <Route path="postings" element={<PostingsPage />} />
            <Route path="account" element={<AccountPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}