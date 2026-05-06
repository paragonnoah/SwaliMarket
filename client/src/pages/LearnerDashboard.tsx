import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  BookOpen, Calendar, Clock, Star, Bell, LogOut, Search,
  CreditCard, CheckCircle, AlertCircle, Globe
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";

export default function LearnerDashboard() {
  const { user, logout } = useAuth({ redirectOnUnauthenticated: true });
  const [, navigate] = useLocation();

  const getLearnerSessionsQuery = trpc.sessions.getLearnerSessions.useQuery();
  const getNotificationsQuery = trpc.notifications.getAll.useQuery();
  const getLearnerProfileQuery = trpc.user.getLearnerProfile.useQuery();
  const markNotifMutation = trpc.notifications.markAsRead.useMutation();

  const sessions = (getLearnerSessionsQuery.data as any[]) || [];
  const notifications = (getNotificationsQuery.data as any[]) || [];
  const profile = getLearnerProfileQuery.data?.profile as any;
  const verification = getLearnerProfileQuery.data?.verification as any;

  const upcomingSessions = sessions.filter((s: any) => ["pending", "confirmed"].includes(s.status));
  const pastSessions = sessions.filter((s: any) => ["completed", "cancelled"].includes(s.status));
  const unreadNotifs = notifications.filter((n: any) => !n.isRead);
  const isVerified = verification?.overallStatus === "verified";

  const handleMarkRead = async (notifId: number) => {
    await markNotifMutation.mutateAsync({ notificationId: notifId });
    getNotificationsQuery.refetch();
  };

  const totalSpent = pastSessions
    .filter((s: any) => s.status === "completed")
    .reduce((sum: number, s: any) => sum + (s.durationMinutes / 60) * 100, 0);

  if (!user) return null;

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(135deg, #0a0f1e 0%, #0d1b2a 50%, #0a0f1e 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      {/* Nav */}
      <nav className="border-b border-white/10 px-6 py-4 flex items-center justify-between sticky top-0 z-40 backdrop-blur-xl" style={{ background: "rgba(10,15,30,0.85)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold" style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)" }}>
            {user.name?.charAt(0) || "L"}
          </div>
          <div>
            <p className="text-white text-sm font-semibold leading-none">{user.name}</p>
            <p className="text-white/40 text-xs mt-0.5">Swahili Learner</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {isVerified && (
            <div className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium" style={{ background: "rgba(59,130,246,0.15)", color: "#3b82f6", border: "1px solid rgba(59,130,246,0.3)" }}>
              <CheckCircle className="w-3 h-3" /> Verified
            </div>
          )}
          {unreadNotifs.length > 0 && (
            <div className="relative">
              <Bell className="w-5 h-5 text-white/60" />
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "#3b82f6", color: "white" }}>
                {unreadNotifs.length}
              </span>
            </div>
          )}
          <button onClick={logout} className="flex items-center gap-2 text-white/50 hover:text-white/80 text-sm transition-colors">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </nav>

      <div className="container max-w-5xl py-8 px-4">
        {/* Verification Banner */}
        {!isVerified && (
          <div className="mb-6 rounded-2xl p-5 flex items-center justify-between" style={{ background: "linear-gradient(135deg, rgba(234,179,8,0.12), rgba(234,179,8,0.05))", border: "1px solid rgba(234,179,8,0.25)" }}>
            <div>
              <p className="text-yellow-400 font-semibold text-sm">Verify Your Account</p>
              <p className="text-white/50 text-xs mt-1">Complete verification to book sessions with tutors</p>
            </div>
            <Button size="sm" onClick={() => navigate("/learner/verification")} className="text-xs" style={{ background: "rgba(234,179,8,0.2)", color: "#eab308", border: "1px solid rgba(234,179,8,0.4)" }}>
              Verify Now
            </Button>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Sessions Booked", value: sessions.length, icon: BookOpen, color: "#3b82f6" },
            { label: "Completed", value: pastSessions.filter((s: any) => s.status === "completed").length, icon: CheckCircle, color: "#22c55e" },
            { label: "Upcoming", value: upcomingSessions.length, icon: Calendar, color: "#f59e0b" },
            { label: "Total Spent", value: `KSh ${totalSpent.toFixed(0)}`, icon: CreditCard, color: "#a855f7" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-white/40 text-xs">{stat.label}</p>
                <stat.icon className="w-4 h-4" style={{ color: stat.color }} />
              </div>
              <p className="text-white text-xl font-bold">{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Find Tutor CTA */}
        <div className="mb-6 rounded-2xl p-6 flex items-center justify-between" style={{ background: "linear-gradient(135deg, rgba(59,130,246,0.15), rgba(99,102,241,0.08))", border: "1px solid rgba(59,130,246,0.25)" }}>
          <div className="flex items-center gap-4">
            <Globe className="w-8 h-8" style={{ color: "#60a5fa" }} />
            <div>
              <p className="text-white font-semibold">Find a Swahili Tutor</p>
              <p className="text-white/40 text-sm">Browse verified Kenyan tutors and book your next session</p>
            </div>
          </div>
          <Button onClick={() => navigate("/tutors")} className="text-sm font-semibold" style={{ background: "linear-gradient(135deg, #3b82f6, #1d4ed8)", color: "white", border: "none" }}>
            <Search className="w-4 h-4 mr-2" /> Browse Tutors
          </Button>
        </div>

        <Tabs defaultValue="upcoming" className="space-y-6">
          <TabsList className="p-1 rounded-xl" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
            {[
              { value: "upcoming", label: "Upcoming Sessions" },
              { value: "history", label: "History" },
              { value: "notifications", label: `Notifications${unreadNotifs.length > 0 ? ` (${unreadNotifs.length})` : ""}` },
            ].map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="text-xs font-medium rounded-lg data-[state=active]:text-white data-[state=active]:shadow-none" style={{ color: "rgba(255,255,255,0.4)" }}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* UPCOMING SESSIONS */}
          <TabsContent value="upcoming">
            {upcomingSessions.length === 0 ? (
              <div className="rounded-2xl p-12 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.1)" }}>
                <Calendar className="w-10 h-10 text-white/15 mx-auto mb-3" />
                <p className="text-white/30 text-sm mb-4">No upcoming sessions</p>
                <Button onClick={() => navigate("/tutors")} size="sm" className="text-xs" style={{ background: "rgba(59,130,246,0.2)", color: "#60a5fa", border: "1px solid rgba(59,130,246,0.3)" }}>
                  Book a Session
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {upcomingSessions.map((session: any) => (
                  <div key={session.id} className="rounded-2xl p-5" style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)" }}>
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-white font-semibold">Session #{session.id}</p>
                        <div className="flex items-center gap-4 mt-2 text-white/50 text-sm">
                          <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {new Date(session.startTime).toLocaleString()}</span>
                          <span>{session.durationMinutes} min</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-white font-bold">KSh {((session.durationMinutes / 60) * 100).toFixed(0)}</p>
                        <Badge className="text-xs mt-1" style={{
                          background: session.status === "confirmed" ? "rgba(34,197,94,0.15)" : "rgba(234,179,8,0.15)",
                          color: session.status === "confirmed" ? "#22c55e" : "#eab308",
                          border: "none"
                        }}>
                          {session.status}
                        </Badge>
                      </div>
                    </div>
                    {session.notes && (
                      <p className="text-white/30 text-xs mt-3 pt-3 border-t border-white/5">{session.notes}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* HISTORY */}
          <TabsContent value="history">
            {pastSessions.length === 0 ? (
              <div className="rounded-2xl p-12 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.1)" }}>
                <p className="text-white/30 text-sm">No past sessions</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pastSessions.map((session: any) => (
                  <div key={session.id} className="rounded-2xl p-4 flex items-center justify-between" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                    <div>
                      <p className="text-white/70 text-sm font-medium">Session #{session.id}</p>
                      <p className="text-white/30 text-xs mt-1">{new Date(session.startTime).toLocaleDateString()} · {session.durationMinutes} min</p>
                    </div>
                    <div className="text-right">
                      <p className="text-white/70 text-sm font-bold">KSh {((session.durationMinutes / 60) * 100).toFixed(0)}</p>
                      <Badge className="text-xs mt-1" style={{
                        background: session.status === "completed" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
                        color: session.status === "completed" ? "#22c55e" : "#ef4444",
                        border: "none"
                      }}>
                        {session.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* NOTIFICATIONS */}
          <TabsContent value="notifications">
            {notifications.length === 0 ? (
              <div className="rounded-2xl p-12 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.1)" }}>
                <Bell className="w-8 h-8 text-white/20 mx-auto mb-2" />
                <p className="text-white/30 text-sm">No notifications</p>
              </div>
            ) : (
              <div className="space-y-3">
                {notifications.map((notif: any) => (
                  <div
                    key={notif.id}
                    onClick={() => !notif.isRead && handleMarkRead(notif.id)}
                    className="rounded-2xl p-5 cursor-pointer transition-all"
                    style={{
                      background: notif.isRead ? "rgba(255,255,255,0.03)" : "rgba(59,130,246,0.08)",
                      border: `1px solid ${notif.isRead ? "rgba(255,255,255,0.06)" : "rgba(59,130,246,0.25)"}`,
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-white font-medium text-sm">{notif.title}</p>
                        <p className="text-white/40 text-xs mt-1">{notif.message}</p>
                        <p className="text-white/20 text-xs mt-2">{new Date(notif.createdAt).toLocaleString()}</p>
                      </div>
                      {!notif.isRead && <div className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0" style={{ background: "#3b82f6" }} />}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
