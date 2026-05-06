import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CheckCircle, XCircle, Clock, Users, FileText, BarChart3,
  LogOut, Shield, Eye, TrendingUp
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useState } from "react";

export default function AdminDashboard() {
  const { user, logout } = useAuth({ redirectOnUnauthenticated: true });
  const [rejectionReasons, setRejectionReasons] = useState<Record<number, string>>({});
  const [showRejectInput, setShowRejectInput] = useState<Record<number, boolean>>({});

  const getPendingVerificationsQuery = trpc.admin.getPendingVerifications.useQuery();
  const getUsersQuery = trpc.admin.getUsers.useQuery();
  const getSessionsQuery = trpc.admin.getSessions.useQuery();

  const approveDocumentMutation = trpc.verification.approveDocument.useMutation();
  const rejectDocumentMutation = trpc.verification.rejectDocument.useMutation();
  const approveTutorMutation = trpc.verification.approveTutor.useMutation();
  const rejectTutorMutation = trpc.verification.rejectTutor.useMutation();
  const approveLearnerMutation = trpc.verification.approveLearner.useMutation();

  const pendingVerifications = (getPendingVerificationsQuery.data as any[]) || [];
  const users = (getUsersQuery.data as any[]) || [];
  const sessions = (getSessionsQuery.data as any[]) || [];

  const tutors = users.filter((u: any) => u.userType === "tutor");
  const learners = users.filter((u: any) => u.userType === "learner");

  const handleApproveDoc = async (docId: number) => {
    await approveDocumentMutation.mutateAsync({ documentId: docId });
    getPendingVerificationsQuery.refetch();
  };

  const handleRejectDoc = async (docId: number) => {
    const reason = rejectionReasons[docId] || "Document not acceptable";
    await rejectDocumentMutation.mutateAsync({ documentId: docId, reason });
    getPendingVerificationsQuery.refetch();
    setShowRejectInput((prev) => ({ ...prev, [docId]: false }));
  };

  const handleApproveTutor = async (userId: number) => {
    await approveTutorMutation.mutateAsync({ userId });
    getUsersQuery.refetch();
  };

  const handleRejectTutor = async (userId: number) => {
    const reason = rejectionReasons[userId] || "Verification requirements not met";
    await rejectTutorMutation.mutateAsync({ userId, reason });
    getUsersQuery.refetch();
  };

  const handleApproveLearner = async (userId: number) => {
    await approveLearnerMutation.mutateAsync({ userId });
    getUsersQuery.refetch();
  };

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#0a0f1e" }}>
        <div className="rounded-2xl p-8 text-center" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <Shield className="w-12 h-12 mx-auto mb-4" style={{ color: "#ef4444" }} />
          <p className="text-white font-semibold">Admin Access Required</p>
          <p className="text-white/40 text-sm mt-2">You don't have permission to view this page</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(135deg, #06080f 0%, #0d1117 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      <nav className="border-b border-white/10 px-6 py-4 flex items-center justify-between sticky top-0 z-40 backdrop-blur-xl" style={{ background: "rgba(6,8,15,0.9)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold" style={{ background: "linear-gradient(135deg, #8b5cf6, #6d28d9)" }}>A</div>
          <div>
            <p className="text-white text-sm font-semibold leading-none">Admin Panel</p>
            <p className="text-white/40 text-xs mt-0.5">SwaliMarket</p>
          </div>
        </div>
        <button onClick={logout} className="text-white/40 hover:text-white/70 transition-colors"><LogOut className="w-4 h-4" /></button>
      </nav>

      <div className="container max-w-7xl py-8 px-4">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          {[
            { label: "Pending Reviews", value: pendingVerifications.length, color: "#f59e0b", icon: Clock },
            { label: "Total Users", value: users.length, color: "#3b82f6", icon: Users },
            { label: "Tutors", value: tutors.length, color: "#8b5cf6", icon: Shield },
            { label: "Learners", value: learners.length, color: "#22c55e", icon: BarChart3 },
            { label: "Sessions", value: sessions.length, color: "#ec4899", icon: TrendingUp },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-white/40 text-xs">{stat.label}</p>
                <stat.icon className="w-4 h-4" style={{ color: stat.color }} />
              </div>
              <p className="text-white text-2xl font-bold">{stat.value}</p>
            </div>
          ))}
        </div>

        <Tabs defaultValue="verifications" className="space-y-6">
          <TabsList className="p-1 rounded-xl" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.09)" }}>
            {[
              { value: "verifications", label: `Verifications (${pendingVerifications.length})` },
              { value: "users", label: `Users (${users.length})` },
              { value: "sessions", label: `Sessions (${sessions.length})` },
            ].map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="text-xs font-medium rounded-lg data-[state=active]:text-white" style={{ color: "rgba(255,255,255,0.4)" }}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="verifications">
            {pendingVerifications.length === 0 ? (
              <div className="rounded-2xl p-12 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.08)" }}>
                <CheckCircle className="w-10 h-10 text-white/15 mx-auto mb-3" />
                <p className="text-white/30 text-sm">No pending verifications</p>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingVerifications.map((doc: any) => (
                  <div key={doc.id} className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <FileText className="w-4 h-4 text-white/40" />
                          <p className="text-white font-semibold text-sm">{doc.documentType?.replace(/_/g, " ").toUpperCase()}</p>
                          <Badge className="text-xs" style={{ background: "rgba(234,179,8,0.15)", color: "#eab308", border: "none" }}>Pending</Badge>
                        </div>
                        <p className="text-white/30 text-xs">User ID: {doc.userId} · {new Date(doc.uploadedAt).toLocaleDateString()}</p>
                      </div>
                      <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg" style={{ color: "#60a5fa", border: "1px solid rgba(59,130,246,0.3)" }}>
                        <Eye className="w-3 h-3" /> View
                      </a>
                    </div>
                    {showRejectInput[doc.id] && (
                      <div className="mb-3">
                        <textarea
                          placeholder="Reason for rejection..."
                          value={rejectionReasons[doc.id] || ""}
                          onChange={(e) => setRejectionReasons((prev) => ({ ...prev, [doc.id]: e.target.value }))}
                          rows={2}
                          className="w-full px-3 py-2 rounded-lg text-white text-xs placeholder-white/25 focus:outline-none resize-none"
                          style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.25)" }}
                        />
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleApproveDoc(doc.id)} disabled={approveDocumentMutation.isPending} className="flex-1 text-xs" style={{ background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)" }}>
                        <CheckCircle className="w-3 h-3 mr-1" /> Approve
                      </Button>
                      {showRejectInput[doc.id] ? (
                        <Button size="sm" onClick={() => handleRejectDoc(doc.id)} className="flex-1 text-xs" style={{ background: "rgba(239,68,68,0.15)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)" }}>
                          Confirm Reject
                        </Button>
                      ) : (
                        <Button size="sm" onClick={() => setShowRejectInput((prev) => ({ ...prev, [doc.id]: true }))} className="flex-1 text-xs" style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.1)" }}>
                          <XCircle className="w-3 h-3 mr-1" /> Reject
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="users">
            <div className="space-y-3">
              {users.length === 0 ? (
                <div className="rounded-2xl p-12 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.08)" }}>
                  <Users className="w-10 h-10 text-white/15 mx-auto mb-3" />
                  <p className="text-white/30 text-sm">No users yet</p>
                </div>
              ) : users.map((u: any) => (
                <div key={u.id} className="rounded-2xl p-4 flex items-center justify-between" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-bold" style={{ background: u.userType === "tutor" ? "rgba(34,197,94,0.15)" : "rgba(59,130,246,0.15)", color: u.userType === "tutor" ? "#22c55e" : "#60a5fa" }}>
                      {u.name?.charAt(0) || "?"}
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">{u.name || "Unnamed"}</p>
                      <p className="text-white/30 text-xs">{u.email} · ID {u.id}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className="text-xs" style={{ background: u.userType === "tutor" ? "rgba(34,197,94,0.1)" : "rgba(59,130,246,0.1)", color: u.userType === "tutor" ? "#22c55e" : "#60a5fa", border: "none" }}>
                      {u.userType || "unassigned"}
                    </Badge>
                    {u.userType === "tutor" && (
                      <div className="flex gap-1">
                        <Button size="sm" onClick={() => handleApproveTutor(u.id)} className="text-xs h-7 px-2" style={{ background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "none" }}><CheckCircle className="w-3 h-3" /></Button>
                        <Button size="sm" onClick={() => handleRejectTutor(u.id)} className="text-xs h-7 px-2" style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444", border: "none" }}><XCircle className="w-3 h-3" /></Button>
                      </div>
                    )}
                    {u.userType === "learner" && (
                      <Button size="sm" onClick={() => handleApproveLearner(u.id)} className="text-xs h-7 px-2" style={{ background: "rgba(59,130,246,0.15)", color: "#60a5fa", border: "none" }}><CheckCircle className="w-3 h-3" /></Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="sessions">
            <div className="space-y-3">
              {sessions.length === 0 ? (
                <div className="rounded-2xl p-12 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.08)" }}>
                  <p className="text-white/30 text-sm">No sessions yet</p>
                </div>
              ) : sessions.map((s: any) => (
                <div key={s.id} className="rounded-2xl p-4 flex items-center justify-between" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  <div>
                    <p className="text-white text-sm font-medium">Session #{s.id}</p>
                    <p className="text-white/30 text-xs mt-1">Tutor {s.tutorId} → Learner {s.learnerId} · {s.durationMinutes}min · {new Date(s.startTime).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="text-white text-sm font-bold">KSh {((s.durationMinutes / 60) * 100).toFixed(0)}</p>
                    <Badge className="text-xs" style={{
                      background: { pending: "rgba(234,179,8,0.15)", confirmed: "rgba(59,130,246,0.15)", completed: "rgba(34,197,94,0.15)", cancelled: "rgba(239,68,68,0.15)" }[s.status as string] || "rgba(255,255,255,0.1)",
                      color: { pending: "#eab308", confirmed: "#60a5fa", completed: "#22c55e", cancelled: "#ef4444" }[s.status as string] || "white",
                      border: "none"
                    }}>{s.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
