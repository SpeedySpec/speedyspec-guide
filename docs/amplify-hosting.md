# Developer site on AWS Amplify

The guide is an Astro static site hosted at `https://developer.speedyspec.dev`.
It does not need a running container, PHP server, or database for serving pages.

## Hosting configuration

- AWS region: `us-east-2`
- Amplify app: `speedyspec-guide` (`d6s3ie1y5cd85`)
- Platform: `WEB` (static)
- Production branch: `main`
- Default URL: `https://main.d6s3ie1y5cd85.amplifyapp.com`
- Custom domain: `developer.speedyspec.dev`

## Build and publish

The app is connected to this repository: every push to `main` starts an Amplify build, and a successful one goes live.
`amplify.yml` holds the build commands and overrides the build settings stored in the app. The build uses the committed
`generated/` data; it doesn't run PHP, Rust or MySQL.

A failed build leaves the previous version live, and GitHub's CI doesn't report it. Check the latest builds with:

```bash
aws amplify list-jobs --region us-east-2 --app-id d6s3ie1y5cd85 --branch-name main --max-items 5
```

`scripts/deploy-amplify.sh` uploads a built site by hand. Amplify refuses that for an app connected to a repository, so
it only works on an app without one.

## Domain and HTTPS

The Amplify domain association maps only the `developer` subdomain to `main`.
It does not change the apex site or other SpeedySpec services. Retrieve the DNS
records Amplify requires with:

```bash
aws amplify get-domain-association --region us-east-2 \
  --app-id d6s3ie1y5cd85 --domain-name developer.speedyspec.dev \
  --query 'domainAssociation.{status:domainStatus,certificate:certificateVerificationDNSRecord,subdomains:subDomains}'
```

At the authoritative DNS provider, add the certificate validation CNAME and the
`developer` routing CNAME returned by AWS. Wait for the domain status to become
`AVAILABLE`, then verify HTTPS and a deep documentation URL. Keep the certificate
validation record for automatic renewal.

The authoritative nameservers are `ns1.vultr.com` and `ns2.vultr.com`. The zone has a CAA record that allows only
`letsencrypt.org`, so Amazon can't issue the certificate until a second one, `0 issue "amazontrust.com"`, is added. Keep
the existing record.

Preserve Astro's directory-based routes and trailing slashes. Do not add an SPA
rewrite to `/index.html`: each guide page has its own generated HTML. The app's
custom rewrite list is empty so unknown paths retain HTTP 404. A `/404.html` page
is included for a useful error document; do not add a wildcard redirect to it,
which returned HTTP 302 in live verification.
