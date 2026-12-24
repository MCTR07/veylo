export type Team = { id: string; displayName: string };
export async function joinedTeams(
  token: string,
  signal: AbortSignal,
): Promise<Team[]> {
  let url: string | undefined =
    "https://graph.microsoft.com/v1.0/me/joinedTeams";
  const teams: Team[] = [];
  const seen = new Set<string>();
  while (url) {
    const target = new URL(url);
    if (
      target.origin !== "https://graph.microsoft.com" ||
      target.pathname !== "/v1.0/me/joinedTeams" ||
      seen.has(url)
    )
      throw Error("Invalid Graph page");
    seen.add(url);
    const response = await fetch(target, {
      signal,
      headers: { Authorization: "Bearer " + token },
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok) throw Error("Teams unavailable");
    const page = await response.json();
    if (!Array.isArray(page.value)) throw Error("Invalid Teams response");
    for (const row of page.value)
      if (typeof row?.id === "string" && typeof row.displayName === "string")
        teams.push({ id: row.id, displayName: row.displayName });
    url = page["@odata.nextLink"];
  }
  return teams;
}
