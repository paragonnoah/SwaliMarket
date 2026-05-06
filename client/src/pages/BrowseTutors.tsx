import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Star, Search, MapPin, Clock } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useState } from "react";
import { useLocation } from "wouter";

export default function BrowseTutors() {
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTutor, setSelectedTutor] = useState<number | null>(null);

  const getVerifiedTutorsQuery = trpc.tutors.getVerified.useQuery();
  const tutors = getVerifiedTutorsQuery.data || [];

  const filteredTutors = tutors.filter((tutor: any) =>
    tutor.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tutor.bio?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleBookSession = (tutorId: number) => {
    navigate(`/book-session/${tutorId}`);
  };

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container max-w-6xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Find Your Swahili Tutor
          </h1>
          <p className="text-muted-foreground">
            Browse verified Kenyan tutors and book your first lesson
          </p>
        </div>

        {/* Search */}
        <Card className="p-4 mb-8">
          <div className="flex gap-2">
            <Search className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-2.5" />
            <Input
              placeholder="Search by name, experience, or interests..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1"
            />
          </div>
        </Card>

        {/* Filters */}
        <div className="flex gap-2 mb-8 flex-wrap">
          <Badge variant="outline" className="cursor-pointer">
            All Tutors
          </Badge>
          <Badge variant="outline" className="cursor-pointer">
            Beginner Friendly
          </Badge>
          <Badge variant="outline" className="cursor-pointer">
            Advanced
          </Badge>
          <Badge variant="outline" className="cursor-pointer">
            Available Now
          </Badge>
        </div>

        {/* Tutors Grid */}
        {filteredTutors && filteredTutors.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredTutors.map((tutor: any) => (
              <Card key={tutor.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                {/* Tutor Header */}
                <div className="p-6 pb-4">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-start gap-4 flex-1">
                      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-2xl font-bold text-primary">
                          {tutor.name?.charAt(0).toUpperCase() || "T"}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-lg font-semibold text-foreground truncate">
                          {tutor.name}
                        </h3>
                        <div className="flex items-center gap-1 mt-1">
                          <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                          <span className="text-xs text-green-600">Verified</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bio */}
                  <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                    {tutor.bio || "Experienced Swahili tutor"}
                  </p>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-2 mb-4 text-xs">
                    <div className="bg-background rounded p-2">
                      <p className="text-muted-foreground">Experience</p>
                      <p className="font-semibold text-foreground">
                        {tutor.yearsOfExperience} years
                      </p>
                    </div>
                    <div className="bg-background rounded p-2">
                      <p className="text-muted-foreground">Sessions</p>
                      <p className="font-semibold text-foreground">0</p>
                    </div>
                  </div>

                  {/* Languages */}
                  <div className="flex flex-wrap gap-1 mb-4">
                    {["Swahili", "English"].map((lang) => (
                      <Badge key={lang} variant="secondary" className="text-xs">
                        {lang}
                      </Badge>
                    ))}
                  </div>

                  {/* Rating */}
                  <div className="flex items-center gap-2 mb-4">
                    <div className="flex gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className="w-4 h-4 fill-yellow-400 text-yellow-400"
                        />
                      ))}
                    </div>
                    <span className="text-sm text-muted-foreground">(0 reviews)</span>
                  </div>

                  {/* Availability */}
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
                    <Clock className="w-4 h-4" />
                    <span>Available 9 AM - 5 PM</span>
                  </div>

                  {/* Rate */}
                  <div className="bg-blue-50 border border-blue-200 rounded p-3 mb-4">
                    <p className="text-sm text-blue-600">Hourly Rate</p>
                    <p className="text-2xl font-bold text-blue-900">KSh 100/hour</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="px-6 pb-6 border-t border-border pt-4">
                  <Button
                    onClick={() => handleBookSession(tutor.id)}
                    className="w-full"
                  >
                    Book Session
                  </Button>
                  <Button variant="outline" className="w-full mt-2" onClick={() => navigate(`/tutor/${tutor.id}`)}>
                    View Profile
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-12 text-center">
            <p className="text-muted-foreground mb-4">
              {searchQuery ? "No tutors found matching your search" : "Loading tutors..."}
            </p>
            {searchQuery && (
              <Button variant="outline" onClick={() => setSearchQuery("")}>
                Clear Search
              </Button>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
