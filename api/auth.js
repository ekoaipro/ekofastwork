import { randomBytes } from "node:crypto";

const SITE_ORIGIN = "https://ekowah.vercel.app";
const CALLBACK_URL = `${SITE_ORIGIN}/api/callback`;

export default function handler(req, res) {
  if (req.method !== "GET") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET");
    return res.end("Method not allowed");
  }

  const clientId = process.env.OAUTH_GITHUB_CLIENT_ID;
  if (!clientId) {
    res.statusCode = 500;
    return res.end("OAuth GitHub belum dikonfigurasi.");
  }

  const state = randomBytes(32).toString("hex");
  res.setHeader("Set-Cookie", `decap_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=600`);

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: CALLBACK_URL,
    scope: "repo,user",
    state,
  });

  res.statusCode = 302;
  res.setHeader("Location", `https://github.com/login/oauth/authorize?${params.toString()}`);
  return res.end();
}
