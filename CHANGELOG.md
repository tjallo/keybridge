# Changelog

## [Unreleased]

### Added

- Dark mode. It follows the system theme unless you choose light or dark in the header.

## [3.1.0]

### Added

- Search and link preview metadata, a share image, icons, `robots.txt` and `sitemap.xml`, using the
  address in `PUBLIC_ORIGIN`.

### Security

- Update `ws` to fix a memory exhaustion denial of service in the relay.
- Update Vite and other build dependencies to clear the remaining `npm audit` findings.

### Changed

- Run on Node.js 26.15.1.
- Update the build toolchain to Vite 8 and TypeScript 6.
