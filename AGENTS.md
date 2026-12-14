# Implement FlipSheet — CSV to Excel Converter

Build a complete, production-ready CSV to Excel converter web application named **FlipSheet**.

## Source of Truth

Before implementing anything, thoroughly read:

- `@DESIGN.md` — the primary design system and visual rules.
- `@flipsheet-ui-reference.html` — the exact UI implementation reference.

The HTML reference is not merely inspiration. It is the visual implementation target.

Reproduce its layout, component hierarchy, typography, colors, spacing, border radii, colored shadows, illustrations, buttons, tables, and overall visual composition as closely as possible.

Do not redesign, reinterpret, or replace the reference with a generic SaaS interface.

## Technical Requirements

Use the existing project stack where appropriate. For a new project, prefer:

- SvelteKit
- TypeScript
- Bun
- Shadcn Svelte, documentation: `@.agents/skills/shadcn-svelte`

The entire conversion process must run client-side.

Do not implement authentication, authorization, login, registration, user accounts, databases, backend APIs, or server-side file storage.

## UI Implementation

Implement all three states from the HTML reference:

### 1. Initial State

- Navigation header with FlipSheet branding.
- Retro-playful hero section.
- CSV and XLSX decorative illustrations.
- Three-step conversion indicator.
- Drag-and-drop upload area.
- Gold primary CTA.
- Privacy information.
- Three benefit cards.
- Minimal footer.

### 2. Conversion Workspace

- Selected file information.
- Actual CSV data preview.
- Row and column counts.
- Delimiter selection with automatic detection.
- Encoding selection.
- Custom output filename.
- Custom worksheet name.
- First-row-as-header option.
- Auto-fit column width option.
- Start over and Convert to Excel buttons.

### 3. Success State

- Success illustration with subtle celebratory animation.
- Generated XLSX file information.
- Download Excel button.
- Convert another file button.

Keep all three states within the same page.

## Functional Requirements

Implement actual CSV parsing and XLSX generation.

Support:

- Drag-and-drop and native file selection.
- Comma, semicolon, tab, and pipe delimiters.
- Quoted fields and multiline values.
- UTF-8 BOM and supported alternative encodings.
- Empty cells and missing values.
- Leading-zero preservation.
- Long numeric identifiers without precision loss.
- Safe and conservative data type inference.
- Configurable worksheet names.
- Excel header formatting.
- Automatic column width adjustment.
- File validation and meaningful error messages.
- Loading and conversion progress states.
- Web Workers where appropriate for expensive processing.
- Excel row and column limit validation.

Treat formula-like CSV values as plain text by default. Never silently modify the original data.

Do not use mock data in the final implementation.

## Design Constraints

- Follow the HTML reference as closely as possible.
- Preserve the retro-playful visual identity.
- Use teal as the primary brand color.
- Use gold for primary actions.
- Use coral for destructive actions and selected decorative accents.
- Use cream-colored input surfaces.
- Use pill-shaped CTA buttons.
- Use dashed section dividers.
- Use brand-colored shadows instead of generic dark shadows.
- Keep the data preview professional and readable.
- Maintain responsive layouts across desktop, tablet, and mobile.
- Respect reduced-motion preferences.
- Ensure accessible keyboard navigation and text contrast.

Avoid generic AI-generated design patterns, excessive gradients, unnecessary badges, glassmorphism, excessive animations, sidebars, and unrelated dashboard components.

Do not add features that are unrelated to CSV-to-Excel conversion.

## Implementation Rules

1. Inspect the existing project before making changes.
2. Extract reusable design tokens from the reference.
3. Build reusable and maintainable UI components.
4. Implement the complete conversion workflow.
5. Remove the prototype-only state switcher and sample data.
6. Validate all functional requirements.
7. Compare the rendered implementation against the HTML reference.
8. Refine visual differences until the implementation closely matches the reference.
9. Run type checking, linting, testing, and production build.
10. Fix all discovered errors before completing the task.

Do not stop after creating a landing page or static UI. Deliver the complete working application.

Prioritize visual fidelity, data integrity, privacy, performance, and maintainability.
