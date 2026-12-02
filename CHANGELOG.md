# Changelog

## [0.1.1](https://github.com/lukassto/birka/compare/v0.1.0...v0.1.1) (2026-12-02)


### Bug fixes

* keep the home page layout shift at zero on the CI runner ([#7](https://github.com/lukassto/birka/issues/7)) ([4a2b2e3](https://github.com/lukassto/birka/commit/4a2b2e357293947150ab55fb7a371feb6b4b5751))
* report no change for an undo onto the tags that are shown ([#4](https://github.com/lukassto/birka/issues/4)) ([482816a](https://github.com/lukassto/birka/commit/482816a447746051c08ee501462731cd4ea8e5f9))
* write a new announcement at once instead of on the next frame ([#10](https://github.com/lukassto/birka/issues/10)) ([72967fd](https://github.com/lukassto/birka/commit/72967fd3432670d08e1213a605a72472dc02a43e))


### Performance

* scan long suggestion lists without a lookup and objects per label ([606df49](https://github.com/lukassto/birka/commit/606df49cda4a21cf97b7f7bdc7fe36a585c69cc1))

## 0.1.0 (2026-12-02)


### Features

* rewrite as birka, a TypeScript tags input with autocomplete for React ([1f7b7c6](https://github.com/lukassto/birka/commit/1f7b7c607d7ac1c8d240e6dab0fe4a6bc2334587))


### Bug fixes

* accept every Node 22 release in engines ([c8efe93](https://github.com/lukassto/birka/commit/c8efe9352354c2e6593144a383e0e1956ab344d1))
* keep the website text from reflowing when the web fonts arrive ([a0e6bb2](https://github.com/lukassto/birka/commit/a0e6bb213dc2014d628f9f737c9a350d28a71ff5))
* keep the windowed list padding out of CSS transitions ([e1ce5d9](https://github.com/lukassto/birka/commit/e1ce5d97cd14d167eb5e38b8e36cffd6767748c7))


### Performance

* skip the sort and two passes over every option on a keystroke ([dd1a0e0](https://github.com/lukassto/birka/commit/dd1a0e0c2d79b5a0cec05e988d9050e1d7535d7c))


### Documentation

* list the supported browsers and what degrades without newer CSS ([d370562](https://github.com/lukassto/birka/commit/d37056242b095957a30fd2cfaaede8f7759c0511))
* restore the capital after a colon in headings ([a29d13c](https://github.com/lukassto/birka/commit/a29d13cc6e7b83406333550ae4047e66f9102c6a))
* stop a layout shift of the website while the page loads ([04cb18d](https://github.com/lukassto/birka/commit/04cb18d6fa724e81820ceda80151163e7e589b37))
* use absolute image URLs and complete the npm package metadata ([c26a73e](https://github.com/lukassto/birka/commit/c26a73ed097f1b6e0f414f01632f92f39d8b1fd6))

## Changelog

All notable changes are documented here. The file is maintained by release-please from Conventional Commits.
