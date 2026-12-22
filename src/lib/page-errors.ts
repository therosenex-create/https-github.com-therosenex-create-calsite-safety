import { notFound, redirect } from "next/navigation";
import { isAppError } from "./errors";

/** Map service errors from a server page onto a non-500 response. */
export function rethrowPageError(error: unknown): never {
  if (isAppError(error) && error.code === "not_found") notFound();
  if (isAppError(error) && (error.code === "forbidden" || error.code === "subscription_inactive")) {
    redirect("/app");
  }
  throw error;
}
