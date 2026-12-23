# AIVoiceDB MCP Server

Thin, zero-dependency stdio-to-HTTP Model Context Protocol (MCP) bridge for [AIVoiceDB](https://aivoicedb.com/mcp), an independent ElevenLabs voice casting directory, measured WPM pacing calculator, and December 31, 2026 retiring Default Voice ID migration scanner (not affiliated with, sponsored by, endorsed by, or operated by ElevenLabs).

If your client supports Streamable HTTP MCP directly, connect directly to `https://aivoicedb.com/mcp` with zero API keys. Use this Docker/stdio bridge when your client or directory requires a local stdio MCP server.

## Available Tools (7 Read-Only Tools, Zero Auth)

- `plan_voice_integration` - Full voice-agent integration planning and voice recommendations
- `match_voices` - Match voices by use case, tone, pacing, and platform constraints
- `browse_voices` - Browse catalog voices with measured WPM and audio metadata
- `get_voice` - Retrieve detailed profile and integration parameters for a specific voice
- `check_deprecated_voice_ids` - Scan voice IDs or config snippets for retiring December 31, 2026 ElevenLabs Default Voice IDs
- `get_dec31_replacement` - Map any retiring ElevenLabs Default Voice ID to official Infinity replacements and audited alternatives
- `estimate_script_duration` - Estimate spoken duration from measured voice WPM pacing

## Quick Start

### Streamable HTTP (Recommended, Zero Install)

```bash
claude mcp add --transport http aivoicedb https://aivoicedb.com/mcp
```

### Docker (stdio)

```bash
docker build -t aivoicedb-mcp-server .
docker run -i --rm aivoicedb-mcp-server
```

### Node.js (stdio, Node 20+)

```bash
node src/index.mjs
```

## License

MIT
