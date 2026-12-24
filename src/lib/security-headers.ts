import { analyticsEnabled } from "./analytics";

/**
 * Page CSP. With a nonce, modern browsers ignore 'unsafe-inline' for scripts.
 * Styles keep 'unsafe-inline' because this release does not nonce every style tag.
 * The fallback without a nonce is used only if the proxy (middleware) did not run.
 * Cloudflare Web Analytics hosts are added only when a token is configured.
 */
export function contentSecurityPolicyFor(nonce?: string) {
  const analytics = analyticsEnabled();
  const script = nonce
    ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${analytics ? " https://static.cloudflareinsights.com" : ""}`
    : `script-src 'self' 'unsafe-inline'${analytics ? " https://static.cloudflareinsights.com" : ""}`;
  const connect = analytics
    ? "connect-src 'self' https://cloudflareinsights.com https://static.cloudflareinsights.com"
    : "connect-src 'self'";
  return [
    "default-src 'self'",
    script,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    connect,
    "worker-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    // Stripe-hosted Checkout and the customer portal are reached by redirect after a form post.
    "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
    "object-src 'none'",
  ].join("; ");
}

export const contentSecurityPolicy = contentSecurityPolicyFor();

export const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  // Browsers ignore HSTS over plain HTTP, so local development is unaffected. No preload: that is hard to undo.
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Other sites may not embed our responses. COEP require-corp is deliberately not set: it would
  // block any cross-origin asset without CORP headers and gains nothing without SharedArrayBuffer.
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
];
