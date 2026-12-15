import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Package version read from package.json at runtime.
 * Works from both src/utils (dev) and dist/utils (published build),
 * since both are two levels below the package root.
 */
export const PACKAGE_VERSION: string = (
  JSON.parse(
    readFileSync(join(__dirname, '..', '..', 'package.json'), 'utf8'),
  ) as { version: string }
).version;
