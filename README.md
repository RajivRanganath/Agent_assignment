# Agent Console

Agent Console is a Next.js App Router client whose protocol engine sits outside React: a sequence buffer orders and deduplicates frames, while an explicit connection manager handles heartbeats, recovery, and backoff. React consumes ordered events once per animation frame into stable stream parts, preserving mid-stream tool boundaries while keeping high-rate traces responsive.

## Run

Prerequisites: Node.js 20+, Docker, and the assignment's `agent-server` directory.

```bash
docker build -t agent-server ./agent-server
docker run --rm -p 4747:4747 agent-server
npm install
npm run dev
```

Open <http://localhost:3000>. For chaos mode, replace the Docker command with:

```bash
docker run --rm -p 4747:4747 agent-server --mode chaos
```

No environment variables are required. To use another endpoint, set `NEXT_PUBLIC_AGENT_WS_URL` before building. Production verification is `npm test && npm run build && npm start`.

## State machine

```mermaid
stateDiagram-v2
    [*] --> Connecting
    Connecting --> Connected: socket open
    Connected --> Streaming: TOKEN
    Streaming --> ToolPending: TOOL_CALL / render then ACK
    ToolPending --> Streaming: TOOL_RESULT
    Streaming --> Connected: STREAM_END
    Connected --> Reconnecting: close/error
    Streaming --> Reconnecting: close/error (DOM retained)
    ToolPending --> Reconnecting: close/error (card retained)
    Reconnecting --> Resuming: socket open / RESUME(last rendered seq) first
    Resuming --> Streaming: ordered replay
    Reconnecting --> Reconnecting: 0.5, 1, 2, 4...10s
```

## Interface

- Chat renders each ordered token incrementally. Tool calls become immutable stream parts, so later text cannot move or replace the card.
- Agent Trace groups consecutive tokens, links cards and traces in both directions, auto-follows unless manually scrolled, and supports filtering/search.
- Context Inspector lazily expands JSON in pages of 100 children and provides per-context snapshot history and nested diffs.

State is held in a small reducer rather than a general state library. The protocol events already form an event log, and a purpose-built reducer keeps ordering, transport, and rendering responsibilities visible without adding middleware semantics.

## Tests

`npm test` covers ordering, gaps, duplicates, reversed delivery, resumed baselines, and nested JSON changes.

## Submission media

The repository owner must add real artifacts after running the supplied server; they cannot be generated from source alone:

- `docs/chat-tool.png`
- `docs/trace.png`
- `docs/context-diff.png`
- [Chaos Recording Demo](https://www.loom.com/share/272a3fcbdf3a4d8c889d417a59a09818)

The recording should visibly label: mid-stream drop/recovery, reordered delivery, rapid tool calls, a 500KB+ context, and corrupt heartbeat handling. Confirm protocol compliance at <http://localhost:4747/log> during the recording.
