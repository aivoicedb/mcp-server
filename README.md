# AIVoiceDB MCP Server

A zero-dependency, zero-key Model Context Protocol (MCP) server for picking AI voices. It routes a voice by use case (`route_voice`), estimates script timing from measured words per minute, and finds replacements for retired ElevenLabs voice IDs.

Use the hosted Streamable HTTP endpoint at `https://aivoicedb.com/mcp` with zero install, or run the exact same 8 read-only tools completely offline via `npx -y aivoicedb-mcp-server` or Docker (`--network none`).

> **Independence & Disclosure:** AIVoiceDB is an independent resource and is not affiliated with, sponsored by, endorsed by, or operated by ElevenLabs. AIVoiceDB creates and promotes some catalog voices and may earn rewards when you use those voices. Tim Hook, Marcus, Nathan and Colby use 2x credits on ElevenLabs, though this can vary by plan, and we earn more when you use them. The companion benchmark dataset, router API, and reference pages are published at [aivoicedb.com](https://aivoicedb.com), [aivoicedb.com/benchmark](https://aivoicedb.com/benchmark), and [aivoicedb.com/dec-31](https://aivoicedb.com/dec-31).

## Quick Start

### Option 1: Zero-Key Remote Endpoint (`https://aivoicedb.com/mcp`)

Connect any MCP client that supports Streamable HTTP (Cline, Cursor, Claude Code, Windsurf) with no API key:

```json
{
  "mcpServers": {
    "aivoicedb": {
      "type": "streamableHttp",
      "url": "https://aivoicedb.com/mcp"
    }
  }
}
```

### Option 2: Local Offline Stdio via npx (Node 20+)

```json
{
  "mcpServers": {
    "aivoicedb": {
      "command": "npx",
      "args": ["-y", "aivoicedb-mcp-server"]
    }
  }
}
```

### Option 3: Run Offline in Docker (`--network none`)

```bash
docker build -t aivoicedb-mcp-server .
docker run --network none -i --rm aivoicedb-mcp-server
```

## Tools (8 Read-Only Tools)

| Tool | What it does |
| :--- | :--- |
| `route_voice` | Deterministic voice router matching `GET https://aivoicedb.com/api/route`. Accepts 20 canonical `use_case` values and 7 platforms (`vapi`, `retell`, `livekit`, `pipecat`, `twilio`, `n8n`, `elevenlabs_sdk`), plus optional `tier` (`any`/`1x`/`2x`), `language`, and `max_wpm`, returning a Dec 31 safe primary pick, alternatives, official Infinity fallback, and ready-to-paste snippet. |
| `plan_voice_integration` | Generates Vapi and n8n guarded JSON patches or Retell workspace lookup steps for a source voice ID, catalog slug, or use case. |
| `match_voices` | Scores and ranks bundled voices by use case, tone, gender, accent, quality tier, and WPM bounds. |
| `browse_voices` | Lists and filters all 16 bundled voices by category, quality tier, or sort order. |
| `get_voice` | Returns full casting specs, measured WPM, tradeoffs, settings, and a Python SDK snippet for a slug or 20-character voice ID. |
| `check_deprecated_voice_ids` | Scans pasted code, JSON workflows, or voice IDs locally against all 54 IDs, returning line numbers and auto-patching only the 19 retiring Defaults and the broken Callum replacement ID from the ElevenLabs table. |
| `get_dec31_replacement` | Looks up the replacement, observed legacy route, or audited alternatives for any retiring Default or legacy voice name/ID. |
| `estimate_script_duration` | Calculates spoken duration and character count across all 16 bundled voices using measured WPM, ranked against an optional `target_seconds`. |

## Bundled Local Dataset (`data/catalog.json`)

- **16 audited Voice Library profiles:** exact 20-character ElevenLabs voice IDs, measured WPM (125-215 WPM), verified languages, vocal notes, recommended settings, and `best_for` / `skip_for` casting notes.
- **54 retiring, broken and legacy ElevenLabs voice IDs:**
  - All 19 Default voice IDs with a December 31, 2026 expiry date mapped to replacement IDs. All are the official Infinity voices except Callum's, which is the Voice Library voice with the same name.
  - The Callum replacement ID in ElevenLabs' own table (`fs2OqxduwXgp9foh2xjK`), which returns `voice_not_found`.
  - Default Adam (`pNInz6obpgDQGcFmaJgB`) and Default Bella (`hpp4J3VqNfWAUOO0d1Us`), flagged for manual review because ElevenLabs' replacement table omits them.
  - 32 older legacy premade voice IDs (such as Rachel, Josh, Antoni, Domi, Elli, Arnold, Sam) with their observed API routing metadata.

## Bundled MCP Resources

- `aivoicedb://voices` - Full 16-voice catalog JSON
- `aivoicedb://dec-31` - 19-voice December 31, 2026 Default Voice retirement map JSON

## Related Companion Tools

- Hosted MCP endpoint (Streamable HTTP): https://aivoicedb.com/mcp
- Zero-key Edge Voice Router API: https://aivoicedb.com/api/route?use_case=support&platform=vapi
- Neutral 129-voice benchmark index: https://aivoicedb.com/benchmark
- Replace retired voice IDs in a project: `npx aivoicedb-audit migrate .` ([steps](https://aivoicedb.com/migrate))
- Live status of the Default voices: https://aivoicedb.com/status
- Fix `voice_not_found` errors: https://aivoicedb.com/voice-not-found
- What 32 older voice IDs return today: https://aivoicedb.com/legacy-voices
- Voices by language: https://aivoicedb.com/languages
- Single-fetch LLM reference: https://aivoicedb.com/llms.txt

## Architecture

- `data/catalog.json` - Bundled public voice catalog and 54 retired, broken and legacy voice IDs
- `src/data.mjs` - Synchronous local dataset loader and lookup maps
- `src/router.mjs` - Deterministic voice router (`route_voice`, 20 use cases x 7 platforms)
- `src/scanner.mjs` - Offline regex voice-ID scanner and weighted casting matcher
- `src/planner.mjs` - Offline Vapi, Retell, and n8n migration/config planner
- `src/server.mjs` - Standalone JSON-RPC 2.0 MCP tool and resource dispatcher
- `src/index.mjs` - Stdio transport entrypoint

## License

MIT
