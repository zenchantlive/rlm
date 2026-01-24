# RLM Chat System Documentation

## Project Description

The RLM (Recursive Language Model) Chat System is a Next.js application that implements a novel pattern where context grows with each conversation turn and is stored externally. The root LLM never receives full context in its prompt but accesses it through a sandboxed REPL environment, bounded outputs, and controlled sub-agent calls. This enables scalable conversations with unlimited context while maintaining security and performance.

Key features include:
- External context storage (SQLite) with append-only entries
- Sandboxed REPL operations for controlled context access
- Sub-agent system for processing context chunks
- Level 1 indexing for efficient term-based search
- Automatic context compaction and summarization
- Real-time UI with Server-Sent Events
- Developer trace inspector for debugging

## File Structure

The project is organized as follows:

- `.kiro/specs/rlm-chat-system/` - Project specifications and design documents
  - `requirements.md` - Comprehensive requirements document
  - `design.md` - Architecture and data layer design
  - `tasks.md` - Task definitions
- `.github/` - GitHub workflows and agent configurations
- `.claude/` - Claude AI assistant configurations
- `.gemini/` - Gemini AI assistant configurations
- `rlm-chat/` - Main application directory (initially empty)

## Running the Project

The application is built with Next.js. To set up and run:

1. Install dependencies: `npm install` (or `yarn install`)
2. Configure environment variables (see `.env.example` for reference)
3. Run development server: `npm run dev`
4. Build for production: `npm run build`
5. Start production server: `npm start`

## Development Notes

- The project uses SQLite for persistent storage
- Context entries are append-only and include types: `doc_chunk`, `turn_user`, `turn_assistant`, `summary`, `index_v1`, `system_meta`
- The root agent operates through REPL tool calls rather than receiving full context
- Sub-agents process specific context chunks with bounded outputs
- Automatic compaction triggers when context exceeds thresholds (2 million characters, 500 entries, or 50 turns)
- Indexing creates snapshots every 10 turns for efficient search
