import SEO from "@/components/SEO";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, CheckCircle, Clock, AlertCircle, Loader2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { useLocation } from "wouter";

type DocumentType = "national_id" | "national_id_back" | "selfie" | "government_id";

export default function TutorVerification() {
  const { user } = useAuth();
  const [uploading, setUploading] = useState<string | null>(null); // tracks which doc is uploading
  const [, navigate] = useLocation();

  const feeStatusQuery = trpc.registrationFee.getStatus.useQuery();

  const getTutorProfileQuery = trpc.user.getTutorProfile.useQuery();
  const uploadDocumentMutation = trpc.verification.uploadDocument.useMutation();
  const documentsQuery = trpc.verification.getDocuments.useQuery();
  const getVerificationStatusQuery = trpc.verification.getVerificationStatus.useQuery();

  const verification = getVerificationStatusQuery.data as any;
  const documents = [...((documentsQuery.data as any[]) || [])].sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime());
  const activeDocument = (slot: string, legacyType: string) => documents.find((document: any) => {
    if (document.status === "rejected") return false;
    const key = String(document.fileKey || "");
    return key.startsWith(`${slot}:`) || (!key.includes(":") && document.documentType === legacyType);
  });

  // Calculate progress
  const completedSteps = [
    (verification as any)?.nationalIdStatus === "approved",
    (verification as any)?.selfieStatus === "approved",
    (verification as any)?.profileApprovalStatus === "approved",
  ].filter(Boolean).length;

  const progressPercent = (completedSteps / 3) * 100;

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    documentType: "national_id" | "selfie" | "government_id",
    slot: "national_id_front" | "national_id_back" | "selfie"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(documentType);
    try {
      // Read file as base64
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      // Upload to server
      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: base64, filename: file.name, mimeType: file.type }),
      });
      if (!uploadRes.ok) throw new Error("Upload failed");
      const { fileUrl, fileKey } = await uploadRes.json();

      await uploadDocumentMutation.mutateAsync({
        documentType,
        slot,
        fileUrl,
        fileKey,
      });

      await getVerificationStatusQuery.refetch();
      await documentsQuery.refetch();
    } catch (error) {
      console.error("Upload failed:", error);
    } finally {
      setUploading(null);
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
            Please pay the one-time {feeStatusQuery.data.activationFeeUsd ? `$${Number(feeStatusQuery.data.activationFeeUsd).toFixed(0)}` : "Pro activation"} fee before completing your verification.
          </p>
          <Button className="w-full" onClick={() => navigate("/tutor/registration-fee")}>
            Pay {feeStatusQuery.data.activationFeeUsd ? `$${Number(feeStatusQuery.data.activationFeeUsd).toFixed(0)}` : "Pro activation fee"} via PesaPal
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-8">
      <SEO noindex />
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
                {completedSteps} of 3 steps
              </span>
            </div>
            <Progress value={progressPercent} className="h-2" />
          </div>
        </Card>

        {verification?.displayStatus === "resubmitted" && <Alert className="mb-6 bg-blue-50 border-blue-200"><Clock className="h-4 w-4 text-blue-600" /><AlertDescription className="text-blue-800"><strong>Status: Resubmitted.</strong> Your new documents are under review.</AlertDescription></Alert>}
        {verification?.lastRejectionReason && <Alert className="mb-6 bg-red-50 border-red-200"><AlertCircle className="h-4 w-4 text-red-500" /><AlertDescription className="text-red-700"><strong>Previous rejection reason:</strong> {verification.lastRejectionReason}</AlertDescription></Alert>}

        <div className="space-y-6">
          {/* National ID — Front */}
          <Card className={`p-6 border-2 transition-colors ${getStatusColor(verification?.nationalIdStatus)}`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  {getStatusIcon(verification?.nationalIdStatus)}
                  National ID / Passport — Front
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Upload the front side of your National ID or Passport photo page
                </p>
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-background text-foreground">
                {verification?.nationalIdStatus || "pending"}
              </span>
            </div>

            {verification?.nationalIdStatus === "rejected" && (
              <Alert className="mb-4 bg-red-50 border-red-200">
                <AlertCircle className="h-4 w-4 text-red-500" />
                <AlertDescription className="text-red-700">{verification.rejectionReason}</AlertDescription>
              </Alert>
            )}

            {activeDocument("national_id_front", "national_id") && <Alert className="mb-4 bg-blue-50 border-blue-200"><Clock className="h-4 w-4 text-blue-500" /><AlertDescription className="text-blue-700">{activeDocument("national_id_front", "national_id")?.status === "approved" ? "Document approved." : "Document under review. You cannot upload another copy until it is reviewed."}</AlertDescription></Alert>}
            <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
              <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground mb-4">Front side of your ID</p>
              <input type="file" accept="image/*"
                onChange={(e) => handleFileUpload(e, "national_id", "national_id_front")}
                disabled={!!uploading || !!activeDocument("national_id_front", "national_id")}
                className="hidden" id="national-id-front-input" />
              <Button asChild variant="outline" disabled={!!uploading || !!activeDocument("national_id_front", "national_id")}>
                <label htmlFor="national-id-front-input" className="cursor-pointer">
                  {uploading === "national_id" ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" />Uploading...</> : activeDocument("national_id_front", "national_id") ? "Under Review" : "Upload Front"}
                </label>
              </Button>
            </div>
          </Card>

          {/* National ID — Back */}
          <Card className={`p-6 border-2 transition-colors ${getStatusColor(verification?.nationalIdStatus)}`}>
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  {getStatusIcon(verification?.nationalIdStatus)}
                  National ID — Back Side
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Upload the back side of your National ID (not required for Passport)
                </p>
              </div>
              <span className="text-xs font-medium px-3 py-1 rounded-full bg-background text-foreground">
                {verification?.nationalIdStatus || "pending"}
              </span>
            </div>

            {activeDocument("national_id_back", "government_id") && <Alert className="mb-4 bg-blue-50 border-blue-200"><Clock className="h-4 w-4 text-blue-500" /><AlertDescription className="text-blue-700">{activeDocument("national_id_back", "government_id")?.status === "approved" ? "Document approved." : "Document under review. You cannot upload another copy until it is reviewed."}</AlertDescription></Alert>}
            <div className="border-2 border-dashed border-border rounded-lg p-6 text-center">
              <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground mb-4">Back side of your ID</p>
              <input type="file" accept="image/*"
                onChange={(e) => handleFileUpload(e, "government_id", "national_id_back")}
                disabled={!!uploading || !!activeDocument("national_id_back", "government_id")}
                className="hidden" id="national-id-back-input" />
              <Button asChild variant="outline" disabled={!!uploading || !!activeDocument("national_id_back", "government_id")}>
                <label htmlFor="national-id-back-input" className="cursor-pointer">
                  {uploading === "government_id" ? <><Loader2 className="mr-2 w-4 h-4 animate-spin" />Uploading...</> : activeDocument("national_id_back", "government_id") ? "Under Review" : "Upload Back"}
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

            {activeDocument("selfie", "selfie") && <Alert className="mb-4 bg-blue-50 border-blue-200"><Clock className="h-4 w-4 text-blue-500" /><AlertDescription className="text-blue-700">{activeDocument("selfie", "selfie")?.status === "approved" ? "Selfie approved." : "Selfie under review. You cannot upload another copy until it is reviewed."}</AlertDescription></Alert>}
            <div className="border-2 border-dashed border-border rounded-lg p-8 text-center">
              <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground mb-4">
                Drag and drop or click to upload
              </p>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileUpload(e, "selfie", "selfie")}
                disabled={!!uploading || !!activeDocument("selfie", "selfie")}
                className="hidden"
                id="selfie-input"
              />
              <Button
                asChild
                variant="outline"
                disabled={!!uploading || !!activeDocument("selfie", "selfie")}
              >
                <label htmlFor="selfie-input" className="cursor-pointer">
                  {uploading === "selfie" ? (
                    <><Loader2 className="mr-2 w-4 h-4 animate-spin" />Uploading...</>
                  ) : (
                    activeDocument("selfie", "selfie") ? "Under Review" : "Choose File"
                  )}
                </label>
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
                Your profile is under review. This might take up to 72 hours.
              </AlertDescription>
            </Alert>
          </Card>
        </div>

        <div className="mt-8 flex gap-4">
          <Button variant="outline" className="flex-1">
            Save as Draft
          </Button>
          <Button className="flex-1" disabled={completedSteps < 3}>
            Submit for Review
          </Button>
        </div>
      </div>
    </div>
  );
}
