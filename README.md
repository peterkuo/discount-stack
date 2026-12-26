# Discount Stacker

Calculate real-world stacked discounts — percent off, spend-X-save-Y thresholds (repeatable or single-use), fixed coupons, free-gift thresholds, top-up gaps, and tax-included vs pre-tax totals — 100% offline in your browser.

> Official site (pending initial GitHub Pages publication): `https://peterkuo.github.io/discount-stack/` · Shared catalog: `https://peterkuo.github.io/webApps/`

## Features

- **Stacked Discount Order**: Combine `% off` (with min spend & cap), `Spend X, Save Y` (with optional repeat-per-tier & cap), fixed coupons, and free-gift thresholds. Reorder layers with `↑` / `↓` and see the live impact of each step.
- **Better-Order Finder**: Automatically detects when a different layer order yields a lower final price (e.g., applying a 15% discount before a spend-$1,000-save-$100 coupon vs after) and lets you apply it in one tap.
- **Tax Mode Switching**: Toggle cleanly between **Tax included**, **Pre-tax (+ tax)**, and **No tax** with custom tax rates.
- **Threshold & Top-Up Check**: Shows every unmet threshold (and the next repeat tier), how much more you need to add, and the net extra cost after unlocked savings.
- **Free Gift Honesty**: Free gifts never deduct from your actual cash total. Toggle *Count in effective %* if you want their estimated value reflected in the effective discount rate.
- **Side-by-Side Comparison & JSON Backup**: Save multiple carts to compare (auto-highlights the lowest price), copy clean text summaries, copy shareable `#s=` formula links, and export/import JSON backups.
- **18 Languages**: Automatic browser primary-language detection (with English fallback), RTL layout for Arabic, and localized `折` notation for Traditional and Simplified Chinese.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/discount-stack/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user prices, coupons, and actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. Both modes can use their last complete copy offline. Clearing site data can remove cached versions.

With the page focused, use `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a self-contained single HTML file that never auto-updates. Download again after updating the website for a newer version.

For iPhone and iPad, use Safari's Share menu → Add to Home Screen. For Android phones and tablets, open Chrome's menu → Install or Add to Home screen.

## Version history

Open Help (`?`) and expand **Version history** while online to open or download archived fixed versions. Initial release `v001` starts with an empty archive list (`[]`).

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root.

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open [the local preview](http://127.0.0.1:4173/). A different port can be passed as the last argument. Note that `v001 · Beta` is currently locally verified and awaiting initial GitHub repository creation and Pages deployment.

## Privacy

100% local and offline. Your prices, coupons, tax rates, and saved comparisons are stored only in your browser's `localStorage` and never leave your device.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they'll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
