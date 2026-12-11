# u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d

[![u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d?utm_source=github&utm_medium=readme&utm_campaign=u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)
[![Rank](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/daviddika/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/rank.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)
[![Reward](https://make.fun/badge/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/daviddika/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d/reward.svg)](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d?utm_source=github&utm_medium=readme&utm_campaign=u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d)

An entry for [One Image: The Fridge at 3 A.M.](https://make.fun/bounty/u-nenkmaulana98-ops-one-image-the-fridge-at-3-a-m-fff7da1d) on make.fun: one PNG, the inside of a fridge at 3 a.m. where the food lives its secret night life, judged in pairs on instant thumbnail readability, a concrete fridge-night story told by the food itself, composition and craft, and originality.

## The image

The last pizza slice is the DJ. Headphones over its crust, eyes closed in the groove, both hands on the vinyl records of a purple deck — while the milk carton, a fried egg, a pickle and the broccoli dance on the shelf below, arms up. The fridge bulb glows top-left, the wall clock reads exactly 3:00, and dim jars sit on the top shelf. No words: the party is the story, readable in two seconds at thumbnail size.

## How it works

`main.ts` (Node.js 22, standard library only, no network, no random, no clock) rasterises the scene from hand-written scanline shapes (polygons, ellipses, capsules, arcs) at 2x supersampling, box-downsamples to 1024x1024, and encodes a PNG with `zlib` — no image assets, no external dependencies. It writes `/output/entry.png`, or `$MAKEFUN_OUTPUT_DIR/entry.png` when that variable is set, and refuses to write an image over the 1 MiB gate cap. The scene is fixed, so both sandbox runs produce byte-identical output.

## Run it

```sh
node main.ts
```

Or write to a directory of your choice:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
ls -lh /tmp/out/entry.png
```

## License

MIT — see [LICENSE](LICENSE).
