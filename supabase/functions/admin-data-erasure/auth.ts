export async function verifyErasureAdmin(
  auth: any,
  token: string,
): Promise<{ status: number; uid?: string }> {
  try {
    const claims = await auth.auth.getClaims(token);
    const uid = claims.data?.claims?.sub;
    if (claims.error || typeof uid !== "string") return { status: 401 };
    const role = await auth.rpc("has_role", { _user_id: uid, _role: "admin" });
    return role.error || role.data !== true
      ? { status: 403 }
      : { status: 200, uid };
  } catch {
    return { status: 401 };
  }
}
