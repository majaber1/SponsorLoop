const realFetch = globalThis.fetch;
globalThis.fetch = async function mockStorage(input, options = {}) {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname !== "sponsorloop-test.invalid.r2.cloudflarestorage.com") return realFetch(input, options);
  if (options.method === "HEAD") {
    const mismatch = url.pathname.includes("/evidence/");
    const wrongType = url.pathname.includes("/logo/");
    return new Response(null, {
      headers: { "content-type": wrongType ? "image/jpeg" : "image/png", "content-length": mismatch ? "13" : "12" },
    });
  }
  if (options.method === "DELETE") return new Response(null, { status: 204 });
  throw new Error("Unexpected mock R2 operation");
};
