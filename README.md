# Lorenzo Cilia Portfolio

Automotive photography and design by Lorenzo Cilia.

## Preview the site

1. Extract the source ZIP to a folder.
2. Open the extracted `lorenzo-cilia-portfolio` folder in VS Code.
3. Open `index.html` in Chrome, Edge, or another browser. Keep the HTML, assets, and gallery folders together.

The standalone browser preview is also available as a single HTML download. Open that file directly to review the work.

To run a local server, open a terminal in the project folder and run `npm run dev` with Node.js and Python installed, then open [localhost:8000](http://localhost:8000).

## Edit the work

The download includes every gallery and design project with web-sized image files. You can change the introduction, email, and social links in `portfolio.json`.

`portfolio.json` holds the featured homepage artwork, photography shoots, and design projects. The first image in each entry is its cover. The Photography page is at `photography/index.html` and the Design Portfolio page is at `design/index.html`. The photography cards use 3:4 crops, and the photo viewer loads the full compositions. Design images retain their original proportions.

Edit the page templates in `scripts/build.mjs`, styling in `styles.css`, and interactions, including the homepage line and letter motion, in `site.js`. Run `npm run build` to rebuild the static pages. There are no npm dependencies to install.

## Set the public URL

Enter your public URL in `portfolio.json` and run `npm run build`. The build generates canonical links, social sharing metadata, and an image sitemap. The project includes `robots.txt` and `llms.txt`.
