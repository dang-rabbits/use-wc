## Tech Stack

- TypeScript is used for development
- vanilla JavaScript is preferred but Lit.dev web components can be used to reuse common patterns like decorators
- Lit reactive controllers live in `src/controllers`, one `<name>-controller.ts` per controller
- unit tests live in a component's folder with a .test.ts extension and use Playwright for itneractions

## Vite+ Tooling

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, but it invokes Vite through `vp dev` and `vp build`.

### Vite+ Workflow

`vp` is a global binary that handles the full development lifecycle. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

#### Start

- create - Create a new project from a template
- migrate - Migrate an existing project to Vite+
- config - Configure hooks and agent integration
- staged - Run linters on staged files
- install (`i`) - Install dependencies
- env - Manage Node.js versions

#### Develop

- dev - Run the development server
- check - Run format, lint, and TypeScript type checks
- lint - Lint code
- fmt - Format code
- test - Run tests

#### Execute

- run - Run monorepo tasks
- exec - Execute a command from local `node_modules/.bin`
- dlx - Execute a package binary without installing it as a dependency
- cache - Manage the task cache

#### Build

- build - Build for Storybook docs
- pack - Build libraries
- preview - Preview production build

#### Manage Dependencies

Vite+ automatically detects and wraps the underlying package manager such as pnpm, npm, or Yarn through the `packageManager` field in `package.json` or package manager-specific lockfiles.

- add - Add packages to dependencies
- remove (`rm`, `un`, `uninstall`) - Remove packages from dependencies
- update (`up`) - Update packages to latest versions
- dedupe - Deduplicate dependencies
- outdated - Check for outdated packages
- list (`ls`) - List installed packages
- why (`explain`) - Show why a package is installed
- info (`view`, `show`) - View package information from the registry
- link (`ln`) / unlink - Manage local package links
- pm - Forward a command to the package manager

#### Maintain

- upgrade - Update `vp` itself to the latest version

These commands map to their corresponding tools. For example, `vp dev --port 3000` runs Vite's dev server and works the same as Vite. `vp test` runs JavaScript tests through the bundled Vitest. The version of all tools can be checked using `vp --version`. This is useful when researching documentation, features, and bugs.

### Common Pitfalls

- **Using the package manager directly:** Do not use pnpm, npm, or Yarn directly. Vite+ can handle all package manager operations.
- **Always use Vite commands to run tools:** Don't attempt to run `vp vitest` or `vp oxlint`. They do not exist. Use `vp test` and `vp lint` instead.
- **Running scripts:** Vite+ built-in commands (`vp dev`, `vp build`, `vp test`, etc.) always run the Vite+ built-in tool, not any `package.json` script of the same name. To run a custom script that shares a name with a built-in command, use `vp run <script>`. For example, if you have a custom `dev` script that runs multiple services concurrently, run it with `vp run dev`, not `vp dev` (which always starts Vite's dev server).
- **Do not install Vitest, Oxlint, Oxfmt, or tsdown directly:** Vite+ wraps these tools. They must not be installed directly. You cannot upgrade these tools by installing their latest versions. Always use Vite+ commands.
- **Use Vite+ wrappers for one-off binaries:** Use `vp dlx` instead of package-manager-specific `dlx`/`npx` commands.
- **Import JavaScript modules from `vite-plus`:** Instead of importing from `vite` or `vitest`, all modules should be imported from the project's `vite-plus` dependency. For example, `import { defineConfig } from 'vite-plus';` or `import { expect, test, vi } from 'vite-plus/test';`. You must not install `vitest` to import test utilities.
- **Type-Aware Linting:** There is no need to install `oxlint-tsgolint`, `vp lint --type-aware` works out of the box.

### CI Integration

For GitHub Actions, consider using [`voidzero-dev/setup-vp`](https://github.com/voidzero-dev/setup-vp) to replace separate `actions/setup-node`, package-manager setup, cache, and install steps with a single action.

```yaml
- uses: voidzero-dev/setup-vp@v1
  with:
    cache: true
- run: vp check
- run: vp test
```

### Review Checklist for Agents

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to validate changes.

## Strings

- user-facing text that `Intl` can't provide (accessible names, titles, placeholders) is declared in a flat `<tag-name>.strings.json` file next to the component, named after the component's tag, passed to `LocalizedElement(UseLocaleElement, strings)`; an element that is part of another component sets `static localeRoot = "<root-tag>"` and shares the root's strings file (e.g. `use-gridrow` uses `use-grid.strings.json`; the date and week pickers inherit `use-calendar` from `UseCalendarBase`), typed by `src/i18n/catalog.ts`, which is generated and ignored by git (`pack` and CI generate it; run `vp run generate-strings` locally to create or refresh it for editor types and `tsc`), and resolved with `this.string(key, parameters)`; never hardcode it in templates or `setAttribute` calls
- the `use-wc/no-hardcoded-strings` lint rule (`lint/use-wc-plugin.mjs`) enforces this in `src/elements`

## Light DOM

- the author's light DOM belongs to the author: morphing libraries (Turbo morph, idiomorph, htmx, Livewire, Alpine morph) and framework re-renders strip any attribute or element the server didn't render, so an element must keep working after that happens
- state goes in the shadow DOM, `ElementInternals` (`role`, ARIA properties, custom states) or properties; never insert elements into the light DOM (render fallback content in a slot instead)
- there are two exceptions; one is `announce()` (`src/utils/announce.ts`), which adds a shared `<use-announce>` to `<body>`, and to the open modal `<dialog>`, since a modal silences every live region outside it; elements announce status messages through it (WCAG 4.1.3) instead of rendering their own live region
- the other is `toast()` (`src/utils/toast.ts`), which adds its `<use-toast>` to the page's `<use-toaster>`, or to one it adds to `<body>` and to the open modal `<dialog>`, because `use-pattern.alert` is styled from the page's stylesheet; it only ever removes toasts it added, and puts back the ones a morph strips
- an attribute that has to sit on an author's node (such as `aria-expanded` on a trigger `<button>`, or `slot` on an adopted child) is written only through `LightDomAttributesController` (`src/controllers/light-dom-attributes-controller.ts`), which records it in the owned-attribute registry that the `use-wc/morph` hooks (`src/morph/morph.ts`) read so morphing libraries leave it alone, and puts back the node's own value on release; never call `setAttribute`, `toggleAttribute`, `.slot =` or `.id =` on author nodes directly, and never skip re-applying because the node is the same one, so an attribute stripped without a hook comes back the next time the element looks
- roving tabindex counts too: `tabindex` on an author node goes through the controller (`release` puts back the author's own value, so no marker attribute is needed), and an element's own focusability uses `delegatesFocus` or a focusable element in its shadow root where it can, otherwise the controller on `this`
- an id reference to or from an author node (`aria-controls`, `aria-activedescendant`, `aria-describedby`) uses element reflection through the same controller (`setReferences`, or `includeReferences` to add to what's already there), never a generated id
- a reflected string property with a default is declared with `@defaultedProperty("default") declare name: Type;` (`src/utils/defaulted-property.ts`), so the default is written once, never written to the host, and a stripped attribute falls back to it instead of `null`; CSS treats a missing attribute as the default (`[selectmode]:not([selectmode="none"])`)
- an element that adopts author nodes tests itself with the helpers in `src/utils/morph-test-helpers.ts` (`removeAttributes`, `replaceWithClone`, `morph`) and checks it still works afterwards, both through a hook (`morph(element, markup, idiomorphCallbacks)`) and through what the element recovers by itself without one; `accessibilityInfo` (`src/utils/accessibility-test-helpers.ts`) reads role and state set through `ElementInternals` from the accessibility tree

## Styling

- component CSS exists in the component file directly in the `css` prop
- design system CSS live in the `src/styles` directory

## Code Style

- do not add inline comments
- Code should be easily readable by humans, use full names instead of shorthand or abbreviations for variables. Things like "buttons" instead of "btns" or "value" instead of "v"

## Storybook

- story descriptions are JSDoc docblocks above the story declaration, never `parameters.docs.description.story`

## Git Workflow

- never work, commit, or push directly on `main` or `pre`; always create a branch from `pre` first
- use conventional commits for commit messages with lowercase types and scopes
- PRs should go to the `pre` branch instead of `main` branch
- before committing, these commands should pass successfully: `vp run build`, `vp test`, and `vp lint`
- run `vp check --fix` and `vp run analyze` at the end of each session
- if the change is tied to an issue, include the issue ID in the branch name
- an issue ID never goes in a commit title or in the body of a PR description — it always belongs in a footer, as `Resolves #XXX`, `Closes #XXX`, or `Fixes #XXX` (whichever fits the issue better), placed last in the commit message or PR description
- PR descriptions must follow the structure in `.github/pull_request_template.md` (currently Why / How / Notes); drop a section's headline entirely if it has nothing under it (e.g. no Notes) rather than leaving it empty

## Agents

- features implemented by a Claude agent should be built in the main checkout, not a separate git worktree
