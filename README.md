# Bottingham Web

The marketing site and interactive village run entirely in the browser. The demo uses sample tasks. Desktop downloads link to the latest public Bottingham-Releases release.

## Cloudflare Pages

Import ManTreeJoe/Bottingham-Web using the GitHub integration. Select main for production, None for the framework preset and public for the build output directory. Leave the build command blank. Enable automatic production deployments and branch previews. No tokens or backend services are needed in the repository.

Edit public/index.html for copy, public/realm.css for styles and public/realm.js for animation and demo logic. Check a preview before merging to main. For local development run `python3 -m http.server 8000 --directory public`.

Keep the desktop application, personal data and credentials out of this repository.
