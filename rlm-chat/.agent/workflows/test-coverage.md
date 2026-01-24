---
description: Check test coverage before marking tasks complete
---

# Test Coverage Check

Verify test coverage for modified files before completing any task.

## Usage

Run this after implementing a feature to validate test coverage.

## Workflow

// turbo-all

### 1. Run Tests with Coverage

```bash
cd rlm-chat
npx vitest run --coverage
```

### 2. Check Results

The coverage report shows:
- **Statements**: Lines executed
- **Branches**: Conditional paths taken
- **Functions**: Functions called
- **Lines**: Source lines executed

### 3. Coverage Thresholds

For new code, target:
- **80%+ statement coverage** for core logic
- **100% function coverage** for public APIs
- **60%+ branch coverage** for error handling paths

### 4. Missing Tests Indicators

If coverage is low, check for:
- [ ] Missing happy path test
- [ ] Missing error/exception test
- [ ] Missing edge case test (null, empty, boundary values)
- [ ] Missing async/timeout test

### 5. Quick Coverage Commands

```bash
# Full coverage report
npx vitest run --coverage

# Coverage for specific file
npx vitest run --coverage src/lib/module/my-file.ts

# Watch mode with coverage
npx vitest --coverage
```

## Pass Criteria

Before marking a task complete:
- [ ] All tests pass
- [ ] New code has corresponding tests
- [ ] Coverage report reviewed
- [ ] No uncovered critical paths

## Notes

- Bun test runner doesn't support native modules (better-sqlite3)
- Use `npx vitest run` for full coverage with native modules
- Coverage files are in `coverage/` directory (gitignored)
