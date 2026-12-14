import SEO from "@/components/SEO";
import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Star, Loader2, CheckCircle, ArrowLeft } from "lucide-react";
import LearnerNav from "@/components/LearnerNav";

export default function ReviewSession() {
  const { sessionId, tutorId } = useParams<{ sessionId: string; tutorId: string }>();
  const [, navigate] = useLocation();
  const { user } = useAuth({ redirectOnUnauthenticated: true });

  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);

  const createReviewMutation = trpc.reviews.create.useMutation({
    onSuccess: () => setDone(true),
    onError: (e) => alert(e.message),
  });

  const handleSubmit = () => {
    if (!rating) return;
    createReviewMutation.mutate({
      sessionId: parseInt(sessionId || "0"),
      tutorId: parseInt(tutorId || "0"),
      rating,
      comment: comment.trim() || undefined,
    });
  };

  const LABELS = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"];

  if (done) return (
    <div className="min-h-screen flex items-center justify-center p-4"
      style={{ background: "#f8f9fc", fontFamily: "'DM Sans', sans-serif" }}>
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-10 text-center max-w-sm w-full">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "#dcfce7" }}>
          <CheckCircle className="w-8 h-8" style={{ color: "#16a34a" }} />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">Review Submitted!</h2>
        <p className="text-gray-500 text-sm mb-6">Thank you for helping other learners find great tutors.</p>
        <button onClick={() => navigate("/learner/dashboard")}
          className="px-6 py-2.5 rounded-xl font-semibold text-sm text-white w-full"
          style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)" }}>
          Back to Dashboard
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen" style={{ background: "#f8f9fc", fontFamily: "'DM Sans', sans-serif" }}>
      <SEO noindex />
      <LearnerNav />
      <div className="flex items-center justify-center p-4 min-h-[calc(100vh-56px)]">
      <div className="w-full max-w-md">
        <button onClick={() => navigate("/learner/dashboard")}
          className="flex items-center gap-2 text-sm text-gray-400 hover:text-gray-600 mb-6 transition">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </button>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Rate your session</h1>
          <p className="text-gray-400 text-sm mb-8">
            Session #{sessionId} · How was your experience with this tutor?
          </p>

          {/* Star Rating */}
          <div className="text-center mb-6">
            <div className="flex items-center justify-center gap-2 mb-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star}
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHover(star)}
                  onMouseLeave={() => setHover(0)}
                  className="transition-transform hover:scale-110">
                  <Star
                    className="w-10 h-10"
                    fill={(hover || rating) >= star ? "#f59e0b" : "transparent"}
                    style={{ color: "#f59e0b" }}
                  />
                </button>
              ))}
            </div>
            {(hover || rating) > 0 && (
              <p className="text-amber-500 font-semibold text-sm">{LABELS[hover || rating]}</p>
            )}
          </div>

          {/* Comment */}
          <div className="mb-6">
            <label className="text-xs font-semibold text-gray-600 block mb-2">
              Tell others about this tutor <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="What did you like? Was the tutor patient, clear, knowledgeable?"
              rows={4}
              className="w-full px-4 py-3 rounded-xl text-sm border border-gray-200 bg-gray-50 text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition resize-none"
            />
          </div>

          <button onClick={handleSubmit}
            disabled={!rating || createReviewMutation.isPending}
            className="w-full py-3 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2 transition hover:opacity-90"
            style={{
              background: rating ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "#e5e7eb",
              color: rating ? "white" : "#9ca3af",
            }}>
            {createReviewMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Submit Review
          </button>
        </div>
      </div>
      </div>
    </div>
  );
}
