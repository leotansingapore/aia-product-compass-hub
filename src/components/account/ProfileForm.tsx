import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { AVATAR_ALLOWED_MIME_TYPES, validateAvatarFile } from "@/lib/avatarUpload";
import { nameInitial } from "@/utils/userUtils";
import { Upload, Save, X } from "lucide-react";

const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Display name is required"),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

interface Profile {
  id: string;
  user_id: string;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  avatar_url: string | null;
  current_level: number | null;
  total_xp: number | null;
  streak_days: number | null;
  last_active_date: string | null;
}

interface ProfileFormProps {
  profile: Profile | null;
  onSave: (profile: Profile) => void;
  onCancel: () => void;
}

export function ProfileForm({ profile, onSave, onCancel }: ProfileFormProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      display_name: profile?.display_name || "",
      first_name: profile?.first_name || "",
      last_name: profile?.last_name || "",
    },
  });

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !profile) return;

    // `accept="image/*"` is only a file-dialog hint, so enforce the promised
    // "JPG, PNG or GIF (max 5MB)" here before anything reaches storage.
    const rejection = validateAvatarFile(file);
    if (rejection) {
      toast({
        title: "Can't use that file",
        description: rejection,
        variant: "destructive",
      });
      // Clear the input so picking the same file again re-fires onChange.
      event.target.value = "";
      return;
    }

    setUploadingAvatar(true);
    
    try {
      // Dedicated `avatars` bucket, not the shared knowledge-files one: it
      // enforces the 5MB ceiling and the image-type allowlist SERVER-side, so
      // a direct API call can't bypass the client check above. The user-id
      // folder is what the owner-scoped write policies key on — a user can
      // only write inside their own folder.
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}.${fileExt}`;
      const filePath = `${profile.user_id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) {
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      // `.select()` makes the write verifiable: an UPDATE blocked by RLS (or
      // pointed at a row that isn't there) returns `error === null` with zero
      // rows touched. Without this the toast said "Avatar updated" and `onSave`
      // painted the new image for a change the database never took.
      const { data: updatedRow, error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('user_id', profile.user_id)
        .select('user_id')
        .maybeSingle();

      if (updateError) {
        throw updateError;
      }
      if (!updatedRow) {
        throw new Error('Avatar was not saved to your profile');
      }

      toast({
        title: "Success",
        description: "Avatar updated successfully",
      });

      // Update the profile with new avatar URL
      onSave({ ...profile, avatar_url: publicUrl });
    } catch (error) {
      console.error('Error uploading avatar:', error);
      toast({
        title: "Avatar not updated",
        description: error instanceof Error ? error.message : "Failed to upload avatar",
        variant: "destructive",
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const onSubmit = async (data: ProfileFormData) => {
    if (!profile) return;

    setLoading(true);
    
    try {
      const { data: updatedProfile, error } = await supabase
        .from('profiles')
        .update({
          display_name: data.display_name,
          first_name: data.first_name || null,
          last_name: data.last_name || null,
        })
        .eq('user_id', profile.user_id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      toast({
        title: "Success",
        description: "Profile updated successfully",
      });

      onSave(updatedProfile);
    } catch (error) {
      console.error('Error updating profile:', error);
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Edit Profile</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-6">
          <Avatar className="h-20 w-20">
            <AvatarImage src={profile?.avatar_url || undefined} />
            <AvatarFallback className="text-lg">
              {nameInitial(profile?.display_name) || 'U'}
            </AvatarFallback>
          </Avatar>
          <div>
            <Label htmlFor="avatar-upload" className="cursor-pointer">
              <Button variant="outline" size="sm" disabled={uploadingAvatar} asChild>
                <span>
                  <Upload className="h-4 w-4 mr-2" />
                  {uploadingAvatar ? "Uploading..." : "Change Avatar"}
                </span>
              </Button>
            </Label>
            <Input
              id="avatar-upload"
              type="file"
              accept={AVATAR_ALLOWED_MIME_TYPES.join(",")}
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <p className="text-micro text-muted-foreground mt-1">
              JPG, PNG, GIF or WebP (max 5MB)
            </p>
          </div>
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="display_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display Name *</FormLabel>
                  <FormControl>
                    <Input placeholder="Enter your display name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="first_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter your first name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="last_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter your last name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="flex gap-2 pt-4">
              <Button type="submit" disabled={loading}>
                <Save className="h-4 w-4 mr-2" />
                {loading ? "Saving..." : "Save Changes"}
              </Button>
              <Button type="button" variant="outline" onClick={onCancel}>
                <X className="h-4 w-4 mr-2" />
                Cancel
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}