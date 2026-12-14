# LinguaMarket deployment notes

## Build

Install the pinned dependencies with `pnpm install --frozen-lockfile`, then run:

```sh
pnpm check
pnpm test
pnpm build
```

## Production configuration

Set production configuration through the hosting provider's private environment
settings. Never commit `.env` files, passwords, API keys, restart tokens, or
database credentials. See `.env.example` for variable names and safe placeholders.

Required production values include the database URL, session/JWT secrets, site
URL, email transport settings, and the credentials for whichever payment gateways
are enabled. Payment providers should be enabled only after their live credentials
and callback/webhook URLs have been configured and tested.

## Release checklist

1. Review the changes and confirm no credentials or customer uploads are included.
2. Run type-checks, tests, and the production build.
3. Upload the build using the hosting provider's approved secure transfer method.
4. Restart the application using the host's supported process manager.
5. Verify the health endpoint, frontend assets, and payment-provider availability.
6. Keep the previous known-good release available for rollback.
