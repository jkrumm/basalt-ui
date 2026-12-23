Basalt UI now enforces the copy caps on app text: an app label over 4 words, a subtitle or caption over 5, a tooltip over 8 or an info text over 25 fails `basalt-ui lint` and the edit hook refuses it. Cut such text before you upgrade, then run `basalt-ui sync` to take the error level.

The release also fixes legend swatches and the frame checkbox so they use the chip radius, keeps the shown document tab in view on narrow screens, and leaves unused static styling out of built Astro sites.
