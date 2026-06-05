# { DevForge } — AI Code Review & DevOps Generator

> AI-powered code review with actionable fixes + production-ready DevOps config generator.
> Built by Arpit Sehrawat · Bennett University

## Live Demo
🔗 https://devforge-arpit.vercel.app *(update after deploy)*

---

## What it does

| Tool | Description |
|------|-------------|
| 🔍 **Code Review** | Paste code → get quality score (0-100), letter grade, bugs, security issues, performance warnings — each with an exact fix |
| ⚙️ **DevOps Generator** | Describe your app → get a production-ready `Dockerfile`, `docker-compose.yml`, and GitHub Actions CI/CD pipeline |

## Tech Stack
- **AI**: Llama 3.3 70B via Groq API
- **Backend**: Python serverless functions (Vercel)
- **Frontend**: Vanilla HTML/CSS/JS — zero dependencies
- **Deploy**: Vercel (static + serverless)

## File Structure
```
devforge/
├── index.html          ← Full frontend
├── api/
│   ├── review.py       ← Code review serverless function
│   └── generate.py     ← DevOps generator serverless function
├── requirements.txt    ← No deps (uses stdlib urllib)
├── vercel.json         ← Routing config
└── README.md
```

## Setup & Deploy

### 1. Get a Groq API Key
- Go to https://console.groq.com → API Keys → Create API Key

### 2. Deploy to Vercel
```bash
# Install Vercel CLI if not already
npm install -g vercel

# In this folder:
vercel

# Follow the prompts, then add the env variable:
vercel env add GROQ_API_KEY
# Paste your key when prompted

# Redeploy with env var:
vercel --prod
```

### 3. Or push to GitHub and connect to Vercel
- Push this repo to GitHub
- Go to vercel.com → New Project → Import your repo
- In project settings → Environment Variables → add `GROQ_API_KEY`
- Deploy

## Local Development
```bash
# Install Vercel CLI
npm install -g vercel

# Run locally (emulates serverless functions)
vercel dev
```
Open http://localhost:3000

## Author

Arpit Sehrawat — @TechnoDream956

Bennett University

AI • Cloud • Backend • Full-Stack Development



