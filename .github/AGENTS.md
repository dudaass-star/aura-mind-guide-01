# Android distribution

- Android packages are generated on manual GitHub Actions runs from bundled web assets; upload signing is restored from repository secrets only, so no private key or preview endpoint ships in source.
- The first cloud build and real-device validation must pass before declaring a release ready; packaging alone does not validate native authentication, billing, or store policy compliance.