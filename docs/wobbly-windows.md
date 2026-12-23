# Wobbly Windows

Research: KDE KWin's Wobbly Windows effect, inspected from the upstream source on GitHub:
https://github.com/KDE/kwin/blob/master/src/plugins/wobblywindows/wobblywindows.cpp

KWin uses a 4×4 spring-driven control grid, a constrained grabbed point, stiffness and drag, and a bicubic Bézier surface to deform composited window geometry. The window continues oscillating after release until velocity/acceleration settle. This is not a rigid rotation or a CSS keyframe shake.

This project's independently written implementation follows that technique: 16 two-dimensional control masses, spring coupling, damping, a Bézier-weighted pointer constraint, a fixed 120 Hz integration step, and a smooth surface. Since browser DOM windows cannot be submitted directly to KWin's OpenGL tessellator, a small displacement texture and SVG displacement filter deform the actual live DOM (including text and embedded content). No screenshots, duplicated controls, or stale window replicas. This is a browser adaptation, not the native KWin compositor. No upstream source code is copied.

The logical rectangle remains independent of surface deformation. Dragging uses actual clamped position deltas and unfiltered layout dimensions, never rotated bounding boxes. Opening animations cannot override dragged transforms; maximize saves the normal rectangle before changing classes; restore and viewport changes clamp the rectangle to the work area. Cancel, lost pointer capture, minimize, maximize, close, resizing, and disabling the effect clear its transient state. Released springs converge and stop scheduling frames; effect resources are allocated lazily and disposed on window close.

Settings: Appearance & Style → Animations → Wobbly Windows. Disabled by default; uses existing Apply/Reset and local settings persistence. Both the accessibility setting and OS reduced-motion preference take precedence. Session animation speed does not change physics.
