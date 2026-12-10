const TOKEN = /^[A-Za-z0-9._+-]{1,64}$/;

function clean(value: string | undefined) {
  const raw = (value ?? "").trim();
  return TOKEN.test(raw) ? raw : null;
}

/** Version reported by /api/health. APP_VERSION at runtime overrides the build value. */
export function buildInfo() {
  const version = clean(process.env.APP_VERSION) ?? clean(process.env.CALSITE_BUILD_VERSION) ?? "unknown";
  const commit = clean(process.env.CALSITE_BUILD_COMMIT) ?? clean(process.env.COMMIT_REF) ?? clean(process.env.GIT_SHA);
  const builtAt = (process.env.CALSITE_BUILD_TIME ?? "").trim();
  return {
    version,
    commit: commit ? commit.slice(0, 12) : null,
    builtAt: /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(builtAt) ? builtAt : null,
  };
}
