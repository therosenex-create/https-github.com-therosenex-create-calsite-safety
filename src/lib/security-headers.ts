/**
 * Page CSP. With a nonce, modern browsers ignore 'unsafe-inline' for scripts.
 * Styles keep 'unsafe-inline' because this release does not nonce every style tag.
 * The fallback without a nonce is used only if middleware did not run.
 */
export function contentSecurityPolicyFor(nonce?: string) {
  const script = nonce
    ? `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`
    : "script-src 'self' 'unsafe-inline'";
  return [
    "default-src 'self'",
    script,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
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
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  // Browsers ignore HSTS over plain HTTP, so local development is unaffected. No preload: that is hard to undo.
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];
