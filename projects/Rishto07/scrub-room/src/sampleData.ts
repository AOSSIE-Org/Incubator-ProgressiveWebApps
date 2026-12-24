/**
 * 100% synthetic demo conversation for trying ScrubRoom locally.
 * Contains NO real credentials, tokens, emails, phone numbers, or personal data.
 */
export const SYNTHETIC_DEMO_TRANSCRIPT = `### User
I'm debugging a deploy script at C:\\Users\\alex-demo\\projects\\acme-api\\deploy.ps1.
My .env had:
DATABASE_URL=postgres://demo_user:SyntheticPass99@db.internal.local:5432/app
API_TOKEN=sk-syntheticDemoKey0000000000000000000000
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkZW1vLXVzZXIifQ.syntheticSig12345

If anything breaks, contact alex.demo@acme-corp.invalid or call +91 98765 43210.
The staging box IP is 198.51.100.42.

### Assistant
Thanks for sharing. First rotate that credential (` + "`API_TOKEN`" + `) and never commit connection URIs like postgres://demo_user:SyntheticPass99@db.internal.local:5432/app.

Here is a safe template:
\`\`\`env
DATABASE_URL=\${DATABASE_URL}
API_TOKEN=<YOUR_API_TOKEN>
\`\`\`

Let me know if alex.demo@acme-corp.invalid still sees timeouts from 198.51.100.42.

### User
Confirmed it works now! I kept the local config in ~/.ssh/id_demo and removed the old secret.
`;
