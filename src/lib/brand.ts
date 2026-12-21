/** User-facing product name. Do not use this for the repo, env vars, database tables, or Stripe ids. */
export const PRODUCT_NAME = "FieldBrim";

/** Public product domain. DNS may still point at the Netlify host until cutover. */
export const PRODUCT_DOMAIN = "fieldbrim.com";

/** Public privacy contact. Also the address for deletion requests from people who cannot sign in. */
export const PRIVACY_EMAIL = "info@rosenex.co";

/**
 * Typed confirmation for the only member of a workspace that has a live Stripe subscription.
 * Kept in English on purpose so the check does not depend on the locale.
 */
export const WORKSPACE_DELETE_PHRASE = "DELETE WORKSPACE";
