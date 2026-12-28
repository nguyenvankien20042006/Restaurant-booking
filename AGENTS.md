# AGENTS.md

## Knowledge Graph (`graphify`)
- When `graphify-out/graph.json` exists, consult it before broad raw file searches for architecture, dependency, or cross-file questions:
  - Read `graphify-out/GRAPH_REPORT.md` for god nodes and subsystem communities.
  - Use `graphify explain "<Node>"`, `graphify path "<From>" "<To>"`, or `graphify query "<question>"`.
- Git hooks (`post-commit`, `post-checkout`, `post-merge`, `post-rewrite`) are installed locally to keep `graphify-out/` synced automatically after commits. Use `graphify update .` if you need an immediate refresh before committing.
- In Codex, invoke the installed skill via `$graphify`; in Antigravity, via `/graphify`.
- Keep `/graphify-out/`, `/.agents/`, `/.impeccable/`, and `.env` ignored by Git.

## Repository Conventions & Safety
- Never commit, push, or print secrets (`GEMINI_API_KEY`, `JWT_SECRET`, local MySQL credentials). Do not stage `backend/src/main/resources/application.yaml` while it holds local dev credentials.
- Backend verification (Java 17): `.\gradlew.bat test check --console=plain` (includes JaCoCo verification).
- Frontend verification: `npm run lint`, `npm test`, `npm run build`.
- Respond in concise Vietnamese when communicating with the user.
