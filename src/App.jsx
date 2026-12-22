import { Navigate, Route, Routes, useParams } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import { AppShell } from "@/components/layout/AppShell";
import { isSectionSlug } from "@/landing/sections";
import { LandingSectionPage } from "@/pages/LandingSectionPage";
import { AdminAddSectionPage } from "@/pages/AdminAddSectionPage";
import { AdminEditSectionPage } from "@/pages/AdminEditSectionPage";
import { PagesPage } from "@/pages/PagesPage";
import { PageFormPage } from "@/pages/PageFormPage";
import { SectionsPage } from "@/pages/SectionsPage";
import { LanguagesPage } from "@/pages/LanguagesPage";
import { LanguageFormPage } from "@/pages/LanguageFormPage";
import { TranslationsPage } from "@/pages/TranslationsPage";
import { TranslationFormPage } from "@/pages/TranslationFormPage";
import { ContactsPage } from "@/pages/ContactsPage";
import { MediaPage } from "@/pages/MediaPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { LoginPage } from "@/pages/LoginPage";
import { RegisterPage } from "@/pages/RegisterPage";
import { useOffice } from "@/office";

function RequireAuth({ children }) {
  const { user } = useOffice();
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function SectionRoute() {
  const { sectionKey = "" } = useParams();
  const key = sectionKey.trim().toLowerCase();
  if (!isSectionSlug(key)) return <Navigate to="/sections/add" replace />;
  return <LandingSectionPage sectionKey={key} />;
}

export default function App() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route index element={<Navigate to="/pages" replace />} />
          <Route path="pages" element={<PagesPage />} />
          <Route path="pages/new" element={<PageFormPage />} />
          <Route path="pages/:pageId/edit" element={<PageFormPage />} />
          <Route path="sections" element={<SectionsPage />} />
          <Route path="sections/:sectionId/edit" element={<AdminEditSectionPage />} />
          <Route path="sections/add" element={<AdminAddSectionPage />} />
          <Route path="languages" element={<LanguagesPage />} />
          <Route path="languages/new" element={<LanguageFormPage />} />
          <Route path="languages/:languageId/edit" element={<LanguageFormPage />} />
          <Route path="translations" element={<TranslationsPage />} />
          <Route path="translations/new" element={<TranslationFormPage />} />
          <Route path="translations/:translationId/edit" element={<TranslationFormPage />} />
          <Route path="contacts" element={<ContactsPage />} />
          <Route path="media" element={<MediaPage />} />
          <Route path="settings" element={<SettingsPage />} />
          {/* <Route path="header/edit" element={<LandingSectionPage sectionKey="header" mode="edit" />} /> */}
          {/* <Route path="projects/edit" element={<LandingSectionPage sectionKey="projects" mode="edit" />} /> */}
          <Route path=":sectionKey" element={<SectionRoute />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer position="top-right" autoClose={2800} closeOnClick pauseOnHover theme="light" />
    </>
  );
}
