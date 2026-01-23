# Spec and build

## Configuration
- **Artifacts Path**: {@artifacts_path} → `.zenflow/tasks/{task_id}`

---

## Agent Instructions

Ask the user questions when anything is unclear or needs their input. This includes:
- Ambiguous or incomplete requirements
- Technical decisions that affect architecture or user experience
- Trade-offs that require business context

Do not make assumptions on important decisions — get clarification first.

---

## Workflow Steps

### [x] Step: Technical Specification
<!-- chat-id: 964fa794-2638-4796-890c-04805d59111b -->

**Complexity**: Medium - Well-defined components, some integration complexity
**Specification**: `.zenflow/tasks/new-task-1af6/spec.md`

**Key decisions:**
- Removed all compaction functionality (per user directive - context grows indefinitely)
- Focus on trace viewer, config, caching, and performance optimizations
- No database schema changes required

---

### [ ] Step: Implementation

Implement the task according to the technical specification and general engineering best practices.

1. Break the task into steps where possible.
2. Implement the required changes in the codebase.
3. Add and run relevant tests and linters.
4. Perform basic manual verification if applicable.
5. After completion, write a report to `{@artifacts_path}/report.md` describing:
   - What was implemented
   - How the solution was tested
   - The biggest issues or challenges encountered
