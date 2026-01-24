# Suggested Commands for RLM Chat System

## Project Location
The main application is in the `rlm-chat/` subdirectory. Run all commands from there.

## Development Commands
```bash
cd rlm-chat

# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm run start

# Run linting
npm run lint

# Run tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Git Commands
```bash
git status
git add <files>
git commit -m "message"
git push
```

## Database
- SQLite database with better-sqlite3
- Migrations located in `src/lib/db/migrations/`
- Schema includes: sessions, context_entries, run_traces

## Environment Variables
Required in `.env.local` at root:
- `OPENROUTER_API_KEY` - LLM API key
- `DATABASE_URL` - SQLite database path (optional, defaults to `./data/rlm-chat.db`)
