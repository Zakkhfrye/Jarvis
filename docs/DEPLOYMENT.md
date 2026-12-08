# Deploy and operate JARVIS from iPhone or iPad

## Try the Phase 1 preview

Open the Codex HTTPS preview while signed in. It is tied to the running Cloud environment. Safari Home Screen installation is intended for a persistent deployment with a stable URL. A preview’s sign-in gate can prevent that launch or offline installation from working as expected.

## Private source and Vercel deployment

1. In Safari, sign in to [Vercel](https://vercel.com/new) with your GitHub account. Choose **Add New → Project** if you are on the dashboard.
2. In **Import Git Repository**, select **Zakkhfrye/Jarvis**. If the repository is missing, use **Adjust GitHub App Permissions** (or **Install GitHub App**). In GitHub, choose **Only select repositories**, select **Jarvis**, and save. Return to Vercel and choose **Import**.
3. Use the **Next.js** preset and the repository root. Set the production branch to **main** and use **Node.js 24.x** where the version selector is available. Leave install and build commands at the preset defaults. Phase 1 has no environment variables.
4. Tap **Deploy**. Open the resulting HTTPS URL in Safari and confirm you see the **DEMO MODE** badge. On each device, use **Share → Add to Home Screen**. Enable **Open as Web App** if Safari offers it.
5. Future pushes to **main** trigger a production deployment. Open **Deployments** in Vercel to check build logs, open the application, or redeploy a previous revision.

A private GitHub repository controls source access. The production URL can be accessible to anyone unless deployment protection is configured. The Phase 1 demo has no accounts and browser-local data is scoped to that browser and origin.

## Future account setup and costs

- **GitHub.** A personal account supports private repositories on GitHub Free. Codespaces meters its usage and can incur charges beyond any available quota.
- **Vercel.** Hobby is for personal, non-commercial use and has usage limits. Commercial use needs a suitable paid plan. Check the current plan terms from Safari before upgrading.
- **Supabase.** Phase 2 requires a separately authorized project. Free-tier database, bandwidth and inactivity limits apply. Create the project through the Supabase dashboard only when Phase 2 calls for it.
- **OpenAI.** Model, Realtime and tool usage can incur API charges. ChatGPT subscriptions and existing connections do not cover or authorize this app. When Phase 2 is ready, create a dedicated project key in the OpenAI API platform and add it directly in **Vercel → Project → Settings → Environment Variables**. Do not paste keys into chat or commit them to GitHub. Provider budget alerts and JARVIS’s planned hard limits serve different purposes.
- Finance and smart-home providers may have separate authorization, product availability, and pricing. Phase 1 sends them no requests.

Review current terms and prices on [GitHub](https://github.com/pricing), [Vercel](https://vercel.com/docs/plans/hobby), [Supabase](https://supabase.com/pricing) and the [OpenAI API platform](https://openai.com/api/pricing/).

## Enable Phase 2

Use the existing Vercel project and domain. Follow the [mobile Phase 2 setup](PHASE_2_SETUP.md) to provision Supabase, authorize one account and set the production environment variables.
