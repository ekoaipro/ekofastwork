import { randomBytes } from "node:crypto";

const SITE_ORIGIN = "https://ekowah.vercel.app";
const CALLBACK_URL = `${SITE_ORIGIN}/api/callback`;

export default function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Method not allowed");
  }

  const clientId = process.env.OAUTH_GITHUB_CLIENT_ID;
  if (!clientId) return res.status(500).send("OAuth GitHub belum dikonfigurasi.");

  const state = randomBytes(32).toString("hex");
  res.setHeader("Set-Cookie", `decap_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=600`);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: CALLBACK_URL,
    scope: "repo,user",
    state,
  });

  return res.redirect(302, `https://github.com/login/oauth/authorize?${params.toString()}`);
}
