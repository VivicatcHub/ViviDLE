# Contributing to ViviDLE

Thanks for your interest! 🎉

## Workflow

> [!IMPORTANT]
> Please **open a pull request** — don't push directly to `main`.

1. Fork the repo and create a branch: `git checkout -b feat/my-feature`
2. Make your changes and check that the project still builds / runs:
   ```sh
   npm install
   npm run typecheck
   npm test
   npm run build
   ```
3. Commit following the convention below.
4. Open a pull request describing **what** you changed and **why**.

## Commit convention

This project uses [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <short description>
```

| Type       | Use for                                   |
| ---------- | ----------------------------------------- |
| `feat`     | a new feature                             |
| `fix`      | a bug fix                                 |
| `docs`     | documentation only                        |
| `style`    | formatting, no code change                |
| `refactor` | code change that is neither fix nor feat  |
| `perf`     | performance improvement                   |
| `test`     | adding or fixing tests                    |
| `chore`    | tooling, dependencies, config             |

Examples:

```
feat(onepiece): add Egghead characters
fix(classic): arrow on ordinal attributes
docs(readme): update screenshots
```

## Adding or fixing data

Character data lives in `public/data/<universe>/`. Fix a single value by hand, or rerun the wiki
pipeline in [`scripts/data/`](scripts/data/README.md). Either way, `npm test` checks the datasets
(unique ids, difficulties, ordinal values, translations) before you open the pull request.

Use the universe as the scope: `fix(naruto): …`, `feat(onepiece): …`.

## Reporting a bug

Open an issue with steps to reproduce, what you expected and what happened.
