/**
 * Complete integrations of the partner API's OTP codes and worker directory,
 * for the developer documentation. Server-side only: every call carries the
 * app's client secret.
 */

const API = "https://api.rabotka.work";

// ── OTP ─────────────────────────────────────────────────────────────────────

export const OTP_NODE_SAMPLE = `// Node 18+ (fetch intégré), npm i express express-session
import express from "express";
import session from "express-session";
import crypto from "node:crypto";

const API  = "${API}/api/v1/partner";
const AUTH = "Basic " + Buffer.from(
  \`\${process.env.RABOTKA_CLIENT_ID}:\${process.env.RABOTKA_CLIENT_SECRET}\`,
).toString("base64");

const app = express();
app.use(express.json());
app.use(session({ secret: process.env.SESSION_SECRET, resave: false, saveUninitialized: false }));

// ── 1. Envoyer le code ─────────────────────────────────────────────────────
app.post("/phone/send-code", async (req, res) => {
  const response = await fetch(\`\${API}/otp\`, {
    method: "POST",
    headers: {
      authorization: AUTH,
      "content-type": "application/json",
      // Un double clic n'envoie pas (et ne facture pas) deux codes.
      "idempotency-key": crypto.randomUUID(),
    },
    body: JSON.stringify({ phone: req.body.phone }),   // +242…
  });
  const body = await response.json();
  if (response.status !== 202) {
    return res.status(400).json({ error: body.error }); // 402 : rechargez le solde
  }
  // otp_id reste sur votre serveur, avec la session de la personne.
  req.session.otp = { id: body.otp_id, phone: req.body.phone };
  res.json({ sentTo: body.phone, expiresIn: body.expires_in });
});

// ── 2. Vérifier le code saisi ──────────────────────────────────────────────
app.post("/phone/verify-code", async (req, res) => {
  const pending = req.session.otp;
  if (!pending) return res.status(400).json({ error: "no_code_sent" });

  const response = await fetch(\`\${API}/otp/verify\`, {
    method: "POST",
    headers: { authorization: AUTH, "content-type": "application/json" },
    body: JSON.stringify({ otp_id: pending.id, code: req.body.code }),
  });
  const verdict = await response.json();

  if (verdict.valid) {
    delete req.session.otp;
    req.session.phoneConfirmed = pending.phone;        // le numéro est prouvé
    return res.json({ confirmed: true });
  }
  // invalid_code : réessayer (attempts_left) — expired : renvoyer un code.
  res.status(400).json({ reason: verdict.reason, attemptsLeft: verdict.attempts_left });
});

app.listen(3000);`;

export const OTP_PHP_SAMPLE = `<?php
// PHP 8+, extension curl
session_start();

const API = "${API}/api/v1/partner";

function rabotka(string $path, array $body, array $headers = []): array {
    $ch = curl_init(API . $path);
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_USERPWD        => getenv("RABOTKA_CLIENT_ID") . ":" . getenv("RABOTKA_CLIENT_SECRET"),
        CURLOPT_HTTPHEADER     => array_merge(["Content-Type: application/json"], $headers),
        CURLOPT_POSTFIELDS     => json_encode($body),
        CURLOPT_RETURNTRANSFER => true,
    ]);
    $json   = json_decode(curl_exec($ch), true);
    $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    return [$status, $json];
}

// ── 1. Envoyer le code ─────────────────────────────────────────────────────
if ($_SERVER["REQUEST_URI"] === "/phone/send-code") {
    [$status, $body] = rabotka("/otp", ["phone" => $_POST["phone"]],
        ["Idempotency-Key: " . bin2hex(random_bytes(16))]);
    if ($status !== 202) {
        http_response_code(400);
        exit(json_encode(["error" => $body["error"]]));   // 402 : rechargez le solde
    }
    $_SESSION["otp"] = ["id" => $body["otp_id"], "phone" => $_POST["phone"]];
    exit(json_encode(["sentTo" => $body["phone"]]));
}

// ── 2. Vérifier le code saisi ──────────────────────────────────────────────
if ($_SERVER["REQUEST_URI"] === "/phone/verify-code") {
    $pending = $_SESSION["otp"] ?? null;
    if (!$pending) { http_response_code(400); exit; }

    [, $verdict] = rabotka("/otp/verify", ["otp_id" => $pending["id"], "code" => $_POST["code"]]);
    if ($verdict["valid"]) {
        unset($_SESSION["otp"]);
        $_SESSION["phone_confirmed"] = $pending["phone"];
        exit(json_encode(["confirmed" => true]));
    }
    http_response_code(400);
    exit(json_encode(["reason" => $verdict["reason"], "attemptsLeft" => $verdict["attempts_left"]]));
}`;

export const OTP_PYTHON_SAMPLE = `# pip install flask requests
import os, uuid, requests
from flask import Flask, request, session, jsonify

API  = "${API}/api/v1/partner"
AUTH = (os.environ["RABOTKA_CLIENT_ID"], os.environ["RABOTKA_CLIENT_SECRET"])

app = Flask(__name__)
app.secret_key = os.environ["SESSION_SECRET"]

# ── 1. Envoyer le code ─────────────────────────────────────────────────────
@app.post("/phone/send-code")
def send_code():
    r = requests.post(f"{API}/otp", auth=AUTH,
                      json={"phone": request.json["phone"]},          # +242…
                      headers={"Idempotency-Key": str(uuid.uuid4())})
    body = r.json()
    if r.status_code != 202:
        return jsonify(error=body["error"]), 400                     # 402 : rechargez
    session["otp"] = {"id": body["otp_id"], "phone": request.json["phone"]}
    return jsonify(sentTo=body["phone"], expiresIn=body["expires_in"])

# ── 2. Vérifier le code saisi ──────────────────────────────────────────────
@app.post("/phone/verify-code")
def verify_code():
    pending = session.get("otp")
    if not pending:
        return jsonify(error="no_code_sent"), 400
    verdict = requests.post(f"{API}/otp/verify", auth=AUTH,
                            json={"otp_id": pending["id"], "code": request.json["code"]}).json()
    if verdict["valid"]:
        session.pop("otp")
        session["phone_confirmed"] = pending["phone"]
        return jsonify(confirmed=True)
    return jsonify(reason=verdict["reason"], attemptsLeft=verdict["attempts_left"]), 400`;

export const OTP_CODE_SAMPLES = [
  { label: "Node.js", code: OTP_NODE_SAMPLE },
  { label: "PHP", code: OTP_PHP_SAMPLE },
  { label: "Python", code: OTP_PYTHON_SAMPLE },
] as const;

// ── Worker directory ────────────────────────────────────────────────────────

export const WORKERS_NODE_SAMPLE = `// Node 18+ (fetch intégré)
const API  = "${API}/api/v1/partner";
const AUTH = "Basic " + Buffer.from(
  \`\${process.env.RABOTKA_CLIENT_ID}:\${process.env.RABOTKA_CLIENT_SECRET}\`,
).toString("base64");

async function rabotka(path, init = {}) {
  const response = await fetch(\`\${API}\${path}\`, {
    ...init,
    headers: { authorization: AUTH, ...init.headers },
  });
  const body = await response.json();
  if (!response.ok) throw new Error(\`\${body.error}: \${body.error_description}\`);
  return body;
}

// 1. Les métiers (à garder en cache une journée).
const { categories } = await rabotka("/categories");
const plumbing = categories.find((c) => c.slug === "plomberie");

// 2. Les travailleurs de ce métier à Brazzaville — gratuit, anonyme.
const { workers, total } = await rabotka(
  \`/workers?category=\${plumbing.slug}&country=CG&city=Brazzaville&page_size=20\`,
);
console.log(\`\${total} plombiers, vérifiés d'abord\`);

// 3. Le profil et le portfolio du premier — gratuit, sans contact.
const profile = await rabotka(\`/workers/\${workers[0].id}\`);
console.log(profile.description, profile.completed_missions, profile.portfolio.length);

// 4. Son contact — payé une seule fois ; il est prévenu.
const contact = await rabotka(\`/workers/\${profile.id}/contact\`, { method: "POST" });
console.log(contact.phone, contact.email, contact.already_revealed ? "déjà payé" : "facturé");

// Gardez profile.id : c'est le même travailleur à chaque liste, pour vous seul.`;

export const WORKERS_PHP_SAMPLE = `<?php
// PHP 8+, extension curl
const API = "${API}/api/v1/partner";

function rabotka(string $path, bool $post = false): array {
    $ch = curl_init(API . $path);
    curl_setopt_array($ch, [
        CURLOPT_USERPWD        => getenv("RABOTKA_CLIENT_ID") . ":" . getenv("RABOTKA_CLIENT_SECRET"),
        CURLOPT_POST           => $post,
        CURLOPT_RETURNTRANSFER => true,
    ]);
    $body   = json_decode(curl_exec($ch), true);
    $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    curl_close($ch);
    if ($status >= 400) throw new RuntimeException("{$body['error']}: {$body['error_description']}");
    return $body;
}

// 1. Les métiers.
$categories = rabotka("/categories")["categories"];

// 2. Les plombiers de Brazzaville — gratuit, anonyme.
$list = rabotka("/workers?" . http_build_query([
    "category" => "plomberie", "country" => "CG", "city" => "Brazzaville",
]));

// 3. Un profil et son portfolio — gratuit.
$profile = rabotka("/workers/" . urlencode($list["workers"][0]["id"]));

// 4. Son contact — payé une seule fois.
$contact = rabotka("/workers/" . urlencode($profile["id"]) . "/contact", post: true);
echo $contact["phone"], PHP_EOL;`;

export const WORKERS_PYTHON_SAMPLE = `# pip install requests
import os, requests

API  = "${API}/api/v1/partner"
AUTH = (os.environ["RABOTKA_CLIENT_ID"], os.environ["RABOTKA_CLIENT_SECRET"])

def rabotka(path, method="GET", **kwargs):
    r = requests.request(method, f"{API}{path}", auth=AUTH, **kwargs)
    body = r.json()
    if not r.ok:
        raise RuntimeError(f"{body['error']}: {body['error_description']}")
    return body

# 1. Les métiers.
categories = rabotka("/categories")["categories"]

# 2. Les plombiers de Brazzaville — gratuit, anonyme.
page = rabotka("/workers", params={"category": "plomberie", "country": "CG",
                                    "city": "Brazzaville", "page_size": 20})

# 3. Un profil et son portfolio — gratuit.
profile = rabotka(f"/workers/{page['workers'][0]['id']}")

# 4. Son contact — payé une seule fois ; il est prévenu.
contact = rabotka(f"/workers/{profile['id']}/contact", method="POST")
print(contact["phone"], "déjà payé" if contact["already_revealed"] else "facturé")`;

export const WORKERS_CODE_SAMPLES = [
  { label: "Node.js", code: WORKERS_NODE_SAMPLE },
  { label: "PHP", code: WORKERS_PHP_SAMPLE },
  { label: "Python", code: WORKERS_PYTHON_SAMPLE },
] as const;
