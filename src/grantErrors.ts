/**
 * Why a role couldn't be saved, in words an admin can act on. The service
 * answers 422 with a reason (Huma puts it in `detail`); hosts' HTTP clients
 * carry the body as `response`/`body`/`data`, or only the message.
 */
export function grantSaveError(err: unknown, email: string | null): string {
  const e = (err ?? {}) as Record<string, unknown>;
  const bodies = [e.response, e.body, e.data].filter(
    (b): b is Record<string, unknown> => !!b && typeof b === "object"
  );
  const detail =
    bodies.map((b) => b.detail ?? b.error ?? b.message).find((v): v is string => typeof v === "string" && !!v) ??
    (err instanceof Error ? err.message : "");
  const who = email || "This user";
  if (/no employee record/i.test(detail)) {
    return `${who} has no employee record in this workspace, so they can't be given a role. Add them on the Employees page first.`;
  }
  if (/unknown department or cost-center code|unknown topic code/i.test(detail)) {
    return "A chosen cost center isn't in the workspace's Cost Centers taxonomy, so the role wasn't saved. Add it under Data Model → Taxonomies, or pick another.";
  }
  return detail && !/^HTTP \d+/.test(detail)
    ? `Couldn't save the role: ${detail}`
    : "Failed to update grants — please try again.";
}
