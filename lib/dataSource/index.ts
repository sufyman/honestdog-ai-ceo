import type { DataSource } from "./types";
import { filesystemSource } from "./filesystem";
import { gitSource } from "./git";
import { s3Source } from "./s3";

export type { DataSource } from "./types";
export * from "./types";

/**
 * The single seam every surface uses. Env-switched so the same components serve
 * the local demo (filesystem) and a future hosted deploy (git/s3) unchanged.
 */
export function getDataSource(): DataSource {
  switch (process.env.DATA_SOURCE) {
    case "git":
      return gitSource;
    case "s3":
      return s3Source;
    case "filesystem":
    default:
      return filesystemSource;
  }
}
