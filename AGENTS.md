# JARVIS workspace instructions

- Keep all setup, deploy, maintenance and recovery workflows usable through Safari, managed cloud tools or mobile apps.
- Read DEVELOPMENT_STATUS.md before starting a phase. Update it with verified work, pending issues and the next task.
- Keep demo commands deterministic and available with zero external credentials. Identify sample data and simulated actions in the UI.
- Preserve the Next.js and TypeScript foundation, mobile safe-area insets, keyboard access and reduced-motion preferences. Check phone and tablet portrait and landscape.
- Keep credentials and privileged service operations on the server. Never put secrets in source, logs, screenshots, URLs or NEXT_PUBLIC variables.
- Require per-user authorization and row-level access before storing private data. Require fresh user confirmation for security-sensitive or financial actions.
- Run npm test, npm run typecheck, npm run build and npm run test:e2e before declaring a phase complete. Document device checks that require real hardware.
