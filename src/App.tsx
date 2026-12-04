import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/layout/AppLayout";
import { StoreProvider } from "@/store/StoreContext";
import { ToastProvider } from "@/components/ui/Toast";

// Route-level code splitting keeps the initial bundle small.
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Applications = lazy(() => import("@/pages/Applications"));
const ApplicationDetail = lazy(() => import("@/pages/ApplicationDetail"));
const Interviews = lazy(() => import("@/pages/Interviews"));
const FollowUps = lazy(() => import("@/pages/FollowUps"));
const Analytics = lazy(() => import("@/pages/Analytics"));
const Report = lazy(() => import("@/pages/Report"));
const Settings = lazy(() => import("@/pages/Settings"));
const NotFound = lazy(() => import("@/pages/NotFound"));

export default function App() {
  return (
    <StoreProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Dashboard />} />
              <Route path="applications" element={<Applications />} />
              <Route path="applications/:id" element={<ApplicationDetail />} />
              <Route path="interviews" element={<Interviews />} />
              <Route path="follow-ups" element={<FollowUps />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="report" element={<Report />} />
              <Route path="settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </StoreProvider>
  );
}
