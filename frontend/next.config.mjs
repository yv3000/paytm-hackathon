import path from 'node:path';
import { fileURLToPath } from 'node:url';
export default { devIndicators: false, outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)) };
