# Engineering decisions

## Ordering and deduplication

`SequenceBuffer` owns a `Map<number, ServerEvent>` and a contiguous committed watermark. Frames at or below the watermark and sequence numbers already in the map are duplicates. After insertion, it drains `watermark + 1` until it finds a gap. A map gives constant-time insertion/lookups and avoids repeatedly sorting a growing array during bursts. The assumption that a new session begins at sequence 1 follows the protocol's global gapless sequence; reconnections preserve the same buffer and ask for replay after the displayed watermark.

PING is deliberately answered before sequencing. Otherwise an out-of-order missing event could hold a heartbeat behind the gap for more than its three-second deadline. Empty challenges are valid strings at the parser boundary and produce an empty `echo`, satisfying “verbatim” without throwing. The PING itself still enters ordered state so its trace and consumed watermark remain coherent.

## Rendering and tool interruptions

Each stream is an ordered list of text and tool parts. A token appends to the final text part only when that part is text. A TOOL_CALL appends a fixed block-level card; subsequent tokens therefore create a new text part rather than editing the text node before the card. Stable IDs and reserved card structure prevent replacement flicker, and the card grows only when its own result arrives. Multiple calls naturally append multiple cards.

Socket frames queue until the next animation frame. One reducer update consumes that frame's ordered events, bounding React work to the display refresh rate while remaining visibly incremental. That update uses `flushSync`; only after React has committed it does the client advance the displayed sequence and send TOOL_ACK. Thus the recovery watermark represents events committed to the DOM, not merely bytes received by the socket. This also keeps acknowledgements comfortably inside two seconds.

The ACK timeout has an unavoidable race: if ACK reaches the server but the connection drops before TOOL_RESULT, replay can deliver either a result already released by the timeout or a duplicate call/result pair. Sequence deduplication makes replay idempotent, and the call card is keyed by `call_id`; however, the protocol has no ACK idempotency token or server-confirmed checkpoint. A production protocol should make TOOL_ACK idempotent and expose an acknowledged sequence/call ledger.

## Recovery

The connection manager retains application state and `SequenceBuffer` across socket instances. A close immediately sets the non-modal reconnecting state, then retries at 500ms, 1s, 2s, 4s, 8s, and 10s thereafter. On a replacement socket, RESUME with the highest displayed sequence is synchronously sent inside `onopen` before status changes or any other application frame. Replayed duplicates disappear at the buffer; new contiguous frames reduce into existing stream parts. A waiting tool card is normal persistent state, not socket-local state.

Malformed JSON and structurally invalid events are ignored and traced. This prevents corrupt payloads from poisoning reducer invariants. Large context objects are parsed by the browser (unavoidable with JSON WebSocket frames), but rendering is lazy: only the root opens initially and wide collections page by 100 children. Diffing happens only for the selected historical snapshot, not on every render.

## Scaling to 50 streams

I would move parsing, ordering, snapshot diffing, and trace aggregation into a Web Worker. State would be partitioned by stream with selector-based subscriptions, and the chat/trace lists would use measured windowing. Backpressure would cap retained trace detail, persist older events in IndexedDB, and send compact patches across the worker boundary. Connection scheduling would add jitter to backoff to avoid synchronized reconnect storms.

## Responses 100× longer

The full response would not remain one growing string. I would store immutable text chunks in a rope/piece-table-like structure, window rendered blocks, and periodically compact old token events into persisted segments. Search and copy-all would operate in a worker over chunk storage. The UI would retain only nearby DOM nodes, while semantic boundaries (tools and citations) remain indexed anchors. Context diffing would use structural hashes and incremental patches rather than repeated whole-tree comparison.

## Known protocol boundary

There is no declared session identifier. If the backend restarts and resets sequence numbers while a client reconnects, `RESUME(last_seq)` cannot distinguish a new session from an old one and the client may discard valid low sequence numbers. A server-issued session/epoch ID, included in every event and RESUME, is required to resolve this safely.
