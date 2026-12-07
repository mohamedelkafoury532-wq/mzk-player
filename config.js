/* Mzk Player settings.
   SITE  → the Mzk website (change it here when the custom domain is bought, then release a new version — the app updates itself).
   APP_KEY → filled in by the release workflow from the GitHub secret MZK_APP_KEY (never written here, this repo is public).
             The same value must be the Cloudflare secret MZK_APP_KEY of the mzk-website Worker. */
module.exports = {
  SITE: "https://mzk-website.mohamedelkafoury532.workers.dev",
  EXTRA_HOSTS: [],                       // e.g. ["mzk.academy", "www.mzk.academy"] after buying the domain
  APP_KEY: "__MZK_APP_KEY__",
};
