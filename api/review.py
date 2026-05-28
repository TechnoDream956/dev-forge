from http.server import BaseHTTPRequestHandler
import json, os, urllib.request, urllib.error

SYSTEM_PROMPT = """You are DevForge, a senior-level AI code reviewer. Analyze the provided code thoroughly and return ONLY a valid JSON object with this exact structure (no markdown, no extra text):

{
  "score": <integer 0-100>,
  "grade": "<A+|A|A-|B+|B|B-|C+|C|D|F>",
  "summary": "<2-3 sentence overall assessment>",
  "issues": [
    {
      "severity": "<critical|warning|info>",
      "type": "<bug|security|performance|style|logic|maintainability>",
      "line": "<line number as string, or 'General'>",
      "message": "<clear concise description of the issue>",
      "fix": "<specific actionable fix>"
    }
  ],
  "strengths": ["<strength 1>", "<strength 2>"],
  "security_score": <integer 0-100>,
  "performance_score": <integer 0-100>,
  "readability_score": <integer 0-100>
}

Rules:
- Be honest and precise. Don't inflate scores.
- If no issues found, return empty issues array.
- Max 8 issues to keep it focused.
- Strengths should be genuine, max 4.
- Scores should reflect reality: critical security flaws = security_score below 40."""


def call_groq(messages):
    api_key = os.environ.get("GROQ_API_KEY", "")
    if not api_key:
        raise ValueError("GROQ_API_KEY not set in environment variables")

    payload = json.dumps({
        "model": "llama-3.3-70b-versatile",
        "messages": messages,
        "max_tokens": 1500,
        "temperature": 0.3,
    }).encode("utf-8")

    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=payload,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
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

            code = body.get("code", "").strip()
            language = body.get("language", "Unknown")

            if not code:
                return self._error(400, "No code provided")
            if len(code) > 15000:
                return self._error(400, "Code too long (max ~300 lines)")

            result = call_groq([
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": f"Language: {language}\n\nCode to review:\n```\n{code}\n```"}
            ])

            raw = result["choices"][0]["message"]["content"].strip()
            # Strip markdown fences if present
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
