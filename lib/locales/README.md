Each JSON object uses the stable message IDs from en.json. Translate every value. Preserve {placeholders}, chess notation (e4, Nf7+, PGN), PoyChess and PoyBot. Do not translate user names. UTF-8.

The modules/ files re-export each JSON catalog with a static import. Keep lazy imports in i18n.ts pointed at these modules so the production bundler includes every catalog as a separate JavaScript chunk.
