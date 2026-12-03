---
description: Skill routing for motion design, Framer Motion, GSAP, Lenis smooth scroll, React Bits
---

## Animation & motion

Several skills compete for this territory. Priority order:

| Intent | Skill |
|---|---|
| Motion principles, timing, curves, fixing an animation that feels off | `motion-design` |
| Animate or polish a UI inside an impeccable-driven design pass | `impeccable` (`reference/animate.md`, via `/impeccable`) |
| Implement in Framer Motion | `genjutsu:cast` (loads its Framer Motion module) |
| Core tweens (to/from/fromTo, easing, stagger) | `gsap-skills:gsap-core` |
| Complex animations, timeline sequencing | `gsap-skills:gsap-timeline` |
| Premium scroll-driven landing page (layered/cinematic hero, scrollytelling, Apple-style) | `nateherk-design:scroll-craft` (plugin `nateherk-design@nateherk`; can generate assets via kie.ai) |
| Scroll-linked animation, pinning | `gsap-skills:gsap-scrolltrigger` |
| GSAP plugins (Flip, Draggable, SplitText, CustomEase) | `gsap-skills:gsap-plugins` |
| GSAP utility functions (clamp, mapRange, wrap...) | `gsap-skills:gsap-utils` |
| GSAP in React (useGSAP, gsap.context) | `gsap-skills:gsap-react` |
| GSAP performance tuning | `gsap-skills:gsap-performance` |
| GSAP in Vue/Svelte | `gsap-skills:gsap-frameworks` |
| Hover, scroll interactivity, wow-factor motion on an existing UI | `genjutsu:cast` |
| Small feedback animations (toggles, success moments) | `dembrandt:micro-interactions` |

### Animation & scroll libraries (install per project, not global)

| Library | Source | Install in a project |
|---|---|---|
| GSAP | https://github.com/greensock/GSAP | `npm i gsap` |
| GSAP skills (installed globally in `~/.claude/skills/gsap-skills`) | https://github.com/greensock/gsap-skills | already present; update by re-copying `skills/` |
| Lenis (smooth scroll) | https://github.com/darkroomengineering/lenis | `npm i lenis` |
| React Bits (copy-in React components) | https://github.com/DavidHDev/react-bits | `npx shadcn@latest add @react-bits/<Name>-TS-TW` or jsrepo |
