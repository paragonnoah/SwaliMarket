import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle, Globe, Users, BookOpen, Award } from "lucide-react";
import { getLoginUrl } from "@/const";
import { useLocation } from "wouter";

export default function Home() {
  const { user, isAuthenticated, loading } = useAuth();
  const [, navigate] = useLocation();

  // If user is authenticated, redirect to dashboard
  if (isAuthenticated && user?.userType) {
    if (user.userType === "tutor") {
      navigate("/tutor/dashboard");
    } else {
      navigate("/learner/dashboard");
    }
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b border-border">
        <div className="container flex items-center justify-between h-16">
          <div className="flex items-center gap-2">
            <Globe className="w-6 h-6 text-primary" />
            <span className="text-xl font-bold text-foreground">SwahiliConnect</span>
          </div>
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <Button onClick={() => navigate(user?.userType === "tutor" ? "/tutor/dashboard" : "/learner/dashboard")}>Dashboard</Button>
            ) : (
              <Button asChild>
                <a href={getLoginUrl()}>Sign In</a>
              </Button>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="container py-20 md:py-32">
        <div className="max-w-3xl mx-auto text-center space-y-8">
          <div className="space-y-4">
            <h1 className="text-5xl md:text-6xl font-bold text-foreground leading-tight">
              Learn Swahili from Native Speakers
            </h1>
            <p className="text-xl text-muted-foreground">
              Connect with verified Kenyan tutors for personalized 1-on-1 Swahili lessons. Earn while you teach. Learn at your pace.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
            <Button size="lg" asChild className="h-12 px-8 text-base">
              <a href={getLoginUrl()}>
                Get Started
                <ArrowRight className="ml-2 w-5 h-5" />
              </a>
            </Button>
            <Button size="lg" variant="outline" asChild className="h-12 px-8 text-base">
              <a href="#how-it-works">Learn More</a>
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 pt-12 text-center">
            <div>
              <div className="text-3xl font-bold text-primary">KSh 100/hr</div>
              <p className="text-sm text-muted-foreground">Fixed Tutor Rate</p>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary">100%</div>
              <p className="text-sm text-muted-foreground">Verified Tutors</p>
            </div>
            <div>
              <div className="text-3xl font-bold text-primary">24/7</div>
              <p className="text-sm text-muted-foreground">Flexible Scheduling</p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-card py-20 md:py-32">
        <div className="container">
          <div className="text-center space-y-4 mb-16">
            <h2 className="text-4xl font-bold text-foreground">How It Works</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Simple, transparent, and designed for success
            </p>
          </div>

          {/* For Learners */}
          <div className="mb-16">
            <h3 className="text-2xl font-bold text-foreground mb-8 flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-primary" />
              For Learners
            </h3>
            <div className="grid md:grid-cols-4 gap-6">
              {[
                {
                  step: 1,
                  title: "Sign Up",
                  description: "Create your account and verify your identity",
                },
                {
                  step: 2,
                  title: "Browse Tutors",
                  description: "Explore verified Kenyan tutors with detailed profiles",
                },
                {
                  step: 3,
                  title: "Book Session",
                  description: "Choose your preferred time slot and book a lesson",
                },
                {
                  step: 4,
                  title: "Learn & Pay",
                  description: "Attend your session and pay KSh 100/hr securely",
                },
              ].map((item) => (
                <div key={item.step} className="bg-background rounded-lg p-6 border border-border">
                  <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold mb-4">
                    {item.step}
                  </div>
                  <h4 className="font-semibold text-foreground mb-2">{item.title}</h4>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* For Tutors */}
          <div>
            <h3 className="text-2xl font-bold text-foreground mb-8 flex items-center gap-2">
              <Award className="w-6 h-6 text-primary" />
              For Tutors
            </h3>
            <div className="grid md:grid-cols-4 gap-6">
              {[
                {
                  step: 1,
                  title: "Verify Profile",
                  description: "Complete identity verification and upload credentials",
                },
                {
                  step: 2,
                  title: "Set Availability",
                  description: "Define your teaching schedule and time zones",
                },
                {
                  step: 3,
                  title: "Accept Bookings",
                  description: "Receive and confirm session requests from learners",
                },
                {
                  step: 4,
                  title: "Earn & Grow",
                  description: "Earn KSh 100/hr per session with automatic payouts",
                },
              ].map((item) => (
                <div key={item.step} className="bg-background rounded-lg p-6 border border-border">
                  <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold mb-4">
                    {item.step}
                  </div>
                  <h4 className="font-semibold text-foreground mb-2">{item.title}</h4>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container py-20 md:py-32">
        <div className="text-center space-y-4 mb-16">
          <h2 className="text-4xl font-bold text-foreground">Why Choose SwahiliConnect</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            A platform built for quality, security, and success
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              icon: CheckCircle,
              title: "Verified Tutors",
              description: "All tutors undergo rigorous verification including identity checks and background verification",
            },
            {
              icon: Globe,
              title: "Global Reach",
              description: "Connect with learners and tutors from around the world, anytime, anywhere",
            },
            {
              icon: Award,
              title: "Transparent Pricing",
              description: "Fixed KSh 100/hour rate with no hidden fees. Know exactly what you're paying or earning",
            },
            {
              icon: Users,
              title: "Expert Support",
              description: "24/7 customer support to help you with any questions or issues",
            },
            {
              icon: BookOpen,
              title: "Quality Learning",
              description: "Personalized 1-on-1 sessions tailored to your learning pace and goals",
            },
            {
              icon: Award,
              title: "Secure Payments",
              description: "Secure M-Pesa & mobile money integration for safe transactions",
            },
          ].map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <div key={idx} className="space-y-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Icon className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold text-foreground">{feature.title}</h3>
                <p className="text-muted-foreground">{feature.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-primary text-primary-foreground py-20 md:py-32">
        <div className="container text-center space-y-8">
          <div className="space-y-4">
            <h2 className="text-4xl md:text-5xl font-bold">Ready to Get Started?</h2>
            <p className="text-lg opacity-90 max-w-2xl mx-auto">
              Join thousands of learners and tutors already using SwahiliConnect
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button size="lg" variant="secondary" asChild className="h-12 px-8 text-base">
              <a href={getLoginUrl()}>
                Sign Up as Learner
                <ArrowRight className="ml-2 w-5 h-5" />
              </a>
            </Button>
            <Button size="lg" variant="secondary" asChild className="h-12 px-8 text-base">
              <a href={getLoginUrl()}>
                Sign Up as Tutor
                <ArrowRight className="ml-2 w-5 h-5" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-card border-t border-border py-12">
        <div className="container">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <h4 className="font-semibold text-foreground mb-4">SwahiliConnect</h4>
              <p className="text-sm text-muted-foreground">
                Connecting learners with native Swahili tutors worldwide.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-foreground mb-4">For Learners</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition">Browse Tutors</a></li>
                <li><a href="#" className="hover:text-foreground transition">How It Works</a></li>
                <li><a href="#" className="hover:text-foreground transition">Pricing</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-foreground mb-4">For Tutors</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition">Become a Tutor</a></li>
                <li><a href="#" className="hover:text-foreground transition">Earnings</a></li>
                <li><a href="#" className="hover:text-foreground transition">Support</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-foreground mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition">About</a></li>
                <li><a href="#" className="hover:text-foreground transition">Privacy</a></li>
                <li><a href="#" className="hover:text-foreground transition">Terms</a></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-border pt-8 flex flex-col md:flex-row justify-between items-center text-sm text-muted-foreground">
            <p>&copy; 2026 SwahiliConnect. All rights reserved.</p>
            <div className="flex gap-6 mt-4 md:mt-0">
              <a href="#" className="hover:text-foreground transition">Privacy Policy</a>
              <a href="#" className="hover:text-foreground transition">Terms of Service</a>
              <a href="#" className="hover:text-foreground transition">Contact</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
