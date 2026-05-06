import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, CheckCircle, Clock, AlertCircle, Loader2, Mail } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useState } from "react";

type DocumentType = "government_id";

export default function LearnerVerification() {
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const uploadDocumentMutation = trpc.verification.uploadDocument.useMutation();
  const getVerificationStatusQuery = trpc.verification.getVerificationStatus.useQuery();

  const verification = getVerificationStatusQuery.data as any;

  const completedSteps = [
    verification?.emailVerificationStatus === "approved",
    verification?.governmentIdStatus === "approved",
  ].filter(Boolean).length;

  const progressPercent = (completedSteps / 2) * 100;

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    documentType: DocumentType
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const fileUrl = URL.createObjectURL(file);
      const fileKey = `verification/${user?.id}/${documentType}/${Date.now()}`;

      await uploadDocumentMutation.mutateAsync({
        documentType,
        fileUrl,
        fileKey,
      });

      await getVerificationStatusQuery.refetch();
    } catch (error) {
      console.error("Upload failed:", error);
    } finally {
      setUploading(false);
    }
  };

  const handleSendVerificationEmail = async () => {
    // This would call a backend mutation to send verification email
    setEmailSent(true);
  };

  const getStatusIcon = (status?: string) => {
    if (status === "approved") return <CheckCircle className="w-5 h-5 text-green-500" />;
    if (status === "rejected") return <AlertCircle className="w-5 h-5 text-red-500" />;
    return <Clock className="w-5 h-5 text-yellow-500" />;
  };

  const getStatusColor = (status?: string) => {
    if (status === "approved") return "bg-green-50 border-green-200";
    if (status === "rejected") return "bg-red-50 border-red-200";
    return "bg-yellow-50 border-yellow-200";
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container max-w-3xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Learner Verification
          </h1>
          <p className="text-muted-foreground">
            Complete verification to start booking sessions
          </p>
        </div>

        <Card className="p-6 mb-8">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-foreground">
                Verification Progress
              </span>
              <span className="text-sm text-muted-foreground">
                {completedSteps} of 2 steps
              </span>
            </div>
            <Progress value={progressPercent} className="h-2" />
          </div>
        </Card>

        <div className="space-y-6">
          {/* Email Verification */}
          <Card className={`p-6 border-2 transition-colors ${getStatusColor(verification?.emailVerificationStatus)}`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  {getStatusIcon(verification?.emailVerificationStatus)}
                  Email Verification
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Verify your email address to activate your account
                </p>
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-background text-foreground">
                {verification?.emailVerificationStatus || "pending"}
              </span>
            </div>

            {verification?.emailVerificationStatus === "rejected" && (
              <Alert className="mb-4 bg-red-50 border-red-200">
                <AlertCircle className="h-4 w-4 text-red-500" />
                <AlertDescription className="text-red-700">
                  {verification.rejectionReason}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
                <Mail className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm text-blue-900">
                    <strong>Email:</strong> {user.email}
                  </p>
                  <p className="text-sm text-blue-700 mt-1">
                    {emailSent 
                      ? "Verification email sent! Check your inbox for the confirmation link."
                      : "We'll send you a verification link to confirm your email address."}
                  </p>
                </div>
              </div>

              <Button
                onClick={handleSendVerificationEmail}
                disabled={verification?.emailVerificationStatus === "approved" || emailSent}
                className="w-full"
              >
                {verification?.emailVerificationStatus === "approved"
                  ? "Email Verified"
                  : emailSent
                  ? "Verification Email Sent"
                  : "Send Verification Email"}
              </Button>
            </div>
          </Card>

          {/* Government ID */}
          <Card className={`p-6 border-2 transition-colors ${getStatusColor(verification?.governmentIdStatus)}`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  {getStatusIcon(verification?.governmentIdStatus)}
                  Government-Issued ID
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Upload a clear photo of your government-issued ID (passport, driver's license, etc.)
                </p>
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-background text-foreground">
                {verification?.governmentIdStatus || "pending"}
              </span>
            </div>

            {verification?.governmentIdStatus === "rejected" && (
              <Alert className="mb-4 bg-red-50 border-red-200">
                <AlertCircle className="h-4 w-4 text-red-500" />
                <AlertDescription className="text-red-700">
                  {verification.rejectionReason}
                </AlertDescription>
              </Alert>
            )}

            <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
              <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground mb-4">
                Drag and drop or click to upload
              </p>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={(e) => handleFileUpload(e, "government_id")}
                disabled={uploading || verification?.governmentIdStatus === "approved"}
                className="hidden"
                id="govt-id-input"
              />
              <Button
                asChild
                variant="outline"
                disabled={uploading || verification?.governmentIdStatus === "approved"}
              >
                <label htmlFor="govt-id-input" className="cursor-pointer">
                  {uploading ? (
                    <>
                      <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    "Choose File"
                  )}
                </label>
              </Button>
            </div>
          </Card>
        </div>

        <div className="mt-8 flex gap-4">
          <Button variant="outline" className="flex-1">
            Save as Draft
          </Button>
          <Button className="flex-1" disabled={completedSteps < 2}>
            Complete Verification
          </Button>
        </div>
      </div>
    </div>
  );
}
