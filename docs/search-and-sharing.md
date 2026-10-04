# Search and sharing

The public page is `https://koutian.is-a.dev/Ozaki-9th/`. The GitHub repository and its README remain private, so the published page carries the searchable description.

The page includes an HTML title, description, canonical URL, visible game description and desktop requirements before JavaScript runs. The same description remains on the start screen. Social metadata uses the user-selected key art, labeled as key art in the README. The gameplay gallery includes the user-provided meteor screenshot plus airlock, departure, Himalayan descent and skiing captures. The lead artwork source is https://pbs.twimg.com/media/HTvWQ8iXoAAk55l?format=jpg&name=large.

The title describes the game naturally: space jumping, wingsuit flight and skiing in a browser. Keep page copy useful to players rather than repeating keyword lists. Do not add invented reviews, ratings or player counts.

## After publication

1. Verify the HTTPS homepage, game assets, social image and `sitemap.xml` return successfully.
2. In Google Search Console, use a verified property for this domain or the project URL prefix, submit `https://koutian.is-a.dev/Ozaki-9th/sitemap.xml`, and inspect the homepage URL. Request indexing once the live page is confirmed. This requires access to the owner's Search Console account.
3. Check the rendered title and description in Search Console and preview the link on the platforms used for the player test. Search engines and social platforms can choose different snippets or retain cached previews.
4. Follow issue #11 to test real gameplay clips and first-player interest. Record the traffic source with each test and compare starts and sharing rather than impressions alone.

The sitemap lists only the preferred root URL; `ninth.html` points to the same canonical URL. A project-level `robots.txt` would not control this domain: crawlers read `https://koutian.is-a.dev/robots.txt`. Changes to that file belong to the domain-root site.

Publication and metadata do not guarantee indexing, ranking or sharing. Update the social image when the visible game changes and keep all absolute URLs aligned if the domain changes.

References: [Google's JavaScript SEO guidance](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), [descriptions and snippets](https://developers.google.com/search/docs/appearance/snippet), and [sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
