# CI/CD with GitHub Actions: A Hands-On Tutorial

[![CI](https://github.com/SamuelSantos96/cicd-github-actions-tutorial/actions/workflows/ci.yml/badge.svg)](https://github.com/SamuelSantos96/cicd-github-actions-tutorial/actions/workflows/ci.yml)
[![CD](https://github.com/SamuelSantos96/cicd-github-actions-tutorial/actions/workflows/cd.yml/badge.svg)](https://github.com/SamuelSantos96/cicd-github-actions-tutorial/actions/workflows/cd.yml)

**Live demo:** https://cicd-github-actions-tutorial.onrender.com/health

A practical, step-by-step guide to building a **CI/CD pipeline with GitHub Actions**, using a small TypeScript/Node.js REST API as the example project.

By the end you will have a pipeline that **lints, type-checks, tests, audits, builds, packages and tests a Docker image, waits for approval and deploys to production on [Render](https://render.com)**, all triggered by a `git push`.

```
 push / PR ──► CI ──────────────────────────────────────────────┐
              ├─ Lint, format & type-check                      │
              ├─ Tests on Node 22 and 24 (coverage gate ≥ 80%)  ├─► Build
              └─ Dependency audit (security gate)               │
                                                                ┘
 tag v1.2.3 ──► CD ──► CI (reused) ──► Docker image (GHCR) ──► Test image ──► 🔒 approval ──► Render
                                                              smoke test                   smoke test
```

---

## Table of contents

1. [What are CI and CD?](#1-what-are-ci-and-cd)
2. [The example project](#2-the-example-project)
3. [Run it locally](#3-run-it-locally)
4. [GitHub Actions in five concepts](#4-github-actions-in-five-concepts)
5. [Lesson 1: Your first CI workflow](#5-lesson-1-your-first-ci-workflow)
6. [Lesson 2: Tests, gates and safeguards](#6-lesson-2-tests-gates-and-safeguards)
7. [Lesson 3: Continuous Delivery with Docker](#7-lesson-3-continuous-delivery-with-docker)
8. [Lesson 4: Environments and manual approval](#8-lesson-4-environments-and-manual-approval)
9. [Lesson 5: Protecting the main branch](#9-lesson-5-protecting-the-main-branch)
10. [Releasing a new version](#10-releasing-a-new-version)
11. [Deploying to Render](#11-deploying-to-render)
12. [Good practices checklist](#12-good-practices-checklist)
13. [Troubleshooting](#13-troubleshooting)

---

## 1. What are CI and CD?

- **Continuous Integration (CI):** every change pushed to the repository is automatically checked: it is linted, type-checked, tested and built. Problems are found minutes after they are introduced, not weeks later.
- **Continuous Delivery (CD):** every change that passes CI is automatically packaged and deployed to an environment. Production deploys can still wait for a human approval.
- **Continuous Deployment:** like Continuous Delivery, but production deploys happen automatically with no approval step.

The goal is **small, frequent, safe and repeatable** releases.

## 2. The example project

A small task API built with **TypeScript, Express and Jest**, organised in layers so each part is easy to test:

```
src/
├── domain/                 # Pure business rules (no I/O)
│   ├── task.ts
│   └── task-repository.ts  # Port (interface)
├── application/
│   └── task-service.ts     # Use cases
├── infrastructure/
│   ├── in-memory-task-repository.ts  # Adapter
│   └── http/app.ts         # Express routes
└── server.ts               # Composition root
tests/
├── unit/                   # Fast, isolated tests
└── integration/            # HTTP tests with Supertest
```

| Method  | Route                 | Description                                        |
| ------- | --------------------- | -------------------------------------------------- |
| `GET`   | `/health`             | Health check used by the deploy smoke tests        |
| `GET`   | `/tasks`              | List tasks                                         |
| `POST`  | `/tasks`              | Create a task: `{ "title": "Write the pipeline" }` |
| `PATCH` | `/tasks/:id/complete` | Mark a task as done                                |

## 3. Run it locally

```bash
nvm use            # uses the Node version in .nvmrc
npm ci             # install exact versions from package-lock.json
npm run dev        # start with hot reload on http://localhost:3000
```

Run the same checks the pipeline runs:

```bash
npm run lint
npm run format:check
npm run typecheck
npm run test:coverage
npm run build
```

Or run it in Docker:

```bash
docker build -t task-api .
docker run -p 3000:3000 task-api
curl http://localhost:3000/health
```

> **Tip:** if a check passes locally, it should pass in CI. Using `npm ci` and `.nvmrc` keeps both environments identical.

## 4. GitHub Actions in five concepts

| Concept      | What it is                                                                                            | Example in this repo                        |
| ------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **Workflow** | A YAML file in `.github/workflows/`                                                                   | `ci.yml`, `cd.yml`                          |
| **Event**    | What starts a workflow                                                                                | `push`, `pull_request`, a tag, a manual run |
| **Job**      | A group of steps running on a fresh machine (runner). Jobs run in parallel unless linked with `needs` | `quality`, `test`, `build`                  |
| **Step**     | A shell command (`run`) or a reusable action (`uses`)                                                 | `npm ci`, `actions/checkout@v5`             |
| **Runner**   | The virtual machine that executes a job                                                               | `ubuntu-latest`                             |

## 5. Lesson 1: Your first CI workflow

Open [`.github/workflows/ci.yml`](.github/workflows/ci.yml). The key parts:

**When it runs:**

```yaml
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_call: # lets the CD workflow reuse it
```

**A job that checks code quality:**

```yaml
quality:
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v5 # get the code
    - uses: actions/setup-node@v5 # install Node
      with:
        node-version-file: .nvmrc
        cache: npm # cache dependencies between runs
    - run: npm ci
    - run: npm run lint
    - run: npm run format:check
    - run: npm run typecheck
```

**Testing on several Node versions with a matrix:**

```yaml
strategy:
  matrix:
    node: [22, 24]
```

One job definition becomes two parallel jobs, one per version.

**Running jobs in order with `needs`:**

```yaml
build:
  needs: [quality, test, security]
```

`quality`, `test` and `security` run in parallel. `build` only starts if all three pass.

**Two settings worth copying into every workflow:**

```yaml
permissions:
  contents: read # least privilege for the GITHUB_TOKEN

concurrency:
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true # a new push cancels the outdated run
```

## 6. Lesson 2: Tests, gates and safeguards

These three ideas keep broken code out of production:

- **Tests** check that the code works: unit and integration tests with Jest, plus lint, type-check and a dependency audit.
- **Gates** decide whether a change can move forward. A failing step stops the pipeline.
- **Safeguards** are the wider safety net: smoke tests after each deploy, manual approvals, concurrency limits and an easy rollback.

The gates in this pipeline:

| Gate                   | Where                    | Fails when                                                  |
| ---------------------- | ------------------------ | ----------------------------------------------------------- |
| Lint and formatting    | `quality` job            | ESLint errors or unformatted code                           |
| Type-check             | `quality` job            | TypeScript errors                                           |
| Tests                  | `test` job               | Any test fails                                              |
| **Coverage threshold** | `jest.config.js`         | Coverage drops below 80%                                    |
| **Security audit**     | `security` job           | High or critical vulnerabilities in production dependencies |
| **Smoke test**         | `cd.yml`                 | `/health` does not answer after deploy                      |
| **Manual approval**    | `production` environment | A reviewer has not approved                                 |

The coverage gate lives in `jest.config.js`:

```js
coverageThreshold: {
  global: { branches: 80, functions: 80, lines: 80, statements: 80 },
},
```

## 7. Lesson 3: Continuous Delivery with Docker

Open [`.github/workflows/cd.yml`](.github/workflows/cd.yml). It runs when you push a version tag such as `v1.0.0`, or manually from the **Actions** tab.

1. **Reuse CI.** The CD workflow calls the CI workflow, so every deploy goes through exactly the same checks:

   ```yaml
   ci:
     uses: ./.github/workflows/ci.yml
   ```

2. **Build and push a Docker image** to the GitHub Container Registry (GHCR). The built-in `GITHUB_TOKEN` is enough; no extra secrets needed:

   ```yaml
   permissions:
     packages: write
   ```

   The image is tagged with the version (`1.0.0`) and `latest`. The [`Dockerfile`](Dockerfile) uses a **multi-stage build**: it compiles in one stage and copies only the compiled code and production dependencies into a small final image that runs as a non-root user.

3. **Test the image.** The `test-image` job runs the container on the runner and **smoke tests** `/health`. If the image does not start, the pipeline stops before production.

4. **Deploy to Render.** After approval (Lesson 4), the `deploy-production` job calls a Render **deploy hook**, then polls the live `/health` endpoint until it reports the new version. The version comes from `package.json`, so the smoke test proves the new release is really live, not just that the old one is still answering.

## 8. Lesson 4: Environments and manual approval

GitHub **environments** let you add protection rules and secrets per stage.

1. Go to **Settings → Environments** and create `production`.
2. Enable **Required reviewers** and add yourself.
3. Under **Environment secrets**, add `RENDER_DEPLOY_HOOK_URL` (see [Deploying to Render](#11-deploying-to-render)).
4. Optionally, under **Deployment branches and tags**, allow only tags matching `v*`.

Now, when the CD workflow reaches `deploy-production`, it **pauses** until a reviewer clicks **Review deployments → Approve**. This is the manual gate before production. Secrets stored in an environment are only available to jobs that use it.

## 9. Lesson 5: Protecting the main branch

Make CI mandatory before anything is merged:

1. Go to **Settings → Rules → Rulesets** (or **Branches → Add branch protection rule**) for `main`.
2. Enable **Require a pull request before merging**.
3. Enable **Require status checks to pass** and select:
   - `Lint, format & type-check`
   - `Tests (Node 22)` and `Tests (Node 24)`
   - `Dependency audit`
   - `Build`
4. Enable **Block force pushes**.

The checks only appear in the list after CI has run at least once.

The repository also includes:

- [`dependabot.yml`](.github/dependabot.yml), which opens a weekly PR to update npm packages and action versions. Each PR goes through CI.
- [`pull_request_template.md`](.github/pull_request_template.md), a checklist for every PR.

## 10. Releasing a new version

```bash
npm version patch          # 1.0.0 -> 1.0.1, creates a commit and a v1.0.1 tag
git push --follow-tags     # pushes the commit and the tag, which starts CD
```

Then watch it in the **Actions** tab: CI → Docker image → test image → approval → Render → smoke test.

**Rolling back:** in the Render dashboard, open **Events** and click **Rollback** on a previous deploy, or revert the commit and release a new version.

## 11. Deploying to Render

The live demo runs on Render's free plan, using the `Dockerfile`.

**1. Create the service**

In Render, create a **Web Service** from this repository with:

| Setting           | Value                                    |
| ----------------- | ---------------------------------------- |
| Language          | Docker                                   |
| Branch            | `main`                                   |
| Region            | Frankfurt (EU Central)                   |
| Instance type     | Free                                     |
| Health Check Path | `/health`                                |
| Auto-Deploy       | **Off** (GitHub Actions deploys instead) |

Do not set `PORT`: Render provides it and the app reads it.

**2. Connect GitHub Actions to Render**

1. In Render, open the service → **Settings → Deploy Hook** and copy the URL. Treat it as a password: anyone with it can trigger a deploy.
2. In GitHub, open **Settings → Environments → production → Add environment secret**, name it `RENDER_DEPLOY_HOOK_URL` and paste the URL.
3. If your service has a different URL, change `APP_URL` at the top of `cd.yml`.

**Other platforms:** replace the **Trigger Render deploy** step. For example, a VPS over SSH:

```yaml
- name: Deploy over SSH
  uses: appleboy/ssh-action@v1
  with:
    host: ${{ secrets.SSH_HOST }}
    username: ${{ secrets.SSH_USER }}
    key: ${{ secrets.SSH_KEY }}
    script: |
      docker pull ${{ needs.docker.outputs.image }}:${{ needs.docker.outputs.tag }}
      docker rm -f app || true
      docker run -d --name app -p 80:3000 ${{ needs.docker.outputs.image }}:${{ needs.docker.outputs.tag }}
```

## 12. Good practices checklist

- [x] Use `npm ci` and a lock file for reproducible installs
- [x] Pin the Node version (`.nvmrc`) and test on several versions (matrix)
- [x] Cache dependencies (`cache: npm`)
- [x] Least-privilege `permissions` on every workflow
- [x] `concurrency` to cancel outdated CI runs and avoid parallel deploys
- [x] Coverage and security gates
- [x] Reuse CI inside CD (`workflow_call`) instead of duplicating steps
- [x] Test the Docker image before it reaches production
- [x] Smoke test the live service after every deploy, checking the version
- [x] Manual approval before production
- [x] Secrets in GitHub, never in the code
- [x] Dependabot for dependency and action updates

## 13. Troubleshooting

| Problem                                       | Fix                                                                                                       |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `npm ci` fails: lock file out of sync         | Run `npm install` locally and commit `package-lock.json`                                                  |
| `format:check` fails                          | Run `npm run format` and commit                                                                           |
| Push to GHCR is denied                        | Settings → Actions → General → Workflow permissions → **Read and write**                                  |
| Production job never starts                   | It is waiting for approval: open the run and click **Review deployments**                                 |
| `Add the RENDER_DEPLOY_HOOK_URL secret` error | Add the secret to the `production` environment (section 11)                                               |
| Render smoke test times out                   | Check the deploy logs in Render. On the free plan, the first request after idling can take up to a minute |
| Status checks missing in branch protection    | Let CI run once on `main`, then search for them again                                                     |

To get more logs, re-run a failed job with **Enable debug logging**.

---

Practise what you learned with the [exercises](docs/exercises.md).

## License

[MIT](LICENSE)
