export function renderPrivacyPolicyHtml(appName: string, homeUrl: string, contactEmail: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Privacy Policy - ${appName}</title>
  <style>
    :root {
      --bg: #09090b;
      --card-bg: #121217;
      --border: #27272a;
      --text: #f4f4f5;
      --text-muted: #a1a1aa;
      --primary: #38bdf8;
      --accent: #818cf8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      line-height: 1.7;
      padding: 40px 20px;
    }
    .container {
      max-width: 840px;
      margin: 0 auto;
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 48px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    }
    @media (max-width: 640px) {
      .container { padding: 24px 20px; }
    }
    .header {
      border-bottom: 1px solid var(--border);
      padding-bottom: 24px;
      margin-bottom: 32px;
    }
    h1 {
      font-size: 2.2rem;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 8px;
      letter-spacing: -0.02em;
    }
    .meta {
      font-size: 0.9rem;
      color: var(--text-muted);
    }
    h2 {
      font-size: 1.35rem;
      color: var(--primary);
      margin-top: 32px;
      margin-bottom: 12px;
      font-weight: 600;
    }
    p, li {
      color: var(--text-muted);
      font-size: 1rem;
      margin-bottom: 14px;
    }
    ul {
      padding-left: 24px;
      margin-bottom: 16px;
    }
    li { margin-bottom: 8px; }
    strong { color: var(--text); }
    .highlight-box {
      background: rgba(56, 189, 248, 0.06);
      border-left: 4px solid var(--primary);
      padding: 16px 20px;
      border-radius: 6px;
      margin: 20px 0;
    }
    .highlight-box p {
      margin-bottom: 0;
      color: #e0f2fe;
    }
    .footer {
      margin-top: 48px;
      padding-top: 24px;
      border-top: 1px solid var(--border);
      font-size: 0.9rem;
      color: var(--text-muted);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }
    a {
      color: var(--primary);
      text-decoration: none;
      transition: color 0.2s ease;
    }
    a:hover {
      color: #bae6fd;
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Privacy Policy for ${appName}</h1>
      <p class="meta">Effective Date: September 5, 2026 | Last Updated: September 5, 2026</p>
    </div>

    <h2>1. Introduction</h2>
    <p>Welcome to <strong>${appName}</strong> ("we," "our," or "the Application"). ${appName} is an intelligent conversational AI companion and productivity workspace designed to help users solve complex tasks, conduct real-time research, manage notes, and organize workflows.</p>
    <p>This Privacy Policy explains how ${appName} collects, uses, protects, and discloses personal information when you use our website, services, and Google authentication features at <a href="${homeUrl}">${homeUrl}</a>.</p>

    <h2>2. Information We Collect</h2>
    <p>We believe in minimal data collection. We only collect information strictly required to operate the service:</p>
    <ul>
      <li><strong>Google Account Information:</strong> When you choose to sign in with Google, we receive basic authentication profile information from Google Identity Services, including your unique Google User ID, display name, email address, and profile avatar URL.</li>
      <li><strong>User-Authored Content:</strong> Prompts, messages, notes, and task lists you generate within the chat workspace.</li>
      <li><strong>Technical Session Data:</strong> Browser user agent, preferred theme settings, and session identifiers necessary to keep you signed in.</li>
    </ul>

    <h2>3. How We Use Your Information</h2>
    <p>We use the collected information solely for the following legitimate purposes:</p>
    <ul>
      <li>To authenticate your identity and grant access to your saved chat history and personal workspace.</li>
      <li>To synchronize your chat sessions and tasks to your cloud storage (Cloud SQL / Firestore database) so you can resume conversations across devices.</li>
      <li>To communicate system-level operational notices and service updates.</li>
    </ul>

    <div class="highlight-box">
      <p><strong>Google API Services User Data Policy Compliance:</strong><br>
      ${appName}'s use and transfer to any other app of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
    </div>

    <h2>4. No Sale or Commercial Exploitation of Data</h2>
    <p>We strictly respect your privacy:
      <ul>
        <li>We <strong>NEVER</strong> sell, rent, lease, or trade your personal data to third parties, data brokers, or advertising networks.</li>
        <li>We <strong>DO NOT</strong> use your private conversation content or Google profile data to train generalized public AI foundation models.</li>
        <li>We do not display third-party tracking advertisements.</li>
      </ul>
    </p>

    <h2>5. Third-Party Service Providers</h2>
    <p>To deliver core functionality, ${appName} interfaces with trusted infrastructure providers:</p>
    <ul>
      <li><strong>Google Cloud & Firebase:</strong> For secure user authentication and database persistence.</li>
      <li><strong>Google AI (Gemini API):</strong> For processing user-initiated chat queries and generating conversational responses.</li>
    </ul>

    <h2>6. Data Retention and Deletion</h2>
    <p>You retain full control over your personal data:</p>
    <ul>
      <li>You can delete individual chat conversations or purge your entire session history directly within the application at any time using the trash and clear tools.</li>
      <li>To request complete deletion of your account and all associated database records, send an email request to <strong><a href="mailto:${contactEmail}">${contactEmail}</a></strong>, or reach out via <strong><a href="https://github.com/uniu49813-netizen" target="_blank" rel="noopener noreferrer">GitHub</a></strong> or <strong><a href="https://www.reddit.com/user/JustUni_/submitted/?utm_source=share&utm_medium=web3x&utm_name=web3xcss&utm_term=1&utm_content=share_button" target="_blank" rel="noopener noreferrer">Reddit</a></strong>. Your request will be fulfilled promptly.</li>
    </ul>

    <h2>7. Data Security</h2>
    <p>We implement industry-standard encryption protocols (HTTPS / TLS) for all data in transit. Access tokens are kept in memory or client-side storage and are never exposed to unauthorized third parties.</p>

    <h2>8. Contact Us</h2>
    <p>If you have any questions, concerns, or requests regarding this Privacy Policy or your data, please contact the developer at:</p>
    <ul>
      <li><strong>Developer Email:</strong> <a href="mailto:${contactEmail}">${contactEmail}</a></li>
      <li><strong>GitHub:</strong> <a href="https://github.com/uniu49813-netizen" target="_blank" rel="noopener noreferrer">https://github.com/uniu49813-netizen</a></li>
      <li><strong>Reddit:</strong> <a href="https://www.reddit.com/user/JustUni_/submitted/?utm_source=share&utm_medium=web3x&utm_name=web3xcss&utm_term=1&utm_content=share_button" target="_blank" rel="noopener noreferrer">u/JustUni_ on Reddit</a></li>
      <li><strong>Application URL:</strong> <a href="${homeUrl}" target="_blank" rel="noopener noreferrer">${homeUrl}</a></li>
    </ul>

    <div class="footer">
      <span>&copy; 2026 ${appName}. All rights reserved.</span>
      <div>
        <a href="${homeUrl}">Home Page</a> &bull; 
        <a href="/terms">Terms of Service</a>
      </div>
    </div>
  </div>
</body>
</html>`;
}

export function renderTermsOfServiceHtml(appName: string, homeUrl: string, contactEmail: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Terms of Service - ${appName}</title>
  <style>
    :root {
      --bg: #09090b;
      --card-bg: #121217;
      --border: #27272a;
      --text: #f4f4f5;
      --text-muted: #a1a1aa;
      --primary: #38bdf8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      line-height: 1.7;
      padding: 40px 20px;
    }
    .container {
      max-width: 840px;
      margin: 0 auto;
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 48px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    }
    @media (max-width: 640px) {
      .container { padding: 24px 20px; }
    }
    .header {
      border-bottom: 1px solid var(--border);
      padding-bottom: 24px;
      margin-bottom: 32px;
    }
    h1 {
      font-size: 2.2rem;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 8px;
      letter-spacing: -0.02em;
    }
    .meta {
      font-size: 0.9rem;
      color: var(--text-muted);
    }
    h2 {
      font-size: 1.35rem;
      color: var(--primary);
      margin-top: 32px;
      margin-bottom: 12px;
      font-weight: 600;
    }
    p, li {
      color: var(--text-muted);
      font-size: 1rem;
      margin-bottom: 14px;
    }
    ul {
      padding-left: 24px;
      margin-bottom: 16px;
    }
    li { margin-bottom: 8px; }
    strong { color: var(--text); }
    .footer {
      margin-top: 48px;
      padding-top: 24px;
      border-top: 1px solid var(--border);
      font-size: 0.9rem;
      color: var(--text-muted);
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 16px;
    }
    a {
      color: var(--primary);
      text-decoration: none;
      transition: color 0.2s ease;
    }
    a:hover {
      color: #bae6fd;
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Terms of Service for ${appName}</h1>
      <p class="meta">Effective Date: September 5, 2026 | Last Updated: September 5, 2026</p>
    </div>

    <h2>1. Acceptance of Terms</h2>
    <p>By accessing or using <strong>${appName}</strong> (<a href="${homeUrl}">${homeUrl}</a>), you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not access or use the service.</p>

    <h2>2. Purpose of the Application</h2>
    <p>${appName} is an AI-powered conversational assistant and productivity application that helps users brainstorm ideas, draft content, synthesize information, and organize personal tasks.</p>

    <h2>3. User Responsibilities & Acceptable Use</h2>
    <p>You agree to use ${appName} in accordance with applicable laws. You agree NOT to:</p>
    <ul>
      <li>Use the service to generate illegal, harmful, threatening, or harassing content.</li>
      <li>Attempt to disrupt, reverse-engineer, or compromise the stability and security of the application infrastructure.</li>
      <li>Misrepresent your identity or unauthorizedly access another user's account.</li>
    </ul>

    <h2>4. AI Output Disclaimer</h2>
    <p>The responses generated by ${appName} are powered by artificial intelligence models. While we strive for accuracy and helpfulness, AI-generated outputs may occasionally contain errors or factual inaccuracies. You should independently verify important medical, legal, financial, or critical decisions.</p>

    <h2>5. Termination</h2>
    <p>We reserve the right to suspend or terminate access to users who violate these terms or abuse the service.</p>

    <h2>6. Contact Us</h2>
    <p>If you have any questions about these Terms of Service or wish to reach out, please contact the developer through any of the following channels:</p>
    <ul>
      <li><strong>Developer Email:</strong> <a href="mailto:${contactEmail}">${contactEmail}</a></li>
      <li><strong>GitHub:</strong> <a href="https://github.com/uniu49813-netizen" target="_blank" rel="noopener noreferrer">https://github.com/uniu49813-netizen</a></li>
      <li><strong>Reddit:</strong> <a href="https://www.reddit.com/user/JustUni_/submitted/?utm_source=share&utm_medium=web3x&utm_name=web3xcss&utm_term=1&utm_content=share_button" target="_blank" rel="noopener noreferrer">u/JustUni_ on Reddit</a></li>
    </ul>

    <div class="footer">
      <span>&copy; 2026 ${appName}. All rights reserved.</span>
      <div>
        <a href="${homeUrl}">Home Page</a> &bull; 
        <a href="/privacy">Privacy Policy</a>
      </div>
    </div>
  </div>
</body>
</html>`;
}
