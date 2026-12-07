import { createHash, createHmac } from "node:crypto";

type Method = "PUT" | "HEAD" | "GET" | "DELETE";

export function r2Config() {
  const { R2_ACCOUNT_ID: accountId, R2_ACCESS_KEY_ID: accessKey, R2_SECRET_ACCESS_KEY: secretKey, R2_BUCKET: bucket } = process.env;
  return accountId && accessKey && secretKey && bucket ? { accountId, accessKey, secretKey, bucket } : null;
}

type R2Config = NonNullable<ReturnType<typeof r2Config>>;

function encode(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, char => "%" + char.charCodeAt(0).toString(16).toUpperCase());
}

export function signObject(config: R2Config, method: Method, key: string, expires: number, headers: Record<string, string> = {}, now = new Date()) {
  const stamp = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const day = stamp.slice(0, 8);
  const host = `${config.accountId}.r2.cloudflarestorage.com`;
  const scope = `${day}/auto/s3/aws4_request`;
  const canonicalHeaders = Object.entries({ ...headers, host })
    .map(([name, value]) => [name.toLowerCase(), value.trim()] as const)
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
  const signedHeaders = canonicalHeaders.map(([name]) => name).join(";");
  const params = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${config.accessKey}/${scope}`,
    "X-Amz-Date": stamp,
    "X-Amz-Expires": String(expires),
    "X-Amz-SignedHeaders": signedHeaders,
  };
  const query = Object.entries(params).sort().map(([name, value]) => `${encode(name)}=${encode(value)}`).join("&");
  const path = `/${encode(config.bucket)}/${key.split("/").map(encode).join("/")}`;
  const canonical = [
    method, path, query,
    canonicalHeaders.map(([name, value]) => `${name}:${value}\n`).join(""),
    signedHeaders, "UNSIGNED-PAYLOAD",
  ].join("\n");
  const digest = createHash("sha256").update(canonical).digest("hex");
  const signatureInput = ["AWS4-HMAC-SHA256", stamp, scope, digest].join("\n");
  const signingKey = [day, "auto", "s3", "aws4_request"].reduce(
    (secret, segment) => createHmac("sha256", secret).update(segment).digest(),
    Buffer.from(`AWS4${config.secretKey}`) as Buffer<ArrayBufferLike>,
  );
  const signature = createHmac("sha256", signingKey).update(signatureInput).digest("hex");
  return `https://${host}${path}?${query}&X-Amz-Signature=${signature}`;
}

export function matchesObjectMetadata(headers: Headers, expected: { content_type: string; size_bytes: number }) {
  return headers.get("content-type") === expected.content_type &&
    headers.get("content-length") === String(expected.size_bytes);
}
