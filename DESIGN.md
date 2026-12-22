# FlipSheet Design System

FlipSheet is a friendly, retro playful CSV-to-Excel utility. Its interface follows `flipsheet-ui-reference.html`: teal brand color, warm cream surfaces, gold primary actions, coral accents, rounded panels, and compact readable data tables. Keep the converter as the focus of every screen.

## Color tokens

| Token | Value | Use |
| --- | --- | --- |
| Teal | `#2BA8A2` | Brand, links, selected states |
| Teal dark | `#1E8C86` | Strong text and teal details |
| Teal light | `#3CC4BD` | Hover and soft accents |
| Gold | `#FFD23F` | Main actions and celebratory details |
| Gold dark | `#E6B800` | Hover and depth |
| Coral | `#EF6C4A` | Small emphasis, errors, destructive actions |
| Cream | `#FFF8E7` | Input surfaces and warm decoration |
| Page | `#EFF8F7` | Main background |
| White | `#FFFFFF` | Panels and cards |
| Ink | `#203F3D` | Main text |
| Muted | `#62807D` | Supporting text |
| Line | `#CDE5E2` | Borders and separators |

Use high contrast for text and preserve visible keyboard focus. Do not rely on color alone to communicate an error or selected state.

## Type and layout

- Use the system UI font stack throughout.
- Use bold, compact headings with a slight playful emphasis; keep body text calm and highly readable.
- Center the page content in a column around 960px wide. Use a fluid width with safe side padding on narrow screens.
- Use a consistent 8px spacing rhythm. Section gaps should be more generous than control gaps.
- Main panels are white with a 24px radius, a fine teal-tinted border, and a soft teal-colored shadow.
- Use dashed teal-tinted separators between major sections.
- Keep the conversion preview dense enough to scan while retaining readable cell text and horizontal scrolling on small screens.

## Components

- **Brand and header:** Keep FlipSheet branding simple and prominent. Avoid extra navigation items that compete with the upload action.
- **Primary button:** Gold, pill-shaped, bold dark text, with a restrained gold shadow. Provide clear hover, active, disabled, and focus states.
- **Secondary button:** White or cream surface, teal border and text, pill-shaped.
- **Inputs:** Cream surface, readable labels, rounded corners, and an obvious teal focus ring.
- **Upload area:** Large dashed teal border, centered CSV icon, clear drag-and-drop and file-picker instructions, and a visible per-file and batch-size limit.
- **File cards:** White surfaces with a compact CSV/XLSX marker, filename, metadata, and clear selection state.
- **Status and errors:** Use concise text with an icon or label as well as color. Keep errors close to the control that needs attention.
- **Excel output:** Generate plain workbooks without decorative header fills or frozen panes. The preview communicates exported values, including numeric normalization.

## Page states

1. **Landing:** Brand header, friendly hero and file illustrations, three-step indicator, upload area, privacy statement, three short benefits, and minimal footer.
2. **Workspace:** Selected CSV details, actual data preview, delimiter and encoding controls, output and worksheet settings when applicable, header and auto-fit options, and clear restart and convert actions.
3. **Success:** Brief success illustration, a separate ready-to-download entry for every source CSV, a clear download action, and a way to convert another file. The content must appear as soon as conversion finishes; celebration animation must not delay it.

## Motion and accessibility

- Keep transitions short and purposeful. Use celebration only after a successful conversion.
- Respect `prefers-reduced-motion`; all controls and state changes remain usable without animation.
- Keep keyboard navigation, labels, status announcements, focus visibility, and contrast at accessible levels.
- Avoid excessive motion, gradients, badges, dark generic shadows, and decorative interface elements unrelated to conversion.

## Responsive behavior

- On desktop, use the reference's centered composition and balanced two-column groupings where space permits.
- On tablet and mobile, stack content in reading order, make actions easy to tap, and keep the data preview horizontally scrollable.
- Prevent decorative artwork and long filenames from causing horizontal page overflow.
