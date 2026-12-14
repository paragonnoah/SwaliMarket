import { Toaster } from "@/components/ui/sonner";
import { lazy, Suspense } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LocalizationProvider } from "./contexts/LocalizationContext";
import InitialLocalizationSetup from "./components/InitialLocalizationSetup";
import TawkProvider from "./components/TawkProvider";
import Home from "./pages/Home";
const NotFound = lazy(() => import("@/pages/NotFound"));
const Login = lazy(() => import("./pages/Login"));
const RoleSelection = lazy(() => import("./pages/RoleSelection"));
const BrowseTutors = lazy(() => import("./pages/BrowseTutors"));
const TutorProfilePublic = lazy(() => import("./pages/TutorProfilePublic"));
const TutorRegistrationFee = lazy(() => import("./pages/TutorRegistrationFee"));
const TutorVerification = lazy(() => import("./pages/TutorVerification"));
const TutorDashboard = lazy(() => import("./pages/TutorDashboard"));
const TutorProfileEdit = lazy(() => import("./pages/TutorProfileEdit"));
const LearnerVerification = lazy(() => import("./pages/LearnerVerification"));
const LearnerDashboard = lazy(() => import("./pages/LearnerDashboard"));
const BookSession = lazy(() => import("./pages/BookSession"));
const ReviewSession = lazy(() => import("./pages/ReviewSession"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminLogin = lazy(() => import("./pages/AdminLogin"));
const ForgotPassword = lazy(() => import("./pages/PasswordReset").then(module => ({ default: module.ForgotPassword })));
const ResetPassword = lazy(() => import("./pages/PasswordReset").then(module => ({ default: module.ResetPassword })));
const Terms = lazy(() => import("./pages/Terms"));
const Privacy = lazy(() => import("./pages/Privacy"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const Support = lazy(() => import("./pages/Support"));
const LanguageLanding = lazy(() => import("./pages/LanguageLanding"));

function Router() {
  return (
    <Switch>
      {/* Public */}
      <Route path="/" component={Home} />
      <Route path="/login" component={Login} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/role-selection" component={RoleSelection} />
      <Route path="/tutors" component={BrowseTutors} />
      <Route path="/learn/:slug" component={LanguageLanding} />

      {/* Tutor flow — specific routes BEFORE dynamic /tutor/:id */}
      <Route path="/tutor/registration-fee" component={TutorRegistrationFee} />
      <Route path="/tutor/verification" component={TutorVerification} />
      <Route path="/tutor/dashboard" component={TutorDashboard} />
      <Route path="/tutor/edit-profile" component={TutorProfileEdit} />
      <Route path="/tutor/:id" component={TutorProfilePublic} />

      {/* Learner flow */}
      <Route path="/learner/verification" component={LearnerVerification} />
      <Route path="/learner/dashboard" component={LearnerDashboard} />
      <Route path="/book-session/:id" component={BookSession} />
      <Route path="/review/:sessionId/:tutorId" component={ReviewSession} />

      {/* Admin */}
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin" component={AdminDashboard} />

      {/* Static pages */}
      <Route path="/terms" component={Terms} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/verify-email" component={VerifyEmail} />
      <Route path="/support" component={Support} />

      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <LocalizationProvider>
          <InitialLocalizationSetup />
          <TooltipProvider>
            <Toaster />
            <TawkProvider />
            <Suspense fallback={<div className="min-h-screen grid place-items-center text-slate-500">Loading LinguaMarket…</div>}><Router /></Suspense>
          </TooltipProvider>
        </LocalizationProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
