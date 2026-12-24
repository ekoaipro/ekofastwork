const SITE_ORIGIN = "https://ekowah.vercel.app";
const CALLBACK_URL = `${SITE_ORIGIN}/api/callback`;

function readCookie(req, name) {
  const header = req.headers.cookie || "";
  const item = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return item ? item.slice(name.length + 1) : "";
}

function popupResponse(res, status, payload) {
  const safePayload = JSON.stringify(payload).replace(/</g, "\\u003c");
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.end(`<!doctype html><html><head><meta charset="utf-8"><title>GitHub OAuth</title></head><body><p>Autentikasi selesai. Jendela ini akan menutup otomatis.</p><script>
    (() => {
      const status = ${JSON.stringify(status)};
      const payload = ${safePayload};
      const provider = "github";
      if (!window.opener) {
        document.body.textContent = "Jendela utama CMS tidak ditemukan. Tutup jendela ini dan coba lagi.";
        return;
      }
      const receiveMessage = (event) => {
        if (event.origin !== ${JSON.stringify(SITE_ORIGIN)}) return;
        window.opener.postMessage("authorization:" + provider + ":" + status + ":" + JSON.stringify(payload), event.origin);
        window.removeEventListener("message", receiveMessage);
        window.close();
      };
      window.addEventListener("message", receiveMessage);
      window.opener.postMessage("authorizing:" + provider, ${JSON.stringify(SITE_ORIGIN)});
    })();
  </script></body></html>`);
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.statusCode = 405;
    res.setHeader("Allow", "GET");
    return res.end("Method not allowed");
  }

  const params = new URL(req.url, SITE_ORIGIN).searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const savedState = readCookie(req, "decap_oauth_state");

  res.setHeader("Set-Cookie", "decap_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=0");

  if (!code || !state || !savedState || state !== savedState) {
    return popupResponse(res, "error", { message: "OAuth state tidak valid. Silakan coba login kembali." });
  }

  const clientId = process.env.OAUTH_GITHUB_CLIENT_ID;
  const clientSecret = process.env.OAUTH_GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return popupResponse(res, "error", { message: "Client ID atau Client Secret GitHub belum dipasang di Vercel." });
  }

  try {
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "User-Agent": "Eko-Wah-Decap-CMS",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: CALLBACK_URL,
        state,
      }),
    });

    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || tokenData.error || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || "GitHub menolak autentikasi.");
    }

    return popupResponse(res, "success", { token: tokenData.access_token, provider: "github" });
  } catch (error) {
    return popupResponse(res, "error", {
      message: error instanceof Error ? error.message : "Autentikasi GitHub gagal.",
    });
  }
}
