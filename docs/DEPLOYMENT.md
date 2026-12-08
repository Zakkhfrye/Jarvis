# Deploy and operate JARVIS from iPhone or iPad

## Try the Phase 1 preview

Open the Codex HTTPS preview while signed in. It is tied to the running Cloud environment. Safari Home Screen installation is intended for a persistent deployment with a stable URL. A preview’s sign-in gate can prevent that launch or offline installation from working as expected.

## Private source and Vercel deployment

1. In Safari, open your existing private JARVIS repository and copy its URL from the address bar.
2. In ChatGPT, open the [GitHub plugin](https://chatgpt.com/plugins), choose **Install** or **Connect**, and follow the GitHub authorization prompts. When GitHub asks which repositories Codex can access, choose **Only select repositories**, select JARVIS, and save. Return to this task with the repository URL. Codex can check the repository’s existing branches before pushing.
3. In Safari, sign in to Vercel with GitHub. Choose **Add New → Project** and import **jarvis**. If it is missing, open the Vercel GitHub App configuration and grant it access to that repository.
4. Leave the framework preset on **Next.js** and the root directory at the repository root. Use **Node.js 24.x** where Vercel offers a version selector. Use the defaults for install and build. Phase 1 has no environment variables.
5. Deploy and open the resulting HTTPS URL in Safari. Check that the **DEMO MODE** badge is visible. Install using **Share → Add to Home Screen** on each device.
6. To update, have Codex make and test a source change, then push to the connected repository. Open **Deployments** in the Vercel dashboard to check its build logs, open the deployment, or redeploy a previously successful revision.

A private GitHub repository controls source access. The production URL can be accessible to anyone unless deployment protection is configured. The Phase 1 demo has no accounts and browser-local data is scoped to that browser and origin.

## Future account setup and costs

- **GitHub.** A personal account supports private repositories on GitHub Free. Codespaces meters its usage and can incur charges beyond any available quota.
- **Vercel.** Hobby is for personal, non-commercial use and has usage limits. Commercial use needs a suitable paid plan. Check the current plan terms from Safari before upgrading.
- **Supabase.** Phase 2 requires a separately authorized project. Free-tier database, bandwidth and inactivity limits apply. Create the project through the Supabase dashboard only when Phase 2 calls for it.
- **OpenAI.** Model, Realtime and tool usage can incur API charges. ChatGPT subscriptions and existing connections do not cover or authorize this app. When Phase 2 is ready, create a dedicated project key in the OpenAI API platform and add it directly in **Vercel → Project → Settings → Environment Variables**. Do not paste keys into chat or commit them to GitHub. Provider budget alerts and JARVIS’s planned hard limits serve different purposes.
- Finance and smart-home providers may have separate authorization, product availability, and pricing. Phase 1 sends them no requests.

Review current terms and prices on [GitHub](https://github.com/pricing), [Vercel](https://vercel.com/docs/plans/hobby), [Supabase](https://supabase.com/pricing) and the [OpenAI API platform](https://openai.com/api/pricing/).
