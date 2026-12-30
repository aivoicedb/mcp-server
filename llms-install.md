# AIVoiceDB MCP Server - Installation Guide for AI Agents (Cline / Cursor / Claude Code)

AIVoiceDB requires zero API keys, zero accounts, and zero configuration secrets. Choose either the zero-install remote Streamable HTTP endpoint or the local offline npm stdio server.

## Option 1: Zero-Key Remote Streamable HTTP (Recommended, No Local Install)

Add this server block to your MCP client settings (`cline_mcp_settings.json`, `.mcp.json`, or Cursor MCP settings):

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

Verification:
- Endpoint: `https://aivoicedb.com/mcp`
- Protocol: Streamable HTTP MCP (JSON-RPC 2.0, `2025-03-26`)
- Authentication: none
- Tools exposed (8 read-only tools): `plan_voice_integration`, `route_voice`, `match_voices`, `browse_voices`, `get_voice`, `check_deprecated_voice_ids`, `get_dec31_replacement`, `estimate_script_duration`

## Option 2: Local Offline Stdio via npx (Zero Network Required After Install)

If you prefer local stdio execution with zero network calls during tool execution (requires Node.js 20+):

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

## Option 3: Local Source Checkout

```bash
git clone https://github.com/aivoicedb/mcp-server.git
cd mcp-server
npm test
```

Then configure:

```json
{
  "mcpServers": {
    "aivoicedb": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server/src/index.mjs"]
    }
  }
}
```

## Quick Smoke Test

Call `route_voice` with `{"use_case": "support", "platform": "vapi"}` or `get_dec31_replacement` with `{"name_or_id": "Brian"}`. No environment variables or credentials are required.
