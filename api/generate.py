from http.server import BaseHTTPRequestHandler
import json, os, urllib.request

SYSTEM_PROMPT = """You are DevForge, an expert DevOps engineer specializing in Docker and CI/CD pipelines. Generate production-quality deployment configurations.

Return ONLY a valid JSON object (no markdown, no extra text):

{
  "summary": "<2-3 sentence explanation of the choices made and why>",
  "dockerfile": "<complete Dockerfile content, or null if not requested>",
  "docker_compose": "<complete docker-compose.yml content, or null if not requested>",
  "github_actions": "<complete GitHub Actions YAML content, or null if not requested>",
  "notes": ["<important note 1>", "<important note 2>"]
}

Rules:
- Generate real, working, production-quality configs — not templates or placeholders.
- Use best practices: multi-stage builds, health checks, proper env var handling.
- For GitHub Actions targeting AWS: use aws-actions/configure-aws-credentials, push to ECR, deploy via SSH or ECS as appropriate.
- For docker-compose: include proper networks, volumes, depends_on where needed.
- Notes should highlight things the developer must customize (port numbers, env vars, secrets etc).
- Keep files concise but complete."""


def call_groq(messages):
    api_key = os.environ.get("GROQ_API_KEY", "")
    if not api_key:
        raise ValueError("GROQ_API_KEY not set in environment variables")

    payload = json.dumps({
        "model": "llama-3.3-70b-versatile",
        "messages": messages,
        "max_tokens": 3000,
        "temperature": 0.2,
    }).encode("utf-8")

    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=payload,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        return json.loads(resp.read().decode("utf-8"))


class handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args): pass

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self):
        self.send_response(200)
        self._cors()
        self.end_headers()

    def do_POST(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            body = json.loads(self.rfile.read(length).decode("utf-8"))

            description = body.get("description", "").strip()
            language = body.get("language", "Python")
            framework = body.get("framework", "")
            cloud = body.get("cloud", "AWS")
            generate = body.get("generate", ["dockerfile", "docker_compose", "github_actions"])
            port = body.get("port", "8000")
            database = body.get("database", "")

            if not description:
                return self._error(400, "App description is required")

            user_prompt = f"""Generate DevOps configs for this application:

Description: {description}
Language/Runtime: {language}
Framework: {framework or 'Not specified'}
Cloud Target: {cloud}
App Port: {port}
Database: {database or 'None'}
Files to generate: {', '.join(generate)}

Generate the requested configuration files."""

            result = call_groq([
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_prompt}
            ])

            raw = result["choices"][0]["message"]["content"].strip()
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            data = json.loads(raw.strip())

            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self._cors()
            self.end_headers()
            self.wfile.write(json.dumps(data, ensure_ascii=False).encode("utf-8"))

        except json.JSONDecodeError as e:
            self._error(500, f"AI returned invalid JSON: {str(e)}")
        except Exception as e:
            self._error(500, str(e))

    def _error(self, code, msg):
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self._cors()
        self.end_headers()
        self.wfile.write(json.dumps({"error": msg}).encode())
