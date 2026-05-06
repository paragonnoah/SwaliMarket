import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Edit2, Save, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useState } from "react";

export default function TutorProfile() {
  const { user } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<{
    bio: string;
    yearsOfExperience: number;
    languages: string[];
  }>({
    bio: "",
    yearsOfExperience: 0,
    languages: ["Swahili"],
  });

  const getTutorProfileQuery = trpc.user.getTutorProfile.useQuery();
  const updateTutorProfileMutation = trpc.user.updateTutorProfile.useMutation();

  const profile = getTutorProfileQuery.data?.profile;

  const handleSave = async () => {
    try {
      await updateTutorProfileMutation.mutateAsync({
        bio: formData.bio,
        yearsOfExperience: formData.yearsOfExperience,
        languages: JSON.stringify(formData.languages),
      } as any);
      setIsEditing(false);
      await getTutorProfileQuery.refetch();
    } catch (error) {
      console.error("Failed to update profile:", error);
    }
  };

  if (!user || !profile) return null;

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Your Teaching Profile
          </h1>
          <p className="text-muted-foreground">
            Build your profile to attract more learners
          </p>
        </div>

        <Card className="p-8 mb-8">
          <div className="flex items-start justify-between mb-6">
            <div className="flex items-start gap-4">
              <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-3xl font-bold text-primary">
                  {user.name?.charAt(0).toUpperCase() || "T"}
                </span>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-foreground">{user.name}</h2>
                <p className="text-muted-foreground mt-1">Verified Tutor</p>
                <div className="flex items-center gap-2 mt-2">
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span className="text-sm text-green-600">Verification Complete</span>
                </div>
              </div>
            </div>
            <Button
              variant={isEditing ? "destructive" : "outline"}
              onClick={() => setIsEditing(!isEditing)}
            >
              {isEditing ? (
                <>
                  <X className="mr-2 w-4 h-4" />
                  Cancel
                </>
              ) : (
                <>
                  <Edit2 className="mr-2 w-4 h-4" />
                  Edit Profile
                </>
              )}
            </Button>
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <p className="text-sm text-blue-600 mb-1">Hourly Rate</p>
            <p className="text-3xl font-bold text-blue-900">KSh 100/hour</p>
            <p className="text-xs text-blue-600 mt-2">Fixed rate across the platform</p>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-background rounded-lg p-4 border border-border">
              <p className="text-sm text-muted-foreground">Total Sessions</p>
              <p className="text-2xl font-bold text-foreground mt-1">0</p>
            </div>
            <div className="bg-background rounded-lg p-4 border border-border">
              <p className="text-sm text-muted-foreground">Hours Taught</p>
              <p className="text-2xl font-bold text-foreground mt-1">0</p>
            </div>
            <div className="bg-background rounded-lg p-4 border border-border">
              <p className="text-sm text-muted-foreground">Total Earnings</p>
              <p className="text-2xl font-bold text-foreground mt-1">$0.00</p>
            </div>
          </div>
        </Card>

        <Card className="p-8 mb-8">
          <h3 className="text-xl font-bold text-foreground mb-6">Profile Details</h3>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                About You
              </label>
              {isEditing ? (
                <Textarea
                  placeholder="Tell learners about your teaching experience, style, and what makes you unique..."
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  className="min-h-32"
                />
              ) : (
                <p className="text-foreground bg-background rounded-lg p-4 border border-border">
                  {profile.bio || "No bio added yet"}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Years of Teaching Experience
              </label>
              {isEditing ? (
                <Input
                  type="number"
                  min="0"
                  value={formData.yearsOfExperience}
                  onChange={(e) =>
                    setFormData({ ...formData, yearsOfExperience: parseInt(e.target.value) || 0 })
                  }
                />
              ) : (
                <p className="text-foreground bg-background rounded-lg p-4 border border-border">
                  {profile.yearsOfExperience} years
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Languages Spoken
              </label>
              <div className="flex flex-wrap gap-2">
                {formData.languages.map((lang) => (
                  <Badge key={lang} variant="secondary">
                    {lang}
                    {isEditing && (
                      <button
                        onClick={() =>
                          setFormData({
                            ...formData,
                            languages: formData.languages.filter((l) => l !== lang),
                          })
                        }
                        className="ml-2 hover:text-destructive"
                      >
                        ×
                      </button>
                    )}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          {isEditing && (
            <div className="mt-8 flex gap-4">
              <Button variant="outline" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={updateTutorProfileMutation.isPending}>
                {updateTutorProfileMutation.isPending ? (
                  <>
                    <span className="mr-2">⏳</span>
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 w-4 h-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          )}
        </Card>

        <Card className="p-8">
          <h3 className="text-xl font-bold text-foreground mb-6">Teaching Schedule</h3>
          <p className="text-muted-foreground mb-6">
            Set your availability so learners can book sessions with you
          </p>

          <div className="grid grid-cols-7 gap-2 mb-8">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
              <div key={day} className="text-center">
                <p className="text-sm font-medium text-foreground mb-2">{day}</p>
                <div className="bg-background border border-border rounded-lg p-3 h-24 flex items-center justify-center">
                  <span className="text-xs text-muted-foreground">Not set</span>
                </div>
              </div>
            ))}
          </div>

          <Button className="w-full">
            Set Availability Schedule
          </Button>
        </Card>
      </div>
    </div>
  );
}
