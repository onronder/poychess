declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    BUCKET?: R2Bucket;
    POYCHESS_CODE_KEY?: string;
    POYCHESS_ADMIN_ID?: string;
  }
}
