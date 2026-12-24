// The environment variables the code reads. Declaring them keeps `process.env.NAME` (the form Next
// documents as inlined for NEXT_PUBLIC_*) legal under noPropertyAccessFromIndexSignature.
declare namespace NodeJS {
  interface ProcessEnv {
    readonly NEXT_PUBLIC_AUTH_ENABLED?: string;
    readonly NEXT_PUBLIC_GIT_SHA?: string;
    readonly NEXT_PUBLIC_APP_VERSION?: string;
    // next.config.ts sets it for the build's own workers.
    NEXT_PUBLIC_BUILD_ID?: string;
    readonly NEXT_RUNTIME?: 'nodejs' | 'edge';
    readonly PRISMOS_DB?: string;
    readonly PRISMOS_DB_TOKEN?: string;
    readonly PRISMOS_VERCEL_ANALYTICS?: string;
    readonly PRISMOS_SITE_URL?: string;
    readonly PRISMOS_OWNER_EMAIL?: string;
    readonly PRISMOS_TRUSTED_IP_HEADER?: string;
    readonly BETTER_AUTH_SECRET?: string;
    readonly BETTER_AUTH_URL?: string;
    readonly GIT_SHA?: string;
    readonly VERCEL?: string;
    readonly VERCEL_GIT_COMMIT_SHA?: string;
    readonly CI?: string;
    readonly PLAYWRIGHT_BASE_URL?: string;
    readonly PLAYWRIGHT_CHROMIUM_PATH?: string;
  }
}
