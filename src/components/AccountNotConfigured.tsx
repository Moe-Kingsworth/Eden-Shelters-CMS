import { Button } from "@/components/ui/button";

/**
 * Visible error state for a signed-in user with no recognised role — typically a
 * missing `user_roles` row. Previously this state rendered the staff navigation
 * and a "—" display name, which made a misconfiguration look like normal UI.
 *
 * Presentational on purpose: the caller already holds the hydrated auth state,
 * so mounting a second `useAuth` here would only re-fetch and flash placeholder
 * text before it resolved.
 */
export function AccountNotConfigured({
  email,
  reason = "no-role",
  onSignOut,
}: {
  email?: string | null;
  reason?: "no-role" | "lookup-error";
  onSignOut: () => void;
}) {
  const lookupFailed = reason === "lookup-error";
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/40 px-4 py-8">
      <div className="w-full max-w-md text-center">
        <h1 className="text-xl font-semibold">
          {lookupFailed ? "Account unavailable" : "Account not configured"}
        </h1>
        {lookupFailed ? (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {email ?? "You"} are signed in, but the portal could not read your account record from
              the database.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              This is usually a temporary backend problem. Try signing in again, or contact your
              administrator.
            </p>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted-foreground">
              {email ?? "This account"} is signed in but has no role assigned, so the portal can't
              tell what you should have access to.
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Ask your administrator to assign a role, then sign in again.
            </p>
          </>
        )}
        <Button onClick={onSignOut} className="mt-6 min-h-11">
          Sign out
        </Button>
      </div>
    </div>
  );
}
