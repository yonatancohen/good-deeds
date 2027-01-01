# Design system: Plush

Source of truth for values: `lib/colors.ts`, `lib/cardDepth.ts`, `lib/classColors.ts`.

## Idea
A jar that fills with furry pompoms, one per point. The jar **is** the progress bar.
The purple pompom from the app icon is the mascot.

## Palette
| Role | Token | Value |
|---|---|---|
| Public ground, links, spinners | `brand` | `#8A35BA` |
| Lip under orchid | `brandDeep` | `#571A7C` |
| Headers, class page ground | `lilac` | `#E3CBF3` |
| Main buttons, selected pills | `primary` | `#FFB81C` |
| Text on marigold, mint, lilac | `primaryDark` | `#3B1054` |
| Goal action | `mint` | `#35CFAB` |
| Goal tile | `peach` | `#FFD36B` |
| Body text | `text` | `#2A0B3D` |

- Never use `primary` as text or icon colour on a light surface: use `brand`.
- Text on marigold, mint and class colours is always plum, never white.

## Type
- Headings and numbers: Fredoka (`Fredoka_600SemiBold`, `Fredoka_700Bold`).
- Everything else: Assistant. Import `Text` / `TextInput` from `@/components/Text`; it picks the file from `fontWeight`.
- Both fonts draw Hebrew. Check that before adding another.

## Depth
- Pressable things sit on a solid darker lip (`DepthShell`), and sink onto it when pressed.
- The lip colour comes from the face colour: `lipColor(face)`.

## Motion
- Lists enter with a small overshoot, 70 ms apart (`StaggeredItem`).
- New points fall into the open jar. Tapping shakes it; dragging tilts it on web.
- Reduced motion: jars are drawn at rest and nothing bobs.

## Rules
- No dark mode. No emoji as icons.
- Text contrast at least 4.5:1, touch targets at least 44 px.
- Wrap scores such as "34 / 50" with `scoreText()` so they do not flip in Hebrew.
