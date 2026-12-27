export const starterMarkdown = `# Welcome to your workspace

Write Markdown on one side and see the finished page on the other, as you type.

> Your writing stays in this browser. Nothing is uploaded.

## A few useful things

- **Bold**, _italic_, and ~~strikethrough~~
- [Links](https://www.markdownguide.org) and images
- Task lists, tables, maths, code, and diagrams

| Feature | Ready |
| :-- | :--: |
| Live preview | ✅ |
| Saved as you type | ✅ |
| Light and dark | ✅ |

- [x] Try editing this document
- [ ] Share something worth reading

## Code

${'```'}ts
const greeting = 'Hello, Markdown!'
console.log(greeting)
${'```'}

## Images and maths

![A soft geometric landscape](${import.meta.env.BASE_URL}sample-image.svg)

Einstein's equation: $E = mc^2$

$$
\\int_0^1 x^2\\,dx = \\frac{1}{3}
$$

## Diagram

${'```'}mermaid
flowchart LR
  Write[Write Markdown] --> Preview[See it rendered]
  Preview --> Share[Copy or export]
${'```'}
`
