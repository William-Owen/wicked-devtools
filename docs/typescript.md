# TypeScript base config

`config/tsconfig.base.json` holds the language and strictness settings every project shares:

- **Language:** ES2024 target and library; `module: preserve` with `moduleResolution: bundler` (code that a bundler or Node's type stripping runs); every file a module.
- **What Node and bundlers can run as is:** `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly` (no enums, namespaces or parameter properties), `allowImportingTsExtensions`.
- **Strictness:** `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noFallthroughCasesInSwitch`.
- `resolveJsonModule` and `skipLibCheck`.

How a project builds (`noEmit` or declaration output, `outDir`, `composite` for project references), its `types`, `jsx` and DOM library stay in the project's files.

## Integrate

```bash
pnpm add -D typescript
```

In the project's root tsconfig (or its shared base, in a monorepo):

```json
{
  "extends": "wicked-devtools/config/tsconfig.base.json",
  "compilerOptions": {
    "noEmit": true,
    "types": ["node"]
  },
  "include": ["src", "*.config.ts"]
}
```

A browser app adds `"lib": ["es2024", "dom", "dom.iterable"]` and `"jsx": "react-jsx"`. Code run by plain Node without a bundler (a CLI, say) sets `"module": "nodenext"` and `"moduleResolution": "nodenext"`.

`extends` takes the package path directly: TypeScript resolves it from `node_modules`. Options the project sets replace the shared ones, and `${configDir}` in the project's own file still means that file's folder.

## Check the wiring

`tsc --showConfig -p <project>` prints the resolved options: `strict`, `exactOptionalPropertyTypes` and the rest must be there. When moving an existing project over, compare the output before and after; it should not change unless the project chose to.
