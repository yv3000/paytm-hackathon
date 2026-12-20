import path from 'node:path';
import { fileURLToPath } from 'node:url';
export default { distDir: process.env.RESTOCK_NEXT_DIR || ".next", ...(process.env.RESTOCK_STATIC_EXPORT === "1" ? { output: "export" } : {}), devIndicators: false, outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)) };
