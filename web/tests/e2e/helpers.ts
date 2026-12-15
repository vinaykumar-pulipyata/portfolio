import type { Page, TestInfo } from '@playwright/test'

// Small helpers shared by the E2E specs. Deliberately minimal: no page objects, no fixtures.

export type Issue = { kind: string; text: string }

/** Collects everything the page reports that a visitor would call a fault: console errors, page errors, failed requests, HTTP >= 400. */
export function watchPage(page: Page): Issue[] {
  const issues: Issue[] = []
  page.on('console', (m) => {
    if (m.type() === 'error') issues.push({ kind: 'console.error', text: m.text() })
  })
  page.on('pageerror', (e) => issues.push({ kind: 'pageerror', text: e.message }))
  page.on('requestfailed', (r) => issues.push({ kind: 'requestfailed', text: `${r.method()} ${r.url()} - ${r.failure()?.errorText ?? 'failed'}` }))
  page.on('response', (r) => {
    if (r.status() >= 400) issues.push({ kind: `http ${r.status()}`, text: `${r.request().method()} ${r.url()}` })
  })
  return issues
}

/** The issues as readable text, for an assertion message. */
export const describeIssues = (issues: Issue[]) => `the page reported problems:\n${issues.map((i) => `  ${i.kind}: ${i.text}`).join('\n')}`

/** Waits for a page call at most `ms`; used only for best-effort diagnostics after a failure, when the page may be frozen or closed. */
export async function within<T>(work: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([work.catch(() => undefined), new Promise<undefined>((resolve) => (timer = setTimeout(() => resolve(undefined), ms)))])
  } finally {
    clearTimeout(timer)
  }
}

/** Attaches the observations as `<name>-observations.json` and prints one `[<name> <project>] {...}` line; call it from a `finally` so a failure still reports. */
export async function attachObservations(testInfo: TestInfo, name: string, data: unknown) {
  await testInfo.attach(`${name}-observations.json`, { body: JSON.stringify(data, null, 2), contentType: 'application/json' })
  console.log(`[${name} ${testInfo.project.name}] ${JSON.stringify(data)}`)
}
