# Changelog

## [1.10.0](https://github.com/visdomtech/orca-ui/compare/v1.9.0...v1.10.0) (2026-12-14)


### Features

* **design:** ship DESIGN.md and align antd's brand, buttons and fallbacks with the theme ([#50](https://github.com/visdomtech/orca-ui/issues/50)) ([1d5089b](https://github.com/visdomtech/orca-ui/commit/1d5089b548efab1bf6fe597db09304a90d68cb27))

## [1.9.0](https://github.com/visdomtech/orca-ui/compare/v1.8.1...v1.9.0) (2026-12-12)


### Features

* **theme:** publish one versioned theme every Orca surface can inherit ([#48](https://github.com/visdomtech/orca-ui/issues/48)) ([d2f1f55](https://github.com/visdomtech/orca-ui/commit/d2f1f55f1fd389f13f5d13881dc1ffa9fb9ac2d4))

## 1.9.0 (2026-12-12)

### Features

* **theme:** add the versioned theme contract, semantic `--orca-*` variables, `OrcaThemeProvider` and `OrcaStandaloneRoot`
* **theme:** build a minified `theme-bootstrap` entry so the host can paint the published theme before React mounts
* **theme:** derive antd tokens, tones, chart colours and density spacing from the published theme instead of fixed palettes

### Deprecations

* `orcaAntdLightTheme`, `orcaAntdDarkTheme`, `LIGHT_TONES`, `DARK_TONES`, `LIGHT_SURFACE`, `DARK_SURFACE`, `FONT_STACK`, `MONO_FONT_STACK` and `SERIES_PALETTE` are deprecated in favour of the theme providers and semantic tokens; they stay for one release.

## [1.8.1](https://github.com/visdomtech/orca-ui/compare/v1.8.0...v1.8.1) (2026-12-11)


### Bug Fixes

* **button:** make the soft variant legible on the canvas ([#45](https://github.com/visdomtech/orca-ui/issues/45)) ([d61affd](https://github.com/visdomtech/orca-ui/commit/d61affda8c433631505c1507df90b32ec0dd4600))
* **segmented-control:** refresh the look ([a22cc25](https://github.com/visdomtech/orca-ui/commit/a22cc2583495b0aaf66f52b884ebdf25d9d644eb))
* **theme:** give the small button balanced proportions ([a22cc25](https://github.com/visdomtech/orca-ui/commit/a22cc2583495b0aaf66f52b884ebdf25d9d644eb))

## [1.8.0](https://github.com/visdomtech/orca-ui/compare/v1.7.0...v1.8.0) (2026-12-10)


### Features

* **export-menu:** add ExportMenu and Google Sheets export helpers ([#43](https://github.com/visdomtech/orca-ui/issues/43)) ([3be5793](https://github.com/visdomtech/orca-ui/commit/3be579387f3abee7f3920afe31d3bdd14ac39287))

## [1.7.0](https://github.com/visdomtech/orca-ui/compare/v1.6.0...v1.7.0) (2026-12-09)


### Features

* **federation:** share antd and hard-require orca-ui ^1.6.0 ([#41](https://github.com/visdomtech/orca-ui/issues/41)) ([baafa30](https://github.com/visdomtech/orca-ui/commit/baafa30765627b6912f70e2cd47d9edd2aaabb64))

## [1.6.0](https://github.com/visdomtech/orca-ui/compare/v1.5.0...v1.6.0) (2026-12-09)


### Features

* **federation:** add shared options factory and version CLI ([#39](https://github.com/visdomtech/orca-ui/issues/39)) ([e2c1afa](https://github.com/visdomtech/orca-ui/commit/e2c1afaa5784c572dca31b5becc87b030c11c49a))


### Bug Fixes

* drop unused MUI and Emotion dependencies ([#37](https://github.com/visdomtech/orca-ui/issues/37)) ([3140a96](https://github.com/visdomtech/orca-ui/commit/3140a96e24e8724aa5c968dc851792066becd2ae))

## [1.5.0](https://github.com/visdomtech/orca-ui/compare/v1.4.4...v1.5.0) (2026-12-09)


### Features

* **data-table:** edit columns in the table, saved per workspace ([#35](https://github.com/visdomtech/orca-ui/issues/35)) ([bdb417f](https://github.com/visdomtech/orca-ui/commit/bdb417fe77e7a74e135fe7cfc6df4bc415531b74))


### Bug Fixes

* **filter-bar:** give the multiselect dropdown a surface ([#34](https://github.com/visdomtech/orca-ui/issues/34)) ([12d7e58](https://github.com/visdomtech/orca-ui/commit/12d7e585763e6d854a4a3b6f06008e577284b473))

## [1.4.4](https://github.com/visdomtech/orca-ui/compare/v1.4.3...v1.4.4) (2026-12-04)


### Bug Fixes

* **users-access:** offer real cost centers under each department when adding a role ([#32](https://github.com/visdomtech/orca-ui/issues/32)) ([be0c3a9](https://github.com/visdomtech/orca-ui/commit/be0c3a9768e7ed950d6f0a024d0dc68cae976c2f))

## [1.4.3](https://github.com/visdomtech/orca-ui/compare/v1.4.2...v1.4.3) (2026-11-25)


### Bug Fixes

* add helper fn for audit roles ([#30](https://github.com/visdomtech/orca-ui/issues/30)) ([0fd1cef](https://github.com/visdomtech/orca-ui/commit/0fd1ceffaddb69692c5f26fe98281fd4687bfb2b))

## [1.4.2](https://github.com/visdomtech/orca-ui/compare/v1.4.1...v1.4.2) (2026-11-25)


### Bug Fixes

* remove manage users from access matrix ([#28](https://github.com/visdomtech/orca-ui/issues/28)) ([fda6bea](https://github.com/visdomtech/orca-ui/commit/fda6bea51f742c5ff81fe9a0043efa00db0a75ad))

## [1.4.1](https://github.com/visdomtech/orca-ui/compare/v1.4.0...v1.4.1) (2026-11-24)


### Bug Fixes

* add cost center to user access ([#26](https://github.com/visdomtech/orca-ui/issues/26)) ([b804bf5](https://github.com/visdomtech/orca-ui/commit/b804bf5388371f37168ee3e6be2288e5be6aea5f))

## [1.4.0](https://github.com/visdomtech/orca-ui/compare/v1.3.0...v1.4.0) (2026-11-17)


### Features

* add CommentThread and OrgChart components ([#24](https://github.com/visdomtech/orca-ui/issues/24)) ([3c30ed8](https://github.com/visdomtech/orca-ui/commit/3c30ed8a38533ab64756efea3e34a3cc11c80ecf))
  * `OrgChart` ships as the subpath export `@doublefin/orca-ui/org-chart` so consumers who don't use it don't pull `@xyflow/react` or its stylesheet. No consumer-facing break — `OrgChart` was never in a published release before this one.

## [1.3.0](https://github.com/visdomtech/orca-ui/compare/v1.2.4...v1.3.0) (2026-11-09)


### Features

* add antd components ([#22](https://github.com/visdomtech/orca-ui/issues/22)) ([7ca8a83](https://github.com/visdomtech/orca-ui/commit/7ca8a833774b64c3e506732951f1194608887983))

## [1.2.4](https://github.com/visdomtech/orca-ui/compare/v1.2.3...v1.2.4) (2026-10-28)


### Bug Fixes

* header right slot should be rows ([#20](https://github.com/visdomtech/orca-ui/issues/20)) ([3a19f84](https://github.com/visdomtech/orca-ui/commit/3a19f84ec7d77488c32b5e22d3165a045d9d85fb))

## [1.2.3](https://github.com/visdomtech/orca-ui/compare/v1.2.2...v1.2.3) (2026-10-27)


### Bug Fixes

* add fullwidth option to subHeader component ([#18](https://github.com/visdomtech/orca-ui/issues/18)) ([bd79da1](https://github.com/visdomtech/orca-ui/commit/bd79da11dec7bcc0dd2547c8366c2d04cff518da))

## [1.2.2](https://github.com/visdomtech/orca-ui/compare/v1.2.1...v1.2.2) (2026-10-26)


### Bug Fixes

* Access matrix is disabled after change bug and remove username f… ([#16](https://github.com/visdomtech/orca-ui/issues/16)) ([730cbfe](https://github.com/visdomtech/orca-ui/commit/730cbfe3125d4c2cf46e47afcf087ce54aa5b89f))

## [1.2.1](https://github.com/visdomtech/orca-ui/compare/v1.2.0...v1.2.1) (2026-10-25)


### Bug Fixes

* use mui style instead of tailwind ([#14](https://github.com/visdomtech/orca-ui/issues/14)) ([24eb43b](https://github.com/visdomtech/orca-ui/commit/24eb43b9823d2439a7f9937dd326a5f93fca8f96))

## [1.2.0](https://github.com/visdomtech/orca-ui/compare/v1.1.1...v1.2.0) (2026-10-25)


### Features

* create sub app header component ([#12](https://github.com/visdomtech/orca-ui/issues/12)) ([ef956a5](https://github.com/visdomtech/orca-ui/commit/ef956a5294c236811c854f624b495555e396cab5))

## [1.1.1](https://github.com/visdomtech/orca-ui/compare/v1.1.0...v1.1.1) (2026-10-22)


### Bug Fixes

* restore *.css in sideEffects so esbuild includes CSS injection ([26529b1](https://github.com/visdomtech/orca-ui/commit/26529b12328e76d7bc59039124d36d287b5b7c3f))

## [1.1.0](https://github.com/visdomtech/orca-ui/compare/v1.0.4...v1.1.0) (2026-10-22)


### Features

* add UsersAccess component with role management, audit, and auto-injected Tailwind styles ([6a11b1f](https://github.com/visdomtech/orca-ui/commit/6a11b1f8bd460498a56ba668940db3e453037f88))

## [1.0.4](https://github.com/visdomtech/orca-ui/compare/v1.0.3...v1.0.4) (2026-10-22)


### Bug Fixes

* add "github:visdomtech/orca-ui" ([a1329de](https://github.com/visdomtech/orca-ui/commit/a1329de39eee578f7fceef456346bf9ca299e7fc))

## [1.0.3](https://github.com/visdomtech/orca-ui/compare/v1.0.2...v1.0.3) (2026-10-22)


### Bug Fixes

* remove cache to avoid requiring xxx-lock to compute a cache key ([acae7d5](https://github.com/visdomtech/orca-ui/commit/acae7d5281cfdd721fc4b3bdc1f5fe842b04703d))

## [1.0.2](https://github.com/visdomtech/orca-ui/compare/v1.0.1...v1.0.2) (2026-10-22)


### Bug Fixes

* upgrade node version to support trusted publisher ([f441632](https://github.com/visdomtech/orca-ui/commit/f4416321e1c98d241714b046d28d6cc69ee4c248))

## [1.0.1](https://github.com/visdomtech/orca-ui/compare/v1.0.0...v1.0.1) (2026-10-22)


### Bug Fixes

* Release-As: 1.0.1 ([4a4fcc3](https://github.com/visdomtech/orca-ui/commit/4a4fcc38db3705533ab5d5a283849b73b3edb4ac))
* use secret RELEASE_PAT ([e3112e0](https://github.com/visdomtech/orca-ui/commit/e3112e0c43a372b619c3981165acefa9d2d27ecb))

## 1.0.0 (2026-10-22)


### Features

* add liquid metal kit components (GradientText, GlassCard, AmbientBackground) ([3a83db2](https://github.com/visdomtech/orca-ui/commit/3a83db2f0516c6fa31e88bd538c6e3165d3cff0a))
* enhance liquid metal visual impact (dramatic glass, specular chrome, vivid ambient) ([19725e8](https://github.com/visdomtech/orca-ui/commit/19725e8e00ac606b1785b1aefccc6cacec540ad4))
* orca-ui shared public liraries ([540b4ad](https://github.com/visdomtech/orca-ui/commit/540b4adb7b7de085d38deff0382685a62469350a))


### Bug Fixes

* add CSS variable fallbacks to GlassCard and bump to 0.5.0 ([53cdfa9](https://github.com/visdomtech/orca-ui/commit/53cdfa9c784f59212bde8253e31ec597bbdf68fd))
* add NPM_CONFIG_TOKEN to deploy workflow ([2439080](https://github.com/visdomtech/orca-ui/commit/243908076e6644b91812b936b7fc4ba65c3711af))
* add release-please ([#4](https://github.com/visdomtech/orca-ui/issues/4)) ([ca15818](https://github.com/visdomtech/orca-ui/commit/ca158186fd8422e5f8f894fa213cd20d0f2c0436))
* publish github workflow ([#1](https://github.com/visdomtech/orca-ui/issues/1)) ([49f8fa9](https://github.com/visdomtech/orca-ui/commit/49f8fa92e404cc45c7e57e3dfde00c37b4db5698))
* reorder exports field (types before import for TS resolution) ([da5e2b5](https://github.com/visdomtech/orca-ui/commit/da5e2b52c8084ec09d21c909059591ebf678a918))
* try `npm publish` instead of using `bun` ([6081be4](https://github.com/visdomtech/orca-ui/commit/6081be4794ebed26a8c662abb45c4a5f4b872ddf))
* use .npmrc for bun publish auth ([7224767](https://github.com/visdomtech/orca-ui/commit/7224767c5c80247c12ba5870cdbef3d3fb324458))


### Reverts

* restore deploy.yml to original state ([8dc069d](https://github.com/visdomtech/orca-ui/commit/8dc069d47c2d5c831fa8befed7ae6fee273940ec))
