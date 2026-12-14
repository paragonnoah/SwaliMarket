import SEO from "@/components/SEO";
import { trpc } from "@/lib/trpc";
import { useEffect, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function VerifyEmail() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const token = new URLSearchParams(search).get("token") || "";
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState("");

  const verifyMutation = trpc.verification.verifyEmailToken.useMutation();

  useEffect(() => {
    if (!token) { setStatus("error"); setErrorMsg("No verification token provided."); return; }
    verifyMutation.mutate({ token }, {
      onSuccess: () => setStatus("success"),
      onError: (err) => { setStatus("error"); setErrorMsg(err.message); },
    });
  }, [token]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <SEO noindex />
      <div className="max-w-sm w-full text-center">
        {status === "loading" && (
          <>
            <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
            <h2 className="text-xl font-bold text-foreground mb-2">Verifying your email...</h2>
            <p className="text-muted-foreground text-sm">Please wait a moment.</p>
          </>
        )}
        {status === "success" && (
          <>
            <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">Email Verified!</h2>
            <p className="text-muted-foreground text-sm mb-6">Your email address has been confirmed. You can now continue with your verification.</p>
            <Button className="w-full" onClick={() => navigate("/learner/verification")}>
              Continue Verification
            </Button>
          </>
        )}
        {status === "error" && (
          <>
            <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
              <AlertCircle className="w-8 h-8 text-red-600" />
            </div>
            <h2 className="text-xl font-bold text-foreground mb-2">Verification Failed</h2>
            <p className="text-muted-foreground text-sm mb-6">{errorMsg || "This link is invalid or has expired. Please request a new verification email."}</p>
            <Button variant="outline" className="w-full" onClick={() => navigate("/learner/verification")}>
              Back to Verification
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
