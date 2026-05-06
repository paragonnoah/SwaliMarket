import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import RoleSelection from "./pages/RoleSelection";
import BrowseTutors from "./pages/BrowseTutors";
import TutorProfilePublic from "./pages/TutorProfilePublic";
import TutorRegistrationFee from "./pages/TutorRegistrationFee";
import TutorVerification from "./pages/TutorVerification";
import TutorDashboard from "./pages/TutorDashboard";
import LearnerVerification from "./pages/LearnerVerification";
import LearnerDashboard from "./pages/LearnerDashboard";
import BookSession from "./pages/BookSession";
import AdminDashboard from "./pages/AdminDashboard";

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={Home} />
      <Route path={"/role-selection"} component={RoleSelection} />

      {/* Tutor routes */}
      <Route path={"/tutor/registration-fee"} component={TutorRegistrationFee} />
      <Route path={"/tutor/verification"} component={TutorVerification} />
      <Route path={"/tutor/dashboard"} component={TutorDashboard} />

      {/* Learner routes */}
      <Route path={"/learner/verification"} component={LearnerVerification} />
      <Route path={"/learner/dashboard"} component={LearnerDashboard} />

      {/* Tutor browsing & booking */}
      <Route path={"/tutors"} component={BrowseTutors} />
      <Route path={"/tutor/:id"} component={TutorProfilePublic} />
      <Route path={"/book-session/:id"} component={BookSession} />

      {/* Admin */}
      <Route path={"/admin"} component={AdminDashboard} />

      <Route path={"/404"} component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
