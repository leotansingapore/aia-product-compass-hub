import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { SecurityForm } from "./SecurityForm";
import { Shield, Key, LogOut, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { confirmAction } from "@/lib/confirmAction";
import { COMPANY_NAME, CONTACT_EMAIL } from "@/constants/branding";
import { CompanyContactLine } from "@/components/CompanyContactLine";

// Account deletion is a request, not an in-app delete (Leo, 2026-12-14): the button opens an email to the
// published contact address and the team deletes by hand. An earlier handler only signed the user out while
// claiming the deletion was done, so nothing here may say the account is already gone.
export function SecuritySection() {
  const { signOut, user } = useAuth();
  const { toast } = useToast();
  const [changingPassword, setChangingPassword] = useState(false);

  const requestAccountDeletion = async () => {
    const ok = await confirmAction({
      title: "Delete my account?",
      description:
        "We will delete your account and data within 30 days and email you when it is done. Your email app opens next with the request ready to send.",
      confirmLabel: "Email my request",
    });
    if (!ok) return;
    const body = `Please delete my ${COMPANY_NAME} account and data. My sign-in email is ${user?.email ?? ""}.`;
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Delete my account")}&body=${encodeURIComponent(body)}`;
  };

  if (changingPassword) {
    return (
      <SecurityForm
        onSuccess={() => {
          setChangingPassword(false);
          toast({
            title: "Success",
            description: "Password changed successfully",
          });
        }}
        onCancel={() => setChangingPassword(false)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <Card className="border-0 shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-3 text-xl font-bold">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Shield className="h-6 w-6 text-primary" />
            </div>
            Security Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-4">
            {/* Ultra mobile-friendly action items */}
            <Card className="border-0 shadow-sm bg-muted/30">
              <CardContent className="p-6">
                <div className="space-y-4">
                  <h4 className="text-lg font-bold">Password</h4>
                  <Button 
                    variant="default" 
                    onClick={() => setChangingPassword(true)}
                    className="w-full h-12 text-base font-semibold"
                    size="lg"
                  >
                    <Key className="h-5 w-5 mr-3" />
                    Change Password
                  </Button>
                </div>
              </CardContent>
            </Card>

          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-3 text-xl font-bold">
            <div className="p-2 bg-primary/10 rounded-lg">
              <LogOut className="h-6 w-6 text-primary" />
            </div>
            Session Management
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Card className="border-0 shadow-sm bg-muted/30">
            <CardContent className="p-6">
              <div className="space-y-4">
                <h4 className="text-lg font-bold">Current Session</h4>
                <Button 
                  variant="outline" 
                  onClick={signOut}
                  className="w-full h-12 text-base font-semibold border-2"
                  size="lg"
                >
                  <LogOut className="h-5 w-5 mr-3" />
                  Sign Out
                </Button>
                <Button
                  variant="ghost"
                  onClick={requestAccountDeletion}
                  className="w-full h-11 text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete my account
                </Button>
                <CompanyContactLine className="text-center" />
              </div>
            </CardContent>
          </Card>
        </CardContent>
      </Card>

    </div>
  );
}