// Who may open whose view. Roles are get_user_admin_role values (no row = "user").
const ADMIN_ROLES = ["admin", "master_admin"];

/** null when allowed, otherwise the HTTP status and message to refuse with. */
export function viewAsRefusal(
  myRole: string,
  theirRole: string,
  sameUser: boolean,
): { status: number; error: string } | null {
  if (!ADMIN_ROLES.includes(myRole)) return { status: 403, error: "Forbidden" };
  if (sameUser) return { status: 400, error: "That is your own account" };
  if (ADMIN_ROLES.includes(theirRole) && myRole !== "master_admin") {
    return { status: 403, error: "Only a master admin can view another admin" };
  }
  return null;
}
