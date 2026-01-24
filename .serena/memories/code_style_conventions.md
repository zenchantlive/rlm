# Code Style & Conventions

## TypeScript
- Strict mode enabled
- Use interfaces for data structures
- Export types alongside implementations

## Naming Conventions
- **Files**: kebab-case (e.g., `context-store.ts`, `search-scorer.ts`)
- **Classes**: PascalCase (e.g., `ContextStore`, `SearchScorer`)
- **Interfaces**: PascalCase (e.g., `ContextEntry`, `RunTrace`)
- **Functions/Methods**: camelCase
- **Constants**: camelCase or UPPER_SNAKE_CASE for config

## Code Patterns
- Singleton pattern for database connection (`ContextStore.instance`)
- Clean separation between data layer (`lib/db/`) and business logic
- SQLite with prepared statements
- Append-only context entries (immutable except for specific meta fields)

## Testing
- Test files named `*.test.ts` or `*.spec.ts`
- Co-located with source files (e.g., `context-store.test.ts`)
- Use Vitest for all tests

## ESLint
- Extends: next/core-web-vitals, next/typescript
- Run before committing: `npm run lint`
