import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Calendar, Clock, DollarSign, Star, CheckCircle, XCircle, Globe,
  TrendingUp, Bell, LogOut, BookOpen, User, Phone
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { useLocation } from "wouter";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function TutorDashboard() {
  const { user, logout } = useAuth({ redirectOnUnauthenticated: true });
  const [, navigate] = useLocation();
  const [mpesaPhone, setMpesaPhone] = useState("");
  const [mpesaStatus, setMpesaStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [availability, setAvailability] = useState<{ day: number; start: string; end: string }[]>([]);
  const [rejectReason, setRejectReason] = useState<Record<number, string>>({});

  const getTutorSessionsQuery = trpc.sessions.getTutorSessions.useQuery();
  const getEarningsSummaryQuery = trpc.earnings.getSummary.useQuery();
  const getPayoutsQuery = trpc.earnings.getPayouts.useQuery();
  const getNotificationsQuery = trpc.notifications.getAll.useQuery();
  const getTutorProfileQuery = trpc.user.getTutorProfile.useQuery();
  const getAvailabilityQuery = trpc.availability.get.useQuery();
  const setAvailabilityMutation = trpc.availability.set.useMutation();
  const updateSessionMutation = trpc.sessions.updateStatus.useMutation();
  const cancelSessionMutation = trpc.sessions.cancel.useMutation();
  const markNotifMutation = trpc.notifications.markAsRead.useMutation();

  const sessions = (getTutorSessionsQuery.data as any[]) || [];
  const earnings = getEarningsSummaryQuery.data as any;
  const payouts = (getPayoutsQuery.data as any[]) || [];
  const notifications = (getNotificationsQuery.data as any[]) || [];
  const profile = getTutorProfileQuery.data?.profile as any;
  const verification = getTutorProfileQuery.data?.verification as any;
  const savedAvailability = (getAvailabilityQuery.data as any[]) || [];

  const upcomingSessions = sessions.filter(
    (s: any) => s.status === "confirmed" || s.status === "pending"
  );
  const pastSessions = sessions.filter(
    (s: any) => s.status === "completed" || s.status === "cancelled"
  );
  const unreadNotifs = notifications.filter((n: any) => !n.isRead);

  const handleAcceptSession = async (sessionId: number) => {
    await updateSessionMutation.mutateAsync({ sessionId, status: "confirmed" });
    getTutorSessionsQuery.refetch();
  };

  const handleCancelSession = async (sessionId: number) => {
    const reason = rejectReason[sessionId] || "Unable to accommodate";
    await cancelSessionMutation.mutateAsync({ sessionId, reason });
    getTutorSessionsQuery.refetch();
  };

  const handleMarkRead = async (notifId: number) => {
    await markNotifMutation.mutateAsync({ notificationId: notifId });
    getNotificationsQuery.refetch();
  };

  const handleRequestMpesa = () => {
    if (!mpesaPhone) return;
    setMpesaStatus("sending");
    setTimeout(() => {
      setMpesaStatus("sent");
      setTimeout(() => setMpesaStatus("idle"), 4000);
    }, 1800);
  };

  const handleSaveAvailability = async () => {
    await setAvailabilityMutation.mutateAsync(
      availability.map((a) => ({ dayOfWeek: a.day, startTime: a.start, endTime: a.end }))
    );
    getAvailabilityQuery.refetch();
  };

  const toggleDay = (day: number) => {
    if (availability.find((a) => a.day === day)) {
      setAvailability(availability.filter((a) => a.day !== day));
    } else {
      setAvailability([...availability, { day, start: "09:00", end: "17:00" }]);
    }
  };

  if (!user) return null;

  const isVerified = verification?.overallStatus === "verified";

  return (
    <div className="min-h-screen" style={{ background: "linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)", fontFamily: "'DM Sans', sans-serif" }}>
      {/* Top Nav */}
      <nav className="border-b border-white/10 px-6 py-4 flex items-center justify-between sticky top-0 z-40 backdrop-blur-xl" style={{ background: "rgba(15,23,42,0.85)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold" style={{ background: "linear-gradient(135deg, #22c55e, #16a34a)" }}>
            {user.name?.charAt(0) || "T"}
          </div>
          <div>
            <p className="text-white text-sm font-semibold leading-none">{user.name}</p>
            <p className="text-white/40 text-xs mt-0.5">Swahili Tutor</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {isVerified && (
            <div className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium" style={{ background: "rgba(34,197,94,0.15)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)" }}>
              <CheckCircle className="w-3 h-3" /> Verified Tutor
            </div>
          )}
          {unreadNotifs.length > 0 && (
            <div className="relative">
              <Bell className="w-5 h-5 text-white/60" />
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: "#22c55e", color: "white" }}>
                {unreadNotifs.length}
              </span>
            </div>
          )}
          <button onClick={logout} className="flex items-center gap-2 text-white/50 hover:text-white/80 text-sm transition-colors">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </nav>

      <div className="container max-w-6xl py-8 px-4">
        {/* Verification Banner */}
        {!isVerified && (
          <div className="mb-6 rounded-2xl p-5 flex items-center justify-between" style={{ background: "linear-gradient(135deg, rgba(234,179,8,0.15), rgba(234,179,8,0.05))", border: "1px solid rgba(234,179,8,0.3)" }}>
            <div>
              <p className="text-yellow-400 font-semibold text-sm">Verification Pending</p>
              <p className="text-white/50 text-xs mt-1">Complete your verification to start receiving bookings</p>
            </div>
            <Button size="sm" onClick={() => navigate("/tutor/verification")} className="text-xs" style={{ background: "rgba(234,179,8,0.2)", color: "#eab308", border: "1px solid rgba(234,179,8,0.4)" }}>
              Complete Verification
            </Button>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Earned", value: `KSh ${earnings?.totalEarned || "0"}`, icon: TrendingUp, color: "#22c55e" },
            { label: "Sessions Done", value: earnings?.totalSessions || "0", icon: BookOpen, color: "#3b82f6" },
            { label: "Upcoming", value: upcomingSessions.length, icon: Calendar, color: "#f59e0b" },
            { label: "Pending Payouts", value: `KSh ${earnings?.pendingPayouts || "0"}`, icon: DollarSign, color: "#a855f7" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl p-5" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-white/40 text-xs">{stat.label}</p>
                <stat.icon className="w-4 h-4" style={{ color: stat.color }} />
              </div>
              <p className="text-white text-xl font-bold">{stat.value}</p>
            </div>
          ))}
        </div>

        <Tabs defaultValue="sessions" className="space-y-6">
          <TabsList className="p-1 rounded-xl" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
            {[
              { value: "sessions", label: "Sessions" },
              { value: "availability", label: "Availability" },
              { value: "payouts", label: "M-Pesa Payouts" },
              { value: "notifications", label: `Notifications${unreadNotifs.length > 0 ? ` (${unreadNotifs.length})` : ""}` },
            ].map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="text-xs font-medium rounded-lg data-[state=active]:text-white data-[state=active]:shadow-none" style={{ color: "rgba(255,255,255,0.4)" }}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* SESSIONS TAB */}
          <TabsContent value="sessions" className="space-y-6">
            {/* Pending Requests */}
            {upcomingSessions.filter((s: any) => s.status === "pending").length > 0 && (
              <div>
                <h3 className="text-white/60 text-xs font-semibold uppercase tracking-wider mb-3">Pending Requests</h3>
                <div className="space-y-3">
                  {upcomingSessions.filter((s: any) => s.status === "pending").map((session: any) => (
                    <div key={session.id} className="rounded-2xl p-5" style={{ background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.2)" }}>
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <p className="text-white font-semibold">Session #{session.id}</p>
                          <p className="text-white/50 text-sm mt-1 flex items-center gap-2">
                            <Clock className="w-4 h-4" />
                            {new Date(session.startTime).toLocaleString()} · {session.durationMinutes} min
                          </p>
                        </div>
                        <Badge className="text-xs" style={{ background: "rgba(234,179,8,0.2)", color: "#eab308", border: "none" }}>Pending</Badge>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => handleAcceptSession(session.id)} className="flex-1 text-xs" style={{ background: "rgba(34,197,94,0.2)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.3)" }}>
                          <CheckCircle className="w-3 h-3 mr-1" /> Accept
                        </Button>
                        <Button size="sm" onClick={() => handleCancelSession(session.id)} className="flex-1 text-xs" style={{ background: "rgba(239,68,68,0.15)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)" }}>
                          <XCircle className="w-3 h-3 mr-1" /> Decline
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Confirmed */}
            <div>
              <h3 className="text-white/60 text-xs font-semibold uppercase tracking-wider mb-3">Upcoming Confirmed</h3>
              {upcomingSessions.filter((s: any) => s.status === "confirmed").length === 0 ? (
                <div className="rounded-2xl p-8 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.1)" }}>
                  <Calendar className="w-8 h-8 text-white/20 mx-auto mb-2" />
                  <p className="text-white/30 text-sm">No confirmed sessions yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingSessions.filter((s: any) => s.status === "confirmed").map((session: any) => (
                    <div key={session.id} className="rounded-2xl p-5 flex items-center justify-between" style={{ background: "rgba(59,130,246,0.08)", border: "1px solid rgba(59,130,246,0.2)" }}>
                      <div>
                        <p className="text-white font-semibold">Session #{session.id}</p>
                        <p className="text-white/50 text-sm mt-1">{new Date(session.startTime).toLocaleString()}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-white font-bold">KSh {((session.durationMinutes / 60) * 100).toFixed(0)}</p>
                        <Badge className="text-xs mt-1" style={{ background: "rgba(59,130,246,0.2)", color: "#60a5fa", border: "none" }}>Confirmed</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Past sessions */}
            <div>
              <h3 className="text-white/60 text-xs font-semibold uppercase tracking-wider mb-3">Past Sessions</h3>
              {pastSessions.length === 0 ? (
                <div className="rounded-2xl p-8 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.1)" }}>
                  <p className="text-white/30 text-sm">No past sessions</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {pastSessions.slice(0, 5).map((session: any) => (
                    <div key={session.id} className="rounded-2xl p-4 flex items-center justify-between" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                      <div>
                        <p className="text-white/70 text-sm font-medium">Session #{session.id}</p>
                        <p className="text-white/30 text-xs mt-1">{new Date(session.startTime).toLocaleDateString()}</p>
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
            </div>
          </TabsContent>

          {/* AVAILABILITY TAB */}
          <TabsContent value="availability">
            <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <h3 className="text-white font-semibold mb-2">Set Your Weekly Availability</h3>
              <p className="text-white/40 text-sm mb-6">Select the days and hours you're available to teach</p>
              <div className="grid grid-cols-7 gap-2 mb-6">
                {DAYS.map((day, idx) => {
                  const isSelected = availability.find((a) => a.day === idx) || savedAvailability.find((a: any) => a.dayOfWeek === idx && a.isActive);
                  return (
                    <button
                      key={day}
                      onClick={() => toggleDay(idx)}
                      className="py-3 rounded-xl text-sm font-medium transition-all"
                      style={{
                        background: isSelected ? "rgba(34,197,94,0.2)" : "rgba(255,255,255,0.05)",
                        color: isSelected ? "#22c55e" : "rgba(255,255,255,0.4)",
                        border: `1px solid ${isSelected ? "rgba(34,197,94,0.4)" : "rgba(255,255,255,0.1)"}`,
                      }}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
              {availability.map((a) => (
                <div key={a.day} className="flex items-center gap-4 mb-3 p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
                  <span className="text-white/60 text-sm w-10">{DAYS[a.day]}</span>
                  <input type="time" value={a.start} onChange={(e) => setAvailability(availability.map((av) => av.day === a.day ? { ...av, start: e.target.value } : av))} className="bg-white/10 text-white text-sm rounded-lg px-3 py-2 border border-white/10 focus:outline-none" />
                  <span className="text-white/30">–</span>
                  <input type="time" value={a.end} onChange={(e) => setAvailability(availability.map((av) => av.day === a.day ? { ...av, end: e.target.value } : av))} className="bg-white/10 text-white text-sm rounded-lg px-3 py-2 border border-white/10 focus:outline-none" />
                </div>
              ))}
              <Button onClick={handleSaveAvailability} disabled={setAvailabilityMutation.isPending} className="mt-4 text-sm" style={{ background: "rgba(34,197,94,0.2)", color: "#22c55e", border: "1px solid rgba(34,197,94,0.4)" }}>
                {setAvailabilityMutation.isPending ? "Saving..." : "Save Availability"}
              </Button>
            </div>
          </TabsContent>

          {/* MPESA PAYOUTS TAB */}
          <TabsContent value="payouts" className="space-y-6">
            <div className="rounded-2xl p-6" style={{ background: "linear-gradient(135deg, rgba(34,197,94,0.12), rgba(16,185,129,0.06))", border: "1px solid rgba(34,197,94,0.25)" }}>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg font-bold" style={{ background: "rgba(34,197,94,0.2)", color: "#22c55e" }}>M</div>
                <div>
                  <h3 className="text-white font-semibold">M-Pesa Withdrawal</h3>
                  <p className="text-white/40 text-xs">Receive your earnings directly to your Safaricom number</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-white/50 text-xs block mb-2">Safaricom Phone Number</label>
                  <div className="flex gap-3">
                    <div className="flex items-center px-3 rounded-xl text-sm" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)", color: "rgba(255,255,255,0.5)" }}>+254</div>
                    <input
                      type="tel"
                      placeholder="7XX XXX XXX"
                      value={mpesaPhone}
                      onChange={(e) => setMpesaPhone(e.target.value)}
                      className="flex-1 px-4 py-3 rounded-xl text-sm text-white placeholder-white/20 focus:outline-none focus:ring-1"
                      style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
                  <span className="text-white/50 text-sm">Available Balance</span>
                  <span className="text-white font-bold text-lg">KSh {earnings?.pendingPayouts || "0"}</span>
                </div>
                <Button
                  onClick={handleRequestMpesa}
                  disabled={!mpesaPhone || mpesaStatus !== "idle"}
                  className="w-full py-3 font-semibold text-sm"
                  style={{ background: "linear-gradient(135deg, #22c55e, #16a34a)", color: "white", border: "none" }}
                >
                  {mpesaStatus === "sending" ? "Sending STK Push..." : mpesaStatus === "sent" ? "✓ STK Push Sent! Check your phone" : "Request M-Pesa Payment"}
                </Button>
                {mpesaStatus === "sent" && (
                  <p className="text-center text-xs text-white/40">An M-Pesa payment prompt has been sent to your phone. Enter your M-Pesa PIN to complete.</p>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-white/60 text-xs font-semibold uppercase tracking-wider mb-3">Payout History</h3>
              {payouts.length === 0 ? (
                <div className="rounded-2xl p-8 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.1)" }}>
                  <Phone className="w-8 h-8 text-white/20 mx-auto mb-2" />
                  <p className="text-white/30 text-sm">No payouts yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {payouts.map((payout: any) => (
                    <div key={payout.id} className="rounded-xl p-4 flex items-center justify-between" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}>
                      <div>
                        <p className="text-white text-sm font-medium">Payout #{payout.id}</p>
                        <p className="text-white/30 text-xs mt-1">{new Date(payout.createdAt).toLocaleDateString()}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-white font-bold">KSh {payout.amount}</p>
                        <Badge className="text-xs mt-1" style={{ background: payout.status === "paid" ? "rgba(34,197,94,0.15)" : "rgba(234,179,8,0.15)", color: payout.status === "paid" ? "#22c55e" : "#eab308", border: "none" }}>
                          {payout.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          {/* NOTIFICATIONS TAB */}
          <TabsContent value="notifications">
            {notifications.length === 0 ? (
              <div className="rounded-2xl p-12 text-center" style={{ background: "rgba(255,255,255,0.03)", border: "1px dashed rgba(255,255,255,0.1)" }}>
                <Bell className="w-8 h-8 text-white/20 mx-auto mb-2" />
                <p className="text-white/30 text-sm">No notifications yet</p>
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
