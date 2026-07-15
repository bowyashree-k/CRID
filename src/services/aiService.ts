import { AIClassification, IncidentSeverity, Incident } from '../types';

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  Phishing: ['phish', 'phishing', 'suspicious email', 'fake email', 'email link', 'credential harvest', 'spoofed email', 'urgency email', 'verify your account', 'click here', 'account suspended'],
  Malware: ['malware', 'virus', 'trojan', 'spyware', 'adware', 'infected', 'antivirus alert', 'malicious software', 'worm', 'suspicious process'],
  Ransomware: ['ransom', 'ransomware', 'encrypted', 'encrypting', 'locked files', 'locked computer', 'locked system', 'locked all files', 'bitcoin', 'pay to unlock', 'ransom note', 'file extension changed'],
  'Data Breach': ['data breach', 'leaked', 'leaked data', 'exfiltrat', 'unauthorized access to data', 'data stolen', 'records exposed', 'sensitive data exposed', 'database leaked'],
  'Insider Threat': ['insider', 'disgruntled', 'employee malicious', 'colleague suspicious', 'coworker accessing', 'internal misuse', 'policy violation', 'unauthorized internal access'],
  'Unauthorized Login': ['unauthorized login', 'suspicious login', 'login attempt', 'failed login', 'multiple login attempts', 'login from unknown', 'login from unusual location', 'brute force', 'account lockout'],
  'Credential Theft': ['credential theft', 'stolen password', 'password stolen', 'credentials compromised', 'credential leak', 'password dump', 'shared credential', 'credential stuffing'],
  DDoS: ['ddos', 'denial of service', 'service unavailable', 'traffic spike', 'overwhelming traffic', 'flood of requests', 'site down', 'service overload'],
  'Web Application Attack': ['sql injection', 'sqli', 'xss', 'cross-site scripting', 'web attack', 'web vulnerability', 'webshell', 'web exploit', 'injection', 'owasp'],
  'Network Attack': ['network attack', 'port scan', 'intrusion', 'suspicious traffic', 'network intrusion', 'firewall alert', 'unusual network activity', 'network anomaly', 'lateral movement'],
  'USB Attack': ['usb', 'removable media', 'thumb drive', 'flash drive', 'usb device', 'unknown usb', 'usb malware'],
  'Email Spoofing': ['email spoofing', 'spoofed sender', 'forged email', 'sender address forged', 'email impersonation', 'fake sender'],
  'DNS Attack': ['dns', 'dns poisoning', 'dns hijacking', 'dns tunneling', 'dns spoofing', 'domain hijack', 'dns redirect'],
  'Cloud Security Incident': ['cloud', 'aws', 'azure', 'gcp', 's3 bucket', 'cloud misconfiguration', 'cloud breach', 'iam', 'cloud account', 'cloud access'],
  'Endpoint Compromise': ['endpoint', 'laptop compromised', 'workstation', 'device compromised', 'host compromise', 'endpoint infection', 'beacon', 'c2', 'command and control'],
  Other: [],
};

const SEVERITY_INDICATORS = {
  critical: ['ransomware', 'encrypted', 'data breach', 'stolen', 'production down', 'all files', 'critical system', 'customer data', 'financial data', 'exfiltrat', 'widespread'],
  high: ['unauthorized access', 'credential', 'compromised', 'malware', 'phishing', 'intrusion', 'multiple users', 'sensitive', 'breach', 'admin account'],
  medium: ['suspicious', 'attempt', 'unusual', 'unknown', 'spoofing', 'scan', 'policy violation'],
  low: ['minor', 'single user', 'isolated', 'no data', 'no impact', 'informational'],
};

function normalize(text: string): string {
  return text.toLowerCase().trim();
}

function countMatches(text: string, keywords: string[]): number {
  return keywords.reduce((acc, kw) => {
    const regex = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    const matches = text.match(regex);
    return acc + (matches ? matches.length : 0);
  }, 0);
}

export function classifyIncident(title: string, description: string): AIClassification {
  const text = normalize(`${title} ${description}`);
  const scores: Record<string, number> = {};

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    scores[category] = countMatches(text, keywords);
  }

  let bestCategory = 'Other';
  let bestScore = 0;
  for (const [cat, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestCategory = cat;
    }
  }

  let severity: IncidentSeverity = 'medium';
  const severityScores: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const [sev, keywords] of Object.entries(SEVERITY_INDICATORS)) {
    severityScores[sev] = countMatches(text, keywords);
  }
  if (severityScores.critical >= 1) severity = 'critical';
  else if (severityScores.high >= 2) severity = 'high';
  else if (severityScores.medium >= 1) severity = 'medium';
  else if (severityScores.low >= 1) severity = 'low';

  const confidence = bestScore === 0 ? 0.35 : Math.min(0.98, 0.5 + bestScore * 0.12);

  const reasoning = bestScore === 0
    ? 'No strong category indicators found. Manual review recommended.'
    : `Detected ${bestScore} keyword match(es) for "${bestCategory}" in the incident description. Severity set to "${severity}" based on impact indicators.`;

  return { category: bestCategory, severity, confidence: Math.round(confidence * 100) / 100, reasoning };
}

export function calculateRiskScore(params: {
  category: string;
  severity: IncidentSeverity;
  affectedUsersCount: number;
  assetSensitivity: string;
  threatImpact: string;
}): number {
  const severityWeights: Record<string, number> = { low: 10, medium: 25, high: 50, critical: 75 };
  const sensitivityWeights: Record<string, number> = { public: 5, internal: 15, confidential: 30, restricted: 40 };
  const impactWeights: Record<string, number> = { minor: 5, moderate: 15, major: 30, severe: 40 };

  const categoryBonus: Record<string, number> = {
    Ransomware: 10, 'Data Breach': 10, 'Insider Threat': 5, DDoS: 5, Malware: 5,
  };

  let score =
    (severityWeights[params.severity] ?? 25) +
    (sensitivityWeights[params.assetSensitivity] ?? 15) +
    (impactWeights[params.threatImpact] ?? 15) +
    (categoryBonus[params.category] ?? 0);

  if (params.affectedUsersCount > 100) score += 10;
  else if (params.affectedUsersCount > 50) score += 7;
  else if (params.affectedUsersCount > 10) score += 4;
  else if (params.affectedUsersCount > 1) score += 2;

  return Math.min(100, Math.max(0, Math.round(score)));
}

export function detectDuplicates(
  newDescription: string,
  existingIncidents: Incident[]
): Incident[] {
  const newText = normalize(newDescription);
  const words = new Set(newText.split(/\s+/).filter((w) => w.length > 3));
  if (words.size < 3) return [];

  const duplicates: { incident: Incident; similarity: number }[] = [];

  for (const inc of existingIncidents) {
    if (inc.status === 'closed') continue;
    const existingText = normalize(inc.description);
    const existingWords = new Set(existingText.split(/\s+/).filter((w) => w.length > 3));
    if (existingWords.size < 3) continue;

    let common = 0;
    for (const w of words) {
      if (existingWords.has(w)) common++;
    }
    const similarity = common / Math.max(words.size, existingWords.size);
    if (similarity >= 0.4) {
      duplicates.push({ incident: inc, similarity });
    }
  }

  duplicates.sort((a, b) => b.similarity - a.similarity);
  return duplicates.slice(0, 3).map((d) => d.incident);
}

export function generateSummary(text: string): string {
  if (!text || text.trim().length < 100) return text;

  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [text];
  if (sentences.length <= 2) return text;

  const wordFreq: Record<string, number> = {};
  const stopWords = new Set(['the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'can', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'as', 'about', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'up', 'down', 'out', 'off', 'over', 'under', 'again', 'further', 'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'each', 'every', 'both', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just', 'also']);

  for (const sentence of sentences) {
    for (const word of normalize(sentence).split(/\s+/)) {
      if (!stopWords.has(word) && word.length > 3) {
        wordFreq[word] = (wordFreq[word] ?? 0) + 1;
      }
    }
  }

  const scored = sentences.map((s) => {
    let score = 0;
    for (const word of normalize(s).split(/\s+/)) {
      score += wordFreq[word] ?? 0;
    }
    return { sentence: s.trim(), score: score / s.split(/\s+/).length };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, 2).sort((a, b) => sentences.indexOf(a.sentence) - sentences.indexOf(b.sentence));
  return top.map((t) => t.sentence).join(' ');
}

const ROOT_CAUSE_TEMPLATES: Record<string, string[]> = {
  Phishing: [
    'Employee received a convincing phishing email that bypassed email security filters. The email used social engineering tactics to harvest credentials.',
    'Lack of email authentication (SPF/DKIM/DMARC) allowed spoofed emails to reach user inboxes. Users were not trained to identify phishing indicators.',
  ],
  Malware: [
    'Endpoint protection was outdated or misconfigured, allowing malware to execute. The user likely clicked a malicious link or downloaded an infected file.',
    'Malware entered through an unpatched software vulnerability. The endpoint lacked application whitelisting or behavioral detection.',
  ],
  Ransomware: [
    'Ransomware entered the network through a phishing email with a malicious attachment. The malware exploited unpatched SMB vulnerabilities for lateral movement.',
    'An exposed RDP service with weak credentials was brute-forced, allowing the attacker to deploy ransomware. Backup systems were not isolated from the network.',
  ],
  'Data Breach': [
    'An exposed database with misconfigured access controls allowed unauthorized data extraction. The database was internet-facing without proper authentication.',
    'Compromised credentials from a third-party breach were used to access internal systems. MFA was not enforced on the affected accounts.',
  ],
  'Unauthorized Login': [
    'Brute force attack against an externally-facing service succeeded due to weak password policy and absence of account lockout thresholds.',
    'Credential stuffing attack using leaked credentials from a third-party breach. MFA was not enabled on the targeted account.',
  ],
  'Credential Theft': [
    'Credentials were harvested via a credential phishing page that closely mimicked the corporate login portal. The URL was not blocked by web filtering.',
    'An employee inadvertently shared credentials in response to a social engineering pretext call (vishing). Call verification procedures were not followed.',
  ],
  DDoS: [
    'A volumetric DDoS attack overwhelmed the edge network. DDoS mitigation services were not configured for the targeted application.',
    'An application-layer (L7) DDoS attack exploited a resource-intensive endpoint. Rate limiting was not implemented on the affected API.',
  ],
  'Web Application Attack': [
    'A SQL injection vulnerability in an unpatched web application allowed unauthorized database access. Input validation and parameterized queries were not used.',
    'A stored XSS vulnerability allowed an attacker to inject malicious scripts. Content Security Policy (CSP) was not enforced.',
  ],
  'Network Attack': [
    'An attacker exploited an unpatched VPN appliance vulnerability to gain network access. The appliance was not segmented from internal resources.',
    'Lateral movement was achieved via pass-the-hash attacks. Network segmentation and east-west traffic monitoring were insufficient.',
  ],
  'Endpoint Compromise': [
    'The endpoint was compromised via a drive-by download from a compromised website. The browser was not isolated and lacked exploit protection.',
    'A malicious document with macro payload was opened on the endpoint. Macro execution was not disabled by policy.',
  ],
  'Cloud Security Incident': [
    'A cloud storage bucket was misconfigured as public, allowing unauthorized data access. Cloud security posture management was not in place.',
    'An over-privileged IAM role was exploited to access cloud resources. Least-privilege principles were not applied to IAM policies.',
  ],
};

export function suggestRootCause(category: string, evidence: string[], notes: string[]): string {
  const templates = ROOT_CAUSE_TEMPLATES[category] ?? ROOT_CAUSE_TEMPLATES['Malware'];
  const context = normalize([...evidence, ...notes].join(' '));

  for (let i = 0; i < templates.length; i++) {
    const keyWords = templates[i].split(/\s+/).filter((w) => w.length > 4).slice(0, 3).map((w) => w.toLowerCase());
    if (keyWords.some((w) => context.includes(w))) {
      return templates[i];
    }
  }

  return templates[0];
}

const RECOMMENDATIONS: Record<string, string[]> = {
  Phishing: [
    'Deploy DMARC, SPF, and DKIM email authentication records to prevent spoofing.',
    'Conduct organization-wide phishing awareness training and simulated phishing exercises.',
    'Implement email security gateway rules to flag external emails and scan attachments.',
  ],
  Malware: [
    'Ensure all endpoints have up-to-date EDR/antivirus with behavioral detection enabled.',
    'Implement application whitelisting to prevent unauthorized executable execution.',
    'Patch all endpoints and servers on a regular cadence; prioritize critical CVEs.',
  ],
  Ransomware: [
    'Implement immutable, offline backups and test restoration procedures regularly.',
    'Segment the network to limit lateral movement; isolate critical systems.',
    'Disable macro execution by default and deploy EDR with ransomware behavior detection.',
  ],
  'Data Breach': [
    'Enforce MFA on all accounts, especially those with access to sensitive data.',
    'Audit all database access controls and remove unnecessary internet-facing exposure.',
    'Implement data loss prevention (DLP) and encrypt sensitive data at rest and in transit.',
  ],
  'Unauthorized Login': [
    'Enforce MFA on all user accounts and implement conditional access policies.',
    'Configure account lockout thresholds and monitor for brute force patterns.',
    'Review and strengthen password policies; consider passwordless authentication.',
  ],
  'Credential Theft': [
    'Deploy a password manager and eliminate credential reuse across services.',
    'Implement FIDO2 hardware security keys for high-privilege accounts.',
    'Enhance vishing awareness training and establish a verification protocol for credential requests.',
  ],
  DDoS: [
    'Enable cloud-based DDoS protection and configure rate limiting on critical endpoints.',
    'Implement autoscaling and load balancing to absorb traffic spikes.',
    'Establish an incident response playbook specific to DDoS attacks.',
  ],
  'Web Application Attack': [
    'Deploy a Web Application Firewall (WAF) with updated rule sets.',
    'Conduct regular penetration testing and SAST/DAST scans on web applications.',
    'Enforce Content Security Policy (CSP) and use parameterized queries throughout.',
  ],
  'Network Attack': [
    'Implement network segmentation and micro-segmentation for critical assets.',
    'Deploy network detection and response (NDR) for east-west traffic monitoring.',
    'Patch all network appliances promptly and disable unnecessary external services.',
  ],
  'Endpoint Compromise': [
    'Deploy EDR with threat hunting capabilities across all endpoints.',
    'Implement browser isolation for high-risk users and disable macros by policy.',
    'Enforce least-privilege access on all endpoints and monitor for anomalous processes.',
  ],
  'Cloud Security Incident': [
    'Implement cloud security posture management (CSPM) to detect misconfigurations.',
    'Apply least-privilege IAM policies and remove unused roles and permissions.',
    'Enable cloud trail logging and configure alerts for suspicious API calls.',
  ],
};

export function getRecommendations(category: string): string[] {
  return RECOMMENDATIONS[category] ?? [
    'Conduct a post-incident review and document lessons learned.',
    'Update security policies and procedures based on findings.',
    'Enhance monitoring and detection capabilities for similar threats.',
  ];
}
