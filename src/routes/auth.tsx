import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { evaluateSignIn, resolveIdentity, type IdentityDb } from "@/lib/auth-identity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import logo from "@/assets/logo.png";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Sign in — Eden Shelters Staff Portal" }] }),
  component: AuthPage,
});

async function postSignIn(navigate: ReturnType<typeof useNavigate>, userId: string) {
  let identity;
  try {
    identity = await resolveIdentity(supabase as unknown as IdentityDb, userId);
  } catch (error) {
    // Never report a failed lookup as "no role assigned": that sends the user
    // chasing an administrator for a role that already exists.
    console.error("[auth] identity lookup failed", error);
    toast.error("We couldn't load your account details. Please try again.");
    return;
  }

  const outcome = evaluateSignIn(identity);

  if (outcome.kind === "inactive") {
    await supabase.auth.signOut();
    toast.error("This account is not active. Contact your administrator.");
    return;
  }

  if (outcome.kind === "must_change_password") {
    navigate({ to: "/change-password" });
    return;
  }

  if (outcome.kind === "no_role") {
    await supabase.auth.signOut();
    toast.error("This account has no role assigned. Contact your administrator.");
    return;
  }

  navigate({ to: outcome.home });
}

function AuthPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"signin" | "forgot">("signin");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) postSignIn(navigate, data.user.id);
    });
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-6">
          <img src={logo} alt="Eden Shelters" className="h-16 mb-3" />
          <h1 className="text-2xl font-bold text-secondary">Eden Shelters</h1>
          <p className="text-sm text-muted-foreground">Staff Portal</p>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">
              {tab === "signin" ? "Sign in" : "Reset password"}
            </CardTitle>
            <CardDescription>
              {tab === "signin"
                ? "Use the credentials issued to you by your administrator."
                : "We'll email you a secure reset link."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
              <TabsList className="grid grid-cols-2 mb-4">
                <TabsTrigger value="signin">Sign in</TabsTrigger>
                <TabsTrigger value="forgot">Forgot password</TabsTrigger>
              </TabsList>
              <TabsContent value="signin"><SignInForm onDone={(id) => postSignIn(navigate, id)} /></TabsContent>
              <TabsContent value="forgot"><ForgotForm /></TabsContent>
            </Tabs>
            <p className="text-xs text-muted-foreground text-center mt-4">
              Accounts are created by your Super Admin. Self-registration is disabled.
            </p>
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground text-center mt-4">
          <Link to="/" className="hover:underline">Back to home</Link>
        </p>
      </div>
    </div>
  );
}

function SignInForm({ onDone }: { onDone: (userId: string) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return toast.error(error.message);
    if (!data.user) return toast.error("No user returned");
    toast.success("Signed in");
    supabase.rpc("touch_last_login").then(() => {});
    supabase.from("audit_logs").insert({ actor_id: data.user.id, action: "user.login" }).then(() => {});
    onDone(data.user.id);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" required />
      <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required />
      <Button type="submit" className="w-full min-h-11" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

function ForgotForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Reset link sent. Check your email.");
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" required />
      <Button type="submit" className="w-full min-h-11" disabled={busy}>
        {busy ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

function Field({
  label, value, onChange, type = "text", required, autoComplete,
}: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; required?: boolean; autoComplete?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        autoComplete={autoComplete}
        className="min-h-11"
      />
    </div>
  );
}
