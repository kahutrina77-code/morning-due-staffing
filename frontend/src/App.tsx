import { Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "./auth/AuthProvider";
import { RequireAuth } from "./auth/RequireAuth";
import { RequireOwner } from "./auth/RequireOwner";
import { AppShell } from "./components/AppShell";
import { AccountPage } from "./pages/AccountPage";
import { AssignmentDetailPage } from "./pages/AssignmentDetailPage";
import { AssignmentEditPage } from "./pages/AssignmentEditPage";
import { AssignmentsPage } from "./pages/AssignmentsPage";
import { AuditPage } from "./pages/AuditPage";
import { CaregiverDetailPage } from "./pages/CaregiverDetailPage";
import { CaregiverFormPage } from "./pages/CaregiverFormPage";
import { CaregiversPage } from "./pages/CaregiversPage";
import { ChangePasswordPage } from "./pages/ChangePasswordPage";
import { DocumentEditPage } from "./pages/DocumentEditPage";
import { DocumentUploadPage } from "./pages/DocumentUploadPage";
import { ExpiringDocumentsPage } from "./pages/ExpiringDocumentsPage";
import { FacilitiesPage } from "./pages/FacilitiesPage";
import { FacilityDetailPage } from "./pages/FacilityDetailPage";
import { FacilityFormPage } from "./pages/FacilityFormPage";
import { FeeDetailPage } from "./pages/FeeDetailPage";
import { FeeEditPage } from "./pages/FeeEditPage";
import { FeeNewPage } from "./pages/FeeNewPage";
import { FeesPage } from "./pages/FeesPage";
import { HomePage } from "./pages/HomePage";
import { LoginPage } from "./pages/LoginPage";
import { PaymentFormPage } from "./pages/PaymentFormPage";
import { PlacementsReportPage } from "./pages/PlacementsReportPage";
import { PostingAssignmentPage } from "./pages/PostingAssignmentPage";
import { PostingFeePage } from "./pages/PostingFeePage";
import { PostingsPage } from "./pages/PostingsPage";
import { RevenueReportPage } from "./pages/RevenueReportPage";
import { SubmitPostingPage } from "./pages/SubmitPostingPage";
import { TeamDetailPage } from "./pages/TeamDetailPage";
import { TeamNewPage } from "./pages/TeamNewPage";
import { TeamPage } from "./pages/TeamPage";
import { TwoStepSetupPage } from "./pages/TwoStepSetupPage";

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route path="/security/two-step" element={<TwoStepSetupPage />} />
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="caregivers" element={<CaregiversPage />} />
            <Route path="caregivers/new" element={<CaregiverFormPage />} />
            <Route path="caregivers/:id" element={<CaregiverDetailPage />} />
            <Route path="caregivers/:id/edit" element={<CaregiverFormPage />} />
            <Route path="caregivers/:id/submit" element={<SubmitPostingPage />} />
            <Route path="caregivers/:id/documents/new" element={<DocumentUploadPage />} />
            <Route path="documents/expiring" element={<ExpiringDocumentsPage />} />
            <Route path="documents/:id/edit" element={<DocumentEditPage />} />
            <Route path="facilities" element={<FacilitiesPage />} />
            <Route path="facilities/new" element={<FacilityFormPage />} />
            <Route path="facilities/:id" element={<FacilityDetailPage />} />
            <Route path="facilities/:id/edit" element={<FacilityFormPage />} />
            <Route path="postings" element={<PostingsPage />} />
            <Route path="postings/:postingId/assignment" element={<PostingAssignmentPage />} />
            <Route path="assignments" element={<AssignmentsPage />} />
            <Route path="assignments/:id" element={<AssignmentDetailPage />} />
            <Route path="assignments/:id/edit" element={<AssignmentEditPage />} />
            <Route path="reports" element={<PlacementsReportPage />} />
            <Route path="account" element={<AccountPage />} />

            <Route element={<RequireOwner />}>
              <Route path="fees" element={<FeesPage />} />
              <Route path="fees/new" element={<FeeNewPage />} />
              <Route path="fees/:id" element={<FeeDetailPage />} />
              <Route path="fees/:id/edit" element={<FeeEditPage />} />
              <Route path="fees/:id/payments/new" element={<PaymentFormPage />} />
              <Route path="postings/:postingId/fee" element={<PostingFeePage />} />
              <Route path="reports/revenue" element={<RevenueReportPage />} />
              <Route path="team" element={<TeamPage />} />
              <Route path="team/new" element={<TeamNewPage />} />
              <Route path="team/:id" element={<TeamDetailPage />} />
              <Route path="audit" element={<AuditPage />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}