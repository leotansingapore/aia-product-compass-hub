import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CONTACT_EMAIL } from "@/constants/branding";

// Opened from the link in the digest and bulk emails, signed in or not. One button instead of acting on load,
// so mail scanners that open every link cannot unsubscribe anyone.
export default function Unsubscribe() {
  const [params] = useSearchParams();
  const u = params.get("u") ?? "";
  const t = params.get("t") ?? "";
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">(u && t ? "idle" : "error");

  const unsubscribe = async () => {
    setState("saving");
    const { error } = await supabase.functions.invoke("email-unsubscribe", { body: { u, t } });
    setState(error ? "error" : "done");
  };

  const asking = state === "idle" || state === "saving";
  const title = asking ? "Unsubscribe from FINternship emails?" : state === "done" ? "You are unsubscribed" : "This link did not work";

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <Helmet>
        <title>Unsubscribe - FINternship</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <Card className="max-w-lg w-full p-4 sm:p-6">
        <CardHeader className="px-0 pt-0">
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription role={asking ? undefined : "status"}>
            {asking && "You will stop getting the update digest and announcements. Sign-in and password emails still arrive."}
            {state === "done" && "You will not get the update digest or announcements again."}
            {state === "error" && (
              <>
                Email{" "}
                <a href={`mailto:${CONTACT_EMAIL}?subject=Unsubscribe`} className="underline underline-offset-2">
                  {CONTACT_EMAIL}
                </a>{" "}
                and we will take you off the list.
              </>
            )}
          </CardDescription>
        </CardHeader>
        {asking && (
          <CardContent className="px-0 pb-0">
            <Button onClick={unsubscribe} disabled={state === "saving"} className="w-full sm:w-auto h-11">
              {state === "saving" ? "Unsubscribing..." : "Unsubscribe"}
            </Button>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
