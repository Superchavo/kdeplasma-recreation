Plymouth Spinner theme — original artwork by Jakub Steiner (jimmac).

Upstream project: https://gitlab.freedesktop.org/plymouth/plymouth
Source mirror used: https://github.com/hexxyan/Plymouth/tree/debian/themes/spinner

The original throbber-0001.png through throbber-0030.png are retained here unchanged, in their original order. Each frame is 32 × 32 pixels. The frames rotate clockwise.

../spinner-strip.png places these 30 RGBA frames side by side; CSS steps through them. Durations alternate between 66 and 67 ms and total exactly 2000 ms per cycle, matching THROBBER_DURATION=2.0 in src/libply-splash-graphics/ply-throbber.c. Plymouth schedules animation updates at 30 fps and chooses frames using elapsed time over this two-second cycle. No additional CSS rotation, easing, resizing or color filters are applied.

Source timing: https://github.com/hexxyan/Plymouth/blob/debian/src/libply-splash-graphics/ply-throbber.c
Theme configuration: https://github.com/hexxyan/Plymouth/blob/debian/themes/spinner/spinner.plymouth.desktop

License: COPYING from the source repository is included as LICENSE-GPL-2.0.txt.
