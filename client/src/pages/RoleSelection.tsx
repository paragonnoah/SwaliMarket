import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Award, BookOpen, ArrowRight, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useState } from "react";

export default function RoleSelection() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [selectedRole, setSelectedRole] = useState<"tutor" | "learner" | null>(null);
  const setUserTypeMutation = trpc.user.setUserType.useMutation();

  const handleSelectRole = async (role: "tutor" | "learner") => {
    setSelectedRole(role);
    try {
      await setUserTypeMutation.mutateAsync({ userType: role });
      // Redirect to appropriate dashboard
      if (role === "tutor") {
        navigate("/tutor/registration-fee");
      } else {
        navigate("/learner/verification");
      }
    } catch (error) {
      console.error("Failed to set user type:", error);
      setSelectedRole(null);
    }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-4xl">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-foreground mb-4">
            Welcome to SwahiliConnect
          </h1>
          <p className="text-lg text-muted-foreground">
            Choose your role to get started
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Tutor Card */}
          <Card
            className={`p-8 cursor-pointer transition-all border-2 ${
              selectedRole === "tutor"
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/50"
            }`}
            onClick={() => handleSelectRole("tutor")}
          >
            <div className="space-y-6">
              <div className="w-16 h-16 rounded-lg bg-primary/10 flex items-center justify-center">
                <Award className="w-8 h-8 text-primary" />
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-2">
                  Tutor (Kenyan)
                </h2>
                <p className="text-muted-foreground">
                  Share your Swahili expertise and earn KSh 100/hour
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-foreground">What you'll do:</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Teach 1-on-1 Swahili lessons online</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Set your own availability schedule</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Earn KSh 100/hour per session</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Get automatic payouts after each session</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-foreground">Requirements:</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span>Kenyan national ID verification</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span>Selfie/face verification</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span>Kenyan phone number verification</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span>Admin profile approval</span>
                  </li>
                </ul>
              </div>

              <Button
                onClick={() => handleSelectRole("tutor")}
                disabled={setUserTypeMutation.isPending}
                className="w-full"
              >
                {setUserTypeMutation.isPending && selectedRole === "tutor" ? (
                  <>
                    <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                    Setting up...
                  </>
                ) : (
                  <>
                    Continue as Tutor
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </>
                )}
              </Button>
            </div>
          </Card>

          {/* Learner Card */}
          <Card
            className={`p-8 cursor-pointer transition-all border-2 ${
              selectedRole === "learner"
                ? "border-primary bg-primary/5"
                : "border-border hover:border-primary/50"
            }`}
            onClick={() => handleSelectRole("learner")}
          >
            <div className="space-y-6">
              <div className="w-16 h-16 rounded-lg bg-primary/10 flex items-center justify-center">
                <BookOpen className="w-8 h-8 text-primary" />
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-2">
                  Learner (American)
                </h2>
                <p className="text-muted-foreground">
                  Learn Swahili from verified native speakers
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-foreground">What you'll do:</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Browse verified Kenyan tutors</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Book 1-on-1 sessions at your pace</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Pay KSh 100/hour for quality lessons</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">✓</span>
                    <span>Learn from native speakers</span>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <h3 className="font-semibold text-foreground">Requirements:</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span>Email verification</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span>Government-issued ID upload</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span>Profile completion</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary mt-1">•</span>
                    <span>Valid payment method</span>
                  </li>
                </ul>
              </div>

              <Button
                onClick={() => handleSelectRole("learner")}
                disabled={setUserTypeMutation.isPending}
                className="w-full"
              >
                {setUserTypeMutation.isPending && selectedRole === "learner" ? (
                  <>
                    <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                    Setting up...
                  </>
                ) : (
                  <>
                    Continue as Learner
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </>
                )}
              </Button>
            </div>
          </Card>
        </div>

        <p className="text-center text-sm text-muted-foreground mt-8">
          You can change your role later in your account settings
        </p>
      </div>
    </div>
  );
}
