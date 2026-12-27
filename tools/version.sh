#!/bin/sh
# Run this after changing anything in assets/, before you commit.
# It stamps the css, js, icon and share picture links with a code made from the file's contents, so phones
# never show a new page with an old, saved copy of them.
cd "$(dirname "$0")/.." || exit 1
for f in style.css part.js quote.js favicon.svg share.jpg; do
  v=$(sha256sum "assets/$f" | cut -c1-8)
  sed -i "s#assets/$f\(?v=[0-9a-f]*\)\{0,1\}\"#assets/$f?v=$v\"#" index.html quote.html
done
grep -ho 'assets/[a-z]*\.[a-z]*?v=[0-9a-f]*' index.html quote.html
