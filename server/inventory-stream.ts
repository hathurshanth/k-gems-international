import { publicInventory, type Store } from "./storage";

// Each connection observes the durable inventory revision, including commits
// accepted by other worker instances. Only the public projection leaves the server.
export function inventoryStream(req: Request, store: Store) {
  const encoder = new TextEncoder();
  let cancelled = false;
  let stop = () => {};
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false,
        lastRevision: string | undefined,
        lastPublic = "";
      let timer: ReturnType<typeof setTimeout> | undefined;
      const deadline = Date.now() + 55000;
      stop = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        req.signal.removeEventListener("abort", stop);
        if (!cancelled) controller.close();
      };
      async function check() {
        try {
          if (closed || req.signal.aborted || Date.now() >= deadline)
            return stop();
          const revision = await store.inventoryRevision();
          if (revision !== lastRevision) {
            const snapshot = JSON.stringify(
              publicInventory(await store.list()),
            );
            if (closed) return;
            if (snapshot !== lastPublic)
              controller.enqueue(encoder.encode("data: " + snapshot + "\n\n"));
            lastPublic = snapshot;
            lastRevision = revision;
          }
          if (!closed) timer = setTimeout(check, 1000);
        } catch {
          stop();
        }
      }
      req.signal.addEventListener("abort", stop, { once: true });
      controller.enqueue(encoder.encode("retry: 1000\n\n"));
      void check();
    },
    cancel() {
      cancelled = true;
      stop();
    },
  });
  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
