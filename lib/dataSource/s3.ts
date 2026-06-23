import { makeStubSource } from "./stub";

/**
 * Phase 3 (hosted): read the metric + state JSON from S3, written by a tiny sync
 * job. The repo already leans on S3 manifests for system signals, so this fits.
 */
export const s3Source = makeStubSource("s3");
