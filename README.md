# AIVoiceDB MCP Server

A standalone, zero-dependency, offline-capable Model Context Protocol (MCP) server for ElevenLabs voice casting, measured words-per-minute (WPM) script timing, and December 31, 2026 retiring Default Voice ID migration scanning.

All 7 read-only tools, 2 MCP resources, and the full bundled dataset (16 audited Voice Library voices plus 54 retiring Default and legacy routed ElevenLabs voice IDs) run completely locally inside Node.js or Docker with zero network calls and zero API keys.

> **Independence & Disclosure:** AIVoiceDB is an independent resource and is not affiliated with, sponsored by, endorsed by, or operated by ElevenLabs. AIVoiceDB creates and promotes some catalog voices and may earn rewards when you use those voices. Tim Hook, Marcus, Nathan and Colby use 2x credits on ElevenLabs, though this can vary by plan, and we earn more when you use them. The companion web directory and reference pages are published at [aivoicedb.com](https://aivoicedb.com).

## Bundled Local Dataset (`data/catalog.json`)

- **16 audited Voice Library profiles:** exact 20-character ElevenLabs voice IDs, measured WPM (125-215 WPM), vocal notes, recommended settings, and `best_for` / `skip_for` casting notes.
- **54 retiring, broken and legacy ElevenLabs voice IDs:**
  - All 19 Default Voice IDs retiring on December 31, 2026 mapped to replacement IDs. All are the official Infinity voices except Callum's, which is the Voice Library voice with the same name.
  - The Callum replacement ID in ElevenLabs' own table (`fs2OqxduwXgp9foh2xjK`), which returns `voice_not_found`.
  - Default Adam (`pNInz6obpgDQGcFmaJgB`) and Default Bella (`hpp4J3VqNfWAUOO0d1Us`), flagged for manual review because ElevenLabs' replacement table omits them.
  - 32 older legacy premade voice IDs (such as Rachel, Josh, Antoni, Domi, Elli, Arnold, Sam) with their observed API routing metadata.

## Local Tools (7 Read-Only Tools, Zero Network Required)

| Tool | What it executes locally |
| :--- | :--- |
| `plan_voice_integration` | Generates Vapi and n8n guarded JSON patches or Retell workspace lookup steps for a source voice ID, catalog slug, or use case. |
| `match_voices` | Scores and ranks bundled voices by use case, tone, gender, accent, quality tier, and WPM bounds. |
| `browse_voices` | Lists and filters all 16 bundled voices by category, quality tier, or sort order. |
| `get_voice` | Returns full casting specs, measured WPM, tradeoffs, settings, and a Python SDK snippet for a slug or 20-character voice ID. |
| `check_deprecated_voice_ids` | Scans pasted code, JSON workflows, or voice IDs locally against all 54 IDs, returning line numbers and auto-patching only the 19 retiring Defaults and the broken Callum replacement ID from the ElevenLabs table. |
| `get_dec31_replacement` | Looks up the replacement, observed legacy route, or audited alternatives for any retiring Default or legacy voice name/ID. |
| `estimate_script_duration` | Calculates spoken duration and character count across all 16 bundled voices using measured WPM, ranked against an optional `target_seconds`. |

## Bundled MCP Resources

- `aivoicedb://voices` - Full 16-voice catalog JSON
- `aivoicedb://dec-31` - 19-voice December 31, 2026 Default Voice retirement map JSON

## Quick Start

### Run Locally with Node.js (Node 20+)

```bash
git clone https://github.com/aivoicedb/mcp-server.git
cd mcp-server
npm test
npm start
```

### Run Offline in Docker (`--network none`)

```bash
docker build -t aivoicedb-mcp-server .
docker run --network none -i --rm aivoicedb-mcp-server
```

### MCP Client Configuration (Claude Desktop / Cursor / Claude Code)

```json
{
  "mcpServers": {
    "aivoicedb": {
      "command": "node",
      "args": ["/path/to/mcp-server/src/index.mjs"]
    }
  }
}
```

Or using Docker with network access disabled:

```json
{
  "mcpServers": {
    "aivoicedb": {
      "command": "docker",
      "args": ["run", "--network", "none", "-i", "--rm", "aivoicedb-mcp-server"]
    }
  }
}
```

## Architecture

- `data/catalog.json` - Bundled public voice catalog and 54-ID Dec 31 migration dataset
- `src/data.mjs` - Synchronous local dataset loader and lookup maps
- `src/scanner.mjs` - Offline regex voice-ID scanner and weighted casting matcher
- `src/planner.mjs` - Offline Vapi, Retell, and n8n migration/config planner
- `src/server.mjs` - Standalone JSON-RPC 2.0 MCP tool and resource dispatcher
- `src/index.mjs` - Stdio transport entrypoint

## License

MIT
