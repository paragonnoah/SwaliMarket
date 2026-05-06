import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, CheckCircle, Clock, AlertCircle, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { useLocation } from "wouter";

type DocumentType = "national_id" | "selfie" | "government_id";

export default function TutorVerification() {
  const { user } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [, navigate] = useLocation();

  const feeStatusQuery = trpc.registrationFee.getStatus.useQuery();

  const getTutorProfileQuery = trpc.user.getTutorProfile.useQuery();
  const uploadDocumentMutation = trpc.verification.uploadDocument.useMutation();
  const getVerificationStatusQuery = trpc.verification.getVerificationStatus.useQuery();

  const verification = getVerificationStatusQuery.data as any;

  // Calculate progress
  const completedSteps = [
    (verification as any)?.nationalIdStatus === "approved",
    (verification as any)?.selfieStatus === "approved",
    (verification as any)?.phoneVerificationStatus === "approved",
    (verification as any)?.profileApprovalStatus === "approved",
  ].filter(Boolean).length;

  const progressPercent = (completedSteps / 4) * 100;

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

  // Gate: must pay registration fee first
  if (feeStatusQuery.data && !feeStatusQuery.data.paid) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="p-8 text-center max-w-sm w-full">
          <div className="w-14 h-14 rounded-full bg-yellow-100 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-7 h-7 text-yellow-600" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">Registration Fee Required</h2>
          <p className="text-muted-foreground text-sm mb-6">
            Please pay the one-time KSh 100 registration fee before completing your verification.
          </p>
          <Button className="w-full" onClick={() => navigate("/tutor/registration-fee")}>
            Pay KSh 100 via M-Pesa
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container max-w-3xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Tutor Verification
          </h1>
          <p className="text-muted-foreground">
            Complete all verification steps to start teaching
          </p>
        </div>

        <Card className="p-6 mb-8">
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-foreground">
                Verification Progress
              </span>
              <span className="text-sm text-muted-foreground">
                {completedSteps} of 4 steps
              </span>
            </div>
            <Progress value={progressPercent} className="h-2" />
          </div>
        </Card>

        <div className="space-y-6">
          {/* National ID */}
          <Card className={`p-6 border-2 transition-colors ${getStatusColor(verification?.nationalIdStatus)}`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  {getStatusIcon(verification?.nationalIdStatus)}
                  National ID Verification
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Upload a clear photo of your Kenyan national ID
                </p>
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-background text-foreground">
                {verification?.nationalIdStatus || "pending"}
              </span>
            </div>

            {verification?.nationalIdStatus === "rejected" && (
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
                accept="image/*"
                onChange={(e) => handleFileUpload(e, "national_id")}
                disabled={uploading || verification?.nationalIdStatus === "approved"}
                className="hidden"
                id="national-id-input"
              />
              <Button
                asChild
                variant="outline"
                disabled={uploading || verification?.nationalIdStatus === "approved"}
              >
                <label htmlFor="national-id-input" className="cursor-pointer">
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

          {/* Selfie */}
          <Card className={`p-6 border-2 transition-colors ${getStatusColor(verification?.selfieStatus)}`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  {getStatusIcon(verification?.selfieStatus)}
                  Selfie Verification
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Take a clear selfie showing your face
                </p>
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-background text-foreground">
                {verification?.selfieStatus || "pending"}
              </span>
            </div>

            {verification?.selfieStatus === "rejected" && (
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
                accept="image/*"
                onChange={(e) => handleFileUpload(e, "selfie")}
                disabled={uploading || verification?.selfieStatus === "approved"}
                className="hidden"
                id="selfie-input"
              />
              <Button
                asChild
                variant="outline"
                disabled={uploading || verification?.selfieStatus === "approved"}
              >
                <label htmlFor="selfie-input" className="cursor-pointer">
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

          {/* Phone Verification */}
          <Card className={`p-6 border-2 transition-colors ${getStatusColor(verification?.phoneVerificationStatus)}`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  {getStatusIcon(verification?.phoneVerificationStatus)}
                  Phone Number Verification
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Verify your Kenyan phone number
                </p>
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-background text-foreground">
                {verification?.phoneVerificationStatus || "pending"}
              </span>
            </div>

            <div className="space-y-4">
              <input
                type="tel"
                placeholder="+254 XXX XXX XXX"
                className="w-full px-4 py-2 border border-border rounded-lg bg-background text-foreground"
                disabled={verification?.phoneVerificationStatus === "approved"}
              />
              <Button
                className="w-full"
                disabled={verification?.phoneVerificationStatus === "approved"}
              >
                Verify Phone Number
              </Button>
            </div>
          </Card>

          {/* Profile Approval */}
          <Card className={`p-6 border-2 transition-colors ${getStatusColor(verification?.profileApprovalStatus)}`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  {getStatusIcon(verification?.profileApprovalStatus)}
                  Admin Profile Approval
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Our team will review your profile and approve your account
                </p>
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-background text-foreground">
                {verification?.profileApprovalStatus || "pending"}
              </span>
            </div>

            <Alert className="bg-blue-50 border-blue-200">
              <Clock className="h-4 w-4 text-blue-500" />
              <AlertDescription className="text-blue-700">
                Your profile is under review. This typically takes 24-48 hours.
              </AlertDescription>
            </Alert>
          </Card>
        </div>

        <div className="mt-8 flex gap-4">
          <Button variant="outline" className="flex-1">
            Save as Draft
          </Button>
          <Button className="flex-1" disabled={completedSteps < 4}>
            Submit for Review
          </Button>
        </div>
      </div>
    </div>
  );
}
