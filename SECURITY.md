# Security policy

## Reporting a vulnerability

Please use the private vulnerability reporting feature of the repository (Security tab, "Report a vulnerability"). Do not open a public issue.

We aim to acknowledge reports within 3 working days and to give a first assessment within 10.

## What counts

- A way for crafted tag text, suggestions or pasted content to run script in the page, for example through a render path that bypasses React escaping.
- A problem in the published package: unexpected files, a missing or invalid provenance statement, a compromised release.
- A leak of form data the consumer did not ask to submit, for example the draft text of the input appearing in a form submission.

Accessibility defects and ordinary bugs are not vulnerabilities. Please use the issue forms for those.

## Official channels

birka is published only here:

- Source and releases: https://github.com/lukassto/birka
- npm package: https://www.npmjs.com/package/birka

We never ask for a token, a password or a private key. If a package under a similar name claims to be birka, do not install it and tell us through private reporting.

## Verifying a release

Releases are published by the release workflow with npm trusted publishing, so there is no long-lived publish token. In a project that has installed birka:

```sh
npm audit signatures
```

This checks the registry signature and the provenance statement of every installed package that has one. The statement links the tarball to the workflow run and the commit it was built from. To read it, open the package page on npm and look for the provenance section, or run `npm view birka dist.attestations`.

What this proves and what it does not is in [supply chain](docs/explanation/supply-chain.md).

## What we do not claim

Provenance shows where a package was built. It does not show that the source is free of bugs. birka has no runtime dependencies, which keeps the dependency risk to the dev tooling.

## Supported versions

Before 1.0: only the latest release.
