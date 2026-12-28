# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: control-tower.spec.js >> Agentic SDLC Control Tower (Stage 3 Preview Gate) >> supports audited Pause all control action and ticket drawer
- Location: tests/e2e/control-tower.spec.js:16:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: /Audit log/i })

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - banner [ref=e4]:
    - heading "Agentic SDLC Control Tower" [level=1] [ref=e11]
    - group "Dashboard filters" [ref=e12]:
      - generic [ref=e13]:
        - generic [ref=e14]: Project filter
        - combobox "Project filter" [ref=e15] [cursor=pointer]:
          - 'option "Project: All" [selected]'
          - 'option "Project: Payments"'
          - 'option "Project: Checkout"'
          - 'option "Project: Platform"'
      - generic [ref=e16]:
        - generic [ref=e17]: Team filter
        - combobox "Team filter" [ref=e18] [cursor=pointer]:
          - 'option "Team: All" [selected]'
          - 'option "Team: Payments"'
          - 'option "Team: Checkout"'
          - 'option "Team: Core"'
      - generic [ref=e19]:
        - generic [ref=e20]: Time range filter
        - combobox "Time range filter" [ref=e21] [cursor=pointer]:
          - option "Last 7 days"
          - option "Last 30 days" [selected]
          - option "Last 90 days"
    - generic [ref=e22]:
      - generic [ref=e23]: Illustrative sample data
      - status [ref=e24]: Autonomy PAUSED
      - button "▶ Resume all" [active] [ref=e26] [cursor=pointer]
  - tablist "Control tower views" [ref=e27]:
    - tab "Control Tower" [selected] [ref=e28] [cursor=pointer]
    - tab "Pipeline & Gates" [ref=e29] [cursor=pointer]
    - tab "Agents & Security" [ref=e30] [cursor=pointer]
  - main [ref=e31]:
    - region "Delivery and cost metrics" [ref=e32]:
      - article [ref=e33]:
        - generic [ref=e34]: Tickets in flight
        - generic [ref=e35]: "23"
        - generic [ref=e36]: 7 building · 5 in gates
      - article [ref=e37]:
        - generic [ref=e38]: Autonomous completion
        - generic [ref=e39]: 72%
        - generic [ref=e40]: ▲ 6 pts vs prior 30 d
      - article [ref=e41]:
        - generic [ref=e42]: Lead time, ticket → prod
        - generic [ref=e43]: 6.4 h
        - generic [ref=e44]: median · ▼ 1.9 h
      - article [ref=e45]:
        - generic [ref=e46]: Deployment frequency
        - generic [ref=e47]: 9.4 /day
        - generic [ref=e48]: all services
      - article [ref=e49]:
        - generic [ref=e50]: Change failure rate
        - generic [ref=e51]: 3.1%
        - generic [ref=e52]: ▼ 0.8 pts · 4 rollbacks
      - article [ref=e53]:
        - generic [ref=e54]: Failed deploy recovery
        - generic [ref=e55]: 18 min
        - generic [ref=e56]: median, auto-rollback
      - article [ref=e57]:
        - generic [ref=e58]: Cost per done ticket
        - generic [ref=e59]: $11.80
        - generic [ref=e60]: 2.1 M tokens avg
    - generic [ref=e61]:
      - region "Live flow board" [ref=e62]:
        - generic [ref=e63]:
          - heading "Live flow board" [level=2] [ref=e64]
          - generic [ref=e65]: 24 tickets · loop counter shows used / budget
        - generic [ref=e66]:
          - generic "Refine (4)" [ref=e67]:
            - generic [ref=e68]:
              - generic [ref=e69]: Refine
              - generic [ref=e70]: "4"
            - generic [ref=e71]:
              - button "PAY-440 T1 Q&A with PO" [ref=e72] [cursor=pointer]:
                - generic [ref=e73]:
                  - generic [ref=e74]: PAY-440
                  - generic [ref=e75]: T1
                - generic [ref=e76]: Q&A with PO
              - button "PAY-442 T0 drafting AC" [ref=e79] [cursor=pointer]:
                - generic [ref=e80]:
                  - generic [ref=e81]: PAY-442
                  - generic [ref=e82]: T0
                - generic [ref=e83]: drafting AC
              - button "CHK-209 T1 awaiting PRD" [ref=e86] [cursor=pointer]:
                - generic [ref=e87]:
                  - generic [ref=e88]: CHK-209
                  - generic [ref=e89]: T1
                - generic [ref=e90]: awaiting PRD
              - button "PLT-108 T0 AC ready" [ref=e93] [cursor=pointer]:
                - generic [ref=e94]:
                  - generic [ref=e95]: PLT-108
                  - generic [ref=e96]: T0
                - generic [ref=e97]: AC ready
          - generic "Plan (3)" [ref=e100]:
            - generic [ref=e101]:
              - generic [ref=e102]: Plan
              - generic [ref=e103]: "3"
            - generic [ref=e104]:
              - button "PAY-441 T0 ADR drafted" [ref=e105] [cursor=pointer]:
                - generic [ref=e106]:
                  - generic [ref=e107]: PAY-441
                  - generic [ref=e108]: T0
                - generic [ref=e109]: ADR drafted
              - 'button "PAY-436 T2 impact: 4 svc" [ref=e112] [cursor=pointer]':
                - generic [ref=e113]:
                  - generic [ref=e114]: PAY-436
                  - generic [ref=e115]: T2
                - generic [ref=e116]: "impact: 4 svc"
              - 'button "CHK-205 T1 impact: 2 svc" [ref=e119] [cursor=pointer]':
                - generic [ref=e120]:
                  - generic [ref=e121]: CHK-205
                  - generic [ref=e122]: T1
                - generic [ref=e123]: "impact: 2 svc"
          - generic "Build (7)" [ref=e126]:
            - generic [ref=e127]:
              - generic [ref=e128]: Build
              - generic [ref=e129]: "7"
            - generic [ref=e130]:
              - button "PAY-431 T1 loop 2/5" [ref=e131] [cursor=pointer]:
                - generic [ref=e132]:
                  - generic [ref=e133]: PAY-431
                  - generic [ref=e134]: T1
                - generic [ref=e135]: loop 2/5
              - button "PAY-433 T1 loop 1/5" [ref=e138] [cursor=pointer]:
                - generic [ref=e139]:
                  - generic [ref=e140]: PAY-433
                  - generic [ref=e141]: T1
                - generic [ref=e142]: loop 1/5
              - button "PAY-437 T0 loop 1/5" [ref=e145] [cursor=pointer]:
                - generic [ref=e146]:
                  - generic [ref=e147]: PAY-437
                  - generic [ref=e148]: T0
                - generic [ref=e149]: loop 1/5
              - button "CHK-201 T1 loop 3/5" [ref=e152] [cursor=pointer]:
                - generic [ref=e153]:
                  - generic [ref=e154]: CHK-201
                  - generic [ref=e155]: T1
                - generic [ref=e156]: loop 3/5
              - button "CHK-204 T0 loop 1/5" [ref=e159] [cursor=pointer]:
                - generic [ref=e160]:
                  - generic [ref=e161]: CHK-204
                  - generic [ref=e162]: T0
                - generic [ref=e163]: loop 1/5
              - button "PLT-102 T1 loop 2/5" [ref=e166] [cursor=pointer]:
                - generic [ref=e167]:
                  - generic [ref=e168]: PLT-102
                  - generic [ref=e169]: T1
                - generic [ref=e170]: loop 2/5
              - button "PLT-105 T1 loop 2/5" [ref=e173] [cursor=pointer]:
                - generic [ref=e174]:
                  - generic [ref=e175]: PLT-105
                  - generic [ref=e176]: T1
                - generic [ref=e177]: loop 2/5
          - generic "Gates (5)" [ref=e180]:
            - generic [ref=e181]:
              - generic [ref=e182]: Gates
              - generic [ref=e183]: "5"
            - generic [ref=e184]:
              - button "PAY-427 T1 CI 3/8" [ref=e185] [cursor=pointer]:
                - generic [ref=e186]:
                  - generic [ref=e187]: PAY-427
                  - generic [ref=e188]: T1
                - generic [ref=e189]: CI 3/8
              - button "PAY-405 T1 CI 8/8" [ref=e192] [cursor=pointer]:
                - generic [ref=e193]:
                  - generic [ref=e194]: PAY-405
                  - generic [ref=e195]: T1
                - generic [ref=e196]: CI 8/8
              - button "PAY-420 T1 CI 2/8" [ref=e199] [cursor=pointer]:
                - generic [ref=e200]:
                  - generic [ref=e201]: PAY-420
                  - generic [ref=e202]: T1
                - generic [ref=e203]: CI 2/8
              - button "CHK-199 T0 CI 1/8" [ref=e206] [cursor=pointer]:
                - generic [ref=e207]:
                  - generic [ref=e208]: CHK-199
                  - generic [ref=e209]: T0
                - generic [ref=e210]: CI 1/8
              - button "PLT-099 T1 CI 2/8" [ref=e213] [cursor=pointer]:
                - generic [ref=e214]:
                  - generic [ref=e215]: PLT-099
                  - generic [ref=e216]: T1
                - generic [ref=e217]: CI 2/8
          - generic "Approval (2)" [ref=e220]:
            - generic [ref=e221]:
              - generic [ref=e222]: Approval
              - generic [ref=e223]: "2"
            - generic [ref=e224]:
              - button "PAY-422 T2 waiting 2 h" [ref=e225] [cursor=pointer]:
                - generic [ref=e226]:
                  - generic [ref=e227]: PAY-422
                  - generic [ref=e228]: T2
                - generic [ref=e229]: waiting 2 h
              - button "PAY-418 T2 waiting 20 m" [ref=e232] [cursor=pointer]:
                - generic [ref=e233]:
                  - generic [ref=e234]: PAY-418
                  - generic [ref=e235]: T2
                - generic [ref=e236]: waiting 20 m
          - generic "Deploy (2)" [ref=e239]:
            - generic [ref=e240]:
              - generic [ref=e241]: Deploy
              - generic [ref=e242]: "2"
            - generic [ref=e243]:
              - button "PAY-415 T1 canary 50%" [ref=e244] [cursor=pointer]:
                - generic [ref=e245]:
                  - generic [ref=e246]: PAY-415
                  - generic [ref=e247]: T1
                - generic [ref=e248]: canary 50%
              - button "PAY-412 T0 staging" [ref=e251] [cursor=pointer]:
                - generic [ref=e252]:
                  - generic [ref=e253]: PAY-412
                  - generic [ref=e254]: T0
                - generic [ref=e255]: staging
          - generic "Blocked (1)" [ref=e258]:
            - generic [ref=e259]:
              - generic [ref=e260]: Blocked
              - generic [ref=e261]: "1"
            - button "PAY-398 T1 flaky E2E" [ref=e263] [cursor=pointer]:
              - generic [ref=e264]:
                - generic [ref=e265]: PAY-398
                - generic [ref=e266]: T1
              - generic [ref=e267]: flaky E2E
      - region "Agent activity" [ref=e270]:
        - generic [ref=e271]:
          - heading "Agent activity" [level=2] [ref=e272]
          - tablist "Activity view" [ref=e273]:
            - tab "Live (8)" [selected] [ref=e274] [cursor=pointer]
            - tab "Audit log (1)" [ref=e275] [cursor=pointer]
        - list [ref=e276]:
          - listitem [ref=e277]:
            - generic [ref=e278]: 17:27
            - generic [ref=e279]:
              - strong [ref=e280]: Operator
              - text: · Global kill switch engaged; all autonomous runs paused
          - listitem [ref=e281]:
            - generic [ref=e282]: 20:04
            - generic [ref=e283]:
              - strong [ref=e284]: Coder
              - text: ·
              - button "PAY-431" [ref=e285] [cursor=pointer]
              - text: pushed fix for 2 SonarQube issues
          - listitem [ref=e286]:
            - generic [ref=e287]: 20:03
            - generic [ref=e288]:
              - strong [ref=e289]: CodeRabbit
              - text: ·
              - button "PAY-427" [ref=e290] [cursor=pointer]
              - text: approved, 3 threads resolved
          - listitem [ref=e291]:
            - generic [ref=e292]: 20:02
            - generic [ref=e293]:
              - strong [ref=e294]: Trivy
              - text: ·
              - button "PAY-420" [ref=e295] [cursor=pointer]
              - text: high CVE cleared by dependency bump
          - listitem [ref=e296]:
            - generic [ref=e297]: 20:00
            - generic [ref=e298]:
              - strong [ref=e299]: Argo Rollouts
              - text: ·
              - button "PAY-415" [ref=e300] [cursor=pointer]
              - text: canary 50%, analysis passed
          - listitem [ref=e301]:
            - generic [ref=e302]: 19:58
            - generic [ref=e303]:
              - strong [ref=e304]: Orchestrator
              - text: ·
              - button "PAY-398" [ref=e305] [cursor=pointer]
              - text: "escalated: flaky E2E ×3"
          - listitem [ref=e306]:
            - generic [ref=e307]: 19:55
            - generic [ref=e308]:
              - strong [ref=e309]: Refiner
              - text: ·
              - button "PAY-440" [ref=e310] [cursor=pointer]
              - text: asked the PO 2 clarifying questions
          - listitem [ref=e311]:
            - generic [ref=e312]: 19:52
            - generic [ref=e313]:
              - strong [ref=e314]: Test author
              - text: ·
              - button "PAY-433" [ref=e315] [cursor=pointer]
              - text: added 6 Gherkin-mapped failing tests
      - region "Spend by agent" [ref=e316]:
        - generic [ref=e317]:
          - heading "Spend by agent" [level=2] [ref=e318]
          - generic [ref=e319]: 30 days
        - table [ref=e320]:
          - rowgroup [ref=e321]:
            - row [ref=e322]:
              - columnheader "Agent" [ref=e323]
              - columnheader "Tokens" [ref=e324]
              - columnheader "Cost" [ref=e325]
          - rowgroup [ref=e326]:
            - row [ref=e327]:
              - cell "Coder" [ref=e328]
              - cell "130 M" [ref=e329]
              - cell "$780" [ref=e330]
            - row [ref=e331]:
              - cell "Test author" [ref=e332]
              - cell "48 M" [ref=e333]
              - cell "$250" [ref=e334]
            - row [ref=e335]:
              - cell "QA / E2E" [ref=e336]
              - cell "24 M" [ref=e337]
              - cell "$140" [ref=e338]
            - row [ref=e339]:
              - cell "Reviewer" [ref=e340]
              - cell "22 M" [ref=e341]
              - cell "$110" [ref=e342]
            - row [ref=e343]:
              - cell "Security fixer" [ref=e344]
              - cell "12 M" [ref=e345]
              - cell "$70.00" [ref=e346]
            - row [ref=e347]:
              - cell "Refiner" [ref=e348]
              - cell "7.0 M" [ref=e349]
              - cell "$45.00" [ref=e350]
            - row [ref=e351]:
              - cell "Architect" [ref=e352]
              - cell "9.0 M" [ref=e353]
              - cell "$41.00" [ref=e354]
          - rowgroup [ref=e355]:
            - row [ref=e356]:
              - rowheader "Total" [ref=e357]
              - cell "252 M" [ref=e358]
              - cell "$1,436" [ref=e359]
    - region "Gate and agent analytics" [ref=e360]:
      - article [ref=e361]:
        - generic [ref=e362]:
          - heading "Done tickets per week" [level=2] [ref=e363]
          - generic [ref=e364]: last 12 weeks
        - generic [ref=e365]:
          - generic [ref=e366]: Autonomous
          - generic [ref=e368]: Human-assisted
          - strong [ref=e370]: 31 done, 23 autonomous
        - img "Stacked weekly throughput rising from 14 to 31 done tickets" [ref=e371]:
          - 'generic "W1: 7 autonomous, 7 human-assisted" [ref=e372]': W1
          - 'generic "W2: 8 autonomous, 8 human-assisted" [ref=e377]': W2
          - 'generic "W3: 9 autonomous, 7 human-assisted" [ref=e382]': W3
          - 'generic "W4: 11 autonomous, 8 human-assisted" [ref=e387]': W4
          - 'generic "W5: 13 autonomous, 7 human-assisted" [ref=e392]': W5
          - 'generic "W6: 15 autonomous, 7 human-assisted" [ref=e397]': W6
          - 'generic "W7: 16 autonomous, 8 human-assisted" [ref=e402]': W7
          - 'generic "W8: 17 autonomous, 7 human-assisted" [ref=e407]': W8
          - 'generic "W9: 19 autonomous, 8 human-assisted" [ref=e412]': W9
          - 'generic "W10: 21 autonomous, 7 human-assisted" [ref=e417]': W10
          - 'generic "W11: 22 autonomous, 7 human-assisted" [ref=e422]': W11
          - 'generic "W12: 23 autonomous, 8 human-assisted" [ref=e427]': W12
      - article [ref=e432]:
        - generic [ref=e433]:
          - heading "First-pass rate by gate" [level=2] [ref=e434]
          - generic [ref=e435]: 30 days
        - list [ref=e436]:
          - listitem [ref=e437]:
            - generic [ref=e438]: Build + tests
            - generic [ref=e441]: 74%
          - listitem [ref=e442]:
            - generic [ref=e443]: CodeRabbit
            - generic [ref=e446]: 61%
          - listitem [ref=e447]:
            - generic [ref=e448]: SonarQube gate
            - generic [ref=e451]: 79%
          - listitem [ref=e452]:
            - generic [ref=e453]: Semgrep
            - generic [ref=e456]: 88%
          - listitem [ref=e457]:
            - generic [ref=e458]: Trivy
            - generic [ref=e461]: 92%
          - listitem [ref=e462]:
            - generic [ref=e463]: E2E preview
            - generic [ref=e466]: 83%
          - listitem [ref=e467]:
            - generic [ref=e468]: Canary analysis
            - generic [ref=e471]: 97%
      - article [ref=e472]:
        - generic [ref=e473]:
          - heading "CI loops per merged PR" [level=2] [ref=e474]
          - generic [ref=e475]: n = 120 · median 2 · p90 5
        - img "Histogram of CI iterations before green, median 2, p90 5" [ref=e476]:
          - 'generic "1 iteration(s): 34 PRs" [ref=e477]': "1"
          - 'generic "2 iteration(s): 30 PRs" [ref=e481]': "2"
          - 'generic "3 iteration(s): 22 PRs" [ref=e485]': "3"
          - 'generic "4 iteration(s): 14 PRs" [ref=e489]': "4"
          - 'generic "5 iteration(s): 8 PRs" [ref=e493]': "5"
          - 'generic "6 iteration(s): 5 PRs" [ref=e497]': "6"
          - 'generic "7 iteration(s): 3 PRs" [ref=e501]': "7"
          - 'generic "8+ iteration(s): 4 PRs" [ref=e505]': 8+
      - article [ref=e509]:
        - generic [ref=e510]:
          - heading "Needs attention" [level=2] [ref=e511]
          - generic [ref=e512]: 4 open
        - list [ref=e513]:
          - listitem [ref=e514]:
            - button "PAY-398 · Agent blocked checkout E2E flaky after 3 retries" [ref=e515] [cursor=pointer]:
              - generic [aria-hidden] [ref=e516]: ✕
              - generic [ref=e517]:
                - generic [ref=e518]: PAY-398 · Agent blocked
                - generic [ref=e519]: checkout E2E flaky after 3 retries
          - listitem [ref=e520]:
            - button "PAY-422 · Tier 2 approval DB migration waiting 2 h for owner" [ref=e521] [cursor=pointer]:
              - generic [aria-hidden] [ref=e522]: "!"
              - generic [ref=e523]:
                - generic [ref=e524]: PAY-422 · Tier 2 approval
                - generic [ref=e525]: DB migration waiting 2 h for owner
          - listitem [ref=e526]:
            - button "PAY-405 · budget 85% used 8 of 8 CI loops, same test failing" [ref=e527] [cursor=pointer]:
              - generic [aria-hidden] [ref=e528]: "!"
              - generic [ref=e529]:
                - generic [ref=e530]: PAY-405 · budget 85% used
                - generic [ref=e531]: 8 of 8 CI loops, same test failing
          - listitem [ref=e532]:
            - generic [ref=e533]:
              - generic [aria-hidden] [ref=e534]: "!"
              - generic [ref=e535]:
                - generic [ref=e536]: Semgrep first-pass ▼ 9 pts
                - generic [ref=e537]: new rule set; review agent guide
```

# Test source

```ts
  1  | import { expect, test } from '@playwright/test'
  2  | import AxeBuilder from '@axe-core/playwright'
  3  | 
  4  | test.describe('Agentic SDLC Control Tower (Stage 3 Preview Gate)', () => {
  5  |   test('renders KPIs, flow board, and passes accessibility scan', async ({ page }) => {
  6  |     await page.goto('/')
  7  |     await expect(page.getByRole('heading', { name: 'Agentic SDLC Control Tower' })).toBeVisible()
  8  |     await expect(page.getByText('Tickets in flight')).toBeVisible()
  9  |     await expect(page.getByText('Live flow board')).toBeVisible()
  10 | 
  11 |     // Accessibility check (WCAG 2.1 A/AA)
  12 |     const accessibilityResults = await new AxeBuilder({ page }).analyze()
  13 |     expect(accessibilityResults.violations).toEqual([])
  14 |   })
  15 | 
  16 |   test('supports audited Pause all control action and ticket drawer', async ({ page }) => {
  17 |     await page.goto('/')
  18 | 
  19 |     await page.getByRole('button', { name: /Pause all/i }).click()
  20 |     await expect(page.getByText(/Autonomy PAUSED/i)).toBeVisible()
  21 | 
> 22 |     await page.getByRole('button', { name: /Audit log/i }).click()
     |                                                            ^ Error: locator.click: Test timeout of 30000ms exceeded.
  23 |     await expect(page.getByText(/Global kill switch engaged/i)).toBeVisible()
  24 | 
  25 |     await page.getByRole('button', { name: /PAY-422/i }).click()
  26 |     await expect(page.getByRole('dialog')).toBeVisible()
  27 |     await expect(page.getByRole('button', { name: /Approve \(T2\)/i })).toBeVisible()
  28 |   })
  29 | 
  30 |   test('navigates between Control Tower, Pipeline & Gates, and Agents & Security', async ({
  31 |     page,
  32 |   }) => {
  33 |     await page.goto('/')
  34 | 
  35 |     await page.getByRole('tab', { name: /Pipeline & Gates/i }).click()
  36 |     await expect(page.getByText(/Five stages of checks/i)).toBeVisible()
  37 | 
  38 |     await page.getByRole('tab', { name: /Agents & Security/i }).click()
  39 |     await expect(page.getByText(/Six layers, one governance rail/i)).toBeVisible()
  40 |     await expect(page.getByText(/A specialised agent for every job/i)).toBeVisible()
  41 | 
  42 |     await expect(page).toHaveScreenshot('agents-and-security.png', {
  43 |       fullPage: false,
  44 |       maxDiffPixelRatio: 0.03,
  45 |     })
  46 |   })
  47 | })
  48 | 
```