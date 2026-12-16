import { join } from 'node:path'
import { test } from '@playwright/test'

export function screenshotPath(filename: string) {
  const directory = process.env.PLAYWRIGHT_ARTIFACTS_DIR
  return directory ? join(directory, filename) : test.info().outputPath(filename)
}
