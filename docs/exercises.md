# Exercises

Each exercise shows one part of the pipeline in action. Work on a new branch and open a pull request so you can watch CI react.

```bash
git checkout -b exercise-1
```

## 1. Break a test

In `src/domain/task.ts`, change `TITLE_MAX_LENGTH` from `120` to `10`. Push and open a PR.

**Expected:** the `Tests` jobs fail, `Build` is skipped and, with branch protection on, the PR cannot be merged. Revert the change.

## 2. Trigger the coverage gate

Add a new exported function to `src/domain/task.ts` without a test, for example a `renameTask` function with a few `if` branches.

**Expected:** tests pass but the job fails because coverage drops below 80%. Write a test for it and push again.

## 3. Trigger the lint and format gates

Add an unused variable and some badly formatted code to any file in `src/`.

**Expected:** the `Lint, format & type-check` job fails. Fix it locally with `npm run lint` and `npm run format`.

## 4. Add a Node version to the matrix

In `ci.yml`, add a new Node version to `matrix.node`.

**Expected:** one more `Tests (Node X)` job runs in parallel.

## 5. Release your first version

Set up the `production` environment with yourself as a required reviewer and the `RENDER_DEPLOY_HOOK_URL` secret (see Lesson 4 and section 11 of the README). Then:

```bash
npm version minor
git push --follow-tags
```

**Expected:** the CD workflow runs CI, pushes a Docker image to GHCR (visible under **Packages** on your profile), tests the image, waits for your approval and deploys to Render. The final job only passes once `/health` reports the new version.

## 6. Make the smoke test fail

On a branch, change the `/health` route in `src/infrastructure/http/app.ts` to `/healthz`. Run the CD workflow manually from that branch (Actions → CD → Run workflow).

**Expected:** CI passes, the image is built, but `Test Docker image` fails at the smoke test, so production is never reached. This is a safeguard catching a problem that tests did not.

## 7. Add a new job (challenge)

Add an `e2e` job to `ci.yml` that builds the Docker image, runs it and checks that `POST /tasks` returns `201`. Make `build` depend on it.

## 8. Add a staging environment (challenge)

Create a second Render service (for example `cicd-github-actions-tutorial-staging`), a `staging` environment in GitHub with its own deploy hook secret, and a `deploy-staging` job that runs before `deploy-production`. Production should only start if staging passes its smoke test.
