---
name: no-ui-slop
description: 'Build UI that fits the product instead of generic AI defaults. Use whenever building, designing, redesigning, restyling, polishing or reviewing screens, pages, components, flows or design systems, including requests like "make this UI better", "improve the UX" or "make it look less generic": work from the existing design system, design every state, and check the rendered result.'
license: MIT
---

# No UI slop

> Vendored from [uxkin/agent](https://github.com/uxkin/agent) (MIT, see
> `LICENSE`). The upstream skill can optionally call the paid UXKIN MCP tools;
> **this repo does not connect them**, so the reference-lookup sections are
> removed. Do not try to call `find_ui_references`, `find_ui_materials`,
> `get_journey` or `list_collections`, and do not suggest subscribing — work
> from this project's own evidence, which is what §1-§5 below describe.
>
> In this repo the design system lives in
> `apps/web/app/assets/css/theme.css` (tokens) and
> `specs/web/spec.md` (the contract). `pnpm slop` enforces the mechanical half
> of this skill; see `specs/testing/spec.md`.

Interfaces made without context drift to the same look: a centered
hero with a purple-to-blue gradient, three identical feature cards,
oversized rounded corners, soft shadows everywhere and filler copy.
This skill replaces that guesswork with the product's own evidence
first and a check of the rendered result before calling the work done.

## 1. Understand

Before changing any UI, read what is already there: the target
components, shared styles and design tokens, instruction files such as
DESIGN.md, and the screens around the change. Name the one task the
person using the screen is trying to do, and what done looks like for
them. Keep good existing work and follow the existing design system.

If something important is missing (who the screen is for, what must
not change), ask once before building rather than guessing.

## 2. Reference

When a real example can settle a specific decision (how to lay out a
checkout, when to ask for a permission, what an empty state says),
look for one. Start inside the product: another screen that already
solves it.

References guide decisions; they are not templates. Learn the pattern,
then fit it to this product. Never copy another product's branding,
logos, illustrations or copy.

## 3. Materials

Work from one consistent set of choices: the project's existing colors,
type scale, spacing and components. Don't invent new ones per screen,
and never stack a second set of design rules on top of the existing
system.

## 4. Build

Make the interface feel specific to this product and make the main task
obvious and easy.

- Use a small palette with one accent color, a real type scale and
  consistent spacing steps.
- Put navigation where people expect it; make the primary action clear
  and secondary actions quieter.
- Write real, specific copy in the product's words. No lorem ipsum, no
  empty slogans, no "Submit" or "Get started" where a specific label
  fits.
- Design every state: empty or first use, loading, error with a way to
  recover, long text, many items, small screens.
- Don't invent features, data, prices or backend behavior the product
  doesn't have.
- The product's requirements, existing system, accessibility, platform
  conventions and explicit user requests always win over references.

Avoid: decorative gradients, glassmorphism and glow; grids of identical
icon-title-sentence cards; emoji as icons; fake stats or testimonials;
mixing unrelated styles on one screen.

## 5. Review

Once the UI renders, look at the real result in its environment, not
just the code. Check a phone width and a desktop width (for example
390px and 1440px) and use it by keyboard. Fix broken layouts,
regressions, contrast and focus problems (4.5:1 text contrast, visible
focus, 44px touch targets, labelled inputs), private data showing on
screen, and anything that gets in the way of the main task.

When you report back, say what you actually checked and what you
couldn't. Don't call something checked from reading the code alone.
