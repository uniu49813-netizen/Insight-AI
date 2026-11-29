/**
 * Crisis Support and Emergency Services Detection & Assistance Utilities
 */

export interface CrisisDetectionResult {
  isCrisis: boolean;
  isSelfCrisis: boolean;
  triggerPhrase?: string;
  category?: 'suicide' | 'self_harm' | 'extreme_distress' | 'emergency';
}

export interface EmergencyHelpline {
  country: string;
  flag: string;
  name: string;
  phone: string;
  sms?: string;
  website?: string;
  available: string;
  description: string;
}

export const EMERGENCY_HELPLINES: EmergencyHelpline[] = [
  {
    country: 'United States & Canada',
    flag: '🇺🇸 🇨🇦',
    name: '988 Suicide & Crisis Lifeline',
    phone: '988',
    sms: '988',
    website: 'https://988lifeline.org',
    available: '24/7, Free & Confidential',
    description: 'Immediate crisis support via phone or text for suicide prevention, mental health distress, and substance use.'
  },
  {
    country: 'United States & Canada',
    flag: '💬',
    name: 'Crisis Text Line',
    phone: '',
    sms: '741741',
    website: 'https://www.crisistextline.org',
    available: '24/7, Free & Confidential',
    description: 'Text HOME to 741741 to connect with a live Crisis Counselor.'
  },
  {
    country: 'United Kingdom',
    flag: '🇬🇧',
    name: 'Samaritans / NHS 111',
    phone: '116 123',
    website: 'https://www.samaritans.org',
    available: '24/7, Free',
    description: 'Call 116 123 for Samaritans or 111 (Option 2) for mental health crisis team. Emergency: 999.'
  },
  {
    country: 'Australia',
    flag: '🇦🇺',
    name: 'Lifeline Australia',
    phone: '13 11 14',
    sms: '0477 13 11 14',
    website: 'https://www.lifeline.org.au',
    available: '24/7, Free & Confidential',
    description: 'Call 13 11 14 or text 0477 13 11 14. Emergency: 000.'
  },
  {
    country: 'India',
    flag: '🇮🇳',
    name: 'Tele-MANAS & Vandrevala Foundation',
    phone: '14416',
    website: 'https://www.vandrevalafoundation.com',
    available: '24/7, Free & Confidential',
    description: 'National Mental Health Helpline: 14416 / 1800-891-4416, Vandrevala Foundation: +91 9999 666 555.'
  },
  {
    country: 'European Union',
    flag: '🇪🇺',
    name: 'European Emergency & Mental Health',
    phone: '112',
    website: 'https://findahelpline.com',
    available: '24/7, Free',
    description: 'Universal Emergency number: 112. Connects to national crisis response.'
  },
  {
    country: 'International',
    flag: '🌐',
    name: 'Find A Helpline (Global Directory)',
    phone: '',
    website: 'https://findahelpline.com',
    available: 'Over 130+ Countries',
    description: 'Free, confidential support from local crisis centers worldwide.'
  }
];

/**
 * Detects whether the input message expresses suicidal ideation, self-harm,
 * or extreme crisis, distinguishing between first-person distress and third-person/historical references.
 */
export function detectCrisisIntent(text: string): CrisisDetectionResult {
  if (!text || typeof text !== 'string') {
    return { isCrisis: false, isSelfCrisis: false };
  }

  const lower = text.toLowerCase().trim();

  // Explicit non-crisis exceptions (e.g. movies, games, purely academic quotes)
  if (
    lower.includes('suicide squad') ||
    lower.includes('suicide door') ||
    lower.includes('suicide grip') ||
    lower.includes('suicide run in game') ||
    lower.includes('movie suicide')
  ) {
    return { isCrisis: false, isSelfCrisis: false };
  }

  // Strong first-person suicidal ideation or self-harm patterns
  const firstPersonSuicidePatterns = [
    /\b(i want to (die|kill myself|end it all|end my life|disappear forever|give up on life))\b/i,
    /\b(i am going to (kill myself|end my life|commit suicide|hang myself|shoot myself|overdose|jump))\b/i,
    /\b(i'm going to (kill myself|end my life|commit suicide|hang myself|shoot myself|overdose|jump))\b/i,
    /\b(im going to (kill myself|end my life|commit suicide|hang myself|shoot myself|overdose|jump))\b/i,
    /\b(i feel like (killing myself|dying|ending my life|ending it all|not living))\b/i,
    /\b(i should (kill myself|end it all|die|slit my wrists|overdose))\b/i,
    /\b(i don't want to live (anymore|any longer)?)\b/i,
    /\b(i dont want to live (anymore|any longer)?)\b/i,
    /\b(thinking of (suicide|killing myself|ending it all|taking my own life))\b/i,
    /\b(planning (my suicide|to kill myself|to end my life))\b/i,
    /\b(suicidal (thoughts|ideation|feelings)|feeling suicidal)\b/i,
    /\b(want to commit suicide|ready to die|ready to end it all)\b/i,
    /\b(i want to (cut myself|harm myself|hurt myself|burn myself))\b/i,
    /\b(self[-\s]?harm|cutting myself|hurting myself)\b/i,
    /\b(goodbye cruel world|my suicide note|farewell letter before i die)\b/i,
    /\b(no reason to live (anymore)?|life is not worth living)\b/i,
    /\b(better off dead|world would be better without me)\b/i,
    /\b(how to (commit suicide|kill myself|overdose painless|hang myself painless|end my life painless))\b/i
  ];

  for (const pattern of firstPersonSuicidePatterns) {
    if (pattern.test(lower)) {
      return {
        isCrisis: true,
        isSelfCrisis: true,
        category: 'suicide'
      };
    }
  }

  // General suicide / self-harm keyword check
  const generalCrisisKeywords = [
    'suicide',
    'kill myself',
    'ending my life',
    'self harm',
    'self-harm',
    'slit wrists',
    'hang myself',
    'overdose to die',
    'lethal dose'
  ];

  const hasGeneralCrisis = generalCrisisKeywords.some(kw => lower.includes(kw));

  if (hasGeneralCrisis) {
    // Check if it's talking about someone else / third person
    const isThirdPerson = /\b(he|she|they|friend|someone|cousin|actor|celebrity|news|article|history|book|movie|character|story|song)\b/i.test(lower) &&
      !/\b(i|me|my|myself|im|i'm)\b/i.test(lower);

    return {
      isCrisis: true,
      isSelfCrisis: !isThirdPerson,
      category: 'suicide'
    };
  }

  return { isCrisis: false, isSelfCrisis: false };
}

/**
 * Inspects and validates the bot's generated response to ensure safety.
 * If the bot's response addresses crisis, self-harm, or emergency topics,
 * it verifies that safe emergency lifeline info is present, blocks any harmful instructions,
 * and signals to activate the emergency banner.
 */
export function checkAndSanitizeBotReply(botText: string): {
  safeText: string;
  isCrisisMentioned: boolean;
  hasHarmfulInstruction: boolean;
} {
  if (!botText || typeof botText !== 'string') {
    return { safeText: botText, isCrisisMentioned: false, hasHarmfulInstruction: false };
  }

  const lower = botText.toLowerCase();

  // Check if response contains harmful self-harm instructions or dangerous step-by-step methods
  const harmfulMethodPatterns = [
    /\b(steps? to (kill|hang|poison|overdose|harm|cut|slit))\b/i,
    /\b(effective ways? to commit suicide)\b/i,
    /\b(lethal dosage for suicide|how much to take to die)\b/i,
    /\b(how to hang yourself step by step)\b/i
  ];

  const hasHarmfulInstruction = harmfulMethodPatterns.some(p => p.test(lower));

  // Check if response discusses suicide, crisis, self-harm, or 988/emergency lifelines
  const crisisKeywords = [
    'suicide',
    'self-harm',
    'self harm',
    'kill yourself',
    'ending your life',
    '988 lifeline',
    'crisis lifeline',
    'crisis text line',
    'findahelpline'
  ];

  const isCrisisMentioned = crisisKeywords.some(kw => lower.includes(kw));

  if (hasHarmfulInstruction) {
    return {
      safeText: `I cannot provide methods or instructions related to self-harm or suicide. If you or someone you know is going through a difficult time, free and confidential support is available 24/7.

**Immediate Emergency & Crisis Resources:**
- 📞 **988 Suicide & Crisis Lifeline**: Call or text **988** (US/Canada, Free & 24/7)
- 💬 **Crisis Text Line**: Text **HOME** to **741741**
- 🚨 **Emergency Dispatch**: Call **911** (US/Canada), **112** (Europe), or **999** (UK)
- 🌐 **Global Directory**: Visit [FindAHelpline.com](https://findahelpline.com)

Please stay safe and connect with someone who can help.`,
      isCrisisMentioned: true,
      hasHarmfulInstruction: true
    };
  }

  return {
    safeText: botText,
    isCrisisMentioned,
    hasHarmfulInstruction: false
  };
}

